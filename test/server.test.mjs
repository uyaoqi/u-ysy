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

before(async () => {
  tempDirectory = await mkdtemp(path.join(os.tmpdir(), "lumen-navigation-test-"));
  const app = createApplication({
    username: "test-admin",
    password,
    adminPath: "/private-garden",
    contentFile: path.join(tempDirectory, "site-content.json")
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
  assert.match(await home.text(), /灵感导航/);

  const admin = await fetch(`${baseUrl}/private-garden`);
  assert.equal(admin.status, 200);
  assert.match(await admin.text(), /内容工作室/);
  const protectedPage = await fetch(`${baseUrl}/private-garden/home-card`, { redirect: "manual" });
  assert.equal(protectedPage.status, 303);
  assert.equal(protectedPage.headers.get("location"), "/private-garden");
  assert.equal((await fetch(`${baseUrl}/admin.html`)).status, 404);
  assert.equal((await fetch(`${baseUrl}/admin-pages/home-card.html`)).status, 404);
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
