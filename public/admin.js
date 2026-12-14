const loginPanel = document.querySelector("#login-panel");
const editorPanel = document.querySelector("#editor-panel");
const loginMessage = document.querySelector("#login-message");
const saveMessage = document.querySelector("#save-message");
let csrfToken = "";

async function api(url, options = {}) {
  const response = await fetch(url, {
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

function showLogin() {
  editorPanel.hidden = true;
  loginPanel.hidden = false;
}

function showEditor() {
  loginPanel.hidden = true;
  editorPanel.hidden = false;
}

function fillForm(content) {
  const form = document.querySelector("#content-form");
  form.elements.siteName.value = content.siteName;
  form.elements.subtitle.value = content.subtitle;
  form.elements.announcement.value = content.announcement;
  form.elements.showNavigation.checked = content.sections.navigation;
  form.elements.showRecommendations.checked = content.sections.recommendations;
  form.elements.showFriends.checked = content.sections.friends;
  form.elements.groups.value = JSON.stringify(content.groups, null, 2);
  form.elements.recommendations.value = JSON.stringify(content.recommendations, null, 2);
  form.elements.friends.value = JSON.stringify(content.friends, null, 2);
}

async function loadContent() {
  const content = await api("/api/content");
  fillForm(content);
}

async function init() {
  try {
    const session = await api("/api/session");
    if (!session.authenticated) {
      showLogin();
      return;
    }
    csrfToken = session.csrfToken;
    await loadContent();
    showEditor();
  } catch (error) {
    showLogin();
    loginMessage.textContent = error.message;
  }
}

document.querySelector("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  loginMessage.textContent = "";
  const form = new FormData(event.currentTarget);
  try {
    await api("/api/login", {
      method: "POST",
      headers: {},
      body: JSON.stringify({
        username: form.get("username"),
        password: form.get("password")
      })
    });
    const session = await api("/api/session");
    csrfToken = session.csrfToken;
    await loadContent();
    showEditor();
  } catch (error) {
    loginMessage.textContent = error.message;
  }
});

document.querySelector("#content-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  saveMessage.textContent = "正在保存…";
  try {
    const content = {
      siteName: form.elements.siteName.value,
      subtitle: form.elements.subtitle.value,
      announcement: form.elements.announcement.value,
      sections: {
        navigation: form.elements.showNavigation.checked,
        recommendations: form.elements.showRecommendations.checked,
        friends: form.elements.showFriends.checked
      },
      groups: JSON.parse(form.elements.groups.value),
      recommendations: JSON.parse(form.elements.recommendations.value),
      friends: JSON.parse(form.elements.friends.value)
    };
    await api("/api/content", { method: "PUT", body: JSON.stringify(content) });
    saveMessage.textContent = "保存成功，首页内容已经更新。";
  } catch (error) {
    saveMessage.textContent = error instanceof SyntaxError
      ? "JSON 格式有误，请检查逗号、引号和方括号。"
      : error.message;
  }
});

document.querySelector("#logout-button").addEventListener("click", async () => {
  try {
    await api("/api/logout", { method: "POST" });
    csrfToken = "";
    showLogin();
    document.querySelector("#password").value = "";
  } catch (error) {
    saveMessage.textContent = error.message;
  }
});

init();
