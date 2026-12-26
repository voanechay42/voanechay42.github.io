(() => {
  "use strict";
  document.documentElement.classList.add("js");

  const RELEASE_API = "https://api.github.com/repos/voanechay42/NoBan/releases/latest";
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
    notesList.replaceChildren();
    getReleaseNotes(release.body).forEach((note) => {
      const item = document.createElement("li");
      item.textContent = note;
      notesList.appendChild(item);
    });

    const download = byId("release-download");
    download.href = release.downloadUrl || release.url || RELEASES_URL;
    download.textContent = "Скачать " + release.tag;
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";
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
      const response = await fetch(url, { signal: controller.signal, cache: "no-store", headers: { Accept: "application/vnd.github+json" } });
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

  async function loadLatestRelease() {
    const cached = readCache();
    try {
      const raw = await fetchWithTimeout(RELEASE_API);
      const release = normalizeRelease(JSON.parse(raw));
      renderRelease(release, "network");
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ release, savedAt: Date.now() })); } catch (_) { /* storage may be disabled */ }
      await checkVersionConsistency(release.tag);
    } catch (error) {
      if (cached) {
        renderRelease(cached, "cache");
      } else {
        byId("release-version").textContent = "Не удалось загрузить";
        byId("release-date").textContent = "Попробуйте позже";
        const list = byId("release-notes");
        list.replaceChildren();
        const item = document.createElement("li");
        item.textContent = "Откройте страницу GitHub, чтобы посмотреть последний опубликованный релиз.";
        list.appendChild(item);
        const download = byId("release-download");
        download.href = RELEASES_URL;
        download.textContent = "Открыть GitHub Releases ↗";
        byId("release-status").textContent = "Не удалось связаться с GitHub. Информация не подменяется демонстрационными данными.";
        releaseCard.setAttribute("aria-busy", "false");
      }
    }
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
  loadLatestRelease();
})();