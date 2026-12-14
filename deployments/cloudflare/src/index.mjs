import defaultContent from "../../../data/site-content.json" with { type: "json" };

const SESSION_TTL_SECONDS = 8 * 60 * 60;
const RATE_WINDOW_SECONDS = 15 * 60;
const ADMIN_PAGES = new Set(["home-card", "visibility", "navigation", "recommendations", "friends", "blog", "submissions"]);
const PUBLIC_PAGES = new Set(["navigation", "recommendations", "friends", "blog", "contribute"]);

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers
    }
  });
}

function error(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

async function readJson(request) {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 512 * 1024) throw error("Request body is too large.", 413);
  try {
    return JSON.parse(raw);
  } catch {
    throw error("Request body must be valid JSON.");
  }
}

function randomHex(bytes = 16) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((value) => value.toString(16).padStart(2, "0")).join("");
}

function toBase64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(value) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((item) => item.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left, right) {
  const a = new TextEncoder().encode(String(left));
  const b = new TextEncoder().encode(String(right));
  let difference = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    difference |= (a[index % (a.length || 1)] || 0) ^ (b[index % (b.length || 1)] || 0);
  }
  return difference === 0;
}

async function passwordHash(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 210_000, hash: "SHA-256" }, key, 256);
  return `${toBase64(salt)}:${toBase64(new Uint8Array(bits))}`;
}

async function verifyPassword(password, stored) {
  const [saltText, hashText] = String(stored).split(":");
  if (!saltText || !hashText) return false;
  try {
    const salt = fromBase64(saltText);
    const expected = fromBase64(hashText);
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const actual = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 210_000, hash: "SHA-256" }, key, expected.length * 8));
    return constantTimeEqual(toBase64(actual), hashText);
  } catch {
    return false;
  }
}

function validateAdminPath(value) {
  const path = value || "/studio";
  if (!/^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\/?$/.test(path) || path === "/" || path === "/api" || path.startsWith("/api/")) {
    throw error("ADMIN_PATH must be a non-root URL path and cannot begin with /api.", 500);
  }
  return path.replace(/\/+$/, "");
}

function validateContent(value) {
  const text = (input, label, max) => {
    if (typeof input !== "string" || input.length > max) throw error(`${label} must be a string of at most ${max} characters.`);
    return input.trim();
  };
  const url = (input, label) => {
    const value = text(input, label, 2048);
    try {
      const parsed = new URL(value);
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
      return parsed.href;
    } catch {
      throw error(`${label} must be a valid http or https URL.`);
    }
  };
  const list = (input, label, max = 60) => {
    if (!Array.isArray(input) || input.length > max) throw error(`${label} must be a list with at most ${max} items.`);
  };
  if (!value || typeof value !== "object" || Array.isArray(value)) throw error("Content must be an object.");
  const result = {
    siteName: text(value.siteName, "Site name", 60),
    subtitle: text(value.subtitle, "Subtitle", 180),
    announcement: text(value.announcement, "Announcement", 240),
    sections: {},
    groups: [],
    recommendations: [],
    friends: []
  };
  if (!value.sections || typeof value.sections !== "object") throw error("Section visibility settings are required.");
  for (const section of ["navigation", "recommendations", "friends"]) {
    if (typeof value.sections[section] !== "boolean") throw error(`Visibility for ${section} must be true or false.`);
    result.sections[section] = value.sections[section];
  }
  list(value.groups, "Navigation groups");
  result.groups = value.groups.map((group) => {
    if (!group || typeof group !== "object" || Array.isArray(group)) throw error("Every navigation group must be an object.");
    list(group.items, "Navigation items");
    return {
      id: text(group.id, "Group id", 40).replace(/[^a-zA-Z0-9_-]/g, ""),
      title: text(group.title, "Group title", 60),
      icon: text(group.icon || "spark", "Group icon", 30),
      items: group.items.map((item) => ({
        name: text(item.name, "Link name", 80),
        description: text(item.description, "Link description", 180),
        url: url(item.url, "Link URL"),
        icon: text(item.icon || "spark", "Link icon", 30),
        tag: text(item.tag || "", "Link tag", 30)
      }))
    };
  });
  for (const [field, label, limit] of [["recommendations", "Recommendations", 60], ["friends", "Friends", 60]]) {
    list(value[field], label, limit);
    result[field] = value[field].map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) throw error(`Every ${label.toLowerCase()} item must be an object.`);
      return {
        name: text(item.name, `${label} name`, 80),
        description: text(item.description, `${label} description`, 240),
        url: url(item.url, `${label} URL`),
        ...(field === "friends"
          ? { category: text(item.category || "", "Friend category", 40) }
          : { icon: text(item.icon || "spark", "Recommendation icon", 30), tag: text(item.tag || "", "Recommendation tag", 40) })
      };
    });
  }
  return result;
}

function validateContribution(input) {
  if (!input || typeof input !== "object" || Array.isArray(input) || !["recommendation", "friend"].includes(input.type)) {
    throw error("Contribution type must be recommendation or friend.");
  }
  const text = (value, label, max) => {
    if (typeof value !== "string" || !value.trim() || value.length > max) throw error(`${label} must be a non-empty string of at most ${max} characters.`);
    return value.trim();
  };
  let url;
  try {
    url = new URL(text(input.url, "URL", 2048));
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error();
  } catch {
    throw error("URL must be a valid http or https URL.");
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
  if (!input || typeof input !== "object" || Array.isArray(input)) throw error("Post must be an object.");
  const text = (value, label, max, empty = false) => {
    if (typeof value !== "string" || value.length > max || (!empty && !value.trim())) throw error(`${label} is invalid.`);
    return value.trim();
  };
  const title = text(input.title, "Title", 120);
  const slug = text(input.slug || title.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-|-$/g, ""), "Slug", 120);
  if (!/^[\p{Letter}\p{Number}][\p{Letter}\p{Number}-]*$/u.test(slug)) throw error("Slug may contain letters, numbers, and hyphens.");
  const markdown = text(input.markdown, "Markdown", 200_000, true);
  if (new TextEncoder().encode(markdown).byteLength > 200_000) throw error("Markdown is too large.", 413);
  let image = "";
  if (input.image) {
    try {
      const parsed = new URL(text(input.image, "Image URL", 2048));
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
      image = parsed.href;
    } catch {
      throw error("Image URL must use http or https.");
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

async function getSiteContent(env) {
  const row = await env.DB.prepare("SELECT json_text FROM site_content WHERE id = 'main'").first();
  if (row) return validateContent(JSON.parse(row.json_text));
  const initial = validateContent(defaultContent);
  await env.DB.prepare("INSERT OR IGNORE INTO site_content (id, json_text, updated_at) VALUES ('main', ?, ?)")
    .bind(JSON.stringify(initial), new Date().toISOString()).run();
  return initial;
}

function cookieValue(request) {
  const cookie = request.headers.get("Cookie") || "";
  const entry = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith("lumen_session="));
  return entry ? entry.slice("lumen_session=".length) : "";
}

async function getSession(request, env) {
  const token = cookieValue(request);
  if (!token) return null;
  const tokenHash = await digest(token);
  const session = await env.DB.prepare("SELECT role, owner_id, username, csrf_token, expires_at FROM sessions WHERE token_hash = ?")
    .bind(tokenHash).first();
  if (!session || session.expires_at <= Date.now()) {
    if (session) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  return { ...session, tokenHash };
}

async function createSession(response, env, role, ownerId, username) {
  const token = randomHex(32);
  const csrf = randomHex(32);
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  await env.DB.prepare("INSERT INTO sessions (token_hash, csrf_token, role, owner_id, username, expires_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(await digest(token), csrf, role, ownerId, username, expiresAt).run();
  response.headers.append("Set-Cookie", `lumen_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}; Secure`);
  return csrf;
}

function clearSession(response) {
  response.headers.append("Set-Cookie", "lumen_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0; Secure");
}

function checkCsrf(request, session) {
  return request.headers.get("Origin") === new URL(request.url).origin
    && constantTimeEqual(request.headers.get("X-CSRF-Token") || "", session.csrf_token);
}

async function rateLimit(request, env, scope, limit) {
  const windowStart = Math.floor(Date.now() / (RATE_WINDOW_SECONDS * 1000)) * RATE_WINDOW_SECONDS;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const subjectHash = await digest(ip);
  const row = await env.DB.prepare(`
    INSERT INTO rate_limits (scope, subject_hash, window_start, count)
    VALUES (?, ?, ?, 1)
    ON CONFLICT(scope, subject_hash, window_start) DO UPDATE SET count = count + 1
    RETURNING count
  `).bind(scope, subjectHash, windowStart).first();
  if (row.count > limit) throw error("尝试次数过多，请稍后再试。", 429);
  if (windowStart % (RATE_WINDOW_SECONDS * 4) === 0) {
    await env.DB.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(windowStart - RATE_WINDOW_SECONDS * 4).run();
  }
}

function asPost(row, includeMarkdown = true) {
  const post = {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    image: row.image_url,
    status: row.status,
    views: row.views,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at
  };
  if (includeMarkdown) post.markdown = row.markdown;
  return post;
}

function asContribution(row) {
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    description: row.description,
    url: row.url,
    category: row.category,
    icon: row.icon,
    tag: row.tag,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function handleApi(request, env, url, adminPath) {
  const { pathname, searchParams } = url;
  if (pathname === "/api/health" && request.method === "GET") return json({ ok: true });
  if (pathname === "/api/content" && request.method === "GET") return json(await getSiteContent(env));
  if (pathname === "/api/public-content" && request.method === "GET") {
    const content = await getSiteContent(env);
    const result = await env.DB.prepare("SELECT type, name, description, url, category, icon, tag FROM contributions WHERE status = 'approved' ORDER BY created_at DESC").all();
    const entries = result.results || [];
    return json({
      ...content,
      recommendations: [...content.recommendations, ...entries.filter((item) => item.type === "recommendation").map(({ type, ...item }) => item)],
      friends: [...content.friends, ...entries.filter((item) => item.type === "friend").map(({ type, ...item }) => item)]
    });
  }
  if (pathname === "/api/session" && request.method === "GET") {
    const session = await getSession(request, env);
    return json(session?.role === "admin" ? { authenticated: true, csrfToken: session.csrf_token } : { authenticated: false });
  }
  if (pathname === "/api/member-session" && request.method === "GET") {
    const session = await getSession(request, env);
    return json(session?.role === "member"
      ? { authenticated: true, user: { id: session.owner_id, username: session.username }, csrfToken: session.csrf_token }
      : { authenticated: false });
  }
  if (pathname === "/api/register" && request.method === "POST") {
    await rateLimit(request, env, "register", 8);
    const input = await readJson(request);
    if (!input || typeof input !== "object" || Array.isArray(input)
      || typeof input.username !== "string" || !/^[a-zA-Z0-9_]{3,24}$/.test(input.username)
      || typeof input.password !== "string" || input.password.length < 12 || input.password.length > 200) {
      throw error("用户名需为 3–24 位字母、数字或下划线，密码至少 12 位。");
    }
    const id = randomHex();
    try {
      await env.DB.prepare("INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)")
        .bind(id, input.username, await passwordHash(input.password), new Date().toISOString()).run();
    } catch (cause) {
      if (String(cause.message).toLowerCase().includes("unique")) throw error("这个用户名已被使用。", 409);
      throw cause;
    }
    const response = json({ ok: true, user: { id, username: input.username } }, 201);
    await createSession(response, env, "member", id, input.username);
    return response;
  }
  if (pathname === "/api/member-login" && request.method === "POST") {
    await rateLimit(request, env, "member-login", 8);
    const input = await readJson(request);
    if (!input || typeof input.username !== "string" || typeof input.password !== "string") throw error("登录信息格式不正确。");
    const user = await env.DB.prepare("SELECT id, username, password_hash FROM users WHERE username = ? COLLATE NOCASE").bind(input.username).first();
    if (!user || !(await verifyPassword(input.password, user.password_hash))) throw error("账号或密码不正确。", 401);
    const response = json({ ok: true, user: { id: user.id, username: user.username } });
    await createSession(response, env, "member", user.id, user.username);
    return response;
  }
  if (pathname === "/api/login" && request.method === "POST") {
    await rateLimit(request, env, "admin-login", 8);
    const input = await readJson(request);
    if (!input || !constantTimeEqual(input.username || "", env.ADMIN_USERNAME || "")
      || !constantTimeEqual(input.password || "", env.ADMIN_PASSWORD || "")
      || !env.ADMIN_USERNAME || String(env.ADMIN_PASSWORD || "").length < 12) {
      throw error("账号或密码不正确。", 401);
    }
    const response = json({ ok: true });
    await createSession(response, env, "admin", "admin", env.ADMIN_USERNAME);
    return response;
  }
  if (["/api/logout", "/api/member-logout"].includes(pathname) && request.method === "POST") {
    const session = await getSession(request, env);
    const role = pathname === "/api/logout" ? "admin" : "member";
    if (session?.role !== role) throw error("请先登录。", 401);
    if (!checkCsrf(request, session)) throw error("请求来源校验失败。", 403);
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(session.tokenHash).run();
    const response = json({ ok: true });
    clearSession(response);
    return response;
  }
  if (pathname === "/api/content" && request.method === "PUT") {
    const session = await getSession(request, env);
    if (session?.role !== "admin") throw error("需要管理员登录。", 401);
    if (!checkCsrf(request, session)) throw error("请求来源校验失败。", 403);
    const next = validateContent(await readJson(request));
    await env.DB.prepare("INSERT INTO site_content (id, json_text, updated_at) VALUES ('main', ?, ?) ON CONFLICT(id) DO UPDATE SET json_text = excluded.json_text, updated_at = excluded.updated_at")
      .bind(JSON.stringify(next), new Date().toISOString()).run();
    return json({ ok: true });
  }
  if (pathname === "/api/posts" && request.method === "GET") {
    const sort = searchParams.get("sort") === "popular" ? "views DESC, published_at DESC" : "published_at DESC";
    const rows = await env.DB.prepare(`SELECT * FROM posts WHERE status = 'published' ORDER BY ${sort}`).all();
    return json((rows.results || []).map((row) => asPost(row, false)));
  }
  const postMatch = pathname.match(/^\/api\/posts\/([\p{Letter}\p{Number}-]+)$/u);
  if (postMatch && request.method === "GET") {
    const row = await env.DB.prepare("SELECT * FROM posts WHERE slug = ? AND status = 'published'").bind(postMatch[1]).first();
    if (!row) throw error("没有找到这篇文章。", 404);
    const updated = await env.DB.prepare("UPDATE posts SET views = views + 1 WHERE id = ? RETURNING views").bind(row.id).first();
    return json(asPost({ ...row, views: updated.views }));
  }
  if (pathname === "/api/contributions" && request.method === "GET") {
    const type = searchParams.get("type");
    const rows = await env.DB.prepare("SELECT id, type, name, description, url, category, icon, tag, status, created_at, updated_at FROM contributions WHERE status = 'approved' AND (? IS NULL OR type = ?) ORDER BY created_at DESC")
      .bind(type, type).all();
    return json(rows.results || []);
  }
  if (pathname === "/api/my-contributions" && request.method === "GET") {
    const session = await getSession(request, env);
    if (session?.role !== "member") throw error("请先登录用户账号。", 401);
    const rows = await env.DB.prepare("SELECT * FROM contributions WHERE owner_id = ? ORDER BY created_at DESC").bind(session.owner_id).all();
    return json((rows.results || []).map(asContribution));
  }
  if (pathname === "/api/contributions" && request.method === "POST") {
    await rateLimit(request, env, "contribution", 12);
    const session = await getSession(request, env);
    if (session?.role !== "member") throw error("请先注册或登录后投稿。", 401);
    if (!checkCsrf(request, session)) throw error("请求来源校验失败。", 403);
    const entry = validateContribution(await readJson(request));
    const id = randomHex();
    const now = new Date().toISOString();
    await env.DB.prepare("INSERT INTO contributions (id, type, name, description, url, category, icon, tag, owner_id, owner_name, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)")
      .bind(id, entry.type, entry.name, entry.description, entry.url, entry.category, entry.icon, entry.tag, session.owner_id, session.username, now, now).run();
    return json({ ok: true, id, status: "pending" }, 201);
  }
  const contributionMatch = pathname.match(/^\/api\/contributions\/([a-f0-9]{32})$/);
  if (contributionMatch && request.method === "PUT") {
    const session = await getSession(request, env);
    if (session?.role !== "member") throw error("请先登录用户账号。", 401);
    if (!checkCsrf(request, session)) throw error("请求来源校验失败。", 403);
    const old = await env.DB.prepare("SELECT id FROM contributions WHERE id = ? AND owner_id = ?").bind(contributionMatch[1], session.owner_id).first();
    if (!old) throw error("没有找到你可编辑的投稿。", 404);
    const entry = validateContribution(await readJson(request));
    await env.DB.prepare("UPDATE contributions SET type = ?, name = ?, description = ?, url = ?, category = ?, icon = ?, tag = ?, status = 'pending', updated_at = ? WHERE id = ? AND owner_id = ?")
      .bind(entry.type, entry.name, entry.description, entry.url, entry.category, entry.icon, entry.tag, new Date().toISOString(), old.id, session.owner_id).run();
    return json({ ok: true, status: "pending" });
  }
  if (pathname === "/api/admin/contributions" && request.method === "GET") {
    const session = await getSession(request, env);
    if (session?.role !== "admin") throw error("需要管理员登录。", 401);
    const rows = await env.DB.prepare("SELECT * FROM contributions ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC").all();
    return json((rows.results || []).map(asContribution));
  }
  const reviewMatch = pathname.match(/^\/api\/admin\/contributions\/([a-f0-9]{32})$/);
  if (reviewMatch && ["PATCH", "DELETE"].includes(request.method)) {
    const session = await getSession(request, env);
    if (session?.role !== "admin") throw error("需要管理员登录。", 401);
    if (!checkCsrf(request, session)) throw error("请求来源校验失败。", 403);
    if (request.method === "DELETE") {
      const result = await env.DB.prepare("DELETE FROM contributions WHERE id = ?").bind(reviewMatch[1]).run();
      if (!result.meta.changes) throw error("没有找到这条投稿。", 404);
      return json({ ok: true });
    }
    const input = await readJson(request);
    if (!["pending", "approved", "rejected"].includes(input?.status)) throw error("审核状态不正确.");
    const result = await env.DB.prepare("UPDATE contributions SET status = ?, updated_at = ? WHERE id = ?")
      .bind(input.status, new Date().toISOString(), reviewMatch[1]).run();
    if (!result.meta.changes) throw error("没有找到这条投稿。", 404);
    return json({ ok: true });
  }
  if (pathname === "/api/admin/posts" && request.method === "GET") {
    const session = await getSession(request, env);
    if (session?.role !== "admin") throw error("需要管理员登录。", 401);
    const rows = await env.DB.prepare("SELECT * FROM posts ORDER BY updated_at DESC").all();
    return json((rows.results || []).map((row) => asPost(row)));
  }
  if (pathname === "/api/admin/posts" && request.method === "POST") {
    const session = await getSession(request, env);
    if (session?.role !== "admin") throw error("需要管理员登录。", 401);
    if (!checkCsrf(request, session)) throw error("请求来源校验失败。", 403);
    const post = validatePost(await readJson(request));
    const id = randomHex();
    const now = new Date().toISOString();
    try {
      await env.DB.prepare("INSERT INTO posts (id, slug, title, summary, markdown, image_url, status, views, created_at, updated_at, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)")
        .bind(id, post.slug, post.title, post.summary, post.markdown, post.image, post.status, now, now, post.status === "published" ? now : "").run();
    } catch (cause) {
      if (String(cause.message).toLowerCase().includes("unique")) throw error("这个文章路径已存在。", 409);
      throw cause;
    }
    return json({ ok: true, id }, 201);
  }
  const adminPostMatch = pathname.match(/^\/api\/admin\/posts\/([a-f0-9]{32})$/);
  if (adminPostMatch && ["PUT", "DELETE"].includes(request.method)) {
    const session = await getSession(request, env);
    if (session?.role !== "admin") throw error("需要管理员登录。", 401);
    if (!checkCsrf(request, session)) throw error("请求来源校验失败。", 403);
    if (request.method === "DELETE") {
      const result = await env.DB.prepare("DELETE FROM posts WHERE id = ?").bind(adminPostMatch[1]).run();
      if (!result.meta.changes) throw error("没有找到这篇文章。", 404);
      return json({ ok: true });
    }
    const post = validatePost(await readJson(request));
    const old = await env.DB.prepare("SELECT published_at FROM posts WHERE id = ?").bind(adminPostMatch[1]).first();
    if (!old) throw error("没有找到这篇文章。", 404);
    const now = new Date().toISOString();
    try {
      await env.DB.prepare("UPDATE posts SET slug = ?, title = ?, summary = ?, markdown = ?, image_url = ?, status = ?, updated_at = ?, published_at = ? WHERE id = ?")
        .bind(post.slug, post.title, post.summary, post.markdown, post.image, post.status, now, post.status === "published" ? old.published_at || now : "", adminPostMatch[1]).run();
    } catch (cause) {
      if (String(cause.message).toLowerCase().includes("unique")) throw error("这个文章路径已存在。", 409);
      throw cause;
    }
    return json({ ok: true });
  }
  throw error("没有找到这个 API。", 404);
}

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("Content-Security-Policy", "default-src 'self'; img-src 'self' https: data:; media-src 'self' https: blob:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      const adminPath = validateAdminPath(env.ADMIN_PATH);
      if (url.pathname.startsWith("/api/")) {
        return withSecurityHeaders(await handleApi(request, env, url, adminPath));
      }
      if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "没有找到这个页面。" }, 404);
      if (url.pathname === adminPath || url.pathname === `${adminPath}/`) {
        return withSecurityHeaders(await env.ASSETS.fetch(new Request(new URL("/admin", url), request)));
      }
      if (url.pathname.startsWith(`${adminPath}/`)) {
        const page = url.pathname.slice(adminPath.length + 1).replace(/\/+$/, "");
        if (!ADMIN_PAGES.has(page)) return json({ error: "没有找到这个管理页面。" }, 404);
        const session = await getSession(request, env);
        if (session?.role !== "admin") return Response.redirect(new URL(adminPath, url), 303);
        return withSecurityHeaders(await env.ASSETS.fetch(new Request(new URL(`/admin-pages/${page}`, url), request)));
      }
      if (PUBLIC_PAGES.has(url.pathname.slice(1))) {
        return withSecurityHeaders(await env.ASSETS.fetch(new Request(new URL(`/pages/${url.pathname.slice(1)}`, url), request)));
      }
      if (url.pathname.startsWith("/blog/")) {
        return withSecurityHeaders(await env.ASSETS.fetch(new Request(new URL("/pages/post", url), request)));
      }
      if (url.pathname.startsWith("/navigation/")) {
        return withSecurityHeaders(await env.ASSETS.fetch(new Request(new URL("/pages/navigation", url), request)));
      }
      return withSecurityHeaders(await env.ASSETS.fetch(request));
    } catch (cause) {
      const status = cause.status || 500;
      if (status === 500) console.error("Worker request failed", cause);
      return withSecurityHeaders(json({ error: status === 500 ? "服务器暂时无法处理请求。" : cause.message }, status));
    }
  }
};
