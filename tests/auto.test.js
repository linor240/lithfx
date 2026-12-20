// Tests du montage auto : calculs purs (js/auto.js) et pose dans After Effects simulé (host.jsx).
// Lancer : node tests/auto.test.js
const assert = require("assert"), fs = require("fs"), path = require("path");
const A = require(path.join(__dirname, "..", "LithFX", "js", "auto.js"));

// ------------------------------------------------------------------ plan de montage
{
  const fps = 60, marks = [1, 1.5, 2, 2.25, 3, 4];
  // kill à 1,2 s dans une source de 3 s : 1,8 s de vidéo après le kill
  const p = A.planEdit([{ id: "a", kill: 1.2, srcDur: 3 }, { id: "b", kill: 0.5, srcDur: 2 }], marks, fps);
  assert.deepStrictEqual(p.clips.map((c) => [c.id, c.start, c.end]), [["a", 1, 1.5], ["b", 1.5, 2]]);
  // pas assez de vidéo après le kill : le plan va quand même au marqueur suivant (pas de trou), fin à ralentir
  const q = A.planEdit([{ id: "a", kill: 1.0, srcDur: 1.3 }], [0, 1, 2], fps);
  assert.strictEqual(q.clips.length, 1); assert.strictEqual(q.clips[0].end, 1, "jusqu'au marqueur suivant");
  assert.ok(Math.abs(q.clips[0].slow - (0.3 - 1 / 60)) < 1e-9, "vitesse moyenne nécessaire");
  assert.strictEqual(p.clips[0].slow, 1);
  // presque rien après le kill : ignoré
  const r = A.planEdit([{ id: "a", kill: 1.0, srcDur: 1.02 }], [0, 1], fps);
  assert.strictEqual(r.clips.length, 0); assert.strictEqual(r.skipped[0].why, "pas assez de vidéo après le kill");
  // à partir de l'indicateur de temps, et plus de marqueurs que de clips / l'inverse
  const s = A.planEdit([{ id: "a", kill: 0, srcDur: 9 }, { id: "b", kill: 0, srcDur: 9 }, { id: "c", kill: 0, srcDur: 9 }], marks, fps, { from: 2 });
  assert.deepStrictEqual(s.clips.map((c) => c.start), [2, 2.25, 3]);
  // le dernier marqueur reçoit aussi un plan (durée = écart habituel entre les marqueurs), puis plus rien de libre
  const t = A.planEdit([{ id: "a", kill: 0, srcDur: 9 }, { id: "b", kill: 0, srcDur: 9 }, { id: "c", kill: 0, srcDur: 9 }], [1, 2], fps);
  assert.deepStrictEqual(t.clips.map((c) => [c.id, c.start, c.end]), [["a", 1, 2], ["b", 2, 3]]);
  assert.strictEqual(t.skipped[0].why, "plus de marqueur ♪ libre");
  // les marqueurs sont arrondis à l'image et dédoublonnés
  const u = A.planEdit([{ id: "a", kill: 0, srcDur: 9 }], [1.004, 1.0, 1.5], fps);
  assert.strictEqual(u.clips[0].start, 1); assert.strictEqual(u.clips[0].end, 1.5);
}

// ------------------------------------------------------------------ marqueurs typés (« kunai », « flick »…)
{
  const fps = 60, K = (id, kill, srcDur) => ({ id, kill, srcDur: srcDur || 3 });
  const marks = [{ t: 1, key: "flick" }, { t: 1.5, key: "kunai" }, { t: 2, key: "flick" }, { t: 2.5, key: "dash" }];
  const p = A.planTyped(marks, { flick: [K("f1", 1), K("f2", 2.99), K("f3", 0.5)], kunai: [K("k1", 0.3, 0.6)], dash: [] }, fps);
  // chaque marqueur prend le prochain clip de SA catégorie ; f2 (pas de vidéo après le kill) est sauté
  assert.deepStrictEqual(p.clips.map((c) => [c.id, c.key, c.start, c.end]), [["f1", "flick", 1, 1.5], ["k1", "kunai", 1.5, 2], ["f3", "flick", 2, 2.5]]);
  assert.ok(Math.abs(p.clips[1].slow - (0.3 - 1 / 60) / 0.5) < 1e-9, "kunai court : fin ralentie");
  assert.deepStrictEqual(p.skipped.map((x) => [x.t, x.why]), [[2.5, "plus de clip « dash »"]]);
  // un même kill n'est jamais posé deux fois, même s'il est dans deux catégories (« dash » et « dash left »)
  const q = A.planTyped([{ t: 1, key: "dash" }, { t: 2, key: "dash left" }], { dash: [K("d1", 1)], "dash left": [K("d1", 1), K("d2", 1)] }, fps);
  assert.deepStrictEqual(q.clips.map((c) => c.id), ["d1", "d2"]);
  // nom de marqueur → dossiers
  const cats = ["dash left", "dash right", "flick", "kunai"];
  assert.deepStrictEqual(A.matchCats("Kunai", cats), ["kunai"]);
  assert.deepStrictEqual(A.matchCats("dash", cats), ["dash left", "dash right"]);
  assert.deepStrictEqual(A.matchCats("drop", cats), []);
}

// ------------------------------------------------------------------ coupes : syllabes + tempo dans les trous
{
  const beats = []; for (let b = 0; b < 8; b += 0.5) beats.push(b);
  const syl = [{ t: 1.0 }, { t: 1.25 }, { t: 1.5 }, { t: 5.0 }];
  const c = A.cutPoints(syl, beats);
  const temps = c.filter((x) => x.k === "temps").map((x) => x.t);
  assert.strictEqual(c.filter((x) => x.k === "syllabe").length, 4);
  assert.ok(temps.includes(3) && temps.includes(6.5) && temps.includes(0), "temps dans les trous : " + temps);
  assert.ok(temps.every((t) => syl.every((x) => Math.abs(x.t - t) > 0.3)), "pas de temps collé à une syllabe : " + temps);
  assert.ok(!temps.includes(1) && !temps.includes(1.5), "pas de temps entre des syllabes rapprochées");
  for (let i = 1; i < c.length; i++) assert.ok(c[i].t > c[i - 1].t, "trié");
  // sans syllabes : tout le tempo
  assert.strictEqual(A.cutPoints([], beats).length, beats.length);
}

// ------------------------------------------------------------------ image exacte du kill (images de synthèse)
// Killfeed 320×180 : chaque entrée = 15 lignes, espacées de 20, alignées à droite (x 60-310).
const W = A.FEED.w, H = A.FEED.h, TEAL = [95, 200, 175], RED = [235, 90, 90], BG = [70, 60, 50];
function frame(entries, opt = {}) {
  const px = new Uint8Array(W * H * 3);
  for (let i = 0; i < W * H; i++) px.set(opt.bg || BG, i * 3);
  entries.forEach((e, n) => {
    const y0 = 8 + n * 20;
    for (let y = y0; y < y0 + 15; y++) for (let x = 60; x < 310; x++) px.set(x < 200 ? (e === "red" ? RED : TEAL) : RED, (y * W + x) * 3);
  });
  if (opt.flash) for (let i = 0; i < W * H; i++) px.set([250, 250, 250], i * 3);
  return px;
}
function seq(list) { return list.map((e, i) => ({ t: i / 60, px: frame(e.entries, e) })); }
const rep = (n, e) => Array.from({ length: n }, () => e);
{
  assert.strictEqual(A.feedBottom(frame([]), W, H), -1);
  assert.strictEqual(A.feedBottom(frame(["teal", "red"]), W, H), 8 + 20 + 14);
  // décor turquoise collé au bord gauche (sous la pile) : ignoré
  const px = frame(["teal"]); for (let y = 120; y < 160; y++) for (let x = 0; x < W; x++) px.set(TEAL, (y * W + x) * 3);
  assert.strictEqual(A.feedBottom(px, W, H), 8 + 14);

  // l'entrée apparaît à l'image 20 ; Lapse la lit à l'image 30 (0,17 s plus tard)
  let f = seq([...rep(20, { entries: ["red"] }), ...rep(20, { entries: ["red", "teal"] })]);
  assert.strictEqual(A.refineKill(f, W, H, 30 / 60).frame, 20);
  // flash de 2 images après l'apparition : ignoré
  f = seq([...rep(20, { entries: ["red"] }), ...rep(5, { entries: ["red", "teal"] }), ...rep(2, { entries: [], flash: true }), ...rep(13, { entries: ["red", "teal"] })]);
  assert.strictEqual(A.refineKill(f, W, H, 36 / 60).frame, 20);
  // une ancienne entrée expire (la pile remonte) entre l'apparition et l'instant de Lapse
  f = seq([...rep(15, { entries: ["red", "teal"] }), ...rep(10, { entries: ["red", "teal", "teal"] }), ...rep(15, { entries: ["teal", "teal"] })]);
  assert.strictEqual(A.refineKill(f, W, H, 35 / 60).frame, 15);
  // une entrée ennemie arrive juste après la tienne : on garde la tienne
  f = seq([...rep(12, { entries: [] }), ...rep(8, { entries: ["teal"] }), ...rep(20, { entries: ["teal", "red"] })]);
  assert.strictEqual(A.refineKill(f, W, H, 34 / 60).frame, 12);
  // secours sans Clip Studio : seules TES entrées (portrait sur fond doré) comptent, pas celles des coéquipiers
  {
    const GOLD = [235, 200, 60];
    const fr = (entries) => { const px = frame(entries.map((e) => e.c)); entries.forEach((e, n) => { if (e.mine) for (let y = 8 + n * 20; y < 8 + n * 20 + 15; y++) for (let x = 70; x < 90; x++) px.set(GOLD, (y * W + x) * 3); }); return px; };
    const S2 = (list) => list.map((e, i) => ({ t: i / 60, px: fr(e) }));
    const mate = { c: "teal" }, me = { c: "teal", mine: true };
    const f2 = S2([...rep(10, []), ...rep(20, [mate]), ...rep(20, [mate, me]), ...rep(20, [mate, me, me])]);
    assert.deepStrictEqual(A.scanKills(f2, W, H).map((k) => k.frame), [30, 50]);
  }
  // entrée déjà là au début de la fenêtre : pas de réponse (repli signalé)
  f = seq(rep(30, { entries: ["teal"] }));
  assert.strictEqual(A.refineKill(f, W, H, 25 / 60), null);
}

// ------------------------------------------------------------------ Clip Studio : noms et exclusions
{
  assert.strictEqual(A.originName("Valorant 2025.07.31 - 18.05.04.15.DVR-00.00.52.088-00.00.56.303-5x-RIFE-RIFE4.0-300fps.mp4"), "Valorant 2025.07.31 - 18.05.04.15.DVR");
  assert.strictEqual(A.originName("clean shot.mp4"), null);
  const N = { path: path.win32 };
  const ex = { "Valorant 2026.06.24 - 19.08.26.08.DVR.mp4": "Operator" };
  assert.strictEqual(A.operatorReason(N, null, "D:\\clips\\Valorant 2026.06.24 - 19.08.26.08.DVR-00.00.10.000-00.00.12.000-5x-RIFE.mp4", ex), "Operator");
  assert.ok(A.operatorReason(N, null, "D:\\Valorant\\kills\\op\\x.mp4", {}));
  assert.strictEqual(A.operatorReason(N, null, "D:\\Valorant\\kills\\flick\\x.mp4", {}), "");
  assert.strictEqual(A.fileToSource(2, { nativeFps: 300, conformFps: 60 }), 10);
  assert.strictEqual(A.fileToSource(2, { nativeFps: 300, conformFps: 0 }), 2);
}

// ------------------------------------------------------------------ After Effects simulé : pose du montage
{
  const src = fs.readFileSync(path.join(__dirname, "..", "LithFX", "jsx", "host.jsx"), "utf8").replace(/^\uFEFF/, "");
  global.$ = { global: global, os: "Windows" }; global.Folder = function (p) { this.fsName = p; }; Folder.userData = { fsName: "/tmp" };
  global.File = function (p) { this.fsName = p; }; global.KeyframeInterpolationType = { LINEAR: 6612, BEZIER: 6613, HOLD: 6614 };
  global.KeyframeEase = function (s, i) { this.speed = s; this.influence = i; };
  global.MarkerValue = function (c) { this.comment = c; };
  class Prop { constructor() { this.keys = []; } get numKeys() { return this.keys.length; }
    setValueAtTime(t, v) { if (this.hidden && this.hidden()) throw new Error("property hidden"); const k = this.keys.findIndex((k) => Math.abs(k.t - t) < 1e-6); if (k >= 0) this.keys[k].v = v; else { this.keys.push({ t, v }); this.keys.sort((a, b) => a.t - b.t); } }
    removeKey(i) { this.keys.splice(i - 1, 1); if (!this.keys.length && this.onEmpty) this.onEmpty(); } keyTime(i) { return this.keys[i - 1].t; } keyValue(i) { return this.keys[i - 1].v; }
    nearestKeyIndex(t) { let b = 1, d = 1e9; this.keys.forEach((k, i) => { if (Math.abs(k.t - t) < d) { d = Math.abs(k.t - t); b = i + 1; } }); return b; }
    valueAtTime() { return this.keys.length ? this.keys[0].v : 0; } setTemporalContinuousAtKey() { } setTemporalAutoBezierAtKey() { }
    setInterpolationTypeAtKey() { } setTemporalEaseAtKey(i, a, b) { this.keys[i - 1].ei = a[0]; this.keys[i - 1].eo = b[0]; } }
  global.FootageItem = function () { }; global.AVLayer = function () { }; global.CompItem = function () { };
  const comp = Object.create(CompItem.prototype); comp.width = 1920; comp.height = 1080; comp.pixelAspect = 1; comp.frameRate = 60; comp.frameDuration = 1 / 60; comp.duration = 30; comp.time = 0;
  comp.markerProperty = new Prop(); comp.layers = [];
  comp.layer = (i) => comp.layers[i - 1]; Object.defineProperty(comp, "numLayers", { get: () => comp.layers.length });
  function mkLayer(name, srcDur) {
    const L = Object.create(AVLayer.prototype), tr = new Prop();
    const tp = (v) => ({ value: v, numKeys: 0, setValue(x) { this.value = x; } });
    const xf = { p: { "ADBE Scale": tp([100, 100]), "ADBE Position": tp([0, 0]), "ADBE Anchor Point": tp([0, 0]) }, property(n) { return this.p[n]; } };
    let inP = 0;
    // comme dans AE : changer le point d'entrée par script garde la durée (la sortie suit)
    Object.defineProperty(L, "inPoint", { get: () => inP, set: (v) => { L.outPoint += v - inP; inP = v; } });
    Object.assign(L, { name, startTime: 0, outPoint: srcDur, stretch: 100, hasVideo: true, hasAudio: false, canSetTimeRemapEnabled: true, locked: false, _tr: false,
      source: Object.assign(Object.create(FootageItem.prototype), { duration: srcDur, frameRate: 300, width: 1280, height: 960, pixelAspect: 1, mainSource: { isStill: false, file: { fsName: "D:\\" + name + ".mp4", exists: true }, nativeFrameRate: 300, conformFrameRate: 0 } }),
      property: (n) => (n === "ADBE Marker" ? new Prop() : n === "ADBE Transform Group" ? xf : tr), sourceTime: (t) => t - L.startTime, _tr_prop: tr });
    tr.hidden = () => !L._tr; tr.onEmpty = () => { L._tr = false; }; // comme dans AE
    Object.defineProperty(L, "index", { get: () => comp.layers.indexOf(L) + 1 });
    Object.defineProperty(L, "timeRemapEnabled", { get: () => L._tr, set: (v) => { L._tr = v; if (v) { tr.setValueAtTime(L.startTime, 0); tr.setValueAtTime(L.startTime + srcDur, srcDur); } else tr.keys = []; } });
    L.duplicate = () => { const D = mkLayer(name + " 2", srcDur); comp.layers.splice(comp.layers.indexOf(L), 0, D); return D; };
    return L;
  }
  const A1 = mkLayer("clip A", 3), B1 = mkLayer("clip B", 2);
  comp.layers.push(A1, B1); comp.selectedLayers = [A1, B1];
  // projet : métrages et chutiers (pour l'import depuis un dossier trié)
  global.FolderItem = function () { }; global.ImportOptions = function (f) { this.file = f; };
  global.File = function (p) { if (!(this instanceof File)) return new File(p); this.fsName = p; this.exists = true; }; // comme ExtendScript : File(p) sans new
  const items = [];
  const project = { activeItem: comp, get numItems() { return items.length; }, item: (i) => items[i - 1],
    items: { addFolder: (n) => { const F = Object.assign(Object.create(FolderItem.prototype), { name: n }); items.push(F); return F; } },
    importFile: (o) => { const name = o.file.fsName.split("\\").pop(); const it = Object.assign(Object.create(FootageItem.prototype), { name, duration: 4, frameRate: 240, width: 1280, height: 960, pixelAspect: 1,
      mainSource: { isStill: false, file: { fsName: o.file.fsName }, nativeFrameRate: 240, conformFrameRate: 0 } }); items.push(it); project.imported++; return it; }, imported: 0 };
  comp.layers.add = (it) => { const L = mkLayer(it.name.replace(/\.mp4$/, ""), it.duration); L.source = it; comp.layers.unshift(L); return L; };
  global.app = { project, beginUndoGroup() { }, endUndoGroup() { } };
  eval(src);
  const callAE = (n, a) => { const r = JSON.parse(FK.run(n, JSON.stringify(a || {}))); assert.ok(r.ok, n + " : " + r.msg); return r.data; };

  const info = callAE("autoInfo");
  assert.strictEqual(info.clips.length, 2); assert.strictEqual(info.clips[0].file, "D:\\clip A.mp4"); assert.strictEqual(info.clips[0].nativeFps, 300);

  // coupes : seules « ♪ syllabe » / « ♪ temps » sont remplacées
  comp.markerProperty.setValueAtTime(5, new MarkerValue("♪ DROP 1")); comp.markerProperty.setValueAtTime(6, new MarkerValue("♪ temps"));
  assert.strictEqual(callAE("autoCuts", { cuts: [{ t: 1.004, k: "syllabe" }, { t: 1.5, k: "temps" }] }), 2);
  assert.deepStrictEqual(comp.markerProperty.keys.map((k) => [Math.round(k.t * 60), k.v.comment]), [[60, "♪ syllabe"], [90, "♪ temps"], [300, "♪ DROP 1"]]);
  // marqueurs nommés : la catégorie suit la coupe, et elle est bien remplacée au passage suivant
  assert.strictEqual(callAE("autoCuts", { cuts: [{ t: 1, k: "syllabe", cat: "kunai" }, { t: 2, k: "syllabe" }] }), 2);
  assert.deepStrictEqual(comp.markerProperty.keys.map((k) => k.v.comment), ["♪ syllabe · kunai", "♪ syllabe", "♪ DROP 1"]);
  assert.strictEqual(callAE("autoCuts", { cuts: [{ t: 1, k: "syllabe" }] }), 1);
  assert.deepStrictEqual(comp.markerProperty.keys.map((k) => k.v.comment), ["♪ syllabe", "♪ DROP 1"]);

  // montage : 2 kills dans A (le 2e sur un double), 1 dans B, speed ramp Signature
  const ramp = { fwSpeed: 1.2, rwPct: 22, rwSpeed: 4, minFrames: 8 };
  const r = callAE("autoEdit", { items: [
    { idx: 1, kill: 1.2, start: 1, end: 1.5, dup: false, srcFps: 300 },
    { idx: 1, kill: 2.0, start: 1.5, end: 2, dup: true, srcFps: 300 },
    { idx: 2, kill: 0.5, start: 2, end: 2.4, dup: false, srcFps: 300 }], ramp });
  assert.strictEqual(r.done, 3); assert.strictEqual(r.ramped, 3, JSON.stringify(r.skipped));
  const eps = 0.25 / 300;
  assert.ok(Math.abs(A1.startTime - (1 - 1.2 - eps)) < 1e-9 && A1.inPoint === 1 && A1.outPoint === 1.5, "clip A : kill sur la coupe");
  const D = comp.layers.find((L) => L.name === "clip A 2");
  assert.ok(D && Math.abs(D.startTime - (1.5 - 2.0 - eps)) < 1e-9 && D.inPoint === 1.5 && D.outPoint === 2, "double de A");
  assert.ok(B1.inPoint === 2 && B1.outPoint === 2.4);
  // le ramp démarre pile sur le kill (première clé = instant source du kill)
  [A1, D, B1].forEach((L, i) => { const k = L._tr_prop.keys; assert.strictEqual(k.length, 3); assert.ok(Math.abs(k[0].t - L.inPoint) < 1e-9 && Math.abs(k[0].v - [1.2, 2.0, 0.5][i] - eps) < 1e-6, L.name + " : clé 1 sur le kill"); });

  // clip trop court pour aller au marqueur suivant : Time Remap linéaire jusqu'à la dernière image (sans ramp)
  const C1 = mkLayer("clip court", 0.8); comp.layers.push(C1);
  const r3 = callAE("autoEdit", { items: [{ idx: comp.numLayers, kill: 0.4, start: 5, end: 5.6, srcFps: 240 }] });
  assert.strictEqual(r3.done, 1);
  assert.ok(C1.timeRemapEnabled && C1.inPoint === 5 && C1.outPoint === 5.6, "calque allongé jusqu'au marqueur");
  const ck = C1._tr_prop.keys; assert.strictEqual(ck.length, 2);
  assert.ok(Math.abs(ck[0].t - 5) < 1e-9 && Math.abs(ck[0].v - 0.4 - 0.25 / 240) < 1e-9 && Math.abs(ck[1].t - 5.6) < 1e-9 && Math.abs(ck[1].v - (0.8 - 1 / 240)) < 1e-9, "kill → dernière image");

  // clips d'un dossier trié : importés une seule fois (2 kills du même fichier = 2 calques), rangés dans un chutier
  const n0 = comp.numLayers, kf = "D:\\Valorant\\clips crop\\300 fps\\kunai\\k1.mp4";
  const r2 = callAE("autoEdit", { bin: "Montage auto · kunai", ramp, fill: true, items: [
    { file: kf, kill: 1.0, start: 3, end: 3.5 }, { file: kf, kill: 2.5, start: 3.5, end: 4 }] });
  assert.strictEqual(r2.done, 2, JSON.stringify(r2.skipped));
  // plein écran comme Ctrl+Alt+F : 1280×960 dans 1920×1080 → 150 × 112,5 %, centré
  const xf1 = comp.layer(1).property("ADBE Transform Group");
  assert.deepStrictEqual([xf1.property("ADBE Scale").value, xf1.property("ADBE Position").value, xf1.property("ADBE Anchor Point").value], [[150, 112.5], [960, 540], [640, 480]]); assert.strictEqual(r2.ramped, 2, JSON.stringify(r2.skipped));
  assert.strictEqual(comp.numLayers, n0 + 2); assert.strictEqual(project.imported, 1, "un seul import pour le même fichier");
  assert.ok(items.some((it) => it instanceof FolderItem && it.name === "Montage auto · kunai"));
  const K2 = comp.layer(1), K1 = comp.layer(2), e2 = 0.25 / 240;
  assert.ok(Math.abs(K1.startTime - (3 - 1.0 - e2)) < 1e-9 && K1.inPoint === 3 && K1.outPoint === 3.5, "kunai 1 sur sa coupe");
  assert.ok(K2.inPoint === 3.5 && K2.outPoint === 4 && Math.abs(K2._tr_prop.keys[0].v - 2.5 - e2) < 1e-6, "kunai 2 sur sa coupe");

  // ---------------- montage complet : habillage (impacts, sons, paroles, finitions), retrouvé par l'étiquette des calques
  // compléments du faux AE : effets, solides, textes, ordre des calques, suppression
  const grp = () => { const P = {}; return { name: "", property(n) { return P[n] || (P[n] = Object.assign(new Prop(), { _v: undefined, setValue(v) { this._v = v; }, expression: "" })); }, P }; };
  function dress(L) {
    const fxs = []; L.fxs = fxs; L.comment = L.comment || "";
    const parade = { addProperty(m) { const g = grp(); g.match = m; fxs.push(g); return g; } }, base = L.property;
    const xfm = grp();
    L.property = (n) => (n === "ADBE Effect Parade" ? parade : n === "ADBE Transform Group" && !L.source.mainSource ? xfm : base(n));
    L.remove = () => comp.layers.splice(comp.layers.indexOf(L), 1);
    L.moveBefore = (o) => { comp.layers.splice(comp.layers.indexOf(L), 1); comp.layers.splice(comp.layers.indexOf(o), 0, L); };
    L.moveToEnd = () => { comp.layers.splice(comp.layers.indexOf(L), 1); comp.layers.push(L); };
    L.moveToBeginning = () => { comp.layers.splice(comp.layers.indexOf(L), 1); comp.layers.unshift(L); };
    return L;
  }
  comp.layers.forEach(dress);
  const addPlain = (name, extra) => { const L = dress(mkLayer(name, 30)); L.source = { duration: 30 }; Object.assign(L, extra || {}); comp.layers.unshift(L); return L; };
  comp.layers.addSolid = (col, name) => addPlain(name, { color: col });
  comp.layers.addText = (t) => { const L = addPlain("texte " + t); L.textDoc = { text: t }; L.property = ((b) => (n) => n === "ADBE Text Properties" ? { property: () => ({ value: L.textDoc, setValue(d) { L.textDoc = d; } }) } : b(n))(L.property); L.sourceRectAtTime = () => ({ left: -100, top: -50, width: 200, height: 100 }); return L; };
  const addOld = comp.layers.add; comp.layers.add = (it) => { const L = dress(addOld(it)); if (/\.mp3$/.test(it.name || "")) { L.hasVideo = false; L.source.mainSource = null; } return L; };
  app.effects = ["ADBE WRPMESH", "ADBE Geometry2", "ADBE Exposure2", "ADBE Bevel Alpha", "ADBE Glo2"].map((m) => ({ matchName: m }));
  global.BlendingMode = { ADD: 1 }; global.ParagraphJustification = { CENTER_JUSTIFY: 1 };
  comp.markerProperty.setValueAtTime(3.5, new MarkerValue("♪ DROP 2"));
  const untagged = () => comp.layers.filter((L) => (L.comment || "").indexOf("LithFX auto") !== 0).length, before = untagged();
  const rb = callAE("autoBuild", { replace: true, ramp, fill: true, bin: "Montage auto · flick + kunai", items: [
      { file: kf, kill: 1.0, start: 10, end: 10.5, key: "flick" }, { file: kf, kill: 2.5, start: 10.5, end: 10.7, key: "kunai" }],
    impacts: { arrive: true, cut: true, flash: true, wiggle: true, shake: true, shortFrames: 13, shakeKeys: ["kunai"] },
    sounds: { file: "C:\\sons\\prime.mp3", byKey: { kunai: "C:\\sons\\blade.mp3" } },
    texts: { words: ["ON", "Y VA"], caps: true }, finish: { flashFirst: true, flashDrops: true, endZoom: true, fade: true, workArea: true } });
  assert.strictEqual(rb.edit.done, 2); assert.strictEqual(rb.impacts.impacts, 2); assert.strictEqual(rb.impacts.sapphire, false, "Sapphire absent : effets natifs");
  assert.strictEqual(rb.impacts.shakes, 1, "shake : seulement le kunai (12 images = plan court aussi, mais le flick de 30 images non)");
  const tagged = (k) => comp.layers.filter((L) => (L.comment || "").indexOf("LithFX auto · " + k) === 0);
  assert.strictEqual(tagged("clip").length, 2); assert.strictEqual(tagged("impact").length, 2); assert.strictEqual(tagged("son").length, 2); assert.strictEqual(tagged("texte").length, 2);
  assert.ok(tagged("clip")[0].comment.endsWith("· kunai") || tagged("clip")[1].comment.endsWith("· kunai"), "catégorie gardée sur le clip");
  // impact du flick (10 → 10,5 s = 30 images) : Warp −50 → 0 (19 images, au plus la moitié du plan), puis 0 → −70 sur les 10 dernières
  const impF = tagged("impact").find((L) => L.inPoint === 10), warp = impF.fxs.find((g) => g.match === "ADBE WRPMESH");
  assert.ok(impF.adjustmentLayer && impF.outPoint === 10.5, "calque d'effets de la durée du plan");
  assert.deepStrictEqual(warp.P["ADBE WRPMESH-0003"].keys.map((k) => [Math.round(k.t * 60), k.v]), [[600, -50], [615, 0], [619, 0], [629, -70]]);
  assert.strictEqual(warp.P["ADBE WRPMESH-0001"]._v, 12, "Warp style 12");
  const flash = impF.fxs.find((g) => g.match === "ADBE Exposure2").P["ADBE Exposure2-0003"].keys;
  assert.ok(Math.abs(flash[0].v - Math.log2(3.24)) < 1e-9 && flash[1].v === 0, "flash : luminosité 3,24 → 1 (exposition)");
  const impK = tagged("impact").find((L) => L.inPoint === 10.5);
  assert.ok(impK.fxs.some((g) => g.name === "Impact · Shake" && /LithFX Shake/.test(g.P["ADBE Geometry2-0002"].expression)), "shake sur le kunai");
  assert.ok(comp.layers.indexOf(impF) === comp.layers.indexOf(tagged("clip").find((L) => L.inPoint === 10)) - 1 || comp.layers.indexOf(impF) < comp.layers.indexOf(tagged("clip").find((L) => L.inPoint === 10)), "impact au-dessus de son clip");
  // sons : un par plan, pile sur la coupe, son par catégorie, tout en bas
  const sons = tagged("son");
  assert.deepStrictEqual(sons.map((L) => [L.startTime, L.source.name]).sort(), [[10, "prime.mp3"], [10.5, "blade.mp3"]]);
  assert.ok(comp.layers.slice(-2).every((L) => sons.includes(L)), "sons en bas de la pile");
  assert.deepStrictEqual(sons.map((L) => L.outPoint).sort(), [10.5, 10.7], "son coupé à la fin de son plan");
  // attaque : le coup du mp3 (110 ms pour le Blade Storm) tombe sur la coupe
  callAE("autoSounds", { file: "C:\\sons\\prime.mp3", byKey: { kunai: "C:\\sons\\blade.mp3" }, lead: { "C:\\sons\\blade.mp3": 0.11 } });
  const bl = tagged("son").find((L) => L.source.name === "blade.mp3");
  assert.ok(Math.abs(bl.startTime - (10.5 - 0.11)) < 1e-9 && bl.outPoint === 10.7, "Blade Storm avancé de son attaque");
  // paroles : un mot par plan, calé, 100 → 150 %, opacité 100 → 0, mode Addition
  const t1 = tagged("texte").find((L) => L.inPoint === 10);
  assert.ok(t1.outPoint === 10.5 && t1.textDoc.text === "ON" && t1.blendingMode === 1, "mot calé sur le plan");
  // finitions : flash blanc sur la 1re coupe + les deux ♪ DROP de la comp (5 s et 3,5 s), zoom de fin, fondu au noir
  assert.strictEqual(rb.finish.flashes, 3); assert.ok(rb.finish.zoom && rb.finish.fade);
  assert.ok(comp.workAreaStart <= 10 && comp.workAreaStart + comp.workAreaDuration >= 10.7, "zone de travail sur le montage");
  // relancer remplace au lieu d'empiler ; « Retirer » enlève tout ce que le montage auto a créé
  const n1 = comp.numLayers;
  callAE("autoImpacts", { arrive: true, cut: false, flash: false });
  assert.strictEqual(tagged("impact").length, 2); assert.strictEqual(comp.numLayers, n1);
  const removed = callAE("autoClear", {});
  assert.strictEqual(comp.numLayers, before, "il ne reste que tes calques à toi (les clips montés plus haut dans ce test étaient étiquetés aussi)");
  assert.ok(removed >= 8);
  // catégorie d'une coupe changée depuis le panneau
  callAE("autoCuts", { cuts: [{ t: 1, k: "syllabe" }] });
  callAE("autoSetCut", { t: 1, key: "dash" });
  assert.ok(comp.markerProperty.keys.some((k) => k.v.comment === "♪ syllabe · dash"));
}

// ------------------------------------------------------------------ sons de kill : attaque et skin
{
  const pcm = (ms, rate) => { const b = Buffer.alloc(rate * 0.5 * 2); for (let i = Math.round(ms / 1000 * rate); i < rate * 0.5; i++) b.writeInt16LE(i % 2 ? 9000 : -9000, i * 2); return b; };
  assert.ok(Math.abs(A.onsetFromPcm(pcm(255, 8000), 8000) - 0.255) <= 0.005, "silence de tête de « defaut » : 255 ms");
  assert.strictEqual(A.onsetFromPcm(pcm(0, 8000), 8000), 0);
  assert.strictEqual(A.soundPreset("C:\\x\\Blade Storm Shot 1.mp3").attack, 0, "kunai : le mp3 démarre pile sur la coupe");
  assert.strictEqual(A.soundPreset("C:\\x\\Blade Storm Shot 1.mp3").icon, "img/blade-storm.png");
  // fichiers fournis (sons d'armes, icônes) : assets.json les liste tous, et ils existent
  {
    const P = require("path"), base = P.join(__dirname, "..", "LithFX"), list = JSON.parse(fs.readFileSync(P.join(base, "assets.json"), "utf8")).files;
    const disk = ["sounds/weapons", "img"].flatMap((d) => fs.readdirSync(P.join(base, d)).map((f) => d + "/" + f)).sort();
    assert.deepStrictEqual(list.slice().sort(), disk, "assets.json à jour (node : régénérer la liste)");
    assert.ok(list.some((f) => /blade storm/i.test(f)) && list.includes("img/tailwind.png"));
    assert.ok(JSON.parse(fs.readFileSync(P.join(__dirname, "..", "version.json"), "utf8")).files.includes("assets.json"), "assets.json dans version.json");
  }
  // clip choisi à la main (épingle) : gardé pour sa coupe, jamais repris ailleurs
  {
    const it = (id, kill) => ({ id, kill, srcDur: kill + 2 });
    const q = { flick: [it("a", 1), it("b", 1), it("c", 1)] }, byId = { a: q.flick[0], b: q.flick[1], c: q.flick[2], z: it("z", 3) };
    const p1 = A.planTyped([{ t: 1, key: "flick" }, { t: 2, key: "flick", pin: "a" }, { t: 3, key: "flick" }], q, 60, { byId });
    assert.deepStrictEqual(p1.clips.map((c) => c.id), ["b", "a", "c"], "a épinglé à 2 s, pas pris à 1 s");
    assert.deepStrictEqual(p1.clips.map((c) => c.pin), [false, true, false]);
    const p2 = A.planTyped([{ t: 1, key: "flick", pin: "z" }, { t: 2, key: "flick" }], q, 60, { byId });
    assert.deepStrictEqual(p2.clips.map((c) => c.id), ["z", "a"], "clip épinglé venu d'un autre dossier");
    const p3 = A.planTyped([{ t: 1, key: "flick", pin: "absent" }], q, 60, { byId });
    assert.deepStrictEqual(p3.clips.map((c) => c.id), ["a"], "épingle introuvable : choix automatique");
  }
  // dash : jamais deux fois le même côté de suite
  {
    const names = ["dash left", "dash out", "dash right", "flick", "kunai"], ks = (mk) => A.alternateDash(mk, names).map((m) => m.key);
    assert.deepStrictEqual(ks([{ t: 1, key: "dash" }, { t: 2, key: "dash" }, { t: 3, key: "flick" }, { t: 4, key: "dash" }]), ["dash right", "dash left", "flick", "dash right"]);
    assert.deepStrictEqual(ks([{ t: 1, key: "dash right" }, { t: 2, key: "dash" }, { t: 3, key: "dash" }]), ["dash right", "dash left", "dash right"]);
    assert.deepStrictEqual(ks([{ t: 1, key: "dash" }, { t: 2, key: "dash right" }]), ["dash left", "dash right"], "le 1er dash prépare le suivant nommé");
    assert.deepStrictEqual(ks([{ t: 1, key: "dash" }, { t: 2, key: "dash" }, { t: 3, key: "dash left" }]), ["dash left", "dash right", "dash left"]);
    assert.deepStrictEqual(ks([{ t: 2, key: "dash" }, { t: 1, key: "dash left" }]), ["dash right", "dash left"], "ordre du temps, pas de la liste");
    assert.deepStrictEqual(ks([{ t: 1, key: "dash out" }, { t: 2, key: "kunai" }]), ["dash out", "kunai"], "un vrai dossier « dash out » reste tel quel");
    assert.deepStrictEqual(ks([{ t: 1, key: "dash left", gen: true }, { t: 2, key: "dash left", gen: true }]), ["dash right", "dash left"], "coupes sans nom, catégorie par défaut = un dash");
    assert.deepStrictEqual(A.alternateDash([{ t: 1, key: "dash" }], ["dash", "flick"]).map((m) => m.key), ["dash"], "sans dossiers gauche/droite : rien ne change");
    assert.strictEqual(A.dashSide("Dash Gauche"), "L"); assert.strictEqual(A.dashSide("dash right"), "R"); assert.strictEqual(A.dashSide("flick"), "");
  }
  assert.strictEqual(A.soundPreset("prime.mp3"), null);
  const cat = ["Prime Vandal", "Prime//2.0 Phantom", "Prime Classic", "Magepunk Vandal", "Magepunk Ghost", "Standard Vandal", "Standard Phantom", "Champions 2022 Phantom", "Champions 2023 Vandal",
    "Sentinels of Light Vandal", "Gaia's Vengeance Phantom", "Gaia's Vengeance Vandal", "Neo Frontier Vandal", "RGX 11z Pro Vandal", "Ion Phantom"].map((en, i) => ({ u: "u" + i, en, fr: "" }));
  cat.push({ u: "fr", en: "Prelude to Chaos Vandal", fr: "Prélude du chaos Vandal" });
  const m = (f) => (A.matchSkin(f, cat) || { en: "—" }).en;
  assert.deepStrictEqual(["prime.mp3", "prime phantom.mp3", "magepunk vandal 3.mp3", "defaut.mp3", "champions 2022.mp3", "champions 2023 .mp3", "sentinel of light vandal.mp3",
    "gaia phantom.mp3", "neo frontiere.mp3", "rgx  vandal.mp3", "prelude du chaos.mp3", "xerofang.mp3"].map(m),
    ["Prime Vandal", "Prime//2.0 Phantom", "Magepunk Vandal", "Standard Vandal", "Champions 2022 Phantom", "Champions 2023 Vandal", "Sentinels of Light Vandal",
     "Gaia's Vengeance Phantom", "Neo Frontier Vandal", "RGX 11z Pro Vandal", "Prelude to Chaos Vandal", "—"]);
}

// ------------------------------------------------------------------ régression sur de vrais clips (PC de L1NOR seulement)
// Image du kill vérifiée à l'œil (première image où l'entrée apparaît dans le killfeed) le 19/12/2026.
(async () => {
  const N = { fs, path, cp: require("child_process") };
  const REAL = [
    ["D:\\Valorant\\kills\\flick\\Valorant 2025.08.28 - 01.13.42.08.DVR.mp4", 48.8, 48.716667, [1400, 788, 0, 130]],
    ["D:\\Valorant\\kills\\flick\\Valorant 2025.10.21 - 00.35.59.46.DVR.mp4", 42.4, 42.366667, null],
    ["D:\\Valorant\\kills\\kunai\\Valorant 2025.10.11 - 22.52.07.19.DVR.mp4", 54.7, 54.666667, null],
    ["D:\\Valorant\\kills\\flick\\Valorant 2025.10.29 - 00.59.42.05.DVR.mp4", 51.3, 51.216667, null],
  ].filter((x) => fs.existsSync(x[0]));
  N.ffmpeg = REAL.length ? A.findFfmpeg(N) : null;
  if (!REAL.length || !N.ffmpeg) { console.log("montage auto : tous les tests passent (clips réels absents : régression sautée)"); return; }
  for (const [file, lapse, truth, crop] of REAL) {
    const k = await A.preciseKills(N, file, { kills_all: [lapse], crop }, 60);
    assert.ok(k[0].exact, path.basename(file) + " : entrée non retrouvée");
    assert.ok(Math.abs(k[0].t - truth) < 0.5 / 60, `${path.basename(file)} : ${k[0].t} au lieu de ${truth}`);
  }
  // kunai découpés que Clip Studio ne voit pas : trouvés par la lecture du killfeed (vérifiés à l'œil le 19/12/2026)
  const KD = "D:\\Valorant\\clips crop\\300 fps\\kunai\\";
  const KUN = [["Valorant 2025.12.14 - 00.00.22.25.DVR-00.00.46.338-00.00.47.787-seg1-4", 0.383333], ["4k kunai-00.00.30.233-00.00.31.493-4x-RIFE-RIFE4.0-240fps", 0.266667]]
    .map(([n, t]) => [fs.existsSync(KD) && fs.readdirSync(KD).find((x) => x.startsWith(n)), t]).filter((x) => x[0]);
  for (const [n, truth] of KUN) {
    const dur = parseFloat(require("child_process").execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", KD + n]).toString());
    const k = await A.preciseKills(N, KD + n, { kills_all: [], duration: dur, crop: null }, 60);
    assert.ok(k.length === 1 && k[0].exact && Math.abs(k[0].t - truth) < 0.5 / 60, `${n} : ${JSON.stringify(k)}`);
  }
  console.log(`montage auto : tous les tests passent (dont ${REAL.length + KUN.length} kills réels à l'image exacte)`);
})().catch((e) => { console.error(e); process.exit(1); });
