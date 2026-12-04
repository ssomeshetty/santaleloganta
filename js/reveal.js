/* ============================================================
   Santaleloganta – Reveal page (participant view)
   ============================================================ */
(function () {
  "use strict";
  const S = window.Santa;
  const $ = (s) => document.querySelector(s);

  let data = null;
  let opened = false;

  function render() {
    if (!data) return;
    $("#rvEvent").textContent = data.e || S.t("rv_event_fallback");
    $("#rvHello").textContent = S.t("rv_hello", { name: data.g });
    $("#rvName").textContent = data.r;

    const wish = $("#rvWish");
    if (data.w) { wish.textContent = data.w; wish.classList.remove("muted"); }
    else { wish.textContent = S.t("rv_no_wish"); wish.classList.add("muted"); }

    $("#rvBudget").textContent = data.b ? `${data.cu || ""}${data.b}` : "—";
    $("#rvDate").textContent = data.d ? S.formatDate(data.d) : "—";

    const notesWrap = $("#rvNotesWrap");
    if (data.n) { $("#rvNotes").textContent = data.n; notesWrap.hidden = false; }
    else notesWrap.hidden = true;

    document.title = `${data.g} · ${data.e || S.t("rv_event_fallback")} · ${S.cfg.siteName || "Santaleloganta"}`;
  }

  function open() {
    if (opened) return;
    opened = true;
    const gift = $("#gift");
    gift.classList.add("is-open");
    const r = gift.getBoundingClientRect();
    setTimeout(() => {
      S.confetti($("#confetti"), { count: 280, x: r.left + r.width / 2, y: r.top + r.height / 3 });
    }, 350);
    setTimeout(() => {
      $("#revealCard").classList.add("is-opened");
      $("#rvSub").hidden = true;
      $("#matchReveal").classList.add("is-show");
      $("#matchReveal").scrollIntoView({ behavior: "smooth", block: "center" });
    }, 900);
  }

  function init() {
    S.initCommon();
    const token = new URLSearchParams(location.search).get("t");
    data = token ? S.decodeToken(token) : null;

    if (!data) {
      $("#invalidCard").hidden = false;
      return;
    }
    // Default to the language the organiser used, unless the friend already chose one
    if (data.l && !localStorage.getItem("santaleloganta.lang")) S.setLang(data.l);

    $("#revealCard").hidden = false;
    render();

    const gift = $("#gift");
    gift.addEventListener("click", open);
    gift.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });
    document.addEventListener("santa:lang", render);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
