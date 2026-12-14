import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createFrontendServer } from "../frontend.mjs";
import { createApplication } from "../server.mjs";

const password = "test-only-password-12345";
let backend;
let frontend;
let tempDirectory;
let frontendUrl;

before(async () => {
  tempDirectory = await mkdtemp(path.join(os.tmpdir(), "lumen-frontend-test-"));
  const application = createApplication({
    username: "test-admin",
    password,
    adminPath: "/private-garden",
    contentFile: path.join(tempDirectory, "site-content.json"),
    communityFile: path.join(tempDirectory, "community-content.json")
  });
  backend = await application.listen(0, "127.0.0.1");
  frontend = createFrontendServer({
    backendOrigin: `http://127.0.0.1:${backend.address().port}`,
    adminPath: "/private-garden"
  });
  await new Promise((resolve, reject) => {
    frontend.once("error", reject);
    frontend.listen(0, "127.0.0.1", resolve);
  });
  frontendUrl = `http://127.0.0.1:${frontend.address().port}`;
});

after(async () => {
  if (frontend?.listening) await new Promise((resolve, reject) => frontend.close((error) => error ? reject(error) : resolve()));
  if (backend) await new Promise((resolve, reject) => backend.close((error) => error ? reject(error) : resolve()));
  if (tempDirectory) await rm(tempDirectory, { recursive: true, force: true });
});

test("serves static pages on the frontend and proxies API health to the backend", async () => {
  const home = await fetch(frontendUrl);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /最近更新/);

  const blogArticle = await fetch(`${frontendUrl}/blog/a-sample-post`);
  assert.equal(blogArticle.status, 200);
  assert.match(await blogArticle.text(), /data-page="post"/);

  const health = await fetch(`${frontendUrl}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true });
  assert.equal((await fetch(`${frontendUrl}/admin.html`)).status, 404);
});

test("preserves same-origin host and session cookies through the frontend proxy", async () => {
  const login = await fetch(`${frontendUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "test-admin", password })
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];

  const session = await fetch(`${frontendUrl}/api/session`, { headers: { Cookie: cookie } });
  const { authenticated, csrfToken } = await session.json();
  assert.equal(authenticated, true);

  const content = await (await fetch(`${frontendUrl}/api/content`, { headers: { Cookie: cookie } })).json();
  const update = await fetch(`${frontendUrl}/api/content`, {
    method: "PUT",
    headers: {
      Cookie: cookie,
      Origin: frontendUrl,
      "X-CSRF-Token": csrfToken,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ ...content, siteName: "代理测试" })
  });
  assert.equal(update.status, 200);

  const adminPage = await fetch(`${frontendUrl}/private-garden/blog`, { headers: { Cookie: cookie } });
  assert.equal(adminPage.status, 200);
  assert.match(await adminPage.text(), /博客文章/);
});
