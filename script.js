(() => {
  "use strict";
  document.documentElement.classList.add("js");

  const RELEASE_API = "https://api.github.com/repos/voanechay42/NoBan/releases?per_page=100";
  const VERSION_URL = "https://raw.githubusercontent.com/voanechay42/NoBan/main/service/version.txt";
  const RELEASES_URL = "https://github.com/voanechay42/NoBan/releases";
  const CACHE_KEY = "noban.latestRelease.v1";
  const CACHE_MAX_AGE = 1000 * 60 * 60 * 24 * 14;

  const byId = (id) => document.getElementById(id);
  const releaseCard = document.querySelector(".release-card");

  function cleanMarkdown(value) {
    return String(value || "")
      .replace(/\x60([^\x60]+)\x60/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/<[^>]*>/g, "")
      .trim();
  }

  function getReleaseNotes(body) {
    const lines = String(body || "").split(/\r?\n/);
    const notes = lines
      .map((line) => line.trim())
      .filter((line) => /^[-*+]\s+/.test(line))
      .map((line) => cleanMarkdown(line.replace(/^[-*+]\s+/, "")))
      .filter(Boolean)
      .slice(0, 4);
    if (notes.length) return notes;
    const fallback = cleanMarkdown(body).replace(/\s+/g, " ");
    return fallback ? [fallback.slice(0, 180)] : ["Описание изменений пока не добавлено."];
  }

  function normalizeRelease(data) {
    if (!data || !data.tag_name || !data.html_url) throw new Error("Некорректный ответ GitHub Releases");
    const assets = Array.isArray(data.assets) ? data.assets : [];
    const archive = assets.find((asset) => /\.zip$/i.test(asset.name || "")) || assets[0];
    return {
      tag: String(data.tag_name),
      name: String(data.name || data.tag_name),
      publishedAt: data.published_at || data.created_at || "",
      body: String(data.body || ""),
      url: String(data.html_url),
      downloadUrl: archive && archive.browser_download_url ? String(archive.browser_download_url) : String(data.html_url),
      assetName: archive && archive.name ? String(archive.name) : "Открыть страницу релиза"
    };
  }

  function renderRelease(release, source) {
    byId("release-version").textContent = release.name || release.tag;
    const date = byId("release-date");
    if (release.publishedAt) {
      const parsed = new Date(release.publishedAt);
      if (!Number.isNaN(parsed.getTime())) {
        date.dateTime = parsed.toISOString();
        date.textContent = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" }).format(parsed);
      } else {
        date.textContent = "Дата не указана";
      }
    } else {
      date.textContent = "Дата не указана";
    }

    const notesList = byId("release-notes");
    renderGithubMarkdown(notesList, release.body || "Описание изменений пока не добавлено.");
    byId("stat-version").textContent = release.tag;

    const download = byId("release-download");
    download.href = release.downloadUrl || release.url || RELEASES_URL;
    download.textContent = "Начать пользоваться";
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5M5 16v4h14v-4"/></svg>';
    download.appendChild(arrow);
    download.title = release.assetName || "Открыть последний релиз";
    download.target = "_blank";
    download.rel = "noopener noreferrer";

    const status = byId("release-status");
    status.textContent = source === "cache" ? "Показаны сохранённые данные: GitHub временно недоступен." : "Данные загружены напрямую из GitHub Releases.";
    releaseCard.setAttribute("aria-busy", "false");
  }

  function readCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (!cached || !cached.release || !cached.savedAt) return null;
      if (Date.now() - cached.savedAt > CACHE_MAX_AGE) return null;
      return cached.release;
    } catch (_) {
      return null;
    }
  }

  async function fetchWithTimeout(url, timeout = 9000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { signal: controller.signal, cache: "default", headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } });
      if (!response.ok) throw new Error("HTTP " + response.status);
      return await response.text();
    } finally {
      clearTimeout(timer);
    }
  }

  async function checkVersionConsistency(tag) {
    try {
      const raw = await fetchWithTimeout(VERSION_URL, 6000);
      const version = raw.trim().replace(/^v/i, "");
      const releaseVersion = String(tag).trim().replace(/^v/i, "");
      if (version && releaseVersion && version !== releaseVersion) {
        byId("release-status").textContent = "Релиз загружен. Обнаружено расхождение с service/version.txt — показана версия опубликованного релиза.";
      }
    } catch (_) {
      // version.txt is a secondary check; release metadata remains authoritative.
    }
  }

  async function loadProjectData() {
    const cacheKey = "noban.projectData.v2";
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(cacheKey) || "null"); } catch (_) {}
    try {
      const base = "https://api.github.com/repos/voanechay42/NoBan";
      const [repoRaw, releasesRaw] = await Promise.all([
        fetchWithTimeout(base, 10000),
        fetchWithTimeout(RELEASE_API, 10000)
      ]);
      const repository = JSON.parse(repoRaw);
      const releases = JSON.parse(releasesRaw);
      if (!Array.isArray(releases)) throw new Error("GitHub вернул некорректный список релизов");
      const downloads = releases.reduce((total, release) =>
        total + (Array.isArray(release.assets) ? release.assets.reduce((sum, asset) => sum + Number(asset.download_count || 0), 0) : 0), 0);
      const stats = {
        downloads,
        stars: Number(repository.stargazers_count || 0),
        savedAt: Date.now()
      };
      byId("stat-downloads").textContent = new Intl.NumberFormat("ru-RU").format(stats.downloads);
      byId("stat-stars").textContent = new Intl.NumberFormat("ru-RU").format(stats.stars);
      try { localStorage.setItem(cacheKey, JSON.stringify({ stats, releases })); } catch (_) {}
      if (releases.length) {
        const release = normalizeRelease(releases[0]);
        renderRelease(release, "network");
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ release, savedAt: Date.now() })); } catch (_) {}
        checkVersionConsistency(release.tag);
      } else {
        byId("release-version").textContent = "Релизов пока нет";
        byId("release-status").textContent = "В репозитории пока нет опубликованных релизов.";
        releaseCard.setAttribute("aria-busy", "false");
      }
    } catch (error) {
      const fallback = cached && cached.stats ? cached : null;
      if (fallback) {
        byId("stat-downloads").textContent = new Intl.NumberFormat("ru-RU").format(fallback.stats.downloads);
        byId("stat-stars").textContent = new Intl.NumberFormat("ru-RU").format(fallback.stats.stars);
        if (Array.isArray(fallback.releases) && fallback.releases.length) renderRelease(normalizeRelease(fallback.releases[0]), "cache");
      } else {
        ["stat-downloads", "stat-stars"].forEach(id => byId(id).textContent = "—");
        const status = byId("release-status");
        if (status) status.textContent = "GitHub API временно недоступен. Открой страницу релизов напрямую.";
        if (byId("release-version").textContent === "Загрузка…") byId("release-version").textContent = "Нет соединения";
        releaseCard.setAttribute("aria-busy", "false");
      }
    }
  }


  function appendInlineMarkdown(parent, source) {
    const pattern = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|__[^_]+__|\x60[^\x60]+\x60|\*[^*]+\*|_[^_]+_)/g;
    let last = 0, match;
    while ((match = pattern.exec(source))) {
      parent.appendChild(document.createTextNode(source.slice(last, match.index)));
      const token = match[0]; let node;
      if (token.startsWith("[")) { const parts=token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/); node=document.createElement("a");node.textContent=parts[1];node.href=parts[2];node.target="_blank";node.rel="noopener noreferrer"; }
      else if (token.startsWith("`")) { node=document.createElement("code");node.textContent=token.slice(1,-1); }
      else if (token.startsWith("**")||token.startsWith("__")) { node=document.createElement("strong");node.textContent=token.slice(2,-2); }
      else { node=document.createElement("em");node.textContent=token.slice(1,-1); }
      parent.appendChild(node);last=pattern.lastIndex;
    }
    parent.appendChild(document.createTextNode(source.slice(last)));
  }
  function renderGithubMarkdown(container, markdown) {
    container.replaceChildren();const lines=String(markdown||"").replace(/\r/g,"").split("\n");
    let list=null,paragraph=[],code=false,codeLines=[];
    const flush=()=>{if(!paragraph.length)return;const p=document.createElement("p");appendInlineMarkdown(p,paragraph.join(" "));container.appendChild(p);paragraph=[];};
    for(const raw of lines){const line=raw.trim();
      if(line.startsWith("```")){flush();list=null;if(!code){code=true;codeLines=[];}else{const pre=document.createElement("pre"),el=document.createElement("code");el.textContent=codeLines.join("\n");pre.appendChild(el);container.appendChild(pre);code=false;}continue;}
      if(code){codeLines.push(raw);continue;}if(!line){flush();list=null;continue;}
      if(/^---+$/.test(line)){flush();list=null;container.appendChild(document.createElement("hr"));continue;}
      const heading=line.match(/^(#{1,3})\s+(.+)$/);if(heading){flush();list=null;const h=document.createElement("h"+(heading[1].length+1));appendInlineMarkdown(h,heading[2]);container.appendChild(h);continue;}
      if(line.startsWith(">")){flush();list=null;const q=document.createElement("blockquote");appendInlineMarkdown(q,line.replace(/^>\s?/,""));container.appendChild(q);continue;}
      const bullet=line.match(/^[-*+]\s+(.+)$/),numbered=line.match(/^\d+[.)]\s+(.+)$/);
      if(bullet||numbered){flush();const kind=numbered?"ol":"ul";if(!list||list.tagName.toLowerCase()!==kind){list=document.createElement(kind);container.appendChild(list);}const li=document.createElement("li");appendInlineMarkdown(li,(bullet||numbered)[1]);list.appendChild(li);continue;}
      list=null;paragraph.push(line);
    }
    flush();if(code){const pre=document.createElement("pre"),el=document.createElement("code");el.textContent=codeLines.join("\n");pre.appendChild(el);container.appendChild(pre);}
    if(!container.childNodes.length){const p=document.createElement("p");p.textContent="Описание изменений пока не добавлено.";container.appendChild(p);}
  }

  function setupProfileBrowser(){
    const options=Array.from(document.querySelectorAll(".profile-option"));
    options.forEach((option,index)=>option.addEventListener("click",()=>{options.forEach(item=>{item.classList.remove("is-active");item.setAttribute("aria-pressed","false");});option.classList.add("is-active");option.setAttribute("aria-pressed","true");
      const letter=option.dataset.profile;byId("profile-mark").textContent=letter;byId("profile-title").textContent="Профиль "+letter;
      byId("profile-description").textContent="Этот профиль доступен в основном меню NoBan. Выбери его в лаунчере, чтобы запустить соответствующую конфигурацию.";byId("profile-counter").textContent=String(index+1).padStart(2,"0")+" / 18";
    }));
  }
  function setupMotion(){
    if(!window.matchMedia("(hover: hover) and (pointer: fine)").matches||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    document.querySelectorAll(".button").forEach(button=>{
      let dx=0,dy=0;
      button.addEventListener("pointermove",event=>{const r=button.getBoundingClientRect(),x=(event.clientX-r.left)/r.width,y=(event.clientY-r.top)/r.height;dx=x-.5;dy=y-.5;
        button.style.setProperty("--mx",(x*100)+"%");button.style.setProperty("--my",(y*100)+"%");
        if(!button.classList.contains("is-pressed"))button.style.transform="translate3d("+(dx*5)+"px,"+(dy*3)+"px,0) scaleX("+(1+Math.abs(dx)*.065)+") scaleY("+(1-Math.abs(dx)*.018)+")";});
      const reset=()=>{button.classList.remove("is-pressed");button.style.transform="";};
      button.addEventListener("pointerleave",reset);
      button.addEventListener("pointerdown",()=>{button.classList.add("is-pressed");button.style.transform="scale(1.055)";});
      button.addEventListener("pointerup",()=>{button.classList.remove("is-pressed");button.style.transform="";});
      button.addEventListener("pointercancel",reset);
    });
    document.querySelectorAll(".showcase-window,.hero-visual").forEach(frame=>{const img=frame.querySelector("img");if(!img)return;
      frame.addEventListener("pointermove",event=>{const r=frame.getBoundingClientRect(),x=(event.clientX-r.left)/r.width-.5,y=(event.clientY-r.top)/r.height-.5;img.style.setProperty("--image-x",(x*8)+"px");img.style.setProperty("--image-y",(y*6)+"px");img.style.setProperty("--image-scale","1.018");});
      frame.addEventListener("pointerleave",()=>{img.style.setProperty("--image-x","0px");img.style.setProperty("--image-y","0px");img.style.setProperty("--image-scale","1");});
    });
  }

  const menuToggle = document.querySelector(".menu-toggle");
  const navLinks = document.querySelector(".nav-links");
  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", () => {
      const open = menuToggle.getAttribute("aria-expanded") !== "true";
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
      navLinks.classList.toggle("is-open", open);
    });
    navLinks.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Открыть меню");
      navLinks.classList.remove("is-open");
    }));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Открыть меню");
        navLinks.classList.remove("is-open");
      }
    });
  }

  document.querySelectorAll(".faq-item button").forEach((button) => {
    button.addEventListener("click", () => {
      const expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!expanded));
      const answer = button.closest(".faq-item").querySelector(".faq-answer");
      answer.hidden = expanded;
    });
  });

  const revealItems = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          currentObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });
    revealItems.forEach((item) => observer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }

  byId("current-year").textContent = String(new Date().getFullYear());
  setupMotion(); loadProjectData();
})();