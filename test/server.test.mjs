import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApplication, configuredAdminPath } from "../server.mjs";

const password = "test-only-password-12345";
let baseUrl;
let server;
let tempDirectory;
let communityFile;

before(async () => {
  tempDirectory = await mkdtemp(path.join(os.tmpdir(), "lumen-navigation-test-"));
  communityFile = path.join(tempDirectory, "community-content.json");
  const app = createApplication({
    username: "test-admin",
    password,
    adminPath: "/private-garden",
    contentFile: path.join(tempDirectory, "site-content.json"),
    communityFile
  });
  server = await app.listen(0, "127.0.0.1");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (tempDirectory) await rm(tempDirectory, { recursive: true, force: true });
});

test("serves the public page and protects each admin module behind the configured path", async () => {
  const home = await fetch(baseUrl);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /最近更新/);

  const admin = await fetch(`${baseUrl}/private-garden`);
  assert.equal(admin.status, 200);
  assert.match(await admin.text(), /内容工作室/);
  const protectedPage = await fetch(`${baseUrl}/private-garden/home-card`, { redirect: "manual" });
  assert.equal(protectedPage.status, 303);
  assert.equal(protectedPage.headers.get("location"), "/private-garden");
  assert.equal((await fetch(`${baseUrl}/admin.html`)).status, 404);
  assert.equal((await fetch(`${baseUrl}/admin-pages/home-card.html`)).status, 404);
  for (const route of ["/navigation", "/navigation/everyday", "/recommendations", "/friends", "/blog", "/contribute"]) {
    assert.equal((await fetch(`${baseUrl}${route}`)).status, 200);
  }
  for (const slug of ["blog", "submissions"]) {
    const protectedModule = await fetch(`${baseUrl}/private-garden/${slug}`, { redirect: "manual" });
    assert.equal(protectedModule.status, 303);
  }
});

test("rejects content writes without an authenticated session", async () => {
  const response = await fetch(`${baseUrl}/api/content`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({})
  });
  assert.equal(response.status, 401);
});

test("authenticates, enforces same-origin CSRF checks, validates and persists content", async () => {
  const failedLogin = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "test-admin", password: "wrong-password" })
  });
  assert.equal(failedLogin.status, 401);

  const login = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "test-admin", password })
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  for (const [slug, heading] of [
    ["home-card", "首页小卡片"],
    ["visibility", "首页展示内容"],
    ["navigation", "编辑导航分类"],
    ["recommendations", "站长推荐"],
    ["friends", "友链管理"]
  ]) {
    const modulePage = await fetch(`${baseUrl}/private-garden/${slug}`, { headers: { Cookie: cookie } });
    assert.equal(modulePage.status, 200);
    assert.match(await modulePage.text(), new RegExp(heading));
  }
  const session = await fetch(`${baseUrl}/api/session`, { headers: { Cookie: cookie } });
  const { csrfToken } = await session.json();
  const existing = await (await fetch(`${baseUrl}/api/content`)).json();
  const updated = { ...existing, siteName: "我的花园" };

  const crossOrigin = await fetch(`${baseUrl}/api/content`, {
    method: "PUT",
    headers: {
      Cookie: cookie,
      Origin: "https://not-my-site.example",
      "X-CSRF-Token": csrfToken,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(updated)
  });
  assert.equal(crossOrigin.status, 403);

  const invalid = await fetch(`${baseUrl}/api/content`, {
    method: "PUT",
    headers: {
      Cookie: cookie,
      Origin: baseUrl,
      "X-CSRF-Token": csrfToken,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ ...updated, friends: [{ name: "坏链接", description: "", url: "javascript:alert(1)" }] })
  });
  assert.equal(invalid.status, 400);

  const save = await fetch(`${baseUrl}/api/content`, {
    method: "PUT",
    headers: {
      Cookie: cookie,
      Origin: baseUrl,
      "X-CSRF-Token": csrfToken,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(updated)
  });
  assert.equal(save.status, 200);
  assert.equal((await (await fetch(`${baseUrl}/api/content`)).json()).siteName, "我的花园");
  assert.equal(JSON.parse(await readFile(path.join(tempDirectory, "site-content.json"), "utf8")).siteName, "我的花园");
});

test("rejects weak admin passwords and unsafe login paths", () => {
  assert.throws(() => createApplication({ username: "admin", password: "short", adminPath: "/admin" }), /at least 12/);
  const previous = process.env.ADMIN_PATH;
  process.env.ADMIN_PATH = "/../leak";
  assert.throws(() => configuredAdminPath(), /non-root URL path/);
  if (previous === undefined) delete process.env.ADMIN_PATH;
  else process.env.ADMIN_PATH = previous;
});

test("registered contributors can only edit their own submissions and edits return to moderation", async () => {
  const register = await fetch(`${baseUrl}/api/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "garden_user", password: "community-password-123" })
  });
  assert.equal(register.status, 201);
  const memberCookie = register.headers.get("set-cookie").split(";")[0];
  const memberSession = await (await fetch(`${baseUrl}/api/member-session`, {
    headers: { Cookie: memberCookie }
  })).json();
  assert.equal((await fetch(`${baseUrl}/api/admin/posts`, { headers: { Cookie: memberCookie } })).status, 401);

  const contribution = await fetch(`${baseUrl}/api/contributions`, {
    method: "POST",
    headers: {
      Cookie: memberCookie,
      Origin: baseUrl,
      "X-CSRF-Token": memberSession.csrfToken,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      type: "friend",
      name: "我的花园",
      description: "分享日常",
      url: "https://example.com/",
      category: "生活"
    })
  });
  assert.equal(contribution.status, 201);
  const { id } = await contribution.json();

  const secondRegister = await fetch(`${baseUrl}/api/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "another_user", password: "another-community-password-123" })
  });
  assert.equal(secondRegister.status, 201);
  const otherCookie = secondRegister.headers.get("set-cookie").split(";")[0];
  const otherSession = await (await fetch(`${baseUrl}/api/member-session`, {
    headers: { Cookie: otherCookie }
  })).json();
  const otherEdit = await fetch(`${baseUrl}/api/contributions/${id}`, {
    method: "PUT",
    headers: {
      Cookie: otherCookie,
      Origin: baseUrl,
      "X-CSRF-Token": otherSession.csrfToken,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ type: "friend", name: "冒名", description: "不允许", url: "https://example.org/" })
  });
  assert.equal(otherEdit.status, 404);

  const adminLogin = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "test-admin", password })
  });
  const adminCookie = adminLogin.headers.get("set-cookie").split(";")[0];
  const adminSession = await (await fetch(`${baseUrl}/api/session`, { headers: { Cookie: adminCookie } })).json();
  const approved = await fetch(`${baseUrl}/api/admin/contributions/${id}`, {
    method: "PATCH",
    headers: {
      Cookie: adminCookie,
      Origin: baseUrl,
      "X-CSRF-Token": adminSession.csrfToken,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ status: "approved" })
  });
  assert.equal(approved.status, 200);
  assert.equal((await (await fetch(`${baseUrl}/api/public-content`)).json()).friends.at(-1).name, "我的花园");

  const ownEdit = await fetch(`${baseUrl}/api/contributions/${id}`, {
    method: "PUT",
    headers: {
      Cookie: memberCookie,
      Origin: baseUrl,
      "X-CSRF-Token": memberSession.csrfToken,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ type: "friend", name: "更新花园", description: "更新内容", url: "https://example.com/" })
  });
  assert.equal(ownEdit.status, 200);
  assert.equal((await (await fetch(`${baseUrl}/api/public-content`)).json()).friends.some((friend) => friend.name === "更新花园"), false);
  assert.equal(JSON.parse(await readFile(communityFile, "utf8")).contributions[0].status, "pending");
});

test("admin blog posts are moderated, stored as Markdown, and popularity counts views", async () => {
  const login = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "test-admin", password })
  });
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const session = await (await fetch(`${baseUrl}/api/session`, { headers: { Cookie: cookie } })).json();
  const created = await fetch(`${baseUrl}/api/admin/posts`, {
    method: "POST",
    headers: {
      Cookie: cookie,
      Origin: baseUrl,
      "X-CSRF-Token": session.csrfToken,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      title: "Markdown 测试文章",
      slug: "markdown-test",
      summary: "含代码和公式",
      markdown: "# 你好\n\n```js\nalert(1)\n```\n\n$E = mc^2$",
      status: "published"
    })
  });
  assert.equal(created.status, 201);
  const firstView = await fetch(`${baseUrl}/api/posts/markdown-test`);
  assert.equal(firstView.status, 200);
  const post = await firstView.json();
  assert.match(post.markdown, /E = mc\^2/);
  assert.equal(post.views, 1);
  assert.equal((await (await fetch(`${baseUrl}/api/posts?sort=popular`)).json())[0].views, 1);
});
