import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { request as httpRequest } from "node:http";
import { configuredAdminPath } from "./server.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, "public");
const PUBLIC_PAGES = new Map([
  ["/navigation", "pages/navigation.html"],
  ["/recommendations", "pages/recommendations.html"],
  ["/friends", "pages/friends.html"],
  ["/blog", "pages/blog.html"],
  ["/contribute", "pages/contribute.html"]
]);
const MIME_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".webp", "image/webp"],
  [".woff2", "font/woff2"]
]);

function sendError(response, status, message) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify({ error: message }));
}

function resolveStaticPath(pathname, publicDir = PUBLIC_DIR) {
  const cleanPath = pathname.replace(/\/+$/, "") || "/";
  const publicPage = PUBLIC_PAGES.get(cleanPath);
  if (publicPage) return path.join(publicDir, publicPage);
  if (/^\/blog\/[^/]+$/.test(cleanPath)) return path.join(publicDir, "pages", "post.html");
  if (/^\/navigation\/[^/]+$/.test(cleanPath)) return path.join(publicDir, "pages", "navigation.html");

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(cleanPath);
  } catch {
    return null;
  }
  const relativePath = decodedPath === "/" ? "index.html" : decodedPath.slice(1);
  if (relativePath === "admin.html" || relativePath.startsWith("admin-pages/")) return null;
  const resolvedPath = path.resolve(publicDir, relativePath);
  return resolvedPath.startsWith(`${publicDir}${path.sep}`) ? resolvedPath : null;
}

function isBackendRoute(pathname, adminPath) {
  return pathname === "/api" || pathname.startsWith("/api/")
    || pathname === adminPath || pathname.startsWith(`${adminPath}/`);
}

export function createFrontendServer({
  backendOrigin = "http://127.0.0.1:3001",
  adminPath = configuredAdminPath(),
  publicDir = PUBLIC_DIR
} = {}) {
  const backend = new URL(backendOrigin);
  const app = createServer(async (request, response) => {
    const url = new URL(request.url || "/", "http://frontend.local");
    if (isBackendRoute(url.pathname, adminPath)) {
      const headers = {
        ...request.headers,
        host: request.headers.host,
        "x-forwarded-for": request.socket.remoteAddress || "unknown",
        "x-forwarded-host": request.headers.host || "",
        "x-forwarded-proto": request.headers["x-forwarded-proto"] || "http"
      };
      const upstream = httpRequest({
        protocol: backend.protocol,
        hostname: backend.hostname,
        port: backend.port,
        method: request.method,
        path: request.url,
        headers
      }, (upstreamResponse) => {
        response.writeHead(upstreamResponse.statusCode || 502, upstreamResponse.headers);
        upstreamResponse.pipe(response);
      });
      upstream.on("error", () => {
        if (!response.headersSent) sendError(response, 502, "后端暂时不可用，请稍后重试。");
        else response.destroy();
      });
      request.pipe(upstream);
      return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return sendError(response, 405, "该页面只支持 GET 请求。");
    }
    const filePath = resolveStaticPath(url.pathname, publicDir);
    if (!filePath) return sendError(response, 404, "没有找到这个页面。");
    try {
      const file = await readFile(filePath);
      response.writeHead(200, {
        "Content-Type": MIME_TYPES.get(path.extname(filePath)) || "application/octet-stream",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff"
      });
      response.end(request.method === "HEAD" ? undefined : file);
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "EISDIR") {
        return sendError(response, 404, "没有找到这个页面。");
      }
      console.error("Frontend request failed:", error);
      return sendError(response, 500, "页面暂时无法加载。");
    }
  });
  return app;
}

async function waitForBackend(origin, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${origin}/api/health`, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) return;
      lastError = new Error(`Backend health check returned ${response.status}.`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Backend did not become ready: ${lastError?.message || "timeout"}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const frontendPort = Number(process.env.FRONTEND_PORT || process.env.PORT || 3000);
  const backendPort = Number(process.env.BACKEND_PORT || 3001);
  const frontendHost = process.env.FRONTEND_HOST || "0.0.0.0";
  const backendHost = process.env.BACKEND_HOST || "127.0.0.1";
  if (!Number.isInteger(frontendPort) || frontendPort < 1 || frontendPort > 65535
    || !Number.isInteger(backendPort) || backendPort < 1 || backendPort > 65535
    || frontendPort === backendPort) {
    throw new Error("Frontend and backend ports must be different valid TCP ports.");
  }

  const backendOrigin = process.env.BACKEND_ORIGIN || `http://${backendHost}:${backendPort}`;
  const shouldStartBackend = process.env.START_BACKEND !== "false";
  const backendProcess = shouldStartBackend ? spawn(process.execPath, ["server.mjs"], {
    cwd: ROOT,
    env: { ...process.env, HOST: backendHost, PORT: String(backendPort) },
    stdio: "inherit"
  }) : null;
  let stopping = false;
  const app = createFrontendServer({ backendOrigin });
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    if (app.listening) app.close();
    backendProcess?.kill("SIGTERM");
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  backendProcess?.once("exit", (code) => {
    if (!stopping) {
      console.error(`Backend exited unexpectedly with code ${code}.`);
      process.exitCode = code || 1;
      shutdown();
    }
  });

  try {
    await waitForBackend(backendOrigin);
    await new Promise((resolve, reject) => {
      app.once("error", reject);
      app.listen(frontendPort, frontendHost, resolve);
    });
    console.log(`前端入口：http://${frontendHost}:${frontendPort}`);
    console.log(`后端 API：http://${backendHost}:${backendPort}（仅本机访问）`);
  } catch (error) {
    shutdown();
    throw error;
  }
}
