const API_BASE = "/api";
const PAGE_SLUGS = new Set(["home-card", "visibility", "navigation", "recommendations", "friends"]);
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
    form.elements.groups.value = JSON.stringify(content.groups, null, 2);
  } else if (module === "recommendations") {
    form.elements.recommendations.value = JSON.stringify(content.recommendations, null, 2);
  } else if (module === "friends") {
    form.elements.friends.value = JSON.stringify(content.friends, null, 2);
  }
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
    content.groups = JSON.parse(form.elements.groups.value);
  } else if (module === "recommendations") {
    content.recommendations = JSON.parse(form.elements.recommendations.value);
  } else if (module === "friends") {
    content.friends = JSON.parse(form.elements.friends.value);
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
  const content = await api("/content");
  fillModule(currentSlug, content);

  document.querySelector("#logout-button").addEventListener("click", async () => {
    try {
      await api("/logout", { method: "POST" });
      csrfToken = "";
      window.location.assign(adminBase);
    } catch (error) {
      document.querySelector("#save-message").textContent = error.message;
    }
  });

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
      message.textContent = error instanceof SyntaxError
        ? "JSON 格式有误，请检查逗号、引号和方括号。"
        : error.message;
    }
  });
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
