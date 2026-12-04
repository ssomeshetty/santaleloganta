/* ============================================================
   Santaleloganta – Organizer app (setup wizard, draw, links)
   ============================================================ */
(function () {
  "use strict";
  const S = window.Santa;
  const CFG = S.cfg;
  const STATE_KEY = "santaleloganta.draft";
  const MIN = CFG.minParticipants || 3;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const AVATARS = [
    "linear-gradient(145deg,#ff6b7a,#b81e2e)",
    "linear-gradient(145deg,#ffe29a,#c9962b)",
    "linear-gradient(145deg,#6fe0c6,#167a66)",
    "linear-gradient(145deg,#8ecae6,#2b5fa0)",
    "linear-gradient(145deg,#d3a4ff,#6b2fa0)",
    "linear-gradient(145deg,#ffb36b,#c45e12)",
    "linear-gradient(145deg,#ff9ac4,#b4306f)",
    "linear-gradient(145deg,#a7f3a0,#2f8a3a)"
  ];

  /* ---------------- State ---------------- */
  let state = {
    step: 1,
    event: { name: "", budget: CFG.defaultBudget || 500, currency: CFG.defaultCurrency || "₹", date: "", notes: "" },
    people: [], // { id, name, wish }
    exclusions: [], // [idA, idB]
    result: null // [{ giverId, receiverId }]
  };
  let uid = 1;

  function load() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && saved.event) {
        state = Object.assign(state, saved);
        uid = Math.max(1, ...state.people.map((p) => p.id + 1));
      }
    } catch (e) { /* ignore */ }
  }
  let saveTimer;
  function save() {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
    const ind = $("#saveInd");
    if (ind) {
      ind.classList.add("is-show");
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => ind.classList.remove("is-show"), 1600);
    }
  }

  /* ---------------- Wizard navigation ---------------- */
  function goTo(step, back, noScroll) {
    state.step = step;
    $$(".step").forEach((el) => {
      const n = +el.dataset.step;
      el.classList.toggle("is-active", n === step);
      el.classList.toggle("is-done", n < step);
    });
    $$(".panel").forEach((el) => {
      const active = +el.dataset.panel === step;
      el.classList.toggle("is-active", active);
      el.classList.toggle("is-back", !!back);
    });
    $$(".error").forEach((e) => e.classList.remove("is-show"));
    if (step === 2) renderPeople();
    if (step === 3) renderExclusions();
    if (step === 4) renderDrawStage();
    save();
    const card = $("#create");
    if (!noScroll && card && window.scrollY > card.offsetTop + 40) card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showErr(n, msg) {
    const el = $("#err" + n);
    el.textContent = msg;
    el.classList.remove("is-show");
    void el.offsetWidth;
    el.classList.add("is-show");
  }

  function validate(step) {
    if (step === 1) {
      readEvent();
      if (!state.event.name.trim()) { showErr(1, S.t("err_event")); $("#evName").focus(); return false; }
    }
    if (step === 2) {
      readPeople();
      const names = state.people.map((p) => p.name.trim());
      if (names.some((n) => !n)) { showErr(2, S.t("err_empty")); return false; }
      if (names.length < MIN) { showErr(2, S.t("err_min", { min: MIN })); return false; }
      const lower = names.map((n) => n.toLowerCase());
      if (new Set(lower).size !== lower.length) { showErr(2, S.t("err_dup")); return false; }
    }
    return true;
  }

  /* ---------------- Step 1: Event ---------------- */
  function readEvent() {
    state.event = {
      name: $("#evName").value,
      budget: $("#evBudget").value,
      currency: $("#evCurrency").value,
      date: $("#evDate").value,
      notes: $("#evNotes").value
    };
  }
  function writeEvent() {
    $("#evName").value = state.event.name || "";
    $("#evBudget").value = state.event.budget ?? "";
    $("#evCurrency").value = state.event.currency || "₹";
    $("#evDate").value = state.event.date || "";
    $("#evNotes").value = state.event.notes || "";
  }

  /* ---------------- Step 2: People ---------------- */
  function avatarFor(id) { return AVATARS[id % AVATARS.length]; }
  function initial(name) {
    const n = (name || "").trim();
    return n ? Array.from(n)[0] : "?";
  }

  function personRow(p) {
    const row = document.createElement("div");
    row.className = "person";
    row.dataset.id = p.id;
    row.innerHTML = `
      <div class="avatar" style="--av:${avatarFor(p.id)}">${S.escapeHtml(initial(p.name))}</div>
      <input class="input input--name" type="text" maxlength="40" value="${S.escapeHtml(p.name)}" placeholder="${S.escapeHtml(S.t("pp_name_ph"))}" />
      <input class="input input--wish" type="text" maxlength="160" value="${S.escapeHtml(p.wish)}" placeholder="${S.escapeHtml(S.t("pp_wish_ph"))}" />
      <button class="btn-x" type="button" title="${S.escapeHtml(S.t("pp_remove"))}" aria-label="${S.escapeHtml(S.t("pp_remove"))}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>`;
    const nameIn = $(".input--name", row);
    nameIn.addEventListener("input", () => {
      p.name = nameIn.value;
      $(".avatar", row).textContent = initial(p.name);
      updateCount(); save();
    });
    nameIn.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); addPerson(true); }
    });
    $(".input--wish", row).addEventListener("input", (e) => { p.wish = e.target.value; save(); });
    $(".btn-x", row).addEventListener("click", () => removePerson(p.id, row));
    return row;
  }

  function renderPeople() {
    const host = $("#people");
    host.innerHTML = "";
    if (state.people.length === 0) {
      for (let i = 0; i < MIN; i++) state.people.push({ id: uid++, name: "", wish: "" });
    }
    state.people.forEach((p, i) => {
      const row = personRow(p);
      row.style.animationDelay = Math.min(i * 40, 400) + "ms";
      host.appendChild(row);
    });
    updateCount();
  }

  function addPerson(focus, name, wish) {
    const p = { id: uid++, name: name || "", wish: wish || "" };
    state.people.push(p);
    const row = personRow(p);
    $("#people").appendChild(row);
    if (focus) $(".input--name", row).focus();
    updateCount(); save();
  }

  function removePerson(id, row) {
    row.classList.add("is-leaving");
    setTimeout(() => {
      state.people = state.people.filter((p) => p.id !== id);
      state.exclusions = state.exclusions.filter(([a, b]) => a !== id && b !== id);
      row.remove();
      updateCount(); save();
    }, 280);
  }

  function readPeople() {
    $$(".person").forEach((row) => {
      const p = state.people.find((x) => x.id === +row.dataset.id);
      if (p) { p.name = $(".input--name", row).value; p.wish = $(".input--wish", row).value; }
    });
  }

  function updateCount() {
    const n = state.people.filter((p) => p.name.trim()).length;
    $("#countNum").textContent = n;
    $("#countLbl").textContent = S.t("pp_count", { n: "" }).replace(/^\s*/, "").trim();
  }

  /* ---------------- Step 3: Exclusions ---------------- */
  function namedPeople() { return state.people.filter((p) => p.name.trim()); }

  function renderExclusions() {
    const opts = `<option value="">${S.escapeHtml(S.t("ex_select"))}</option>` +
      namedPeople().map((p) => `<option value="${p.id}">${S.escapeHtml(p.name.trim())}</option>`).join("");
    $("#exA").innerHTML = opts;
    $("#exB").innerHTML = opts;
    renderChips();
  }

  function renderChips() {
    const host = $("#chips");
    host.innerHTML = "";
    const valid = state.exclusions.filter(([a, b]) => byId(a) && byId(b));
    state.exclusions = valid;
    if (!valid.length) {
      host.innerHTML = `<div class="empty">${S.escapeHtml(S.t("ex_none"))}</div>`;
      return;
    }
    valid.forEach(([a, b], i) => {
      const chip = document.createElement("div");
      chip.className = "chip";
      chip.style.animationDelay = i * 40 + "ms";
      chip.innerHTML = `<span>${S.escapeHtml(byId(a).name)}</span>
        <svg class="no" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/></svg>
        <span>${S.escapeHtml(byId(b).name)}</span>
        <button type="button" aria-label="remove"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`;
      $("button", chip).addEventListener("click", () => {
        state.exclusions.splice(i, 1);
        renderChips(); save();
      });
      host.appendChild(chip);
    });
  }

  function byId(id) { return state.people.find((p) => p.id === id); }

  function addExclusion() {
    const a = +$("#exA").value, b = +$("#exB").value;
    if (!a || !b) return;
    if (a === b) { showErr(3, S.t("ex_same")); return; }
    const exists = state.exclusions.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
    if (exists) { showErr(3, S.t("ex_exists")); return; }
    state.exclusions.push([a, b]);
    $("#err3").classList.remove("is-show");
    $("#exA").value = ""; $("#exB").value = "";
    renderChips(); save();
  }

  /* ---------------- Step 4: Draw ---------------- */
  function renderDrawStage() {
    const n = namedPeople().length;
    $("#summaryText").textContent = S.t("dr_summary", { n, c: state.event.currency, b: state.event.budget || "—" });
    if (state.result && state.result.every((m) => byId(m.giverId) && byId(m.receiverId))) {
      showResults();
    } else {
      state.result = null;
      $("#results").classList.remove("is-show");
      $("#drawStage").style.display = "";
    }
  }

  function revealLinkBase() {
    return new URL("reveal.html", location.href).href;
  }

  function linkFor(giver, receiver) {
    const payload = {
      v: 1,
      e: state.event.name.trim(),
      b: String(state.event.budget || ""),
      cu: state.event.currency,
      d: state.event.date,
      n: state.event.notes.trim(),
      g: giver.name.trim(),
      r: receiver.name.trim(),
      w: (receiver.wish || "").trim(),
      l: S.getLang()
    };
    return revealLinkBase() + "?t=" + S.encodeToken(payload);
  }

  async function runDraw() {
    const people = namedPeople();
    const ids = people.map((p) => p.id);
    const excl = state.exclusions
      .map(([a, b]) => [ids.indexOf(a), ids.indexOf(b)])
      .filter(([a, b]) => a >= 0 && b >= 0);

    const btn = $("#drawBtn");
    btn.disabled = true;
    $("span", btn).textContent = S.t("dr_drawing");
    const slot = $("#slot");
    slot.hidden = false;
    slot.classList.remove("is-still");
    const slotName = $("#slotName");

    // Slot-machine name animation while we "think"
    let i = 0;
    const spin = setInterval(() => {
      slotName.textContent = people[i++ % people.length].name;
    }, 90);
    await new Promise((r) => setTimeout(r, 1500));
    clearInterval(spin);

    const pairs = S.drawNames(people.length, excl);
    if (!pairs) {
      slot.hidden = true;
      btn.disabled = false;
      $("span", btn).textContent = S.t("dr_button");
      showErr(4, S.t("dr_fail"));
      return;
    }
    slotName.textContent = "🎁";
    slot.classList.add("is-still");
    await new Promise((r) => setTimeout(r, 600));

    state.result = pairs.map(({ giver, receiver }) => ({ giverId: ids[giver], receiverId: ids[receiver] }));
    save();
    btn.disabled = false;
    $("span", btn).textContent = S.t("dr_button");
    slot.hidden = true;
    showResults();
    S.confetti($("#confetti"), { count: 260 });
  }

  function showResults() {
    $("#drawStage").style.display = "none";
    const host = $("#matches");
    host.innerHTML = "";
    const order = namedPeople();
    order.forEach((giver, i) => {
      const m = state.result.find((x) => x.giverId === giver.id);
      if (!m) return;
      const receiver = byId(m.receiverId);
      const link = linkFor(giver, receiver);
      const row = document.createElement("div");
      row.className = "match";
      row.style.animationDelay = Math.min(i * 60, 600) + "ms";
      row.innerHTML = `
        <div class="avatar" style="--av:${avatarFor(giver.id)}">${S.escapeHtml(initial(giver.name))}</div>
        <div class="match__info">
          <div class="match__name">${S.escapeHtml(giver.name.trim())}</div>
          <div class="match__link" title="${S.escapeHtml(S.t("dr_link_hint", { name: giver.name.trim() }))}">${S.escapeHtml(link)}</div>
        </div>
        <div class="match__actions">
          <button class="btn btn--sm" data-copy>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            <span>${S.escapeHtml(S.t("dr_copy"))}</span>
          </button>
          <a class="btn btn--sm btn--wa" target="_blank" rel="noopener" data-wa>
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.87 9.87 0 0 0 4.79 1.22c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2m0 1.67c4.55 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24-1.5 0-2.97-.4-4.25-1.17l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.36c0-4.54 3.7-8.24 8.3-8.24M8.53 7.33c-.16 0-.43.06-.66.31-.22.25-.87.86-.87 2.07 0 1.22.89 2.39 1 2.56.14.17 1.76 2.67 4.25 3.73.59.27 1.05.42 1.41.53.59.19 1.13.16 1.56.1.48-.07 1.46-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.07-.1-.23-.16-.48-.27-.25-.14-1.47-.74-1.69-.82-.23-.08-.37-.12-.56.12-.16.25-.64.81-.78.97-.15.17-.29.19-.53.07-.26-.13-1.06-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.12-.24-.01-.39.11-.5.11-.11.27-.29.37-.44.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.11-.56-1.35-.77-1.84-.2-.48-.4-.42-.56-.43-.14 0-.3-.01-.47-.01"/></svg>
            <span>${S.escapeHtml(S.t("dr_wa"))}</span>
          </a>
        </div>`;
      $("[data-copy]", row).addEventListener("click", async (e) => {
        const ok = await S.copyText(link);
        if (ok) {
          const sp = $("span", e.currentTarget);
          const old = sp.textContent;
          sp.textContent = S.t("dr_copied");
          setTimeout(() => (sp.textContent = old), 1500);
          S.toast(S.t("dr_copied"), "ok");
        }
      });
      const waText = S.t("dr_wa_text", { event: state.event.name.trim(), name: giver.name.trim(), link });
      $("[data-wa]", row).href = "https://wa.me/?text=" + encodeURIComponent(waText);
      host.appendChild(row);
    });
    $("#results").classList.add("is-show");
  }

  function allLinksText() {
    return namedPeople().map((g) => {
      const m = state.result.find((x) => x.giverId === g.id);
      return `${g.name.trim()}: ${linkFor(g, byId(m.receiverId))}`;
    }).join("\n");
  }

  function downloadBackup() {
    const data = {
      site: CFG.siteName, createdAt: new Date().toISOString(),
      event: state.event,
      participants: namedPeople().map((p) => ({ name: p.name.trim(), wishlist: p.wish })),
      links: namedPeople().map((g) => {
        const m = state.result.find((x) => x.giverId === g.id);
        return { name: g.name.trim(), link: linkFor(g, byId(m.receiverId)) };
      })
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (state.event.name.trim() || "secret-santa").replace(/[^\w\-]+/g, "-").toLowerCase() + "-backup.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function restart() {
    localStorage.removeItem(STATE_KEY);
    state = {
      step: 1,
      event: { name: "", budget: CFG.defaultBudget || 500, currency: CFG.defaultCurrency || "₹", date: "", notes: "" },
      people: [], exclusions: [], result: null
    };
    writeEvent();
    $("#results").classList.remove("is-show");
    $("#drawStage").style.display = "";
    goTo(1, true);
  }

  /* ---------------- Wire up ---------------- */
  function init() {
    S.initCommon();
    load();
    writeEvent();

    ["#evName", "#evBudget", "#evCurrency", "#evDate", "#evNotes"].forEach((sel) => {
      $(sel).addEventListener("input", () => { readEvent(); save(); });
      $(sel).addEventListener("change", () => { readEvent(); save(); });
    });

    $$("[data-next]").forEach((b) => b.addEventListener("click", () => {
      const cur = state.step;
      if (validate(cur)) goTo(cur + 1);
    }));
    $$("[data-prev]").forEach((b) => b.addEventListener("click", () => goTo(state.step - 1, true)));
    $$(".step").forEach((s) => s.addEventListener("click", () => {
      const n = +s.dataset.step;
      if (n < state.step) goTo(n, true);
      else if (n > state.step) {
        for (let i = state.step; i < n; i++) if (!validate(i)) { goTo(i); return; }
        goTo(n);
      }
    }));

    $("#addPerson").addEventListener("click", () => addPerson(true));
    $("#toggleBulk").addEventListener("click", () => $("#bulk").classList.toggle("is-open"));
    $("#bulkAdd").addEventListener("click", () => {
      const names = $("#bulkText").value.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
      if (!names.length) return;
      // Fill empty rows first
      names.forEach((n) => {
        const empty = state.people.find((p) => !p.name.trim());
        if (empty) {
          empty.name = n;
          const row = $(`.person[data-id="${empty.id}"]`);
          if (row) { $(".input--name", row).value = n; $(".avatar", row).textContent = initial(n); }
        } else addPerson(false, n);
      });
      $("#bulkText").value = "";
      $("#bulk").classList.remove("is-open");
      updateCount(); save();
    });

    $("#addExcl").addEventListener("click", addExclusion);
    $("#drawBtn").addEventListener("click", runDraw);
    $("#copyAll").addEventListener("click", async () => {
      if (await S.copyText(allLinksText())) S.toast(S.t("dr_copied_all"), "ok");
    });
    $("#backup").addEventListener("click", downloadBackup);
    $("#redraw").addEventListener("click", () => {
      state.result = null; save();
      $("#results").classList.remove("is-show");
      $("#drawStage").style.display = "";
      runDraw();
    });
    $("#restart").addEventListener("click", restart);

    // Hero gift easter egg
    const heroGift = $("#heroGift");
    if (heroGift) {
      heroGift.addEventListener("click", () => {
        heroGift.classList.add("is-open");
        const r = heroGift.getBoundingClientRect();
        S.confetti($("#confetti"), { count: 160, x: r.left + r.width / 2, y: r.top + r.height / 2 });
        setTimeout(() => heroGift.classList.remove("is-open"), 2600);
      });
    }

    document.addEventListener("santa:lang", () => {
      if (state.step === 2) { readPeople(); renderPeople(); }
      if (state.step === 3) renderExclusions();
      if (state.step === 4) renderDrawStage();
      updateCount();
    });

    goTo(state.step || 1, false, true);
    updateCount();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
