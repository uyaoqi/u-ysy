import { createServer as createHttpServer } from "node:http";
import { createHash, randomBytes, scrypt as callbackScrypt, timingSafeEqual } from "node:crypto";
import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { promisify } from "node:util";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, "public");
const CONTENT_FILE = path.join(ROOT, "data", "site-content.json");
const COMMUNITY_FILE = path.join(ROOT, "data", "community-content.json");
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 512 * 1024;
const MAX_MARKDOWN_BYTES = 200_000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT = 8;
const scrypt = promisify(callbackScrypt);
const ADMIN_PAGE_FILES = new Map([
  ["home-card", "home-card.html"],
  ["visibility", "visibility.html"],
  ["navigation", "navigation.html"],
  ["recommendations", "recommendations.html"],
  ["friends", "friends.html"],
  ["blog", "blog.html"],
  ["submissions", "submissions.html"]
]);
const PUBLIC_PAGE_FILES = new Map([
  ["/navigation", "navigation.html"],
  ["/recommendations", "recommendations.html"],
  ["/friends", "friends.html"],
  ["/blog", "blog.html"],
  ["/contribute", "contribute.html"]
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

function clientAddress(request) {
  return request.headers["x-forwarded-for"]?.split(",")[0]?.trim()
    || request.socket.remoteAddress
    || "unknown";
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

function validateContribution(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw Object.assign(new Error("Contribution must be an object."), { status: 400 });
  }
  const text = (value, label, max) => {
    if (typeof value !== "string" || !value.trim() || value.length > max) {
      throw Object.assign(new Error(`${label} must be a non-empty string of at most ${max} characters.`), { status: 400 });
    }
    return value.trim();
  };
  let url;
  try {
    url = new URL(text(input.url, "URL", 2048));
    if (!["http:", "https:"].includes(url.protocol)) throw new Error();
  } catch {
    throw Object.assign(new Error("URL must be a valid http or https URL."), { status: 400 });
  }
  if (!["recommendation", "friend"].includes(input.type)) {
    throw Object.assign(new Error("Contribution type must be recommendation or friend."), { status: 400 });
  }
  return {
    type: input.type,
    name: text(input.name, "Name", 80),
    description: text(input.description, "Description", 240),
    url: url.href,
    category: typeof input.category === "string" ? input.category.trim().slice(0, 40) : "",
    icon: typeof input.icon === "string" ? input.icon.trim().slice(0, 30) : "spark",
    tag: typeof input.tag === "string" ? input.tag.trim().slice(0, 40) : ""
  };
}

function validatePost(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw Object.assign(new Error("Post must be an object."), { status: 400 });
  }
  const text = (value, label, max, allowEmpty = false) => {
    if (typeof value !== "string" || value.length > max || (!allowEmpty && !value.trim())) {
      throw Object.assign(new Error(`${label} must be ${allowEmpty ? "" : "a non-empty "}string of at most ${max} characters.`), { status: 400 });
    }
    return value.trim();
  };
  const title = text(input.title, "Title", 120);
  const markdown = text(input.markdown, "Markdown", MAX_MARKDOWN_BYTES, true);
  if (Buffer.byteLength(markdown) > MAX_MARKDOWN_BYTES) {
    throw Object.assign(new Error("Markdown is too large."), { status: 413 });
  }
  const slug = text(input.slug || title.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-|-$/g, ""), "Slug", 120);
  if (!/^[\p{Letter}\p{Number}][\p{Letter}\p{Number}-]*$/u.test(slug)) {
    throw Object.assign(new Error("Slug may contain letters, numbers, and hyphens."), { status: 400 });
  }
  let image = "";
  if (input.image) {
    try {
      const parsed = new URL(text(input.image, "Image URL", 2048));
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      image = parsed.href;
    } catch {
      throw Object.assign(new Error("Image URL must use http or https."), { status: 400 });
    }
  }
  return {
    title,
    slug,
    summary: text(input.summary || "", "Summary", 280, true),
    markdown,
    image,
    status: input.status === "published" ? "published" : "draft"
  };
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `${salt.toString("hex")}:${derived.toString("hex")}`;
}

async function verifyPassword(password, stored) {
  const [saltHex, hashHex] = String(stored).split(":");
  if (!/^[a-f0-9]{32}$/.test(saltHex || "") || !/^[a-f0-9]{128}$/.test(hashHex || "")) return false;
  const derived = await scrypt(password, Buffer.from(saltHex, "hex"), 64);
  return timingSafeEqual(derived, Buffer.from(hashHex, "hex"));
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

function createApplication({
  username,
  password,
  adminPath,
  contentFile = CONTENT_FILE,
  communityFile = COMMUNITY_FILE
}) {
  if (!username || !password) throw new Error("Set ADMIN_USERNAME and ADMIN_PASSWORD before starting the website.");
  if (String(password).length < 12) throw new Error("ADMIN_PASSWORD must contain at least 12 characters.");

  const sessions = new Map();
  const loginAttempts = new Map();
  let content = DEFAULT_CONTENT;
  let community = { users: [], posts: [], contributions: [] };
  let communityWrite = Promise.resolve();

  async function loadContent() {
    try {
      content = validateContent(JSON.parse(await readFile(contentFile, "utf8")));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      content = structuredClone(DEFAULT_CONTENT);
      await writeFile(contentFile, `${JSON.stringify(content, null, 2)}\n`, { flag: "wx" });
    }
    try {
      const saved = JSON.parse(await readFile(communityFile, "utf8"));
      community = {
        users: Array.isArray(saved.users) ? saved.users : [],
        posts: Array.isArray(saved.posts) ? saved.posts : [],
        contributions: Array.isArray(saved.contributions) ? saved.contributions : []
      };
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await persistContent(communityFile, community);
    }
  }

  function saveCommunity() {
    const snapshot = structuredClone(community);
    const saving = communityWrite.then(() => persistContent(communityFile, snapshot));
    communityWrite = saving.catch(() => {});
    return saving;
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

  function isAdmin(session) {
    return session?.role === "admin";
  }

  function isMember(session) {
    return session?.role === "member";
  }

  function createSession(response, sessionDetails) {
    const token = randomBytes(32).toString("base64url");
    const csrf = randomBytes(32).toString("base64url");
    sessions.set(token, { ...sessionDetails, csrf, expiresAt: Date.now() + SESSION_TTL_MS });
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    response.setHeader("Set-Cookie", `lumen_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_MS / 1000}${secure}`);
    return csrf;
  }

  function clearSession(response) {
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    response.setHeader("Set-Cookie", `lumen_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`);
  }

  function requireAdmin(response, request) {
    const session = getSession(request);
    if (!isAdmin(session)) {
      sendJson(response, 401, { error: "需要管理员登录。" });
      return null;
    }
    return session;
  }

  function publicContent() {
    const approved = community.contributions.filter((entry) => entry.status === "approved");
    return {
      ...content,
      recommendations: [
        ...content.recommendations,
        ...approved.filter((entry) => entry.type === "recommendation")
          .map(({ id, ownerId, ownerName, status, createdAt, updatedAt, ...item }) => item)
      ],
      friends: [
        ...content.friends,
        ...approved.filter((entry) => entry.type === "friend")
          .map(({ id, ownerId, ownerName, status, createdAt, updatedAt, ...item }) => item)
      ]
    };
  }

  async function handle(request, response) {
    const pathname = new URL(request.url, "http://localhost").pathname;
    const searchParams = new URL(request.url, "http://localhost").searchParams;
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    response.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' https: data:; media-src 'self' https: blob:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");

    try {
      if (request.method === "OPTIONS") {
        response.writeHead(204, { Allow: "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS" });
        return response.end();
      }
      if (pathname === "/api/health" && request.method === "GET") {
        return sendJson(response, 200, { ok: true });
      }
      if (pathname === "/api/content" && request.method === "GET") {
        return sendJson(response, 200, content);
      }
      if (pathname === "/api/public-content" && request.method === "GET") {
        return sendJson(response, 200, publicContent());
      }
      if (pathname === "/api/posts" && request.method === "GET") {
        const published = community.posts.filter((post) => post.status === "published");
        const sort = searchParams.get("sort") === "popular"
          ? (left, right) => right.views - left.views || right.publishedAt.localeCompare(left.publishedAt)
          : (left, right) => right.publishedAt.localeCompare(left.publishedAt);
        return sendJson(response, 200, published.sort(sort).map(({ markdown, ...post }) => post));
      }
      const postPath = pathname.match(/^\/api\/posts\/([a-zA-Z0-9\u4e00-\u9fff-]+)$/u);
      if (postPath && request.method === "GET") {
        const post = community.posts.find((entry) => entry.slug === postPath[1] && entry.status === "published");
        if (!post) return sendJson(response, 404, { error: "没有找到这篇文章。" });
        post.views++;
        await saveCommunity();
        return sendJson(response, 200, post);
      }
      if (pathname === "/api/session" && request.method === "GET") {
        const session = getSession(request);
        return sendJson(response, 200, isAdmin(session)
          ? { authenticated: true, csrfToken: session.csrf }
          : { authenticated: false });
      }
      if (pathname === "/api/member-session" && request.method === "GET") {
        const session = getSession(request);
        return sendJson(response, 200, isMember(session)
          ? { authenticated: true, user: { id: session.userId, username: session.username }, csrfToken: session.csrf }
          : { authenticated: false });
      }
      if (pathname === "/api/login" && request.method === "POST") {
        const ip = clientAddress(request);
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
        createSession(response, { role: "admin", username });
        return sendJson(response, 200, { ok: true });
      }
      if (pathname === "/api/register" && request.method === "POST") {
        const input = await readJson(request);
        if (!input || typeof input !== "object" || Array.isArray(input)
          || typeof input.username !== "string" || !/^[a-zA-Z0-9_]{3,24}$/.test(input.username)
          || typeof input.password !== "string" || input.password.length < 12 || input.password.length > 200) {
          return sendJson(response, 400, { error: "用户名需为 3–24 位字母、数字或下划线，密码至少 12 位。" });
        }
        const ip = clientAddress(request);
        const key = `register:${ip}`;
        const attempts = (loginAttempts.get(key) || []).filter((time) => Date.now() - time < RATE_WINDOW_MS);
        if (attempts.length >= RATE_LIMIT) return sendJson(response, 429, { error: "注册尝试过多，请稍后再试。" });
        attempts.push(Date.now());
        loginAttempts.set(key, attempts);
        if (community.users.some((user) => user.username.toLowerCase() === input.username.toLowerCase())) {
          return sendJson(response, 409, { error: "这个用户名已被使用。" });
        }
        const user = {
          id: randomBytes(16).toString("hex"),
          username: input.username,
          passwordHash: await hashPassword(input.password),
          createdAt: new Date().toISOString()
        };
        if (community.users.some((entry) => entry.username.toLowerCase() === user.username.toLowerCase())) {
          return sendJson(response, 409, { error: "这个用户名已被使用。" });
        }
        community.users.push(user);
        await saveCommunity();
        createSession(response, { role: "member", userId: user.id, username: user.username });
        return sendJson(response, 201, { ok: true, user: { id: user.id, username: user.username } });
      }
      if (pathname === "/api/member-login" && request.method === "POST") {
        const input = await readJson(request);
        if (!input || typeof input !== "object" || Array.isArray(input)
          || typeof input.username !== "string" || typeof input.password !== "string") {
          return sendJson(response, 400, { error: "登录信息格式不正确。" });
        }
        const ip = clientAddress(request);
        const key = `member-login:${ip}`;
        const attempts = (loginAttempts.get(key) || []).filter((time) => Date.now() - time < RATE_WINDOW_MS);
        if (attempts.length >= RATE_LIMIT) return sendJson(response, 429, { error: "尝试次数过多，请稍后再试。" });
        const user = community.users.find((entry) => entry.username.toLowerCase() === input.username.toLowerCase());
        if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
          attempts.push(Date.now());
          loginAttempts.set(key, attempts);
          return sendJson(response, 401, { error: "账号或密码不正确。" });
        }
        loginAttempts.delete(key);
        createSession(response, { role: "member", userId: user.id, username: user.username });
        return sendJson(response, 200, { ok: true, user: { id: user.id, username: user.username } });
      }
      if (pathname === "/api/logout" && request.method === "POST") {
        const session = getSession(request);
        if (!isAdmin(session)) return sendJson(response, 401, { error: "请先登录管理员账号。" });
        if (!checkCsrf(request, session)) return sendJson(response, 403, { error: "请求来源校验失败。" });
        const token = parseCookies(request.headers.cookie).lumen_session;
        sessions.delete(token);
        clearSession(response);
        return sendJson(response, 200, { ok: true });
      }
      if (pathname === "/api/member-logout" && request.method === "POST") {
        const session = getSession(request);
        if (!isMember(session)) return sendJson(response, 401, { error: "请先登录用户账号。" });
        if (!checkCsrf(request, session)) return sendJson(response, 403, { error: "请求来源校验失败。" });
        sessions.delete(parseCookies(request.headers.cookie).lumen_session);
        clearSession(response);
        return sendJson(response, 200, { ok: true });
      }
      if (pathname === "/api/contributions" && request.method === "GET") {
        const type = searchParams.get("type");
        const items = community.contributions.filter((entry) => entry.status === "approved" && (!type || entry.type === type));
        return sendJson(response, 200, items.map(({ ownerId, ...entry }) => entry));
      }
      if (pathname === "/api/my-contributions" && request.method === "GET") {
        const session = getSession(request);
        if (!isMember(session)) return sendJson(response, 401, { error: "请先登录用户账号。" });
        return sendJson(response, 200, community.contributions.filter((entry) => entry.ownerId === session.userId));
      }
      if (pathname === "/api/contributions" && request.method === "POST") {
        const session = getSession(request);
        if (!isMember(session)) return sendJson(response, 401, { error: "请先注册或登录后投稿。" });
        if (!checkCsrf(request, session)) return sendJson(response, 403, { error: "请求来源校验失败。" });
        const key = `contribution:${clientAddress(request)}`;
        const attempts = (loginAttempts.get(key) || []).filter((time) => Date.now() - time < RATE_WINDOW_MS);
        if (attempts.length >= RATE_LIMIT) return sendJson(response, 429, { error: "投稿过于频繁，请稍后再试。" });
        attempts.push(Date.now());
        loginAttempts.set(key, attempts);
        const fields = validateContribution(await readJson(request));
        const entry = {
          ...fields,
          id: randomBytes(16).toString("hex"),
          ownerId: session.userId,
          ownerName: session.username,
          status: "pending",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        community.contributions.push(entry);
        await saveCommunity();
        return sendJson(response, 201, { ok: true, id: entry.id, status: entry.status });
      }
      const contributionPath = pathname.match(/^\/api\/contributions\/([a-f0-9]{32})$/);
      if (contributionPath && request.method === "PUT") {
        const session = getSession(request);
        if (!isMember(session)) return sendJson(response, 401, { error: "请先登录用户账号。" });
        if (!checkCsrf(request, session)) return sendJson(response, 403, { error: "请求来源校验失败。" });
        const entry = community.contributions.find((item) => item.id === contributionPath[1]);
        if (!entry || entry.ownerId !== session.userId) return sendJson(response, 404, { error: "没有找到你可编辑的投稿。" });
        Object.assign(entry, validateContribution(await readJson(request)), {
          status: "pending",
          updatedAt: new Date().toISOString()
        });
        await saveCommunity();
        return sendJson(response, 200, { ok: true, status: entry.status });
      }
      if (pathname === "/api/admin/contributions" && request.method === "GET") {
        const session = requireAdmin(response, request);
        if (!session) return;
        return sendJson(response, 200, community.contributions);
      }
      const reviewPath = pathname.match(/^\/api\/admin\/contributions\/([a-f0-9]{32})$/);
      if (reviewPath && request.method === "PATCH") {
        const session = requireAdmin(response, request);
        if (!session) return;
        if (!checkCsrf(request, session)) return sendJson(response, 403, { error: "请求来源校验失败。" });
        const input = await readJson(request);
        const entry = community.contributions.find((item) => item.id === reviewPath[1]);
        if (!entry) return sendJson(response, 404, { error: "没有找到这条投稿。" });
        if (!input || typeof input !== "object" || !["pending", "approved", "rejected"].includes(input.status)) {
          return sendJson(response, 400, { error: "审核状态不正确。" });
        }
        entry.status = input.status;
        entry.updatedAt = new Date().toISOString();
        await saveCommunity();
        return sendJson(response, 200, { ok: true });
      }
      if (reviewPath && request.method === "DELETE") {
        const session = requireAdmin(response, request);
        if (!session) return;
        if (!checkCsrf(request, session)) return sendJson(response, 403, { error: "请求来源校验失败。" });
        const index = community.contributions.findIndex((item) => item.id === reviewPath[1]);
        if (index < 0) return sendJson(response, 404, { error: "没有找到这条投稿。" });
        community.contributions.splice(index, 1);
        await saveCommunity();
        return sendJson(response, 200, { ok: true });
      }
      if (pathname === "/api/admin/posts" && request.method === "GET") {
        const session = requireAdmin(response, request);
        if (!session) return;
        return sendJson(response, 200, community.posts);
      }
      if (pathname === "/api/admin/posts" && request.method === "POST") {
        const session = requireAdmin(response, request);
        if (!session) return;
        if (!checkCsrf(request, session)) return sendJson(response, 403, { error: "请求来源校验失败。" });
        const post = validatePost(await readJson(request));
        if (community.posts.some((item) => item.slug === post.slug)) return sendJson(response, 409, { error: "这个文章路径已存在。" });
        const now = new Date().toISOString();
        const entry = { ...post, id: randomBytes(16).toString("hex"), authorId: "admin", views: 0, createdAt: now, updatedAt: now, publishedAt: post.status === "published" ? now : "" };
        community.posts.push(entry);
        await saveCommunity();
        return sendJson(response, 201, { ok: true, id: entry.id });
      }
      const adminPostPath = pathname.match(/^\/api\/admin\/posts\/([a-f0-9]{32})$/);
      if (adminPostPath && request.method === "PUT") {
        const session = requireAdmin(response, request);
        if (!session) return;
        if (!checkCsrf(request, session)) return sendJson(response, 403, { error: "请求来源校验失败。" });
        const post = validatePost(await readJson(request));
        const entry = community.posts.find((item) => item.id === adminPostPath[1]);
        if (!entry) return sendJson(response, 404, { error: "没有找到这篇文章。" });
        if (community.posts.some((item) => item.id !== entry.id && item.slug === post.slug)) return sendJson(response, 409, { error: "这个文章路径已存在。" });
        Object.assign(entry, post, { updatedAt: new Date().toISOString(), publishedAt: post.status === "published" ? entry.publishedAt || new Date().toISOString() : "" });
        await saveCommunity();
        return sendJson(response, 200, { ok: true });
      }
      if (adminPostPath && request.method === "DELETE") {
        const session = requireAdmin(response, request);
        if (!session) return;
        if (!checkCsrf(request, session)) return sendJson(response, 403, { error: "请求来源校验失败。" });
        const index = community.posts.findIndex((item) => item.id === adminPostPath[1]);
        if (index < 0) return sendJson(response, 404, { error: "没有找到这篇文章。" });
        community.posts.splice(index, 1);
        await saveCommunity();
        return sendJson(response, 200, { ok: true });
      }
      if (pathname === "/api/content" && request.method === "PUT") {
        const session = requireAdmin(response, request);
        if (!session) return;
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
      const publicPage = PUBLIC_PAGE_FILES.get(pathname);
      if (publicPage) {
        return serveFile(response, path.join(PUBLIC_DIR, "pages", publicPage), request.method);
      }
      if (pathname.startsWith("/blog/") || pathname.startsWith("/navigation/")) {
        const page = pathname.startsWith("/blog/") ? "post.html" : "navigation.html";
        return serveFile(response, path.join(PUBLIC_DIR, "pages", page), request.method);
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
  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || "127.0.0.1";
  const server = await app.listen(port, host);
  console.log(`时光鸡已启动：http://${host}:${server.address().port}`);
  console.log(`管理入口：${process.env.ADMIN_PATH || "/studio"}`);
}
