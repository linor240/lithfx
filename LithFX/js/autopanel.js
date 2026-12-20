/* LithFX Auto — panneau du montage auto, à part du panneau LithFX.
   S'ouvre depuis LithFX > Musique > « Ouvrir LithFX Auto », qui n'apparaît que si Clip Studio est installé.
   Étapes, dans l'ordre du montage : coupes (tes marqueurs) → clips (kills de tes dossiers triés) → montage
   (kill = image de la coupe, speed ramp) → impacts → sons de kill → paroles → finitions. « Montage complet »
   enchaîne tout et se défait d'un seul Ctrl+Z. Calculs : js/auto.js ; côté After Effects : API.auto* (host.jsx). */
"use strict";

const CEP = window.__adobe_cep__;
const $ = (q) => document.querySelector(q);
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
  for (const c of kids.flat(Infinity)) { if (c === null || c === undefined || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return e;
}
const svg = (inner, size = 18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ic = (k, size) => h("span", { html: svg(IC[k], size), style: { display: "inline-flex" } });
const IC = {
  home: '<path d="M4 18l5-6 4 4 7-9"/><circle cx="20" cy="7" r="1.5"/>',
  cut: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5L20 18M8 16.5L20 6"/>',
  clips: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M10 9.5v5l4-2.5z"/>',
  bolt: '<path d="M13 2L5 13h6l-1 9 8-11h-6z"/>',
  sound: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  shuffle: '<path d="M3 7h3c5 0 7 10 12 10h3M3 17h3c2 0 3.5-1.5 4.7-3.5M14 9c1-1.2 2.3-2 4-2h3M18 4l3 3-3 3M18 14l3 3-3 3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  wand: '<path d="M4 20L16 8M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 11l.7 1.3L21 13l-1.3.7L19 15l-.7-1.3L17 13l1.3-.7z"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
  eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>',
  ramp: '<path d="M3 18c4 0 5-12 9-12s5 12 9 12"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  zap: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/>',
};
const plural = (n, w, ws) => `${n} ${n > 1 ? (ws || w + "s") : w}`;
// « 4k kunai-00.00.30.233-00.00.31.493-4x-RIFE-RIFE4.0-240fps.mp4 » → « 4k kunai »
function shortName(n) {
  const b = String(n || "").split(/[\\/]/).pop().replace(/\.[^.]+$/, "");
  const r = b.replace(/-\d{2}\.\d{2}\.\d{2}\.\d{3}.*$/, "").replace(/-\d+x-RIFE.*$/i, "").replace(/-RIFE.*$/i, "").replace(/[-_ ]\d+ ?fps$/i, "").replace(/\.DVR$/i, "").trim();
  return r || b;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ============================================================ pont avec After Effects
function call(name, args) {
  return new Promise((res, rej) => {
    if (!CEP) { rej(new Error("Hors d'After Effects")); return; }
    CEP.evalScript(`FK.run(${JSON.stringify(name)}, ${JSON.stringify(JSON.stringify(args || {}))})`, (r) => {
      if (!r || r === "EvalScript error.") return rej(new Error("After Effects n'a pas répondu (script non chargé ?)"));
      let o; try { o = JSON.parse(r); } catch (e) { return rej(new Error(String(r))); }
      if (!o.ok) return rej(new Error(o.msg)); res(o.data);
    });
  });
}

// ============================================================ Node : fichiers, Clip Studio, ffmpeg
const nd = window.cep_node, req = nd && nd.require;
const N = req ? { fs: req("fs"), path: req("path"), cp: req("child_process"), os: req("os"), env: (nd.process && nd.process.env) || undefined } : null;
if (N) { N.bg = true; N.proc = nd.process; } // Clip Studio / ffmpeg tournent à part : le panneau ne se fige pas (LithAuto.run)
const CS = N && window.LithAuto ? LithAuto.csFind(N, N.os.homedir()) : null;
// dossier de l'extension : sons d'armes fournis (sounds/weapons) et icônes (img/)
const EXT = (() => { try { const p = decodeURI(CEP.getSystemPath("extension")); return /^Win/.test(navigator.platform) ? p.replace("file:///", "") : p.replace("file://", ""); } catch (e) { return ""; } })();
const BUNDLED = N && EXT ? N.path.join(EXT, "sounds", "weapons") : "";
const extImg = (rel) => (N && EXT ? N.path.join(EXT, rel) : "");

// ============================================================ réglages (fichier à part : LithFX/auto.json)
const DEF = {
  tab: "home", src: "dir", dir: "", cat: "", sub: {}, pins: {}, hidden: [], shuffle: false, all: true, approx: false, ramp: true, fill: true, fromCTI: false, combler: false, replace: true,
  doImpacts: true, doSounds: true, doTexts: false, doFinish: true,
  imp: { arrive: true, cut: true, flash: true, wiggle: true, shake: true, shortFrames: 13, shakeKeys: ["kunai"], off: [], shakeAmp: 40, shakeFrames: 12, sapphire: true, flashPeak: 3.24 },
  snd: { folder: "", file: "", byKey: {}, offset: 0, cut: true, att: {}, auto: {}, bladeSet: false, fav: [], favOnly: false, skin: {} },
  txt: { raw: "", mode: "word", caps: true, size: 150, font: "" },
  fin: { flashFirst: true, flashDrops: true, endZoom: true, fade: true, workArea: true },
};
const dataFile = N ? N.path.join((N.env && N.env.APPDATA) || N.path.join(N.os.homedir(), "Library", "Application Support"), "LithFX", "auto.json") : "";
function merge(d, o) { const r = Array.isArray(d) ? d.slice() : Object.assign({}, d); if (o && typeof o === "object" && !Array.isArray(d)) for (const k in o) r[k] = d[k] && typeof d[k] === "object" && !Array.isArray(d[k]) ? merge(d[k], o[k]) : o[k]; return r; }
let D = merge(DEF, {}), fresh = true;
try { D = merge(DEF, JSON.parse(N.fs.readFileSync(dataFile, "utf8"))); fresh = false; } catch (e) { }
let saveT = null;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { N.fs.mkdirSync(N.path.dirname(dataFile), { recursive: true }); N.fs.writeFileSync(dataFile, JSON.stringify(D, null, 1)); } catch (e) { } }, 200);
}
function setD(path, v, rerender = true) { const ks = path.split("."); let o = D; while (ks.length > 1) o = o[ks.shift()]; o[ks[0]] = v; save(); if (rerender) render(); }

// ============================================================ état
const S = { info: null, st: { n: {} }, dres: {}, res: {}, order: {}, busy: "", prog: 0, err: "", sounds: null, playing: "", cancel: false };

// ============================================================ kills gardés sur le disque (%APPDATA%/LithFX/kills.json)
// Un clip n'est analysé qu'une fois (par cadence de comp) : rouvrir le panneau ou relancer un montage est instantané.
// Refait tout seul si le fichier change (date + taille).
const killFile = dataFile ? N.path.join(N.path.dirname(dataFile), "kills.json") : "";
let KD = {}; try { KD = JSON.parse(N.fs.readFileSync(killFile, "utf8")); } catch (e) { }
let kdT = null;
function kdSave() { clearTimeout(kdT); kdT = setTimeout(() => { try { N.fs.mkdirSync(N.path.dirname(killFile), { recursive: true }); N.fs.writeFileSync(killFile, JSON.stringify(KD)); } catch (e) { } }, 400); }
const fsig = (f) => { try { const st = N.fs.statSync(f); return Math.round(st.mtimeMs) + ":" + st.size; } catch (e) { return ""; } };
const fpsKey = (fps) => String(Math.round((fps || 60) * 1000) / 1000);
function kdGet(f, fps) { const e = KD[f], sg = fsig(f), x = e && sg && e.sig === sg && e.fps[fpsKey(fps)]; return x ? { srcDur: e.srcDur, ks: x.ks, why: x.why } : null; }
function kdPut(f, fps, srcDur, ks, why) {
  const sg = fsig(f); if (!sg) return;
  let e = KD[f]; if (!e || e.sig !== sg) e = KD[f] = { sig: sg, fps: {} };
  e.srcDur = srcDur; e.fps[fpsKey(fps)] = { ks: ks.map((k) => ({ t: k.t, exact: !!k.exact })), why: why || "" }; kdSave();
}
let exclC = null;
const excl = () => exclC || (exclC = CS ? LithAuto.csExclus(N, CS) : {});
// kills d'un fichier : disque, sinon Clip Studio + lecture du killfeed (annulable)
async function killsOf(f, fps, cache) {
  const hit = kdGet(f, fps); if (hit) return hit;
  const a = await LithAuto.csAnalyse(N, CS, f, cache || LithAuto.csReadCache(N, CS));
  if (S.cancel) throw new Error("annulé");
  const ks = await LithAuto.preciseKills(N, f, a, fps);
  if (S.cancel) throw new Error("annulé");
  const r = { srcDur: a.duration, ks, why: ks.length ? "" : "aucun kill trouvé" };
  kdPut(f, fps, r.srcDur, r.ks, r.why);
  return r;
}
// entrée S.dres (dossiers triés) depuis le disque, sans rien analyser ; null si le clip n'a jamais été analysé
function hydrate(f, fps) {
  const cur = S.dres[f]; if (cur && cur.fps === fps) return cur;
  if (!CS) return null;
  const ex = LithAuto.operatorReason(N, CS, f, excl());
  const k = ex ? null : kdGet(f, fps); if (!ex && !k) return null;
  return (S.dres[f] = { name: N.path.basename(f), file: f, fps, srcDur: k ? k.srcDur : 0, why: ex ? "exclu : " + ex : k.why, kills: k ? k.ks.map((x) => ({ t: x.t, src: x.t, exact: x.exact })) : [] });
}
async function analyseOne(f, fps, cache) {
  const r = S.dres[f] = { name: N.path.basename(f), file: f, fps, kills: [], why: "" };
  const ex = LithAuto.operatorReason(N, CS, f, excl());
  if (ex) { r.why = "exclu : " + ex; return r; }
  try { const k = await killsOf(f, fps, cache); r.srcDur = k.srcDur; r.kills = k.ks.map((x) => ({ t: x.t, src: x.t, exact: x.exact })); r.why = k.why; }
  catch (e) { if (S.cancel) { delete S.dres[f]; return null; } r.why = e.message; }
  return r;
}
// ---- clip choisi à la main pour une coupe (épingle), gardé par comp et par instant de coupe
const compKey = () => (S.st && S.st.comp) || (S.info && S.info.comp) || "comp";
const tKey = (t) => String(Math.round(t * 1000));
const pins = () => D.pins[compKey()] || {};
const killId = (f, k) => f + "@" + Math.round(k.src * 1000);
function setPin(t, id) { const m = Object.assign({}, pins()); if (id) m[tKey(t)] = id; else delete m[tKey(t)]; setD("pins", Object.assign({}, D.pins, { [compKey()]: m })); }
function pinItem(id, fps) {
  const i = id.lastIndexOf("@"), f = id.slice(0, i), ms = +id.slice(i + 1), r = hydrate(f, fps || (S.info && S.info.fps));
  if (!r || r.why) return null;
  const k = r.kills.find((x) => Math.round(x.src * 1000) === ms); if (!k) return null;
  return { id, file: f, name: r.name, kill: k.src, srcDur: r.srcDur };
}
const isPinned = (f, k) => Object.values(pins()).includes(killId(f, k));
function stopAll() { S.cancel = true; LithAuto.stopJobs(); toast("Arrêté"); }
let audio = null;

// ============================================================ UI utilitaires
let toastT = null;
function toast(msg, err) { const t = $("#toast"); t.textContent = msg; t.className = "toast show" + (err ? " err" : ""); clearTimeout(toastT); toastT = setTimeout(() => { t.className = "toast" + (err ? " err" : ""); }, err ? 5000 : 2600); }
function confirmBox(title, text, ok) {
  return new Promise((res) => {
    const root = $("#modalRoot"), close = (v) => { root.innerHTML = ""; res(v); };
    root.append(h("div", { class: "modal-bg", onmousedown: (e) => { if (e.target.classList.contains("modal-bg")) close(false); } },
      h("div", { class: "modal" }, h("h3", null, title), h("p", null, text),
        h("div", { class: "btns" }, h("button", { class: "btn", onclick: () => close(false) }, "Annuler"), h("button", { class: "btn main", onclick: () => close(true) }, ok)))));
  });
}
function sw(v, on) { const b = h("button", { class: "switch" + (v ? " on" : "") }); b.onclick = () => { b.classList.toggle("on"); on(b.classList.contains("on")); }; return b; }
function seg(opts, v, on) { return h("div", { class: "seg" }, opts.map(([val, t]) => h("button", { class: val === v ? "on" : "", onclick: () => on(val) }, t))); }
function num(v, on, min, max) { const i = h("input", { class: "num", type: "number", value: v, min, max }); i.onchange = () => { const n = Math.max(min, Math.min(max, parseFloat(i.value) || 0)); on(n); }; return i; }
const row = (lab, ctl, small) => h("div", { class: "row" }, h("span", { class: "lab" }, lab, small ? h("small", null, small) : null), ctl);
function fold(title, sub, kids, open) { const d = h("details", { class: "fold" }, h("summary", null, title, sub ? h("small", null, sub) : null), h("div", { class: "in" }, kids)); if (open) d.open = true; return d; }
const TOGP = {};
function tile(icon, label, onclick, opts = {}) {
  const ch = opts.tog && TOGP[label] !== undefined && TOGP[label] !== !!opts.on; if (opts.tog) TOGP[label] = !!opts.on;
  return h("button", { class: "tile" + (opts.tog ? " tog" : "") + (opts.on ? " on" : "") + (ch ? " pop" : ""), disabled: !!opts.disabled, title: opts.tip || null, onclick, "aria-pressed": opts.tog ? String(!!opts.on) : null },
  opts.tog ? h("span", { class: "chk" }, opts.on ? "✓" : "") : null, ic(icon, 20), label); }
function status(kind, text, chips, prog) {
  return h("div", { class: "status " + kind }, h("div", { class: "t" }, text),
    chips && chips.length ? h("div", { class: "chips" }, chips) : null,
    prog !== undefined ? h("div", { class: "bar" }, h("div", { style: { width: Math.round(prog * 100) + "%" } })) : null);
}
const chip = (t, color) => h("span", { class: "chip" }, color ? h("i", { style: { background: color } }) : null, t);

// couleur par catégorie (flick, kunai, dash… et les autres, stable par nom)
const KC = { flick: "#5ff2d6", kunai: "#ffb547", dash: "#ff6fae", realistic: "#9b8cff" };
function kcol(k) {
  if (!k) return "#8fa2d6";
  const base = Object.keys(KC).find((x) => k.toLowerCase().startsWith(x)); if (base) return KC[base];
  let n = 0; for (const c of k) n = (n * 31 + c.charCodeAt(0)) % 360; return `hsl(${n}, 75%, 66%)`;
}

// ============================================================ lecture de la comp
const isCut = (m) => m.comp && /^♪ (syllabe|temps)( · |$)/.test(m.c || "");
const isHand = (m) => !/^♪/.test(m.c || "");
const cutKey = (m) => { const i = (m.c || "").indexOf(" · "); return i < 0 ? "" : m.c.slice(i + 3).trim(); };
async function refresh(quiet) {
  try { S.info = await call("autoInfo"); S.err = ""; } catch (e) { S.info = null; S.err = e.message.replace(/ \(ligne \d+\)$/, ""); if (!quiet) toast(S.err, true); }
  try { S.st = await call("autoState"); } catch (e) { }
  render(); return S.info;
}

// ============================================================ dossiers triés
const VIDEO = /\.(mp4|mov|mkv|avi)$/i;
const dirMode = () => D.src !== "sel";
// dossier principal choisi par l'utilisateur (LithFX y crée la structure : flick, kunai, dash left, dash right)
function root() {
  if (!N || !D.dir) return "";
  try { return N.fs.statSync(D.dir).isDirectory() ? D.dir : ""; } catch (e) { return ""; }
}
const STRUCT = ["flick", "kunai", "dash left", "dash right"];
// catégories où l'on range les clips par couteau (un sous-dossier par skin)
const knifeCat = (name) => /flick|couteau|knife/i.test(name) || !!LithAuto.dashSide(name);
const vids = (d) => { try { return N.fs.readdirSync(d).filter((x) => VIDEO.test(x)); } catch (e) { return []; } };
let catsCache = null;
// chaque catégorie : vidéos rangées directement + sous-dossiers (couteaux), 1 niveau
const isHidden = (name) => (D.hidden || []).includes(name);
const cats = () => allCats().filter((c) => !isHidden(c.name));
function allCats() {
  const r = root(); if (!r) return [];
  if (catsCache && catsCache.r === r && Date.now() - catsCache.t < 4000) return catsCache.v;
  let v = [];
  try {
    v = N.fs.readdirSync(r, { withFileTypes: true }).filter((d) => d.isDirectory() && !/^\./.test(d.name)).map((d) => {
      const p = N.path.join(r, d.name), subs = [];
      try { N.fs.readdirSync(p, { withFileTypes: true }).forEach((e) => { if (e.isDirectory() && !/^\./.test(e.name)) subs.push({ name: e.name, n: vids(N.path.join(p, e.name)).length }); }); } catch (e) { }
      subs.sort((a, b) => a.name.localeCompare(b.name, "fr"));
      const direct = vids(p).length;
      return { name: d.name, direct, subs, n: direct + subs.reduce((a, x) => a + x.n, 0) };
    }).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  } catch (e) { }
  catsCache = { r, t: Date.now(), v }; return v;
}
const catNames = () => cats().map((c) => c.name);
// catégorie des coupes sans nom : celle choisie, sinon le dossier qui a le plus de clips
function defCat() { const c = cats().filter((x) => x.n > 0); return c.some((x) => x.name === D.cat) ? D.cat : (c.length ? c.slice().sort((a, b) => b.n - a.n)[0].name : ""); }
// sous-dossier imposé pour une catégorie (ex. un seul couteau pour les flicks), s'il existe encore
const subOf = (c) => { const s = D.sub && D.sub[c.name]; return s && c.subs.some((x) => x.name === s) ? s : ""; };
function files(cat) {
  const r = root(), cs = cats(), names = cs.map((c) => c.name), pick = names.includes(cat) ? [cat] : LithAuto.matchCats(cat, names);
  let f = [], dirs = [];
  pick.forEach((n) => {
    const c = cs.find((x) => x.name === n), d = N.path.join(r, n), only = subOf(c);
    const ds = only ? [N.path.join(d, only)] : [d].concat(c.subs.map((x) => N.path.join(d, x.name)));
    dirs = dirs.concat(ds);
    ds.forEach((x) => { f = f.concat(vids(x).map((v) => N.path.join(x, v))); });
  });
  f.sort((a, b) => N.path.basename(a).localeCompare(N.path.basename(b)));
  if (D.shuffle) {
    const k = dirs.join("+") + "|" + f.length;
    if (!S.order[k]) { const o = f.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } S.order[k] = o; }
    return S.order[k];
  }
  return f;
}
// catégorie de chaque coupe : son nom si un dossier correspond, sinon celle choisie dans le panneau.
// Les dash sans côté alternent droite / gauche (jamais deux fois le même côté de suite).
function markKeys(info) {
  const names = catNames(), def = defCat(), dm = dirMode();
  const mk = info.markers.filter(isCut).map((m) => {
    const k = cutKey(m), ok = !!(k && LithAuto.matchCats(k, names).length);
    return { t: m.t, key: dm ? (ok ? k : def) : "", named: !!k, gen: dm && !ok && !!LithAuto.dashSide(def), pin: dm ? pins()[tKey(m.t)] : undefined };
  });
  return dm ? LithAuto.alternateDash(mk, names) : mk;
}
let todoC = null;
function todoClips() {
  const info = S.info; if (!info || !N || !dirMode() || !root()) return { all: 0, todo: [] };
  const k = root() + "|" + info.fps + "|" + (D.hidden || []).join(","); if (todoC && todoC.k === k && Date.now() - todoC.t < 5000) return todoC.v;
  const fl = [...new Set(cats().flatMap((c) => files(c.name)))], v = { all: fl.length, todo: fl.filter((f) => !hydrate(f, info.fps)) };
  todoC = { k, t: Date.now(), v }; return v;
}
const prepMin = (n) => Math.max(1, Math.round(n * 10 / 60));
const prepLabel = (n) => `Préparer ${plural(n, "clip")} · ~${prepMin(n)} min`;
// un seul état « clips / coupes », le même partout (Montage et Clips)
function fillState(p) {
  const need = p ? p.mk.length : 0, have = p ? Math.min(p.items.length, need) : 0, miss = need - have;
  if (!need) return null;
  return { need, have, miss, text: miss ? `${have} clip${have > 1 ? "s" : ""} sur ${plural(need, "coupe")} · il en manque ${miss}, cherché${miss > 1 ? "s" : ""} au lancement` : `Prêt · ${plural(have, "clip")} pour ${plural(need, "coupe")}` };
}
// choisir le dossier principal : LithFX crée les catégories qui manquent
async function pickRoot() {
  let d; try { d = await call("pickClipFolder", { folder: root() || D.dir }); } catch (e) { toast(e.message, true); return; }
  if (!d) return;
  let have = []; try { have = N.fs.readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name.toLowerCase()); } catch (e) { }
  const miss = STRUCT.filter((n) => !have.includes(n));
  if (miss.length) {
    if (!(await confirmBox("Préparer ce dossier ?", `LithFX va créer ${miss.map((x) => "« " + x + " »").join(", ")} dans « ${N.path.basename(d)} ». Range ensuite tes clips dedans ; pour les flicks et les dash, un sous-dossier par couteau (bouton + dans l'onglet Clips).`, "Créer"))) return;
    try { miss.forEach((n) => N.fs.mkdirSync(N.path.join(d, n), { recursive: true })); } catch (e) { toast("Création impossible : " + e.message, true); return; }
  }
  catsCache = null; D.cat = ""; setD("dir", d);
  toast(miss.length ? `Dossier prêt : ${plural(miss.length, "dossier")} créé${miss.length > 1 ? "s" : ""}` : "Dossier principal choisi");
}
function openDir(d) {
  try { const p = N.cp.spawn(/^Win/.test(navigator.platform) ? "explorer.exe" : "open", [d], { detached: true, stdio: "ignore" }); p.unref(); } catch (e) { toast("Ouverture impossible", true); }
}
const keep = (r) => { const ks = r.kills.filter((k) => k.exact || D.approx); return D.all ? ks : ks.slice(0, 1); };

// ============================================================ 1. coupes
async function prepareCuts(silent) {
  const info = await refresh(); if (!info) return false;
  const names = catNames(), unknown = {};
  const syl = info.markers.filter(isHand).map((m) => {
    const n = String(m.c || "").trim(); if (!n) return { t: m.t, cat: "" };
    if (LithAuto.matchCats(n, names).length) return { t: m.t, cat: n.toLowerCase() };
    unknown[n] = 1; return { t: m.t, cat: "" };
  });
  let cuts = syl.map((x) => ({ t: x.t, k: "syllabe", cat: x.cat || undefined }));
  if (D.combler) {
    // les temps de la musique posés par LithFX > Musique > Analyse (marqueurs « ♪ temps N »)
    const beats = info.markers.filter((m) => m.comp && /^♪ temps \d/.test(m.c || "")).map((m) => m.t);
    if (!beats.length) toast("Pour combler : LithFX > Musique > Analyse, coche « temps » et pose les marqueurs", true);
    else {
      cuts = LithAuto.cutPoints(syl, beats, { gapBeats: 1.25 });
      const fr = 1 / (info.fps || 60);
      cuts.forEach((c) => { const s0 = syl.find((x) => Math.abs(x.t - c.t) < fr / 2); if (s0 && s0.cat) c.cat = s0.cat; });
    }
  }
  if (!cuts.length) { toast("Aucune coupe : pose-les avec les boutons, ou * pendant la lecture", true); return false; }
  const n = await call("autoCuts", { cuts });
  await refresh(true);
  const typed = {}; cuts.forEach((c) => { if (c.cat) typed[c.cat] = (typed[c.cat] || 0) + 1; });
  const uk = Object.keys(unknown);
  if (!silent || uk.length) toast(`${plural(n, "coupe")} ♪` + (Object.keys(typed).length ? " · " + Object.keys(typed).map((k) => `${typed[k]} ${k}`).join(", ") : "")
    + (uk.length ? ` · « ${uk[0]} » ne correspond à aucun dossier : catégorie du panneau` : ""), uk.length > 0);
  return true;
}
async function setCut(t, key) { try { await call("autoSetCut", { t, key }); await refresh(true); } catch (e) { toast(e.message, true); } }

// ============================================================ 2. kills
async function findKills(silent) {
  if (!CS) { toast("Clip Studio introuvable", true); return false; }
  const info = await refresh(); if (!info) return false;
  if (N.ffmpeg === undefined) N.ffmpeg = LithAuto.findFfmpeg(N);
  const cache = LithAuto.csReadCache(N, CS); exclC = null; S.cancel = false;
  if (dirMode()) {
    const def = defCat(); if (!def) { toast(root() ? "Range d'abord des clips dans tes dossiers (onglet Clips)" : "Choisis ton dossier principal de clips (onglet Clips)", true); return false; }
    const from = D.fromCTI ? info.time - 1e-3 : -1, want = {};
    markKeys(info).filter((m) => m.t > from && !(m.pin && pinItem(m.pin, info.fps))).forEach((m) => { want[m.key] = (want[m.key] || 0) + 1; });
    const keys = Object.keys(want), need = keys.reduce((a, k) => a + want[k], 0);
    if (!need && !markKeys(info).length) { toast("Pose d'abord tes coupes", true); return false; }
    const short = []; let doneN = 0;
    for (const key of keys) {
      let got = 0, i = 0; const fl = files(key);
      for (const f of fl) {
        if (got >= want[key] || S.cancel) break; i++;
        let r = hydrate(f, info.fps);
        if (!r) {
          S.busy = `Recherche « ${key} » · clip ${i}/${fl.length} · ${shortName(f).slice(0, 32)}`; S.prog = (doneN + got) / need; render();
          r = await analyseOne(f, info.fps, cache); if (!r) break;
        }
        if (!r.why) got += keep(r).filter((k) => !isPinned(f, k)).length;
      }
      doneN += Math.min(got, want[key]);
      if (got < want[key]) short.push(`${got}/${want[key]} ${key}`);
    }
    S.busy = ""; S.prog = 0; render();
    if (S.cancel) return false;
    todoC = null;
    if (short.length) toast(`Pas assez de clips : ${short.join(", ")}`, true);
    else if (!silent) toast(`${plural(need, "clip")} prêt${need > 1 ? "s" : ""} (${keys.map((k) => want[k] + " " + k).join(", ")})`);
    return true;
  }
  if (!info.clips.length) { toast("Sélectionne tes clips dans la timeline", true); return false; }
  let i = 0;
  for (const c of info.clips) {
    i++;
    if (S.cancel) break;
    const r = S.res[c.idx] = { name: c.name, idx: c.idx, file: c.file, kills: [], why: c.why || "" };
    if (!r.why) { const ex = LithAuto.operatorReason(N, CS, c.file, excl()); if (ex) r.why = "exclu : " + ex; }
    if (r.why) continue;
    try {
      S.busy = `Kills ${i}/${info.clips.length} · ${c.name.slice(0, 36)}`; S.prog = (i - 1) / info.clips.length; render();
      const k = await killsOf(c.file, info.fps, cache);
      r.kills = k.ks.map((x) => ({ t: x.t, src: LithAuto.fileToSource(x.t, c), exact: x.exact }));
      r.srcDur = c.srcDur; r.srcFps = c.fps; r.why = k.why;
    } catch (e) { if (S.cancel) { delete S.res[c.idx]; break; } r.why = e.message; }
  }
  S.busy = ""; S.prog = 0; render();
  if (!silent) { const nk = info.clips.reduce((s, c) => s + (S.res[c.idx] ? S.res[c.idx].kills.filter((k) => k.exact).length : 0), 0); toast(`${plural(nk, "kill")} calé${nk > 1 ? "s" : ""} à l'image`); }
  return true;
}

// ============================================================ plan du montage
function plan() {
  const info = S.info; if (!info) return null;
  const marks = info.markers.filter(isCut).map((m) => m.t), kills = [];
  let p;
  if (dirMode()) {
    const mk = markKeys(info), queues = {}, byId = {};
    mk.forEach((m) => {
      if (!m.key || queues[m.key]) return;
      queues[m.key] = [];
      files(m.key).forEach((f) => {
        const r = hydrate(f, info.fps); if (!r || r.why) return;
        keep(r).forEach((k) => { const it = { id: killId(f, k), file: f, name: r.name, kill: k.src, srcDur: r.srcDur }; queues[m.key].push(it); byId[it.id] = it; kills.push(it); });
      });
    });
    mk.forEach((m) => { if (m.pin && !byId[m.pin]) { const it = pinItem(m.pin, info.fps); if (it) { byId[it.id] = it; kills.push(it); } } });
    p = LithAuto.planTyped(mk, queues, info.fps, { from: D.fromCTI ? info.time : null, minFrames: 6, byId });
    p.keys = Object.keys(queues); p.mk = mk;
  } else {
    info.clips.forEach((c) => {
      const r = S.res[c.idx]; if (!r || r.why || r.file !== c.file) return;
      keep(r).forEach((k, j) => kills.push({ id: c.idx + ":" + j, idx: c.idx, name: c.name, kill: k.src, srcDur: c.srcDur, srcFps: c.fps }));
    });
    p = LithAuto.planEdit(kills, marks, info.fps, { from: D.fromCTI ? info.time : null, minFrames: 6 });
    p.mk = marks.map((t) => ({ t, key: "" }));
  }
  const byId = {}; kills.forEach((k) => { byId[k.id] = k; });
  const seen = {};
  p.items = p.clips.map((x) => {
    const k = byId[x.id];
    if (k.file) return { file: k.file, kill: k.kill, start: x.start, end: x.end, name: k.name, key: x.key || "", pin: !!x.pin };
    const dup = !!seen[k.idx]; seen[k.idx] = true; return { idx: k.idx, kill: k.kill, start: x.start, end: x.end, dup, srcFps: k.srcFps, name: k.name, key: "" };
  });
  p.marks = marks; p.kills = kills;
  return p;
}
const RAMP = { fwSpeed: 1.2, rwPct: 22, rwSpeed: 4, minFrames: 8 }; // Signature (Outils > Speed ramp de LithFX)
const impArgs = () => ({ arrive: D.imp.arrive, cut: D.imp.cut, flash: D.imp.flash, wiggle: D.imp.wiggle, shake: D.imp.shake, shortFrames: D.imp.shortFrames,
  shakeKeys: D.imp.shakeKeys, keys: D.imp.off.length ? allKeys().filter((k) => !D.imp.off.includes(k)) : null, shakeAmp: D.imp.shakeAmp, shakeFrames: D.imp.shakeFrames, sapphire: D.imp.sapphire, flashPeak: D.imp.flashPeak });
function sndArgs() {
  const lead = {}; [D.snd.file, ...Object.values(D.snd.byKey)].forEach((f) => { if (f) lead[f] = attackOf(f) / 1000; });
  return { file: D.snd.file, byKey: D.snd.byKey, offset: D.snd.offset, cut: D.snd.cut, lead };
}
const words = () => (D.txt.mode === "line" ? D.txt.raw.split(/\r?\n/) : D.txt.raw.split(/\s+/)).map((w) => w.trim()).filter(Boolean);
const txtArgs = () => ({ words: words(), caps: D.txt.caps, size: D.txt.size, font: D.txt.font });
function allKeys() { const s = new Set(catNames()); (S.info ? markKeys(S.info) : []).forEach((m) => s.add(m.key)); s.add(""); return [...s]; }

async function step(label, fn) {
  if (S.busy) return;
  S.busy = label; render();
  try { return await fn(); } catch (e) { toast(e.message, true); } finally { S.busy = ""; S.prog = 0; await refresh(true); }
}
function summary(r) {
  const out = [];
  if (r.edit) out.push(`${plural(r.edit.done, "clip")}` + (r.edit.ramped ? ` (ramp ${r.edit.ramped})` : ""));
  if (r.impacts) out.push(`${plural(r.impacts.impacts, "impact")}` + (r.impacts.shakes ? ` dont ${r.impacts.shakes} shake` : ""));
  if (r.sounds) out.push(`${plural(r.sounds.sounds, "son")}`);
  if (r.texts) out.push(`${plural(r.texts.texts, "mot")}`);
  if (r.finish) out.push("finitions");
  return out.join(" · ");
}
// tout d'un coup : coupes (si besoin) → kills → montage + habillage, un seul Ctrl+Z
async function full() {
  if (S.busy) return;
  let info = await refresh(); if (!info) return;
  if (!info.markers.some(isCut)) {
    if (!info.markers.some(isHand)) { toast("Pose d'abord tes coupes (boutons, ou * pendant la lecture)", true); return; }
    if (!(await prepareCuts(true))) return;
  }
  if (!(await findKills(true))) return;
  const p = plan();
  if (!p || !p.items.length) { toast(p && p.skipped[0] ? "Aucun clip à poser : " + p.skipped[0].why : "Aucun clip à poser", true); return; }
  if (S.st.n.clip && D.replace && !(await confirmBox("Remplacer le montage auto ?", `Cette comp a déjà un montage auto (${plural(S.st.n.clip, "clip")}). Il sera remplacé par le nouveau. Un Ctrl+Z revient en arrière.`, "Remplacer"))) return;
  await step("Montage en cours…", async () => {
    const r = await call("autoBuild", { items: p.items, ramp: D.ramp ? RAMP : null, fill: D.fill, replace: D.replace, bin: "Montage auto · " + (dirMode() ? p.keys.join(" + ") : "clips"),
      impacts: D.doImpacts ? impArgs() : null, sounds: D.doSounds && (D.snd.file || Object.keys(D.snd.byKey).length) ? sndArgs() : null,
      texts: D.doTexts && words().length ? txtArgs() : null, finish: D.doFinish ? D.fin : null });
    const sk = (r.edit.skipped || []).concat(p.skipped);
    S.res = {};
    if (r.edit.done) doneScreen(r, p, sk); else toast("Aucun clip posé" + (sk.length ? " : " + sk[0].why : ""), true);
  });
}
// écran de fin du montage : récap, « Lire » (aperçu dans AE) et « Annuler » (le Ctrl+Z du montage)
function doneScreen(r, p, sk) {
  const mr = $("#modalRoot"), close = () => { mr.innerHTML = ""; document.removeEventListener("keydown", esc); };
  const esc = (e) => { if (e.key === "Escape") close(); };
  const t0 = Math.min(...p.items.map((x) => x.start)), t1 = Math.max(...p.items.map((x) => x.end));
  const stat = (n, l) => h("div", { class: "dstat" }, h("b", null, String(n)), h("span", null, l));
  const stats = [stat(r.edit.done, r.edit.done > 1 ? "clips" : "clip")];
  if (r.impacts) stats.push(stat(r.impacts.impacts, "impacts" + (r.impacts.shakes ? ` · ${r.impacts.shakes} shake` : "")));
  if (r.sounds) stats.push(stat(r.sounds.sounds, r.sounds.sounds > 1 ? "sons" : "son"));
  if (r.texts) stats.push(stat(r.texts.texts, r.texts.texts > 1 ? "mots" : "mot"));
  stats.push(stat((t1 - t0).toFixed(1) + " s", "de montage"));
  mr.append(h("div", { class: "modal-bg done-bg", onmousedown: (e) => { if (e.target.classList.contains("modal-bg")) close(); } },
    h("div", { class: "modal done" },
      h("div", { class: "dcheck", html: '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/><path d="M15 27l7 7 15-16"/></svg>' }),
      h("h3", null, "Montage prêt"),
      h("p", null, [r.edit.ramped ? `speed ramp sur ${r.edit.ramped}` : null, r.finish ? "finitions posées" : null, sk.length ? `${sk.length} coupe${sk.length > 1 ? "s" : ""} ignorée${sk.length > 1 ? "s" : ""} : ${sk[0].why}` : null].filter(Boolean).join(" · ") || "Tout est posé dans ta comp."),
      h("div", { class: "dstats" }, stats),
      h("div", { class: "btns" },
        h("button", { class: "btn", title: "Le Ctrl+Z du montage : tout revient comme avant", onclick: async () => { close(); try { await call("autoUndo"); await refresh(true); toast("Montage annulé"); } catch (e) { toast(e.message, true); } } }, "Annuler"),
        h("button", { class: "btn", onclick: close }, "Fermer"),
        h("button", { class: "btn main", onclick: async () => { close(); try { const q = await call("autoPreview", { t: t0 }); if (!q.played) toast("Indicateur au début du montage : Espace pour lire"); } catch (e) { toast(e.message, true); } } }, ic("play", 14), "Lire")))));
  document.addEventListener("keydown", esc);
}
async function montageOnly() {
  const info = await refresh(); if (!info) return;
  const p = plan();
  if (!p.marks.length) { toast("Prépare d'abord les coupes", true); return; }
  if (!p.items.length) { toast(p.kills.length ? "Aucun clip à poser : " + (p.skipped[0] ? p.skipped[0].why : "pas assez de coupes") : "Cherche d'abord les clips", true); return; }
  await step("Montage…", async () => {
    const r = await call("autoEdit", { items: p.items, ramp: D.ramp ? RAMP : null, fill: D.fill, bin: "Montage auto · " + (dirMode() ? p.keys.join(" + ") : "clips") });
    S.res = {}; toast(`${plural(r.done, "clip")} posé${r.done > 1 ? "s" : ""}` + (r.skipped.length ? ` · ${r.skipped.length} ignoré(s)` : ""), !r.done);
  });
}
const runImpacts = () => step("Impacts…", async () => { const r = await call("autoImpacts", impArgs()); toast(`${plural(r.impacts, "impact")} posé${r.impacts > 1 ? "s" : ""}` + (r.shakes ? ` · ${r.shakes} shake` : "") + (r.sapphire ? " · Sapphire" : " · effets natifs")); });
const runSounds = () => step("Sons…", async () => {
  if (!D.snd.file && !Object.keys(D.snd.byKey).length) throw new Error("Choisis un son de kill (onglet Sons)");
  const r = await call("autoSounds", sndArgs()); toast(`${plural(r.sounds, "son")} posé${r.sounds > 1 ? "s" : ""}` + (r.missing.length ? ` · introuvable : ${r.missing[0]}` : ""), !!r.missing.length);
});
const runTexts = () => step("Paroles…", async () => { if (!words().length) throw new Error("Écris tes paroles d'abord"); const r = await call("autoTexts", txtArgs()); toast(`${plural(r.texts, "mot")} posé${r.texts > 1 ? "s" : ""}`); });
const runFinish = () => step("Finitions…", async () => { const r = await call("autoFinish", D.fin); toast(["finitions posées", r.flashes ? plural(r.flashes, "flash", "flashs") : "", r.zoom ? "zoom de fin" : "", r.fade ? "fondu au noir" : ""].filter(Boolean).join(" · ")); });
async function clearAll() {
  const n = Object.values(S.st.n || {}).reduce((a, b) => a + b, 0);
  if (!n) { toast("Pas de montage auto dans cette comp"); return; }
  if (!(await confirmBox("Retirer le montage auto ?", `${plural(n, "calque")} créés par LithFX Auto seront retirés de cette comp (tes coupes restent). Un Ctrl+Z revient en arrière.`, "Retirer"))) return;
  await step("Nettoyage…", async () => { const r = await call("autoClear", {}); toast(`${plural(r, "calque")} retiré${r > 1 ? "s" : ""}`); });
}

// ============================================================ sons : liste + écoute
// sons fournis avec LithFX (sounds/weapons) : dossier par défaut ; un autre dossier se choisit avec la tuile Dossier
const isDir = (d) => { try { return !!d && N.fs.statSync(d).isDirectory(); } catch (e) { return false; } };
async function loadSounds() {
  let folder = D.snd.folder;
  if (!isDir(folder) && isDir(BUNDLED)) folder = BUNDLED;
  try { const r = await call("listSounds", { folder }); r.files.sort((a, b) => a.name.localeCompare(b.name, "fr")); S.sounds = r; if (!D.snd.folder) setD("snd.folder", r.folder, false); }
  catch (e) { S.sounds = { folder, files: [], err: e.message }; }
  // Blade Storm : le son des kunais par défaut (une seule fois : si tu l'enlèves, il ne revient pas)
  if (!D.snd.bladeSet) {
    const b = S.sounds.files.find((f) => { const pr = LithAuto.soundPreset(f.path); return pr && pr.key === "kunai"; });
    if (b) { if (!D.snd.byKey.kunai) D.snd.byKey = Object.assign({}, D.snd.byKey, { kunai: b.path }); D.snd.bladeSet = true; save(); }
  }
  render();
  loadSkinCatalog();
  measureOnsets(S.sounds.files.map((f) => f.path));
}

// ---------------- attaque : où le son commence vraiment dans le mp3 (mesuré une fois par fichier, gardé dans auto.json)
function attackAuto(path) {
  const pr = LithAuto.soundPreset(path); if (pr) return Math.round(pr.attack * 1000);
  const a = D.snd.auto[path]; return a ? Math.round(a[1] * 1000) : 0;
}
// favoris : par nom de fichier (restent valables si le dossier change)
const favKey = (path) => String(path).split(/[\\/]/).pop().toLowerCase();
const isFav = (path) => D.snd.fav.includes(favKey(path));
function toggleFav(path) { const k = favKey(path); setD("snd.fav", isFav(path) ? D.snd.fav.filter((x) => x !== k) : D.snd.fav.concat([k])); }
const attackOf = (path) => (D.snd.att[path] !== undefined ? D.snd.att[path] : attackAuto(path));
async function measureOnsets(paths) {
  if (!N) return;
  if (N.ffmpeg === undefined) N.ffmpeg = LithAuto.findFfmpeg(N);
  if (!N.ffmpeg) return;
  let changed = false;
  for (const p of paths) {
    let m = 0; try { m = Math.round(N.fs.statSync(p).mtimeMs); } catch (e) { continue; }
    const a = D.snd.auto[p]; if (a && a[0] === m) continue;
    // execFileSync, un fichier à la fois avec une pause entre deux : les rappels asynchrones de Node restent bloqués dans CEP
    await new Promise((r) => setTimeout(r, 30));
    let t = null; try { t = LithAuto.soundOnset(N, N.ffmpeg, p); } catch (e) { }
    if (t !== null) { D.snd.auto[p] = [m, Math.round(t * 1000) / 1000]; changed = true; }
  }
  if (changed) { save(); renderSoon(); }
}

// ---------------- icônes des skins (catalogue valorant-api, gardé 30 jours dans %APPDATA%/LithFX/skins)
const SKDIR = dataFile ? N.path.join(N.path.dirname(dataFile), "skins") : "";
const SK = { cat: null, loading: false, err: "" }, skinCache = {};
let renderT = null;
const renderSoon = () => { clearTimeout(renderT); renderT = setTimeout(render, 150); };
// fetch du navigateur (le module https de Node reste bloqué dans les panneaux CEP) ; valorant-api accepte les requêtes de partout
async function httpGet(url) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
  try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error("HTTP " + r.status); return req("buffer").Buffer.from(await r.arrayBuffer()); }
  finally { clearTimeout(t); }
}
async function loadSkinCatalog() {
  if (SK.cat || SK.loading || !N) return;
  SK.loading = true;
  const f = N.path.join(SKDIR, "catalogue2.json");
  try { if (Date.now() - N.fs.statSync(f).mtimeMs < 30 * 864e5) SK.cat = JSON.parse(N.fs.readFileSync(f, "utf8")); } catch (e) { }
  if (!SK.cat) try {
    const get = (q) => httpGet("https://valorant-api.com/v1/weapons" + q).then((b) => JSON.parse(b.toString("utf8")).data);
    const [en, fr] = await Promise.all([get(""), get("?language=fr-FR")]), frm = {};
    fr.forEach((w) => w.skins.forEach((x) => { frm[x.uuid] = x.displayName; }));
    SK.cat = [];
    en.forEach((w) => w.skins.forEach((x) => { const c0 = (x.chromas || [])[0] || {}, icon = x.displayIcon || c0.displayIcon || c0.fullRender || ""; if (icon) SK.cat.push({ u: x.uuid, en: x.displayName, fr: frm[x.uuid] || "", w: w.displayName, icon }); }));
    N.fs.mkdirSync(SKDIR, { recursive: true }); N.fs.writeFileSync(f, JSON.stringify(SK.cat));
  } catch (e) { SK.err = "Icônes des skins indisponibles (pas d'internet ?)"; try { SK.cat = JSON.parse(N.fs.readFileSync(f, "utf8")); } catch (e2) { SK.cat = []; } }
  SK.loading = false; SK.guns = SK.knives = null; renderSoon(); if (pickerFill) pickerFill();
}
const guns = () => SK.guns || (SK.guns = (SK.cat || []).filter((x) => x.w !== "Melee"));
const knives = () => SK.knives || (SK.knives = (SK.cat || []).filter((x) => x.w === "Melee").sort((a, b) => a.en.localeCompare(b.en)));
// icône d'un skin du catalogue : fichier local si déjà téléchargé, sinon téléchargée une fois (rendu relancé ensuite)
const iconPending = {};
function skinIcon(m) {
  if (!m) return null;
  const f = N.path.join(SKDIR, m.u + ".png");
  if (N.fs.existsSync(f)) return f;
  if (!iconPending[m.u]) { iconPending[m.u] = 1; httpGet(m.icon).then((b) => { N.fs.mkdirSync(SKDIR, { recursive: true }); N.fs.writeFileSync(f, b); renderSoon(); }).catch(() => { }); }
  return null;
}
// skin d'un son : { name, img }
function skinOf(path) {
  const ov = D.snd.skin[favKey(path)];
  if (ov === "none") return { name: "", img: null, manual: true };
  if (ov && SK.cat) { const m = SK.cat.find((x) => x.u === ov); if (m) return { name: m.en, img: skinIcon(m), manual: true }; }
  const pr = LithAuto.soundPreset(path);
  if (pr) { const img = extImg(pr.icon); return { name: pr.name, img: img && N.fs.existsSync(img) ? img : null, ability: true }; }
  if (!SK.cat) return { name: "", img: null };
  if (!(path in skinCache)) skinCache[path] = LithAuto.matchSkin(path, guns());
  const m = skinCache[path];
  return { name: m ? m.en : "", img: skinIcon(m) };
}
// couteau d'un dossier : nom exact du skin (créé par le bouton +), sinon le skin de couteau le plus proche
function knifeOf(folder) {
  if (!SK.cat) return null;
  const n = LithAuto.skinNorm(folder), ks = knives();
  return ks.find((k) => LithAuto.skinNorm(k.en) === n || (k.fr && LithAuto.skinNorm(k.fr) === n))
    || ks.find((k) => LithAuto.skinNorm(k.en).startsWith(n) || n.startsWith(LithAuto.skinNorm(k.en))) || null;
}
// sons et icônes fournis : livrés dans le ZIP ; s'il en manque (mise à jour depuis le panneau), téléchargés une fois depuis GitHub
async function ensureAssets() {
  if (!N || !EXT) return;
  let list = []; try { list = JSON.parse(N.fs.readFileSync(N.path.join(EXT, "assets.json"), "utf8")).files || []; } catch (e) { return; }
  const miss = list.filter((p) => !/\.\.|^[\/\\]|:/.test(p) && !N.fs.existsSync(N.path.join(EXT, p)));
  if (!miss.length) return;
  let repo = "linor240/lithfx";
  try { const d = await call("loadData"), r = d && d.settings && d.settings.updateRepo; if (r && /^[\w.-]+\/[\w.-]+$/.test(r.trim())) repo = r.trim(); } catch (e) { }
  let ok = 0;
  for (let i = 0; i < miss.length; i++) {
    S.assets = `Sons fournis · téléchargement ${i + 1}/${miss.length}`; renderSoon();
    try {
      const b = await httpGet(`https://raw.githubusercontent.com/${repo}/main/LithFX/${miss[i].split("/").map(encodeURIComponent).join("/")}`), f = N.path.join(EXT, miss[i]);
      N.fs.mkdirSync(N.path.dirname(f), { recursive: true }); N.fs.writeFileSync(f + ".part", b); N.fs.renameSync(f + ".part", f); ok++;
    } catch (e) { }
  }
  S.assets = ""; if (ok) S.sounds = null; renderSoon();
  if (ok < miss.length) toast(`${miss.length - ok} fichier(s) fourni(s) pas téléchargé(s) (pas d'internet ?)`, true);
}
const fileUrl = (p) => "file:///" + p.replace(/\\/g, "/").replace(/^\/+/, "").split("/").map((x, i) => (i === 0 && /^[A-Za-z]:$/.test(x)) ? x : encodeURIComponent(x)).join("/");
function play(path) {
  try {
    if (audio) { audio.pause(); audio = null; }
    if (S.playing === path) { S.playing = ""; render(); return; }
    const clean = path.replace(/\\/g, "/").replace(/^\/+/, "");
    audio = new Audio("file:///" + clean.split("/").map((p, i) => (i === 0 && /^[A-Za-z]:$/.test(p)) ? p : encodeURIComponent(p)).join("/"));
    audio.volume = 0.8; audio.onended = () => { S.playing = ""; render(); };
    audio.play().catch(() => toast("Écoute impossible pour ce fichier", true));
    S.playing = path; render();
  } catch (e) { toast("Écoute impossible", true); }
}
const sndName = (p) => (p ? p.split(/[\\/]/).pop().replace(/\.[^.]+$/, "") : "aucun");

// ---------------- aperçus : l'image du kill de chaque clip (ffmpeg, une fois, %APPDATA%/LithFX/thumbs)
const THDIR = dataFile ? N.path.join(N.path.dirname(dataFile), "thumbs") : "";
const thQ = [], thPend = {}; let thBusy = false;
const hash = (t) => { let a = 5381; for (let i = 0; i < t.length; i++) a = ((a * 33) ^ t.charCodeAt(i)) >>> 0; return a.toString(16); };
function thumbOf(f, t) {
  if (!N || !THDIR) return null;
  const k = hash(f + "@" + Math.round(t * 1000) + ":" + fsig(f)), p = N.path.join(THDIR, k + ".jpg");
  if (N.fs.existsSync(p)) return p;
  if (!thPend[k]) { thPend[k] = 1; thQ.push({ f, t, p }); pumpThumbs(); }
  return null;
}
async function pumpThumbs() {
  if (thBusy || !thQ.length) return;
  if (N.ffmpeg === undefined) N.ffmpeg = LithAuto.findFfmpeg(N);
  if (!N.ffmpeg) return;
  thBusy = true;
  try { N.fs.mkdirSync(THDIR, { recursive: true }); } catch (e) { }
  while (thQ.length) {
    const j = thQ.pop(); // le dernier demandé d'abord : ce qui est à l'écran
    await LithAuto.run(N, N.ffmpeg, ["-v", "error", "-ss", Math.max(0, j.t).toFixed(3), "-i", j.f, "-frames:v", "1", "-vf", "scale=256:-2", "-q:v", "5", "-y", j.p], { timeout: 20000 });
    renderSoon(); if (pickerFill) pickerFill();
  }
  thBusy = false;
}
const thumbEl = (f, t, cls) => { const p = thumbOf(f, t); return p ? h("img", { class: "thumb " + (cls || ""), src: fileUrl(p), alt: "" }) : h("span", { class: "thumb none " + (cls || "") }, ic("clips", 16)); };

// ---------------- choisir le clip d'une coupe : tous les kills du dossier (ou de tous), avec l'aperçu
function clipPicker(m) {
  const info = S.info; if (!info) return;
  const mr = $("#modalRoot"), close = () => { mr.innerHTML = ""; pickerFill = null; };
  let all = false;
  const grid = h("div", { class: "cgrid" }), cur = pins()[tKey(m.t)];
  const p0 = plan(), used = {}; (p0 ? p0.items : []).forEach((x) => { if (x.file) used[x.file + "@" + Math.round(x.kill * 1000)] = x.start; });
  const allBtn = h("button", { class: "btn" }), note = h("div", { class: "hint" });
  pickerFill = () => {
    grid.innerHTML = "";
    const fl = all ? [...new Set(cats().flatMap((c) => files(c.name)))] : files(m.key);
    let todo = 0;
    fl.forEach((f) => {
      const r = hydrate(f, info.fps);
      if (!r) { todo++; return; }
      if (r.why) return;
      keep(r).forEach((k) => {
        const id = killId(f, k), u = used[id], on = id === cur;
        grid.append(h("button", { class: "cc" + (on ? " on" : ""), title: f, onclick: () => { close(); setPin(m.t, id); toast(`Coupe à ${m.t.toFixed(2)} s : ${shortName(r.name)}`); } },
          thumbEl(f, k.src), h("span", { class: "n" }, shortName(r.name)),
          h("span", { class: "s" }, `kill ${k.src.toFixed(2)} s` + (on ? " · choisi" : u !== undefined && Math.abs(u - m.t) > 1e-3 ? ` · déjà à ${u.toFixed(2)} s` : ""))));
      });
    });
    if (!grid.childNodes.length) grid.append(h("div", { class: "hint" }, "Aucun clip analysé ici pour l'instant."));
    note.textContent = todo ? `${plural(todo, "clip")} pas encore analysé${todo > 1 ? "s" : ""} : « Préparer tout » dans l'onglet Clips les ajoute ici.` : "";
    allBtn.textContent = all ? `Seulement « ${m.key} »` : "Tous les dossiers";
  };
  allBtn.onclick = () => { all = !all; pickerFill(); };
  mr.append(h("div", { class: "modal-bg", onmousedown: (e) => { if (e.target.classList.contains("modal-bg")) close(); } },
    h("div", { class: "modal wide" }, h("h3", null, `Coupe à ${m.t.toFixed(2)} s · ${m.key || "sans catégorie"}`),
      h("p", null, "Choisis le clip de cette coupe : il est gardé (📌) même si tu relances le montage."), grid, note,
      h("div", { class: "btns" }, allBtn, cur ? h("button", { class: "btn", onclick: () => { close(); setPin(m.t, ""); } }, "Automatique") : null, h("button", { class: "btn", onclick: close }, "Fermer")))));
  pickerFill();
}

// ---------------- préparer tous les clips des dossiers (une fois ; ensuite tout est instantané)
async function prepareAll() {
  if (S.busy || !CS) return;
  const info = S.info || await refresh(); if (!info) return;
  const fl = [...new Set(cats().flatMap((c) => files(c.name)))], todo = fl.filter((f) => !hydrate(f, info.fps));
  if (!todo.length) { toast(`Tes ${plural(fl.length, "clip")} sont déjà prêts`); return; }
  S.cancel = false; exclC = null;
  const cache = LithAuto.csReadCache(N, CS); let n = 0;
  try {
    for (const f of todo) {
      if (S.cancel) break;
      S.busy = `Préparation · ${n + 1}/${todo.length} · ${shortName(f).slice(0, 30)}`; S.prog = n / todo.length; render();
      if (!(await analyseOne(f, info.fps, cache))) break; n++;
    }
  } finally { S.busy = ""; S.prog = 0; todoC = null; render(); }
  toast(S.cancel ? `Arrêté : ${n}/${todo.length} clips préparés (repris au prochain clic)` : `${plural(n, "clip")} préparé${n > 1 ? "s" : ""} : les montages suivants seront instantanés`);
}

// ---------------- marqueurs posés depuis le panneau (un bouton par dossier, à l'indicateur de temps)
async function addMark(key) {
  try { const r = await call("autoAddMark", { key }); await refresh(true); toast(`${key} à ${r.t.toFixed(2)} s` + (r.cut ? " (coupe)" : "")); }
  catch (e) { toast(e.message, true); }
}
function markButtons(compact) {
  const cs = dirMode() ? cats() : [];
  if (!cs.length) return null;
  const names = cs.map((c) => c.name), both = names.some((n) => LithAuto.dashSide(n) === "L") && names.some((n) => LithAuto.dashSide(n) === "R");
  const btn = (key, label, icon, tip) => h("button", { class: "mk", title: tip || `Poser une coupe « ${key} » à l'indicateur de temps`, onclick: () => addMark(key) }, h("span", { class: "mi" }, icon), h("span", null, label));
  return h("div", { class: "markbar" + (compact ? " compact" : "") }, compact ? h("span", { class: "mlab" }, "Poser une coupe") : null, cs.map((c) => btn(c.name, c.name, catIcon(c.name))),
    both ? btn("dash", compact ? "auto" : "dash auto", h("span", { class: "skin dashic both" }, h("img", { src: fileUrl(extImg("img/tailwind.png")), alt: "" }), h("img", { src: fileUrl(extImg("img/tailwind.png")), alt: "" })), "« dash » : droite ou gauche, choisi tout seul pour ne jamais répéter le même côté") : null);
}

// ============================================================ piste (aperçu du montage) : forme d'onde, clips, indicateur de temps
// forme d'onde de la musique de la comp (ffmpeg → PCM 8 kHz mono → un pic par 10 ms), gardée sur le disque
const WVDIR = dataFile ? N.path.join(N.path.dirname(dataFile), "waves") : "";
const WV = { key: "", peaks: null, busy: false, info: null, err: "" };
async function loadWave() {
  if (WV.busy || !N) return;
  let a; try { a = await call("autoMusic"); } catch (e) { a = null; }
  if (!a) { WV.info = null; WV.peaks = null; WV.key = ""; return; }
  const key = a.path + "|" + fsig(a.path);
  WV.info = a; if (WV.key === key && WV.peaks) return;
  const jf = N.path.join(WVDIR, hash(key) + ".json");
  try { WV.peaks = JSON.parse(N.fs.readFileSync(jf, "utf8")); WV.key = key; renderSoon(); return; } catch (e) { }
  if (N.ffmpeg === undefined) N.ffmpeg = LithAuto.findFfmpeg(N);
  if (!N.ffmpeg) return;
  WV.busy = true;
  try {
    const raw = N.path.join(N.os.tmpdir(), "lithfx-wave-" + hash(key) + ".raw");
    const r = await LithAuto.run(N, N.ffmpeg, ["-v", "error", "-i", a.path, "-ac", "1", "-ar", "8000", "-f", "s16le", "-y", raw], { timeout: 60000 });
    if (r.err) throw new Error(r.err);
    const b = N.fs.readFileSync(raw), n = Math.floor(b.length / 2), step = 80, out = [];
    for (let i = 0; i < n; i += step) { let m = 0; for (let j = i; j < Math.min(n, i + step); j++) { const v = Math.abs(b.readInt16LE(j * 2)); if (v > m) m = v; } out.push(m); }
    const mx = Math.max(1, ...out); WV.peaks = out.map((v) => Math.round(v / mx * 100));
    try { N.fs.unlinkSync(raw); } catch (e) { }
    try { N.fs.mkdirSync(WVDIR, { recursive: true }); N.fs.writeFileSync(jf, JSON.stringify(WV.peaks)); } catch (e) { }
    WV.key = key; renderSoon();
  } catch (e) { WV.err = e.message; } finally { WV.busy = false; }
}
// pic de la musique au temps comp t (calque audio : début, étirement)
function peakAt(t) {
  const a = WV.info, pk = WV.peaks; if (!a || !pk) return 0;
  if (t < a.inPoint || t > a.outPoint) return 0;
  const at = (t - a.start) * 100 / (a.stretch || 100), i = Math.floor(at * 100);
  return i >= 0 && i < pk.length ? pk[i] : 0;
}
function drawWave(cv, t0, span) {
  const w = cv.clientWidth, hh = cv.clientHeight; if (!w || !hh) return;
  const dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = hh * dpr;
  const g = cv.getContext("2d"); g.scale(dpr, dpr); g.clearRect(0, 0, w, hh);
  const css = getComputedStyle(document.documentElement), col = css.getPropertyValue("--wave").trim() || "rgba(255,255,255,.28)";
  g.fillStyle = col;
  const bw = 2, gap = 1;
  for (let x = 0; x < w; x += bw + gap) {
    let m = 0; const ta = t0 + x / w * span, tb = t0 + (x + bw) / w * span;
    for (let t = ta; t <= tb; t += 0.01) m = Math.max(m, peakAt(t));
    const v = Math.max(1, m / 100 * (hh - 2)); g.fillRect(x, (hh - v) / 2, bw, v);
  }
}
// indicateur de temps d'AE en direct sur la piste (lu toutes les 300 ms quand le panneau est visible)
let TR = null, ctiT = null;
async function pollCti() {
  clearTimeout(ctiT);
  if (TR && TR.el.isConnected && document.visibilityState === "visible" && !S.busy) {
    try { const t = await call("autoTime"); placeCti(t); } catch (e) { }
  }
  ctiT = setTimeout(pollCti, 300);
}
function placeCti(t) {
  if (!TR || !TR.el.isConnected) return;
  const x = (t - TR.t0) / TR.span * 100, on = t >= 0 && x >= -0.5 && x <= 100.5;
  TR.cti.style.display = on ? "" : "none"; if (on) TR.cti.style.left = Math.max(0, Math.min(100, x)) + "%";
  TR.ctiLab.textContent = t >= 0 ? t.toFixed(2) + " s" : "";
}
const SEEN = new Set(); // blocs déjà affichés : seuls les nouveaux s'animent (ils se remplissent un par un)
function track(p) {
  const info = S.info; if (!info) return null;
  let mk = p ? p.mk : [], items = p ? p.items : [];
  // pas encore de coupes : aperçu de tes marqueurs à la main (couleur = nom du marqueur)
  if (!mk.length) mk = info.markers.filter((m) => m.comp && isHand(m)).map((m) => ({ t: m.t, key: String(m.c || "").trim().toLowerCase(), named: !!m.c }));
  if (!mk.length) return h("div", { class: "empty" }, "Pose tes coupes avec les boutons ci-dessous à l'indicateur de temps\n(ou * pendant la lecture). La piste du montage s'affiche ici.");
  if (!WV.busy) loadWave();
  const planned = new Set(items.map((x) => Math.round(x.start * 1000)));
  const t0 = Math.max(0, Math.min(...mk.map((m) => m.t)) - 0.15), lastM = Math.max(...mk.map((m) => m.t));
  let t1 = Math.max(lastM, ...items.map((x) => x.end));
  if (!planned.has(Math.round(lastM * 1000)) && t1 - lastM < 0.05) t1 = lastM + Math.max(0.3, (t1 - t0) * 0.1); // place pour la dernière coupe sans clip
  const span = Math.max(0.5, t1 - t0), X = (t) => ((t - t0) / span * 100), W = (a, b) => Math.max(0.6, Math.min(100 - X(a), X(b) - X(a)));
  const keys = [...new Set(mk.map((m) => m.key))], pick = p && dirMode();
  const cv = h("canvas", { class: "wave" });
  const blocks = items.map((x) => {
    const id = x.file + "@" + x.start.toFixed(3) + "@" + x.kill.toFixed(3), isNew = !SEEN.has(id); SEEN.add(id);
    const th = x.file ? thumbOf(x.file, x.kill) : "", wpc = W(x.start, x.end);
    return h("div", { class: "plan" + (pick ? " pick" : "") + (isNew ? " new" : "") + (th ? " th" : ""), title: `${shortName(x.name)}\nkill ${x.kill.toFixed(3)} s` + (pick ? "\nClic : choisir un autre clip" : ""),
      onclick: pick ? () => clipPicker({ t: x.start, key: x.key }) : null,
      style: { left: X(x.start) + "%", width: wpc + "%", "--k": kcol(x.key), backgroundImage: th ? `url("${fileUrl(th)}")` : null } },
      h("span", { class: "pl" }, (x.pin ? "📌 " : "") + (x.key || "")));
  });
  const miss = mk.filter((m) => !planned.has(Math.round(m.t * 1000))).map((m) => { const nx = mk.find((y) => y.t > m.t); return h("div", { class: "plan miss" + (pick ? " pick" : ""), title: "Coupe sans clip : cherché au lancement, ou clic pour en choisir un", onclick: pick ? () => clipPicker(m) : null, style: { left: X(m.t) + "%", width: W(m.t, nx ? nx.t : t1) + "%" } }, h("span", { class: "pl" }, "à remplir")); });
  const cti = h("div", { class: "cti", style: { display: "none" } }, h("span", { class: "ctil" }));
  const sweep = S.busy && S.prog ? h("div", { class: "sweep", style: { width: Math.round(S.prog * 100) + "%" } }) : null;
  const el = h("div", { class: "track hero" + (S.busy ? " working" : "") },
    h("div", { class: "stage" },
      h("div", { class: "wavebox" + (WV.peaks ? "" : " nowave"), title: WV.info ? "Musique : " + WV.info.name : "Pas de musique dans la comp : la forme d'onde s'affiche quand tu en importes une" }, cv, mk.map((m) => h("span", { class: "tick", title: `${m.t.toFixed(2)} s · ${m.key || "sans catégorie"}`, style: { left: X(m.t) + "%", background: kcol(m.key) } }))),
      h("div", { class: "lane clips" }, blocks, miss), sweep, cti),
    h("div", { class: "ruler" }, h("span", null, t0.toFixed(2) + " s"), h("span", null, `${plural(Math.min(items.length, mk.length), "clip")} / ${plural(mk.length, "coupe")}`), h("span", null, t1.toFixed(2) + " s")),
    pick && mk.length ? h("div", { class: "hint" }, "Clic sur un clip pour le changer · 📌 = choisi par toi · hachuré = coupe sans clip · trait blanc = indicateur de temps") : null,
    keys.length > 1 || keys[0] ? h("div", { class: "legend" }, keys.map((k) => h("span", null, h("i", { style: { background: kcol(k) } }), `${k || "sans catégorie"} (${mk.filter((m) => m.key === k).length})`))) : null);
  TR = { el, t0, span, cti, ctiLab: cti.firstChild };
  requestAnimationFrame(() => { if (WV.peaks) drawWave(cv, t0, span); placeCti(info.time); });
  return el;
}

// ============================================================ onglets
const TABS = [["home", "Montage", "home"], ["cuts", "Coupes", "cut"], ["clips", "Clips", "clips"], ["imp", "Impacts", "bolt"], ["snd", "Sons", "sound"], ["txt", "Paroles", "text"], ["fin", "Finitions", "flag"]];
function todoOf(tab, p) {
  const info = S.info; if (!info) return "";
  const noSnd = !D.snd.file && !Object.keys(D.snd.byKey).length;
  return {
    cuts: !info.markers.some(isCut) && !info.markers.some(isHand) ? "Pas encore de coupe" : "",
    clips: dirMode() && !root() ? "Choisis ton dossier de clips" : (todoClips().todo.length ? `${plural(todoClips().todo.length, "clip")} à préparer` : ""),
    snd: D.doSounds && noSnd ? "Choisis un son de kill" : "",
    txt: D.doTexts && !words().length ? "Écris tes paroles" : "",
  }[tab] || "";
}
function busyStatus() { return S.busy ? status("busy", S.busy, S.cancel ? [chip("arrêt…")] : [h("button", { class: "chip stop", onclick: stopAll }, "■ Arrêter")], S.prog || undefined) : null; }

function startCard(p) {
  if (!dirMode() || !N) return null;
  const r = root(), has = r && cats().some((c) => c.n > 0), td = todoClips(), info = S.info;
  const cuts = !!(info && (info.markers.some(isCut) || info.markers.some(isHand)));
  const prep = has && !td.todo.length;
  if (r && has && cuts && prep) return null;
  if (r && has && cuts) return h("div", { class: "nudge" }, ic("bolt", 15), h("span", null, `${plural(td.todo.length, "clip")} jamais analysé${td.todo.length > 1 ? "s" : ""} : prépare-les une fois, les montages deviennent instantanés.`),
    h("button", { class: "btn", disabled: !!S.busy, onclick: prepareAll }, `Préparer · ~${prepMin(td.todo.length)} min`));
  const st = (ok, t, sub, act) => h("div", { class: "ob" + (ok ? " ok" : "") }, h("span", { class: "obn" }, ok ? "✓" : ""), h("div", { class: "nm2" }, h("div", { class: "nm" }, t), sub ? h("div", { class: "sub" }, sub) : null), !ok && act ? act : null);
  return h("div", { class: "sec start" }, h("h2", null, "Pour commencer"),
    st(!!r, "Choisir ton dossier de clips", r ? r.split(/[\\/]/).slice(-2).join("\\") : "LithFX y crée flick, kunai, dash left, dash right", h("button", { class: "btn main", onclick: pickRoot }, "Choisir")),
    st(has, "Ranger tes clips dans les dossiers", r ? "un clip par fichier, dans le dossier de son type" : "", r ? h("button", { class: "btn", onclick: () => openDir(r) }, "Ouvrir") : null),
    st(prep, "Préparer tes clips (une seule fois)", has && td.todo.length ? `${plural(td.todo.length, "clip")} · environ ${prepMin(td.todo.length)} min, tu peux arrêter et reprendre` : "LithFX trouve l'image du kill de chaque clip", has ? h("button", { class: "btn", disabled: !!S.busy, onclick: prepareAll }, "Préparer") : null),
    st(cuts, "Poser tes coupes sur la musique", "indicateur de temps sur la syllabe, puis un bouton ci-dessous (ou * dans AE)"),
    h("div", { class: "hint" }, "Ensuite « Montage complet » en bas : un seul Ctrl+Z annule tout."));
}
function viewHome(p) {
  const info = S.info, mk = p ? p.mk : [], n = S.st.n || {};
  const byKey = {}; mk.forEach((m) => { byKey[m.key] = (byKey[m.key] || 0) + 1; });
  const fs0 = fillState(p), hand = info ? info.markers.filter(isHand).length : 0;
  const st = S.busy ? busyStatus() : !info ? status("warn", S.err || "Lecture de la comp…")
    : !mk.length ? status("idle", hand ? `${plural(hand, "coupe")} posée${hand > 1 ? "s" : ""} · « Montage complet » fait le reste` : "Pose tes coupes, puis « Montage complet » fait le reste.")
    : status(fs0.miss ? "idle" : "", fs0.text,
      Object.keys(byKey).map((k) => chip(`${byKey[k]} ${k || "sans catégorie"}`, kcol(k))).concat(n.clip ? [chip(`déjà monté : ${plural(n.clip, "clip")}`)] : []));
  return [
    startCard(p),
    h("div", { class: "sec" }, h("h2", null, S.st.comp || "Montage"), track(p), st, dirMode() && root() ? markButtons(true) : null,
      h("div", { class: "lab2" }, "Ajouter au montage"),
      h("div", { class: "tiles" },
        tile("bolt", "Impacts", () => setD("doImpacts", !D.doImpacts), { tog: true, on: D.doImpacts, tip: "Warp, flash, shake sur chaque clip" }),
        tile("sound", "Sons de kill", () => setD("doSounds", !D.doSounds), { tog: true, on: D.doSounds, tip: D.snd.file ? sndName(D.snd.file) : "Choisis un son dans l'onglet Sons" }),
        tile("text", "Paroles", () => setD("doTexts", !D.doTexts), { tog: true, on: D.doTexts, tip: words().length ? plural(words().length, "mot") : "Écris tes paroles dans l'onglet Paroles" }),
        tile("flag", "Finitions", () => setD("doFinish", !D.doFinish), { tog: true, on: D.doFinish, tip: "Flash, zoom de fin, fondu au noir" })),
      h("div", { class: "hint" }, "Tout se fait en une fois, et un seul ", h("b", null, "Ctrl+Z"), " annule tout.")),
    fold("Réglages du montage", [D.ramp ? "speed ramp" : "sans ramp", D.fill ? "plein écran" : null].filter(Boolean).join(" · "), [
      row("Speed ramp Signature", sw(D.ramp, (v) => setD("ramp", v)), "aller ×1,2, arrêt, retour"),
      row("Clips en plein écran", sw(D.fill, (v) => setD("fill", v)), "comme Ctrl+Alt+F"),
      row("À partir de l'indicateur de temps", sw(D.fromCTI, (v) => setD("fromCTI", v))),
      row("Remplacer le montage auto précédent", sw(D.replace, (v) => setD("replace", v)), "sinon le nouveau s'ajoute par-dessus"),
      h("div", { class: "tiles" }, tile("clips", "Poser seulement les clips", montageOnly, { disabled: !!S.busy, tip: "Sans impacts, sons ni finitions" }), tile("trash", "Retirer le montage", clearAll, { disabled: !!S.busy })),
    ]),
  ];
}
function viewCuts(p) {
  const info = S.info, mk = p ? p.mk : [], hand = info ? info.markers.filter(isHand).length : 0, names = catNames();
  const nNamed = mk.filter((m) => m.named).length;
  const st = S.busy ? busyStatus() : status(mk.length ? "" : "idle", mk.length ? `${plural(mk.length, "coupe")} prête${mk.length > 1 ? "s" : ""}` : hand ? `${plural(hand, "coupe")} posée${hand > 1 ? "s" : ""} avec * · à préparer` : "Pas encore de coupe",
    (hand && mk.length ? [chip(`${hand} posée${hand > 1 ? "s" : ""} avec * · à préparer`)] : []).concat(nNamed ? [chip(`${nNamed} avec un dossier`)] : []));
  const list = h("div", { class: "list" });
  (info ? info.markers.filter(isCut) : []).forEach((m) => {
    const k = cutKey(m), sel = h("select", { onchange: (e) => setCut(m.t, e.target.value) },
      h("option", { value: "" }, dirMode() ? `${defCat() || "catégorie du panneau"} (auto)` : "—"), names.map((c) => h("option", { value: c, selected: c === k ? "" : null }, c)),
      k && !names.includes(k) ? h("option", { value: k, selected: "" }, k) : null);
    list.append(h("div", { class: "li" }, h("span", { class: "k" }, m.t.toFixed(2) + " s"), h("i", { style: { width: "8px", height: "8px", borderRadius: "3px", background: kcol(k || (dirMode() ? defCat() : "")), flexShrink: 0 } }), h("span", { class: "nm" }, k || h("span", { class: "muted" }, "sans nom")), sel));
  });
  return [
    dirMode() && root() ? h("div", { class: "sec" }, h("h2", null, "Poser une coupe", h("small", null, "· à l'indicateur de temps")), markButtons(),
      h("div", { class: "hint" }, "Place l'indicateur de temps sur ta syllabe, puis clique : la coupe arrive déjà nommée. Ctrl+Z dans AE pour l'enlever.")) : null,
    h("div", { class: "sec" }, h("h2", null, "Coupes"), st,
      h("div", { class: "tiles" }, tile("cut", "Préparer", () => step("Coupes…", () => prepareCuts()), { disabled: !!S.busy }), tile("refresh", "Relire", () => refresh(), { disabled: !!S.busy })),
      list.childNodes.length ? list : null,
      h("div", { class: "hint" }, "Une coupe = un clip. Les boutons ci-dessus posent une coupe déjà nommée. Avec ", h("b", null, "*"), " (pavé numérique) pendant la lecture, nomme le marqueur comme un dossier (", h("b", null, "kunai, flick, dash…"), ") puis « Préparer ». Tu peux changer le dossier d'une coupe dans la liste.")),
    fold("Options", D.combler ? "comble avec le tempo" : "seulement tes coupes", [
      row("Combler les silences avec le tempo", sw(D.combler, (v) => setD("combler", v)), "utilise les marqueurs « ♪ temps » de LithFX > Musique"),
      h("div", { class: "hint" }, "Désactivé par défaut : ça ajoute beaucoup de coupes. Les autres marqueurs de l'analyse (♪ DROP, ♪ fort…) ne deviennent jamais des coupes."),
    ]),
  ];
}
// icône d'une catégorie : Blade Storm (kunai), Tailwind (dash, retourné pour la gauche), couteau (flick)
function catIcon(name) {
  const im = (rel, cls) => h("img", { class: cls, src: fileUrl(extImg(rel)), alt: "", onerror: (e) => { e.target.style.visibility = "hidden"; } });
  if (/kunai|blade/i.test(name)) return im("img/blade-storm.png", "skin ab");
  if (/dash/i.test(name)) { const sd = LithAuto.dashSide(name); return h("span", { class: "skin dashic" + (sd === "L" ? " l" : "") + (sd ? "" : " out") }, im("img/tailwind.png", "")); }
  if (/flick|couteau|knife/i.test(name)) return im("img/knife.png", "skin");
  return h("span", { class: "skin none" }, ic("folder", 16));
}
function folderList() {
  const r = root(), list = h("div", { class: "list dirs" });
  const hideBtn = (c, hid) => h("button", { class: "mini" + (hid ? " on" : ""), title: hid ? "Réafficher ce dossier" : "Masquer ce dossier : il ne sert plus pour les coupes ni pour les boutons",
    onclick: (e) => { e.stopPropagation(); setD("hidden", hid ? D.hidden.filter((x) => x !== c.name) : (D.hidden || []).concat([c.name])); }, html: svg(IC.eye, 14) });
  cats().forEach((c) => {
    const p = N.path.join(r, c.name), only = subOf(c), kn = knifeCat(c.name);
    list.append(h("div", { class: "li dir", title: p },
      catIcon(c.name),
      h("div", { class: "nm2" }, h("div", { class: "nm" }, c.name), h("div", { class: "sub" }, [plural(c.n, "clip"),
        c.subs.length ? plural(c.subs.length, kn ? "couteau" : "sous-dossier") : null, c.subs.length && c.direct ? `${c.direct} rangé${c.direct > 1 ? "s" : ""} à part` : null].filter(Boolean).join(" · "))),
      only ? h("span", { class: "tag" }, only) : null,
      kn ? h("button", { class: "mini", title: "Ajouter un couteau (un sous-dossier pour ses clips)", onclick: () => knifePicker(c), html: svg(IC.plus, 15) }) : null,
      hideBtn(c, false),
      h("button", { class: "mini", title: "Ouvrir le dossier", onclick: () => openDir(p), html: svg(IC.open, 14) })));
    c.subs.forEach((x) => {
      const k = kn ? knifeOf(x.name) : null, img = k ? skinIcon(k) : null, on = only === x.name;
      list.append(h("div", { class: "li dir subdir pick" + (on ? " on" : ""), title: on ? `Seul couteau utilisé pour « ${c.name} » (clic : tous)` : `Clic : n'utiliser que ce couteau pour « ${c.name} »`,
        onclick: () => setD("sub", Object.assign({}, D.sub, { [c.name]: on ? "" : x.name })) },
        img ? h("img", { class: "skin", src: fileUrl(img), alt: "" }) : h("span", { class: "skin none" }, ic("folder", 14)),
        h("div", { class: "nm2" }, h("div", { class: "nm" }, x.name), h("div", { class: "sub" }, (k && k.en !== x.name ? k.en + " · " : "") + (x.n ? plural(x.n, "clip") : "vide : glisses-y tes clips"))),
        on ? h("span", { class: "tag" }, "seul utilisé") : null,
        h("button", { class: "mini", title: "Ouvrir le dossier", onclick: (e) => { e.stopPropagation(); openDir(N.path.join(p, x.name)); }, html: svg(IC.open, 14) })));
    });
  });
  allCats().filter((c) => isHidden(c.name)).forEach((c) => list.append(h("div", { class: "li dir hidden", title: N.path.join(r, c.name) }, catIcon(c.name),
    h("div", { class: "nm2" }, h("div", { class: "nm" }, c.name), h("div", { class: "sub" }, "masqué · " + plural(c.n, "clip"))), hideBtn(c, true))));
  return list;
}
// choisir un couteau : crée son sous-dossier dans la catégorie (le nom du skin = le nom du dossier)
let pickerFill = null;
function knifePicker(c) {
  loadSkinCatalog();
  const mr = $("#modalRoot"), close = () => { mr.innerHTML = ""; pickerFill = null; };
  const have = new Set(c.subs.map((x) => x.name.toLowerCase()));
  const grid = h("div", { class: "kgrid" }), q = h("input", { class: "txt", placeholder: "Chercher un couteau (Reaver, Karambit…)" });
  const other = h("button", { class: "btn", style: { display: "none" } });
  pickerFill = () => {
    grid.innerHTML = "";
    const n = LithAuto.skinNorm(q.value), ks = knives().filter((k) => !n || LithAuto.skinNorm(k.en).includes(n) || (k.fr && LithAuto.skinNorm(k.fr).includes(n)));
    if (!SK.cat || SK.loading) grid.append(h("div", { class: "hint" }, "Chargement des couteaux…"));
    else if (!ks.length) grid.append(h("div", { class: "hint" }, SK.err || "Aucun couteau trouvé"));
    ks.forEach((k) => {
      const loc = N.path.join(SKDIR, k.u + ".png"), ex = have.has(safeName(k.en).toLowerCase());
      grid.append(h("button", { class: "kc" + (ex ? " on" : ""), title: k.fr && k.fr !== k.en ? `${k.en} · ${k.fr}` : k.en, disabled: ex, onclick: () => { close(); addSub(c, k.en); } },
        h("img", { src: N.fs.existsSync(loc) ? fileUrl(loc) : k.icon, loading: "lazy", alt: "" }), h("span", null, k.en)));
    });
    const t = q.value.trim(); other.style.display = t ? "" : "none"; other.textContent = `Créer « ${t} »`;
  };
  q.oninput = pickerFill; other.onclick = () => { const t = q.value.trim(); if (t) { close(); addSub(c, t); } };
  mr.append(h("div", { class: "modal-bg", onmousedown: (e) => { if (e.target.classList.contains("modal-bg")) close(); } },
    h("div", { class: "modal wide" }, h("h3", null, `Ajouter un couteau · ${c.name}`),
      h("p", null, "LithFX crée un dossier à son nom : glisses-y les clips faits avec ce couteau."), q, grid,
      h("div", { class: "btns" }, other, h("button", { class: "btn", onclick: close }, "Fermer")))));
  pickerFill(); q.focus();
}
// icône d'un son choisie à la main (quand le nom du fichier ne suffit pas : xerofang, compilations…)
function soundSkinPicker(path) {
  loadSkinCatalog();
  const mr = $("#modalRoot"), close = () => { mr.innerHTML = ""; pickerFill = null; };
  const grid = h("div", { class: "kgrid" }), q = h("input", { class: "txt", placeholder: "Chercher un skin (Xerofang, Prime…)" }), cur = D.snd.skin[favKey(path)];
  const pick = (v) => { close(); const m = Object.assign({}, D.snd.skin); if (v === undefined) delete m[favKey(path)]; else m[favKey(path)] = v; setD("snd.skin", m); };
  pickerFill = () => {
    grid.innerHTML = "";
    const n = LithAuto.skinNorm(q.value), ks = guns().filter((k) => !n || LithAuto.skinNorm(k.en + " " + (k.fr || "")).includes(n)).slice(0, 160);
    if (!SK.cat || SK.loading) grid.append(h("div", { class: "hint" }, "Chargement des skins…"));
    ks.forEach((k) => { const loc = N.path.join(SKDIR, k.u + ".png"); grid.append(h("button", { class: "kc" + (cur === k.u ? " on" : ""), title: k.en, onclick: () => pick(k.u) }, h("img", { src: N.fs.existsSync(loc) ? fileUrl(loc) : k.icon, loading: "lazy", alt: "" }), h("span", null, k.en))); });
  };
  q.oninput = pickerFill;
  mr.append(h("div", { class: "modal-bg", onmousedown: (e) => { if (e.target.classList.contains("modal-bg")) close(); } },
    h("div", { class: "modal wide" }, h("h3", null, `Icône de « ${sndName(path)} »`), q, grid,
      h("div", { class: "btns" }, cur ? h("button", { class: "btn", onclick: () => pick(undefined) }, "Automatique") : null, h("button", { class: "btn", onclick: () => pick("none") }, "Sans icône"), h("button", { class: "btn", onclick: close }, "Fermer")))));
  pickerFill(); q.focus();
}
const safeName = (t) => String(t).replace(/[\\/:*?"<>|]+/g, "-").replace(/[. ]+$/, "").trim();
function addSub(c, name) {
  const n = safeName(name); if (!n) return;
  const d = N.path.join(root(), c.name, n);
  try { N.fs.mkdirSync(d, { recursive: true }); } catch (e) { toast("Création impossible : " + e.message, true); return; }
  catsCache = null; render(); openDir(d);
  toast(`Dossier « ${n} » créé dans ${c.name} : glisses-y tes clips`);
}
function setupCard() {
  return h("div", { class: "sec setup" }, h("h2", null, "Où sont tes clips ?"),
    h("div", { class: "hint" }, "Choisis ton dossier principal (par exemple « Clips »). LithFX y crée ", h("b", null, "flick, kunai, dash left et dash right"), " ; tu ranges ensuite tes clips dedans. Pour les flicks et les dash, un sous-dossier par couteau, avec son icône ici."),
    h("button", { class: "btn main big", onclick: pickRoot }, ic("folder", 16), "Choisir mon dossier principal"));
}
function viewClips(p) {
  if (dirMode() && !root()) return [setupCard(), h("div", { class: "sec" }, row("Source des clips", seg([["dir", "Dossiers triés"], ["sel", "Ma sélection"]], "dir", (v) => setD("src", v))))];
  const info = S.info, dm = dirMode(), cs = dm ? cats() : [], def = defCat(), r0 = root();
  const list = h("div", { class: "list" });
  const ktxt = (r) => { const ex = r.kills.filter((k) => k.exact).length, ap = r.kills.length - ex; return `${plural(ex, "kill")}` + (ap ? ` · ${ap} ⚠` : "") + " · " + r.kills.map((k) => (k.exact ? "" : "⚠") + k.src.toFixed(2)).join(", "); };
  const plans = h("div", { class: "list plans" }), done = h("div", { class: "list" });
  if (dm) {
    const used = new Set(p ? p.items.map((x) => x.file) : []);
    (p ? p.mk : []).forEach((m) => {
      const x = p.items.find((y) => Math.abs(y.start - m.t) < 1e-3);
      plans.append(h("div", { class: "li pick plan-row" + (x ? "" : " warn"), title: x ? x.file + "\nClic : choisir un autre clip" : "Clic : choisir un clip", onclick: () => clipPicker(m) },
        h("span", { class: "k" }, m.t.toFixed(2) + " s"), h("i", { class: "kdot", style: { background: kcol(m.key) } }),
        x ? thumbEl(x.file, x.kill) : h("span", { class: "thumb none" }, "?"),
        h("div", { class: "nm2" }, h("div", { class: "nm" }, x ? shortName(x.name) : "à remplir"), h("div", { class: "sub" }, (m.key || "sans catégorie") + (x ? ` · kill ${x.kill.toFixed(2)} s` : ""))),
        x && x.pin ? h("span", { class: "tag" }, "📌 choisi") : null));
    });
    Object.values(S.dres).filter((r) => r.fps === (info && info.fps)).forEach((r) => { const ok = !r.why && r.kills.some((k) => k.exact); done.append(h("div", { class: "li " + (ok ? "ok" : "warn") + (used.has(r.file) ? " on" : "") }, h("span", { class: "nm", title: r.file }, shortName(r.name)), h("span", { class: "st" }, r.why || ktxt(r)))); });
  } else (info ? info.clips : []).forEach((c) => {
    const r = S.res[c.idx], ok = r && !r.why && r.kills.some((k) => k.exact);
    list.append(h("div", { class: "li " + (r ? (ok ? "ok" : "warn") : "") }, h("span", { class: "nm", title: c.name }, shortName(c.name)), h("span", { class: "st" }, !r ? (c.why || "pas encore cherché") : r.why || ktxt(r))));
  });
  const fs0 = fillState(p), td = dm ? todoClips() : { todo: [] };
  const st = S.busy ? busyStatus() : status(fs0 && !fs0.miss ? "" : fs0 ? "idle" : "warn", fs0 ? fs0.text : "Pose d'abord tes coupes",
    (dm ? [chip(def ? `coupes sans nom : ${def}` : "aucun dossier", kcol(def))].concat(D.shuffle ? [chip("au hasard")] : []) : [chip(plural(info ? info.clips.length : 0, "clip") + " sélectionné" + ((info && info.clips.length > 1) ? "s" : ""))])
      .concat(td.todo.length ? [h("button", { class: "chip act", disabled: !!S.busy, onclick: prepareAll, title: "Analyse une fois les clips jamais vus : ensuite tout est instantané" }, prepLabel(td.todo.length))] : []));
  return [
    h("div", { class: "sec" }, h("h2", null, "Clips"), st,
      h("div", { class: "tiles" },
        tile("search", "Chercher les clips", () => step("Recherche…", () => findKills()), { disabled: !!S.busy, tip: "Trouve un clip pour chaque coupe qui n'en a pas" }),
        dm ? tile("folder", "Dossier", pickRoot, { tip: r0 || "Choisir" }) : null,
        dm ? tile("bolt", "Préparer tout", prepareAll, { disabled: !!S.busy, tip: td.todo.length ? prepLabel(td.todo.length) + " : ensuite les montages sont instantanés" : "Tous tes clips sont prêts" }) : null,
        dm ? tile("dice", "Au hasard", () => { S.order = {}; setD("shuffle", !D.shuffle); }, { tog: true, on: D.shuffle }) : null),
      plans.childNodes.length ? plans : null,
      list.childNodes.length ? list : null),
    h("div", { class: "sec" },
      row("Source des clips", seg([["dir", "Dossiers triés"], ["sel", "Ma sélection"]], dm ? "dir" : "sel", (v) => setD("src", v))),
      dm ? row("Dossier principal", h("button", { class: "pill", title: r0, onclick: pickRoot }, r0 ? r0.split(/[\\/]/).slice(-2).join("\\") : "Choisir…")) : null,
      dm ? folderList() : null,
      dm && cs.length ? h("div", null, h("div", { class: "row" }, h("span", { class: "lab" }, "Dossier des coupes sans nom")), h("div", { class: "chips" }, cs.filter((c) => c.n > 0).map((c) => h("button", { class: "chip" + (c.name === def ? " on" : ""), onclick: () => setD("cat", c.name) }, h("i", { style: { background: kcol(c.name) } }), `${c.name} · ${c.n}`)))) : null,
      dm && r0 && !cs.some((c) => c.n) ? h("div", { class: "hint" }, "Pas encore de clips : range-les dans flick, kunai, dash left, dash right (bouton ↗ pour ouvrir un dossier).") : null,
      dm ? h("div", { class: "hint" }, "Les coupes « dash » sans côté alternent toutes seules droite / gauche : jamais deux fois le même côté de suite. L'œil masque un dossier qui ne sert pas aux coupes.") : null,
      !dm ? h("div", { class: "hint" }, "Sélectionne tes clips dans la timeline (le clip du haut passe en premier), puis « Chercher les clips ».") : null),
    dm && done.childNodes.length ? fold("Clips analysés", plural(done.childNodes.length, "clip") + " · gardés sur le disque", [done]) : null,
    fold("Options", [D.all ? "tous les kills" : "1er kill", D.approx ? "kills ⚠ compris" : null].filter(Boolean).join(" · "), [
      row("Un clip par kill", sw(D.all, (v) => setD("all", v)), "un clip qui a 3 kills peut servir 3 coupes ; sinon seulement son 1er kill"),
      row("Utiliser les kills à vérifier ⚠", sw(D.approx, (v) => setD("approx", v)), "entrée du killfeed pas retrouvée"),
      h("div", { class: "hint" }, "Clip Studio donne l'instant du kill ; LithFX retrouve l'image source exacte où ton entrée apparaît dans le killfeed. Sur les clips courts, LithFX lit tout le killfeed (Clip Studio y rate souvent les kunais). Les clips exclus par Clip Studio (Operator) sont ignorés."),
    ]),
  ];
}
function viewImp(p) {
  const I = D.imp, keys = allKeys().filter(Boolean), sap = S.st.sapphire;
  const kchips = (list, on, toggle) => h("div", { class: "chips" }, keys.concat([""]).map((k) => h("button", { class: "chip" + (on(k) ? " on" : ""), onclick: () => toggle(k) }, h("i", { style: { background: kcol(k) } }), k || "sans catégorie")));
  const tog = (arr, k) => (arr.includes(k) ? arr.filter((x) => x !== k) : arr.concat([k]));
  return [
    h("div", { class: "sec" }, h("h2", null, "Impacts"), S.busy ? busyStatus() : status(S.st.n.impact ? "" : "idle", S.st.n.impact ? `${plural(S.st.n.impact, "impact")} dans la comp` : "Un calque d'effets par clip, avec ta recette",
      [chip(sap ? "Sapphire détecté" : "effets natifs (sans Sapphire)", sap ? "#3ee08f" : "#ffb547")]),
      h("div", { class: "tiles" },
        tile("eye", "Arrivée", () => setD("imp.arrive", !I.arrive), { tog: true, on: I.arrive, tip: "Warp −50 → 0 et petit dézoom en 19 images" }),
        tile("cut", "Coupe forte", () => setD("imp.cut", !I.cut), { tog: true, on: I.cut, tip: "Étirement 100 → 113 % et Warp vers la coupe" }),
        tile("zap", "Flash", () => setD("imp.flash", !I.flash), { tog: true, on: I.flash, tip: "Luminosité 3,24 → 1 en 25 images" }),
        tile("refresh", "Rotation", () => setD("imp.wiggle", !I.wiggle), { tog: true, on: I.wiggle, tip: "0 / 1 / 0 / −1 / 0 sur 12 images" }),
        tile("bolt", "Shake", () => setD("imp.shake", !I.shake), { tog: true, on: I.shake, tip: "Sur les clips courts et les dossiers choisis" })),
      h("div", { class: "hint" }, "Valeurs mesurées sur tes edits. Relancer remplace les impacts précédents.")),
    fold("Quelles catégories", I.off.length ? `${I.off.length} sans impact` : "toutes", [
      h("div", { class: "hint" }, "Catégories qui reçoivent l'impact (touche pour enlever) :"),
      kchips(keys, (k) => !I.off.includes(k), (k) => setD("imp.off", tog(I.off, k))),
    ]),
    fold("Shake", I.shake ? `clips ≤ ${I.shortFrames} images + ${I.shakeKeys.join(", ") || "aucune catégorie"}` : "désactivé", [
      row("Clips courts (en images)", num(I.shortFrames, (v) => setD("imp.shortFrames", v), 0, 60), "les rafales rapides ont toujours un shake"),
      row("Force", num(I.shakeAmp, (v) => setD("imp.shakeAmp", v), 0, 300)),
      row("Durée (images)", num(I.shakeFrames, (v) => setD("imp.shakeFrames", v), 2, 60)),
      h("div", { class: "hint" }, "Toujours un shake sur ces catégories :"),
      kchips(keys, (k) => I.shakeKeys.includes(k), (k) => setD("imp.shakeKeys", tog(I.shakeKeys, k))),
    ]),
    fold("Avancé", (I.sapphire ? "Sapphire si installé" : "effets natifs") + ` · flash ${I.flashPeak}`, [
      row("Force du flash (luminosité)", num(I.flashPeak, (v) => setD("imp.flashPeak", v), 1, 6), "1 = pas de flash ; tes edits : 3,24"),
      row("Utiliser Sapphire (S_BlurMoCurves)", sw(I.sapphire, (v) => setD("imp.sapphire", v)), "sinon Transformer + Exposition")]),
  ];
}
function viewSnd(p) {
  if (S.sounds === null) { S.sounds = { files: [] }; loadSounds(); }
  // favoris en tête de liste (et filtre « Favoris »)
  const all = (S.sounds.files || []).slice().sort((a, b) => (isFav(b.path) - isFav(a.path)) || a.name.localeCompare(b.name, "fr"));
  const nFav = all.filter((f) => isFav(f.path)).length, favOnly = D.snd.favOnly && nFav > 0;
  const fl = favOnly ? all.filter((f) => isFav(f.path)) : all, keys = [...new Set((p ? p.mk : []).map((m) => m.key))];
  const list = h("div", { class: "list" });
  const usedBy = (path) => Object.keys(D.snd.byKey).filter((k) => D.snd.byKey[k] === path);
  fl.forEach((f) => {
    const sk = skinOf(f.path), tags = [D.snd.file === f.path ? "par défaut" : null, ...usedBy(f.path)].filter(Boolean);
    list.append(h("div", { class: "li pick snd" + (D.snd.file === f.path ? " on" : ""), title: f.path, onclick: () => setD("snd.file", f.path), ondblclick: () => play(f.path) },
      h("span", { class: "skinbtn", title: "Changer l'icône (skin) de ce son", onclick: (e) => { e.stopPropagation(); soundSkinPicker(f.path); } },
        sk.img ? h("img", { class: "skin" + (sk.ability ? " ab" : ""), src: fileUrl(sk.img), alt: "" }) : h("span", { class: "skin none" }, ic("sound", 16))),
      h("div", { class: "nm2" }, h("div", { class: "nm" }, sndName(f.path)), h("div", { class: "sub" }, [sk.name, `attaque ${attackOf(f.path)} ms`].filter(Boolean).join(" · "))),
      tags.length ? h("span", { class: "tag" }, tags.join(" · ")) : null,
      h("button", { class: "star" + (isFav(f.path) ? " on" : ""), title: isFav(f.path) ? "Retirer des favoris" : "Mettre en favori", onclick: (e) => { e.stopPropagation(); toggleFav(f.path); }, html: svg(IC.star, 15) }),
      h("button", { class: "play" + (S.playing === f.path ? " on" : ""), title: "Écouter", onclick: (e) => { e.stopPropagation(); play(f.path); } }, S.playing === f.path ? "■" : "▶")));
  });
  const used = [...new Set([D.snd.file, ...Object.values(D.snd.byKey)].filter(Boolean))];
  const sel = (k) => h("select", { onchange: (e) => { const m = Object.assign({}, D.snd.byKey); if (e.target.value) m[k] = e.target.value; else delete m[k]; setD("snd.byKey", m); } },
    h("option", { value: "" }, "son par défaut"), all.map((f) => h("option", { value: f.path, selected: D.snd.byKey[k] === f.path ? "" : null }, (isFav(f.path) ? "★ " : "") + sndName(f.path))));
  return [
    h("div", { class: "sec" }, h("h2", null, "Sons de kill"), S.busy ? busyStatus() : status(D.snd.file ? "" : "warn", D.snd.file ? `Par défaut : ${sndName(D.snd.file)}` : "Choisis ton son de kill dans la liste", S.st.n.son ? [chip(`${plural(S.st.n.son, "son")} dans la comp`)] : []),
      h("div", { class: "tiles" },
        tile("star", nFav ? `Favoris · ${nFav}` : "Favoris", () => (nFav ? setD("snd.favOnly", !D.snd.favOnly) : toast("Touche l'étoile d'un son pour le mettre en favori")), { tog: true, on: favOnly, tip: "N'afficher que tes favoris" }),
        tile("folder", "Dossier", () => call("pickSoundFolder", { folder: S.sounds.folder || D.snd.folder }).then((d) => { if (d) { setD("snd.folder", d, false); S.sounds = null; render(); } }).catch((e) => toast(e.message, true)), { tip: S.sounds.folder || D.snd.folder }),
        isDir(BUNDLED) && S.sounds.folder && N.path.resolve(S.sounds.folder) !== N.path.resolve(BUNDLED)
          ? tile("sound", "Sons fournis", () => { setD("snd.folder", "", false); S.sounds = null; render(); }, { tip: "Revenir aux sons d'armes livrés avec LithFX" })
          : tile("refresh", "Actualiser", () => { S.sounds = null; render(); })),
      S.assets ? status("busy", S.assets) : null,
      S.sounds.err ? h("div", { class: "hint" }, S.sounds.err) : list,
      h("div", { class: "hint" }, "Un son par clip, posé sur la coupe et coupé à la fin du clip. Clic = son par défaut, ★ = favori (en haut de la liste), ▶ = écouter, clic sur l’icône = changer de skin.")),
    fold("Un son par catégorie", Object.keys(D.snd.byKey).length ? plural(Object.keys(D.snd.byKey).length, "catégorie") : "même son partout",
      [keys.length ? keys.map((k) => row(h("span", null, h("i", { style: { display: "inline-block", width: "8px", height: "8px", borderRadius: "3px", background: kcol(k), marginRight: "6px" } }), k || "sans catégorie"), sel(k))) : h("div", { class: "hint" }, "Les catégories apparaissent ici une fois les coupes préparées."),
       row("Décalage (images avant la coupe)", num(D.snd.offset, (v) => setD("snd.offset", v), -10, 10))]),
    fold("Calage et durée", (D.snd.cut ? "coupé à la fin du clip" : "joué en entier") + " · attaque sur la coupe",
      [row("Couper le son à la fin du clip", sw(D.snd.cut, (v) => setD("snd.cut", v)), "sinon les kills 2 à 5 du mp3 continuent derrière"),
       h("div", { class: "hint" }, "Attaque = où le coup commence dans le mp3 ; elle tombe pile sur la coupe. Mesurée toute seule, à corriger ici si tu entends un décalage."),
       used.map((f) => row(sndName(f), num(attackOf(f), (v) => { const m = Object.assign({}, D.snd.att); if (v === attackAuto(f)) delete m[f]; else m[f] = v; setD("snd.att", m); }, 0, 1000),
         `ms · auto : ${attackAuto(f)}`))]),
  ];
}
function viewTxt() {
  const T = D.txt, ws = words(), ta = h("textarea", { placeholder: "Colle tes paroles ici. Un mot par coupe (ou une ligne par coupe).", value: T.raw });
  ta.oninput = () => { D.txt.raw = ta.value; save(); };
  ta.onchange = () => render();
  return [
    h("div", { class: "sec" }, h("h2", null, "Paroles"), S.busy ? busyStatus() : status(ws.length ? "" : "idle", ws.length ? `${plural(ws.length, T.mode === "line" ? "ligne" : "mot")} → un par coupe` : "Un calque texte par coupe, calé sur son clip", S.st.n.texte ? [chip(`${plural(S.st.n.texte, "texte")} dans la comp`)] : []),
      ta, row("Découpage", seg([["word", "Un mot par coupe"], ["line", "Une ligne par coupe"]], T.mode, (v) => setD("txt.mode", v))),
      h("div", { class: "hint" }, "Ton style : Bevel Alpha + Glow, mode Addition, le mot grossit de 100 à 150 % en s'effaçant sur toute la durée du clip.")),
    fold("Style", `${T.size} px${T.caps ? " · majuscules" : ""}${T.font ? " · " + T.font : ""}`, [
      row("Majuscules", sw(T.caps, (v) => setD("txt.caps", v))),
      row("Taille", num(T.size, (v) => setD("txt.size", v), 10, 600)),
      row("Police (nom PostScript)", (() => { const i = h("input", { class: "txt", value: T.font, placeholder: "celle d'AE par défaut" }); i.onchange = () => setD("txt.font", i.value.trim()); return i; })()),
    ]),
  ];
}
function viewFin() {
  const F = D.fin, t = (k, label, sub) => row(label, sw(F[k], (v) => setD("fin." + k, v)), sub);
  return [h("div", { class: "sec" }, h("h2", null, "Finitions"), S.busy ? busyStatus() : status(S.st.n.fin ? "" : "idle", S.st.n.fin ? "Finitions posées" : "Les touches de fin de tes edits", []),
    t("flashFirst", "Flash blanc sur la 1re coupe", "solide blanc 100 → 0 en 18 images"),
    t("flashDrops", "Flash blanc sur les ♪ DROP", "marqueurs posés par LithFX > Musique"),
    t("endZoom", "Zoom de fin", "135 → 100 % sur le dernier clip"),
    t("fade", "Fondu au noir", "10 dernières images"),
    t("workArea", "Zone de travail sur le montage"))];
}

// ============================================================ rendu
function render() {
  const p = S.info ? plan() : null;
  $("#rail").innerHTML = "";
  TABS.forEach(([id, label, icon], i) => $("#rail").append(h("button", { class: "step" + (D.tab === id ? " on" : ""), title: todoOf(id, p) || null, onclick: () => setD("tab", id) },
    todoOf(id, p) ? h("span", { class: "dot todo", title: todoOf(id, p) }) : null, ic(icon, 17), h("span", { class: "l" }, label))));
  const stat = $("#stat"); stat.innerHTML = "";
  stat.append(h("span", { class: CS ? "ok" : "warn" }, CS ? "Clip Studio" : "Clip Studio absent"));
  // on garde la vue telle quelle d'un rendu à l'autre : défilement, sections dépliées, listes défilées
  // (sinon un clic dans une liste, ex. un son de kill, ramène tout en haut)
  const main = $("#main"), sameTab = S.lastTab === D.tab, top = sameTab ? main.scrollTop : 0;
  const openF = new Set([...main.querySelectorAll("details.fold[open] > summary")].map((x) => x.firstChild && x.firstChild.textContent));
  const lists = [...main.querySelectorAll(".list")].map((x) => x.scrollTop);
  main.innerHTML = "";
  const views = { home: viewHome, cuts: viewCuts, clips: viewClips, imp: viewImp, snd: viewSnd, txt: viewTxt, fin: viewFin };
  if (!CS) main.append(h("div", { class: "sec" }, h("div", { class: "empty" }, "LithFX Auto a besoin de Clip Studio (détection des kills).\nIl n'est pas installé sur ce PC.")));
  else (views[D.tab] || viewHome)(p).forEach((x) => x && main.append(x));
  if (sameTab) {
    main.querySelectorAll("details.fold > summary").forEach((x) => { if (x.firstChild && openF.has(x.firstChild.textContent)) x.parentNode.open = true; });
    main.querySelectorAll(".list").forEach((x, i) => { if (lists[i]) x.scrollTop = lists[i]; });
  }
  main.scrollTop = top; S.lastTab = D.tab;
  const foot = $("#foot"); foot.innerHTML = "";
  const ACT = {
    home: ["Montage complet", full, p && p.mk.length ? plural(p.mk.length, "coupe") : ""],
    cuts: ["Préparer les coupes", () => step("Coupes…", () => prepareCuts()), ""],
    clips: ["Chercher les clips", () => step("Recherche…", () => findKills()), ""],
    imp: ["Poser les impacts", runImpacts, S.st.n.clip ? plural(S.st.n.clip, "clip") : "sur la sélection"],
    snd: ["Poser les sons", runSounds, ""],
    txt: ["Poser les paroles", runTexts, ""],
    fin: ["Poser les finitions", runFinish, ""],
  }[D.tab] || ["Montage complet", full, ""];
  foot.append(h("button", { class: "go", disabled: !!S.busy || !CS, onclick: ACT[1] }, ic(D.tab === "home" ? "wand" : (TABS.find((x) => x[0] === D.tab) || [0, 0, "wand"])[2], 20), S.busy ? "Patiente…" : ACT[0], ACT[2] && !S.busy ? h("small", null, "· " + ACT[2]) : null));
}

// ============================================================ démarrage
$("#bRefresh").innerHTML = svg(IC.refresh, 16);
$("#bRefresh").onclick = async () => { $("#bRefresh").classList.add("spin"); catsCache = null; S.sounds = null; await refresh(); $("#bRefresh").classList.remove("spin"); };
(async () => {
  // première ouverture : reprend les réglages du montage auto de l'ancien onglet LithFX > Musique
  if (fresh) try {
    const d = await call("loadData"), st = (d && d.settings) || {};
    const map = { autoDir: "dir", autoCat: "cat", autoShuffle: "shuffle", autoAll: "all", autoApprox: "approx", autoRamp: "ramp", autoFill2: "fill", autoFromCTI: "fromCTI", autoFill: "combler" };
    for (const k in map) if (st[k] !== undefined) D[map[k]] = st[k];
    if (st.autoSrc) D.src = st.autoSrc;
    save();
  } catch (e) { }
  render();
  loadSkinCatalog(); ensureAssets(); pollCti();
  await refresh(true);
})();
// même apparence que LithFX (Apparence > Classique ou Lith) : lue dans les réglages de LithFX
async function syncTheme() {
  try {
    const d = await call("loadData"), t = (d && d.settings && d.settings.theme) || "classic";
    if (document.documentElement.getAttribute("data-theme") !== t) document.documentElement.setAttribute("data-theme", t);
    localStorage.setItem("lithfx.auto.theme", t);
  } catch (e) { }
}
syncTheme();
// la comp change (marqueurs posés, sélection) : relecture quand on revient sur le panneau
// Le focus arrive à l'appui du clic : relire (et redessiner) tout de suite remplaçait le bouton sous la souris et
// le clic était perdu (ex. « Poser un marqueur » juste après avoir bougé l'indicateur de temps). On attend le relâchement.
let ptrDown = false, focusLater = false;
const onFocus = () => { syncTheme(); if (!S.busy) refresh(true); };
document.addEventListener("pointerdown", () => { ptrDown = true; }, true);
document.addEventListener("pointerup", () => { ptrDown = false; if (focusLater) { focusLater = false; setTimeout(onFocus, 80); } }, true);
window.addEventListener("focus", () => { setTimeout(() => { if (ptrDown) focusLater = true; else onFocus(); }, 30); });
