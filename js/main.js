/* =========================================================
   炎冬岁叙 · FREETALK & REPO
   只做两件事：
   1. 渲染作者心语（作者 ID + freetalk，优先读取 txt）
   2. 渲染匿名留言墙，并把新留言保存在本机浏览器、同时通过
      PostMail 发送给作者邮箱
   ========================================================= */

(function () {
  "use strict";

  var data = window.REPO_DATA || {};
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var $ = function (selector, scope) {
    return (scope || document).querySelector(selector);
  };
  var $$ = function (selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  };

  /* -------------------------------------------------------
     Small helpers
     ------------------------------------------------------- */
  function createIcon(id) {
    return (
      '<svg class="icon" aria-hidden="true">' +
      '<use href="#' + id + '"></use>' +
      "</svg>"
    );
  }

  function showToast(title, text, warn) {
    var toast = $("#toast");
    var toastTitle = $("#toast-title");
    var toastText = $("#toast-text");
    var toastIcon = $("#toast-icon");
    if (!toast) return;

    window.clearTimeout(showToast.timer);
    toast.classList.remove("is-leaving");
    toast.classList.toggle("toast--warn", Boolean(warn));
    toastTitle.textContent = title;
    toastText.textContent = text;
    toastIcon.innerHTML = createIcon("i-check");
    toast.hidden = false;

    showToast.timer = window.setTimeout(hideToast, 7200);
  }

  function hideToast() {
    var toast = $("#toast");
    if (!toast || toast.hidden) return;
    toast.classList.add("is-leaving");
    window.setTimeout(function () {
      toast.hidden = true;
      toast.classList.remove("is-leaving");
    }, 360);
  }

  /* -------------------------------------------------------
     1. Freetalk
     ------------------------------------------------------- */
  function freetalkAuthors() {
    var talk = data.freetalk || {};
    var authors = Array.isArray(talk.authors) ? talk.authors.slice() : [];
    var featuredName = talk.featured;

    if (!featuredName) {
      authors.forEach(function (author) {
        if (!featuredName && author.featured) featuredName = author.name;
      });
    }

    var featured = [];
    var rest = [];
    authors.forEach(function (author) {
      if (featuredName && author.name === featuredName) featured.push(author);
      else rest.push(author);
    });

    return featured.concat(rest);
  }

  function renderFreetalk() {
    var grid = $("#talk-grid");
    var talk = data.freetalk || {};
    var authors = freetalkAuthors();
    if (!grid || !authors.length) return;

    var intro = $("#freetalk-intro");
    if (intro && talk.intro) intro.textContent = talk.intro;

    var fragment = document.createDocumentFragment();

    authors.forEach(function (author, index) {
      var isFeatured = author.featured === true || (talk.featured && author.name === talk.featured);
      var card = document.createElement("article");
      card.className = "talk-card" + (isFeatured ? " talk-card--featured" : "");
      card.setAttribute("data-reveal", "");
      card.style.setProperty("--reveal-delay", Math.min(index, 4) * 70 + "ms");

      var head = document.createElement("header");
      head.className = "talk-card__head";

      var idBox = document.createElement("div");
      idBox.className = "talk-card__id";

      var name = document.createElement("h3");
      name.className = "talk-card__name";
      name.textContent = author.name || "无名";

      idBox.appendChild(name);
      head.appendChild(idBox);

      var text = document.createElement("div");
      text.className = "talk-card__text";
      var paragraphs = Array.isArray(author.paragraphs)
        ? author.paragraphs
        : [String(author.paragraphs || author.text || "")];
      paragraphs.forEach(function (paragraph) {
        if (!paragraph) return;
        var p = document.createElement("p");
        p.textContent = paragraph;
        text.appendChild(p);
      });

      var foot = document.createElement("footer");
      foot.className = "talk-card__foot";

      var label = document.createElement("span");
      label.textContent = "FREETALK / " + String(index + 1).padStart(2, "0");

      var mark = document.createElement("span");
      mark.className = "talk-card__mark";
      mark.innerHTML = createIcon("i-snow");

      foot.appendChild(label);
      foot.appendChild(mark);

      card.appendChild(head);
      card.appendChild(text);
      card.appendChild(foot);
      fragment.appendChild(card);
    });

    grid.innerHTML = "";
    grid.appendChild(fragment);
  }

  /* 把 txt/freetalkMaterials.txt 解析成作者列表。
     格式：每个作者一段，段与段之间空行；【ID】后是作者 ID，
     【Freetalk】后开始是 freetalk，每一行算一个段落。 */
  function parseFreetalkText(raw) {
    var normalized = String(raw || "").replace(/\r\n?/g, "\n");
    var blocks = normalized.split(/\n\s*\n/);
    var authors = [];

    blocks.forEach(function (block) {
      var lines = block.split("\n").map(function (line) {
        return line.trim();
      }).filter(Boolean);
      if (!lines.length) return;

      var name = "";
      var paragraphs = [];

      lines.forEach(function (line) {
        var idMatch = line.match(/^【ID】\s*(.+)$/);
        if (idMatch) {
          name = idMatch[1].trim();
          return;
        }

        var ftMatch = line.match(/^【Freetalk】\s*(.*)$/);
        if (ftMatch) {
          if (ftMatch[1].trim()) paragraphs.push(ftMatch[1].trim());
          return;
        }

        if (name) paragraphs.push(line);
      });

      if (name && paragraphs.length) {
        authors.push({ name: name, paragraphs: paragraphs });
      }
    });

    return authors;
  }

  /* 通过 http(s) 访问时，以 txt 文件为准；file:// 或读取失败时
     继续使用 config.js 里的备用 freetalk。 */
  function loadFreetalkFromTxt() {
    var talk = data.freetalk || {};
    if (!talk.txtPath || window.location.protocol === "file:" || typeof window.fetch !== "function") return;

    fetch(talk.txtPath, { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("freetalk txt " + response.status);
        return response.text();
      })
      .then(function (raw) {
        var authors = parseFreetalkText(raw);
        if (!authors.length) return;
        data.freetalk.authors = authors;
        renderFreetalk();
        setupReveal();
      })
      .catch(function () {
        /* 保留 config.js 中的备用内容 */
      });
  }

  /* -------------------------------------------------------
     2. Message wall: storage
     ------------------------------------------------------- */
  var wallState = {
    userNotes: []
  };

  function wallConfig() {
    return data.wall || {};
  }

  function wallColors() {
    var config = wallConfig();
    return Array.isArray(config.colors) && config.colors.length
      ? config.colors
      : [
        { id: "snow", label: "雪白" },
        { id: "ice", label: "霜蓝" },
        { id: "sky", label: "浅天蓝" }
      ];
  }

  function normalizeColor(value) {
    var colors = wallColors();
    for (var i = 0; i < colors.length; i += 1) {
      if (colors[i].id === value) return value;
    }
    return colors[0].id;
  }

  function readWallNotes() {
    var config = wallConfig();
    if (!config.storageKey) return [];
    try {
      var raw = window.localStorage.getItem(config.storageKey);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (note) {
        return note && typeof note.text === "string" && note.text.trim() &&
          typeof note.createdAt === "number";
      }).map(function (note) {
        var maxLength = config.maxLength || 120;
        return {
          id: String(note.id || "note-" + note.createdAt),
          reader: String(note.reader || config.anonymousName || "匿名的旅人").slice(0, 20),
          text: String(note.text).slice(0, maxLength),
          color: normalizeColor(note.color),
          rotate: typeof note.rotate === "number" ? Math.max(-3, Math.min(3, note.rotate)) : 0,
          createdAt: note.createdAt
        };
      }).slice(0, config.maxNotes || 120);
    } catch (error) {
      return [];
    }
  }

  function writeWallNotes(notes) {
    var config = wallConfig();
    if (!config.storageKey) return false;
    try {
      window.localStorage.setItem(config.storageKey, JSON.stringify(notes));
      return true;
    } catch (error) {
      return false;
    }
  }

  function formatWallTime(note) {
    if (note.time) return note.time;
    if (!note.createdAt) return "";
    var date = new Date(note.createdAt);
    var now = new Date();
    var sameDay = date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();
    var hours = String(date.getHours()).padStart(2, "0");
    var minutes = String(date.getMinutes()).padStart(2, "0");
    if (sameDay) return "今天 " + hours + ":" + minutes;
    return (date.getMonth() + 1) + " 月 " + date.getDate() + " 日";
  }

  /* -------------------------------------------------------
     Message wall: rendering
     ------------------------------------------------------- */
  function buildWallNote(note, index, isUser) {
    var article = document.createElement("article");
    article.className = "note note--" + normalizeColor(note.color);
    var rotate = typeof note.rotate === "number" ? note.rotate : ((index % 5) - 2) * 1.1;
    article.style.setProperty("--rot", rotate.toFixed(1) + "deg");
    article.setAttribute("data-note-id", note.id);

    var fastener = document.createElement("span");
    fastener.className = index % 2 === 1 ? "note__pin" : "note__tape";
    fastener.setAttribute("aria-hidden", "true");
    article.appendChild(fastener);

    var text = document.createElement("p");
    text.className = "note__text";
    text.textContent = note.text;
    article.appendChild(text);

    var meta = document.createElement("footer");
    meta.className = "note__meta";

    var reader = document.createElement("span");
    reader.className = "note__reader";
    reader.textContent = note.reader || wallConfig().anonymousName || "匿名的旅人";

    var time = document.createElement("time");
    time.className = "note__time";
    if (isUser && note.createdAt) {
      time.setAttribute("datetime", new Date(note.createdAt).toISOString());
    }
    time.textContent = formatWallTime(note);

    meta.appendChild(reader);
    meta.appendChild(time);
    article.appendChild(meta);
    return article;
  }

  function buildAddNoteTile() {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "note-add";

    var icon = document.createElement("span");
    icon.className = "note-add__icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "+";

    var title = document.createElement("strong");
    title.textContent = "我也要留言";

    var hint = document.createElement("small");
    hint.textContent = "贴一张便利贴给炎冬岁叙";

    button.appendChild(icon);
    button.appendChild(title);
    button.appendChild(hint);
    button.addEventListener("click", openComposer);
    return button;
  }

  function renderWall(options) {
    var container = $("#wall-notes");
    if (!container) return;

    var config = wallConfig();
    var seed = Array.isArray(config.seed) ? config.seed : [];
    var fragment = document.createDocumentFragment();

    wallState.userNotes.forEach(function (note, index) {
      fragment.appendChild(buildWallNote(note, index, true));
    });

    seed.forEach(function (note, index) {
      fragment.appendChild(buildWallNote(note, index + wallState.userNotes.length, false));
    });

    fragment.appendChild(buildAddNoteTile());
    container.innerHTML = "";
    container.appendChild(fragment);

    var count = $("#wall-count");
    if (count) count.textContent = String(seed.length + wallState.userNotes.length);

    if (options && options.highlightId) {
      highlightWallNote(options.highlightId, options.animateCount);
    }
  }

  function highlightWallNote(id, animateCount) {
    var container = $("#wall-notes");
    if (!container) return;

    var target = null;
    $$(".note", container).forEach(function (note) {
      if (note.getAttribute("data-note-id") === id) target = note;
    });
    if (!target) return;

    target.classList.add("is-new");
    window.setTimeout(function () {
      target.classList.remove("is-new");
    }, 950);

    var count = $("#wall-count");
    if (animateCount && count) {
      count.classList.remove("is-bump");
      void count.offsetWidth;
      count.classList.add("is-bump");
    }

    window.setTimeout(function () {
      target.scrollIntoView({
        behavior: reduceMotion.matches ? "auto" : "smooth",
        block: "center"
      });
    }, 80);
  }

  /* -------------------------------------------------------
     PostMail: send each wall note to the author mailbox
     ------------------------------------------------------- */
  function postmailConfig() {
    return data.postmail || {};
  }

  function buildWallEmailText(note) {
    var config = wallConfig();
    var lines = [
      "读者 ID：" + (note.reader || config.anonymousName || "匿名的旅人"),
      "留言内容：" + note.text,
      "",
      "留言时间：" + new Date(note.createdAt).toLocaleString("zh-CN", { hour12: false }),
      "页面地址：" + window.location.href
    ];
    return lines.join("\n");
  }

  function sendWallNoteEmail(note) {
    var config = postmailConfig();
    if (!config.endpoint || !config.accessToken || typeof window.fetch !== "function") {
      return Promise.resolve({ skipped: true });
    }

    var params = new URLSearchParams();
    params.set("access_token", config.accessToken);
    params.set("subject", config.subject || "【炎冬岁叙 · REPO】留言墙新留言");
    params.set("text", buildWallEmailText(note));

    var options = {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString()
    };

    var controller = null;
    var timer = null;
    if (typeof window.AbortController === "function") {
      controller = new window.AbortController();
      options.signal = controller.signal;
      timer = window.setTimeout(function () {
        controller.abort();
      }, config.timeout || 12000);
    }

    return fetch(config.endpoint, options).then(function (response) {
      if (timer) window.clearTimeout(timer);
      if (!response.ok) throw new Error("PostMail HTTP " + response.status);
      return { ok: true };
    }, function (error) {
      if (timer) window.clearTimeout(timer);
      throw error;
    });
  }

  /* -------------------------------------------------------
     Message wall: composer
     ------------------------------------------------------- */
  function readStoredName() {
    try {
      return window.localStorage.getItem("yandong-wall-name-v2") || "";
    } catch (error) {
      return "";
    }
  }

  function storeWallName(name) {
    try {
      if (name) window.localStorage.setItem("yandong-wall-name-v2", name);
    } catch (error) {
      /* 本地存储不可用时忽略 */
    }
  }

  function openComposer() {
    var dialog = $("#composer");
    if (!dialog) return;

    var status = $("#composer-status");
    if (status) {
      status.hidden = true;
      status.textContent = "";
    }

    var nameInput = $("#composer-name");
    if (nameInput && !nameInput.value) nameInput.value = readStoredName();

    document.body.classList.add("modal-open");

    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }

    window.setTimeout(function () {
      var textarea = $("#composer-text");
      if (textarea) textarea.focus();
    }, 60);
  }

  function closeComposer() {
    var dialog = $("#composer");
    document.body.classList.remove("modal-open");
    if (!dialog) return;

    if (dialog.open && typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
  }

  function setupComposer() {
    var dialog = $("#composer");
    var form = $("#composer-form");
    var textarea = $("#composer-text");
    var nameInput = $("#composer-name");
    var counter = $("#composer-count");
    var status = $("#composer-status");
    var closeButton = $("#composer-close");
    var cancelButton = $("#composer-cancel");
    if (!dialog || !form) return;

    var config = wallConfig();
    var maxLength = config.maxLength || 120;

    var updateCount = function () {
      if (counter && textarea) counter.textContent = String(textarea.value.length);
    };

    if (textarea) {
      textarea.addEventListener("input", updateCount);
      updateCount();
    }

    if (closeButton) closeButton.addEventListener("click", closeComposer);
    if (cancelButton) cancelButton.addEventListener("click", closeComposer);

    dialog.addEventListener("close", function () {
      document.body.classList.remove("modal-open");
    });

    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeComposer();
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!textarea) return;

      var text = textarea.value.trim();
      if (!text) {
        if (status) {
          status.textContent = "先写一句话，再把它贴上去吧。";
          status.hidden = false;
        }
        textarea.focus();
        return;
      }

      if (text.length > maxLength) text = text.slice(0, maxLength);

      var reader = (nameInput && nameInput.value.trim()) || config.anonymousName || "匿名的旅人";
      reader = reader.replace(/\s+/g, " ").slice(0, 20);

      var colorInput = form.querySelector('input[name="color"]:checked');
      var note = {
        id: "note-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
        reader: reader,
        text: text,
        color: normalizeColor(colorInput ? colorInput.value : "snow"),
        rotate: Math.round((Math.random() * 5.6 - 2.8) * 10) / 10,
        createdAt: Date.now()
      };

      wallState.userNotes.unshift(note);
      wallState.userNotes = wallState.userNotes.slice(0, config.maxNotes || 120);
      var saved = writeWallNotes(wallState.userNotes);

      if (nameInput && nameInput.value.trim()) {
        storeWallName(reader);
      }

      renderWall({ highlightId: note.id, animateCount: true });

      if (status) status.hidden = true;
      textarea.value = "";
      updateCount();
      closeComposer();

      if (saved) {
        showToast("留言已上墙", "谢谢你留下的话。");
      } else {
        showToast("留言已上墙", "1299", true);
      }

      sendWallNoteEmail(note).then(function (result) {
        if (result && result.skipped) {
          showToast("留言已上墙", saved ? "谢谢你留下的话。当前浏览器无法自动发送邮件。" : "1299", true);
          return;
        }
        if (saved) {
          showToast("留言已上墙", "谢谢你留下的话，已发送给作者。");
        }
      }).catch(function () {
        showToast("留言已上墙", saved ? "但邮件发送失败，请稍后重试。" : "1299", true);
      });
    });
  }

  function setupWall() {
    wallState.userNotes = readWallNotes();
    renderWall();

    var openButton = $("#wall-open");
    if (openButton) openButton.addEventListener("click", openComposer);

    setupComposer();

    window.addEventListener("storage", function (event) {
      if (event.key !== wallConfig().storageKey) return;
      wallState.userNotes = readWallNotes();
      renderWall();
    });
  }

  /* -------------------------------------------------------
     Reveal on scroll
     ------------------------------------------------------- */
  function setupReveal() {
    var items = $$("[data-reveal]");
    if (!items.length) return;

    if (!("IntersectionObserver" in window) || reduceMotion.matches) {
      items.forEach(function (item) {
        item.classList.add("is-visible");
      });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, {
      threshold: 0.12,
      rootMargin: "0px 0px -7% 0px"
    });

    items.forEach(function (item) {
      observer.observe(item);
    });
  }

  function setupToast() {
    var close = $("#toast-close");
    if (close) close.addEventListener("click", hideToast);
  }

  /* -------------------------------------------------------
     CSS snowfall: JS only scatters the flakes
     ------------------------------------------------------- */
  function setupSnowfall() {
    var container = $("#snowfall");
    if (!container) return;

    var render = function () {
      container.innerHTML = "";
      if (reduceMotion.matches) return;

      var count = window.innerWidth < 680 ? 44 : 96;
      var fragment = document.createDocumentFragment();

      for (var i = 0; i < count; i += 1) {
        var flake = document.createElement("span");
        flake.className = "snowflake";

        var size = 1.4 + Math.random() * 3.6;
        var soft = size > 3.4;
        if (Math.random() < 0.1) {
          size += 2.4;
          soft = true;
        }
        var duration = 8 + Math.random() * 10;
        var delay = -Math.random() * duration;
        var drift = (Math.random() * 2 - 1) * 90;
        var opacity = 0.3 + Math.random() * 0.55;

        if (Math.random() < 0.48) flake.classList.add("snowflake--blue");
        if (soft) flake.classList.add("snowflake--soft");

        flake.style.setProperty("--x", (Math.random() * 100).toFixed(2) + "vw");
        flake.style.setProperty("--size", size.toFixed(1) + "px");
        flake.style.setProperty("--duration", duration.toFixed(1) + "s");
        flake.style.setProperty("--delay", delay.toFixed(1) + "s");
        flake.style.setProperty("--drift", drift.toFixed(0) + "px");
        flake.style.setProperty("--opacity", opacity.toFixed(2));

        fragment.appendChild(flake);
      }

      container.appendChild(fragment);
    };

    render();

    if (typeof reduceMotion.addEventListener === "function") {
      reduceMotion.addEventListener("change", render);
    }
  }

  /* -------------------------------------------------------
     Boot
     ------------------------------------------------------- */
  function boot() {
    renderFreetalk();
    setupWall();
    setupReveal();
    setupToast();
    setupSnowfall();
    loadFreetalkFromTxt();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
