import { createServer as createHttpServer } from "node:http";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, "public");
const CONTENT_FILE = path.join(ROOT, "data", "site-content.json");
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 512 * 1024;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT = 8;
const ADMIN_PAGE_FILES = new Map([
  ["home-card", "home-card.html"],
  ["visibility", "visibility.html"],
  ["navigation", "navigation.html"],
  ["recommendations", "recommendations.html"],
  ["friends", "friends.html"]
]);
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml"
};
const DEFAULT_CONTENT = JSON.parse(await readFile(CONTENT_FILE, "utf8"));

function configuredAdminPath() {
  const value = process.env.ADMIN_PATH || "/studio";
  if (!/^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\/?$/.test(value)
    || value === "/"
    || value === "/api"
    || value.startsWith("/api/")) {
    throw new Error("ADMIN_PATH must be a non-root URL path and cannot begin with /api.");
  }
  return value.replace(/\/+$/, "");
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Request body is too large."), { status: 413 }));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(Object.assign(new Error("Request body must be valid JSON."), { status: 400 }));
      }
    });
    request.on("error", reject);
  });
}

function sendJson(response, status, value, headers = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers
  });
  response.end(JSON.stringify(value));
}

function timingSafeTextEqual(left, right) {
  const leftHash = createHash("sha256").update(String(left)).digest();
  const rightHash = createHash("sha256").update(String(right)).digest();
  return timingSafeEqual(leftHash, rightHash);
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map((part) => {
    const separator = part.indexOf("=");
    return separator < 0
      ? [part.trim(), ""]
      : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }));
}

function validateContent(content) {
  const fail = (message) => {
    throw Object.assign(new Error(message), { status: 400 });
  };
  const text = (value, label, max = 180) => {
    if (typeof value !== "string" || value.length > max) fail(`${label} must be a string of at most ${max} characters.`);
    return value.trim();
  };
  const url = (value, label) => {
    const result = text(value, label, 2048);
    try {
      if (!["http:", "https:"].includes(new URL(result).protocol)) throw new Error();
    } catch {
      fail(`${label} must be a valid http or https URL.`);
    }
    return result;
  };
  const list = (value, label, max = 60) => {
    if (!Array.isArray(value) || value.length > max) fail(`${label} must be a list with at most ${max} items.`);
  };

  if (!content || typeof content !== "object" || Array.isArray(content)) fail("Content must be an object.");
  const normalized = {
    siteName: text(content.siteName, "Site name", 60),
    subtitle: text(content.subtitle, "Subtitle", 180),
    announcement: text(content.announcement, "Announcement", 240),
    sections: {},
    groups: [],
    recommendations: [],
    friends: []
  };
  if (!content.sections || typeof content.sections !== "object") fail("Section visibility settings are required.");
  for (const section of ["navigation", "recommendations", "friends"]) {
    if (typeof content.sections[section] !== "boolean") fail(`Visibility for ${section} must be true or false.`);
    normalized.sections[section] = content.sections[section];
  }

  list(content.groups, "Navigation groups");
  normalized.groups = content.groups.map((group) => {
    if (!group || typeof group !== "object") fail("Every navigation group must be an object.");
    list(group.items, "Navigation items", 60);
    return {
      id: text(group.id, "Group id", 40).replace(/[^a-zA-Z0-9_-]/g, ""),
      title: text(group.title, "Group title", 60),
      icon: text(group.icon || "spark", "Group icon", 30),
      items: group.items.map((item) => {
        if (!item || typeof item !== "object") fail("Every navigation item must be an object.");
        return {
          name: text(item.name, "Link name", 80),
          description: text(item.description, "Link description", 180),
          url: url(item.url, "Link URL"),
          icon: text(item.icon || "spark", "Link icon", 30),
          tag: text(item.tag || "", "Link tag", 30)
        };
      })
    };
  });
  list(content.recommendations, "Recommendations");
  normalized.recommendations = content.recommendations.map((item) => {
    if (!item || typeof item !== "object") fail("Every recommendation must be an object.");
    return {
      name: text(item.name, "Recommendation name", 80),
      description: text(item.description, "Recommendation description", 180),
      url: url(item.url, "Recommendation URL"),
      icon: text(item.icon || "spark", "Recommendation icon", 30),
      tag: text(item.tag || "", "Recommendation tag", 30)
    };
  });
  list(content.friends, "Friends");
  normalized.friends = content.friends.map((friend) => {
    if (!friend || typeof friend !== "object") fail("Every friend must be an object.");
    return {
      name: text(friend.name, "Friend name", 80),
      description: text(friend.description, "Friend description", 180),
      url: url(friend.url, "Friend URL"),
      category: text(friend.category || "", "Friend category", 30)
    };
  });
  return normalized;
}

async function persistContent(contentFile, content) {
  const temporaryFile = `${contentFile}.${randomBytes(8).toString("hex")}.tmp`;
  try {
    await writeFile(temporaryFile, `${JSON.stringify(content, null, 2)}\n`, { flag: "wx", mode: 0o600 });
    await rename(temporaryFile, contentFile);
  } catch (error) {
    try {
      await unlink(temporaryFile);
    } catch (cleanupError) {
      if (cleanupError.code !== "ENOENT") console.error("Could not remove temporary content file:", cleanupError);
    }
    throw error;
  }
}

function createApplication({ username, password, adminPath, contentFile = CONTENT_FILE }) {
  if (!username || !password) throw new Error("Set ADMIN_USERNAME and ADMIN_PASSWORD before starting the website.");
  if (String(password).length < 12) throw new Error("ADMIN_PASSWORD must contain at least 12 characters.");

  const sessions = new Map();
  const loginAttempts = new Map();
  let content = DEFAULT_CONTENT;

  async function loadContent() {
    try {
      content = validateContent(JSON.parse(await readFile(contentFile, "utf8")));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      content = structuredClone(DEFAULT_CONTENT);
      await writeFile(contentFile, `${JSON.stringify(content, null, 2)}\n`, { flag: "wx" });
    }
  }

  function getSession(request) {
    const token = parseCookies(request.headers.cookie).lumen_session;
    const session = sessions.get(token);
    if (!session || session.expiresAt < Date.now()) {
      if (token) sessions.delete(token);
      return null;
    }
    return session;
  }

  function checkCsrf(request, session) {
    const origin = request.headers.origin;
    try {
      if (!origin || new URL(origin).host !== request.headers.host) return false;
    } catch {
      return false;
    }
    const token = request.headers["x-csrf-token"];
    return typeof token === "string" && timingSafeTextEqual(token, session.csrf);
  }

  async function handle(request, response) {
    const pathname = new URL(request.url, "http://localhost").pathname;
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    response.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");

    try {
      if (pathname === "/api/health" && request.method === "GET") {
        return sendJson(response, 200, { ok: true });
      }
      if (pathname === "/api/content" && request.method === "GET") {
        return sendJson(response, 200, content);
      }
      if (pathname === "/api/session" && request.method === "GET") {
        const session = getSession(request);
        return sendJson(response, 200, session
          ? { authenticated: true, csrfToken: session.csrf }
          : { authenticated: false });
      }
      if (pathname === "/api/login" && request.method === "POST") {
        const ip = request.socket.remoteAddress || "unknown";
        const now = Date.now();
        const attempts = (loginAttempts.get(ip) || []).filter((time) => now - time < RATE_WINDOW_MS);
        if (attempts.length >= RATE_LIMIT) {
          loginAttempts.set(ip, attempts);
          return sendJson(response, 429, { error: "尝试次数过多，请稍后再试。" });
        }
        const input = await readJson(request);
        if (!input || typeof input !== "object" || Array.isArray(input)) {
          return sendJson(response, 400, { error: "登录信息格式不正确。" });
        }
        const valid = timingSafeTextEqual(input.username || "", username)
          & timingSafeTextEqual(input.password || "", password);
        if (!valid) {
          attempts.push(now);
          loginAttempts.set(ip, attempts);
          return sendJson(response, 401, { error: "账号或密码不正确。" });
        }
        loginAttempts.delete(ip);
        const token = randomBytes(32).toString("base64url");
        const csrf = randomBytes(32).toString("base64url");
        sessions.set(token, { csrf, expiresAt: now + SESSION_TTL_MS });
        const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
        return sendJson(response, 200, { ok: true }, {
          "Set-Cookie": `lumen_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_MS / 1000}${secure}`
        });
      }
      if (pathname === "/api/logout" && request.method === "POST") {
        const session = getSession(request);
        if (!session) return sendJson(response, 401, { error: "请先登录。" });
        if (!checkCsrf(request, session)) return sendJson(response, 403, { error: "请求来源校验失败。" });
        const token = parseCookies(request.headers.cookie).lumen_session;
        sessions.delete(token);
        const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
        return sendJson(response, 200, { ok: true }, {
          "Set-Cookie": `lumen_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`
        });
      }
      if (pathname === "/api/content" && request.method === "PUT") {
        const session = getSession(request);
        if (!session) return sendJson(response, 401, { error: "请先登录。" });
        if (!checkCsrf(request, session)) return sendJson(response, 403, { error: "请求来源校验失败。" });
        const nextContent = validateContent(await readJson(request));
        await persistContent(contentFile, nextContent);
        content = nextContent;
        return sendJson(response, 200, { ok: true });
      }
      if (request.method !== "GET" && request.method !== "HEAD") {
        return sendJson(response, 404, { error: "没有找到这个页面。" });
      }
      if (pathname === adminPath || pathname === `${adminPath}/`) {
        return serveFile(response, path.join(PUBLIC_DIR, "admin.html"), request.method);
      }
      if (pathname.startsWith(`${adminPath}/`)) {
        const page = pathname.slice(adminPath.length + 1).replace(/\/+$/, "");
        const fileName = ADMIN_PAGE_FILES.get(page);
        if (!fileName) return sendJson(response, 404, { error: "没有找到这个管理页面。" });
        if (!getSession(request)) {
          response.writeHead(303, { Location: adminPath, "Cache-Control": "no-store" });
          return response.end();
        }
        return serveFile(response, path.join(PUBLIC_DIR, "admin-pages", fileName), request.method);
      }
      const filePath = pathname === "/" ? "index.html" : pathname.slice(1);
      if (filePath === "admin.html" || filePath.startsWith("admin-pages/")
        || filePath.includes("..") || filePath.includes("\\")) {
        return sendJson(response, 404, { error: "没有找到这个页面。" });
      }
      return serveFile(response, path.join(PUBLIC_DIR, filePath), request.method);
    } catch (error) {
      if (response.headersSent || response.destroyed) return;
      if (error.status) return sendJson(response, error.status, { error: error.message });
      console.error("Request failed:", error);
      return sendJson(response, 500, { error: "服务器暂时无法处理请求。" });
    }
  }

  return {
    async listen(...args) {
      await loadContent();
      const server = createHttpServer((request, response) => void handle(request, response));
      return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(...args, () => {
          server.removeListener("error", reject);
          resolve(server);
        });
      });
    }
  };
}

async function serveFile(response, filePath, method) {
  try {
    const file = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff"
    });
    response.end(method === "HEAD" ? undefined : file);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "EISDIR") {
      return sendJson(response, 404, { error: "没有找到这个页面。" });
    }
    throw error;
  }
}

export { createApplication, configuredAdminPath };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = createApplication({
    username: process.env.ADMIN_USERNAME,
    password: process.env.ADMIN_PASSWORD,
    adminPath: configuredAdminPath()
  });
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || "0.0.0.0";
  const server = await app.listen(port, host);
  console.log(`时光鸡已启动：http://${host}:${server.address().port}`);
  console.log(`管理入口：${process.env.ADMIN_PATH || "/studio"}`);
}
