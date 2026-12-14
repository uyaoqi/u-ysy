const iconPaths = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  spark: '<path d="m12 2 1.8 7.1L21 12l-7.2 2.9L12 22l-1.8-7.1L3 12l7.2-2.9L12 2Z"/>',
  bubble: '<path d="M20 11.2a7.8 7.8 0 0 1-8 7.5 8.5 8.5 0 0 1-3.1-.6L4 20l1.3-3.7A7.2 7.2 0 0 1 4 11.2a7.8 7.8 0 0 1 8-7.5 7.8 7.8 0 0 1 8 7.5Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5v-12Z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h8m-8 3h6"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/>',
  pen: '<path d="m15 5 4 4M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z"/><path d="M12 20h8"/>',
  shapes: '<rect x="3" y="3" width="8" height="8" rx="2"/><circle cx="17" cy="7" r="4"/><path d="m7 14 4 7H3l4-7Zm10 0 4 7h-8l4-7Z"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.5-3.3 1.7 1.7 0 0 1 1.3-2.8H18a3 3 0 0 0 3-3c0-5-4-8.9-9-8.9Z"/><circle cx="7.5" cy="11" r=".8"/><circle cx="10" cy="7.5" r=".8"/><circle cx="15" cy="8" r=".8"/>',
  code: '<path d="m8 7-5 5 5 5m8-10 5 5-5 5m-2-12-4 14"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .4-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9Z"/><path d="M12 12v7m-3-3 3 3 3-3"/>',
  check: '<path d="m5 12 4 4L19 6"/><circle cx="12" cy="12" r="9"/>',
  translate: '<path d="M4 6h12M10 4v2m4 0c-.5 4-4 8-8 10m1-7c1 3 4 6 7 7m-2 2 4-9 4 9m-6.5-3h5"/>',
  wand: '<path d="m15 4 5 5L8 21l-5-5L15 4Z"/><path d="m13 6 5 5M5 3v4m-2-2h4m12 9v5m-2.5-2.5h5"/>',
  heart: '<path d="M20.8 8.8c0 4.1-8.8 10-8.8 10s-8.8-5.9-8.8-10A4.6 4.6 0 0 1 12 6.1a4.6 4.6 0 0 1 8.8 2.7Z"/>',
  moon: '<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.7 8.7 0 1 0 20.5 14.2Z"/>',
  arrow: '<path d="M7 17 17 7M7 7h10v10"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>'
};

const palette = ["tone-sage", "tone-peach", "tone-lilac", "tone-blue"];
const icon = (name, className = "") => {
  const paths = iconPaths[name] || iconPaths.spark;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.65");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  if (className) svg.setAttribute("class", className);
  svg.innerHTML = paths;
  return svg;
};

const safeUrl = (value) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

const makeExternalLink = (url, className) => {
  const link = document.createElement("a");
  link.className = className;
  link.href = safeUrl(url) || "#";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
};

let content;
let favorites = new Set(JSON.parse(localStorage.getItem("lumen-favorites") || "[]"));
let favoritesOnly = false;
let toastTimer;

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2300);
}

function renderGroups() {
  const container = document.querySelector("#navigation-groups");
  const categoryList = document.querySelector("#category-list");
  container.replaceChildren();
  categoryList.replaceChildren();
  let linkIndex = 0;
  let totalLinks = 0;

  for (const [groupIndex, group] of content.groups.entries()) {
    const section = document.createElement("section");
    section.className = "navigation-group";
    section.id = `group-${group.id}`;
    section.dataset.groupId = group.id;
    const heading = document.createElement("div");
    heading.className = "group-heading";
    const headingIcon = document.createElement("span");
    headingIcon.className = "group-heading-icon";
    headingIcon.append(icon(group.icon));
    const title = document.createElement("h3");
    title.textContent = group.title;
    const groupCount = document.createElement("small");
    groupCount.textContent = `${String(groupIndex + 1).padStart(2, "0")} / ${group.items.length} 个`;
    heading.append(headingIcon, title, groupCount);
    const grid = document.createElement("div");
    grid.className = "link-grid";

    for (const item of group.items) {
      totalLinks++;
      const card = document.createElement("article");
      card.className = `link-card ${palette[linkIndex % palette.length]}`;
      card.dataset.url = item.url;
      card.dataset.search = `${group.title} ${item.name} ${item.description} ${item.tag}`.toLocaleLowerCase();
      const link = makeExternalLink(item.url, "link-card-main");
      const iconWrap = document.createElement("span");
      iconWrap.className = "link-icon-wrap";
      iconWrap.append(icon(item.icon));
      const copy = document.createElement("span");
      copy.className = "link-copy";
      const name = document.createElement("strong");
      name.textContent = item.name;
      const description = document.createElement("small");
      description.textContent = item.description;
      copy.append(name, description);
      const tag = document.createElement("span");
      tag.className = "link-tag";
      tag.textContent = item.tag;
      const favorite = document.createElement("button");
      favorite.className = "favorite-toggle";
      favorite.type = "button";
      favorite.setAttribute("aria-label", `收藏 ${item.name}`);
      favorite.setAttribute("aria-pressed", String(favorites.has(item.url)));
      favorite.classList.toggle("is-favorite", favorites.has(item.url));
      favorite.append(icon("heart"));
      favorite.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (favorites.has(item.url)) {
          favorites.delete(item.url);
          showToast(`已从收藏中移除「${item.name}」`);
        } else {
          favorites.add(item.url);
          showToast(`已收藏「${item.name}」，下次更容易找到`);
        }
        localStorage.setItem("lumen-favorites", JSON.stringify([...favorites]));
        favorite.classList.toggle("is-favorite", favorites.has(item.url));
        favorite.setAttribute("aria-pressed", String(favorites.has(item.url)));
        applyFilters();
      });
      link.append(iconWrap, copy, tag);
      card.append(link, favorite);
      grid.append(card);
      linkIndex++;
    }

    section.append(heading, grid);
    container.append(section);

    const category = document.createElement("a");
    category.className = `category-link${groupIndex === 0 ? " active" : ""}`;
    category.href = `#group-${group.id}`;
    category.append(icon(group.icon));
    const categoryName = document.createElement("span");
    categoryName.textContent = group.title;
    const categoryCount = document.createElement("small");
    categoryCount.textContent = String(group.items.length).padStart(2, "0");
    category.append(categoryName, categoryCount);
    category.addEventListener("click", () => {
      document.querySelectorAll(".category-link").forEach((item) => item.classList.remove("active"));
      category.classList.add("active");
    });
    categoryList.append(category);
  }
  document.querySelector("#link-total").textContent = `${totalLinks} 个好去处`;
  document.querySelector("#site-count").textContent = `${content.groups.length} 个分类 · ${totalLinks} 个好去处`;
}

function renderRecommendations() {
  const list = document.querySelector("#recommendation-list");
  list.replaceChildren();
  content.recommendations.forEach((item, index) => {
    const card = makeExternalLink(item.url, `recommendation-card ${palette[index % palette.length]}`);
    const top = document.createElement("div");
    top.className = "recommendation-top";
    const badge = document.createElement("span");
    badge.className = "recommendation-icon";
    badge.append(icon(item.icon));
    const tag = document.createElement("span");
    tag.className = "recommendation-tag";
    tag.textContent = item.tag;
    top.append(badge, tag);
    const name = document.createElement("strong");
    name.textContent = item.name;
    const description = document.createElement("p");
    description.textContent = item.description;
    card.append(top, name, description);
    list.append(card);
  });
}

function renderFriends() {
  const list = document.querySelector("#friend-list");
  list.replaceChildren();
  content.friends.forEach((friend) => {
    const card = makeExternalLink(friend.url, "friend-card");
    const avatar = document.createElement("span");
    avatar.className = "friend-avatar";
    avatar.textContent = friend.name.slice(0, 1);
    const copy = document.createElement("span");
    copy.className = "friend-copy";
    const name = document.createElement("strong");
    name.textContent = friend.name;
    const description = document.createElement("small");
    description.textContent = friend.description;
    copy.append(name, description);
    const category = document.createElement("span");
    category.className = "friend-category";
    category.textContent = friend.category;
    card.append(avatar, copy, category);
    list.append(card);
  });
}

function applySections() {
  document.querySelector("#navigation").hidden = !content.sections.navigation;
  document.querySelector("#recommendations").hidden = !content.sections.recommendations;
  document.querySelector("#friends").hidden = !content.sections.friends;
  document.querySelector(".category-card").hidden = !content.sections.navigation;
  for (const [section, visible] of Object.entries(content.sections)) {
    const link = document.querySelector(`.top-nav a[href="#${section}"]`);
    if (link) link.hidden = !visible;
  }
}

function applyFilters() {
  const query = document.querySelector("#search-input").value.trim().toLocaleLowerCase();
  let visible = 0;
  document.querySelectorAll(".link-card").forEach((card) => {
    const shown = (!query || card.dataset.search.includes(query))
      && (!favoritesOnly || favorites.has(card.dataset.url));
    card.hidden = !shown;
    if (shown) visible++;
  });
  document.querySelectorAll(".navigation-group").forEach((group) => {
    group.hidden = !group.querySelector(".link-card:not([hidden])");
  });
  document.querySelector("#empty-state").hidden = visible > 0;
  document.querySelector("#favorites-filter").setAttribute("aria-pressed", String(favoritesOnly));
  document.querySelector("#clear-search").hidden = !query;
}

function updateClock() {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 6 ? "晚安，愿你有好梦" : hour < 11 ? "早上好，慢慢来" : hour < 18 ? "午后好，记得喝水" : "晚上好，今天辛苦啦";
  const time = new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
  document.querySelector("#clock").textContent = `${greeting} · ${time}`;
}

function setupInteractions() {
  const search = document.querySelector("#search-input");
  search.addEventListener("input", applyFilters);
  document.querySelector("#clear-search").addEventListener("click", () => {
    search.value = "";
    applyFilters();
    search.focus();
  });
  document.querySelectorAll(".search-hints button").forEach((button) => {
    button.addEventListener("click", () => {
      search.value = button.dataset.query;
      applyFilters();
      search.focus();
    });
  });
  const runSearch = () => {
    const query = search.value.trim();
    if (!query) {
      search.focus();
      return;
    }
    window.open(`${document.querySelector("#search-engine").value}${encodeURIComponent(query)}`, "_blank", "noopener,noreferrer");
  };
  document.querySelector("#web-search").addEventListener("click", runSearch);
  search.addEventListener("keydown", (event) => {
    if (event.key === "Enter") runSearch();
    if (event.key === "Escape") {
      search.value = "";
      applyFilters();
    }
  });
  window.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      search.focus();
    }
  });
  document.querySelector("#favorites-filter").addEventListener("click", () => {
    favoritesOnly = !favoritesOnly;
    applyFilters();
  });
  document.querySelector("#wander-button").addEventListener("click", () => {
    const options = [...document.querySelectorAll(".link-card:not([hidden])")];
    if (!options.length) {
      showToast("先清除筛选，再一起去逛逛吧。");
      return;
    }
    const chosen = options[Math.floor(Math.random() * options.length)];
    showToast(`今天去「${chosen.querySelector("strong").textContent}」看看`);
    window.open(chosen.dataset.url, "_blank", "noopener,noreferrer");
  });
  const notes = [
    "今天也为自己的小进步，轻轻鼓个掌。",
    "不必赶路，最好的风景也会等你。",
    "允许一切发生，也允许自己慢慢来。",
    "你已经做得很好啦，记得休息一下。"
  ];
  document.querySelector("#note-button").addEventListener("click", () => {
    const next = notes[Math.floor(Math.random() * notes.length)];
    const line = document.createElement("span");
    line.textContent = next;
    line.className = "note-quote";
    document.querySelector(".side-welcome p").replaceChildren(line);
    showToast(next);
  });
  const themeToggle = document.querySelector("#theme-toggle");
  const dark = localStorage.getItem("lumen-theme") === "dark";
  document.body.classList.toggle("dark-mode", dark);
  themeToggle.append(icon(dark ? "sun" : "moon"));
  themeToggle.addEventListener("click", () => {
    const isDark = document.body.classList.toggle("dark-mode");
    localStorage.setItem("lumen-theme", isDark ? "dark" : "light");
    themeToggle.replaceChildren(icon(isDark ? "sun" : "moon"));
    themeToggle.setAttribute("aria-label", isDark ? "切换日间模式" : "切换夜间模式");
  });
  const menu = document.querySelector("#mobile-menu");
  menu.append(icon("menu"));
  menu.addEventListener("click", () => {
    const nav = document.querySelector(".top-nav");
    nav.classList.toggle("is-open");
    menu.setAttribute("aria-expanded", String(nav.classList.contains("is-open")));
  });
  document.querySelectorAll(".top-nav a").forEach((link) => link.addEventListener("click", () => {
    document.querySelector(".top-nav").classList.remove("is-open");
  }));
}

async function init() {
  try {
    const response = await fetch("/api/content");
    if (!response.ok) throw new Error("网站内容暂时无法读取。");
    content = await response.json();
    document.title = `${content.siteName} · 个人导航`;
    document.querySelector(".brand-copy strong").textContent = content.siteName;
    const heroTitle = document.querySelector("#hero-title");
    const titleLine = document.createElement("span");
    titleLine.textContent = `${content.siteName}，`;
    const subtitleLine = document.createElement("span");
    subtitleLine.textContent = "把喜欢的世界收进来。";
    heroTitle.replaceChildren(titleLine, document.createElement("br"), subtitleLine);
    document.querySelector("#subtitle").textContent = content.subtitle;
    document.querySelector("#announcement").textContent = content.announcement;
    renderGroups();
    renderRecommendations();
    renderFriends();
    applySections();
    setupInteractions();
    applyFilters();
    updateClock();
    setInterval(updateClock, 60_000);
  } catch (error) {
    showToast(error.message);
  }
}

init();
