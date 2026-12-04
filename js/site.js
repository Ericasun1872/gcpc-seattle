(function () {
  var STORAGE_KEY = "gcpc-lang";
  var html = document.documentElement;

  function getLang() {
    var params = new URLSearchParams(window.location.search);
    if (params.get("lang") === "en" || params.get("lang") === "ko") {
      return params.get("lang");
    }
    try {
      var stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "en" || stored === "ko") return stored;
    } catch (e) {
      /* ignore */
    }
    return "ko";
  }

  function localHref(href, lang) {
    if (!href || href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("#")) {
      return href;
    }
    var next = new URL(href, window.location.href);
    next.searchParams.set("lang", lang);
    var season = window.GCPCSeason && window.GCPCSeason.requested();
    if (season) next.searchParams.set("season", season);
    else next.searchParams.delete("season");
    var file = next.pathname.split("/").pop() || "index.html";
    if (file === "notices.html") {
      var category = window.GCPCNoticeFilter;
      if (category && category !== "all") next.searchParams.set("category", category);
      else next.searchParams.delete("category");
    }
    return file + next.search + next.hash;
  }

  function applySeasonLabels() {
    if (window.GCPCSeason && typeof window.GCPCSeason.refresh === "function") {
      window.GCPCSeason.refresh();
    }
  }

  function setLang(lang) {
    html.lang = lang === "en" ? "en" : "ko";
    html.setAttribute("data-lang", html.lang);
    document.querySelectorAll("[data-lang]").forEach(function (el) {
      if (el === html) return;
      var match = el.getAttribute("data-lang") === html.lang;
      el.hidden = !match;
    });
    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.setAttribute(
        "aria-pressed",
        btn.getAttribute("data-set-lang") === html.lang ? "true" : "false"
      );
    });
    try {
      localStorage.setItem(STORAGE_KEY, html.lang);
    } catch (e) {
      /* ignore */
    }
    var url = new URL(window.location.href);
    url.searchParams.set("lang", html.lang);
    window.history.replaceState({}, "", url);
    document.querySelectorAll("a[href]").forEach(function (link) {
      var href = link.getAttribute("href");
      if (!href) return;
      if (!/\.html($|\?|#)/.test(href) && href !== "./" && href !== "index.html") return;
      link.setAttribute("href", localHref(href, html.lang));
    });
    applySeasonLabels();
    var registerForm = document.getElementById("register-form");
    if (registerForm) setRegisterNext(registerForm);
  }

  function closeNav() {
    var toggle = document.querySelector(".nav-toggle");
    var panel = document.getElementById("site-nav");
    var tools = document.querySelector(".header-tools");
    if (!toggle || !panel) return;
    toggle.setAttribute("aria-expanded", "false");
    panel.classList.remove("is-open");
    document.body.classList.remove("nav-open");
    if (tools && panel.parentElement === document.body) {
      tools.appendChild(panel);
    }
  }

  function initNav() {
    var toggle = document.querySelector(".nav-toggle");
    var panel = document.getElementById("site-nav");
    if (!toggle || !panel) return;
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      if (open) {
        closeNav();
        return;
      }
      document.body.appendChild(panel);
      toggle.setAttribute("aria-expanded", "true");
      panel.classList.add("is-open");
      document.body.classList.add("nav-open");
    });
    panel.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeNav);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeNav();
    });
    window.addEventListener("resize", function () {
      if (window.matchMedia("(min-width: 1201px)").matches) closeNav();
    });
  }

  function initLang() {
    document.querySelectorAll("[data-set-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setLang(btn.getAttribute("data-set-lang"));
      });
    });
    setLang(getLang());
  }

  function formatDate(iso, lang) {
    var parts = iso.split("-");
    var y = parts[0];
    var m = parseInt(parts[1], 10);
    var d = parseInt(parts[2], 10);
    if (lang === "en") {
      var months = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
      ];
      return months[m - 1] + " " + d + ", " + y;
    }
    return y + "년 " + m + "월 " + d + "일";
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatBody(text) {
    return escapeHtml(text).replace(/\r\n|\r|\n/g, "<br>");
  }

  function safeHttpUrl(url) {
    if (!url) return "";
    try {
      var parsed = new URL(String(url), window.location.href);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.href;
      }
    } catch (e) {
      /* ignore */
    }
    return "";
  }

  function safeImageSrc(src) {
    var value = String(src || "").trim();
    if (!value || value.indexOf("..") !== -1) return "";
    if (!/^img\/[A-Za-z0-9._/-]+\.(jpe?g|png|webp|gif)$/i.test(value)) return "";
    return value;
  }

  function noticePhotoList(notice, lang, title) {
    var items = [];
    var seen = {};
    function push(src, altKo, altEn) {
      var safe = safeImageSrc(src);
      if (!safe || seen[safe]) return;
      seen[safe] = true;
      items.push({
        src: safe,
        alt:
          lang === "en"
            ? altEn || altKo || title
            : altKo || altEn || title,
      });
    }
    if (Array.isArray(notice.images)) {
      notice.images.forEach(function (item) {
        if (!item) return;
        if (typeof item === "string") {
          push(item, notice.imageAltKo, notice.imageAltEn);
        } else {
          push(item.src, item.altKo, item.altEn);
        }
      });
    }
    push(notice.image, notice.imageAltKo, notice.imageAltEn);
    return items;
  }

  function noticePhotosHtml(notice, lang, title) {
    var photos = noticePhotoList(notice, lang, title);
    if (!photos.length) return "";
    var figures = photos
      .map(function (photo) {
        return (
          '<figure class="notice-photo"><img src="' +
          escapeHtml(photo.src) +
          '" alt="' +
          escapeHtml(photo.alt) +
          '"></figure>'
        );
      })
      .join("");
    if (photos.length === 1) return figures;
    return '<div class="notice-photos">' + figures + "</div>";
  }

  function linesHtml(text) {
    return formatBody(text);
  }

  function bulletinListHtml(items, lang, className) {
    if (!Array.isArray(items) || !items.length) return "";
    var list = items
      .map(function (item) {
        var primary =
          lang === "en" ? item.en || item.ko : item.ko || item.en;
        if (!primary) return "";
        return "<li>" + linesHtml(primary) + "</li>";
      })
      .join("");
    if (!list) return "";
    return '<ul class="' + className + '">' + list + "</ul>";
  }

  function bulletinOrderHtml(order, lang) {
    if (!Array.isArray(order) || !order.length) return "";
    var rows = order
      .map(function (item) {
        var ko = item && item.ko ? String(item.ko) : "";
        var en = item && item.en ? String(item.en) : "";
        if (!ko && !en) return "";
        var first = lang === "en" ? en || ko : ko || en;
        var second = lang === "en" ? (en && ko && ko !== en ? ko : "") : en && en !== ko ? en : "";
        return (
          "<li>" +
          '<span class="bulletin-order-primary">' +
          escapeHtml(first) +
          "</span>" +
          (second
            ? '<span class="bulletin-order-secondary">' +
              escapeHtml(second) +
              "</span>"
            : "") +
          "</li>"
        );
      })
      .join("");
    return rows ? '<ol class="bulletin-order">' + rows + "</ol>" : "";
  }

  function bulletinHeading(ko, en, lang) {
    var primary = lang === "en" ? en || ko : ko || en;
    var secondary =
      lang === "en"
        ? en && ko && ko !== en
          ? ko
          : ""
        : ko && en && en !== ko
          ? en
          : "";
    if (!primary) return "";
    return (
      "<h3>" +
      escapeHtml(primary) +
      (secondary
        ? '<span class="bulletin-h-en">' + escapeHtml(secondary) + "</span>"
        : "") +
      "</h3>"
    );
  }

  function bulletinScheduleHtml(rows, lang) {
    if (!Array.isArray(rows) || !rows.length) return "";
    var items = rows
      .map(function (row) {
        var label = lang === "en" ? row.labelEn || row.labelKo : row.labelKo || row.labelEn;
        var time = lang === "en" ? row.timeEn || row.timeKo : row.timeKo || row.timeEn;
        if (!label && !time) return "";
        return (
          "<li>" +
          '<span class="bulletin-schedule-label">' +
          escapeHtml(label || "") +
          "</span>" +
          '<span class="bulletin-schedule-time">' +
          escapeHtml(time || "") +
          "</span>" +
          "</li>"
        );
      })
      .join("");
    return items ? '<ul class="bulletin-schedule">' + items + "</ul>" : "";
  }

  function bulletinHtml(notice, lang) {
    var b = notice && notice.bulletin;
    if (!b || typeof b !== "object") return "";
    var issue = lang === "en" ? b.issueEn || b.issueKo : b.issueKo || b.issueEn;
    var date = lang === "en" ? b.dateEn || b.dateKo : b.dateKo || b.dateEn;
    var churchKo = b.churchKo || "";
    var churchEn = b.churchEn || "";
    var occasionKo = b.occasionKo || "";
    var occasionEn = b.occasionEn || "";
    var themeRef = lang === "en" ? b.themeRefEn || b.themeRefKo : b.themeRefKo || b.themeRefEn;
    var orderTitle = lang === "en" ? b.orderTitleEn || b.orderTitleKo : b.orderTitleKo || b.orderTitleEn;
    var wordTitle = lang === "en" ? b.wordTitleEn || b.wordTitleKo : b.wordTitleKo || b.wordTitleEn;
    var wordRef = lang === "en" ? b.wordRefEn || b.wordRefKo : b.wordRefKo || b.wordRefEn;
    var frontLabel = lang === "en" ? "Front" : "앞면";
    var backLabel = lang === "en" ? "Back" : "뒷면";
    var pillars = Array.isArray(b.pillars)
      ? b.pillars
          .map(function (name) {
            return escapeHtml(name);
          })
          .filter(Boolean)
          .join(" · ")
      : "";
    var phoneHref = String(b.phone || "").replace(/[^\d+]/g, "");
    var email = String(b.email || "").trim();
    var instagram = String(b.instagram || "").trim();
    var instagramHref = "https://www.instagram.com/gcpc.seattle";

    var contactLines = [];
    if (b.address) {
      contactLines.push("<li>" + escapeHtml(b.address) + "</li>");
    }
    if (b.phone) {
      contactLines.push(
        "<li>" +
          (phoneHref
            ? '<a href="tel:' + escapeHtml(phoneHref) + '">' + escapeHtml(b.phone) + "</a>"
            : escapeHtml(b.phone)) +
          "</li>"
      );
    }
    if (email) {
      contactLines.push(
        "<li><a href=\"mailto:" +
          escapeHtml(email) +
          '">' +
          escapeHtml(email) +
          "</a></li>"
      );
    }
    if (instagram) {
      contactLines.push(
        "<li>Instagram: <a href=\"" +
          instagramHref +
          '" rel="noopener noreferrer">' +
          escapeHtml(instagram) +
          "</a></li>"
      );
    }

    return (
      '<div class="bulletin">' +
      '<section class="bulletin-face bulletin-front" aria-label="' +
      escapeHtml(frontLabel) +
      '">' +
      '<p class="bulletin-face-label">' +
      escapeHtml(frontLabel) +
      "</p>" +
      '<p class="bulletin-kicker">' +
      '<span>' +
      escapeHtml(issue || "") +
      (date ? " · " + escapeHtml(date) : "") +
      "</span>" +
      (pillars ? '<span class="bulletin-pillars">' + pillars + "</span>" : "") +
      "</p>" +
      (churchKo ? '<p class="bulletin-church-ko">' + escapeHtml(churchKo) + "</p>" : "") +
      (churchEn ? '<p class="bulletin-church-en">' + escapeHtml(churchEn) + "</p>" : "") +
      '<p class="bulletin-occasion">' +
      escapeHtml(lang === "en" ? occasionEn || occasionKo : occasionKo || occasionEn) +
      "</p>" +
      (occasionKo && occasionEn && occasionKo !== occasionEn
        ? '<p class="bulletin-occasion-sub">' +
          escapeHtml(lang === "en" ? occasionKo : occasionEn) +
          "</p>"
        : "") +
      (b.themeKo
        ? '<blockquote class="bulletin-theme"><p>' +
          escapeHtml(b.themeKo) +
          "</p>" +
          (themeRef ? "<cite>" + escapeHtml(themeRef) + "</cite>" : "") +
          "</blockquote>"
        : "") +
      (orderTitle ? '<h3 class="visually-hidden">' + escapeHtml(orderTitle) + "</h3>" : "") +
      bulletinOrderHtml(b.order, lang) +
      '<div class="bulletin-word">' +
      (wordTitle ? "<h3>" + escapeHtml(wordTitle) + "</h3>" : "") +
      (b.wordKo ? "<p>" + escapeHtml(b.wordKo) + "</p>" : "") +
      (b.wordLine2Ko ? "<p>" + escapeHtml(b.wordLine2Ko) + "</p>" : "") +
      (wordRef ? "<cite>" + escapeHtml(wordRef) + "</cite>" : "") +
      "</div>" +
      (b.pastor ? '<p class="bulletin-pastor">' + escapeHtml(b.pastor) + "</p>" : "") +
      (b.doxology ? '<p class="bulletin-doxology">' + escapeHtml(b.doxology) + "</p>" : "") +
      "</section>" +
      '<section class="bulletin-face bulletin-back" aria-label="' +
      escapeHtml(backLabel) +
      '">' +
      '<p class="bulletin-face-label">' +
      escapeHtml(backLabel) +
      "</p>" +
      '<div class="bulletin-back-grid">' +
      '<div class="bulletin-col">' +
      '<section class="bulletin-section">' +
      bulletinHeading(b.newsTitleKo, b.newsTitleEn, lang) +
      bulletinListHtml(b.news, lang, "bulletin-news") +
      "</section>" +
      '<section class="bulletin-section bulletin-next">' +
      bulletinHeading(b.nextPrayerTitleKo, b.nextPrayerTitleEn, lang) +
      (b.nextPrayerName ? "<p>" + escapeHtml(b.nextPrayerName) + "</p>" : "") +
      "</section>" +
      '<section class="bulletin-section">' +
      bulletinHeading(b.contactTitleKo, b.contactTitleEn, lang) +
      (contactLines.length ? '<ul class="bulletin-contact">' + contactLines.join("") + "</ul>" : "") +
      "</section>" +
      "</div>" +
      '<div class="bulletin-col">' +
      '<section class="bulletin-section">' +
      bulletinHeading(b.scheduleTitleKo, b.scheduleTitleEn, lang) +
      bulletinScheduleHtml(b.schedule, lang) +
      "</section>" +
      '<section class="bulletin-section">' +
      bulletinHeading(b.prayerTitleKo, b.prayerTitleEn, lang) +
      bulletinListHtml(b.prayer, lang, "bulletin-prayer") +
      "</section>" +
      "</div>" +
      "</div>" +
      "</section>" +
      "</div>"
    );
  }

  var NOTICE_CATEGORIES = {
    notice: { ko: "공지", en: "Notice" },
    bulletin: { ko: "주보", en: "Bulletin" },
    event: { ko: "행사", en: "Event" },
  };

  function normalizeCategory(value) {
    var key = String(value || "")
      .trim()
      .toLowerCase();
    if (key === "공지") return "notice";
    if (key === "주보") return "bulletin";
    if (key === "행사" || key === "events") return "event";
    if (key === "notices" || key === "announcement") return "notice";
    if (key === "bulletins" || key === "주보pdf") return "bulletin";
    return NOTICE_CATEGORIES[key] ? key : "notice";
  }

  function requestedNoticeFilter() {
    var params = new URLSearchParams(window.location.search);
    var raw = params.get("category");
    if (!raw || raw === "all") return "all";
    return normalizeCategory(raw);
  }

  function emptyNoticesHtml(lang, filter) {
    var labels = NOTICE_CATEGORIES[filter];
    if (lang === "en") {
      return (
        '<div class="notice-empty card">' +
        "<h2>" +
        (labels ? "No " + labels.en.toLowerCase() + "s yet" : "No posts yet") +
        "</h2>" +
        "<p>This board is for pastor and admin " +
        (labels ? labels.en.toLowerCase() + "s" : "notices, bulletins, and events") +
        " only. When there is a real post, a volunteer adds it to <code>data/notices.json</code> (category: notice, bulletin, or event) and deletes the sample card.</p>" +
        "</div>"
      );
    }
    return (
      '<div class="notice-empty card">' +
      "<h2>" +
      (labels ? "아직 올라온 " + labels.ko + "가 없습니다" : "아직 올라온 글이 없습니다") +
      "</h2>" +
      "<p>이곳은 목사님·담당자 " +
      (labels ? labels.ko : "공지·주보·행사") +
      "란입니다. 실제 글이 있으면 <code>data/notices.json</code>에 category를 notice / bulletin / event로 넣고 샘플을 지우면 됩니다.</p>" +
      "</div>"
    );
  }

  function noticeCardHtml(notice, lang) {
    var title = lang === "en" ? notice.titleEn || notice.titleKo : notice.titleKo || notice.titleEn;
    var body = lang === "en" ? notice.bodyEn || notice.bodyKo : notice.bodyKo || notice.bodyEn;
    var date = notice.date ? formatDate(notice.date, lang) : "";
    var sample = !!notice.sample;
    var category = normalizeCategory(notice.category);
    var categoryLabel = NOTICE_CATEGORIES[category][lang] || NOTICE_CATEGORIES[category].ko;
    var badge = sample
      ? lang === "en"
        ? '<p class="notice-badge">Sample — not church news</p>'
        : '<p class="notice-badge">샘플 — 교회 소식이 아닙니다</p>'
      : "";
    var meta = '<p class="notice-meta"><span class="notice-kind">' +
      escapeHtml(categoryLabel) +
      "</span>" +
      (date ? " · " + escapeHtml(date) : "") +
      (sample ? (lang === "en" ? " · How-to" : " · 안내") : "") +
      "</p>";
    var link = safeHttpUrl(notice.link);
    var linkLabel =
      lang === "en"
        ? notice.linkLabelEn || notice.linkLabelKo || "Open link"
        : notice.linkLabelKo || notice.linkLabelEn || "링크 열기";
    var linkHtml = link
      ? '<p class="notice-link"><a class="btn btn-ghost" href="' +
        escapeHtml(link) +
        '" rel="noopener noreferrer">' +
        escapeHtml(linkLabel) +
        "</a></p>"
      : "";
    var typedBulletin = bulletinHtml(notice, lang);
    var imageHtml = typedBulletin ? "" : noticePhotosHtml(notice, lang, title);
    var bodyHtml = typedBulletin
      ? typedBulletin
      : '<div class="notice-body">' + formatBody(body) + "</div>";
    return (
      '<article class="notice-card' +
      (sample ? " notice-card-sample" : "") +
      (typedBulletin ? " notice-card-bulletin" : "") +
      '">' +
      badge +
      meta +
      "<h2>" +
      escapeHtml(title) +
      "</h2>" +
      imageHtml +
      bodyHtml +
      linkHtml +
      "</article>"
    );
  }

  function sortNotices(notices) {
    return notices.slice().sort(function (a, b) {
      if (!!a.sample !== !!b.sample) return a.sample ? 1 : -1;
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
  }

  function syncNoticeFilterButtons() {
    var filter = window.GCPCNoticeFilter || "all";
    document.querySelectorAll("[data-notice-filter]").forEach(function (btn) {
      btn.setAttribute(
        "aria-pressed",
        btn.getAttribute("data-notice-filter") === filter ? "true" : "false"
      );
    });
  }

  function setNoticeFilter(filter, pushUrl) {
    window.GCPCNoticeFilter = filter === "all" ? "all" : normalizeCategory(filter);
    syncNoticeFilterButtons();
    if (pushUrl !== false && document.getElementById("notice-list")) {
      var url = new URL(window.location.href);
      if (window.GCPCNoticeFilter === "all") url.searchParams.delete("category");
      else url.searchParams.set("category", window.GCPCNoticeFilter);
      window.history.replaceState({}, "", url);
    }
    paintNotices();
  }

  function paintNotices() {
    var list = document.getElementById("notice-list");
    if (!list) return;
    var lang = html.getAttribute("data-lang") || "ko";
    var filter = window.GCPCNoticeFilter || "all";
    var notices = window.GCPCNotices;
    syncNoticeFilterButtons();
    if (!Array.isArray(notices)) {
      list.innerHTML =
        lang === "en"
          ? '<p class="note">Loading notices…</p>'
          : '<p class="note">소식을 불러오는 중입니다…</p>';
      return;
    }
    var visible =
      filter === "all"
        ? notices
        : notices.filter(function (notice) {
            return normalizeCategory(notice.category) === filter;
          });
    if (!visible.length) {
      list.innerHTML = emptyNoticesHtml(lang, filter);
      return;
    }
    list.innerHTML = sortNotices(visible)
      .map(function (notice) {
        return noticeCardHtml(notice, lang);
      })
      .join("");
  }

  function initNoticeFilters() {
    var bar = document.getElementById("notice-filters");
    if (!bar) return;
    window.GCPCNoticeFilter = requestedNoticeFilter();
    bar.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-notice-filter]");
      if (!btn) return;
      setNoticeFilter(btn.getAttribute("data-notice-filter"));
    });
    syncNoticeFilterButtons();
  }

  function loadNotices() {
    var list = document.getElementById("notice-list");
    if (!list) return;
    if (Array.isArray(window.GCPCNotices)) {
      paintNotices();
      return;
    }
    paintNotices();
    fetch("data/notices.json", { cache: "no-cache" })
      .then(function (response) {
        if (!response.ok) throw new Error("notices");
        return response.json();
      })
      .then(function (data) {
        window.GCPCNotices = Array.isArray(data && data.notices) ? data.notices : [];
        paintNotices();
      })
      .catch(function () {
        window.GCPCNotices = [];
        paintNotices();
      });
  }

  var VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

  function safeVideoId(id) {
    var value = String(id || "").trim();
    return VIDEO_ID_RE.test(value) ? value : "";
  }

  function youtubeWatchUrl(id) {
    return "https://www.youtube.com/watch?v=" + id;
  }

  function youtubeEmbedUrl(id) {
    return "https://www.youtube-nocookie.com/embed/" + id;
  }

  function youtubeUploadsEmbed() {
    var playlist =
      (window.GCPC && window.GCPC.youtubeUploads) || "UUjffs0ZHxlv9bitLbmEolVQ";
    return "https://www.youtube-nocookie.com/embed/videoseries?list=" + playlist;
  }

  function scriptureFromTitle(title) {
    var parts = String(title || "").split(/\s*[ㅣ|]\s*/);
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i].trim();
      if (!part || /성낙규|주은혜|시애틀/.test(part)) continue;
      if (/\d+\s*:\s*\d+/.test(part) || /\d+\s*장/.test(part)) return part;
    }
    return "";
  }

  function kindFromTitle(title) {
    var text = String(title || "");
    if (/금요기도회/.test(text)) return { ko: "금요기도회", en: "Friday prayer" };
    if (/창립감사/.test(text)) {
      return { ko: "창립감사예배", en: "Founding thanksgiving" };
    }
    if (/음성/.test(text)) return { ko: "음성 설교", en: "Audio sermon" };
    if (/#?shorts/i.test(text)) return { ko: "Shorts", en: "Shorts" };
    return { ko: "", en: "" };
  }

  function fallbackSermons() {
    var listed = window.GCPC && Array.isArray(window.GCPC.sermons) ? window.GCPC.sermons : [];
    return listed
      .map(function (sermon) {
        return normalizeSermon(sermon, sermon);
      })
      .filter(Boolean);
  }

  function enrichmentById() {
    var map = {};
    fallbackSermons().forEach(function (sermon) {
      map[sermon.id] = sermon;
    });
    return map;
  }

  function normalizeSermon(raw, extra) {
    if (!raw) return null;
    var id = safeVideoId(raw.id);
    var title = String(raw.title || "").trim();
    if (!id || !title) return null;
    extra = extra || {};
    var parsedKind = kindFromTitle(title);
    var date = String(raw.date || extra.date || "").trim();
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) date = "";
    return {
      id: id,
      title: title,
      date: date,
      scripture: String(raw.scripture || extra.scripture || scriptureFromTitle(title) || "").trim(),
      kindKo: String(raw.kindKo || extra.kindKo || parsedKind.ko || "").trim(),
      kindEn: String(raw.kindEn || extra.kindEn || parsedKind.en || "").trim(),
    };
  }

  function sermonList() {
    if (Array.isArray(window.GCPCSermons) && window.GCPCSermons.length) {
      return window.GCPCSermons;
    }
    return fallbackSermons();
  }

  function emptySermonsHtml(lang) {
    if (lang === "en") {
      return (
        '<div class="notice-empty card">' +
        "<h2>No uploads listed yet</h2>" +
        "<p>This page reads <code>data/sermons.json</code> from YouTube @gcpc.seattle. We do not invent sermons. The channel link above still works.</p>" +
        "</div>"
      );
    }
    return (
      '<div class="notice-empty card">' +
      "<h2>아직 올라온 영상이 없습니다</h2>" +
      "<p>이 목록은 유튜브 @gcpc.seattle의 <code>data/sermons.json</code>입니다. 설교를 지어내지 않습니다. 위의 채널 링크는 그대로 열려 있습니다.</p>" +
      "</div>"
    );
  }

  function sermonCardHtml(sermon, lang) {
    var kind = lang === "en" ? sermon.kindEn : sermon.kindKo;
    var date = sermon.date ? formatDate(sermon.date, lang) : "";
    var meta = [date, kind].filter(Boolean).join(" · ");
    var scripture = sermon.scripture
      ? '<p class="sermon-scripture">' + escapeHtml(sermon.scripture) + "</p>"
      : "";
    return (
      '<article class="sermon-card">' +
      '<a class="sermon-thumb" href="' +
      youtubeWatchUrl(sermon.id) +
      '" rel="noopener noreferrer">' +
      '<img src="https://i.ytimg.com/vi/' +
      sermon.id +
      '/hqdefault.jpg" alt="" width="480" height="360" loading="lazy">' +
      "</a>" +
      '<div class="sermon-body">' +
      (meta ? '<p class="sermon-meta">' + escapeHtml(meta) + "</p>" : "") +
      "<h3>" +
      '<a href="' +
      youtubeWatchUrl(sermon.id) +
      '" rel="noopener noreferrer">' +
      escapeHtml(sermon.title) +
      "</a></h3>" +
      scripture +
      "</div></article>"
    );
  }

  function updateLatestSermonEmbed(sermon) {
    var src = sermon ? youtubeEmbedUrl(sermon.id) : youtubeUploadsEmbed();
    document.querySelectorAll("[data-latest-sermon]").forEach(function (frame) {
      if (frame.getAttribute("src") !== src) frame.setAttribute("src", src);
      if (sermon) {
        frame.setAttribute("title", sermon.title);
      }
    });
    var titleEl = document.getElementById("latest-sermon-title");
    if (!titleEl) return;
    if (!sermon) {
      titleEl.hidden = true;
      titleEl.textContent = "";
      return;
    }
    titleEl.hidden = false;
    titleEl.textContent = sermon.title;
  }

  function renderSermons() {
    var sermons = sermonList();
    updateLatestSermonEmbed(sermons[0] || null);
    var list = document.getElementById("sermon-list");
    if (!list) return;
    var lang = html.getAttribute("data-lang") || "ko";
    if (window.GCPCSermons === undefined) {
      list.innerHTML =
        lang === "en"
          ? '<p class="note">Loading sermons from YouTube…</p>'
          : '<p class="note">유튜브 설교를 불러오는 중입니다…</p>';
      return;
    }
    if (!sermons.length) {
      list.innerHTML = emptySermonsHtml(lang);
      return;
    }
    list.innerHTML = sermons
      .map(function (sermon) {
        return sermonCardHtml(sermon, lang);
      })
      .join("");
  }

  function loadSermons() {
    var needsList = document.getElementById("sermon-list");
    var needsEmbed = document.querySelector("[data-latest-sermon]");
    if (!needsList && !needsEmbed) return;
    if (Array.isArray(window.GCPCSermons)) {
      renderSermons();
      return;
    }
    renderSermons();
    fetch("data/sermons.json", { cache: "no-cache" })
      .then(function (response) {
        if (!response.ok) throw new Error("sermons");
        return response.json();
      })
      .then(function (data) {
        var extra = enrichmentById();
        var videos = Array.isArray(data && data.videos) ? data.videos : [];
        window.GCPCSermons = videos
          .map(function (video) {
            return normalizeSermon(video, extra[safeVideoId(video && video.id)] || {});
          })
          .filter(Boolean);
        if (!window.GCPCSermons.length) window.GCPCSermons = fallbackSermons();
        renderSermons();
      })
      .catch(function () {
        window.GCPCSermons = fallbackSermons();
        renderSermons();
      });
  }

  function initContactForm() {
    var form = document.getElementById("contact-form");
    if (!form || !window.GCPC) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var name = (form.elements.namedItem("name") || {}).value || "";
      var from = (form.elements.namedItem("email") || {}).value || "";
      var message = (form.elements.namedItem("message") || {}).value || "";
      var lang = html.getAttribute("data-lang") || "ko";
      var subject =
        lang === "en"
          ? "Website inquiry — " + window.GCPC.koreanName
          : "홈페이지 문의 — " + window.GCPC.koreanName;
      var body =
        (lang === "en" ? "Name: " : "이름: ") +
        name +
        "\n" +
        (lang === "en" ? "Email: " : "이메일: ") +
        from +
        "\n\n" +
        message;
      window.location.href =
        "mailto:" +
        window.GCPC.email +
        "?subject=" +
        encodeURIComponent(subject) +
        "&body=" +
        encodeURIComponent(body);
    });
  }

  function initYear() {
    document.querySelectorAll("[data-year]").forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  }

  function setRegisterNext(form) {
    var next = form.querySelector('[name="_next"]');
    if (!next) return;
    var url = new URL("register.html", window.location.href);
    url.searchParams.set("sent", "1");
    url.searchParams.set("lang", html.getAttribute("data-lang") || "ko");
    next.value = url.href;
  }

  function initRegisterForm() {
    var form = document.getElementById("register-form");
    if (!form) return;
    var params = new URLSearchParams(window.location.search);
    if (params.get("sent") === "1") {
      var done = document.getElementById("register-sent");
      if (done) done.hidden = false;
    }
    var now = new Date();
    var year = form.querySelector("[data-date='year']");
    var month = form.querySelector("[data-date='month']");
    var day = form.querySelector("[data-date='day']");
    if (year && !year.value) year.value = String(now.getFullYear());
    if (month && !month.value) month.value = String(now.getMonth() + 1);
    if (day && !day.value) day.value = String(now.getDate());
    setRegisterNext(form);
    form.addEventListener("submit", function () {
      setRegisterNext(form);
      var written = form.elements.namedItem("작성일");
      if (written) {
        written.value =
          (year && year.value ? year.value : "") +
          "년 " +
          (month && month.value ? month.value : "") +
          "월 " +
          (day && day.value ? day.value : "") +
          "일";
      }
      var area = (form.querySelector("[data-phone='area']") || {}).value || "";
      var prefix = (form.querySelector("[data-phone='prefix']") || {}).value || "";
      var line = (form.querySelector("[data-phone='line']") || {}).value || "";
      var phone = form.elements.namedItem("전화번호");
      if (phone) {
        area = String(area).trim();
        prefix = String(prefix).trim();
        line = String(line).trim();
        phone.value = area || prefix || line ? "(" + area + ") " + prefix + "-" + line : "";
        phone.disabled = !phone.value;
      }
      var familyLines = [];
      form.querySelectorAll("[data-family-row]").forEach(function (row) {
        var name = String((row.querySelector("[data-family='name']") || {}).value || "").trim();
        var relation = String((row.querySelector("[data-family='relation']") || {}).value || "").trim();
        var birth = String((row.querySelector("[data-family='birth']") || {}).value || "").trim();
        if (name || relation || birth) {
          familyLines.push([name, relation, birth].filter(Boolean).join(" / "));
        }
      });
      var family = form.elements.namedItem("가족관계");
      if (family) {
        family.value = familyLines.join("\n");
        family.disabled = !family.value;
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initNav();
    initLang();
    initNoticeFilters();
    loadSermons();
    loadNotices();
    initContactForm();
    initRegisterForm();
    initYear();
  });

  document.addEventListener("click", function (event) {
    if (event.target.closest("[data-set-lang]")) {
      window.setTimeout(function () {
        renderSermons();
        paintNotices();
      }, 0);
    }
  });
})();
