// Question engine: walks content/tree.json, renders questions and endings.
// URL hash holds the path, e.g. #/yes/who/myth/!science — so the phone's back
// button works and any step can be linked directly.
(async function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null) n.append(kid);
    return n;
  };

  const app = $("#app");
  const backBtn = $("#backBtn");
  const progress = $("#progress");
  const langSelect = $("#lang");
  const floaters = $("#floaters");

  let tree;
  try {
    [tree] = await Promise.all([
      fetch("content/tree.json").then((r) => r.json()),
      I18N.init(),
    ]);
  } catch (e) {
    app.innerHTML = "<p class='error'>Could not load. Please refresh the page.</p>";
    console.error(e);
    return;
  }
  const t = I18N.t;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- routing ----------
  function parsePath() {
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    const path = [tree.start];
    let ending = null;
    for (const part of parts) {
      const node = tree.nodes[path[path.length - 1]];
      if (part.startsWith("!")) {
        const id = part.slice(1);
        if (node.options.some((o) => o.end === id)) ending = id;
        break;
      }
      if (!node.options.some((o) => o.next === part)) break;
      path.push(part);
    }
    return { path, ending };
  }
  const hashFor = (path, ending) =>
    "#/" + [...path.slice(1), ...(ending ? ["!" + ending] : [])].join("/");

  function go(path, ending) {
    const h = hashFor(path, ending);
    if (location.hash === h || (h === "#/" && !location.hash)) render();
    else location.hash = h;
  }

  // Longest remaining chain of questions from a node (for the progress bar).
  const depthMemo = {};
  function depth(nodeId) {
    if (depthMemo[nodeId] != null) return depthMemo[nodeId];
    const node = tree.nodes[nodeId];
    return (depthMemo[nodeId] =
      1 + Math.max(0, ...node.options.map((o) => (o.next ? depth(o.next) : 0))));
  }

  // ---------- chrome ----------
  function buildLangSelect() {
    langSelect.innerHTML = "";
    for (const l of I18N.languages) {
      langSelect.append(el("option", { value: l.code, text: l.name, selected: l.code === I18N.current }));
    }
    langSelect.setAttribute("aria-label", t("ui.language"));
  }
  langSelect.addEventListener("change", async () => {
    await I18N.setLang(langSelect.value);
    applyStaticText();
    render(true);
  });

  function applyStaticText() {
    document.title = t("ui.appTitle");
    backBtn.setAttribute("aria-label", t("ui.back"));
    $("#backLabel").textContent = t("ui.back");
    buildLangSelect();
  }

  backBtn.addEventListener("click", () => {
    const { path, ending } = parsePath();
    if (ending) go(path, null);
    else go(path.slice(0, -1), null);
  });

  function setProgress(step, total) {
    progress.innerHTML = "";
    if (!total) { progress.hidden = true; return; }
    progress.hidden = false;
    progress.setAttribute("aria-label", t("ui.progress", { n: step, total }));
    for (let i = 1; i <= total; i++) {
      progress.append(el("span", { class: "dot" + (i < step ? " done" : i === step ? " now" : "") }));
    }
  }

  // ---------- floating "real questions" (landing only) ----------
  let floatTimer = null;
  function startFloaters() {
    stopFloaters();
    const list = t("ui.floaters");
    if (!Array.isArray(list) || reduceMotion) return;
    // Use only the empty band between the top bar and the badge.
    const badge = $(".landing .badge");
    const top = 56;
    const room = badge ? badge.getBoundingClientRect().top - top - 8 : 0;
    if (room < 40) return;
    floaters.style.top = top + "px";
    floaters.style.height = room + "px";
    floaters.style.setProperty("--h", room + "px");
    let i = Math.floor(Math.random() * list.length);
    let side = 0;
    const spawn = () => {
      const b = el("span", { class: "floater", text: list[i++ % list.length] });
      b.style.left = (side++ % 2 ? 28 + Math.random() * 10 : 3 + Math.random() * 15) + "%";
      b.style.animationDuration = "7s";
      floaters.append(b);
      setTimeout(() => b.remove(), 7500);
    };
    spawn();
    floatTimer = setInterval(spawn, 2300);
  }
  function stopFloaters() {
    clearInterval(floatTimer);
    floatTimer = null;
    setTimeout(() => { if (!floatTimer) floaters.replaceChildren(); }, 450);
  }

  // ---------- idle nudges ----------
  let idleTimers = [];
  function clearIdle() { idleTimers.forEach(clearTimeout); idleTimers.forEach(clearInterval); idleTimers = []; }
  function startIdle(screen, isLanding) {
    clearIdle();
    const hint = $(".hint", screen);
    const nudges = t("ui.idleNudges");
    const opts = $(".options", screen);
    idleTimers.push(setTimeout(() => opts && opts.classList.add("nudge"), isLanding ? 3500 : 7000));
    if (hint && Array.isArray(nudges)) {
      let k = 0;
      idleTimers.push(setInterval(() => {
        hint.classList.add("swap");
        setTimeout(() => { hint.textContent = nudges[k++ % nudges.length]; hint.classList.remove("swap"); }, 250);
      }, 4000));
    }
  }

  // ---------- question screen ----------
  function wordsOf(text) {
    return text.split(/(\s+)/).map((w, i) =>
      /\s+/.test(w) ? w : el("span", { class: "w", style: `--i:${i / 2}` }, w));
  }

  function renderQuestion(path) {
    const nodeId = path[path.length - 1];
    const node = tree.nodes[nodeId];
    const isLanding = path.length === 1;
    const qText = t(`nodes.${nodeId}.question`);
    const sub = t(`nodes.${nodeId}.sub`);

    const options = el("div", { class: "options" + (node.options.length > 3 ? " many" : ""), role: "list" });
    node.options.forEach((o, idx) => {
      const btn = el("button", {
        class: "opt", role: "listitem", style: `--d:${idx}`,
        onclick: (ev) => choose(ev, btn, path, o),
      },
        el("span", { class: "emoji", "aria-hidden": "true" }, o.emoji || ""),
        el("span", { class: "label" }, t(`nodes.${nodeId}.options.${o.id}`)),
        el("span", { class: "arrow", "aria-hidden": "true" }, "›"));
      options.append(btn);
    });

    const screen = el("section", { class: "screen question" + (isLanding ? " landing" : "") },
      isLanding ? el("div", { class: "badge" }, t("ui.tagline")) : null,
      el("h1", { class: "q" }, wordsOf(qText)),
      sub ? el("p", { class: "sub" }, sub) : null,
      options,
      el("p", { class: "hint", "aria-hidden": "true" }, t(isLanding ? "ui.hintFirst" : "ui.hint")),
      isLanding ? el("p", { class: "trust" }, t("ui.trust")) : null);

    swap(screen);
    startIdle(screen, isLanding);
    if (isLanding) setTimeout(() => document.body.classList.contains("at-landing") && startFloaters(), 900); else stopFloaters();

    setProgress(isLanding ? 0 : path.length, isLanding ? 0 : path.length - 1 + depth(nodeId));
    backBtn.hidden = isLanding;
  }

  function choose(ev, btn, path, option) {
    clearIdle();
    if (navigator.vibrate) navigator.vibrate(12);
    // ripple from tap point
    const r = btn.getBoundingClientRect();
    const ripple = el("span", { class: "ripple" });
    ripple.style.left = (ev.clientX || r.left + r.width / 2) - r.left + "px";
    ripple.style.top = (ev.clientY || r.top + r.height / 2) - r.top + "px";
    btn.append(ripple);
    const screen = btn.closest(".screen");
    screen.classList.add("chosen");
    btn.classList.add("picked");
    screen.querySelectorAll(".opt").forEach((b) => (b.disabled = true));
    setTimeout(() => {
      if (option.end) go(path, option.end);
      else go([...path, option.next], null);
    }, reduceMotion ? 0 : 420);
  }

  // ---------- ending screen ----------
  function renderEnding(path, endingId) {
    clearIdle();
    stopFloaters();
    const meta = tree.endings[endingId] || {};
    const data = t(`endings.${endingId}`) || {};
    const screen = el("section", { class: "screen ending type-" + meta.type });
    const body = Endings.render(meta, data, { el, t, config: window.APP_CONFIG, restart: () => go([tree.start], null) });
    screen.append(body);
    swap(screen);
    window.scrollTo({ top: 0 });
    const total = path.length;
    setProgress(total + 1, total + 1);
    backBtn.hidden = false;
  }

  // ---------- screen swap ----------
  function swap(next) {
    const old = app.firstElementChild;
    if (old && !reduceMotion) {
      old.classList.add("leave");
      setTimeout(() => old.remove(), 260);
      next.classList.add("enter");
      app.append(next);
    } else {
      app.replaceChildren(next);
    }
  }

  function render(instant) {
    const { path, ending } = parsePath();
    document.body.classList.toggle("at-landing", path.length === 1 && !ending);
    document.body.classList.toggle("at-ending", !!ending);
    if (instant) app.replaceChildren();
    if (ending) renderEnding(path, ending);
    else renderQuestion(path);
  }

  window.addEventListener("hashchange", () => render());
  applyStaticText();
  render();
  document.body.classList.add("ready");
})();
