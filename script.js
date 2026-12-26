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
      const response = await fetch(url, { signal: controller.signal, cache: "default", headers: { Accept: "application/vnd.github+json" } });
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

  async function tryJson(url, timeout = 9000) {
    try { return JSON.parse(await fetchWithTimeout(url, timeout)); }
    catch (_) { return null; }
  }

  async function loadProjectData() {
    const cacheKey = "noban.projectData.v4";
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(cacheKey) || "null"); } catch (_) {}
    const base = "https://api.github.com/repos/voanechay42/NoBan";
    const [repoData, releases, starBadge, downloadBadge, versionBadge] = await Promise.all([
      tryJson(base),
      tryJson(base + "/releases?per_page=100"),
      tryJson("https://img.shields.io/github/stars/voanechay42/NoBan.json"),
      tryJson("https://img.shields.io/github/downloads/voanechay42/NoBan/total.json"),
      tryJson("https://img.shields.io/github/v/release/voanechay42/NoBan.json")
    ]);
    const saved = cached || {};
    saved.stats = saved.stats || {};

    const stars = repoData && Number.isFinite(Number(repoData.stargazers_count))
      ? Number(repoData.stargazers_count)
      : starBadge && Number.isFinite(Number(String(starBadge.value).replace(/,/g, "")))
        ? Number(String(starBadge.value).replace(/,/g, "")) : saved.stats.stars;
    const downloads = Array.isArray(releases)
      ? releases.reduce((total, release) => total + (Array.isArray(release.assets)
          ? release.assets.reduce((sum, asset) => sum + Number(asset.download_count || 0), 0) : 0), 0)
      : downloadBadge && Number.isFinite(Number(String(downloadBadge.value).replace(/,/g, "")))
        ? Number(String(downloadBadge.value).replace(/,/g, "")) : saved.stats.downloads;

    byId("stat-stars").textContent = Number.isFinite(Number(stars)) ? new Intl.NumberFormat("ru-RU").format(Number(stars)) : "—";
    byId("stat-downloads").textContent = Number.isFinite(Number(downloads)) ? new Intl.NumberFormat("ru-RU").format(Number(downloads)) : "—";

    let releaseData = Array.isArray(releases) && releases.length ? releases[0] : null;
    if (releaseData) {
      const release = normalizeRelease(releaseData);
      renderRelease(release, "network");
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ release, savedAt: Date.now() })); } catch (_) {}
      checkVersionConsistency(release.tag);
      saved.releases = releases;
    } else {
      const cachedRelease = readCache();
      const badgeVersion = versionBadge && versionBadge.value ? String(versionBadge.value) : "";
      if (cachedRelease) {
        renderRelease(cachedRelease, "cache");
      } else if (badgeVersion && badgeVersion !== "unknown" && badgeVersion !== "none") {
        const fallbackRelease = {
          tag: badgeVersion, name: "NoBan v" + badgeVersion, publishedAt: "",
          body: "Не удалось получить описание релиза из GitHub API. Открой страницу релиза, чтобы посмотреть изменения.",
          url: RELEASES_URL, downloadUrl: RELEASES_URL, assetName: "Все релизы NoBan"
        };
        renderRelease(fallbackRelease, "cache");
        byId("release-status").textContent = "Версия получена через резервный источник. Подробности доступны на GitHub.";
      } else {
        byId("release-version").textContent = "GitHub недоступен";
        byId("release-date").textContent = "Попробуйте позже";
        byId("release-notes").textContent = "Не удалось получить данные о релизе. Откройте страницу GitHub напрямую.";
        byId("release-download").href = RELEASES_URL;
        byId("release-status").textContent = "GitHub API и резервный источник временно недоступны.";
        releaseCard.setAttribute("aria-busy", "false");
      }
    }

    if (Number.isFinite(Number(stars))) saved.stats.stars = Number(stars);
    if (Number.isFinite(Number(downloads))) saved.stats.downloads = Number(downloads);
    saved.savedAt = Date.now();
    try { localStorage.setItem(cacheKey, JSON.stringify(saved)); } catch (_) {}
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


  function setupMotion(){
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reduceMotion) return;

    document.querySelectorAll(".button").forEach((button) => {
      button.addEventListener("pointermove", (event) => {
        const rect = button.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        const dx = (x - .5) * 2;
        const dy = (y - .5) * 2;
        button.style.setProperty("--mx", (x * 100) + "%");
        button.style.setProperty("--my", (y * 100) + "%");
        button.style.setProperty("--button-sx", String(1 + Math.abs(dx) * .075));
        button.style.setProperty("--button-sy", String(1 - Math.abs(dx) * .025));
        button.style.setProperty("--button-x", (dx * 2.5) + "px");
        button.style.setProperty("--button-y", (dy * 1.2) + "px");
      });
      const reset = () => {
        button.classList.remove("is-pressed");
        button.style.setProperty("--button-sx", "1");
        button.style.setProperty("--button-sy", "1");
        button.style.setProperty("--button-x", "0px");
        button.style.setProperty("--button-y", "0px");
      };
      button.addEventListener("pointerdown", () => button.classList.add("is-pressed"));
      button.addEventListener("pointerup", () => button.classList.remove("is-pressed"));
      button.addEventListener("pointercancel", reset);
      button.addEventListener("pointerleave", reset);
    });

    document.querySelectorAll(".showcase-window,.terminal-card").forEach((frame) => {
      frame.addEventListener("pointermove", (event) => {
        const rect = frame.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - .5;
        const y = (event.clientY - rect.top) / rect.height - .5;
        const tx = (x * 9).toFixed(2) + "px";
        const ty = (y * 7).toFixed(2) + "px";
        const rx = (-y * 2.2).toFixed(2) + "deg";
        const ry = (x * 3).toFixed(2) + "deg";
        const base = frame.classList.contains("terminal-card") ? "rotate(1.2deg) " : "";
        frame.style.transform = base + "translate3d(" + tx + "," + ty + ",0) rotateX(" + rx + ") rotateY(" + ry + ") scale(1.018)";
      });
      frame.addEventListener("pointerleave", () => { frame.style.transform = ""; });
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
      const opening = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(opening));
      const answer = button.closest(".faq-item").querySelector(".faq-answer");
      if (opening) {
        answer.hidden = false;
        answer.style.maxHeight = "0px";
        answer.style.opacity = "0";
        answer.style.transform = "translateY(-7px)";
        requestAnimationFrame(() => {
          answer.style.maxHeight = answer.scrollHeight + "px";
          answer.style.opacity = "1";
          answer.style.transform = "translateY(0)";
          answer.addEventListener("transitionend", function finish(event) {
            if (event.propertyName !== "max-height" || button.getAttribute("aria-expanded") !== "true") return;
            answer.style.maxHeight = "none";
            answer.removeEventListener("transitionend", finish);
          });
        });
      } else {
        answer.style.maxHeight = answer.scrollHeight + "px";
        answer.style.opacity = "1";
        answer.style.transform = "translateY(0)";
        requestAnimationFrame(() => {
          answer.style.maxHeight = "0px";
          answer.style.opacity = "0";
          answer.style.transform = "translateY(-7px)";
        });
        answer.addEventListener("transitionend", function finish(event) {
          if (event.propertyName !== "max-height" || button.getAttribute("aria-expanded") !== "false") return;
          answer.hidden = true;
          answer.style.maxHeight = "";
          answer.style.opacity = "";
          answer.style.transform = "";
          answer.removeEventListener("transitionend", finish);
        });
      }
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

  const currentYear = byId("current-year");
  if (currentYear) currentYear.textContent = String(new Date().getFullYear());
  setupMotion();
  loadProjectData();
})();