const API_BASE = "/api";
const PAGE_SLUGS = new Set(["home-card", "visibility", "navigation", "recommendations", "friends", "blog", "submissions"]);
const currentPath = window.location.pathname.replace(/\/+$/, "");
const pathParts = currentPath.split("/").filter(Boolean);
const currentSlug = PAGE_SLUGS.has(pathParts.at(-1)) ? pathParts.pop() : null;
const adminBase = `/${pathParts.join("/")}`;
let csrfToken = "";

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
      ...options.headers
    }
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "请求失败，请稍后重试。");
  return body;
}

function showLoginError(message) {
  const target = document.querySelector("#login-message");
  if (target) target.textContent = message;
}

async function initLoginPage() {
  const form = document.querySelector("#login-form");
  try {
    const session = await api("/session");
    if (session.authenticated) {
      window.location.replace(`${adminBase}/home-card`);
      return;
    }
  } catch (error) {
    showLoginError(error.message);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    showLoginError("");
    const credentials = new FormData(form);
    try {
      await api("/login", {
        method: "POST",
        body: JSON.stringify({
          username: credentials.get("username"),
          password: credentials.get("password")
        })
      });
      window.location.assign(`${adminBase}/home-card`);
    } catch (error) {
      showLoginError(error.message);
    }
  });
}

function setNavigationLinks() {
  document.querySelectorAll("[data-admin-route]").forEach((link) => {
    const route = link.dataset.adminRoute;
    link.href = `${adminBase}/${route}`;
    if (route === currentSlug) link.setAttribute("aria-current", "page");
  });
}

function linkMarkdown(items, type) {
  return items.map((item) => {
    const description = String(item.description || "").replaceAll("\n", " ").replaceAll(" · ", " ");
    const details = type === "friends"
      ? [`category=${item.category || ""}`]
      : [`icon=${item.icon || "spark"}`, `tag=${item.tag || ""}`];
    return `- [${item.name}](${item.url}) — ${description} · ${details.join(" · ")}`;
  }).join("\n");
}

function groupsMarkdown(groups) {
  return groups.map((group) => [
    `## ${group.title} · icon=${group.icon || "spark"}`,
    ...group.items.map((item) => linkMarkdown([item], "recommendations"))
  ].join("\n")).join("\n\n");
}

function parseMarkdownItems(markdown, type) {
  const items = [];
  for (const [index, rawLine] of markdown.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^- \[([^\]]+)\]\((https?:\/\/[^)\s]+)\)(?:\s+—\s*(.*))?$/);
    if (!match) throw new Error(`第 ${index + 1} 行格式不正确，请使用 - [名称](https://链接) — 介绍。`);
    const [description = "", ...metadata] = (match[3] || "").split(" · ");
    const fields = Object.fromEntries(metadata.map((part) => {
      const separator = part.indexOf("=");
      return separator < 0 ? [part, ""] : [part.slice(0, separator), part.slice(separator + 1)];
    }));
    items.push({
      name: match[1].trim(),
      description: description.trim(),
      url: match[2],
      ...(type === "friends"
        ? { category: fields.category || "" }
        : { icon: fields.icon || "spark", tag: fields.tag || "" })
    });
  }
  return items;
}

function parseGroupsMarkdown(markdown) {
  const groups = [];
  for (const [index, rawLine] of markdown.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = line.match(/^##\s+(.+?)(?:\s+·\s+icon=([a-zA-Z0-9_-]+))?$/);
    if (heading) {
      const title = heading[1].trim();
      groups.push({
        id: title.toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40) || `group-${groups.length + 1}`,
        title,
        icon: heading[2] || "spark",
        items: []
      });
      continue;
    }
    if (!groups.length) throw new Error(`第 ${index + 1} 行前需要先添加分类标题（## 分类名称）。`);
    groups.at(-1).items.push(...parseMarkdownItems(line, "recommendations"));
  }
  return groups;
}

function fillModule(module, content) {
  const form = document.querySelector("#module-form");
  if (module === "home-card") {
    form.elements.siteName.value = content.siteName;
    form.elements.subtitle.value = content.subtitle;
    form.elements.announcement.value = content.announcement;
  } else if (module === "visibility") {
    form.elements.showNavigation.checked = content.sections.navigation;
    form.elements.showRecommendations.checked = content.sections.recommendations;
    form.elements.showFriends.checked = content.sections.friends;
  } else if (module === "navigation") {
    form.elements.groupsMarkdown.value = groupsMarkdown(content.groups);
  } else if (module === "recommendations") {
    form.elements.recommendationsMarkdown.value = linkMarkdown(content.recommendations, module);
  } else if (module === "friends") {
    form.elements.friendsMarkdown.value = linkMarkdown(content.friends, module);
  }
  const editor = form.querySelector("textarea");
  if (editor) editor.dispatchEvent(new Event("input", { bubbles: true }));
}

function updateModule(module, content, form) {
  if (module === "home-card") {
    content.siteName = form.elements.siteName.value;
    content.subtitle = form.elements.subtitle.value;
    content.announcement = form.elements.announcement.value;
  } else if (module === "visibility") {
    content.sections = {
      navigation: form.elements.showNavigation.checked,
      recommendations: form.elements.showRecommendations.checked,
      friends: form.elements.showFriends.checked
    };
  } else if (module === "navigation") {
    content.groups = parseGroupsMarkdown(form.elements.groupsMarkdown.value);
  } else if (module === "recommendations") {
    content.recommendations = parseMarkdownItems(form.elements.recommendationsMarkdown.value, module);
  } else if (module === "friends") {
    content.friends = parseMarkdownItems(form.elements.friendsMarkdown.value, module);
  }
  return content;
}

async function initModulePage() {
  setNavigationLinks();
  const session = await api("/session");
  if (!session.authenticated) {
    window.location.replace(adminBase);
    return;
  }
  csrfToken = session.csrfToken;
  if (currentSlug === "blog") return initAdminBlogPage();
  if (currentSlug === "submissions") return initAdminSubmissionsPage();
  const content = await api("/content");
  fillModule(currentSlug, content);

  installAdminLogout();
  initAdminSidebar();

  document.querySelector("#module-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = document.querySelector("#save-message");
    message.textContent = "正在保存…";
    try {
      const currentContent = await api("/content");
      const nextContent = updateModule(currentSlug, currentContent, form);
      await api("/content", { method: "PUT", body: JSON.stringify(nextContent) });
      message.textContent = "保存成功，当前模块已更新。";
    } catch (error) {
      message.textContent = error.message;
    }
  });
}

function installAdminLogout() {
  const logout = document.querySelector("#logout-button");
  logout.addEventListener("click", async () => {
    try {
      await api("/logout", { method: "POST" });
      csrfToken = "";
      window.location.assign(adminBase);
    } catch (error) {
      const message = document.querySelector("#save-message") || document.querySelector("#admin-message");
      if (message) message.textContent = error.message;
    }
  });
}

function installAdminAuth(session) {
  csrfToken = session.csrfToken;
  installAdminLogout();
  initAdminSidebar();
}

async function initAdminBlogPage() {
  installAdminAuth({ csrfToken });
  const form = document.querySelector("#post-form");
  const list = document.querySelector("#post-list");
  const message = document.querySelector("#save-message");
  let editingId = "";
  let posts = [];

  const renderPosts = () => {
    list.replaceChildren();
    for (const post of posts) {
      const row = document.createElement("article");
      row.className = "contribution-row";
      const copy = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = post.title;
      const meta = document.createElement("p");
      meta.textContent = `${post.status === "published" ? "已发布" : "草稿"} · ${post.views} 次阅读`;
      copy.append(title, meta);
      const actions = document.createElement("div");
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "编辑";
      edit.addEventListener("click", () => {
        editingId = post.id;
        for (const key of ["title", "slug", "summary", "image", "markdown", "status"]) {
          form.elements[key].value = post[key] || "";
        }
        form.elements.markdown.dispatchEvent(new Event("input"));
        message.textContent = `正在编辑「${post.title}」。`;
        form.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "删除";
      remove.addEventListener("click", async () => {
        if (!window.confirm(`删除文章「${post.title}」？`)) return;
        try {
          await api(`/admin/posts/${post.id}`, { method: "DELETE" });
          await loadPosts();
        } catch (error) {
          message.textContent = error.message;
        }
      });
      actions.append(edit, remove);
      row.append(copy, actions);
      list.append(row);
    }
  };
  const loadPosts = async () => {
    posts = await api("/admin/posts");
    renderPosts();
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    message.textContent = "正在保存文章…";
    try {
      const result = await api(editingId ? `/admin/posts/${editingId}` : "/admin/posts", {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(data)
      });
      editingId = result.id || editingId;
      message.textContent = "文章已保存。";
      await loadPosts();
    } catch (error) {
      message.textContent = error.message;
    }
  });
  document.querySelector("#new-post").addEventListener("click", () => {
    editingId = "";
    form.reset();
    form.elements.status.value = "draft";
    message.textContent = "新文章尚未保存。";
    form.elements.markdown.dispatchEvent(new Event("input"));
  });
  await loadPosts();
}

async function initAdminSubmissionsPage() {
  installAdminAuth({ csrfToken });
  const list = document.querySelector("#submission-list");
  const message = document.querySelector("#admin-message");
  const render = async () => {
    const entries = await api("/admin/contributions");
    list.replaceChildren();
    if (!entries.length) {
      list.textContent = "目前没有投稿。";
      return;
    }
    for (const entry of entries) {
      const row = document.createElement("article");
      row.className = "submission-card";
      const title = document.createElement("strong");
      title.textContent = entry.name;
      const detail = document.createElement("p");
      detail.textContent = `${entry.type === "friend" ? "友链" : "站长推荐"} · ${entry.ownerName} · ${entry.status}`;
      const link = document.createElement("a");
      link.href = entry.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = entry.url;
      const description = document.createElement("p");
      description.textContent = entry.description;
      const actions = document.createElement("div");
      actions.className = "submission-actions";
      for (const [status, label] of [["approved", "通过"], ["rejected", "拒绝"], ["pending", "待审核"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.addEventListener("click", async () => {
          try {
            await api(`/admin/contributions/${entry.id}`, {
              method: "PATCH",
              body: JSON.stringify({ status })
            });
            await render();
          } catch (error) {
            message.textContent = error.message;
          }
        });
        actions.append(button);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "删除投稿";
      remove.addEventListener("click", async () => {
        if (!window.confirm(`删除「${entry.name}」的投稿？`)) return;
        try {
          await api(`/admin/contributions/${entry.id}`, { method: "DELETE" });
          await render();
        } catch (error) {
          message.textContent = error.message;
        }
      });
      actions.append(remove);
      row.append(title, detail, link, description, actions);
      list.append(row);
    }
  };
  await render();
}

function initAdminSidebar() {
  const workspace = document.querySelector(".admin-workspace");
  const sidebar = document.querySelector(".admin-sidebar");
  const toggle = document.querySelector(".admin-menu-toggle");
  if (!workspace || !sidebar || !toggle) return;
  const close = () => {
    workspace.classList.remove("sidebar-open");
    toggle.setAttribute("aria-expanded", "false");
  };
  toggle.addEventListener("click", () => {
    const open = workspace.classList.toggle("sidebar-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
  workspace.addEventListener("click", (event) => {
    if (event.target === workspace && workspace.classList.contains("sidebar-open")) close();
  });
  sidebar.querySelector(".admin-sidebar-close")?.addEventListener("click", close);
  sidebar.querySelectorAll("[data-admin-route], .admin-sidebar-home").forEach((link) => link.addEventListener("click", close));
}

if (document.querySelector("#login-form")) {
  initLoginPage();
} else if (currentSlug) {
  initModulePage().catch((error) => {
    const message = document.querySelector("#save-message");
    if (message) message.textContent = error.message;
    else console.error("Could not load the admin module:", error);
  });
}
