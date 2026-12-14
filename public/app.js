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
let refreshInProgress = false;
const icon = (name, className = "") => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.65");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  if (className) svg.setAttribute("class", className);
  svg.innerHTML = iconPaths[name] || iconPaths.spark;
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

async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "请求失败，请稍后重试。");
  return body;
}

function showMessage(target, message) {
  if (target) target.textContent = message;
}

function makeExternalLink(url, className) {
  const link = document.createElement("a");
  link.className = className;
  link.href = safeUrl(url) || "#";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function articleCard(post) {
  const card = document.createElement("article");
  card.className = "article-card";
  if (post.image && safeUrl(post.image)) {
    const image = document.createElement("img");
    image.src = post.image;
    image.alt = "";
    image.loading = "lazy";
    card.append(image);
  }
  const link = document.createElement("a");
  link.href = `/blog/${encodeURIComponent(post.slug)}`;
  const title = document.createElement("h2");
  title.textContent = post.title;
  link.append(title);
  const summary = document.createElement("p");
  summary.textContent = post.summary || "打开文章，继续阅读。";
  const meta = document.createElement("small");
  const date = post.publishedAt ? new Date(post.publishedAt).toLocaleDateString("zh-CN") : "";
  meta.textContent = `${date}${date ? " · " : ""}${post.views || 0} 次阅读`;
  card.append(link, summary, meta);
  return card;
}

function renderGroups(groups, filter = "") {
  const container = document.querySelector("#navigation-groups");
  if (!container) return;
  container.replaceChildren();
  const query = filter.trim().toLocaleLowerCase();
  const favorites = new Set(JSON.parse(localStorage.getItem("lumen-favorites") || "[]"));
  const favoritesOnly = document.querySelector("#favorites-only")?.getAttribute("aria-pressed") === "true";
  let visibleTotal = 0;
  for (const [groupIndex, group] of groups.entries()) {
    const items = group.items.filter((item) => `${group.title} ${item.name} ${item.description} ${item.tag || ""}`.toLocaleLowerCase().includes(query)
      && (!favoritesOnly || favorites.has(item.url)));
    if (query && !items.length) continue;
    const section = document.createElement("section");
    section.className = "navigation-group";
    section.id = `group-${group.id}`;
    const heading = document.createElement("div");
    heading.className = "group-heading";
    const headingIcon = document.createElement("span");
    headingIcon.className = "group-heading-icon";
    headingIcon.append(icon(group.icon));
    const title = document.createElement("h3");
    title.textContent = group.title;
    const count = document.createElement("small");
    count.textContent = `${String(groupIndex + 1).padStart(2, "0")} / ${items.length} 个`;
    heading.append(headingIcon, title, count);
    const grid = document.createElement("div");
    grid.className = "link-grid";
    items.forEach((item, index) => {
      visibleTotal++;
      const card = document.createElement("article");
      card.className = `link-card ${palette[index % palette.length]}`;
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
      tag.textContent = item.tag || "";
      link.append(iconWrap, copy, tag);
      const favorite = document.createElement("button");
      favorite.className = "favorite-toggle";
      favorite.type = "button";
      favorite.setAttribute("aria-label", `收藏 ${item.name}`);
      favorite.setAttribute("aria-pressed", String(favorites.has(item.url)));
      favorite.classList.toggle("is-favorite", favorites.has(item.url));
      favorite.append(icon("heart"));
      favorite.addEventListener("click", () => {
        if (favorites.has(item.url)) favorites.delete(item.url);
        else favorites.add(item.url);
        localStorage.setItem("lumen-favorites", JSON.stringify([...favorites]));
        renderGroups(groups, filter);
      });
      card.append(link, favorite);
      grid.append(card);
    });
    section.append(heading, grid);
    container.append(section);
  }
  const empty = document.querySelector("#navigation-empty");
  if (empty) empty.hidden = visibleTotal > 0;
}

function renderRecommendationCards(items) {
  const list = document.querySelector("#recommendation-list");
  if (!list) return;
  list.replaceChildren();
  items.forEach((item, index) => {
    const card = makeExternalLink(item.url, `public-card ${palette[index % palette.length]}`);
    const title = document.createElement("strong");
    title.textContent = item.name;
    const description = document.createElement("p");
    description.textContent = item.description;
    const tag = document.createElement("small");
    tag.textContent = item.tag || "站长推荐";
    card.append(icon(item.icon), title, description, tag);
    list.append(card);
  });
}

function renderFriendCards(items) {
  const list = document.querySelector("#friend-list");
  if (!list) return;
  list.replaceChildren();
  items.forEach((friend, index) => {
    const card = makeExternalLink(friend.url, `public-card ${palette[index % palette.length]}`);
    const title = document.createElement("strong");
    title.textContent = friend.name;
    const description = document.createElement("p");
    description.textContent = friend.description;
    const category = document.createElement("small");
    category.textContent = friend.category || "友链";
    card.append(icon("heart"), title, description, category);
    list.append(card);
  });
}

function initHeaderInteractions() {
  const topbar = document.querySelector(".topbar");
  const nav = topbar?.querySelector(".top-nav");
  let positionNavIndicator = () => {};
  if (topbar && nav) {
    const activePath = location.pathname.replace(/\/+$/, "") || "/";
    const activeLink = [...nav.querySelectorAll("a")].find((link) => {
      const linkPath = new URL(link.href).pathname.replace(/\/+$/, "") || "/";
      return linkPath === activePath || linkPath !== "/" && activePath.startsWith(`${linkPath}/`);
    });
    activeLink?.setAttribute("aria-current", "page");
    const indicator = document.createElement("span");
    indicator.className = "top-nav-indicator";
    indicator.setAttribute("aria-hidden", "true");
    nav.append(indicator);
    positionNavIndicator = () => {
      if (!activeLink) return;
      const navRect = nav.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();
      indicator.style.setProperty("--indicator-x", `${linkRect.left - navRect.left + nav.scrollLeft}px`);
      indicator.style.setProperty("--indicator-width", `${linkRect.width}px`);
      indicator.classList.add("is-ready");
    };
    positionNavIndicator();
    window.addEventListener("resize", positionNavIndicator, { passive: true });

    const title = document.createElement("span");
    title.className = "topbar-scroll-title";
    title.textContent = document.querySelector("main h1")?.textContent?.trim() || "时光鸡";
    title.setAttribute("aria-hidden", "true");
    topbar.insertBefore(title, nav);
  }

  let scrollFrame = 0;
  const updateScrollState = () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      const condensed = window.scrollY > 90;
      document.body.classList.toggle("is-scrolled", window.scrollY > 16);
      document.querySelector(".topbar")?.classList.toggle("is-condensed", condensed);
      scrollFrame = 0;
    });
  };
  window.addEventListener("scroll", updateScrollState, { passive: true });
  updateScrollState();

  const refreshIndicator = document.createElement("div");
  refreshIndicator.className = "pull-refresh";
  refreshIndicator.setAttribute("role", "status");
  refreshIndicator.setAttribute("aria-live", "polite");
  refreshIndicator.setAttribute("aria-hidden", "true");
  refreshIndicator.innerHTML = '<div class="pull-refresh-card"><svg class="pull-refresh-art" viewBox="0 0 64 64" aria-hidden="true"><path class="pull-refresh-drop" d="M32 6C25 17 14 29 14 39a18 18 0 0 0 36 0C50 29 39 17 32 6Z"/><path class="pull-refresh-leaf" d="M32 48V31m0 11c-8 0-12-5-12-12 8 0 12 4 12 12Zm0-7c7 0 11-4 11-11-7 0-11 4-11 11Z"/></svg><span class="pull-refresh-copy">继续下拉，轻轻刷新</span><span class="pull-refresh-line" aria-hidden="true"><i></i></span></div>';
  document.body.prepend(refreshIndicator);
  const dropPath = refreshIndicator.querySelector(".pull-refresh-drop");
  const leafPath = refreshIndicator.querySelector(".pull-refresh-leaf");
  let startY = 0;
  let pullDistance = 0;
  let trackingPull = false;
  const resetPull = () => {
    trackingPull = false;
    pullDistance = 0;
    refreshIndicator.style.setProperty("--pull-distance", "0px");
    refreshIndicator.style.setProperty("--pull-progress", "0%");
    dropPath.style.strokeDashoffset = "150";
    leafPath.style.strokeDashoffset = "70";
    refreshIndicator.dataset.state = "idle";
    refreshIndicator.querySelector(".pull-refresh-copy").textContent = "继续下拉，轻轻刷新";
    refreshIndicator.setAttribute("aria-hidden", "true");
  };
  document.addEventListener("touchstart", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (window.scrollY > 1 || event.touches.length !== 1
      || target?.closest("input, textarea, select, [contenteditable='true'], [data-no-refresh]")) return;
    trackingPull = true;
    startY = event.touches[0].clientY;
    refreshIndicator.dataset.state = "pulling";
    refreshIndicator.setAttribute("aria-hidden", "false");
  }, { passive: true });
  document.addEventListener("touchmove", (event) => {
    if (!trackingPull || event.touches.length !== 1 || window.scrollY > 1) return;
    const delta = event.touches[0].clientY - startY;
    if (delta <= 0) return resetPull();
    if (event.cancelable) event.preventDefault();
    pullDistance = Math.min(154, delta * 0.58);
    refreshIndicator.style.setProperty("--pull-distance", `${pullDistance}px`);
    const progress = Math.min(100, pullDistance / 1.26);
    refreshIndicator.style.setProperty("--pull-progress", `${progress}%`);
    dropPath.style.strokeDashoffset = String(150 - progress * 1.5);
    leafPath.style.strokeDashoffset = String(70 - progress * .7);
    const deep = pullDistance >= 126;
    refreshIndicator.dataset.state = deep ? "deep" : "pulling";
    refreshIndicator.querySelector(".pull-refresh-copy").textContent = deep
      ? "再拉一点，进行完整刷新"
      : pullDistance >= 70 ? "松手，刷新这一页" : "继续下拉，轻轻刷新";
  }, { passive: false });
  document.addEventListener("touchend", async () => {
    if (!trackingPull) return;
    trackingPull = false;
    const deep = pullDistance >= 126;
    if (pullDistance < 70 || refreshInProgress) return resetPull();
    refreshInProgress = true;
    refreshIndicator.dataset.state = "refreshing";
    refreshIndicator.querySelector(".pull-refresh-copy").textContent = deep ? "正在完整刷新" : "正在更新内容";
    try {
      const response = await fetch(`/api/health?refresh=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`刷新服务返回 ${response.status}`);
      refreshIndicator.dataset.state = "complete";
      refreshIndicator.querySelector(".pull-refresh-copy").textContent = "内容已更新";
      window.setTimeout(() => {
        if (!deep) return window.location.reload();
        const target = new URL(window.location.href);
        target.searchParams.set("_refresh", String(Date.now()));
        window.location.assign(target);
      }, 260);
    } catch (error) {
      console.error("Pull-to-refresh failed:", error);
      refreshIndicator.dataset.state = "error";
      refreshIndicator.querySelector(".pull-refresh-copy").textContent = "暂时无法刷新，请检查网络";
      window.setTimeout(resetPull, 1200);
    } finally {
      refreshInProgress = false;
    }
  }, { passive: true });
  document.addEventListener("touchcancel", resetPull, { passive: true });

  const menu = document.querySelector("#mobile-menu");
  if (menu) {
    menu.append(icon("menu"));
    menu.addEventListener("click", () => {
      const topNav = document.querySelector(".top-nav");
      const open = topNav.classList.toggle("is-open");
      menu.setAttribute("aria-expanded", String(open));
      if (open) requestAnimationFrame(positionNavIndicator);
    });
    document.querySelectorAll(".top-nav a").forEach((link) => link.addEventListener("click", () => {
      document.querySelector(".top-nav").classList.remove("is-open");
      menu.setAttribute("aria-expanded", "false");
    }));
  }
  const themeToggle = document.querySelector("#theme-toggle");
  if (themeToggle) {
    const updateIcon = () => themeToggle.replaceChildren(icon(document.body.classList.contains("dark-mode") ? "sun" : "moon"));
    document.body.classList.toggle("dark-mode", localStorage.getItem("lumen-theme") === "dark");
    updateIcon();
    themeToggle.addEventListener("click", () => {
      const dark = document.body.classList.toggle("dark-mode");
      localStorage.setItem("lumen-theme", dark ? "dark" : "light");
      updateIcon();
      themeToggle.setAttribute("aria-label", dark ? "切换日间模式" : "切换夜间模式");
    });
  }
}

function initNavigationSearch(groups) {
  const input = document.querySelector("#page-search");
  const clear = document.querySelector("#page-search-clear");
  if (!input) return;
  const categories = document.querySelector("#category-list");
  if (categories) {
    categories.replaceChildren();
    groups.forEach((group) => {
      const link = document.createElement("a");
      link.className = "category-link";
      link.href = `/navigation/${encodeURIComponent(group.id)}`;
      if (location.pathname.endsWith(`/${group.id}`)) link.setAttribute("aria-current", "page");
      link.append(icon(group.icon));
      const name = document.createElement("span");
      name.textContent = group.title;
      const count = document.createElement("small");
      count.textContent = String(group.items.length);
      link.append(name, count);
      categories.append(link);
    });
  }
  const update = () => {
    renderGroups(groups, input.value);
    clear.hidden = !input.value;
  };
  document.querySelector("#favorites-only")?.addEventListener("click", (event) => {
    const button = event.currentTarget;
    button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
    update();
  });
  input.addEventListener("input", update);
  clear.addEventListener("click", () => {
    input.value = "";
    update();
    input.focus();
  });
  update();
}

function setupHomeSearch(content, posts) {
  const input = document.querySelector("#search-input");
  const clear = document.querySelector("#clear-search");
  const results = document.querySelector("#search-results");
  const items = [
    ...content.groups.flatMap((group) => group.items.map((item) => ({ ...item, category: group.title, kind: "网站" }))),
    ...content.recommendations.map((item) => ({ ...item, kind: "推荐" })),
    ...content.friends.map((item) => ({ ...item, kind: "友链" })),
    ...posts.map((post) => ({ ...post, kind: "文章", url: `/blog/${encodeURIComponent(post.slug)}` }))
  ];
  const update = () => {
    const query = input.value.trim().toLocaleLowerCase();
    clear.hidden = !query;
    results.hidden = !query;
    results.replaceChildren();
    if (!query) return;
    const matches = items.filter((item) => `${item.name || item.title} ${item.description || item.summary || ""} ${item.category || ""} ${item.tag || ""}`.toLocaleLowerCase().includes(query)).slice(0, 20);
    const heading = document.createElement("h2");
    heading.textContent = matches.length ? `找到 ${matches.length} 个结果` : "没有找到匹配内容";
    results.append(heading);
    const list = document.createElement("div");
    list.className = "search-result-list";
    for (const item of matches) {
      const isPost = item.kind === "文章";
      const link = isPost ? document.createElement("a") : makeExternalLink(item.url, "search-result");
      if (isPost) {
        link.className = "search-result";
        link.href = item.url;
      }
      const title = document.createElement("strong");
      title.textContent = item.name || item.title;
      const detail = document.createElement("small");
      detail.textContent = `${item.kind}${item.category ? ` · ${item.category}` : ""}`;
      link.append(title, detail);
      list.append(link);
    }
    results.append(list);
  };
  input.addEventListener("input", update);
  clear.addEventListener("click", () => {
    input.value = "";
    update();
    input.focus();
  });
  document.querySelectorAll(".search-hints button").forEach((button) => button.addEventListener("click", () => {
    input.value = button.dataset.query || "";
    update();
    input.focus();
  }));
  const runWebSearch = () => {
    const query = input.value.trim();
    if (!query) return input.focus();
    window.open(`${document.querySelector("#search-engine").value}${encodeURIComponent(query)}`, "_blank", "noopener,noreferrer");
  };
  document.querySelector("#web-search").addEventListener("click", runWebSearch);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") runWebSearch();
    if (event.key === "Escape") {
      input.value = "";
      update();
    }
  });
  window.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      input.focus();
    }
  });
}

function initHome(content) {
  const heroTitle = document.querySelector("#hero-title");
  document.title = `${content.siteName} · 个人导航`;
  document.querySelector(".brand-copy strong").textContent = content.siteName;
  const titleLine = document.createElement("span");
  titleLine.textContent = `${content.siteName}，`;
  const subtitleLine = document.createElement("span");
  subtitleLine.textContent = "把喜欢的世界收进来。";
  heroTitle.replaceChildren(titleLine, document.createElement("br"), subtitleLine);
  document.querySelector("#subtitle").textContent = content.subtitle;
  document.querySelector("#announcement").textContent = content.announcement;
  document.querySelector("#site-count").textContent = `${content.groups.length} 个分类 · 最新与热门文章`;
  const clock = document.querySelector("#clock");
  const updateClock = () => {
    const hour = new Date().getHours();
    const greeting = hour < 6 ? "晚安，愿你有好梦" : hour < 11 ? "早上好，慢慢来" : hour < 18 ? "午后好，记得喝水" : "晚上好，今天辛苦啦";
    const time = new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
    clock.textContent = `${greeting} · ${time}`;
  };
  updateClock();
  setInterval(updateClock, 60_000);
  document.querySelector("#wander-button").addEventListener("click", () => {
    const first = document.querySelector("#latest-post-list a");
    if (first) window.location.assign(first.href);
    else window.location.assign("/blog");
  });
  const notes = ["今天也为自己的小进步，轻轻鼓个掌。", "不必赶路，最好的风景也会等你。", "允许一切发生，也允许自己慢慢来。"];
  document.querySelector("#note-button").addEventListener("click", () => {
    const line = document.createElement("span");
    line.className = "note-quote";
    line.textContent = notes[Math.floor(Math.random() * notes.length)];
    document.querySelector(".side-welcome p").replaceChildren(line);
  });
}

async function initBlog() {
  const sortButtons = document.querySelectorAll("[data-post-sort]");
  const list = document.querySelector("#article-list");
  const message = document.querySelector("#page-message");
  const load = async (sort) => {
    sortButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.postSort === sort)));
    try {
      const posts = await api(`/posts?sort=${sort}`);
      list.replaceChildren(...posts.map(articleCard));
      showMessage(message, posts.length ? "" : "还没有发布的文章，稍后再来看看。");
    } catch (error) {
      showMessage(message, error.message);
    }
  };
  sortButtons.forEach((button) => button.addEventListener("click", () => load(button.dataset.postSort)));
  await load(new URLSearchParams(location.search).get("sort") === "popular" ? "popular" : "latest");
}

async function initPost() {
  const slug = decodeURIComponent(location.pathname.split("/").filter(Boolean).at(-1) || "");
  const article = document.querySelector("#post-detail");
  try {
    const post = await api(`/posts/${encodeURIComponent(slug)}`);
    document.title = `${post.title} · 时光鸡博客`;
    const scrollTitle = document.querySelector(".topbar-scroll-title");
    if (scrollTitle) scrollTitle.textContent = post.title;
    article.replaceChildren();
    if (post.image && safeUrl(post.image)) {
      const image = document.createElement("img");
      image.className = "article-cover";
      image.src = post.image;
      image.alt = "";
      article.append(image);
    }
    const title = document.createElement("h1");
    title.textContent = post.title;
    const meta = document.createElement("p");
    meta.className = "article-meta";
    meta.textContent = `${new Date(post.publishedAt).toLocaleDateString("zh-CN")} · ${post.views} 次阅读`;
    const body = document.createElement("div");
    body.className = "markdown-content";
    body.innerHTML = window.SiteMarkdown.render(post.markdown);
    article.append(title, meta, body);
    const cover = article.querySelector(".article-cover");
    const safeCover = cover && safeUrl(cover.src);
    if (safeCover) {
      const escapedUrl = safeCover.replace(/["\\\n\r]/g, (character) => encodeURIComponent(character));
      document.querySelector(".topbar")?.style.setProperty("--cover-image", `url("${escapedUrl}")`);
      document.querySelector(".topbar")?.classList.add("has-cover-tint");
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#76816f");
    }
  } catch (error) {
    article.textContent = error.message;
  }
}

async function initContributionPage() {
  const authPanel = document.querySelector("#member-auth");
  const memberPanel = document.querySelector("#member-panel");
  const authMessage = document.querySelector("#member-message");
  const contributionMessage = document.querySelector("#contribution-message");
  const loginForm = document.querySelector("#member-login");
  const registerForm = document.querySelector("#member-register");
  const form = document.querySelector("#contribution-form");
  const list = document.querySelector("#my-contributions");
  let csrfToken = "";
  const modeButtons = document.querySelectorAll("[data-auth-mode]");
  const setMode = (mode) => {
    loginForm.hidden = mode !== "login";
    registerForm.hidden = mode !== "register";
    modeButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.authMode === mode)));
    showMessage(authMessage, "");
  };
  modeButtons.forEach((button) => button.addEventListener("click", () => setMode(button.dataset.authMode)));
  document.querySelector("#contribution-form").elements.type.addEventListener("change", (event) => {
    document.querySelector("#contribution-tag-label").hidden = event.target.value === "friend";
  });
  const memberApi = async (path, options = {}) => api(path, {
    ...options,
    headers: { ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}), ...(options.headers || {}) }
  });
  const loadOwn = async () => {
    const entries = await memberApi("/my-contributions");
    list.replaceChildren();
    for (const entry of entries) {
      const row = document.createElement("article");
      row.className = "contribution-row";
      const copy = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = entry.name;
      const status = document.createElement("p");
      status.textContent = `${entry.type === "friend" ? "友链" : "推荐"} · ${entry.status === "approved" ? "已公开" : entry.status === "rejected" ? "未通过" : "待审核"}`;
      copy.append(name, status);
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "修改";
      edit.addEventListener("click", () => {
        for (const [key, value] of Object.entries({
          id: entry.id,
          type: entry.type,
          name: entry.name,
          description: entry.description,
          url: entry.url,
          category: entry.type === "friend" ? entry.category : entry.tag,
          tag: entry.tag
        })) form.elements[key].value = value || "";
        document.querySelector("#contribution-cancel").hidden = false;
        form.elements.type.dispatchEvent(new Event("change"));
        showMessage(contributionMessage, "编辑已发布内容后需要重新审核。");
        form.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      row.append(copy, edit);
      list.append(row);
    }
  };
  const showMember = async (user) => {
    const session = await api("/member-session");
    csrfToken = session.csrfToken;
    authPanel.hidden = true;
    memberPanel.hidden = false;
    document.querySelector("#member-greeting").textContent = `你好，${user.username}`;
    await loadOwn();
  };

  for (const [formEl, endpoint] of [[loginForm, "/member-login"], [registerForm, "/register"]]) {
    formEl.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(formEl));
      try {
        await api(endpoint, { method: "POST", body: JSON.stringify(data) });
        const session = await api("/member-session");
        await showMember(session.user);
      } catch (error) {
        showMessage(authMessage, error.message);
      }
    });
  }
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const id = data.id;
    delete data.id;
    if (data.type === "friend") data.category = data.category || "";
    else data.tag = data.category || "";
    try {
      await memberApi(id ? `/contributions/${id}` : "/contributions", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(data)
      });
      form.reset();
      form.elements.id.value = "";
      document.querySelector("#contribution-cancel").hidden = true;
      form.elements.type.value = new URLSearchParams(location.search).get("type") === "friend" ? "friend" : "recommendation";
      document.querySelector("#contribution-tag-label").hidden = form.elements.type.value === "friend";
      showMessage(contributionMessage, "投稿已送交管理员审核。");
      await loadOwn();
    } catch (error) {
      showMessage(contributionMessage, error.message);
    }
  });
  document.querySelector("#contribution-cancel").addEventListener("click", () => {
    form.reset();
    form.elements.id.value = "";
    document.querySelector("#contribution-cancel").hidden = true;
  });
  document.querySelector("#member-logout").addEventListener("click", async () => {
    try {
      await memberApi("/member-logout", { method: "POST" });
      location.reload();
    } catch (error) {
      showMessage(contributionMessage, error.message);
    }
  });
  const cancel = document.querySelector("#contribution-cancel");
  form.elements.id.addEventListener("input", () => { cancel.hidden = !form.elements.id.value; });
  try {
    const session = await api("/member-session");
    if (session.authenticated) await showMember(session.user);
    const requestedType = new URLSearchParams(location.search).get("type");
    if (requestedType === "friend" || requestedType === "recommendation") form.elements.type.value = requestedType;
    document.querySelector("#contribution-tag-label").hidden = form.elements.type.value === "friend";
  } catch (error) {
    showMessage(authMessage, error.message);
  }
}

async function init() {
  const currentUrl = new URL(window.location.href);
  if (currentUrl.searchParams.has("_refresh")) {
    currentUrl.searchParams.delete("_refresh");
    history.replaceState(null, "", currentUrl);
  }
  initHeaderInteractions();
  const page = document.body.dataset.page || "home";
  try {
    const content = await api("/public-content");
    if (page === "home") {
      const latest = await api("/posts?sort=latest");
      const popular = await api("/posts?sort=popular");
      initHome(content);
      document.querySelector("#latest-post-list").replaceChildren(...latest.slice(0, 4).map(articleCard));
      document.querySelector("#popular-post-list").replaceChildren(...popular.slice(0, 4).map(articleCard));
      setupHomeSearch(content, [...new Map([...latest, ...popular].map((post) => [post.id, post])).values()]);
      return;
    }
    if (page === "navigation") {
      const category = location.pathname.split("/").filter(Boolean)[1];
      const groups = category ? content.groups.filter((group) => group.id === category) : content.groups;
      initNavigationSearch(groups);
    } else if (page === "recommendations") {
      renderRecommendationCards(content.recommendations);
    } else if (page === "friends") {
      renderFriendCards(content.friends);
    } else if (page === "blog") {
      await initBlog();
    } else if (page === "post") {
      await initPost();
    } else if (page === "contribute") {
      await initContributionPage();
    }
  } catch (error) {
    const target = document.querySelector("#page-message") || document.querySelector("#navigation-groups") || document.querySelector("#post-detail");
    showMessage(target, error.message);
  }
}

init();
