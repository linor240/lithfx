/* LithFX — panneau HTML (CEP) pour After Effects */
"use strict";

const VERSION = "4.6";
const CEP = window.__adobe_cep__;

// ============================================================ helpers DOM
const $ = (s) => document.querySelector(s);
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(e.style, v);
    else if (k === "html") e.innerHTML = v;
    else if (k === "value") e.value = v;
    else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2).toLowerCase(), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    e.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return e;
}
const NS = "http://www.w3.org/2000/svg";
function s(tag, attrs) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }
const svg = (inner, size = 18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ICON = {
  move: svg('<rect x="6" y="6" width="12" height="12" rx="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
  curve: svg('<path d="M4 20C11 20 9 4 20 4"/><circle cx="4" cy="20" r="1.3"/><circle cx="20" cy="4" r="1.3"/>'),
  sparkle: svg('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  star: svg('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8-4.3-4.1 5.9-.9z"/>'),
  starFill: '<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8-4.3-4.1 5.9-.9z"/></svg>',
  starLine: svg('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8-4.3-4.1 5.9-.9z"/>', 16),
  theme: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>'),
  music: svg('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
  timeline: svg('<path d="M4 7h9M7 12h11M10 17h10"/><circle cx="16" cy="7" r="1.6"/>'),
  nul: svg('<rect x="5" y="5" width="14" height="14" rx="1.5"/><path d="M5 5l14 14M19 5L5 19" opacity=".5"/>'),
  adj: svg('<rect x="4" y="9" width="16" height="10" rx="2"/><path d="M7 5h10M12 12v4M10 14h4"/>'),
  seq: svg('<rect x="3" y="9" width="6" height="6" rx="1.5"/><rect x="10" y="9" width="5" height="6" rx="1.5"/><rect x="16" y="9" width="5" height="6" rx="1.5"/>'),
  reload: svg('<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>'),
  replay: svg('<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>', 14),
  play: svg('<path d="M8 5.5v13l10-6.5z"/>', 15),
};

// ============================================================ pont avec After Effects
function evalRaw(code) {
  return new Promise((res, rej) => {
    if (!CEP) { rej(new Error("Hors d'After Effects")); return; }
    CEP.evalScript(code, (r) => res(r));
  });
}
function call(name, args) {
  const code = `FK.run(${JSON.stringify(name)}, ${JSON.stringify(JSON.stringify(args || {}))})`;
  return evalRaw(code).then((r) => {
    if (!r || r === "EvalScript error.") throw new Error("After Effects n'a pas répondu (script non chargé ?)");
    let o;
    try { o = JSON.parse(r); } catch (e) { throw new Error(String(r)); }
    if (!o.ok) throw new Error(o.msg);
    return o.data;
  });
}
function extensionPath() {
  if (!CEP || !CEP.getSystemPath) return null;
  let p = decodeURI(CEP.getSystemPath("extension"));
  p = navigator.platform.indexOf("Win") === 0 ? p.replace("file:///", "") : p.replace("file://", "");
  return p;
}

// ============================================================ état
const S = {
  tab: "props",
  data: { presets: [], settings: {} },
  status: { comp: null, sel: 0, text: 0, keys: 0 },
  connected: null,
  effects: null,
  fonts: undefined,
  q: { props: "", text: "", graph: "", fx: "", presets: "", music: "", tools: "" },
  sel: { props: "transform", text: "style", graph: "b:easy", fx: "layer", presets: null, music: "analyze", tools: "adjust" },
  tf: { v: {}, dirty: {}, link: true },
  tx: { v: {}, dirty: {} },
  an: null,             // réglages de l'animation de texte affichée
  cv: { bez: [0.333, 0, 0.667, 1] },
};
const set = () => S.data.settings;
const toolDefaults = { introFxA: null, introFxB: null, introMatte: "alpha", introName: "Intro", fxReplace: false, fxTiming: "layer", musSens: 5, mus_DROP: true, mus_fort: true, mus_mesure: false, mus_temps: false, musPlaceTypes: "DROP", musEvery: 1, musTrim: true, musOrder: 0, musFromCTI: false, sndFolder: "", expCodec: "422", rampFw: 1.2, rampRwPct: 22, rampRw: 4, rampMin: 8, rampPreset: "sig", expSpan: "comp", expRender: true, expReveal: true, sndAtCTI: false, sndAnalyze: true, shakeFrames: 12, shakeAmp: 40, shakeRot: 2, shakeZoom: 10, shakeFreq: 14, shakeStart: "cti", shakeMB: true, adjKind: "adj", adjSingle: false, adjName: "Adjustment", nullName: "Null", nullParent: true, seqMode: 0, seqGapEnd: 0, seqGapCascade: 5, seqOrder: 0, seqRev: false, seqCTI: false, autoFill: false, autoApprox: false, autoAll: true, autoRamp: true, autoFromCTI: false, autoSrc: "dir", autoDir: "", autoCat: "", autoShuffle: false, autoFill2: true };
function tool(k) { const st = set(); return st[k] === undefined ? toolDefaults[k] : st[k]; }
const gapKey = () => (tool("seqMode") === 1 ? "seqGapCascade" : "seqGapEnd");

let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => call("saveData", { data: S.data }).catch((e) => toast(e.message, true)), 250);
}

// ============================================================ UI utilitaires
let toastTimer = null;
function toast(msg, err) {
  const t = $("#toast");
  t.className = "toast show" + (err ? " err" : "");
  t.innerHTML = "";
  t.append(h("span", { class: "ic" }), h("span", null, msg));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = "toast" + (err ? " err" : ""); }, err ? 4200 : 2200);
}
function run(promise, okMsg) {
  return promise.then((r) => { if (okMsg) { const m = typeof okMsg === "function" ? okMsg(r) : okMsg; if (m) toast(m); } pollNow(); return r; })
    .catch((e) => { toast(e.message, true); throw e; });
}
function modal({ title, text, input, okLabel = "OK", danger }) {
  return new Promise((res) => {
    const root = $("#modalRoot");
    const field = input !== undefined ? h("input", { class: "input", value: input, spellcheck: "false" }) : null;
    const close = (v) => { root.innerHTML = ""; res(v); };
    const ok = h("button", { class: "btn primary", style: danger ? { background: "var(--red)" } : null, onclick: () => close(field ? field.value : true) }, okLabel);
    const bg = h("div", { class: "modal-bg", onmousedown: (e) => { if (e.target === bg) close(null); } },
      h("div", { class: "modal" }, h("h2", null, title), text ? h("p", null, text) : null, field,
        h("div", { class: "btns" }, h("button", { class: "btn ghost", onclick: () => close(null) }, "Annuler"), ok)));
    root.append(bg);
    if (field) { field.focus(); field.select(); field.addEventListener("keydown", (e) => { if (e.key === "Enter") ok.click(); if (e.key === "Escape") close(null); }); }
  });
}
document.addEventListener("mouseover", (e) => {
  const el = e.target.closest("[data-tip]"), tip = $("#tip");
  if (!el) { tip.classList.remove("show"); return; }
  tip.textContent = el.getAttribute("data-tip");
  const r = el.getBoundingClientRect();
  tip.classList.add("show");
  const w = tip.offsetWidth;
  tip.style.left = Math.max(6, Math.min(window.innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + "px";
  tip.style.top = (r.bottom + 8) + "px";
});

const fmt = (n) => (n === undefined || n === null || n === "") ? "" : String(Math.round(Number(n) * 100) / 100);
function parseNum(v) { v = String(v).trim().replace(",", "."); if (v === "") return null; const n = parseFloat(v); return isNaN(n) ? null : n; }
const plural = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;

// ---------- composants
function slider({ label: text, min, max, step = 1, unit = "", get, set: setV, dirty, softMax = true, extra = null }) {
  const lab = h("span", { class: "label" + (dirty && dirty() ? " dirty" : "") }, h("span", { class: "mod" }), text);
  const range = h("input", { type: "range", min, max, step });
  const box = h("input", { type: "text", spellcheck: "false", placeholder: "—" });
  function paint() {
    const v = get();
    const has = v !== null && v !== undefined && v !== "";
    range.classList.toggle("unset", !has);
    const rv = has ? Math.max(min, Math.min(max, v)) : min;
    range.value = rv;
    range.style.setProperty("--p", ((rv - min) / (max - min)) * 100 + "%");
    if (document.activeElement !== box) box.value = has ? fmt(v) : "";
    lab.classList.toggle("dirty", !!(dirty && dirty()));
  }
  range.addEventListener("input", () => { setV(parseFloat(range.value)); paint(); });
  box.addEventListener("change", () => { const n = parseNum(box.value); if (n !== null) setV(softMax ? n : Math.max(min, Math.min(max, n))); paint(); });
  box.addEventListener("keydown", (e) => { if (e.key === "Enter") box.blur(); });
  paint();
  const el = h("div", { class: "slider" }, h("div", { class: "top" }, lab, h("span", { class: "valbox" }, box, unit ? h("span", { class: "unit" }, unit) : null, extra)), range);
  el.paint = paint;
  return el;
}

// ---------- glissement de la pastille de sélection (d'un élément à l'autre)
// réglage propre à LithFX (le réglage d'animations de Windows est ignoré)
const reduceMotion = () => !!(S.data && S.data.settings && S.data.settings.noAnim);
function slideHighlight(container, oldRect, newEl) {
  if (!oldRect || !newEl || !container || reduceMotion()) return;
  const cr = container.getBoundingClientRect(), nr = newEl.getBoundingClientRect();
  if (!nr.width || (Math.abs(oldRect.top - nr.top) < 1 && Math.abs(oldRect.left - nr.left) < 1)) return;
  const pos = (r) => ({ x: r.left - cr.left + container.scrollLeft, y: r.top - cr.top + container.scrollTop });
  const a = pos(oldRect), b = pos(nr);
  const g = document.createElement(newEl.tagName);
  g.tabIndex = -1;
  g.className = newEl.className.replace(/\bhl-hide\b/g, "") + " hl-ghost";
  g.setAttribute("aria-hidden", "true");
  Object.assign(g.style, { position: "absolute", left: b.x + "px", top: b.y + "px", width: nr.width + "px", height: nr.height + "px", margin: "0", pointerEvents: "none", zIndex: "0" });
  container.prepend(g);
  newEl.classList.add("hl-hide");
  const anim = g.animate([
    { transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)`, width: oldRect.width + "px", height: oldRect.height + "px" },
    { transform: "translate(0, 0)", width: nr.width + "px", height: nr.height + "px" },
  ], { duration: 280, easing: "cubic-bezier(.3,.75,.2,1)" });
  const done = () => { g.remove(); newEl.classList.remove("hl-hide"); };
  anim.onfinish = done; anim.oncancel = done;
}
function seg(options, value, onChange) {
  const wrap = h("div", { class: "seg" }), btns = [];
  options.forEach(([val, text], i) => {
    const b = h("button", { class: val === value ? "on" : "", onclick: () => {
      const old = btns.find((x) => x.classList.contains("on"));
      const oldRect = old && old !== b ? old.getBoundingClientRect() : null;
      btns.forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      slideHighlight(wrap, oldRect, b);
      onChange(val);
    } }, text);
    btns.push(b); wrap.append(b);
  });
  return wrap;
}
function sw(value, onChange) {
  const b = h("button", { class: "switch" + (value ? " on" : "") });
  b.addEventListener("click", () => { b.classList.toggle("on"); onChange(b.classList.contains("on")); });
  return b;
}
function label(text, isDirty) { return h("span", { class: "label" + (isDirty ? " dirty" : "") }, h("span", { class: "mod" }), text); }
// libellé long / court (le court s'affiche quand le panneau est étroit)
function lbl(long, short) { return [h("span", { class: "l-long" }, long), short ? h("span", { class: "l-short" }, short) : null]; }
function card(...kids) { return h("div", { class: "card" }, ...kids); }
function row(...kids) { return h("div", { class: "row" }, ...kids); }
function match(text, q) {
  q = (q || "").trim().toLowerCase(); if (!q) return true;
  const t = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  return q.normalize("NFD").replace(/[̀-ͯ]/g, "").split(/\s+/).every((w) => t.includes(w));
}
function item({ t, s: sub, on, action, compact, endIcon, endClass, endTip, keep, onEnd, onclick, ondblclick }) {
  const el = h("div", { class: "item" + (on ? " on" : "") + (action ? " action" : "") + (compact || !sub ? " compact" : "") },
    h("div", { class: "t" }, t), sub ? h("div", { class: "s" }, sub) : null);
  if (endIcon) {
    const end = h("span", { class: "end " + (endClass || "") + (keep ? " keep" : ""), html: endIcon, "data-tip": endTip || null });
    if (onEnd) end.addEventListener("click", (e) => { e.stopPropagation(); onEnd(); });
    el.append(end);
  }
  if (onclick) el.addEventListener("click", (e) => { onclick(e, el); if (!action) openDrawer(false); });
  if (ondblclick) el.addEventListener("dblclick", ondblclick);
  return el;
}
const group = (t) => h("div", { class: "group" }, t);


// ============================================================ mise en page adaptative
// compact : panneau étroit → la liste devient un menu déroulant (tiroir)
// short   : panneau bas    → sliders sur une ligne, aperçu réduit, barre d'état fondue
// tiny    : très bas       → aperçu et aides masqués
// two     : panneau large  → aperçu à gauche, réglages à droite
function applyLayout() {
  const w = window.innerWidth, hgt = window.innerHeight, root = document.documentElement;
  const compact = w < 640;
  const side = compact ? 0 : Math.min(340, Math.max(210, w * 0.34));
  const two = !compact && (w - side) >= 720 && (hgt < 760 || w >= 1150);
  root.classList.toggle("compact", compact);
  root.classList.toggle("medium", !compact && w < 960);
  root.classList.toggle("short", hgt < 640);
  root.classList.toggle("tiny", hgt < 430);
  root.classList.toggle("two", two);
  if (!compact) root.classList.remove("drawer");
}
function openDrawer(open) {
  const root = document.documentElement;
  if (!root.classList.contains("compact")) return;
  root.classList.toggle("drawer", open === undefined ? !root.classList.contains("drawer") : open);
  if (root.classList.contains("drawer")) { const sel = $("#sideList .item.on"); if (sel) sel.scrollIntoView({ block: "center" }); }
}
window.addEventListener("resize", () => { applyLayout(); fitPreview(); });

// échelle comp → aperçu (pour que la taille du texte soit proportionnelle)
let pvScale = 0.4;
function fitPreview() {
  const pv = current && current.previewEl;
  if (!pv) return;
  pvScale = pv.clientWidth / (S.status.w || 1920);
  pv.querySelectorAll("[data-fs]").forEach((el) => {
    el.style.fontSize = Math.max(1, parseFloat(el.dataset.fs) * pvScale) + "px";
    if (el.dataset.sw) el.style.webkitTextStroke = `${Math.max(0.5, parseFloat(el.dataset.sw) * pvScale)}px ${el.dataset.sc}`;
  });
}
window.addEventListener("resize", fitPreview);

// boucles d'animation des aperçus
let rafs = [];
function loop(fn) { let id; const tick = (now) => { if (fn(now) !== false) { id = requestAnimationFrame(tick); rafs.push(id); } }; id = requestAnimationFrame(tick); rafs.push(id); }
function stopLoops() { rafs.forEach(cancelAnimationFrame); rafs = []; }

// ============================================================ courbes (cubic-bezier)
function bezierFn(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t, dX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = X(t) - x, d = dX(t); if (Math.abs(e) < 1e-6) break; if (Math.abs(d) < 1e-6) break; t -= e / d; }
    if (t < 0 || t > 1 || Math.abs(X(t) - x) > 1e-4) { let lo = 0, hi = 1; t = x; for (let i = 0; i < 30; i++) { if (X(t) < x) lo = t; else hi = t; t = (lo + hi) / 2; } }
    return Y(t);
  };
}

// ---------- images clés : ‹ ◆ › (précédente, poser / supprimer, suivante)
const KF_VALS = { a: ["ax", "ay"], p: ["px", "py"], s: ["sx", "sy"], r: ["r"], o: ["o"] };
const DIAMOND = '<svg viewBox="0 0 12 12" width="11" height="11"><path d="M6 1l5 5-5 5-5-5z"/></svg>';
function keyCtl(k) {
  const nav = (dir) => h("button", { class: "kbtn nav", "data-tip": dir < 0 ? "Clé précédente" : "Clé suivante", onclick: () => keyNav(k, dir) }, dir < 0 ? "‹" : "›");
  const dia = h("button", { class: "kbtn dia", "data-k": k, "data-tip": "Poser / supprimer une clé ici", html: DIAMOND, onclick: () => keyToggle(k) });
  return h("span", { class: "keyctl" }, nav(-1), dia, nav(1));
}
function paintKeys() {
  const kf = S.status.kf || {};
  document.querySelectorAll(".kbtn.dia[data-k]").forEach((b) => {
    const k = b.getAttribute("data-k"), st = k === "all" ? null : kf[k];
    b.classList.toggle("on", !!(st && st[1]));
    b.classList.toggle("has", !!(st && st[0] && !st[1]));
  });
}
function keyPayload(k) {
  const v = S.tf.v, d = S.tf.dirty, out = {}, ks = k === "all" ? Object.keys(KF_VALS) : [k];
  ks.forEach((kk) => KF_VALS[kk].forEach((n) => { if (d[n] && v[n] !== undefined) out[n] = v[n]; }));
  return out;
}
function keyToggle(k) {
  const vals = keyPayload(k);
  run(call("keyframe", { prop: k, action: k === "all" ? "add" : "toggle", v: vals }), (r) => (r.mode === "add" ? `Clé posée` : `Clé supprimée`) + (r.count > 1 ? ` (${r.count})` : ""))
    .then(() => { Object.keys(vals).forEach((n) => delete S.tf.dirty[n]); if (Object.keys(vals).length) renderMain(); }).catch(() => {});
}
function keyNav(k, dir) {
  run(call("keyNav", { prop: k, dir })).then((t) => { S.status.time = t; followLayer(true); }).catch(() => {});
}
// les champs suivent le calque (temps courant / calque sélectionné) tant que rien n'est en cours de modification
let followKey = "";
let followLid = "";
function editingInPanel() {
  const ae = document.activeElement;
  return document.hasFocus() && ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.tagName === "SELECT") && $("#mainBody").contains(ae);
}
function followLayer(force) {
  if (S.tab !== "props" || S.sel.props !== "transform" || !S.status.sel) return;
  const lid = S.status.lid || S.status.ln || "";
  const newLayer = lid !== followLid;
  if (newLayer) { S.tf.dirty = {}; }            // autre calque : on repart de ses valeurs
  else if (Object.keys(S.tf.dirty).length || editingInPanel()) return;
  const key = `${lid}|${Math.round((S.status.time || 0) * 1000)}`;
  if (!force && !newLayer && key === followKey) return;
  followKey = key; followLid = lid;
  call("readTransform").then((r) => {
    if (Object.keys(S.tf.dirty).length) return;
    S.tf.v = r;
    if (S.tab === "props" && S.sel.props === "transform") renderMain();
  }).catch(() => {});
}
// Texte > Style : lit le calque texte sélectionné (seulement quand le panneau est utilisé, pour ne jamais gêner une saisie)
let followTextLid = "";
function followText() {
  if (S.tab !== "text" || S.sel.text !== "style" || !S.status.text || !panelActive()) return;
  const lid = S.status.lid || "";
  if (lid === followTextLid) return;
  if (Object.keys(S.tx.dirty).length && lid === followTextLid) return;
  followTextLid = lid;
  call("readText").then((st) => {
    const content = S.tx.v.content;
    S.tx.v = Object.assign(st, { content: S.tx.dirty.content ? content : undefined });
    S.tx.dirty = S.tx.dirty.content ? { content: true } : {};
    if (S.tab === "text" && S.sel.text === "style") renderMain();
  }).catch(() => {});
}
let panelHovered = false;
const panelActive = () => panelHovered || document.hasFocus();

// ============================================================ onglets
const TABS = [
  { id: "props", title: "Propriétés", icon: ICON.move },
  { id: "text", title: "Texte", iconHtml: '<span class="aa">Aa</span>' },
  { id: "graph", title: "Graphes", icon: ICON.curve },
  { id: "fx", title: "Effets", icon: ICON.sparkle },
  { id: "presets", title: "Presets", icon: ICON.star },
  { id: "music", title: "Musique", icon: ICON.music },
  { id: "tools", title: "Outils", icon: ICON.timeline },
];
const VIEWS = {};

// ---------------------------------------------------------------- PROPRIÉTÉS
const QUICK = [
  ["centerAnchor", "Centrer l'ancrage", "Au centre du contenu, sans bouger"],
  ["centerComp", "Centrer dans la comp", "Place le calque au milieu"],
  ["reset", "Réinitialiser", "Transformations par défaut"],
  ["threeD", "Calque 3D", "Activer / désactiver"],
  ["motionBlur", "Flou de mouvement", "Activer / désactiver"],
  ["adjustment", "Calque d'effets", "Activer / désactiver le mode"],
  ["shy", "Discret (shy)", "Activer / désactiver"],
];
VIEWS.props = {
  head: "Propriétés",
  count: () => 1 + QUICK.length,
  search: false,
  list() {
    const out = [group("Transformer"),
      item({ t: "Transformation", s: "Ancrage, position, échelle, rotation…", on: S.sel.props === "transform", onclick: () => { S.sel.props = "transform"; render(); } }),
      group("Actions rapides")];
    QUICK.forEach(([id, t, sub]) => out.push(item({ t, s: sub, action: true, endIcon: ICON.play, endTip: "Exécuter", keep: true,
      onclick: (e, el) => run(call("quick", { action: id }), (r) => {
        el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
        if (id === "centerAnchor" && r && r.moved === 0) return "L'ancrage est déjà au centre du contenu";
        if (r && r.state !== null && r.state !== undefined) return `${t} : ${r.state ? "activé" : "désactivé"}`;
        return `${t} ✓`;
      }).catch(() => {}) })));
    return out;
  },
  main() {
    const tf = S.tf, v = tf.v, d = tf.dirty;
    const setK = (k, val) => { v[k] = val; d[k] = true; live(); };
    const nDirty = Object.keys(d).length;
    const numField = (k) => {
      const inp = h("input", { class: "num" + (d[k] ? " dirty" : ""), value: fmt(v[k]), placeholder: "—", spellcheck: "false" });
      inp.addEventListener("change", () => { const n = parseNum(inp.value); if (n === null) { delete v[k]; delete d[k]; } else setK(k, n); inp.classList.toggle("dirty", !!d[k]); live(); });
      return inp;
    };
    return {
      title: "Transformation",
      head: [h("button", { class: "pill", onclick: readTransform, "data-tip": "Lire les valeurs du calque sélectionné" }, lbl("Lire le calque", "Lire")),
             h("button", { class: "pill", onclick: () => keyToggle("all"), "data-tip": "Poser une clé sur les 5 propriétés au temps courant" }, h("span", { class: "dia-ic", html: DIAMOND }), lbl("Clé partout", "")),
             h("button", { class: "pill", onclick: () => { S.tf.v = {}; S.tf.dirty = {}; followKey = ""; render(); } }, "Vider")],
      previewKey: JSON.stringify([v, S.status.w, S.status.h]),
      preview: transformPreview,
      body: [
        card(
          row(label("Ancrage", d.ax || d.ay), h("div", { class: "xy" }, h("span", { class: "axis" }, "X"), numField("ax"), h("span", { class: "axis" }, "Y"), numField("ay"), keyCtl("a"))),
          row(label("Position", d.px || d.py), h("div", { class: "xy" }, h("span", { class: "axis" }, "X"), numField("px"), h("span", { class: "axis" }, "Y"), numField("py"), keyCtl("p")))),
        card(
          row(h("span", { class: "label" }, "Lier X / Y"), sw(tf.link, (on) => { tf.link = on; render(); })),
          slider({ label: tf.link ? "Échelle" : "Échelle X", min: 0, max: 400, unit: "%", get: () => v.sx, set: (n) => { setK("sx", n); if (tf.link) setK("sy", n); }, dirty: () => d.sx, extra: keyCtl("s") }),
          tf.link ? null : slider({ label: "Échelle Y", min: 0, max: 400, unit: "%", get: () => v.sy, set: (n) => setK("sy", n), dirty: () => d.sy }),
          slider({ label: "Rotation", min: -180, max: 180, unit: "°", get: () => v.r, set: (n) => setK("r", n), dirty: () => d.r, extra: keyCtl("r") }),
          slider({ label: "Opacité", min: 0, max: 100, unit: "%", get: () => v.o, set: (n) => setK("o", n), dirty: () => d.o, softMax: false, extra: keyCtl("o") })),
        h("div", { class: "hint" }, "◆ pose une clé au temps courant (avec la valeur du panneau si tu l'as modifiée, sinon celle du calque) ; re-clic sur ◆ plein = supprimer. ‹ › vont à la clé précédente / suivante. Les champs suivent le calque et le temps tant que tu ne modifies rien. « Appliquer » n'applique que les valeurs modifiées (repère de couleur)."),
      ],
      primary: { label: nDirty ? `Appliquer · ${nDirty}` : "Appliquer", disabled: !nDirty || !S.status.sel,
        run: () => {
          const out = {}; Object.keys(d).forEach((k) => { out[k] = v[k]; });
          run(call("applyTransform", { v: out }), (n) => `Appliqué à ${plural(n, "calque")}`).then(() => { S.tf.dirty = {}; render(); }).catch(() => {});
        } },
    };
  },
};
function readTransform() {
  run(call("readTransform")).then((r) => { S.tf.v = r; S.tf.dirty = {}; render(); toast(`Valeurs lues sur « ${r.name} »`); }).catch(() => {});
}
function transformPreview() {
  const v = S.tf.v, st = S.status, w = st.w || 1920, hh = st.h || 1080;
  const px = v.px !== undefined ? v.px : w / 2, py = v.py !== undefined ? v.py : hh / 2;
  const sx = v.sx !== undefined ? v.sx : 100, sy = v.sy !== undefined ? v.sy : 100;
  const frame = h("div", { class: "frame", style: { aspectRatio: `${w} / ${hh}` } }, h("div", { class: "cross" }));
  frame.append(h("div", { class: "layer", style: {
    left: (px / w * 100) + "%", top: (py / hh * 100) + "%",
    transform: `translate(-50%,-50%) rotate(${v.r || 0}deg) scale(${sx / 100}, ${sy / 100})`,
    opacity: v.o !== undefined ? v.o / 100 : 1 } }, "Calque"));
  return [h("span", { class: "chip" }, `${w} × ${hh}`), frame];
}

// ---------------------------------------------------------------- TEXTE
const JUST = [["LEFT_JUSTIFY", "Gauche"], ["CENTER_JUSTIFY", "Centre"], ["RIGHT_JUSTIFY", "Droite"], ["FULL_JUSTIFY_LASTLINE_LEFT", "Justifié"]];
const EASES = {
  linear: { label: "Linéaire", js: (x) => x, src: "function ease(x){return x;}" },
  cubicOut: { label: "Douce", js: (x) => 1 - Math.pow(1 - x, 3), src: "function ease(x){return 1-Math.pow(1-x,3);}" },
  expoOut: { label: "Expo", js: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)), src: "function ease(x){return x>=1?1:1-Math.pow(2,-10*x);}" },
  backOut: { label: "Rebond", js: (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
    src: "function ease(x){var c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2);}" },
  elastic: { label: "Élastique", js: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI / 3)) + 1),
    src: "function ease(x){if(x<=0)return 0;if(x>=1)return 1;return Math.pow(2,-10*x)*Math.sin((x*10-0.75)*(2*Math.PI/3))+1;}" },
  step: { label: "Instantané", js: (x) => (x > 0 ? 1 : 0), src: "function ease(x){return x>0?1:0;}" },
};
// props : o = opacité, sc = échelle %, bl = flou, px/py = décalage, rot = rotation (valeurs de l'état « caché »)
const ANIMS = [
  { id: "randomFade", t: "Fondu aléatoire", s: "Lettres au hasard + fondu", based: 2, order: 2, ease: "cubicOut", total: 1.4, each: 0.45, props: { o: 0 } },
  { id: "pop", t: "Pop", s: "Les lettres surgissent avec rebond", based: 2, order: 0, ease: "backOut", total: 0.8, each: 0.45, props: { o: 0, sc: 0 } },
  { id: "zoom", t: "Zoom", s: "Arrive de loin, avec flou", based: 2, order: 0, ease: "expoOut", total: 1, each: 0.7, props: { o: 0, sc: 320, bl: 18 } },
  { id: "reveal", t: "Révélation", s: "Échelle + flou + fondu", based: 3, order: 0, ease: "expoOut", total: 0.9, each: 0.7, props: { o: 0, sc: 60, bl: 12 } },
  { id: "slideUp", t: "Montée", s: "Monte + fondu, mot par mot", based: 3, order: 0, ease: "expoOut", total: 0.8, each: 0.55, props: { o: 0, py: 60 } },
  { id: "bounceUp", t: "Rebond", s: "Lettres qui sautent en place", based: 2, order: 0, ease: "backOut", total: 0.9, each: 0.5, props: { o: 0, py: 80 } },
  { id: "elastic", t: "Élastique", s: "Échelle qui oscille", based: 2, order: 0, ease: "elastic", total: 1.2, each: 0.9, props: { sc: 0 } },
  { id: "slide", t: "Glissement", s: "Glisse depuis la gauche", based: 2, order: 0, ease: "cubicOut", total: 0.8, each: 0.45, props: { o: 0, px: -70 } },
  { id: "spin", t: "Rotation", s: "Les lettres pivotent", based: 2, order: 0, ease: "backOut", total: 0.9, each: 0.55, props: { o: 0, rot: -90, sc: 40 } },
  { id: "blur", t: "Flou", s: "Apparition floue, mot par mot", based: 3, order: 0, ease: "cubicOut", total: 1, each: 0.75, props: { o: 0, bl: 30 } },
  { id: "center", t: "Depuis le centre", s: "S'ouvre depuis le milieu", based: 2, order: 3, ease: "expoOut", total: 0.9, each: 0.55, props: { o: 0, sc: 0, bl: 8 } },
  { id: "typewriter", t: "Machine à écrire", s: "Lettre par lettre, sec", based: 1, order: 0, ease: "step", total: 1.2, each: 0.05, props: { o: 0 } },
];
const animDef = (id) => ANIMS.find((a) => a.id === id) || ANIMS[0];
function animDefaults(id) { const d = animDef(id); return { id: d.id, dir: 1, total: d.total, each: d.each, intensity: 100, order: d.order, based: d.based, ease: d.ease }; }
function buildSpec(an, name) {
  const d = animDef(an.id), I = (an.intensity === undefined ? 100 : an.intensity) / 100, P = {};
  const p = d.props;
  if (p.o !== undefined) P.o = p.o;
  if (p.sc !== undefined) P.sc = Math.round((100 + (p.sc - 100) * I) * 100) / 100;
  if (p.bl !== undefined) P.bl = Math.round(p.bl * I * 100) / 100;
  if (p.px !== undefined) P.px = Math.round(p.px * I * 100) / 100;
  if (p.py !== undefined) P.py = Math.round(p.py * I * 100) / 100;
  if (p.rot !== undefined) P.rot = Math.round(p.rot * I * 100) / 100;
  const ease = an.ease || d.ease, total = Math.max(0.05, an.total), each = Math.max(0.01, Math.min(an.each, total));
  const spec = { name: name || d.t, based: an.based, order: an.order, ease, dir: an.dir, total, each, seed: 7, props: P };
  spec.expr = [
    `// LithFX — ${spec.name} (${an.dir === 1 ? "entrée" : "sortie"})`,
    `var D=${total}, d=${each}, dir=${an.dir}, order=${an.order}, seed=${spec.seed};`,
    EASES[ease].src,
    "var n=textTotal, i=textIndex-1, k=i;",
    "if(order==1){k=n-1-i;}else if(order==2){seedRandom(seed+i,true);k=random()*(n-1);}else if(order==3){k=Math.abs(i-(n-1)/2)*2;}",
    "var delay=n>1?(D-d)/(n-1):0;",
    "var t0=(dir==1)?inPoint:outPoint-D;",
    "var p=clamp((time-t0-k*delay)/d,0,1);",
    "var a=(dir==1)?(1-ease(p))*100:(1-ease(1-p))*100;",
    "[a,a,a]",
  ].join("\n");
  return spec;
}
function pseudo(x) { const v = Math.sin(x * 12.9898) * 43758.5453; return v - Math.floor(v); }
function animAmount(spec, i, n, t) {
  let k = i;
  if (spec.order === 1) k = n - 1 - i;
  else if (spec.order === 2) k = pseudo(spec.seed + i) * (n - 1);
  else if (spec.order === 3) k = Math.abs(i - (n - 1) / 2) * 2;
  const delay = n > 1 ? (spec.total - spec.each) / (n - 1) : 0;
  const p = Math.max(0, Math.min(1, (t - k * delay) / spec.each));
  const e = EASES[spec.ease].js;
  return spec.dir === 1 ? (1 - e(p)) * 100 : (1 - e(1 - p)) * 100;
}
function styleUnit(el, P, a) {
  const f = a / 100, k = pvScale;
  const op = P.o !== undefined ? Math.max(0, Math.min(1, (100 + (P.o - 100) * f) / 100)) : 1;
  const sc = P.sc !== undefined ? 1 + ((P.sc - 100) / 100) * f : 1;
  el.style.opacity = op;
  el.style.transform = `translate(${(P.px || 0) * f * k}px, ${(P.py || 0) * f * k}px) rotate(${(P.rot || 0) * f}deg) scale(${Math.max(0, sc)})`;
  el.style.filter = P.bl ? `blur(${Math.max(0, P.bl * f * k)}px)` : "";
}
function splitUnits(text, based) {
  if (based === 3) return text.split(/(\s+)/).filter((x) => x !== "").map((x) => ({ txt: x, unit: !/^\s+$/.test(x) }));
  if (based === 4) return text.split(/(\n)/).map((x) => ({ txt: x, unit: x !== "\n" }));
  return [...text].map((ch) => ({ txt: ch, unit: based === 1 || !/\s/.test(ch) }));
}
let replayToken = 0;
function animPreview(spec, text) {
  const v = S.tx.v;
  const wrap = h("div", { class: "big anim", "data-fs": v.size || 110, style: textCss(v) });
  const units = splitUnits(text, spec.based);
  const els = [];
  units.forEach((u) => {
    if (u.txt === "\n") { wrap.append(h("br")); return; }
    const sp = h("span", { class: "u" }, u.txt);
    wrap.append(sp);
    if (u.unit) els.push(sp);
  });
  const n = els.length, start = performance.now(), token = ++replayToken;
  const lead = 0.35, tail = 0.9;
  loop((now) => {
    if (token !== replayToken) return false;
    const t = (now - start) / 1000 - lead;
    els.forEach((el, i) => styleUnit(el, spec.props, animAmount(spec, i, n, t)));
    return t <= spec.total + tail;
  });
  return wrap;
}
function textCss(v) {
  const sty = (v.fstyle || "").toLowerCase();
  const weight = /thin|hairline/.test(sty) ? 100 : /extra ?light|ultra ?light/.test(sty) ? 200 : /light/.test(sty) ? 300
    : /semi ?bold|demi/.test(sty) ? 600 : /extra ?bold|ultra ?bold|heavy/.test(sty) ? 800 : /black/.test(sty) ? 900
    : /bold/.test(sty) ? 700 : /medium/.test(sty) ? 500 : (v.family ? 400 : 700);
  const align = { LEFT_JUSTIFY: "left", RIGHT_JUSTIFY: "right", CENTER_JUSTIFY: "center", FULL_JUSTIFY_LASTLINE_LEFT: "justify" }[v.just] || "center";
  const lead = v.leading && v.leading !== "auto" && v.size ? (v.leading / v.size) : 1.15;
  return { fontFamily: v.family ? `"${v.family}", sans-serif` : "inherit", fontWeight: weight,
    fontStyle: /italic|oblique/i.test(v.fstyle || "") ? "italic" : "normal",
    color: v.fillOn === false ? "transparent" : (v.fill || "#FFFFFF"),
    letterSpacing: ((v.tracking || 0) / 1000) + "em", textAlign: align, lineHeight: lead, whiteSpace: "pre-wrap", width: "100%" };
}
function styleSummary(st) {
  const p = [];
  if (st.family || st.font) p.push(st.family ? st.family + (st.fstyle ? " " + st.fstyle : "") : st.font);
  if (st.size) p.push(fmt(st.size) + " px");
  if (st.fill) p.push(st.fill);
  return p.join(" · ") || "Style de texte";
}
function animSummary(a) {
  const d = animDef(a.id);
  return `${d.t} · ${a.dir === 1 ? "entrée" : "sortie"} · ${fmt(a.total)} s`;
}
const presetsOf = (type) => S.data.presets.map((p, i) => [p, i]).filter(([p]) => p.type === type);
const previewText = () => S.tx.v.content || S.status.txt || "LithFX";

VIEWS.text = {
  head: "Texte",
  count: () => ANIMS.length + presetsOf("text").length + presetsOf("textanim").length,
  search: true,
  list() {
    const q = S.q.text, sel = S.sel.text, out = [];
    if (match("style de texte police taille couleur", q)) {
      out.push(group("Éditeur"));
      out.push(item({ t: "Style de texte", s: "Police, taille, couleurs, contour", on: sel === "style", onclick: () => { S.sel.text = "style"; render(); } }));
    }
    const anims = ANIMS.filter((a) => match(a.t + " " + a.s, q));
    if (anims.length) {
      out.push(group("Animer : entrée / sortie"));
      anims.forEach((a) => out.push(item({ t: a.t, s: a.s, on: sel === "a:" + a.id,
        onclick: () => { S.sel.text = "a:" + a.id; S.an = animDefaults(a.id); render(); },
        ondblclick: () => { S.sel.text = "a:" + a.id; S.an = animDefaults(a.id); render(); applyAnim(); } })));
    }
    const myAnims = presetsOf("textanim").filter(([p]) => match(p.name + " " + animSummary(p.anim || {}), q));
    if (myAnims.length) {
      out.push(group("Mes animations"));
      myAnims.forEach(([p, i]) => out.push(item({ t: p.name, s: animSummary(p.anim), on: sel === "ma:" + i,
        endIcon: ICON.starFill, endClass: "star fav keep", endTip: "Retirer", onEnd: () => removePreset(i),
        onclick: () => { S.sel.text = "ma:" + i; S.an = Object.assign(animDefaults(p.anim.id), p.anim); render(); },
        ondblclick: () => { S.sel.text = "ma:" + i; S.an = Object.assign(animDefaults(p.anim.id), p.anim); render(); applyAnim(); } })));
    }
    const myStyles = presetsOf("text").filter(([p]) => match(p.name + " " + styleSummary(p.style || {}), q));
    out.push(group("Mes styles"));
    if (!myStyles.length) out.push(h("div", { class: "empty" }, q ? "Aucun style trouvé." : "Règle un style puis « ★ Enregistrer » pour le retrouver ici."));
    myStyles.forEach(([p, i]) => out.push(item({ t: p.name, s: styleSummary(p.style || {}), on: sel === "ms:" + i,
      endIcon: ICON.starFill, endClass: "star fav keep", endTip: "Retirer", onEnd: () => removePreset(i),
      onclick: () => loadTextPreset(i), ondblclick: () => { loadTextPreset(i); applyText(); } })));
    return out;
  },
  main() {
    const sel = S.sel.text;
    if (sel.startsWith("a:") || sel.startsWith("ma:")) return animView();
    return styleView();
  },
};
function contentCard() {
  const v = S.tx.v, d = S.tx.dirty;
  const ta = h("textarea", { placeholder: "Remplacer le texte des calques… (vide = inchangé)", spellcheck: "false", rows: 2 });
  ta.value = v.content || "";
  ta.addEventListener("input", () => { v.content = ta.value; if (ta.value) d.content = true; else delete d.content; live(); });
  return card(row(label("Contenu", d.content), h("span", { class: "hint" }, "vide = texte inchangé")), ta);
}
function styleView() {
  const tx = S.tx, v = tx.v, d = tx.dirty;
  const setK = (k, val) => { v[k] = val; d[k] = true; live(); };
  const nDirty = Object.keys(d).length;
  const preset = S.sel.text.startsWith("ms:") ? S.data.presets[+S.sel.text.slice(3)] : null;

  // police
  const fontInput = h("input", { class: "input", value: v.family ? `${v.family}${v.fstyle ? " — " + v.fstyle : ""}` : (v.font || ""), placeholder: "Choisir une police…", spellcheck: "false" });
  const pop = h("div", { class: "pop", style: { display: "none" } });
  const fontLab = label("Police", d.font);
  const pickFont = (f) => { v.font = f.ps; v.family = f.f; v.fstyle = f.s; d.font = true; fontInput.value = `${f.f} — ${f.s}`; pop.style.display = "none"; fontInput.blur(); fontLab.classList.add("dirty"); live(); };
  const fillPop = () => {
    pop.innerHTML = "";
    if (S.fonts === null) { pop.append(h("div", { class: "empty" }, "Liste indisponible (AE 2024+). Tape le nom PostScript puis Entrée.")); return; }
    if (!S.fonts) { pop.append(h("div", { class: "empty" }, "Chargement des polices…")); return; }
    let n = 0;
    for (const f of S.fonts) {
      if (!match(`${f.f} ${f.s} ${f.ps}`, fontInput.value)) continue;
      pop.append(h("div", { class: "opt", onmousedown: (e) => { e.preventDefault(); pickFont(f); } }, h("span", { style: { fontFamily: `"${f.f}"` } }, f.f), h("small", null, f.s)));
      if (++n >= 150) break;
    }
    if (!n) pop.append(h("div", { class: "empty" }, "Aucune police trouvée."));
  };
  fontInput.addEventListener("focus", () => {
    fontInput.select(); pop.style.display = "block";
    if (S.fonts === undefined) { S.fonts = false; call("fonts").then((f) => { S.fonts = f; fillPop(); }).catch(() => { S.fonts = null; fillPop(); }); }
    fillPop();
  });
  fontInput.addEventListener("input", fillPop);
  fontInput.addEventListener("blur", () => setTimeout(() => { pop.style.display = "none"; }, 120));
  fontInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && fontInput.value.trim()) {
      const first = S.fonts && S.fonts.find((f) => match(`${f.f} ${f.s} ${f.ps}`, fontInput.value));
      if (first) { pickFont(first); return; }
      v.font = fontInput.value.trim(); v.family = undefined; v.fstyle = undefined; d.font = true; pop.style.display = "none"; fontInput.blur(); fontLab.classList.add("dirty"); live();
    }
    if (e.key === "Escape") fontInput.blur();
  });

  const colorRow = (name, onKey, colKey, def) => {
    const lab = label(name, d[onKey] || d[colKey]);
    const hex = h("input", { class: "num hex", value: v[colKey] || def, spellcheck: "false" });
    const sw2 = h("span", { class: "swatch", style: { background: v[colKey] || def } });
    const picker = h("input", { type: "color", value: (v[colKey] || def).toLowerCase() });
    sw2.append(picker);
    const tog = sw(v[onKey] === true, (on) => { v[onKey] = on; d[onKey] = true; if (on) { v[colKey] = v[colKey] || def; d[colKey] = true; } lab.classList.add("dirty"); live(); });
    const setColor = (c) => {
      if (!/^#?[0-9a-f]{6}$/i.test(c)) return;
      c = ("#" + c.replace("#", "")).toUpperCase();
      v[colKey] = c; d[colKey] = true; v[onKey] = true; d[onKey] = true;
      hex.value = c; sw2.style.background = c; tog.classList.add("on"); lab.classList.add("dirty"); live();
    };
    picker.addEventListener("input", () => setColor(picker.value));
    hex.addEventListener("change", () => setColor(hex.value.trim()));
    return row(lab, h("div", { class: "xy" }, hex, sw2, tog));
  };
  const leadAuto = v.leading === "auto";
  return {
    title: preset ? preset.name : "Style de texte",
    head: [h("button", { class: "pill", onclick: readText, "data-tip": "Lire le style du calque sélectionné" }, lbl("Lire le calque", "Lire")),
           h("button", { class: "pill", onclick: () => { S.tx.v = {}; S.tx.dirty = {}; S.sel.text = "style"; render(); } }, "Vider")],
    top: contentCard(),
    previewKey: JSON.stringify([v, S.status.w, S.status.txt]),
    preview: () => {
      const el = h("div", { class: "big", "data-fs": v.size || 110, style: textCss(v) }, previewText());
      if (v.strokeOn && v.strokeWidth > 0) { el.dataset.sw = v.strokeWidth / 2; el.dataset.sc = v.stroke || "#000"; }
      return [h("span", { class: "chip" }, "Aperçu · à l'échelle de la comp"), el];
    },
    body: [
      card(row(fontLab, h("div", { class: "fontpick" }, fontInput, pop)),
        slider({ label: "Taille", min: 1, max: 500, unit: "px", get: () => v.size, set: (n) => setK("size", n), dirty: () => d.size }),
        row(label("Interligne auto", d.leading), sw(leadAuto, (on) => { if (on) setK("leading", "auto"); else setK("leading", v.size ? Math.round(v.size * 1.2) : 72); render(); })),
        leadAuto ? null : slider({ label: "Interligne", min: 0, max: 600, unit: "px", get: () => (v.leading === "auto" ? null : v.leading), set: (n) => setK("leading", n), dirty: () => d.leading }),
        slider({ label: "Approche", min: -200, max: 1000, step: 5, get: () => v.tracking, set: (n) => setK("tracking", n), dirty: () => d.tracking })),
      card(row(label("Alignement", d.just), seg(JUST, v.just, (j) => { setK("just", j); render(); }))),
      card(colorRow("Remplissage", "fillOn", "fill", "#FFFFFF"),
        colorRow("Contour", "strokeOn", "stroke", "#000000"),
        slider({ label: "Épaisseur du contour", min: 0, max: 40, step: 0.5, unit: "px", get: () => v.strokeWidth, set: (n) => setK("strokeWidth", n), dirty: () => d.strokeWidth })),
    ],
    secondary: [
      h("button", { class: "btn ghost", onclick: newTextLayer, "data-tip": "Crée un calque texte avec ce style" }, lbl("Nouveau", "+")),
      h("button", { class: "btn ghost", onclick: saveTextPreset, "data-tip": "Enregistrer dans « Mes styles »" }, lbl("★ Enregistrer", "★")),
    ],
    primary: { label: nDirty ? `Appliquer · ${nDirty}` : "Appliquer", disabled: !nDirty || !S.status.text, run: applyText },
  };
}
function animView() {
  if (!S.an) S.an = animDefaults(S.sel.text.startsWith("a:") ? S.sel.text.slice(2) : "pop");
  const an = S.an, d = animDef(an.id);
  const mine = S.sel.text.startsWith("ma:") ? S.data.presets[+S.sel.text.slice(3)] : null;
  const setA = (k, val) => { an[k] = val; live(); };
  const spec = buildSpec(an, mine ? mine.name : d.t);
  return {
    title: mine ? mine.name : d.t,
    head: [h("button", { class: "pill", onclick: () => { replayToken++; current.previewKey = null; live(); }, "data-tip": "Rejouer l'aperçu" }, lbl("Rejouer", ""), h("span", { html: ICON.replay })),
           h("button", { class: "pill", onclick: removeAnims, "data-tip": "Supprime les animateurs LithFX des calques sélectionnés" }, "Retirer")],
    previewKey: JSON.stringify([an, S.tx.v, S.status.w, S.status.txt]),
    preview: () => [h("span", { class: "chip" }, d.s), animPreview(spec, previewText())],
    body: [
      card(
        row(h("span", { class: "label" }, "Direction"), seg([[1, "Entrée"], [-1, "Sortie"]], an.dir, (v) => setA("dir", v))),
        slider({ label: "Durée totale", min: 0.1, max: 5, step: 0.05, unit: "s", get: () => an.total, set: (n) => setA("total", n) }),
        slider({ label: an.based === 3 ? "Durée par mot" : an.based === 4 ? "Durée par ligne" : "Durée par lettre", min: 0.02, max: 3, step: 0.01, unit: "s", get: () => an.each, set: (n) => setA("each", n) }),
        slider({ label: "Intensité", min: 0, max: 200, unit: "%", get: () => an.intensity, set: (n) => setA("intensity", n) })),
      card(
        row(h("span", { class: "label" }, "Ordre"), seg([[0, "→"], [1, "←"], [2, "Aléatoire"], [3, "Centre"]], an.order, (v) => setA("order", v))),
        row(h("span", { class: "label" }, "Par"), seg([[1, "Lettre"], [2, "Lettre (sans espaces)"], [3, "Mot"], [4, "Ligne"]], an.based, (v) => { an.based = v; render(); })),
        row(h("span", { class: "label" }, "Courbe"), seg(Object.keys(EASES).map((k) => [k, EASES[k].label]), an.ease || d.ease, (v) => setA("ease", v)))),
      h("div", { class: "hint" }, an.dir === 1
        ? "L'animation démarre au point d'entrée du calque. Elle s'ajoute comme un animateur de texte « LithFX » : tu peux la modifier ensuite dans la timeline."
        : "L'animation se termine au point de sortie du calque. Elle s'ajoute comme un animateur de texte « LithFX » : tu peux la modifier ensuite dans la timeline."),
    ],
    secondary: [h("button", { class: "btn ghost", onclick: saveAnimPreset, "data-tip": "Enregistrer dans « Mes animations »" }, lbl("★ Enregistrer", "★"))],
    primary: { label: "Appliquer", disabled: !S.status.text, run: applyAnim },
  };
}
function textPayload(onlyDirty) {
  const v = S.tx.v, d = S.tx.dirty, st = {};
  ["font", "size", "leading", "tracking", "just", "fillOn", "fill", "strokeOn", "stroke", "strokeWidth"].forEach((k) => {
    if ((!onlyDirty || d[k]) && v[k] !== undefined && v[k] !== null) st[k] = v[k];
  });
  if (st.font && v.family) { st.family = v.family; st.fstyle = v.fstyle; }
  if (onlyDirty) { if (d.fill && v.fillOn !== false) st.fillOn = true; if (d.stroke && v.strokeOn !== false) st.strokeOn = true; }
  return st;
}
function applyText() {
  const args = { style: textPayload(true) };
  if (S.tx.dirty.content && S.tx.v.content) args.content = S.tx.v.content;
  run(call("applyText", args), (n) => `Style appliqué à ${plural(n, "calque")} texte`).then(() => { S.tx.dirty = {}; render(); }).catch(() => {});
}
function newTextLayer() { run(call("newText", { style: textPayload(false), content: S.tx.v.content || "" }), "Calque texte créé").catch(() => {}); }
function readText() {
  run(call("readText")).then((st) => { S.tx.v = st; S.tx.dirty = {}; if (!S.sel.text.startsWith("a")) S.sel.text = "style"; render(); toast("Style lu sur le calque"); }).catch(() => {});
}
function loadTextPreset(i) {
  const p = S.data.presets[i], st = Object.assign({}, p.style || {});
  S.tx.v = Object.assign(st, { content: S.tx.v.content }); S.tx.dirty = {};
  Object.keys(p.style || {}).forEach((k) => { if (k !== "family" && k !== "fstyle") S.tx.dirty[k] = true; });
  S.sel.text = "ms:" + i; render();
}
async function saveTextPreset() {
  const st = textPayload(false);
  if (!Object.keys(st).length) { toast("Règle au moins un paramètre (ou « Lire le calque »)", true); return; }
  const name = await modal({ title: "Enregistrer le style", text: "Il apparaîtra dans « Mes styles » et dans Presets.", input: styleSummary(st).split(" · ").slice(0, 2).join(" "), okLabel: "Enregistrer" });
  if (!name || !name.trim()) return;
  S.data.presets.push({ type: "text", name: name.trim(), style: st });
  S.sel.text = "ms:" + (S.data.presets.length - 1);
  persist(); render(); toast("Style enregistré");
}
function applyAnim(an, name) {
  an = an || S.an;
  const mine = S.sel.text.startsWith("ma:") ? S.data.presets[+S.sel.text.slice(3)] : null;
  const spec = buildSpec(an, name || (mine ? mine.name : animDef(an.id).t));
  return run(call("applyTextAnim", { spec }), (r) => `${spec.name} → ${plural(r.count, "calque")} texte` + (r.warn && r.warn.length ? " (certaines propriétés ignorées)" : "")).catch(() => {});
}
function removeAnims() { run(call("removeTextAnims"), (n) => n ? `${plural(n, "animation")} retirée${n > 1 ? "s" : ""}` : "Aucune animation LithFX sur la sélection").catch(() => {}); }
async function saveAnimPreset() {
  const d = animDef(S.an.id);
  const name = await modal({ title: "Enregistrer l'animation", text: "Elle apparaîtra dans « Mes animations » et dans Presets.", input: `${d.t} ${S.an.dir === 1 ? "in" : "out"} ${fmt(S.an.total)}s`, okLabel: "Enregistrer" });
  if (!name || !name.trim()) return;
  S.data.presets.push({ type: "textanim", name: name.trim(), anim: Object.assign({}, S.an) });
  S.sel.text = "ma:" + (S.data.presets.length - 1);
  persist(); render(); toast("Animation enregistrée");
}
async function removePreset(i) {
  const p = S.data.presets[i];
  if (!(await modal({ title: "Retirer ce preset ?", text: `« ${p.name} » sera supprimé de tes presets.`, okLabel: "Retirer", danger: true }))) return;
  S.data.presets.splice(i, 1);
  ["text"].forEach((t) => { if (/^m[as]:/.test(S.sel[t])) S.sel[t] = "style"; });
  if (S.sel.graph.startsWith("m:")) S.sel.graph = "b:easy";
  S.sel.presets = null;
  persist(); render();
}

// ---------------------------------------------------------------- GRAPHES
const CURVES = [
  ["linear", "Linéaire", "Vitesse constante", [0, 0, 1, 1]],
  ["easy", "Easy Ease", "Comme F9 dans After Effects", [0.333, 0, 0.667, 1]],
  ["easeOut", "Ease Out", "Démarre vite, arrive en douceur", [0.215, 0.61, 0.355, 1]],
  ["easeIn", "Ease In", "Démarre doucement, accélère", [0.55, 0.055, 0.675, 0.19]],
  ["easeInOut", "Ease In-Out", "Doux aux deux extrémités", [0.645, 0.045, 0.355, 1]],
  ["expoOut", "Expo Out", "Très rapide puis très doux", [0.16, 1, 0.3, 1]],
  ["expoInOut", "Expo In-Out", "Accélération franche", [0.87, 0, 0.13, 1]],
  ["quintOut", "Quint Out", "Arrivée toute en douceur", [0.22, 1, 0.36, 1]],
  ["backOut", "Back Out", "Dépasse puis revient", [0.34, 1.56, 0.64, 1]],
  ["backIn", "Back In", "Recule avant de partir", [0.36, 0, 0.66, -0.56]],
  ["backInOut", "Back In-Out", "Recule et dépasse", [0.68, -0.6, 0.32, 1.6]],
  ["snap", "Snap", "Coupure nette au milieu", [0.9, 0, 0.1, 1]],
];
const bezStr = (b) => b.map((x) => fmt(x)).join(", ");
const sameBez = (a, b) => a && b && a.every((x, i) => Math.abs(x - b[i]) < 0.0005);
function curveSelected() {
  const sl = S.sel.graph;
  if (sl.startsWith("b:")) { const c = CURVES.find((x) => x[0] === sl.slice(2)); return c ? { name: c[1], bez: c[3] } : null; }
  if (sl.startsWith("m:")) { const p = S.data.presets[+sl.slice(2)]; return p ? { name: p.name, bez: p.bez, mine: true } : null; }
  return null;
}
function miniCurve(b) {
  const el = s("svg", { viewBox: "-2 -6 28 32", width: "26", height: "26" });
  el.append(s("path", { d: `M0 24 C${b[0] * 24} ${24 - b[1] * 24} ${b[2] * 24} ${24 - b[3] * 24} 24 0`, fill: "none", stroke: "currentColor", "stroke-width": "2.2", "stroke-linecap": "round" }));
  return el.outerHTML;
}
VIEWS.graph = {
  head: "Graphes",
  count: () => CURVES.length + presetsOf("curve").length,
  search: true,
  list() {
    const q = S.q.graph, out = [];
    const mine = presetsOf("curve").filter(([p]) => match(p.name, q));
    if (mine.length) {
      out.push(group("Mes courbes"));
      mine.forEach(([p, i]) => out.push(item({ t: p.name, s: bezStr(p.bez), on: S.sel.graph === "m:" + i,
        endIcon: ICON.starFill, endClass: "star fav keep", endTip: "Retirer", onEnd: () => removePreset(i),
        onclick: () => { S.sel.graph = "m:" + i; S.cv.bez = p.bez.slice(); render(); }, ondblclick: () => applyCurve(p.bez) })));
    }
    const built = CURVES.filter((c) => match(c[1] + " " + c[2], q));
    if (built.length) {
      out.push(group("Courbes"));
      built.forEach(([id, t, sub, b]) => out.push(item({ t, s: sub, on: S.sel.graph === "b:" + id, endIcon: miniCurve(b), endClass: "curveicon keep",
        onclick: () => { S.sel.graph = "b:" + id; S.cv.bez = b.slice(); render(); }, ondblclick: () => applyCurve(b) })));
    }
    if (!out.length) out.push(h("div", { class: "empty" }, "Aucune courbe trouvée."));
    return out;
  },
  main() {
    const cur = curveSelected(), b = S.cv.bez, edited = !cur || !sameBez(cur.bez, b);
    const fields = ["X1", "Y1", "X2", "Y2"].map((lab, i) => {
      const inp = h("input", { class: "num", value: fmt(b[i]), spellcheck: "false", style: { width: "70px" } });
      inp.addEventListener("change", () => { let n = parseNum(inp.value); if (n === null) n = b[i]; if (i % 2 === 0) n = Math.max(0, Math.min(1, n)); b[i] = n; inp.value = fmt(n); curveEditorUpdate && curveEditorUpdate(); syncCurveText(); });
      return [h("span", { class: "axis" }, lab), inp];
    });
    curveFields = fields.map((f) => f[1]);
    const cssLine = h("code", { class: "bez" }, `cubic-bezier(${bezStr(b)})`);
    curveCss = cssLine;
    return {
      title: cur ? cur.name + (edited ? " (modifiée)" : "") : "Courbe",
      head: [h("button", { class: "pill", onclick: readCurve, "data-tip": "Récupère la courbe entre 2 clés sélectionnées" }, lbl("Lire les clés", "Lire")),
             h("button", { class: "pill", onclick: () => { curveT0 = performance.now(); }, "data-tip": "Rejouer l'aperçu" }, lbl("Rejouer", ""), h("span", { html: ICON.replay }))],
      previewKey: "curve",
      keepPreview: true,
      preview: curvePreview,
      body: [card(row(label("Valeurs"), h("div", { class: "xy wrap" }, fields)), row(h("span", { class: "label" }, "CSS"), cssLine)),
        h("div", { class: "hint" }, "Fais glisser les deux poignées. Sélectionne au moins 2 images clés dans la timeline, puis « Appliquer » : la courbe s'applique entre chaque paire de clés sélectionnées (comme la vitesse dans l'éditeur de graphes).")],
      secondary: [h("button", { class: "btn ghost", onclick: saveCurve, "data-tip": "Enregistrer dans « Mes courbes »" }, lbl("★ Enregistrer", "★"))],
      primary: { label: S.status.keys ? `Appliquer · ${plural(S.status.keys, "clé")}` : "Appliquer aux clés", disabled: S.status.keys < 1, run: () => applyCurve(S.cv.bez) },
    };
  },
};
let curveEditorUpdate = null, curveFields = [], curveCss = null, curveT0 = 0;
function syncCurveText() {
  const b = S.cv.bez;
  curveFields.forEach((inp, i) => { if (document.activeElement !== inp) inp.value = fmt(b[i]); });
  if (curveCss) curveCss.textContent = `cubic-bezier(${bezStr(b)})`;
  const cur = curveSelected();
  $("#mainTitle").textContent = cur ? cur.name + (!sameBez(cur.bez, b) ? " (modifiée)" : "") : "Courbe";
}
function curvePreview() {
  const W = 300, H = 300, P = 28, YMIN = -0.45, YMAX = 1.45;
  const X = (x) => P + x * (W - 2 * P), Y = (y) => P + ((YMAX - y) / (YMAX - YMIN)) * (H - 2 * P);
  const ed = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "curve" });
  ed.append(s("rect", { x: X(0), y: Y(1), width: X(1) - X(0), height: Y(0) - Y(1), class: "box", rx: 6 }));
  for (let i = 1; i < 4; i++) {
    ed.append(s("line", { x1: X(i / 4), x2: X(i / 4), y1: Y(1), y2: Y(0), class: "grid" }));
    ed.append(s("line", { x1: X(0), x2: X(1), y1: Y(i / 4), y2: Y(i / 4), class: "grid" }));
  }
  ed.append(s("line", { x1: X(0), y1: Y(0), x2: X(1), y2: Y(1), class: "lin" }));
  const l1 = s("line", { class: "hl" }), l2 = s("line", { class: "hl" }), path = s("path", { class: "c" });
  const dot = s("circle", { r: 5, class: "dot" });
  const h1 = s("circle", { r: 9, class: "hd" }), h2 = s("circle", { r: 9, class: "hd" });
  ed.append(l1, l2, path, dot, s("circle", { cx: X(0), cy: Y(0), r: 4, class: "end" }), s("circle", { cx: X(1), cy: Y(1), r: 4, class: "end" }), h1, h2);
  const draw = () => {
    const b = S.cv.bez;
    path.setAttribute("d", `M${X(0)} ${Y(0)} C${X(b[0])} ${Y(b[1])} ${X(b[2])} ${Y(b[3])} ${X(1)} ${Y(1)}`);
    l1.setAttribute("x1", X(0)); l1.setAttribute("y1", Y(0)); l1.setAttribute("x2", X(b[0])); l1.setAttribute("y2", Y(b[1]));
    l2.setAttribute("x1", X(1)); l2.setAttribute("y1", Y(1)); l2.setAttribute("x2", X(b[2])); l2.setAttribute("y2", Y(b[3]));
    h1.setAttribute("cx", X(b[0])); h1.setAttribute("cy", Y(b[1]));
    h2.setAttribute("cx", X(b[2])); h2.setAttribute("cy", Y(b[3]));
    easeF = bezierFn(...b);
  };
  let easeF = bezierFn(...S.cv.bez);
  curveEditorUpdate = draw;
  [[h1, 0], [h2, 2]].forEach(([el, i]) => {
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add("drag");
      const move = (ev) => {
        const r = ed.getBoundingClientRect();
        const sx = ((ev.clientX - r.left) / r.width) * W, sy = ((ev.clientY - r.top) / r.height) * H;
        const x = Math.max(0, Math.min(1, (sx - P) / (W - 2 * P)));
        const y = Math.max(-1, Math.min(2, YMAX - ((sy - P) / (H - 2 * P)) * (YMAX - YMIN)));
        S.cv.bez[i] = Math.round(x * 1000) / 1000; S.cv.bez[i + 1] = Math.round(y * 1000) / 1000;
        draw(); syncCurveText();
      };
      const up = () => { el.classList.remove("drag"); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); };
      el.addEventListener("pointermove", move); el.addEventListener("pointerup", up);
    });
  });
  draw();

  // démonstration : une bille animée avec la courbe, une autre en linéaire
  const ball = h("div", { class: "ball" }), ghost = h("div", { class: "ball ghost" });
  const sq = h("div", { class: "sq" });
  const demo = h("div", { class: "ballbox" },
    h("div", { class: "demo-l" }, "Avec la courbe"), h("div", { class: "track" }, ball),
    h("div", { class: "demo-l" }, "Linéaire"), h("div", { class: "track" }, ghost),
    h("div", { class: "demo-l" }, "Échelle"), h("div", { class: "sqbox" }, sq));
  curveT0 = performance.now();
  const DUR = 1.1, HOLD = 0.6;
  loop((now) => {
    const t = ((now - curveT0) / 1000) % (DUR + HOLD), x = Math.min(1, t / DUR), y = easeF(x);
    const tw = ball.parentNode ? ball.parentNode.clientWidth - 30 : 200;
    ball.style.transform = `translateX(${y * tw}px)`;
    ghost.style.transform = `translateX(${x * tw}px)`;
    sq.style.transform = `scale(${0.25 + 0.75 * y})`;
    dot.setAttribute("cx", X(x)); dot.setAttribute("cy", Y(y));
  });
  return [h("div", { class: "curve-wrap" }, ed, demo)];
}
function applyCurve(b) { run(call("applyCurve", { bez: b }), (n) => `Courbe appliquée à ${plural(n, "segment")}`).catch(() => {}); }
function readCurve() {
  run(call("readCurve")).then((r) => {
    S.cv.bez = r.bez.slice();
    const found = CURVES.find((c) => sameBez(c[3], r.bez));
    S.sel.graph = found ? "b:" + found[0] : "custom";
    render(); toast(`Courbe lue sur « ${r.prop} »`);
  }).catch(() => {});
}
async function saveCurve() {
  const name = await modal({ title: "Enregistrer la courbe", text: "Elle apparaîtra dans « Mes courbes » et dans Presets.", input: "Ma courbe", okLabel: "Enregistrer" });
  if (!name || !name.trim()) return;
  S.data.presets.push({ type: "curve", name: name.trim(), bez: S.cv.bez.slice() });
  S.sel.graph = "m:" + (S.data.presets.length - 1);
  persist(); render(); toast("Courbe enregistrée");
}

// ---------------------------------------------------------------- EFFETS
function isFavEffect(m) { return S.data.presets.findIndex((p) => p.type === "effect" && p.match === m); }
function toggleFavEffect(e) {
  const i = isFavEffect(e.m);
  if (i >= 0) { S.data.presets.splice(i, 1); toast(`« ${e.n} » retiré des favoris`); }
  else { S.data.presets.push({ type: "effect", name: e.n, match: e.m }); toast(`« ${e.n} » ajouté aux favoris`); }
  persist(); render();
}
const filteredEffects = () => (S.effects ? S.effects.filter((e) => match(`${e.n} ${e.c}`, S.q.fx)) : []);
VIEWS.fx = {
  head: "Effets",
  count: () => (S.effects ? S.effects.length : "…"),
  search: true,
  onEnter() { const f = filteredEffects()[0]; if (f) { S.sel.fx = f.m; render(); applyEffect(f); } },
  list() {
    const top = S.q.fx ? [] : [group("Calque"),
      item({ t: "Effets du calque", s: S.lfx.data ? `${plural(S.lfx.data.effects.length, "effet")} · ${S.lfx.data.layer.name}` : "Réglages des effets du calque sélectionné", on: S.sel.fx === "layer", onclick: () => { S.sel.fx = "layer"; render(); } }),
      item({ t: S._loadingFx ? "Actualisation…" : "Actualiser la liste", s: S.effects ? `${S.effects.length} effets mémorisés` : "Liste des effets installés", action: true, endIcon: ICON.reload, keep: true, onclick: () => loadEffects(true) }),
      group("Copier / coller"),
      item({ t: "Copier les effets", s: S.fxSrc ? `${plural(S.fxSrc.effects.length, "effet")} de « ${S.fxSrc.name} »` : "Du calque sélectionné", action: true, endIcon: ICON.play, keep: true, onclick: copyEffects }),
      item({ t: "Coller les effets", s: S.fxSrc ? "Sur les calques sélectionnés" : "Copie d'abord des effets", on: S.sel.fx === "paste", onclick: () => { S.sel.fx = "paste"; render(); } })];
    if (!S.effects) { loadEffects(); return top.concat([h("div", { class: "empty" }, "Chargement de la liste des effets…\nAfter Effects peut se figer quelques secondes, une seule fois : la liste est ensuite mémorisée.")]); }
    const list = filteredEffects();
    if (!list.length) return top.concat([h("div", { class: "empty" }, "Aucun effet trouvé.")]);
    const out = top;
    const mk = (e) => { const fav = isFavEffect(e.m) >= 0; return item({ t: e.n, compact: true, on: S.sel.fx === e.m, endIcon: fav ? ICON.starFill : ICON.starLine,
      endClass: "star" + (fav ? " fav keep" : ""), endTip: "Favori", onEnd: () => toggleFavEffect(e),
      onclick: () => { S.sel.fx = e.m; render(); }, ondblclick: () => applyEffect(e) }); };
    const favs = list.filter((e) => isFavEffect(e.m) >= 0);
    if (favs.length) { out.push(group("Favoris")); favs.forEach((e) => out.push(mk(e))); }
    let cat = null;
    list.slice().sort((a, b) => a.c.localeCompare(b.c) || a.n.localeCompare(b.n)).forEach((e) => { if (e.c !== cat) { cat = e.c; out.push(group(cat)); } out.push(mk(e)); });
    return out;
  },
  main() {
    if (S.sel.fx === "paste") return pasteFxView();
    if (S.sel.fx === "layer") return layerFxView();
    const e = S.effects && S.effects.find((x) => x.m === S.sel.fx);
    if (!e) return { title: "Effets", body: [h("div", { class: "empty" }, "Cherche un effet à gauche (ex : « gau blur »).\nEntrée applique le premier résultat, double-clic applique l'effet.")], primary: { label: "Appliquer", disabled: true } };
    const fav = isFavEffect(e.m) >= 0;
    return {
      title: e.n,
      head: [h("button", { class: "pill", onclick: () => toggleFavEffect(e), "data-tip": fav ? "Retirer des favoris" : "Ajouter aux favoris" }, fav ? lbl("★ Retirer des favoris", "★") : lbl("☆ Ajouter aux favoris", "☆"))],
      previewKey: e.m,
      preview: () => [h("span", { class: "chip" }, e.c), h("div", { class: "big" }, e.n)],
      body: [card(h("dl", { class: "info" }, h("dt", null, "Catégorie"), h("dd", null, e.c), h("dt", null, "Nom interne"), h("dd", null, e.m)))],
      primary: { label: "Appliquer", disabled: !S.status.sel, run: () => applyEffect(e) },
    };
  },
};
// Liste des effets : mémorisée (ouverture instantanée), rechargée seulement au 1er lancement,
// quand la version d'After Effects change, ou à la demande (« Actualiser la liste »).
const FX_CACHE = "lithfx.effects";
function fxCacheRead() {
  try { const c = JSON.parse(localStorage.getItem(FX_CACHE) || "null"); return c && c.list ? c : null; } catch (e) { return null; }
}
function parseFxList(txt) {
  return (txt || "").split("\n").filter(Boolean).map((l) => { const [n, m, c] = l.split("\t"); return { n, m, c }; }).sort((a, b) => a.n.localeCompare(b.n));
}
function loadEffects(force) {
  if (S._loadingFx) return;
  if (!force && !S.effects) { const c = fxCacheRead(); if (c) { S.effects = parseFxList(c.list); S.fxCacheV = c.v; return; } }
  S._loadingFx = true;
  if (S.tab === "fx") renderSide();
  const t0 = performance.now();
  call("effects").then((r) => {
    S.effects = parseFxList(r.list); S.fxCacheV = r.v; S._loadingFx = false;
    try { localStorage.setItem(FX_CACHE, JSON.stringify({ v: r.v, list: r.list, at: Date.now() })); } catch (e) { }
    if (S.tab === "fx") render();
    if (force) toast(`${S.effects.length} effets chargés en ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  }).catch((e) => { S._loadingFx = false; toast(e.message, true); });
}
// au démarrage : liste mémorisée tout de suite ; rechargement en fond si besoin (1re fois / nouvelle version d'AE)
function preloadEffects(aeVersion) {
  const c = fxCacheRead();
  if (c) { S.effects = parseFxList(c.list); S.fxCacheV = c.v; }
  if (!c || (aeVersion && c.v !== aeVersion)) setTimeout(() => loadEffects(true), 1500);
}
function applyEffect(e) { run(call("applyEffect", { match: e.m, name: e.n }), (n) => `${e.n} → ${plural(n, "calque")}`).catch(() => {}); }

// ---------------------------------------------------------------- COPIER / COLLER LES EFFETS
S.fxSrc = null;
function copyEffects() {
  return run(call("fxSource")).then((src) => {
    S.fxSrc = src; S.sel.fx = "paste"; render();
    toast(`${plural(src.effects.length, "effet")} copié${src.effects.length > 1 ? "s" : ""} depuis « ${src.name} »`);
  }).catch(() => {});
}
function pasteEffects() {
  if (!S.fxSrc) return;
  run(call("fxPaste", { src: S.fxSrc, replace: !!tool("fxReplace"), timing: tool("fxTiming") }), (r) => {
    let m = `${plural(r.effects, "effet")} collé${r.effects > 1 ? "s" : ""} sur ${plural(r.done, "calque")}`;
    if (r.skipped && r.skipped.length) m += ` · non recopié : ${r.skipped.slice(0, 3).join(", ")}${r.skipped.length > 3 ? "…" : ""}`;
    return m;
  }).catch(() => {});
}
function pasteFxView() {
  const src = S.fxSrc;
  const targets = Math.max(0, (S.status.sel || 0) - (src && S.status.comp === src.compName ? 1 : 0));
  return {
    title: "Coller les effets",
    head: [h("button", { class: "pill", onclick: copyEffects, "data-tip": "Copier les effets du calque sélectionné" }, lbl("Copier la sélection", "Copier"))],
    previewKey: JSON.stringify(["fxsrc", src]),
    preview: () => src
      ? [h("span", { class: "chip" }, `Source · ${src.name}`), h("div", { class: "fxlist" }, src.effects.map((e, i) => h("div", { class: "fxrow" + (e.on ? "" : " off") }, h("span", { class: "n" }, i + 1), e.name)))]
      : [h("div", { class: "empty" }, "Sélectionne le calque qui a les bons effets,\npuis « Copier les effets ».")],
    body: [card(
      row(h("span", { class: "label" }, "Mode"), seg([[false, "Ajouter aux effets existants"], [true, "Remplacer"]], !!tool("fxReplace"), (v) => setTool("fxReplace", v))),
      src && src.keyed ? row(h("span", { class: "label" }, "Images clés"), seg([["layer", "Au début de chaque calque"], ["same", "Au même moment"]], tool("fxTiming"), (v) => setTool("fxTiming", v))) : null),
      h("div", { class: "hint" }, "1. Sélectionne le calque source > « Copier les effets ».  2. Sélectionne les autres calques (même dans une autre comp) > « Coller ». « Au début de chaque calque » : une animation qui démarre au début du clip source démarrera au début de chaque clip.")],
    primary: { label: targets > 0 ? `Coller sur ${plural(targets, "calque")}` : "Coller", disabled: !src || targets < 1, run: pasteEffects },
  };
}

// ---------------------------------------------------------------- EFFETS DU CALQUE (remplace le panneau Effect Controls)
S.lfx = { data: null, busy: false, open: {}, key: "" };
function lfxRefresh(force) {
  if (S.lfx.busy) return;
  const ae = document.activeElement;
  if (!force && ae && (ae.tagName === "INPUT" || ae.tagName === "SELECT" || ae.tagName === "TEXTAREA") && $("#mainBody").contains(ae)) return;
  if (!force && lfxDragging) return;
  S.lfx.busy = true;
  call("fxList", {}).then((d) => { S.lfx.busy = false; S.lfx.data = d; S.lfx.key = lfxKey(); if (S.tab === "fx" && S.sel.fx === "layer") { renderMain(); renderSide(); } })
    .catch((e) => { S.lfx.busy = false; S.lfx.data = null; if (S.tab === "fx" && S.sel.fx === "layer") renderMain(); });
}
const lfxKey = () => `${S.status.ln}|${Math.round((S.status.time || 0) * 1000)}`;
let lfxDragging = false;
const lfxTimers = {};
function lfxSend(path, v, now) {
  const id = path.join(".");
  clearTimeout(lfxTimers[id]);
  const go = () => call("fxSet", { layer: S.lfx.data.layer, path, v }).catch((e) => toast(e.message, true));
  if (now) go(); else lfxTimers[id] = setTimeout(go, 90);
}
function lfxKeyCtl(p) {
  if (!p.anim) return null;
  const L = () => S.lfx.data.layer;
  const nav = (dir) => h("button", { class: "kbtn nav", "data-tip": dir < 0 ? "Clé précédente" : "Clé suivante",
    onclick: () => run(call("fxNav", { layer: L(), path: p.path, dir })).then((t) => { S.status.time = t; lfxRefresh(true); }).catch(() => {}) }, dir < 0 ? "‹" : "›");
  const dia = h("button", { class: "kbtn dia" + (p.at ? " on" : p.keys ? " has" : ""), "data-tip": "Poser / supprimer une clé ici", html: DIAMOND,
    onclick: () => run(call("fxKey", { layer: L(), path: p.path }), (m) => m === "add" ? "Clé posée" : "Clé supprimée").then(() => lfxRefresh(true)).catch(() => {}) });
  return h("span", { class: "keyctl" }, nav(-1), dia, nav(1));
}
function lfxParam(p) {
  const ind = { paddingLeft: (p.depth * 14) + "px" };
  const name = h("span", { class: "label" + (p.expr ? " expr" : ""), style: ind, "data-tip": p.expr ? "Ce réglage a une expression" : null }, p.name);
  if (p.kind === "group") return h("div", { class: "fxgroup", style: ind }, p.name);
  if (p.kind === "num") {
    const v = p.v, mag = Math.max(100, Math.abs(v) * 2);
    const max = p.max !== undefined ? Math.min(p.max, mag) : mag;
    const min = p.min !== undefined ? Math.max(p.min, -mag) : (v < 0 ? -mag : 0);
    let cur = v;
    const sl = slider({ label: p.expr ? p.name + " ƒ" : p.name, min, max: Math.max(max, min + 1), step: Math.abs(max - min) <= 10 ? 0.01 : Math.abs(max - min) <= 200 ? 0.1 : 1,
      get: () => cur, set: (n) => { if (p.min !== undefined) n = Math.max(p.min, n); if (p.max !== undefined) n = Math.min(p.max, n); cur = n; lfxSend(p.path, n); }, extra: lfxKeyCtl(p) });
    const r = sl.querySelector("input[type=range]");
    r.addEventListener("pointerdown", () => { lfxDragging = true; });
    r.addEventListener("pointerup", () => { lfxDragging = false; lfxSend(p.path, cur, true); });
    if (p.depth) sl.style.paddingLeft = (p.depth * 14) + "px";
    return sl;
  }
  if (p.kind === "check") return row(name, h("div", { class: "xy" }, sw(!!p.v, (on) => lfxSend(p.path, on ? 1 : 0, true)), lfxKeyCtl(p)));
  if (p.kind === "menu" || p.kind === "layer") {
    const sel = h("select", { class: "input sel" });
    if (p.kind === "layer") sel.append(h("option", { value: 0 }, "Aucun"));
    const n = p.kind === "layer" ? p.items.length : (p.max || 1);
    for (let i = 1; i <= n; i++) sel.append(h("option", { value: i }, p.items && p.items[i - 1] !== undefined ? (p.kind === "layer" ? p.items[i - 1] : p.items[i - 1]) : `Option ${i}`));
    sel.value = String(Math.round(p.v || 0));
    sel.addEventListener("change", () => lfxSend(p.path, parseInt(sel.value, 10), true));
    return row(name, h("div", { class: "xy" }, sel, lfxKeyCtl(p)));
  }
  if (p.kind === "color") {
    const hex = rgbToHexJS(p.v), pick = h("input", { type: "color", value: hex.toLowerCase() });
    const swc = h("span", { class: "swatch", style: { background: hex } }, pick);
    pick.addEventListener("input", () => { swc.style.background = pick.value; const c = hexToRgb01(pick.value); lfxSend(p.path, [c[0], c[1], c[2], 1]); });
    return row(name, h("div", { class: "xy" }, h("code", { class: "bez" }, hex), swc, lfxKeyCtl(p)));
  }
  if (p.kind === "vec") {
    const vals = (p.v || []).slice();
    const fields = vals.slice(0, Math.min(3, vals.length)).map((x, i) => {
      const inp = h("input", { class: "num", value: fmt(x), spellcheck: "false" });
      inp.addEventListener("change", () => { const n = parseNum(inp.value); if (n === null) return; vals[i] = n; lfxSend(p.path, vals.slice(), true); });
      return [h("span", { class: "axis" }, "XYZ"[i]), inp];
    });
    return row(name, h("div", { class: "xy" }, fields, lfxKeyCtl(p)));
  }
  return row(name, h("span", { class: "hint" }, "réglage spécial : à modifier dans Effect Controls"));
}
function rgbToHexJS(c) { if (!c) return "#000000"; const p = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0"); return ("#" + p(c[0]) + p(c[1]) + p(c[2])).toUpperCase(); }
function hexToRgb01(hx) { const v = parseInt(hx.replace("#", ""), 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; }
function layerFxView() {
  const d = S.lfx.data;
  if (!d && !S.lfx.busy) setTimeout(() => lfxRefresh(true), 0);
  const op = (i, o, msg) => run(call("fxOp", { layer: d.layer, i, op: o }), msg).then(() => lfxRefresh(true)).catch(() => {});
  const cards = !d ? [h("div", { class: "empty" }, S.status.sel ? "Lecture des effets…" : "Sélectionne un calque pour voir ses effets.")]
    : !d.effects.length ? [h("div", { class: "empty" }, `« ${d.layer.name} » n'a aucun effet.\nCherche un effet dans la liste à gauche, puis Entrée pour l'ajouter.`)]
    : d.effects.map((e) => {
      const key = d.layer.name + "#" + e.i + e.name;
      const open = S.lfx.open[key] !== undefined ? S.lfx.open[key] : e.params.length <= 30;
      const headBtns = h("div", { class: "fxbtns" },
        h("button", { class: "kbtn", "data-tip": "Monter", onclick: () => op(e.i, "up") }, "↑"),
        h("button", { class: "kbtn", "data-tip": "Descendre", onclick: () => op(e.i, "down") }, "↓"),
        h("button", { class: "kbtn", "data-tip": "Dupliquer", onclick: () => op(e.i, "dup", "Effet dupliqué") }, "⧉"),
        h("button", { class: "kbtn danger", "data-tip": "Supprimer", onclick: () => op(e.i, "delete", `« ${e.name} » supprimé`) }, "✕"));
      const head = h("div", { class: "fxhead" },
        sw(!!e.on, () => op(e.i, "toggle")),
        h("button", { class: "fxname", onclick: () => { S.lfx.open[key] = !open; renderMain(); } }, h("span", { class: "chev" + (open ? " open" : "") }, "›"), e.name),
        headBtns);
      return h("div", { class: "card fxcard" + (e.on ? "" : " off") }, head, open ? e.params.map(lfxParam) : null);
    });
  return {
    title: d ? d.layer.name : "Effets du calque",
    head: [h("button", { class: "pill", onclick: () => lfxRefresh(true), "data-tip": "Relire les effets du calque" }, "↻"),
           d && d.effects.length ? h("button", { class: "pill", onclick: () => { d.effects.forEach((e) => { S.lfx.open[d.layer.name + "#" + e.i + e.name] = false; }); renderMain(); }, "data-tip": "Tout replier" }, lbl("Replier", "–")) : null],
    body: cards.concat([h("div", { class: "hint" }, "Les réglages s'appliquent au calque sélectionné, au temps courant (une clé est posée si le réglage est déjà animé). ◆ pose / supprime une clé, ‹ › naviguent entre les clés. Les menus déroulants s'affichent en « Option 1, 2… » quand After Effects ne donne pas leurs noms.")]),
    primary: null,
  };
}

// ---------------------------------------------------------------- PRESETS
const PTYPE = {
  effect: ["Effets favoris", "Effet", ""],
  ffx: ["Animations .ffx", ".ffx", "ffx"],
  textanim: ["Animations de texte", "Anim. texte", "anim"],
  text: ["Styles de texte", "Style", "text"],
  curve: ["Courbes", "Courbe", "curve"],
};
function presetSub(p) {
  if (p.type === "ffx") return p.folder || "Preset d'animation";
  if (p.type === "text") return styleSummary(p.style || {});
  if (p.type === "textanim") return animSummary(p.anim || {});
  if (p.type === "curve") return `cubic-bezier(${bezStr(p.bez)})`;
  return "Effet After Effects";
}
VIEWS.presets = {
  head: "Presets",
  count: () => S.data.presets.length,
  search: true,
  onEnter() { const f = S.data.presets.findIndex((p) => match(p.name + " " + presetSub(p), S.q.presets)); if (f >= 0) { S.sel.presets = f; render(); applyPreset(S.data.presets[f]); } },
  list() {
    const out = [];
    Object.keys(PTYPE).forEach((type) => {
      const list = presetsOf(type).filter(([p]) => match(p.name + " " + presetSub(p), S.q.presets));
      if (!list.length) return;
      out.push(group(PTYPE[type][0]));
      list.forEach(([p, i]) => out.push(item({ t: p.name, s: presetSub(p), on: S.sel.presets === i, onclick: () => { S.sel.presets = i; render(); }, ondblclick: () => applyPreset(p) })));
    });
    if (!out.length) out.push(h("div", { class: "empty" }, S.q.presets ? "Aucun preset trouvé." : "Aucun preset pour l'instant.\nAjoute tes .ffx ci-dessous, ou ★ un effet, un style, une animation ou une courbe."));
    return out;
  },
  foot() {
    return [
      h("button", { class: "pill sm", onclick: () => addFfx("pickFfx") }, "+ .ffx"),
      h("button", { class: "pill sm", onclick: () => addFfx("pickFfxFolder") }, "+ Dossier"),
      h("button", { class: "pill sm", onclick: () => run(call("exportData", { data: S.data }), (p) => (p ? "Exporté" : null)).catch(() => {}) }, "Exporter"),
      h("button", { class: "pill sm", onclick: importPresets }, "Importer"),
    ];
  },
  main() {
    const i = S.sel.presets, p = i !== null ? S.data.presets[i] : null;
    if (!p) return { title: "Presets", body: [h("div", { class: "empty" }, "Tous tes favoris au même endroit : effets, animations .ffx, animations de texte, styles et courbes.\nDouble-clic sur un preset pour l'appliquer.")], primary: { label: "Appliquer", disabled: true } };
    const info = [h("dt", null, "Type"), h("dd", null, PTYPE[p.type] ? PTYPE[p.type][1] : p.type)];
    if (p.type === "ffx") info.push(h("dt", null, "Fichier"), h("dd", null, p.path));
    if (p.type === "effect") info.push(h("dt", null, "Nom interne"), h("dd", null, p.match));
    if (p.type === "text") info.push(h("dt", null, "Style"), h("dd", null, styleSummary(p.style || {})));
    if (p.type === "textanim") info.push(h("dt", null, "Animation"), h("dd", null, animSummary(p.anim || {})));
    if (p.type === "curve") info.push(h("dt", null, "Courbe"), h("dd", null, `cubic-bezier(${bezStr(p.bez)})`));
    const move = (dir) => { const j = i + dir; if (j < 0 || j >= S.data.presets.length) return; const a = S.data.presets; [a[i], a[j]] = [a[j], a[i]]; S.sel.presets = j; persist(); render(); };
    const needs = p.type === "curve" ? S.status.keys < 1 : (p.type === "text" || p.type === "textanim") ? !S.status.text : !S.status.sel;
    return {
      title: p.name,
      head: [
        h("button", { class: "pill", onclick: () => move(-1), "data-tip": "Monter" }, "↑"),
        h("button", { class: "pill", onclick: () => move(1), "data-tip": "Descendre" }, "↓"),
        h("button", { class: "pill", onclick: async () => { const n = await modal({ title: "Renommer", input: p.name, okLabel: "Renommer" }); if (n && n.trim()) { p.name = n.trim(); persist(); render(); } }, "data-tip": "Renommer" }, lbl("Renommer", "✎")),
        h("button", { class: "pill danger", onclick: async () => { if (await modal({ title: "Supprimer ce preset ?", text: p.type === "ffx" ? "Le fichier .ffx reste sur ton disque." : `« ${p.name} » sera retiré.`, okLabel: "Supprimer", danger: true })) { S.data.presets.splice(i, 1); S.sel.presets = null; persist(); render(); } }, "data-tip": "Supprimer" }, lbl("Supprimer", "✕")),
      ],
      previewKey: JSON.stringify(p),
      preview: () => [h("span", { class: "chip" }, h("span", { class: "badge " + (PTYPE[p.type] ? PTYPE[p.type][2] : "") }, PTYPE[p.type] ? PTYPE[p.type][1] : p.type)),
        p.type === "text" ? h("div", { class: "big", style: { color: (p.style || {}).fill || "#fff", fontFamily: (p.style || {}).family ? `"${p.style.family}"` : "inherit" } }, p.name)
        : p.type === "textanim" ? animPreview(buildSpec(Object.assign(animDefaults(p.anim.id), p.anim), p.name), p.name)
        : p.type === "curve" ? h("div", { class: "bigcurve", html: miniCurve(p.bez).replace('width="26" height="26"', 'width="120" height="120"') })
        : h("div", { class: "big" }, p.name)],
      body: [card(h("dl", { class: "info" }, info))],
      primary: { label: "Appliquer", disabled: needs, run: () => applyPreset(p) },
    };
  },
};
function applyPreset(p) {
  if (p.type === "effect") return applyEffect({ m: p.match, n: p.name });
  if (p.type === "text") return run(call("applyText", { style: p.style || {} }), (n) => `${p.name} → ${plural(n, "calque")}`).catch(() => {});
  if (p.type === "ffx") return run(call("applyFfx", { path: p.path, name: p.name }), `${p.name} appliqué`).catch(() => {});
  if (p.type === "textanim") return applyAnim(Object.assign(animDefaults(p.anim.id), p.anim), p.name);
  if (p.type === "curve") return applyCurve(p.bez);
}
function addFfx(fn) {
  run(call(fn)).then((list) => {
    if (!list || !list.length) return;
    let n = 0;
    list.forEach((f) => { if (!S.data.presets.some((p) => p.type === "ffx" && p.path === f.path)) { S.data.presets.push({ type: "ffx", name: f.name, path: f.path, folder: f.folder }); n++; } });
    persist(); render();
    toast(`${plural(n, "preset")} ajouté${n > 1 ? "s" : ""}` + (list.length - n ? ` (${list.length - n} déjà présent${list.length - n > 1 ? "s" : ""})` : ""));
  }).catch(() => {});
}
function importPresets() {
  run(call("importData")).then((list) => {
    if (!list) return;
    let n = 0;
    list.forEach((p) => {
      const dup = S.data.presets.some((q) => q.type === p.type && ((p.path && q.path === p.path) || (p.match && q.match === p.match) || (!p.path && !p.match && q.name === p.name)));
      if (!dup) { S.data.presets.push(p); n++; }
    });
    persist(); render(); toast(`${plural(n, "preset")} importé${n > 1 ? "s" : ""}`);
  }).catch(() => {});
}

// ---------------------------------------------------------------- OUTILS
function setTool(k, v) { set()[k] = v; persist(); live(); }
// ============================================================ OUTILS : speed ramp « aller, arrêt, retour »
// Préréglages issus de l'analyse de mes edits (ANALYSE-EDITS.md) : médiane = Signature.
const RAMP_PRESETS = {
  sig:   { t: "Signature", fw: 1.2,  rwPct: 22, rw: 4,   d: "Ton ramp habituel : avance en ralentissant, arrêt net, retour rapide" },
  slow:  { t: "Ralenti",   fw: 0.45, rwPct: 20, rw: 1.6, d: "Gros moment : avance lentement puis petit retour doux" },
  punch: { t: "Punchy",    fw: 1.5,  rwPct: 20, rw: 6,   d: "Plus nerveux : avance vite, retour très sec" },
};
// même calcul que rampPlan() côté After Effects (pour l'aperçu)
function rampPreviewSpeeds(n, fps) {
  const fwS = tool("rampFw"), rwS = tool("rampRw"), pct = tool("rampRwPct");
  let rw = Math.max(2, Math.round(n * pct / 100)); if (rw > n - 3) rw = Math.max(1, n - 3);
  const fw = n - rw, tf = fw / fps, tr = rw / fps, d1 = fwS * tf, d2 = Math.min(rwS * tr, 1 + d1), vF = d1 / tf, vR = -d2 / tr;
  const K = [{ f: 0, v: 1, o: [vF * 1.515, 39] }, { f: fw, v: 1 + d1, i: [0, 74], o: [0, 33] }, { f: n, v: 1 + d1 - d2, i: [vR * 0.78, 26] }];
  const val = (t) => {
    for (let s = 0; s < 2; s++) { const A = K[s], B = K[s + 1], t0 = A.f / fps, t1 = B.f / fps; if (t > t1 + 1e-9) continue;
      const T = t1 - t0, P = [[t0, A.v], [t0 + A.o[1] / 100 * T, A.v + A.o[0] * A.o[1] / 100 * T], [t1 - B.i[1] / 100 * T, B.v - B.i[0] * B.i[1] / 100 * T], [t1, B.v]];
      let lo = 0, hi = 1; for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2, x = (1 - m) ** 3 * P[0][0] + 3 * (1 - m) ** 2 * m * P[1][0] + 3 * (1 - m) * m * m * P[2][0] + m ** 3 * P[3][0]; if (x < t) lo = m; else hi = m; }
      const u = (lo + hi) / 2; return (1 - u) ** 3 * P[0][1] + 3 * (1 - u) ** 2 * u * P[1][1] + 3 * (1 - u) * u * u * P[2][1] + u ** 3 * P[3][1]; }
    return K[2].v;
  };
  const out = []; for (let f = 0; f < n; f++) out.push((val((f + 1) / fps) - val(f / fps)) * fps);
  return { sp: out, fw, rw };
}
function rampPreview() {
  const fps = (S.status.fps || 60), n = Math.round(fps * 0.4), r = rampPreviewSpeeds(n, fps);
  const max = Math.max(3, ...r.sp.map(Math.abs)), W = 100 / n;
  const bars = r.sp.map((v, i) => h("div", { class: "rbar" + (v < 0 ? " neg" : ""), style: { left: (i * W) + "%", width: `calc(${W}% - 2px)`, height: (Math.abs(v) / max * 50) + "%", [v < 0 ? "top" : "bottom"]: "50%" } }));
  return [h("span", { class: "chip" }, `Vitesse image par image · clip de ${n} images`),
    h("div", { class: "ramp" }, h("div", { class: "rzero" }), ...bars,
      h("span", { class: "rlab", style: { left: "2px" } }, "coupe · kill"), h("span", { class: "rlab", style: { left: (r.fw / n * 100) + "%" } }, "arrêt"),
      h("span", { class: "rlab neg", style: { right: "2px" } }, `retour ${r.rw} im.`))];
}
function rampView() {
  const pr = tool("rampPreset");
  const pick = (k) => { const P = RAMP_PRESETS[k]; set().rampPreset = k; set().rampFw = P.fw; set().rampRwPct = P.rwPct; set().rampRw = P.rw; persist(); renderMain(); };
  return {
    title: "Speed ramp",
    previewKey: JSON.stringify(["ramp", tool("rampFw"), tool("rampRwPct"), tool("rampRw"), S.status.fps]),
    preview: rampPreview,
    body: [card(
      row(h("span", { class: "label" }, "Style"), seg(Object.keys(RAMP_PRESETS).map((k) => [k, RAMP_PRESETS[k].t]).concat([["custom", "Perso"]]), pr, (v) => { if (v === "custom") { setTool("rampPreset", "custom"); renderMain(); } else pick(v); })),
      slider({ label: "Vitesse de l'aller", min: 0.3, max: 2.5, step: 0.05, unit: "×", get: () => tool("rampFw"), set: (n) => { set().rampPreset = "custom"; setTool("rampFw", Math.round(n * 100) / 100); } }),
      slider({ label: "Durée du retour", min: 10, max: 40, step: 1, unit: "%", get: () => tool("rampRwPct"), set: (n) => { set().rampPreset = "custom"; setTool("rampRwPct", Math.round(n)); } }),
      slider({ label: "Vitesse du retour", min: 1, max: 8, step: 0.1, unit: "×", get: () => tool("rampRw"), set: (n) => { set().rampPreset = "custom"; setTool("rampRw", Math.round(n * 10) / 10); } }),
      slider({ label: "Ignorer les clips de moins de", min: 0, max: 15, step: 1, unit: "im.", get: () => tool("rampMin"), set: (n) => setTool("rampMin", Math.round(n)) })),
      h("div", { class: "hint" }, (RAMP_PRESETS[pr] ? RAMP_PRESETS[pr].d + ". " : "") + "Sélectionne tes clips dans la timeline, déjà coupés à la bonne longueur : chaque clip avance depuis la coupe (le kill), s'arrête, puis rembobine jusqu'à la coupe suivante. Les débuts et fins des clips ne bougent pas. Les anciennes clés de Time Remap du clip sont remplacées ; Ctrl+Z annule tout. Valeurs « Signature » mesurées sur tes edits (Under Arrest, Ainsi bas la vida, Minecraft).")],
    primary: { label: S.status.sel > 1 ? `Appliquer sur ${S.status.sel} clips` : "Appliquer le speed ramp", disabled: !S.status.sel,
      run: () => run(call("speedRamp", { fwSpeed: tool("rampFw"), rwPct: tool("rampRwPct"), rwSpeed: tool("rampRw"), minFrames: tool("rampMin") }), (r) => {
        const sk = r.skipped || [];
        if (sk.length) setTimeout(() => toast(`${plural(sk.length, "clip")} ignoré${sk.length > 1 ? "s" : ""} : ` + sk.slice(0, 3).map((x) => `${x.name.slice(0, 24)} (${x.why})`).join(" · ") + (sk.length > 3 ? "…" : ""), !r.done), 2300);
        return r.done ? `Speed ramp posé sur ${plural(r.done, "clip")}` : null;
      }).catch(() => {}) },
  };
}

// ============================================================ OUTILS : exporter (enregistrer + ProRes)
S.exp = null; S.expBusy = false;
function expTime(t, fps) { const fr = Math.round(t * (fps || 25)), sec = Math.floor(fr / (fps || 25)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; }
async function doExport() {
  S.expBusy = true; renderMain();
  if (tool("expRender")) toast("Enregistrement puis rendu… After Effects est occupé jusqu'à la fin du rendu");
  await sleep(60);
  try {
    const r = await call("exportProRes", { codec: tool("expCodec"), span: tool("expSpan"), render: !!tool("expRender"), reveal: !!tool("expReveal") });
    S.expBusy = false; S.exp = null; S.expLast = r; renderMain();
    toast(r.rendered ? `Exporté : ${r.name}` : `Projet enregistré · ${r.name} ajouté à la file de rendu`);
  } catch (e) { S.expBusy = false; S.exp = null; renderMain(); toast(e.message, true); }
}
function exportView() {
  if (!S.exp) { S.exp = { loading: true }; call("exportInfo").then((r) => { S.exp = r; if (S.tab === "tools" && S.sel.tools === "export") renderMain(); }).catch(() => { S.exp = {}; }); }
  const x = S.exp || {}, hq = tool("expCodec") === "422", go = !!tool("expRender");
  const steps = [
    ["Enregistrer le projet", x.saved ? `${x.project}${x.dirty ? " (modifié)" : " (à jour)"}` : "Jamais enregistré : AE te demandera où le ranger"],
    [`Rendu ${hq ? "Apple ProRes 422 HQ" : "Apple ProRes 4444 XQ"}`, x.comp ? `${x.comp} · ${x.w}×${x.h} · ${Math.round(x.fps * 100) / 100} i/s · ${expTime(tool("expSpan") === "work" ? x.wa : x.dur, x.fps)}` : "Ouvre la comp à exporter"],
    ["Fichier .mov dans « Exports »", x.folder ? "À côté de ton projet · jamais écrasé (_v02, _v03…)" : "Dans un dossier « Exports » à côté du projet"],
  ];
  if (!go) steps[1][0] = "Ajouter à la file de rendu";
  const last = S.expLast;
  return {
    title: "Exporter",
    head: x.folder ? [h("button", { class: "pill", onclick: () => call("openExports", { folder: x.folder }).catch((e) => toast(e.message, true)), "data-tip": x.folder }, lbl("Ouvrir le dossier", "Dossier"))] : null,
    previewKey: JSON.stringify(["exp", x, tool("expCodec"), tool("expSpan"), go, last && last.file]),
    preview: () => [h("span", { class: "chip" }, last ? `Dernier export : ${last.name}` : "Ce que fait le bouton"),
      h("div", { class: "steps" }, steps.map(([t, d], i) => h("div", { class: "step" }, h("span", { class: "n" }, i + 1), h("div", null, h("b", null, t), h("span", null, d)))))],
    body: [card(
      row(h("span", { class: "label" }, "Qualité"), seg([["422", "ProRes 422 HQ"], ["4444", "ProRes 4444 XQ"]], tool("expCodec"), (v) => { setTool("expCodec", v); renderMain(); })),
      row(h("span", { class: "label" }, "Durée"), seg([["comp", "Comp entière"], ["work", "Zone de travail"]], tool("expSpan"), (v) => { setTool("expSpan", v); renderMain(); })),
      row(h("span", { class: "label" }, "Lancer le rendu tout de suite"), sw(go, (v) => { setTool("expRender", v); renderMain(); })),
      go ? row(h("span", { class: "label" }, "Ouvrir le dossier à la fin"), sw(!!tool("expReveal"), (v) => setTool("expReveal", v))) : null),
      h("div", { class: "hint" }, "ProRes 422 HQ : qualité quasi identique à l'original, idéal avant Topaz. 4444 XQ : le maximum (fichiers environ 2× plus lourds), utile surtout pour garder la transparence ou un étalonnage poussé. Le rendu se fait en « Paramètres optimaux » (pleine résolution), son compris. Pendant le rendu, After Effects et le panneau sont occupés : c'est normal.")],
    primary: { label: S.expBusy ? (go ? "Rendu en cours…" : "Enregistrement…") : go ? "Enregistrer et exporter" : "Enregistrer et mettre en file", disabled: S.expBusy || !x.comp, run: doExport },
  };
}

// ============================================================ mode développeur (caché) : 5 clics rapides sur le logo
let devClicks = [];
function devTap() {
  const now = Date.now(); devClicks = devClicks.filter((t) => now - t < 2000); devClicks.push(now);
  if (devClicks.length < 5) return;
  devClicks = []; set().dev = !set().dev; persist();
  if (!set().dev && S.sel.tools === "dump") S.sel.tools = "adjust";
  toast(set().dev ? "Mode développeur activé (Outils > Structure du montage)" : "Mode développeur désactivé");
  render();
}
function dumpView() {
  return {
    title: "Structure du montage",
    previewKey: "dump",
    preview: () => [h("span", { class: "chip" }, "Mode développeur"), h("div", { class: "steps" },
      [["Ouvre un de tes edits", "La comp principale, celle que tu exportes"], ["Exporte la structure", "Un fichier .json de quelques Ko"], ["Envoie-le à Claude", "Clips, ramps, effets, clés, marqueurs : tout y est"]]
        .map(([t, d], i) => h("div", { class: "step" }, h("span", { class: "n" }, i + 1), h("div", null, h("b", null, t), h("span", null, d)))))],
    body: [h("div", { class: "hint" }, "Le fichier décrit le montage de la comp ouverte (et de ses précomps) : ordre et durée des clips, speed ramps (Time Remap), effets et leurs images clés, transformations animées, expressions, textes et marqueurs. Il ne contient aucune image ni aucun son, seulement des noms et des valeurs. Ce bouton n'apparaît que chez toi : 5 clics rapides sur le logo pour le masquer ou l'afficher.")],
    primary: { label: "Exporter la structure", disabled: !S.status.comp, run: () => run(call("dumpStructure"), (r) => r ? `Structure enregistrée : ${r.name} (${r.kb} Ko)` : null).catch(() => {}) },
  };
}

VIEWS.tools = {
  head: "Outils",
  count: () => set().dev ? 10 : 9,
  search: false,
  list() {
    return [group("Timeline"),
      item({ t: tool("adjKind") === "null" ? "Objet nul" : "Calque d'effets", s: "Calque d'effets ou nul, même durée", on: S.sel.tools === "adjust", onclick: () => { S.sel.tools = "adjust"; render(); } }),
      item({ t: "Enchaîner les clips", s: "Bout à bout ou en cascade", on: S.sel.tools === "sequence", onclick: () => { S.sel.tools = "sequence"; render(); } }),
      item({ t: "Speed ramp", s: "Aller, arrêt, retour (ton style)", on: S.sel.tools === "ramp", onclick: () => { S.sel.tools = "ramp"; render(); } }),
      item({ t: "Exporter", s: "Enregistrer + rendu ProRes qualité max", on: S.sel.tools === "export", onclick: () => { S.sel.tools = "export"; S.exp = null; render(); } }),
      group("Effets de calque"),
      item({ t: "Intro texte", s: "Clip dans le texte + tes 2 presets", on: S.sel.tools === "intro", onclick: () => { S.sel.tools = "intro"; render(); } }),
      item({ t: "Shake", s: "Secousse fluide + dézoom, qui s'éteint", on: S.sel.tools === "shake", onclick: () => { S.sel.tools = "shake"; render(); } }),
      group("LithFX"),
      set().dev ? item({ t: "Structure du montage", s: "Mode dév · export JSON pour l'analyse", on: S.sel.tools === "dump", onclick: () => { S.sel.tools = "dump"; render(); } }) : null,
      item({ t: "Mises à jour", s: S.update ? `Version ${S.update.version} disponible` : `Version ${VERSION}`, on: S.sel.tools === "update", onclick: () => { S.sel.tools = "update"; render(); } }),
      item({ t: "Apparence", s: "Classique ou Lith, opaque ou glace", action: true, endIcon: ICON.play, keep: true, onclick: () => themeMenu() }),
      item({ t: "Guide et vérification", s: "Présentation + test de l'installation", action: true, endIcon: ICON.play, keep: true, onclick: () => showOnboarding(0) })].filter(Boolean);
  },
  main() {
    if (S.sel.tools === "update") return updateView();
    if (S.sel.tools === "export") return exportView();
    if (S.sel.tools === "ramp") return rampView();
    if (S.sel.tools === "dump" && set().dev) return dumpView();
    if (S.sel.tools === "shake") return shakeView();
    if (S.sel.tools === "intro") return introView();
    if (S.sel.tools === "adjust") {
      const isNull = tool("adjKind") === "null", nameKey = isNull ? "nullName" : "adjName";
      const nameInput = h("input", { class: "input", value: tool(nameKey), spellcheck: "false", style: { maxWidth: "240px" } });
      nameInput.addEventListener("change", () => setTool(nameKey, nameInput.value.trim() || toolDefaults[nameKey]));
      return {
        title: isNull ? "Objet nul" : "Calque d'effets",
        previewKey: JSON.stringify([tool("adjKind"), tool("adjSingle"), tool(nameKey), tool("nullParent")]),
        preview: adjPreview,
        body: [card(
          row(h("span", { class: "label" }, "Type"), seg([["adj", "Calque d'effets"], ["null", "Objet nul"]], tool("adjKind"), (v) => { set().adjKind = v; persist(); render(); syncQuickTip(); })),
          row(h("span", { class: "label" }, "Mode"), seg([[false, "Un par calque"], [true, "Un seul"]], !!tool("adjSingle"), (v) => setTool("adjSingle", v))),
          row(h("span", { class: "label" }, "Nom"), nameInput),
          isNull ? row(h("span", { class: "label" }, "Lier les calques au nul (parent)"), sw(!!tool("nullParent"), (v) => setTool("nullParent", v))) : null),
          h("div", { class: "hint" }, isNull
            ? "Le nul est placé juste au-dessus, avec la même durée que le calque. S'il est lié, il prend la position du calque et en devient le parent : bouger le nul fait bouger le calque."
            : "Le calque d'effets est placé juste au-dessus, avec le même point d'entrée et de sortie que le calque sélectionné.")],
        primary: { label: "Créer", disabled: !S.status.sel, run: doAdjust },
      };
    }
    const mode = tool("seqMode");
    return {
      title: "Enchaîner les clips",
      previewKey: JSON.stringify([mode, tool(gapKey()), tool("seqOrder"), tool("seqRev"), tool("seqCTI")]),
      preview: seqPreview,
      body: [card(
        row(h("span", { class: "label" }, "Mode"), seg([[0, "Bout à bout"], [1, "Cascade"]], mode, (v) => { set().seqMode = v; persist(); render(); })),
        slider({ label: mode === 1 ? "Décalage entre chaque début" : "Écart entre les clips", min: -24, max: 48, unit: "img", get: () => tool(gapKey()), set: (n) => setTool(gapKey(), Math.round(n)) }),
        row(h("span", { class: "label" }, "Ordre"), seg([[0, "Pile"], [1, "Sélection"], [2, "Temps"]], tool("seqOrder"), (v) => setTool("seqOrder", v))),
        row(h("span", { class: "label" }, "Inverser l'ordre"), sw(!!tool("seqRev"), (v) => setTool("seqRev", v))),
        row(h("span", { class: "label" }, "Démarrer à l'indicateur de temps"), sw(!!tool("seqCTI"), (v) => setTool("seqCTI", v)))),
        h("div", { class: "hint" }, "Chaque mode garde son propre réglage. Écart négatif = les clips se chevauchent. « Pile » suit l'ordre des calques de haut en bas, « Temps » leur position actuelle.")],
      primary: { label: "Enchaîner", disabled: S.status.sel < 2, run: doSequence },
    };
  },
};
function doAdjust() {
  const isNull = tool("adjKind") === "null";
  run(call("adjust", { kind: tool("adjKind"), single: !!tool("adjSingle"), name: tool(isNull ? "nullName" : "adjName"), parent: !!tool("nullParent") }),
    (n) => isNull ? (n > 1 ? `${n} objets nuls créés` : "1 objet nul créé") + (tool("nullParent") ? " et lié" + (n > 1 ? "s" : "") : "") : `${plural(n, "calque")} d'effets créé${n > 1 ? "s" : ""}`).catch(() => {});
}
function syncQuickTip() {
  const isNull = tool("adjKind") === "null";
  $("#qAdj").setAttribute("data-tip", isNull ? "Objet nul sur la sélection" : "Calque d'effets sur la sélection");
  $("#qAdj").innerHTML = isNull ? ICON.nul : ICON.adj;
}
function doSequence() { run(call("sequence", { mode: tool("seqMode"), gap: tool(gapKey()), order: tool("seqOrder"), reverse: !!tool("seqRev"), fromCTI: !!tool("seqCTI") }), (n) => `${n} clips enchaînés`).catch(() => {}); }

// ---------------------------------------------------------------- INTRO TEXTE
// choix d'un .ffx : parmi tes presets LithFX, ou n'importe quel fichier
function ffxPicker(key, label) {
  const cur = tool(key), ffx = presetsOf("ffx").map(([p]) => p);
  const sel = h("select", { class: "input sel" });
  sel.append(h("option", { value: "" }, "— Aucun —"));
  ffx.forEach((p, i) => sel.append(h("option", { value: "p" + i }, p.name)));
  if (cur && !ffx.some((p) => p.path === cur.path)) sel.append(h("option", { value: "cur" }, cur.name));
  sel.append(h("option", { value: "browse" }, "Parcourir…"));
  sel.value = !cur ? "" : ffx.findIndex((p) => p.path === cur.path) >= 0 ? "p" + ffx.findIndex((p) => p.path === cur.path) : "cur";
  sel.addEventListener("change", () => {
    const v = sel.value;
    if (v === "") { setTool(key, null); render(); }
    else if (v === "browse") {
      run(call("pickFfx")).then((list) => { if (list && list.length) { setTool(key, { name: list[0].name, path: list[0].path }); } render(); }).catch(() => render());
    } else if (v.startsWith("p")) { const p = ffx[+v.slice(1)]; setTool(key, { name: p.name, path: p.path }); render(); }
  });
  return row(h("span", { class: "label" }, label), sel);
}
function introView() {
  const A = tool("introFxA"), B = tool("introFxB");
  const nameIn = h("input", { class: "input", value: tool("introName"), spellcheck: "false", style: { maxWidth: "200px" } });
  nameIn.addEventListener("change", () => setTool("introName", nameIn.value.trim() || "Intro"));
  const steps = [
    ["Copie du clip d'intro", "placée au-dessus du texte"],
    ["Cache sur le texte", { alpha: "Alpha", luma: "Luma", alphaInv: "Alpha inversé", lumaInv: "Luma inversé" }[tool("introMatte")]],
    ["Preset sur la copie", A ? A.name : "aucun"],
    ["Précomposer", "copie + texte"],
    ["Preset sur la précomp", B ? B.name : "aucun"],
  ];
  return {
    title: "Intro texte",
    previewKey: JSON.stringify(["intro", A, B, tool("introMatte")]),
    preview: () => [h("span", { class: "chip" }, "Ce que fait le bouton"), h("div", { class: "steps" }, steps.map(([t, d], i) => h("div", { class: "step" + ((i === 2 && !A) || (i === 4 && !B) ? " off" : "") }, h("span", { class: "n" }, i + 1), h("div", null, h("b", null, t), h("span", null, d)))))],
    body: [
      card(ffxPicker("introFxA", "Preset 1 · sur la copie du clip"), ffxPicker("introFxB", "Preset 2 · sur la précomp")),
      card(
        row(h("span", { class: "label" }, "Cache (track matte)"), seg([["alpha", "Alpha"], ["luma", "Luma"], ["alphaInv", "Alpha inv."], ["lumaInv", "Luma inv."]], tool("introMatte"), (v) => { setTool("introMatte", v); render(); })),
        row(h("span", { class: "label" }, "Nom de la précomp"), nameIn)),
      h("div", { class: "hint" }, "Sélectionne ton calque texte et ton clip d'intro (si tu ne sélectionnes que le texte, LithFX prend le clip juste en dessous), puis « Créer l'intro ». Tes presets .ffx apparaissent dans la liste s'ils sont dans l'onglet Presets ; sinon « Parcourir… ». Un seul Ctrl/Cmd+Z annule tout."),
    ],
    primary: { label: "Créer l'intro", disabled: !S.status.text, run: () => run(call("textIntro", { fxA: A, fxB: B, matte: tool("introMatte"), name: tool("introName") }), (r) => `Intro créée : « ${r.name} »`).catch(() => {}) },
  };
}

// ---------------------------------------------------------------- SHAKE
function shakeView() {
  const fps = S.status.fps || 25;
  return {
    title: "Shake",
    head: [h("button", { class: "pill", onclick: () => { shakeT0 = performance.now(); }, "data-tip": "Rejouer l'aperçu" }, lbl("Rejouer", ""), h("span", { html: ICON.replay })),
           h("button", { class: "pill", onclick: () => run(call("removeShake"), (n) => n ? `Shake retiré de ${plural(n, "calque")}` : "Aucun shake LithFX sur la sélection").catch(() => {}), "data-tip": "Retire les shakes LithFX des calques sélectionnés" }, "Retirer")],
    previewKey: JSON.stringify(["shake", tool("shakeFrames"), tool("shakeAmp"), tool("shakeRot"), tool("shakeZoom"), tool("shakeFreq"), fps]),
    preview: shakePreview,
    body: [
      card(
        slider({ label: "Durée", min: 4, max: 30, step: 1, unit: "img", get: () => tool("shakeFrames"), set: (n) => setTool("shakeFrames", Math.round(n)) }),
        slider({ label: "Force", min: 0, max: 150, step: 1, unit: "px", get: () => tool("shakeAmp"), set: (n) => setTool("shakeAmp", Math.round(n)) }),
        slider({ label: "Dézoom", min: 0, max: 40, step: 0.5, unit: "%", get: () => tool("shakeZoom"), set: (n) => setTool("shakeZoom", n) }),
        slider({ label: "Rotation", min: 0, max: 10, step: 0.1, unit: "°", get: () => tool("shakeRot"), set: (n) => setTool("shakeRot", Math.round(n * 10) / 10) }),
        slider({ label: "Vitesse", min: 4, max: 30, step: 1, unit: "Hz", get: () => tool("shakeFreq"), set: (n) => setTool("shakeFreq", Math.round(n)) })),
      card(
        row(h("span", { class: "label" }, "Départ"), seg([["cti", "Indicateur de temps"], ["start", "Début du calque"]], tool("shakeStart"), (v) => setTool("shakeStart", v))),
        row(h("span", { class: "label" }, "Flou de mouvement"), sw(!!tool("shakeMB"), (v) => setTool("shakeMB", v)))),
      h("div", { class: "hint" }, "Place l'indicateur de temps sur la coupe, sélectionne le calque, puis « Ajouter ». Recommence à chaque coupe : les secousses s'additionnent sur le même calque. Le dézoom part agrandi pour que les bords ne se voient pas pendant la secousse. Pour secouer tout un plan composé de plusieurs calques, précompose-les d'abord."),
    ],
    primary: { label: "Ajouter un shake", disabled: !S.status.sel, run: doShake },
  };
}
function doShake() {
  run(call("shake", { frames: tool("shakeFrames"), amp: tool("shakeAmp"), rot: tool("shakeRot"), zoom: tool("shakeZoom"), freq: tool("shakeFreq"), atLayerStart: tool("shakeStart") === "start", motionBlur: !!tool("shakeMB") }),
    (r) => `Shake ajouté sur ${plural(r.count, "calque")}` + (r.skipped && r.skipped.length ? ` (ignoré : ${r.skipped.join(", ")}, position déjà sous expression)` : "")).catch(() => {});
}
let shakeT0 = 0;
function sNoise(x, sd) {
  const r = (n) => { const v = Math.sin(n * 12.9898 + sd * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f);
  return r(i) + (r(i + 1) - r(i)) * k;
}
function shakePreview() {
  const fps = S.status.fps || 25, F = tool("shakeFrames"), d = F / fps;
  const amp = tool("shakeAmp"), rot = tool("shakeRot"), zoom = tool("shakeZoom"), freq = tool("shakeFreq");
  const card2 = h("div", { class: "shk-layer" }, "LithFX");
  const frame = h("div", { class: "shk-frame" }, card2);
  // courbe d'intensité (forte au début, 0 à la fin) + tête de lecture
  const W = 260, H = 56, ns = "http://www.w3.org/2000/svg";
  const g = document.createElementNS(ns, "svg"); g.setAttribute("viewBox", `0 0 ${W} ${H + 16}`); g.setAttribute("class", "shk-env");
  let pts = ""; for (let i = 0; i <= 60; i++) { const k = 1 - i / 60; pts += `${(i / 60) * W},${H - k * k * k * (H - 4)} `; }
  const area = document.createElementNS(ns, "polyline"); area.setAttribute("points", pts); area.setAttribute("class", "env");
  const ph = document.createElementNS(ns, "line"); ph.setAttribute("y1", 0); ph.setAttribute("y2", H); ph.setAttribute("class", "ph");
  const lab = document.createElementNS(ns, "text"); lab.setAttribute("x", W); lab.setAttribute("y", H + 13); lab.setAttribute("text-anchor", "end"); lab.setAttribute("class", "lab"); lab.textContent = `${F} images`;
  const lab0 = document.createElementNS(ns, "text"); lab0.setAttribute("x", 0); lab0.setAttribute("y", H + 13); lab0.setAttribute("class", "lab"); lab0.textContent = "coupe";
  g.append(area, ph, lab, lab0);
  shakeT0 = performance.now();
  loop((now) => {
    const lead = 0.5, hold = 0.7, total = lead + d + hold;
    let t = ((now - shakeT0) / 1000) % total - lead;
    t = Math.floor(t * fps) / fps; // à la cadence de la comp, comme dans AE
    let x = 0, y = 0, r = 0, z = 0, p = -1;
    if (t >= 0 && t <= d) {
      const k = 1 - t / d, env = k * k * k;
      const sc = Math.max(0.15, (frame.clientWidth || 400) / (S.status.w || 1920));
      x = sNoise(freq * t, 7) * amp * env * sc; y = sNoise(freq * t + 37, 7) * amp * env * sc;
      r = sNoise(freq * t, 31) * rot * env; z = zoom * env; p = t / d;
    }
    card2.style.transform = `translate(${x}px, ${y}px) rotate(${r}deg) scale(${1 + z / 100})`;
    const px = p < 0 ? -10 : p * W; ph.setAttribute("x1", px); ph.setAttribute("x2", px);
  });
  return [h("span", { class: "chip" }, `Aperçu · ${fps} i/s`), h("div", { class: "shk-wrap" }, frame, g)];
}

// démo : 4 calques (ordre de pile 1→4), avec un ordre de sélection et des positions de départ d'exemple
const DEMO = [
  { n: 1, len: 3, st: 1.6, selRank: 2 },
  { n: 2, len: 2, st: 0, selRank: 0 },
  { n: 3, len: 3.5, st: 2.4, selRank: 3 },
  { n: 4, len: 2.5, st: 0.8, selRank: 1 },
];
const DEMO_FPS = 10, DEMO_CTI = 1.2;
function seqPreview() {
  const mode = tool("seqMode"), gap = tool(gapKey()) / DEMO_FPS, order = tool("seqOrder"), rev = !!tool("seqRev"), cti = !!tool("seqCTI");
  let arr = DEMO.slice();
  if (order === 1) arr.sort((a, b) => a.selRank - b.selRank);
  else if (order === 2) arr.sort((a, b) => a.st - b.st);
  if (rev) arr.reverse();
  let t = cti ? DEMO_CTI : Math.min(...DEMO.map((l) => l.st));
  const pos = {}, rank = {};
  arr.forEach((l, i) => { pos[l.n] = t; rank[l.n] = i + 1; t = (mode === 1 ? t : t + l.len) + gap; });
  const min = Math.min(0, ...Object.values(pos)), max = Math.max(...DEMO.map((l) => pos[l.n] + l.len), cti ? DEMO_CTI : 0) + 0.3;
  const span = max - min;
  const tl = h("div", { class: "tl" });
  DEMO.forEach((l) => tl.append(h("div", { class: "lane" },
    h("span", { class: "lname" }, `Calque ${l.n}`),
    h("div", { class: "track2" }, h("div", { class: "bar" + (rank[l.n] === 1 ? " blue" : ""), style: { left: ((pos[l.n] - min) / span * 100) + "%", width: (l.len / span * 100) + "%" } },
      h("span", { class: "ord" }, rank[l.n]), `Clip ${l.n}`)))));
  if (cti) tl.append(h("div", { class: "playhead", style: { left: `calc(72px + (100% - 72px) * ${(DEMO_CTI - min) / span})` } }, h("span", null, "Indicateur")));
  tl.append(h("div", { class: "ruler" }));
  const orderTxt = ["ordre de pile", "ordre de sélection (exemple)", "position dans le temps"][order] + (rev ? ", inversé" : "");
  return [h("span", { class: "chip" }, `Aperçu · ${orderTxt}`), tl];
}
function adjPreview() {
  const single = !!tool("adjSingle"), clips = [[0, 35], [28, 30], [62, 38]], isNull = tool("adjKind") === "null";
  const nm = tool(isNull ? "nullName" : "adjName"), cls = isNull ? "nul" : "adj";
  const tl = h("div", { class: "tl" });
  const lane = (cls, left, width, txt) => h("div", { class: "lane" }, h("div", { class: "track2 full" }, h("div", { class: "bar " + cls, style: { left: left + "%", width: width + "%" } }, txt)));
  const link = isNull && tool("nullParent") ? " ↳" : "";
  if (single) tl.append(lane(cls, 0, 100, nm));
  clips.forEach(([st, w], i) => { if (!single) tl.append(lane(cls, st, w, nm)); tl.append(lane("", st, w, `Clip ${i + 1}` + link)); });
  tl.append(h("div", { class: "ruler" }));
  return [h("span", { class: "chip" }, "Aperçu"), tl];
}


// ============================================================ MUSIQUE : analyse (BPM, temps, temps forts, drops)
const MUS_TYPES = [
  ["DROP", "Drops", "#ff453a", 1],
  ["fort", "Temps forts", "#ff9f0a", 11],
  ["mesure", "Mesures", "#e5e5ea", 9],
  ["temps", "Temps", "#6f6f78", 16],
];
S.mus = null; // { info, dur, peaks, hop, on, eAll, eLow, bpm, beats, bars, hits, drops }
function readAudioFile(path) {
  // 1) Node (activé dans le manifeste)  2) lecture directe du fichier
  try {
    const req = window.cep_node && window.cep_node.require;
    if (req) { const b = req("fs").readFileSync(path); return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }
  } catch (e) { }
  return new Promise((res, rej) => {
    const clean = path.replace(/\\/g, "/").replace(/^\/+/, "");
    const url = "file:///" + clean.split("/").map((p, i) => (i === 0 && /^[A-Za-z]:$/.test(p)) ? p : encodeURIComponent(p)).join("/");
    const x = new XMLHttpRequest();
    x.open("GET", url); x.responseType = "arraybuffer";
    x.onload = () => (x.response && x.response.byteLength ? res(x.response) : rej(new Error("fichier audio illisible depuis le panneau (relance After Effects une fois après la mise à jour)")));
    x.onerror = () => rej(new Error("fichier audio illisible depuis le panneau (relance After Effects une fois après la mise à jour)"));
    x.send();
  });
}
async function decodeAudio(buf) {
  const ctx = new OfflineAudioContext(1, 1, 44100);
  return await new Promise((res, rej) => ctx.decodeAudioData(buf, res, () => rej(new Error("format audio non lu (MP3, WAV, M4A acceptés)"))));
}
async function analyzeAudio(audio) {
  const sr = audio.sampleRate, N = audio.length, chs = audio.numberOfChannels;
  const mono = new Float32Array(N);
  for (let c = 0; c < chs; c++) { const d = audio.getChannelData(c); for (let i = 0; i < N; i++) mono[i] += d[i] / chs; }
  // basses (kick) : filtre passe-bas
  const off = new OfflineAudioContext(1, N, sr), b = off.createBuffer(1, N, sr);
  b.copyToChannel(mono, 0);
  const src = off.createBufferSource(); src.buffer = b;
  const lp = off.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 140;
  src.connect(lp); lp.connect(off.destination); src.start();
  const low = (await off.startRendering()).getChannelData(0);
  const hop = 0.01, H = Math.round(sr * hop), F = Math.floor(N / H);
  const eAll = new Float32Array(F), eLow = new Float32Array(F);
  for (let f = 0; f < F; f++) {
    let a = 0, l = 0; const s0 = f * H;
    for (let i = s0; i < s0 + H; i++) { a += mono[i] * mono[i]; l += low[i] * low[i]; }
    eAll[f] = Math.sqrt(a / H); eLow[f] = Math.sqrt(l / H);
  }
  // force d'attaque (onset) : montée d'énergie, surtout dans les basses
  const on = new Float32Array(F);
  for (let f = 1; f < F; f++) {
    const dl = Math.log(eLow[f] + 1e-4) - Math.log(eLow[f - 1] + 1e-4), da = Math.log(eAll[f] + 1e-4) - Math.log(eAll[f - 1] + 1e-4);
    on[f] = Math.max(0, dl) + 0.5 * Math.max(0, da);
  }
  // puissance des impacts : montée d'énergie absolue (un gros kick sur une basse continue reste un gros impact)
  const flux = new Float32Array(F);
  for (let f = 1; f < F; f++) flux[f] = Math.max(0, eLow[f] - eLow[f - 1]) + 0.3 * Math.max(0, eAll[f] - eAll[f - 1]);
  // tempo : autocorrélation (60–200 BPM) pondérée par un a priori centré sur ~130 BPM (tempos courants des edits)
  // + harmonique : un vrai tempo se répète aussi à 2× son intervalle
  let best = 0, bestLag = 46;
  const ac = (lag) => { let r = 0; for (let i = 0; i + lag < F; i++) r += on[i] * on[i + lag]; return r; };
  const acs = {};
  for (let lag = 28; lag <= 200; lag++) acs[lag] = ac(lag);
  for (let lag = 30; lag <= 100; lag++) {
    const bpmL = 60 / (lag * hop), prior = Math.exp(-0.5 * Math.pow(Math.log2(bpmL / 130) / 0.55, 2));
    const sc = (acs[lag] + 0.5 * (acs[lag * 2] || 0)) * prior;
    if (sc > best) { best = sc; bestLag = lag; }
  }
  best = acs[bestLag];
  const y0 = acs[bestLag - 1] || best, y2 = acs[bestLag + 1] || best, den = y0 - 2 * best + y2;
  const lag = bestLag + (den ? 0.5 * (y0 - y2) / den : 0);
  let bpm = 60 / (lag * hop); // affiné plus bas
  // grille : tempo affiné au centième + phase qui tombe le plus sur les attaques
  const pk = (x) => { const k = Math.round(x); return Math.max(on[k - 1] || 0, on[k] || 0, on[k + 1] || 0); };
  let bestPh = 0, bestSc = -1, bestL = lag;
  for (let L = lag * 0.985; L <= lag * 1.015; L += 0.02) {
    for (let ph = 0; ph < L; ph += 0.5) {
      let sc = 0;
      for (let x = ph; x < F; x += L) sc += pk(x);
      if (sc > bestSc) { bestSc = sc; bestPh = ph; bestL = L; }
    }
  }
  bpm = 60 / (bestL * hop);
  // chaque temps est recalé sur l'attaque réelle la plus proche (±40 ms) pour suivre les petites variations
  let maxOnAll = 1e-6; for (let f = 0; f < F; f++) if (on[f] > maxOnAll) maxOnAll = on[f];
  const beats = [];
  for (let x = bestPh; x < F; x += bestL) {
    const k = Math.round(x); let bf = k, bv = on[k] || 0;
    for (let f = k - 4; f <= k + 4; f++) if ((on[f] || 0) > bv) { bv = on[f]; bf = f; }
    beats.push((bv > maxOnAll * 0.15 ? bf : x) * hop);
  }
  // 1er temps de mesure : la phase (sur 4) la plus chargée en basses
  let bestBar = 0, bestBarSc = -1;
  for (let k = 0; k < 4; k++) { let sc = 0; for (let i = k; i < beats.length; i += 4) sc += eLow[Math.round(beats[i] / hop)] || 0; if (sc > bestBarSc) { bestBarSc = sc; bestBar = k; } }
  const bars = beats.filter((_, i) => i % 4 === bestBar);
  // forme d'onde
  const COLS = 1600, peaks = new Float32Array(COLS);
  const per = Math.floor(N / COLS);
  for (let c = 0; c < COLS; c++) { let m = 0; for (let i = c * per; i < (c + 1) * per; i += 8) { const v = Math.abs(mono[i]); if (v > m) m = v; } peaks[c] = m; }
  return { dur: N / sr, hop, on, flux, eAll, eLow, bpm: Math.round(bpm * 10) / 10, beats, bars, peaks };
}
// temps forts et drops selon la sensibilité (sans réanalyser)
function detectEvents(m, sens) {
  const { on, eAll, eLow, hop } = m, F = on.length; // on : attaques (relatif), flux : puissance
  // temps forts : les impacts les plus puissants (pics de montée d'énergie absolue)
  const { flux } = m, hits = [];
  let maxF = 1e-9; for (let f = 0; f < F; f++) if (flux[f] > maxF) maxF = flux[f];
  const minS = 0.42 - sens * 0.035;
  let last = -1e9;
  for (let f = 3; f < F - 3; f++) {
    const v = flux[f];
    if (v < minS * maxF || (f - last) * hop < 0.14) continue;
    let isPeak = true; for (let g = f - 3; g <= f + 3; g++) if (flux[g] > v) { isPeak = false; break; }
    if (isPeak) { hits.push({ t: f * hop, s: v / maxF }); last = f; }
  }
  // drops : juste après l'instant, les basses (et le volume) sont nettement plus forts que juste avant,
  // et la suite fait partie des passages les plus forts du morceau
  const db = (x) => 20 * Math.log10(x + 1e-5);
  const cum = (e) => { const c = new Float64Array(F + 1); for (let f = 0; f < F; f++) c[f + 1] = c[f] + db(e[f]); return c; };
  const cL = cum(eLow), cA = cum(eAll), G = Math.round(2 / hop);
  const mean = (c, a0, b0) => (c[b0] - c[a0]) / Math.max(1, b0 - a0);
  const lowDb = Array.from(eLow, db).sort((x, y) => x - y), loudGate = lowDb[Math.floor(lowDb.length * 0.55)];
  const score = new Float32Array(F);
  for (let f = G; f < F - G; f++) {
    const post = mean(cL, f, f + G);
    if (post < loudGate) continue;
    score[f] = (post - mean(cL, f - G, f)) + 0.5 * (mean(cA, f, f + G) - mean(cA, f - G, f));
  }
  const thr = 9.5 - sens * 0.6, cand = [];
  for (let f = G; f < F - G; f++) if (score[f] > thr && score[f] >= score[f - 1] && score[f] >= score[f + 1]) cand.push({ f, s: score[f] });
  cand.sort((a, b) => b.s - a.s);
  const picked = [];
  for (const c of cand) { if (picked.some((d) => Math.abs(d.f - c.f) * hop < 6)) continue; picked.push(c); if (picked.length >= 8) break; }
  // moment exact : la plus forte attaque de basse à ±0,4 s, puis calage sur le temps le plus proche
  const R = Math.round(0.4 / hop);
  const dropT = picked.map((c) => {
    let bf = c.f, bv = -1;
    for (let f = Math.max(1, c.f - R); f < Math.min(F, c.f + R); f++) { const v = Math.log(eLow[f] + 1e-4) - Math.log(eLow[f - 1] + 1e-4); if (v > bv) { bv = v; bf = f; } }
    let t = bf * hop, bt = t, bd = 0.03;
    for (const b of m.beats) if (Math.abs(b - t) < bd) { bd = Math.abs(b - t); bt = b; }
    return bt;
  }).sort((a, b) => a - b);
  return { hits, drops: dropT };
}
function musEvents() {
  const m = S.mus; if (!m) return null;
  const sens = tool("musSens");
  if (!m.ev || m.ev.sens !== sens) m.ev = Object.assign(detectEvents(m, sens), { sens });
  return m.ev;
}
function audioToComp(t) { const i = S.mus.info; return i.start + t * (i.stretch / 100); }
function compToAudio(t) { const i = S.mus.info; return (t - i.start) / (i.stretch / 100); }
function musMarkerList() {
  const m = S.mus, ev = musEvents(), on = (k) => !!tool("mus_" + k), info = m.info, out = [];
  const inRange = (t) => { const ct = audioToComp(t); return ct >= info.inPoint - 0.001 && ct <= info.outPoint + 0.001; };
  if (on("DROP")) ev.drops.forEach((t, i) => inRange(t) && out.push({ t: audioToComp(t), c: `DROP ${i + 1}`, l: 1 }));
  if (on("fort")) ev.hits.forEach((x) => inRange(x.t) && !ev.drops.some((d) => Math.abs(d - x.t) < 0.1) && out.push({ t: audioToComp(x.t), c: "fort", l: 11 }));
  if (on("mesure")) m.bars.forEach((t, i) => inRange(t) && out.push({ t: audioToComp(t), c: `mesure ${i + 1}`, l: 9 }));
  if (on("temps")) m.beats.forEach((t) => inRange(t) && !m.bars.includes(t) && out.push({ t: audioToComp(t), c: "temps", l: 16 }));
  return out;
}
async function runAnalysis() {
  S.musBusy = "Lecture du son…"; render();
  try {
    const info = await call("audioInfo");
    const buf = await readAudioFile(info.path);
    S.musBusy = "Analyse du rythme…"; renderMain();
    await sleep(30);
    const audio = await decodeAudio(buf);
    const m = await analyzeAudio(audio);
    m.info = info;
    S.mus = m; S.musBusy = null;
    render();
    const ev = musEvents();
    toast(`${info.name} : ${m.bpm} BPM · ${plural(ev.drops.length, "drop")} · ${ev.hits.length} temps forts`);
  } catch (e) { S.musBusy = null; render(); toast(e.message, true); }
}
function drawWave(cv) {
  const m = S.mus, ctx = cv.getContext("2d"), W = cv.width, H = cv.height, dpr = cv._dpr || 1;
  ctx.clearRect(0, 0, W, H);
  const mid = H * 0.55, amp = H * 0.4, n = m.peaks.length;
  ctx.fillStyle = "#3b4a63";
  for (let x = 0; x < W; x++) { const p = m.peaks[Math.floor(x / W * n)] || 0, hgt = Math.max(1, p * amp); ctx.fillRect(x, mid - hgt, 1, hgt * 2); }
  const X = (t) => (t / m.dur) * W, ev = musEvents();
  const line = (t, col, top, w) => { ctx.fillStyle = col; ctx.fillRect(Math.round(X(t)), top, w * dpr, H - top); };
  if (tool("mus_temps")) m.beats.forEach((t) => line(t, "rgba(140,140,150,.35)", H * 0.78, 1));
  if (tool("mus_mesure")) m.bars.forEach((t) => line(t, "rgba(230,230,235,.55)", H * 0.62, 1));
  if (tool("mus_fort")) ev.hits.forEach((x) => line(x.t, `rgba(255,159,10,${0.35 + 0.65 * Math.min(1, x.s * 1.5)})`, H * (0.45 - 0.25 * Math.min(1, x.s)), 1));
  if (tool("mus_DROP")) ev.drops.forEach((t, i) => {
    line(t, "#ff453a", 14 * dpr, 2);
    ctx.fillStyle = "#ff453a"; ctx.font = `700 ${10 * dpr}px -apple-system, Segoe UI, sans-serif`;
    ctx.fillText(`DROP ${i + 1}`, Math.min(W - 44 * dpr, X(t) + 4 * dpr), 11 * dpr);
  });
}
function musPreview() {
  const m = S.mus;
  if (!m) return [h("div", { class: "empty" }, S.musBusy || "Importe ta musique dans la comp, puis « Analyser ».\nLithFX trouve le BPM, les temps, les temps forts et les drops.")];
  const wrap = h("div", { class: "wave" });
  const cv = h("canvas", { class: "wavecv" }), ph = h("div", { class: "wph" }), tipEl = h("div", { class: "wtip" });
  wrap.append(cv, ph, tipEl);
  const fit = () => { const dpr = window.devicePixelRatio || 1, w = wrap.clientWidth || 600; cv._dpr = dpr; cv.width = Math.round(w * dpr); cv.height = Math.round(130 * dpr); cv.style.height = "130px"; drawWave(cv); };
  requestAnimationFrame(fit);
  const tAt = (e) => { const r = cv.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * m.dur; };
  cv.addEventListener("mousemove", (e) => {
    const t = tAt(e), ct = audioToComp(t);
    const fps = m.info.fps || 25, fr = Math.round(ct * fps), sec = Math.floor(fr / fps), ff = fr % fps;
    tipEl.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}:${String(ff).padStart(2, "0")}`;
    tipEl.style.left = (e.clientX - cv.getBoundingClientRect().left) + "px"; tipEl.style.opacity = 1;
  });
  cv.addEventListener("mouseleave", () => { tipEl.style.opacity = 0; });
  cv.addEventListener("click", (e) => {
    let t = tAt(e);
    const ev = musEvents(), near = [].concat(ev.drops, ev.hits.map((x) => x.t), m.bars);
    let best = t, bd = m.dur * 0.006; near.forEach((x) => { if (Math.abs(x - t) < bd) { bd = Math.abs(x - t); best = x; } });
    call("setTime", { t: audioToComp(best) }).then((ct) => { S.status.time = ct; }).catch((er) => toast(er.message, true));
  });
  loop(() => {
    const ct = S.status.time;
    if (ct === undefined || !S.mus) { ph.style.opacity = 0; return; }
    const at = compToAudio(ct); ph.style.opacity = at >= 0 && at <= m.dur ? 1 : 0;
    ph.style.left = (at / m.dur * 100) + "%";
  });
  const ev = musEvents();
  return [h("span", { class: "chip" }, `${m.info.name} · ${m.bpm} BPM · ${plural(ev.drops.length, "drop")} · ${ev.hits.length} temps forts`), wrap];
}
function musAnalyzeView() {
  const m = S.mus;
  const legend = MUS_TYPES.map(([k, lab, col]) => row(h("span", { class: "label" }, h("span", { class: "lg", style: { background: col } }), lab,
    m ? h("span", { class: "hint" }, k === "DROP" ? `${musEvents().drops.length}` : k === "fort" ? `${musEvents().hits.length}` : k === "mesure" ? `${m.bars.length}` : `${m.beats.length}`) : null),
    sw(!!tool("mus_" + k), (v) => { setTool("mus_" + k, v); render(); })));
  const count = m ? musMarkerList().length : 0;
  return {
    title: m ? "Analyse de la musique" : "Musique",
    head: m ? [h("button", { class: "pill", onclick: runAnalysis, "data-tip": "Réanalyser le son de la comp" }, lbl("Réanalyser", "↻")),
               h("button", { class: "pill", onclick: () => run(call("clearMarkers"), (n) => n ? `${plural(n, "marqueur")} ♪ effacé${n > 1 ? "s" : ""}` : "Aucun marqueur ♪ dans la comp").catch(() => {}), "data-tip": "Efface les marqueurs ♪ de la comp" }, lbl("Effacer ♪", "✕"))] : null,
    previewKey: JSON.stringify(["mus", !!m, m && m.info.path, tool("musSens"), MUS_TYPES.map(([k]) => tool("mus_" + k)), S.musBusy]),
    keepPreview: true,
    preview: musPreview,
    body: [
      card(...legend, slider({ label: "Sensibilité (temps forts / drops)", min: 1, max: 10, step: 1, get: () => tool("musSens"), set: (n) => setTool("musSens", Math.round(n)) })),
      h("div", { class: "hint" }, "Clique sur la forme d'onde pour placer l'indicateur de temps d'After Effects (il se cale sur le repère le plus proche). Les marqueurs posés dans la comp commencent par ♪ : « ♪ DROP 1 », « ♪ fort »… Ensuite, « Placer les clips » met un clip sur chaque marqueur."),
    ],
    primary: m ? { label: `Poser ${plural(count, "marqueur")}`, disabled: !count, run: () => run(call("addMarkers", { markers: musMarkerList() }), (n) => `${plural(n, "marqueur")} ♪ posé${n > 1 ? "s" : ""} dans la comp`).catch(() => {}) }
      : { label: S.musBusy ? "Analyse…" : "Analyser la musique", disabled: !!S.musBusy || !S.status.comp, run: runAnalysis },
  };
}
function musPlaceView() {
  const types = tool("musPlaceTypes");
  return {
    title: "Placer les clips",
    previewKey: JSON.stringify(["place", types, tool("musEvery"), tool("musTrim")]),
    preview: () => {
      const tl = h("div", { class: "tl" }), every = tool("musEvery"), ticks = [6, 18, 30, 44, 58, 70, 84];
      const lane = h("div", { class: "lane" }, h("span", { class: "lname" }, "Marqueurs"), h("div", { class: "track2" }, ticks.map((x, i) => h("span", { class: "mk" + (i % every === 0 ? " on" : ""), style: { left: x + "%" } }))));
      tl.append(lane);
      const used = ticks.filter((_, i) => i % every === 0);
      used.slice(0, 4).forEach((x, i) => {
        const end = tool("musTrim") ? (used[i + 1] || 100) : Math.min(100, x + 22);
        tl.append(h("div", { class: "lane" }, h("span", { class: "lname" }, `Clip ${i + 1}`), h("div", { class: "track2" }, h("div", { class: "bar" + (i === 0 ? " blue" : ""), style: { left: x + "%", width: (end - x) + "%" } }, `Clip ${i + 1}`))));
      });
      tl.append(h("div", { class: "ruler" }));
      return [h("span", { class: "chip" }, "Aperçu"), tl];
    },
    body: [card(
      row(h("span", { class: "label" }, "Sur les marqueurs"), seg([["DROP", "Drops"], ["fort", "Temps forts"], ["mesure", "Mesures"], ["temps", "Temps"]], types, (v) => { setTool("musPlaceTypes", v); render(); })),
      slider({ label: "Un clip tous les", min: 1, max: 8, step: 1, unit: "marq.", get: () => tool("musEvery"), set: (n) => setTool("musEvery", Math.round(n)) }),
      row(h("span", { class: "label" }, "Couper au marqueur suivant"), sw(!!tool("musTrim"), (v) => setTool("musTrim", v))),
      row(h("span", { class: "label" }, "Ordre des clips"), seg([[0, "Pile (haut → bas)"], [1, "Sélection"]], tool("musOrder"), (v) => setTool("musOrder", v))),
      row(h("span", { class: "label" }, "À partir de l'indicateur de temps"), sw(!!tool("musFromCTI"), (v) => setTool("musFromCTI", v)))),
      h("div", { class: "hint" }, "Sélectionne tes clips (pas la musique) dans l'ordre voulu. Chaque clip démarre pile sur un marqueur ♪ et s'arrête au suivant. Astuce : « Mesures » + un clip toutes les 1 ou 2 mesures donne un montage calé sur le rythme ; « Drops » pour les plans forts.")],
    primary: { label: "Placer les clips", disabled: !S.status.sel, run: () => run(call("placeOnMarkers", { types: [tool("musPlaceTypes")], every: tool("musEvery"), trim: !!tool("musTrim"), order: tool("musOrder"), fromCTI: !!tool("musFromCTI") }),
      (r) => `${plural(r.placed, "clip")} placé${r.placed > 1 ? "s" : ""} sur les marqueurs` + (r.clips > r.markers ? ` (${r.clips - r.markers} sans marqueur)` : "")).catch(() => {}) },
  };
}
// ============================================================ MUSIQUE : montage auto (seulement si Clip Studio est installé)
// Kills trouvés par Clip Studio (Lapse), calés à l'image près sur l'apparition de l'entrée dans le killfeed,
// posés chacun sur un marqueur ♪ (syllabes posées à la main, trous comblés par le tempo), coupés au suivant,
// puis speed ramp Signature. Voir js/auto.js (calculs) et API.autoInfo / autoCuts / autoEdit (host.jsx).
S.auto = { cs: undefined, N: null, info: null, res: {}, dres: {}, order: {}, busy: "", err: "" };
function autoCS() {
  if (S.auto.cs !== undefined) return S.auto.cs;
  S.auto.cs = null;
  try {
    const nd = window.cep_node, req = nd && nd.require;
    if (!req || !window.LithAuto) return null;
    const N = { fs: req("fs"), path: req("path"), cp: req("child_process"), env: (nd.process && nd.process.env) || undefined };
    const cs = LithAuto.csFind(N, req("os").homedir(), set().csRoot);
    if (cs) { S.auto.N = N; S.auto.cs = cs; }
  } catch (e) { }
  return S.auto.cs;
}
const autoFps = () => (S.auto.info && S.auto.info.fps) || S.status.fps || 60;
const autoIsCut = (m) => m.comp && (m.c === "♪ syllabe" || m.c === "♪ temps");
const autoIsHand = (m) => !/^♪/.test(m.c || "");
function autoRefresh(quiet) {
  return call("autoInfo").then((r) => { S.auto.info = r; S.auto.err = ""; if (S.tab === "music" && S.sel.music === "auto") renderMain(); return r; })
    .catch((e) => { S.auto.info = null; S.auto.err = e.message; if (!quiet) toast(e.message, true); if (S.tab === "music" && S.sel.music === "auto") renderMain(); });
}
// 1) coupes : tes marqueurs (syllabes) + les temps de la musique là où la voix se tait
async function autoPrepareCuts() {
  try {
    const info = await autoRefresh();
    if (!info) return;
    // par défaut : uniquement tes marqueurs (montage épuré) ; le tempo ne sert que si « Combler » est activé
    let syl = info.markers.filter(autoIsHand).map((m) => ({ t: m.t })), cuts;
    if (tool("autoFill")) {
      if (!S.mus) { S.auto.busy = "Analyse de la musique…"; renderMain(); await runAnalysis(); S.sel.music = "auto"; }
      S.auto.busy = ""; if (!S.mus) { renderMain(); return; }
      const mi = S.mus.info, inMusic = (t) => t >= mi.inPoint - 1e-3 && t <= mi.outPoint + 1e-3;
      syl = syl.filter((m) => inMusic(m.t));
      cuts = LithAuto.cutPoints(syl, S.mus.beats.map(audioToComp).filter(inMusic), { gapBeats: 1.25 });
    } else cuts = syl.map((x) => ({ t: x.t, k: "syllabe" }));
    if (!cuts.length) { renderMain(); toast("Aucune coupe : pose tes marqueurs (touche * pendant la lecture) là où tu veux couper", true); return; }
    const n = await call("autoCuts", { cuts });
    await autoRefresh(true);
    const ns = cuts.filter((c) => c.k === "syllabe").length;
    toast(`${plural(n, "coupe")} ♪ : ${plural(ns, "syllabe")} + ${n - ns} sur le tempo`);
  } catch (e) { S.auto.busy = ""; renderMain(); toast(e.message, true); }
}
// Source des clips : tes dossiers triés (un sous-dossier par catégorie : flick, kunai, dash…) ou ta sélection.
const AUTO_VIDEO = /\.(mp4|mov|mkv|avi)$/i;
const autoDirMode = () => tool("autoSrc") !== "sel";
function autoRoot() {
  const N = S.auto.N; if (!N) return "";
  const d = tool("autoDir"); if (d) return d;
  const guess = "D:\\Valorant\\clips crop\\300 fps";
  try { return N.fs.statSync(guess).isDirectory() ? guess : ""; } catch (e) { return ""; }
}
function autoCats() {
  const N = S.auto.N, root = autoRoot(); if (!N || !root) return [];
  try {
    return N.fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())
      .map((d) => ({ name: d.name, n: N.fs.readdirSync(N.path.join(root, d.name)).filter((f) => AUTO_VIDEO.test(f)).length }))
      .filter((c) => c.n > 0).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  } catch (e) { return []; }
}
function autoCat(cats) { const c = tool("autoCat"); return cats.some((x) => x.name === c) ? c : (cats[0] ? cats[0].name : ""); }
// fichiers de la catégorie dans l'ordre du montage : chronologique (nom = date), ou mélangé une fois par session
function autoFiles(cat) {
  const N = S.auto.N, dir = N.path.join(autoRoot(), cat);
  let f = []; try { f = N.fs.readdirSync(dir).filter((x) => AUTO_VIDEO.test(x)).sort().map((x) => N.path.join(dir, x)); } catch (e) { }
  if (tool("autoShuffle")) {
    const key = dir + "|" + f.length;
    if (!S.auto.order[key]) { const o = f.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } S.auto.order[key] = o; }
    return S.auto.order[key];
  }
  return f;
}
const autoKeep = (r) => { let ks = r.kills.filter((k) => k.exact || tool("autoApprox")); return tool("autoAll") ? ks : ks.slice(0, 1); };
// dossier : analyse les clips un par un, juste assez pour remplir les marqueurs de coupe libres
async function autoFindKillsDir() {
  const cs = autoCS(), N = S.auto.N;
  const info = await autoRefresh(); if (!info) return;
  const cats = autoCats(), cat = autoCat(cats);
  if (!cat) { toast("Choisis le dossier qui contient tes catégories (flick, kunai…)", true); return; }
  const from = tool("autoFromCTI") ? info.time - 1e-3 : -1;
  const need = info.markers.filter(autoIsCut).filter((m) => m.t > from).length;
  if (!need) { toast("Prépare d'abord les coupes (étape 1) : il faut un marqueur par plan", true); return; }
  if (N.ffmpeg === undefined) N.ffmpeg = LithAuto.findFfmpeg(N);
  const cache = LithAuto.csReadCache(N, cs), excl = LithAuto.csExclus(N, cs), files = autoFiles(cat);
  let got = 0, i = 0;
  for (const f of files) {
    if (got >= need) break;
    i++;
    let r = S.auto.dres[f];
    if (!r) {
      r = S.auto.dres[f] = { name: N.path.basename(f), file: f, kills: [], why: "", from: "" };
      const ex = LithAuto.operatorReason(N, cs, f, excl);
      if (ex) r.why = "exclu : " + ex;
      else try {
        S.auto.busy = `Kills : clip ${i}/${files.length} (${got}/${need} plans) · ${r.name.slice(0, 34)}`; renderMain();
        const a = await LithAuto.csAnalyse(N, cs, f, cache);
        r.from = a.from; r.srcDur = a.duration;
        r.kills = (await LithAuto.preciseKills(N, f, a, info.fps)).map((k) => ({ t: k.t, src: k.t, lapse: k.lapse, exact: k.exact }));
        if (!r.kills.length) r.why = "aucun kill trouvé par Clip Studio";
      } catch (e) { r.why = e.message; }
    }
    if (!r.why) got += autoKeep(r).length;
  }
  S.auto.busy = ""; renderMain();
  toast(got >= need ? `${plural(need, "plan")} prêt${need > 1 ? "s" : ""} (${cat})` : `Seulement ${plural(got, "kill")} trouvé${got > 1 ? "s" : ""} dans « ${cat} » pour ${plural(need, "coupe")}`, got < need);
}
// 2) kills : Clip Studio (cache ou analyse), puis image exacte dans le killfeed
async function autoFindKills() {
  const cs = autoCS(), N = S.auto.N;
  if (!cs) return;
  if (autoDirMode()) return autoFindKillsDir();
  const info = await autoRefresh();
  if (!info) return;
  if (!info.clips.length) { toast("Sélectionne tes clips dans la timeline", true); return; }
  if (N.ffmpeg === undefined) N.ffmpeg = LithAuto.findFfmpeg(N);
  const cache = LithAuto.csReadCache(N, cs), excl = LithAuto.csExclus(N, cs), fps = info.fps;
  let i = 0;
  for (const c of info.clips) {
    i++;
    const r = { name: c.name, idx: c.idx, kills: [], why: c.why || "", from: "" };
    S.auto.res[c.idx] = r;
    if (!r.why) r.why = LithAuto.operatorReason(N, cs, c.file, excl) ? "exclu : " + LithAuto.operatorReason(N, cs, c.file, excl) : "";
    if (r.why) continue;
    try {
      S.auto.busy = `Kills ${i}/${info.clips.length} : ${c.name.slice(0, 40)}`; renderMain();
      const a = await LithAuto.csAnalyse(N, cs, c.file, cache);
      r.from = a.from;
      const ks = await LithAuto.preciseKills(N, c.file, a, fps);
      r.kills = ks.map((k) => ({ t: k.t, src: LithAuto.fileToSource(k.t, c), lapse: k.lapse, exact: k.exact }));
      r.srcDur = c.srcDur; r.srcFps = c.fps; r.file = c.file;
      if (!r.kills.length) r.why = "aucun kill trouvé par Clip Studio";
    } catch (e) { r.why = e.message; }
  }
  S.auto.busy = ""; renderMain();
  const all = info.clips.map((c) => S.auto.res[c.idx]), nk = all.reduce((s, r) => s + r.kills.filter((k) => k.exact).length, 0);
  const na = all.reduce((s, r) => s + r.kills.filter((k) => !k.exact).length, 0);
  toast(`${plural(nk, "kill")} calé${nk > 1 ? "s" : ""} à l'image` + (na ? ` · ${na} à vérifier` : "") + (all.some((r) => r.why) ? ` · ${all.filter((r) => r.why).length} clip(s) sans kill` : ""));
}
// plan : les clips sélectionnés (ordre de la pile), un plan par kill retenu, sur les marqueurs de coupe
function autoPlan() {
  const info = S.auto.info; if (!info) return null;
  const marks = info.markers.filter(autoIsCut).map((m) => m.t);
  const kills = [];
  if (autoDirMode()) {
    const cat = autoCat(autoCats());
    (cat ? autoFiles(cat) : []).forEach((f) => {
      const r = S.auto.dres[f]; if (!r || r.why) return;
      autoKeep(r).forEach((k, j) => kills.push({ id: f + ":" + j, file: f, name: r.name, kill: k.src, srcDur: r.srcDur, exact: k.exact }));
    });
  } else info.clips.forEach((c) => {
    const r = S.auto.res[c.idx]; if (!r || r.why || r.file !== c.file) return;
    autoKeep(r).forEach((k, j) => kills.push({ id: c.idx + ":" + j, idx: c.idx, name: c.name, kill: k.src, srcDur: c.srcDur, srcFps: c.fps, exact: k.exact }));
  });
  const p = LithAuto.planEdit(kills, marks, info.fps, { from: tool("autoFromCTI") ? info.time : null, minFrames: 6 });
  const byId = {}; kills.forEach((k) => { byId[k.id] = k; });
  const seen = {};
  p.items = p.clips.map((x) => {
    const k = byId[x.id];
    if (k.file) return { file: k.file, kill: k.kill, start: x.start, end: x.end, name: k.name };
    const dup = !!seen[k.idx]; seen[k.idx] = true; return { idx: k.idx, kill: k.kill, start: x.start, end: x.end, dup, srcFps: k.srcFps, name: k.name };
  });
  p.marks = marks; p.kills = kills;
  return p;
}
async function autoMontage() {
  const info = await autoRefresh(); if (!info) return;
  const p = autoPlan();
  if (!p.marks.length) { toast("Prépare d'abord les coupes (étape 1)", true); return; }
  if (!p.items.length) { toast(p.kills.length ? "Aucun plan possible : " + (p.skipped[0] ? p.skipped[0].why : "pas assez de marqueurs") : "Trouve d'abord les kills (étape 2)", true); return; }
  const P = RAMP_PRESETS.sig, ramp = tool("autoRamp") ? { fwSpeed: P.fw, rwPct: P.rwPct, rwSpeed: P.rw, minFrames: tool("rampMin") } : null;
  try {
    const r = await run(call("autoEdit", { items: p.items, ramp, fill: !!tool("autoFill2"), bin: "Montage auto · " + (autoDirMode() ? autoCat(autoCats()) : "clips") }));
    S.auto.res = {}; // les calques ont bougé : on repart de zéro pour la prochaine sélection (les kills des dossiers restent en mémoire)
    await autoRefresh(true);
    const sk = (r.skipped || []).concat(p.skipped.map((x) => ({ name: x.id, why: x.why })));
    toast(`${plural(r.done, "plan")} monté${r.done > 1 ? "s" : ""}` + (ramp ? ` · speed ramp sur ${r.ramped}` : "") + (sk.length ? ` · ${sk.length} ignoré(s) : ${sk[0].why}` : ""), !r.done);
  } catch (e) { }
}
function autoPreview() {
  const info = S.auto.info;
  if (S.auto.busy) return [h("div", { class: "empty" }, S.auto.busy)];
  if (!info) return [h("div", { class: "empty" }, S.auto.err || "Lecture de la comp…")];
  const p = autoPlan(), marks = p.marks, items = p.items;
  if (!marks.length && !items.length) return [h("div", { class: "empty" }, "1. Pose tes marqueurs et prépare les coupes  ·  2. Choisis la catégorie et trouve les kills  ·  3. Monte.\nL'aperçu du montage s'affiche ici.")];
  const t0 = Math.min(...marks.concat(items.map((x) => x.start))), t1 = Math.max(...marks.concat(items.map((x) => x.end)));
  const span = Math.max(0.5, Math.min(t1 - t0, 12)), X = (t) => ((t - t0) / span * 100);
  const cuts = info.markers.filter(autoIsCut).filter((m) => m.t <= t0 + span);
  const tl = h("div", { class: "tl" });
  tl.append(h("div", { class: "lane" }, h("span", { class: "lname" }, "Coupes ♪"), h("div", { class: "track2" },
    cuts.map((m) => h("span", { class: "mk" + (m.c === "♪ syllabe" ? " on" : ""), style: { left: X(m.t) + "%" } })))));
  items.filter((x) => x.start <= t0 + span).slice(0, 6).forEach((x, i) => tl.append(h("div", { class: "lane" }, h("span", { class: "lname" }, `Plan ${i + 1}`),
    h("div", { class: "track2" }, h("div", { class: "bar" + (i === 0 ? " blue" : ""), style: { left: X(x.start) + "%", width: Math.max(1, X(x.end) - X(x.start)) + "%" }, title: x.name }, `${Math.round((x.end - x.start) * info.fps)} im.`)))));
  tl.append(h("div", { class: "ruler" }));
  const ns = info.markers.filter((m) => m.c === "♪ syllabe").length;
  return [h("span", { class: "chip" }, `${plural(items.length, "plan")} · ${ns} syllabes (rouge) · ${marks.length - ns} temps · kill sur chaque coupe`), tl];
}
function autoView() {
  const cs = autoCS(), info = S.auto.info;
  if (!info && !S.auto.err && !S.auto.busy && !S.auto.loading) { S.auto.loading = true; autoRefresh(true).then(() => { S.auto.loading = false; }); }
  const hand = info ? info.markers.filter(autoIsHand).length : 0, cutsN = info ? info.markers.filter(autoIsCut).length : 0;
  const clips = info ? info.clips : [], dirMode = autoDirMode();
  const cats = dirMode ? autoCats() : [], cat = dirMode ? autoCat(cats) : "", root = dirMode ? autoRoot() : "";
  const list = h("div", { class: "autolist" });
  const killTxt = (r) => { const ex = r.kills.filter((k) => k.exact).length, ap = r.kills.length - ex;
    return `${plural(ex, "kill")} à l'image` + (ap ? ` · ${ap} à vérifier ⚠` : "") + " · " + r.kills.map((k) => (k.exact ? "" : "⚠") + k.src.toFixed(2) + " s").join(", "); };
  if (dirMode) {
    const done = cat ? autoFiles(cat).filter((f) => S.auto.dres[f]) : [];
    done.forEach((f) => { const r = S.auto.dres[f], ok = !r.why && r.kills.some((k) => k.exact);
      list.append(h("div", { class: "autorow" + (ok ? " ok" : " warn") }, h("span", { class: "n" }, r.name), h("span", { class: "s" }, r.why || killTxt(r)))); });
    if (!done.length) list.append(h("div", { class: "hint" }, !root ? "Choisis le dossier qui contient tes catégories." : cat ? `« Trouver les kills » analyse les clips de « ${cat} » un par un, juste assez pour remplir tes coupes (20 à 35 s par clip la première fois, ensuite c'est instantané).` : "Aucun sous-dossier avec des vidéos ici."));
  } else clips.forEach((c) => {
    const r = S.auto.res[c.idx], ok = r && !r.why && r.file === c.file;
    const ex = ok ? r.kills.filter((k) => k.exact).length : 0, ap = ok ? r.kills.length - ex : 0;
    const st = !r ? (c.why || "pas encore cherché") : r.why ? r.why
      : `${plural(ex, "kill")} à l'image` + (ap ? ` · ${ap} à vérifier ⚠` : "") + " · " + r.kills.map((k) => (k.exact ? "" : "⚠") + k.src.toFixed(2) + " s").join(", ");
    list.append(h("div", { class: "autorow" + (ok && ex ? " ok" : r && (r.why || !ex) ? " warn" : "") }, h("span", { class: "n" }, c.name), h("span", { class: "s" }, st)));
  });
  if (!dirMode && !clips.length) list.append(h("div", { class: "hint" }, "Sélectionne tes clips dans la timeline (dans l'ordre de la pile : le clip du haut passe en premier), puis « Relire »."));
  const p = info ? autoPlan() : null;
  return {
    title: "Montage auto",
    head: [h("button", { class: "pill", onclick: () => autoRefresh(), "data-tip": "Relire la sélection et les marqueurs de la comp" }, lbl("Relire", "↻"))],
    previewKey: JSON.stringify(["auto", S.auto.busy, info && info.markers.length, info && info.clips.map((c) => c.idx), Object.keys(S.auto.res).length, Object.keys(S.auto.dres).length, tool("autoSrc"), tool("autoCat"), tool("autoShuffle"), tool("autoApprox"), tool("autoAll"), tool("autoFromCTI"), info && info.time]),
    preview: autoPreview,
    body: [
      card(row(h("span", { class: "label" }, h("b", null, "1. Coupes"), h("span", { class: "hint" }, ` · ${plural(hand, "marqueur")} de syllabe · ${plural(cutsN, "coupe")} ♪`)),
               h("button", { class: "btn ghost", disabled: !!S.auto.busy || !S.status.comp, onclick: autoPrepareCuts }, lbl("Préparer les coupes", "Coupes"))),
           row(h("span", { class: "label" }, "Combler les silences avec le tempo"), sw(!!tool("autoFill"), (v) => setTool("autoFill", v))),
           h("div", { class: "hint" }, "Pose un marqueur là où tu veux chaque coupe : pendant la lecture (barre d'espace), appuie sur * du pavé numérique sur la syllabe choisie. Un marqueur = une coupe = un kill : 4 marqueurs, 4 plans. Les marqueurs de l'analyse musicale (♪ DROP, ♪ fort…) ne sont jamais utilisés. « Combler » (désactivé par défaut) ajoute en plus une coupe sur chaque temps de la musique là où tu n'as rien posé : beaucoup plus de coupes.")),
      card(row(h("span", { class: "label" }, h("b", null, "2. Clips et kills")),
               h("button", { class: "btn ghost", disabled: !!S.auto.busy || (dirMode ? !cat : !clips.length), onclick: autoFindKills }, lbl("Trouver les kills", "Kills"))),
           row(h("span", { class: "label" }, "Clips"), seg([["dir", "Dossier trié"], ["sel", "Ma sélection"]], dirMode ? "dir" : "sel", (v) => { setTool("autoSrc", v); renderMain(); })),
           dirMode ? row(h("span", { class: "label" }, "Dossier"), h("button", { class: "pill sm", "data-tip": root || "", onclick: () => call("pickClipFolder", { folder: root }).then((d) => { if (d) { setTool("autoDir", d); setTool("autoCat", ""); renderMain(); } }).catch((e) => toast(e.message, true)) }, root ? root.split(/[\\/]/).slice(-2).join("\\") : "Choisir…")) : null,
           dirMode && cats.length ? h("div", { class: "row wrap autocats" }, h("span", { class: "label" }, "Catégorie"), seg(cats.map((c) => [c.name, `${c.name} (${c.n})`]), cat, (v) => { setTool("autoCat", v); renderMain(); })) : null,
           dirMode ? row(h("span", { class: "label" }, "Ordre des clips au hasard (sinon chronologique)"), sw(!!tool("autoShuffle"), (v) => { setTool("autoShuffle", v); S.auto.order = {}; renderMain(); })) : null,
           list,
           row(h("span", { class: "label" }, "Un plan par kill (sinon le 1er kill du clip)"), sw(!!tool("autoAll"), (v) => { setTool("autoAll", v); renderMain(); })),
           row(h("span", { class: "label" }, "Utiliser aussi les kills à vérifier ⚠"), sw(!!tool("autoApprox"), (v) => { setTool("autoApprox", v); renderMain(); })),
           h("div", { class: "hint" }, "Tes catégories = les sous-dossiers (flick, kunai, dash…) : LithFX ne monte que les clips que tu as triés. Clip Studio donne l'instant du kill à 0,1 s près ; LithFX retrouve ensuite l'image exacte où ton entrée apparaît dans le killfeed. ⚠ = entrée pas retrouvée (instant de Clip Studio moins 5 images) : pas utilisé sauf si tu l'actives. Les clips de la liste d'exclusion de Clip Studio (Operator) sont ignorés.")),
      card(row(h("span", { class: "label" }, h("b", null, "3. Monter"))),
           row(h("span", { class: "label" }, "Speed ramp Signature (aller, arrêt, retour)"), sw(!!tool("autoRamp"), (v) => setTool("autoRamp", v))),
           row(h("span", { class: "label" }, "Clips en plein écran (comme Ctrl+Alt+F)"), sw(!!tool("autoFill2"), (v) => setTool("autoFill2", v))),
           row(h("span", { class: "label" }, "À partir de l'indicateur de temps"), sw(!!tool("autoFromCTI"), (v) => { setTool("autoFromCTI", v); renderMain(); })),
           h("div", { class: "hint" }, "Chaque kill tombe pile sur un marqueur ♪ (image du kill = image de la coupe) et le plan s'arrête au marqueur suivant. Un clip à plusieurs kills est dupliqué (un plan par kill). Si la vidéo après le kill est trop courte, le plan s'arrête plus tôt. Un seul Ctrl+Z annule tout.")),
    ],
    primary: { label: S.auto.busy ? "Patiente…" : p && p.items.length ? `Monter ${plural(p.items.length, "plan")}` : "Monter", disabled: !!S.auto.busy || !p || !p.items.length, run: autoMontage },
  };
}
// ============================================================ MUSIQUE : bibliothèque de sons (dossier → comp en un clic)
S.snd = { folder: "", files: null, sel: "", seen: 0, busy: false, err: "" };
let sndAudio = null, sndPlaying = "";
function sndAgo(t) {
  const d = (Date.now() - t) / 1000;
  if (d < 60) return "à l'instant"; if (d < 3600) return `il y a ${Math.round(d / 60)} min`;
  if (d < 86400) return `il y a ${Math.round(d / 3600)} h`; if (d < 86400 * 30) return `il y a ${Math.round(d / 86400)} j`;
  return new Date(t).toLocaleDateString("fr-FR");
}
function sndLoad(quiet) {
  return call("listSounds", { folder: tool("sndFolder") }).then((r) => {
    const before = S.snd.files ? S.snd.files.map((f) => f.path + f.t).join("|") : null, after = r.files.map((f) => f.path + f.t).join("|");
    if (!S.snd.seen) S.snd.seen = r.files.length ? r.files[0].t : Date.now();
    const prevTop = S.snd.files && S.snd.files.length ? S.snd.files[0].t : 0;
    if (S.snd.files && r.files.length && r.files[0].t > prevTop) S.snd.sel = r.files[0].path; // nouveau téléchargement → sélectionné
    S.snd.folder = r.folder; S.snd.files = r.files; S.snd.err = "";
    if (!S.snd.sel && r.files.length) S.snd.sel = r.files[0].path;
    if (before !== after && S.tab === "music" && S.sel.music === "lib" && !editingInPanel()) renderMain();
  }).catch((e) => { S.snd.err = e.message; S.snd.files = S.snd.files || []; if (!quiet) renderMain(); });
}
function sndPlay(f) {
  try {
    if (sndAudio) { sndAudio.pause(); sndAudio = null; }
    if (sndPlaying === f.path) { sndPlaying = ""; renderMain(); return; }
    const clean = f.path.replace(/\\/g, "/").replace(/^\/+/, "");
    sndAudio = new Audio("file:///" + clean.split("/").map((p, i) => (i === 0 && /^[A-Za-z]:$/.test(p)) ? p : encodeURIComponent(p)).join("/"));
    sndAudio.volume = 0.8; sndAudio.onended = () => { sndPlaying = ""; renderMain(); };
    sndAudio.play().catch(() => toast("Écoute impossible pour ce fichier", true));
    sndPlaying = f.path; renderMain();
  } catch (e) { toast("Écoute impossible pour ce fichier", true); }
}
async function sndImport(path) {
  const f = (S.snd.files || []).find((x) => x.path === path);
  if (!f) return;
  if (sndAudio) { sndAudio.pause(); sndAudio = null; sndPlaying = ""; }
  S.snd.busy = true; renderMain();
  try {
    const r = await call("importSound", { path, atCTI: !!tool("sndAtCTI") });
    S.snd.busy = false; S.snd.seen = Math.max(S.snd.seen, f.t);
    toast(`${r.name} ajouté à la comp`);
    pollNow();
    if (tool("sndAnalyze")) { S.sel.music = "analyze"; S.mus = null; render(); await runAnalysis(); } else renderMain();
  } catch (e) { S.snd.busy = false; renderMain(); toast(e.message, true); }
}
function musLibView() {
  if (S.snd.files === null) { sndLoad(); }
  const files = S.snd.files || [], selF = files.find((x) => x.path === S.snd.sel);
  const folderName = S.snd.folder ? S.snd.folder.split(/[\\/]/).filter(Boolean).pop() : "…";
  const list = h("div", { class: "sndlist" });
  if (S.snd.err) list.append(h("div", { class: "empty" }, S.snd.err));
  else if (S.snd.files && !files.length) list.append(h("div", { class: "empty" }, `Aucun son (MP3, WAV, M4A…) dans « ${folderName} ».`));
  files.forEach((f) => {
    const isNew = f.t > S.snd.seen, playing = sndPlaying === f.path;
    const el = h("div", { class: "snd" + (f.path === S.snd.sel ? " on" : ""), title: f.path,
      onclick: () => { S.snd.sel = f.path; renderMain(); }, ondblclick: () => sndImport(f.path) },
      h("button", { class: "sndplay" + (playing ? " on" : ""), "data-tip": playing ? "Arrêter" : "Écouter", onclick: (e) => { e.stopPropagation(); sndPlay(f); } }, playing ? "■" : "▶"),
      h("div", { class: "sndtxt" }, h("div", { class: "t" }, f.name.replace(/\.[^.]+$/, "")),
        h("div", { class: "s" }, (isNew ? "Nouveau · " : "") + sndAgo(f.t) + " · " + f.name.split(".").pop().toUpperCase() + " · " + (f.size / 1048576).toFixed(1) + " Mo")),
      isNew ? h("span", { class: "sndnew" }) : null);
    list.append(el);
  });
  return {
    title: "Mes sons",
    head: [h("button", { class: "pill", onclick: () => sndLoad(), "data-tip": "Actualiser la liste" }, lbl("Actualiser", "↻")),
           h("button", { class: "pill", "data-tip": S.snd.folder || "", onclick: () => call("pickSoundFolder", { folder: S.snd.folder }).then((d) => { if (d) { setTool("sndFolder", d); S.snd = { folder: d, files: null, sel: "", seen: 0, busy: false, err: "" }; renderMain(); } }).catch((e) => toast(e.message, true)) }, lbl(`Dossier : ${folderName}`, "Dossier"))],
    body: [
      card(row(h("span", { class: "label" }, "Placer à l'indicateur de temps (sinon à 0)"), sw(!!tool("sndAtCTI"), (v) => setTool("sndAtCTI", v))),
           row(h("span", { class: "label" }, "Analyser tout de suite (drops, BPM)"), sw(!!tool("sndAnalyze"), (v) => setTool("sndAnalyze", v)))),
      list,
      h("div", { class: "hint" }, "Les sons les plus récents sont en haut, et la liste se met à jour toute seule : un son que tu viens de télécharger apparaît avec un point « Nouveau ». Double-clic ou bouton en bas : le son est importé (rangé dans le chutier « Sons »), posé tout en bas de la comp, puis analysé."),
    ],
    primary: { label: S.snd.busy ? "Import…" : selF ? `Mettre dans la comp` : "Choisis un son", disabled: !selF || S.snd.busy || !S.status.comp, run: () => sndImport(S.snd.sel) },
  };
}
setInterval(() => { if (S.tab === "music" && S.sel.music === "lib" && S.snd.files && panelActive() && !S.snd.busy) sndLoad(true); }, 3000);

VIEWS.music = {
  head: "Musique",
  count: () => (autoCS() ? 4 : 3),
  search: false,
  list() {
    return [group("Musique"),
      item({ t: "Mes sons", s: "Ton dossier de sons → la comp en un clic", on: S.sel.music === "lib", onclick: () => { S.sel.music = "lib"; render(); } }),
      item({ t: "Analyse et marqueurs", s: S.mus ? `${S.mus.bpm} BPM · ${plural(musEvents().drops.length, "drop")}` : "Drops, temps forts, BPM", on: S.sel.music === "analyze", onclick: () => { S.sel.music = "analyze"; render(); } }),
      item({ t: "Placer les clips", s: "Un clip par marqueur, coupé au suivant", on: S.sel.music === "place", onclick: () => { S.sel.music = "place"; render(); } }),
      autoCS() ? item({ t: "Montage auto", s: "Kills de Clip Studio calés sur tes coupes", on: S.sel.music === "auto", onclick: () => { S.sel.music = "auto"; S.auto.info = null; S.auto.err = ""; render(); } }) : null].filter(Boolean);
  },
  main() { return S.sel.music === "auto" && autoCS() ? autoView() : S.sel.music === "place" ? musPlaceView() : S.sel.music === "lib" ? musLibView() : musAnalyzeView(); },
};

// ============================================================ mises à jour (GitHub)
const UPD_BRANCH = "main", UPD_DIR = "LithFX", DEFAULT_REPO = "linor240/lithfx";
const updRepo = () => (set().updateRepo || DEFAULT_REPO).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function cmpVer(a, b) {
  const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}
function normRepo(v) {
  v = (v || "").trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/, "").replace(/\/+$/, "");
  if (v && !v.includes("/")) v += "/lithfx";
  return /^[\w.-]+\/[\w.-]+$/.test(v) ? v : null;
}
async function resolveRef(repo) {
  // le dernier commit exact évite le cache de GitHub (sinon une mise à jour peut mettre ~5 min à apparaître)
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/commits/${UPD_BRANCH}`, { cache: "no-store", headers: { Accept: "application/vnd.github+json" } });
    if (r.ok) { const j = await r.json(); if (j && j.sha) return j.sha; }
  } catch (e) { }
  return UPD_BRANCH;
}
async function fetchText(repo, ref, path) {
  const url = `https://raw.githubusercontent.com/${repo}/${ref}/${encodeURI(path)}` + (ref.length === 40 ? "" : `?t=${Date.now()}`);
  let r;
  try { r = await fetch(url, { cache: "no-store" }); } catch (e) { throw new Error("pas de connexion à GitHub"); }
  if (r.status === 404) throw new Error(`introuvable sur GitHub (${path}) — le dépôt est-il public ?`);
  if (!r.ok) throw new Error(`GitHub a répondu ${r.status} pour ${path}`);
  return r.text();
}
async function checkUpdate(repo) {
  const ref = await resolveRef(repo);
  let info;
  try { info = JSON.parse(await fetchText(repo, ref, "version.json")); } catch (e) { if (e instanceof SyntaxError) throw new Error("version.json illisible"); throw e; }
  return { info, ref, repo, newer: cmpVer(info.version, VERSION) > 0 };
}
async function installUpdate(u) {
  const ext = extensionPath();
  if (!ext) throw new Error("dossier de l'extension inconnu");
  const files = [];
  for (const p of u.info.files) {
    const c = await fetchText(u.repo, u.ref, `${UPD_DIR}/${p}`);
    if (!c || c.length < 20) throw new Error(`fichier vide : ${p}`);
    files.push({ p, c });
  }
  await call("writeFiles", { base: ext, files });
  try { localStorage.setItem("lithfx.updated", JSON.stringify({ v: u.info.version, notes: u.info.notes || [], restart: !!u.info.restart })); } catch (e) { }
}
async function askRepo() {
  const v = await modal({ title: "Source des mises à jour",
    text: "Ton dépôt GitHub public qui contient LithFX, sous la forme pseudo/lithfx (ou juste ton pseudo).",
    input: updRepo() || "", okLabel: "Enregistrer" });
  if (v === null) return null;
  const repo = normRepo(v);
  if (!repo) { toast("Format attendu : pseudo/lithfx", true); return null; }
  set().updateRepo = repo; persist(); await sleep(300);
  return repo;
}
let updBusy = false;
async function reloadWithUpdate() {
  if (updBusy) return; updBusy = true;
  const btn = $("#qReload"); btn.classList.add("busy");
  let repo = updRepo();
  if (!repo) repo = await askRepo();
  if (repo) {
    try {
      toast("Recherche de mises à jour…");
      const u = await checkUpdate(repo);
      if (u.newer) {
        toast(`Installation de LithFX ${u.info.version}…`);
        await installUpdate(u);
      } else {
        try { sessionStorage.setItem("lithfx.uptodate", "1"); } catch (e) { }
      }
    } catch (e) {
      toast("Mise à jour impossible : " + e.message + ". Rechargement local.", true);
      await sleep(1800);
    }
  }
  btn.classList.add("spin");
  setTimeout(() => location.reload(), 250);
}
async function silentCheck() {
  const repo = updRepo();
  if (!repo) return;
  try {
    const u = await checkUpdate(repo);
    S.update = u.newer ? u.info : null;
    const btn = $("#qReload");
    btn.classList.toggle("badge", !!u.newer);
    btn.setAttribute("data-tip", u.newer ? `LithFX ${u.info.version} disponible — clique pour l'installer` : "Recharger (vérifie les mises à jour)");
    if (S.tab === "tools" && S.sel.tools === "update") render();
  } catch (e) { }
}
function afterUpdateNotice() {
  try {
    const raw = localStorage.getItem("lithfx.updated");
    if (raw) {
      localStorage.removeItem("lithfx.updated");
      const u = JSON.parse(raw);
      modal({ title: `LithFX ${u.v} installé ✓`, text: (u.notes && u.notes.length ? "Nouveautés :\n• " + u.notes.join("\n• ") : "La mise à jour est installée.")
        + (u.restart ? "\n\nCette version modifie la configuration de l'extension : relance After Effects une fois." : ""), okLabel: "Super" });
      return;
    }
    if (sessionStorage.getItem("lithfx.uptodate")) { sessionStorage.removeItem("lithfx.uptodate"); setTimeout(() => toast(`Tu as la dernière version (${VERSION})`), 400); }
  } catch (e) { }
}
function updateView() {
  const repo = updRepo(), up = S.update;
  return {
    title: "Mises à jour",
    previewKey: JSON.stringify([repo, up && up.version]),
    preview: () => [h("span", { class: "chip" }, "LithFX"), h("div", { class: "upd" },
      h("div", { class: "big" }, VERSION), h("div", { class: "hint" }, up ? `Nouvelle version disponible : ${up.version}` : (repo ? "Version installée" : "Mises à jour automatiques non configurées")))],
    body: [card(
      row(h("span", { class: "label" }, "Dépôt GitHub"), h("code", { class: "bez" }, repo || "non configuré")),
      row(h("span", { class: "hint" }, "Le bouton Recharger (en haut à droite) vérifie ce dépôt, installe la nouvelle version et rafraîchit le panneau."),
        h("button", { class: "pill", onclick: async () => { if (await askRepo()) silentCheck().then(render); } }, "Modifier"))),
      up && up.notes && up.notes.length ? card(h("span", { class: "label" }, `Nouveautés de la ${up.version}`), h("ul", { class: "notes" }, up.notes.map((n) => h("li", null, n)))) : null],
    primary: { label: up ? `Installer la ${up.version}` : "Vérifier et recharger", run: reloadWithUpdate },
  };
}

// ============================================================ premier lancement + vérification
S.setup = null;
const TOUR = [
  [ICON.move, "Propriétés", "Position, échelle, rotation, opacité + actions rapides (centrer, 3D, shy…)"],
  ['<span class="aa">Aa</span>', "Texte", "Style (police, couleurs, contour) et animations d'entrée / sortie"],
  [ICON.curve, "Graphes", "Courbes de vitesse à appliquer sur tes images clés"],
  [ICON.sparkle, "Effets", "Recherche instantanée dans tous les effets, ★ pour les favoris"],
  [ICON.star, "Presets", "Tous tes favoris : effets, .ffx, styles, animations, courbes"],
  [ICON.music, "Musique", "Trouve les drops et temps forts, pose les marqueurs, place tes clips dessus"],
  [ICON.timeline, "Outils", "Calque d'effets ou nul calé sur le calque, enchaîner les clips"],
];
async function checkSetup() {
  try { S.setup = await call("checkSetup"); } catch (e) { S.setup = null; }
  renderSetupBanner();
  return S.setup;
}
function renderSetupBanner() {
  const old = $("#setupBanner"); if (old) old.remove();
  if (!S.setup || S.setup.canWrite) return;
  const b = h("div", { id: "setupBanner", class: "banner" },
    h("span", null, "LithFX ne peut pas enregistrer de fichiers : presets et mises à jour bloqués."),
    h("button", { class: "pill sm", onclick: () => showOnboarding(1) }, "Corriger"));
  $(".main").prepend(b);
}
function checkRow(ok, title, okText, koText, extra) {
  return h("div", { class: "chk " + (ok === null ? "wait" : ok ? "ok" : "ko") },
    h("span", { class: "chk-ic" }, ok === null ? "…" : ok ? "✓" : "!"),
    h("div", { class: "chk-t" }, h("b", null, title), h("span", null, ok ? okText : koText), extra || null));
}
async function showOnboarding(step) {
  const root = $("#modalRoot");
  let cur = step || 0, net = null;
  const close = () => { root.innerHTML = ""; set().onboarded = VERSION; try { localStorage.setItem("lithfx.onboarded", "1"); } catch (e) { } persist(); };
  async function testNet() {
    try { const r = await fetch(`https://api.github.com/repos/${updRepo()}`, { cache: "no-store" }); net = r.ok; } catch (e) { net = false; }
    draw();
  }
  function draw() {
    root.innerHTML = "";
    let body;
    if (cur === 0) {
      body = [h("h2", null, "Bienvenue dans LithFX"),
        h("p", null, "Tout passe par les onglets en haut. Sélectionne tes calques dans After Effects, règle, puis « Appliquer » (en bas à droite)."),
        h("div", { class: "tour" }, TOUR.map(([ic, t, d]) => h("div", { class: "tour-i" }, h("span", { class: "tour-ic", html: ic }), h("div", null, h("b", null, t), h("span", null, d))))),
        h("p", { class: "small" }, "Les 3 boutons ronds en haut à droite : calque d'effets / nul, enchaîner les clips, et Recharger (qui installe aussi les mises à jour).")];
    } else {
      const st = S.setup, w = st ? st.canWrite : null;
      const fix = w === false ? h("div", { class: "chk-fix" },
        h("button", { class: "pill sm", onclick: async () => {
          try { S.setup = await call("enableWrite"); } catch (e) { toast(e.message, true); }
          draw(); renderSetupBanner();
          if (S.setup && S.setup.canWrite) toast("Écriture activée ✓"); else toast("Pas réussi automatiquement : fais-le à la main (voir ci-dessous)", true);
        } }, "Activer pour moi"),
        h("span", null, `Ou à la main : ${st && st.mac ? "After Effects > Réglages" : "Modifier > Préférences"} > Scripts et expressions > coche « Autoriser les scripts à écrire des fichiers et à accéder au réseau ».`)) : null;
      body = [h("h2", null, "Vérification"),
        h("div", { class: "chks" },
          checkRow(S.connected === true, "Connexion à After Effects", `OK${st ? " · AE " + st.ae : ""}`, "Pas de réponse : clique sur Recharger"),
          checkRow(w, "Écriture des fichiers", "OK : presets et mises à jour fonctionnent", "Désactivée : tes presets ne seront pas enregistrés", fix),
          checkRow(net, "Accès aux mises à jour", "OK : GitHub est joignable", "GitHub injoignable (pas de connexion ?) : les mises à jour attendront")),
        h("button", { class: "pill sm", style: { alignSelf: "flex-start" }, onclick: async () => { S.setup = null; net = null; draw(); await checkSetup(); testNet(); } }, "Revérifier")];
    }
    const dots = h("div", { class: "dots" }, [0, 1].map((i) => h("span", { class: i === cur ? "on" : "" })));
    const next = cur === 0 ? h("button", { class: "btn primary", onclick: () => { cur = 1; draw(); } }, "Suivant")
      : h("button", { class: "btn primary", onclick: close }, "C'est parti");
    const back = cur === 1 && !step ? h("button", { class: "btn ghost", onclick: () => { cur = 0; draw(); } }, "Retour") : null;
    root.append(h("div", { class: "modal-bg" }, h("div", { class: "modal onboard" }, ...body, h("div", { class: "btns spread" }, dots, h("div", { class: "btns" }, back, next)))));
  }
  draw();
  if (!S.setup) await checkSetup();
  draw();
  testNet();
}

// ============================================================ apparence (Classique / LithFX, opaque / glace)
function applyTheme() {
  const t = set().theme || "classic", g = set().glass ? "1" : "0", root = document.documentElement;
  root.setAttribute("data-theme", t); root.setAttribute("data-glass", g);
  root.setAttribute("data-anim", set().noAnim ? "0" : "1");
  try { localStorage.setItem("lithfx.theme", t); localStorage.setItem("lithfx.glass", g); } catch (e) { }
}
function themeMenu() {
  const old = $("#themePop"); if (old) { old.remove(); return; }
  const pop = h("div", { id: "themePop", class: "themepop" });
  const draw = () => {
    const t = set().theme || "classic";
    pop.innerHTML = "";
    const tile = (id, name, sub) => h("button", { class: "th " + id + (t === id ? " on" : ""), onclick: () => { set().theme = id; persist(); applyTheme(); draw(); } },
      h("div", { class: "mini " + id }, h("i"), h("i")), h("b", null, name), h("small", null, sub));
    pop.append(h("h3", null, "Apparence"), h("div", { class: "themes" }, tile("classic", "Classique", "Douce, arrondie"), tile("lit", "Lith", "Sombre, épuré, néon")));
    if (t === "lit") {
      pop.append(h("h3", null, "Matière"), seg([[false, "Opaque"], [true, "Glace"]], !!set().glass, (v) => { set().glass = v; persist(); applyTheme(); }));
    }
    pop.append(h("h3", null, "Animations"), seg([[true, "Activées"], [false, "Désactivées"]], !set().noAnim, (v) => { set().noAnim = !v; persist(); applyTheme(); }));
  };
  draw();
  document.body.append(pop);
  setTimeout(() => document.addEventListener("mousedown", function off(e) {
    if (!pop.contains(e.target) && e.target.closest("#qTheme") === null) { pop.remove(); document.removeEventListener("mousedown", off); }
  }), 0);
}

// ============================================================ rendu
let current = null;
function renderTabs() {
  const nav = $("#tabs"), prev = nav.querySelector(".tab.on:not(.hl-ghost)"), oldRect = prev ? prev.getBoundingClientRect() : null;
  nav.innerHTML = "";
  TABS.forEach((t) => nav.append(h("button", { class: "tab" + (S.tab === t.id ? " on" : ""), "data-tip": t.title, html: t.iconHtml || t.icon,
    onclick: () => { S.tab = t.id; set().uiTab = t.id; persist(); $("#sideSearch").value = S.q[t.id] || ""; openDrawer(false); render(); } })));
  slideHighlight(nav, oldRect, nav.querySelector(".tab.on"));
}
let lastSideTab = null, lastMainKey = null;
function renderSide() {
  const v = VIEWS[S.tab];
  $("#sideTitle").textContent = v.head;
  $("#sideTitle").setAttribute("data-initial", v.head.charAt(0).toUpperCase());
  $("#sideCount").textContent = v.count();
  $("#sideSearchWrap").style.display = v.search ? "" : "none";
  const list = $("#sideList"), st = list.scrollTop;
  const prev = lastSideTab === S.tab ? list.querySelector(".item.on:not(.hl-ghost)") : null, oldRect = prev ? prev.getBoundingClientRect() : null;
  list.innerHTML = ""; list.append(...v.list());
  list.scrollTop = st;
  slideHighlight(list, oldRect, list.querySelector(".item.on"));
  lastSideTab = S.tab;
  const foot = $("#sideFoot"); foot.innerHTML = "";
  if (v.foot) foot.append(...v.foot());
}
function buildPreview() {
  const collapsed = !!set().pvCollapsed;
  const tog = h("button", { class: "pvtoggle", "data-tip": collapsed ? "Afficher l'aperçu" : "Replier l'aperçu",
    html: collapsed ? svg('<path d="M6 9l6 6 6-6"/>', 14) : svg('<path d="M6 15l6-6 6 6"/>', 14),
    onclick: () => { set().pvCollapsed = !collapsed; persist(); renderMain(); } });
  current.previewEl = h("div", { class: "preview" + (current.keepPreview ? " keep" : "") + (collapsed ? " collapsed" : "") }, current.preview());
  current.previewWrap = h("div", { class: "pvwrap" + (current.keepPreview ? " keep" : "") }, current.previewEl, tog);
  return current.previewWrap;
}
function renderMain() {
  stopLoops(); curveEditorUpdate = null; curveCss = null; curveFields = [];
  const body = $("#mainBody"), st = body.scrollTop;
  current = VIEWS[S.tab].main();
  const key = S.tab + "|" + current.title.replace(/ \(modifiée\)$/, "");
  if (lastMainKey !== null && key !== lastMainKey && !reduceMotion()) {
    body.classList.remove("enter"); void body.offsetWidth; body.classList.add("enter");
  }
  lastMainKey = key;
  $("#mainTitle").textContent = current.title;
  const ha = $("#headActions"); ha.innerHTML = ""; if (current.head) ha.append(...current.head);
  body.innerHTML = "";
  body.classList.toggle("has-preview", !!current.preview);
  if (current.top) body.append(current.top);
  if (current.preview) body.append(buildPreview());
  body.append(...(current.body || []).filter(Boolean));
  body.scrollTop = st;
  fitPreview();
  renderActions();
  paintKeys();
  followLayer(false);
  followText();
}
function renderActions() {
  const a = $("#actions"); a.innerHTML = "";
  if (!current) return;
  if (current.secondary) a.append(...current.secondary);
  const p = current.primary;
  if (p) a.append(h("button", { class: "btn primary", disabled: p.disabled ? true : null, onclick: () => p.run && p.run() }, p.label));
  const st = S.status;
  let info = !st.comp ? "Aucune composition active"
    : !st.sel ? "Aucun calque sélectionné"
    : `${plural(st.sel, "calque")} sélectionné${st.sel > 1 ? "s" : ""}` + (st.text ? ` · ${st.text} texte` : "");
  let short = !st.comp ? "Pas de comp" : !st.sel ? "Rien de sélectionné" : `${st.sel} sél.` + (st.text ? ` · ${st.text} txt` : "");
  if (st.comp && S.tab === "graph") { info = st.keys ? `${plural(st.keys, "clé")} sélectionnée${st.keys > 1 ? "s" : ""}` : "Aucune image clé sélectionnée"; short = st.keys ? `${plural(st.keys, "clé")}` : "Aucune clé"; }
  if (S.connected === false) { info = "Déconnecté d'After Effects — clique sur Recharger"; short = "Déconnecté"; }
  const si = $("#selInfo"); si.innerHTML = "";
  si.classList.toggle("off", S.connected === false);
  si.append(h("span", { class: "l-long" }, info), h("span", { class: "l-short" }, short));
}
// mise à jour légère (garde le focus des champs) ; l'aperçu n'est reconstruit que s'il a changé
function live() {
  if (!current) return;
  const keepF = curveFields, keepC = curveCss;
  const fresh = VIEWS[S.tab].main();
  curveFields = keepF; curveCss = keepC; // l'éditeur de courbe reste celui affiché
  current.primary = fresh.primary;
  if (current.previewEl && fresh.preview && fresh.previewKey !== current.previewKey) {
    if (S.tab !== "graph") stopLoops();
    current.preview = fresh.preview; current.previewKey = fresh.previewKey;
    current.previewEl.innerHTML = ""; current.previewEl.append(...fresh.preview());
    fitPreview();
  }
  renderActions();
}
function render() { renderTabs(); renderSide(); renderMain(); }

// ============================================================ statut
let pollBusy = false;
function setConn(ok) {
  if (S.connected === ok) return;
  S.connected = ok;
  $("#connDot").className = "dot " + (ok ? "ok" : "err");
  $("#connText").textContent = ok ? "Connecté" : "Déconnecté";
  if (current) renderActions();
}
function pollNow() {
  if (pollBusy) return; pollBusy = true;
  call("status").then((st) => {
    pollBusy = false; setConn(true);
    const changed = JSON.stringify(st) !== JSON.stringify(S.status);
    S.status = st;
    $("#compName").textContent = st.comp || "Aucune comp";
    if (changed && current) { live(); paintKeys(); followLayer(false); followText(); if (S.tab === "fx" && S.sel.fx === "layer" && lfxKey() !== S.lfx.key) lfxRefresh(false); }
  }).catch(() => { pollBusy = false; setConn(false); });
}
// souris ailleurs : on vérifie seulement quel calque est sélectionné (rien d'autre n'est lu)
function pollLight() {
  if (pollBusy) return; pollBusy = true;
  call("status", { light: true }).then((st) => {
    pollBusy = false; setConn(true);
    const moved = st.lid !== S.status.lid || st.sel !== S.status.sel || st.comp !== S.status.comp || Math.abs((st.time || 0) - (S.status.time || 0)) > 1e-4;
    if (!moved) return;
    Object.assign(S.status, { comp: st.comp, sel: st.sel, text: st.text, time: st.time, lid: st.lid });
    $("#compName").textContent = st.comp || "Aucune comp";
    if (current) { renderActions(); followLayer(false); }
  }).catch(() => { pollBusy = false; });
}

// ============================================================ démarrage
async function init() {
  $("#qTheme").innerHTML = ICON.theme;
  $("#qTheme").onclick = themeMenu;
  $("#qAdj").innerHTML = ICON.adj; $("#qSeq").innerHTML = ICON.seq; $("#qReload").innerHTML = ICON.reload;
  $("#verText").textContent = "LithFX " + VERSION;
  const logo = document.querySelector(".topbar .logo"); if (logo) logo.addEventListener("click", devTap);
  applyLayout();
  $("#picker").onclick = () => openDrawer();
  $("#sideClose").onclick = () => openDrawer(false);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") openDrawer(false); });
  $("#qAdj").onclick = doAdjust;
  syncQuickTip();
  $("#qSeq").onclick = doSequence;
  $("#qReload").onclick = reloadWithUpdate;
  $("#qReload").setAttribute("data-tip", "Recharger (vérifie les mises à jour)");

  const search = $("#sideSearch");
  search.addEventListener("input", () => { S.q[S.tab] = search.value; renderSide(); });
  search.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && VIEWS[S.tab].onEnter) VIEWS[S.tab].onEnter();
    if (e.key === "Escape") { search.value = ""; S.q[S.tab] = ""; renderSide(); }
  });

  const ext = extensionPath();
  if (ext) {
    try {
      const r = await evalRaw(`(function(){ try { $.evalFile(new File(${JSON.stringify(ext + "/jsx/host.jsx")})); return "ok"; } catch (e) { return "ERR " + e.line + " : " + e.message; } })()`);
      if (r && r !== "ok") setTimeout(() => toast("Partie After Effects non rechargée (" + String(r).replace(/^ERR /, "ligne ") + "). Relance After Effects et préviens Claude.", true), 800);
    } catch (e) { }
  }

  try { S.data = await call("loadData"); } catch (e) { toast(e.message, true); }
  if (!S.data.settings) S.data.settings = {};
  if (!S.data.presets) S.data.presets = [];
  applyTheme();
  if (set().uiTab && VIEWS[set().uiTab]) S.tab = set().uiTab;
  try { S.status = await call("status"); setConn(true); $("#compName").textContent = S.status.comp || "Aucune comp"; } catch (e) { setConn(false); }
  render();
  syncQuickTip();
  // On n'interroge After Effects que si le panneau est utilisé (souris dessus ou focus) :
  // sinon l'interrogation peut tomber pendant la saisie d'un texte dans AE (clavier coréen,
  // japonais, chinois…) et provoquer une erreur d'After Effects.
  document.documentElement.addEventListener("mouseenter", () => { panelHovered = true; pollNow(); });
  document.documentElement.addEventListener("mouseleave", () => { panelHovered = false; });
  document.addEventListener("mousemove", () => { if (!panelHovered) { panelHovered = true; pollNow(); } }, { passive: true });
  window.addEventListener("focus", pollNow);
  setInterval(() => { if (panelActive()) pollNow(); }, 1000);
  setInterval(() => { if (!panelActive()) pollLight(); }, 1200);
  afterUpdateNotice();
  await checkSetup();
  preloadEffects(S.setup && S.setup.ae);
  let seen = false; try { seen = !!localStorage.getItem("lithfx.onboarded"); } catch (e) { }
  if (!set().onboarded && !seen) showOnboarding(0);
  silentCheck();
  setInterval(silentCheck, 30 * 60 * 1000);
}
init();
