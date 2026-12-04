/* ============================================================
   Santaleloganta – Core (i18n runtime, tokens, draw, effects)
   ============================================================ */
(function () {
  "use strict";

  const CFG = window.SANTA_CONFIG || {};
  const DICT = window.SANTA_I18N || {};
  const LANG_KEY = "santaleloganta.lang";

  /* ---------------- i18n ---------------- */
  let currentLang = localStorage.getItem(LANG_KEY) || CFG.defaultLanguage || "en";
  if (!DICT[currentLang]) currentLang = "en";

  function fmt(str, vars) {
    if (!vars) return str;
    return str.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  }

  function t(key, vars) {
    const d = DICT[currentLang] || {};
    const s = d[key] !== undefined ? d[key] : (DICT.en && DICT.en[key]) || key;
    return fmt(s, vars);
  }

  function applyTranslations(root) {
    root = root || document;
    root.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const vars = el.hasAttribute("data-i18n-vars")
        ? JSON.parse(el.getAttribute("data-i18n-vars"))
        : { min: CFG.minParticipants || 3 };
      el.textContent = t(key, vars);
    });
    root.querySelectorAll("[data-i18n-ph]").forEach((el) => {
      el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph")));
    });
    root.querySelectorAll("[data-i18n-title]").forEach((el) => {
      el.setAttribute("title", t(el.getAttribute("data-i18n-title")));
    });
    document.documentElement.lang = currentLang;
    document.documentElement.setAttribute("data-lang", currentLang);
    document.querySelectorAll("[data-lang-btn]").forEach((b) => {
      b.classList.toggle("is-active", b.getAttribute("data-lang-btn") === currentLang);
      b.setAttribute("aria-pressed", b.getAttribute("data-lang-btn") === currentLang);
    });
  }

  function setLang(lang) {
    if (!DICT[lang]) return;
    currentLang = lang;
    localStorage.setItem(LANG_KEY, lang);
    applyTranslations();
    document.dispatchEvent(new CustomEvent("santa:lang", { detail: { lang } }));
  }

  function initLangButtons() {
    document.querySelectorAll("[data-lang-btn]").forEach((b) => {
      b.addEventListener("click", () => setLang(b.getAttribute("data-lang-btn")));
    });
  }

  /* ---------------- Token encode / decode ---------------- */
  const KEY = "santaleloganta\u2744";

  const SALT_LEN = 4;

  // Per-link random salt so identical game data never produces look-alike links
  function scramble(bytes, salt) {
    const out = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      out[i] = bytes[i] ^ KEY.charCodeAt(i % KEY.length) ^ salt[i % SALT_LEN] ^ ((i * 31 + 7) & 0xff);
    }
    return out;
  }

  function b64urlEncode(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function b64urlDecode(str) {
    str = str.replace(/-/g, "+").replace(/_/g, "/");
    while (str.length % 4) str += "=";
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function checksum(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  function encodeToken(payload) {
    const body = Object.assign({}, payload);
    body.c = checksum(JSON.stringify([body.g, body.r, body.e]));
    const salt = crypto.getRandomValues(new Uint8Array(SALT_LEN));
    const bytes = new TextEncoder().encode(JSON.stringify(body));
    const scrambled = scramble(bytes, salt);
    const packed = new Uint8Array(SALT_LEN + scrambled.length);
    packed.set(salt, 0);
    packed.set(scrambled, SALT_LEN);
    return b64urlEncode(packed);
  }

  function decodeToken(token) {
    try {
      const packed = b64urlDecode(token);
      if (packed.length <= SALT_LEN) return null;
      const salt = packed.slice(0, SALT_LEN);
      const bytes = scramble(packed.slice(SALT_LEN), salt);
      const obj = JSON.parse(new TextDecoder().decode(bytes));
      if (!obj || typeof obj !== "object" || !obj.g || !obj.r) return null;
      if (obj.c !== checksum(JSON.stringify([obj.g, obj.r, obj.e]))) return null;
      return obj;
    } catch (e) {
      return null;
    }
  }

  /* ---------------- Secure draw ---------------- */
  function secureShuffle(arr) {
    const a = arr.slice();
    const rnd = new Uint32Array(1);
    for (let i = a.length - 1; i > 0; i--) {
      crypto.getRandomValues(rnd);
      const j = rnd[0] % (i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /**
   * Returns an array of { giver, receiver } index pairs forming a single
   * closed cycle (so nobody draws themselves and everyone gives/receives
   * exactly once) that respects all exclusions, or null if impossible.
   * exclusions: array of [i, j] pairs, treated symmetrically.
   */
  function drawNames(count, exclusions, maxTries) {
    maxTries = maxTries || 25000;
    const blocked = new Set();
    (exclusions || []).forEach(([a, b]) => {
      blocked.add(a + ":" + b);
      blocked.add(b + ":" + a);
    });
    const idx = Array.from({ length: count }, (_, i) => i);
    for (let tries = 0; tries < maxTries; tries++) {
      const order = secureShuffle(idx);
      let ok = true;
      for (let i = 0; i < count; i++) {
        const g = order[i], r = order[(i + 1) % count];
        if (blocked.has(g + ":" + r)) { ok = false; break; }
      }
      if (ok) {
        return order.map((g, i) => ({ giver: g, receiver: order[(i + 1) % count] }));
      }
    }
    return null;
  }

  /* ---------------- Snowfall ---------------- */
  function startSnow(canvas, level) {
    level = level === undefined ? (CFG.snowLevel ?? 2) : level;
    if (!canvas || level <= 0) return;
    const ctx = canvas.getContext("2d");
    let w, h, flakes = [];
    const density = [0, 40, 90, 180][Math.min(level, 3)];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      const n = Math.round((density * w) / 1400);
      flakes = Array.from({ length: n }, () => makeFlake(true));
    }
    function makeFlake(randomY) {
      const depth = Math.random();
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -10,
        r: 1 + depth * 3,
        vy: 0.4 + depth * 1.1,
        vx: (Math.random() - 0.5) * 0.4,
        o: 0.25 + depth * 0.6,
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.005 + Math.random() * 0.01
      };
    }
    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.sway += f.swaySpeed;
        f.x += f.vx + Math.sin(f.sway) * 0.3;
        f.y += f.vy;
        if (f.y > h + 10) Object.assign(f, makeFlake(false));
        if (f.x > w + 10) f.x = -10;
        if (f.x < -10) f.x = w + 10;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${f.o})`;
        ctx.fill();
      }
      if (!reduce) requestAnimationFrame(tick);
    }
    window.addEventListener("resize", resize);
    resize();
    tick();
  }

  /* ---------------- Confetti ---------------- */
  function confetti(canvas, opts) {
    if (!canvas) return;
    opts = opts || {};
    const ctx = canvas.getContext("2d");
    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);
    const colors = opts.colors || ["#f6c453", "#e63946", "#2a9d8f", "#ffffff", "#f4a261", "#8ecae6"];
    const count = opts.count || 220;
    const originX = opts.x !== undefined ? opts.x : w / 2;
    const originY = opts.y !== undefined ? opts.y : h * 0.45;
    const parts = Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 6 + Math.random() * 10;
      return {
        x: originX, y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 6,
        g: 0.28 + Math.random() * 0.15,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        color: colors[(Math.random() * colors.length) | 0],
        shape: Math.random() < 0.3 ? "circle" : "rect",
        life: 1
      };
    });
    let frame = 0;
    function tick() {
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of parts) {
        p.vy += p.g;
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        if (frame > 70) p.life -= 0.02;
        if (p.life <= 0 || p.y > h + 20) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = Math.max(p.life, 0);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === "circle") {
          ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        ctx.restore();
      }
      frame++;
      if (alive > 0) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    }
    tick();
  }

  /* ---------------- Small helpers ---------------- */
  function toast(msg, type) {
    let host = document.querySelector(".toast-host");
    if (!host) {
      host = document.createElement("div");
      host.className = "toast-host";
      document.body.appendChild(host);
    }
    const el = document.createElement("div");
    el.className = "toast" + (type ? " toast--" + type : "");
    el.textContent = msg;
    host.appendChild(el);
    requestAnimationFrame(() => el.classList.add("is-in"));
    setTimeout(() => {
      el.classList.remove("is-in");
      setTimeout(() => el.remove(), 350);
    }, 2400);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (_) {}
      ta.remove();
      return ok;
    }
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso + "T00:00:00");
    if (isNaN(d)) return iso;
    const locale = currentLang === "kn" ? "kn-IN" : "en-IN";
    try {
      return d.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "long", year: "numeric" });
    } catch (e) {
      return d.toDateString();
    }
  }

  function revealOnScroll() {
    const els = document.querySelectorAll("[data-reveal]");
    if (!("IntersectionObserver" in window)) {
      els.forEach((e) => e.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
      });
    }, { threshold: 0.15 });
    els.forEach((e) => io.observe(e));
  }

  function rippleButtons() {
    document.addEventListener("pointerdown", (e) => {
      const btn = e.target.closest(".btn");
      if (!btn) return;
      const r = document.createElement("span");
      r.className = "ripple";
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 1.2;
      r.style.width = r.style.height = size + "px";
      r.style.left = e.clientX - rect.left - size / 2 + "px";
      r.style.top = e.clientY - rect.top - size / 2 + "px";
      btn.appendChild(r);
      setTimeout(() => r.remove(), 650);
    });
  }

  function initCommon() {
    initLangButtons();
    applyTranslations();
    rippleButtons();
    revealOnScroll();
    const snow = document.getElementById("snow");
    if (snow) startSnow(snow);
    const brand = document.querySelectorAll("[data-site-name]");
    brand.forEach((b) => (b.textContent = CFG.siteName || "Santaleloganta"));
  }

  window.Santa = {
    cfg: CFG,
    t, setLang, getLang: () => currentLang, applyTranslations,
    encodeToken, decodeToken, drawNames, secureShuffle,
    startSnow, confetti, toast, copyText, escapeHtml, formatDate,
    initCommon
  };
})();
