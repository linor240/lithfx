// LithFX — montage auto : calculs purs (sans DOM ni After Effects), utilisés par le panneau et par tests/.
// 1) points de coupe : tes syllabes (marqueurs posés à la main) + le tempo dans les trous
//    (une détection automatique de la voix a été testée sur Under Arrest : 43 % de tes coupes retrouvées, autant
//    que le hasard, car la voix n'est pas séparable du reste de la musique sans modèle d'IA → abandonnée)
// 2) image exacte du kill : apparition de l'entrée dans le killfeed (images brutes extraites par ffmpeg)
// 3) plan de montage : chaque kill sur un marqueur ♪, coupé au marqueur suivant
(function (root) {
  "use strict";

  // Points de coupe : les syllabes ; là où la voix se tait plus longtemps qu'un temps, on comble avec les temps.
  // beats : temps du morceau (s). Renvoie [{t, k: "syllabe" | "temps"}] triés.
  function cutPoints(syl, beats, opt) {
    opt = opt || {};
    const out = syl.map((x) => ({ t: x.t, k: "syllabe" }));
    let beat = 0.46; if (beats && beats.length > 2) beat = (beats[beats.length - 1] - beats[0]) / (beats.length - 1);
    const gap = (opt.gapBeats || 1.25) * beat, near = 0.6 * beat;
    const ts = out.map((x) => x.t).sort((a, b) => a - b);
    (beats || []).forEach((b) => {
      // un temps dans un trou de la voix (pas de syllabe à moins de 0,6 temps, trou > 1,25 temps)
      let prev = -1e9, next = 1e9;
      for (const t of ts) { if (t <= b) prev = t; else { next = t; break; } }
      if (next - prev > gap && b - prev > near && next - b > near) out.push({ t: b, k: "temps" });
    });
    return out.sort((a, b) => a.t - b.t);
  }

  // ------------------------------------------------------------------ 2) image exacte du kill
  // frames : [{t, px: Uint8Array RGB}] de la zone du killfeed (w×h), extraites autour de l'instant donné par Lapse.
  // Lapse lit le killfeed à 10 i/s : son instant tombe 0 à 0,1 s (plus le glissement) APRÈS l'apparition réelle.
  // On cherche la bande de lignes où une entrée « alliée » (fond turquoise) est apparue entre le début de la
  // fenêtre et l'instant de Lapse, puis la première image où elle est visible.
  function isTeal(r, g, b) { return g > 120 && b > 100 && r < 0.75 * g && Math.abs(g - b) < 70 && g - r > 45; }
  function isRed(r, g, b) { return r > 150 && r - g > 60 && r - b > 50; }
  // Pile du killfeed : les entrées (fond turquoise = allié, rouge = ennemi) sont empilées depuis le haut, collées,
  // alignées à droite. Une ligne « entrée » est couverte de turquoise/rouge sur sa partie centrale-droite.
  // Renvoie le bas de la pile (ligne), ou -1 s'il n'y a aucune entrée. Un décor coloré plus bas n'y est pas collé.
  function feedBottom(px, w, h) {
    const x0 = Math.round(0.45 * w), x1 = Math.round(0.9 * w), need = 0.5 * (x1 - x0);
    const bar = new Uint8Array(h);
    for (let y = 0; y < h; y++) {
      let n = 0; for (let x = x0, i = (y * w + x0) * 3; x < x1; x++, i += 3) { const r = px[i], g = px[i + 1], b = px[i + 2]; if (isTeal(r, g, b) || isRed(r, g, b)) n++; }
      bar[y] = n >= need ? 1 : 0;
    }
    let bottom = -1, y = 0;
    const maxGap = Math.round(0.07 * h), firstMax = Math.round(0.6 * h);
    while (y < h) {
      while (y < h && !bar[y]) y++;
      if (y >= h) break;
      const top = y; while (y < h && bar[y]) y++;
      if (y - top < 3) continue;
      if (bottom < 0 ? top > firstMax : top - bottom > maxGap) break;
      bottom = y - 1;
    }
    return bottom;
  }
  // couleur dominante du côté tueur (gauche de la partie centrale) sur les lignes y0..y1
  function killerSide(px, w, y0, y1) {
    let t = 0, r = 0; const x0 = Math.round(0.2 * w), x1 = Math.round(0.6 * w);
    for (let y = y0; y <= y1; y++) for (let x = x0, i = (y * w + x0) * 3; x < x1; x++, i += 3) { if (isTeal(px[i], px[i + 1], px[i + 2])) t++; else if (isRed(px[i], px[i + 1], px[i + 2])) r++; }
    return r > t ? "red" : "teal";
  }
  // Lapse lit le pseudo en retard (0 à 0,8 s mesuré : glissement, encadré doré, effets d'écran) : à son instant,
  // la nouvelle entrée est en bas de la pile. La hauteur de la pile est découpée en paliers stables (les parasites
  // de moins de 4 images — flash, effet d'ult — sont ignorés), puis on remonte le temps de palier en palier :
  //  - palier d'avant plus BAS d'au moins ~0,4 entrée (ou pile vide) : l'entrée n'existait pas encore → trouvé ;
  //  - palier d'avant plus haut ou égal : une ancienne entrée a expiré entre-temps (la pile remonte) → on continue.
  function refineKill(frames, w, h, tLapse) {
    if (!frames || frames.length < 6) return null;
    const B = frames.map((f) => feedBottom(f.px, w, h)), step = Math.round(h * 0.045), tol = 3;
    let ref = -1; for (let i = 0; i < frames.length; i++) if (frames[i].t <= tLapse + 1e-6) ref = i;
    if (ref < 1) return null;
    let segs = [];
    B.forEach((v, i) => { const L = segs[segs.length - 1]; if (L && Math.abs(v - L.v) <= tol) L.b = i; else segs.push({ v, a: i, b: i }); });
    segs = segs.filter((g) => g.b - g.a + 1 >= 4);
    const merged = [];
    segs.forEach((g) => { const L = merged[merged.length - 1]; if (L && Math.abs(g.v - L.v) <= tol) L.b = g.b; else merged.push(Object.assign({}, g)); });
    let k = -1; merged.forEach((g, i) => { if (g.a <= ref) k = i; });
    if (k < 0 || merged[k].v < 0) return null;
    for (; k > 0; k--) {
      const cur = merged[k], prev = merged[k - 1];
      if (prev.v < 0 || prev.v <= cur.v - step) {
        let at = cur.a; // première image (même partielle) où la pile dépasse l'ancien bas
        for (let i = prev.b + 1; i <= cur.a; i++) if (B[i] > prev.v + step / 2) { at = i; break; }
        // l'entrée apparue doit être celle d'un allié (côté tueur turquoise) ; une entrée ennemie (rouge) arrivée
        // après la tienne : on continue à remonter, la tienne est juste au-dessus
        if (killerSide(frames[Math.min(cur.b, cur.a + 3)].px, w, Math.max(0, prev.v < 0 ? cur.v - 2 * step : prev.v + 1), cur.v) === "red") continue;
        return { t: frames[at].t, frame: at, rise: cur.v - prev.v, base: prev.v };
      }
    }
    return null; // l'entrée était déjà là au début de la fenêtre
  }

  // Tes entrées à toi : le portrait de ton agent est sur fond doré (les coéquipiers n'en ont pas).
  function isGold(r, g, b) { return r > 170 && g > 140 && b < 120 && r - b > 90; }
  function entryIsMine(px, w, y0, y1) {
    let n = 0; const x0 = Math.round(0.15 * w), x1 = Math.round(0.7 * w);
    for (let y = Math.max(0, y0); y <= y1; y++) for (let x = x0, i = (y * w + x0) * 3; x < x1; x++, i += 3) if (isGold(px[i], px[i + 1], px[i + 2])) n++;
    return n >= 12;
  }
  // Secours quand Clip Studio ne trouve rien (clips courts, kunai : le pseudo n'est pas lu à temps) : on parcourt
  // tout le clip et on garde chaque nouvelle entrée en bas de la pile dont le tueur est allié ET toi (fond doré).
  function scanKills(frames, w, h) {
    if (!frames || frames.length < 6) return [];
    const B = frames.map((f) => feedBottom(f.px, w, h)), step = Math.round(h * 0.045), tol = 3;
    let segs = [];
    B.forEach((v, i) => { const L = segs[segs.length - 1]; if (L && Math.abs(v - L.v) <= tol) L.b = i; else segs.push({ v, a: i, b: i }); });
    segs = segs.filter((g) => g.b - g.a + 1 >= 4);
    const merged = [];
    segs.forEach((g) => { const L = merged[merged.length - 1]; if (L && Math.abs(g.v - L.v) <= tol) L.b = g.b; else merged.push(Object.assign({}, g)); });
    const out = [];
    for (let k = 1; k < merged.length; k++) {
      const cur = merged[k], prev = merged[k - 1];
      if (cur.v < 0 || !(prev.v < 0 || prev.v <= cur.v - step)) continue;
      let at = cur.a;
      for (let i = prev.b + 1; i <= cur.a; i++) if (B[i] > prev.v + step / 2) { at = i; break; }
      // l'entrée glisse depuis la droite : on la juge une fois posée (~0,2 s après son apparition)
      const look = frames[Math.min(cur.b, at + Math.round(0.2 / Math.max(1e-3, (frames[1].t - frames[0].t))))].px, y0 = prev.v < 0 ? cur.v - 2 * step : prev.v + 1;
      if (killerSide(look, w, Math.max(0, y0), cur.v) === "red" || !entryIsMine(look, w, y0, cur.v)) continue;
      out.push({ t: frames[at].t, frame: at, rise: cur.v - prev.v, base: prev.v });
    }
    return out;
  }

  // ------------------------------------------------------------------ 3) plan de montage
  // kills : [{id, kill (temps source s), srcDur, layer}] dans l'ordre voulu ; marks : temps comp (s) des marqueurs ♪
  // Chaque kill prend le marqueur suivant libre (à partir de « from ») et s'arrête au marqueur d'après : jamais de
  // trou. Si la vidéo après le kill est trop courte, « slow » < 1 indique la fin à ralentir.
  function planEdit(kills, marks, fps, opt) {
    opt = opt || {};
    const fr = 1 / fps, every = Math.max(1, opt.every || 1), minDur = (opt.minFrames || 6) * fr;
    const m = marks.slice().map((t) => Math.round(t * fps) / fps).sort((a, b) => a - b).filter((t, i, a) => !i || t - a[i - 1] > fr / 2);
    const from = opt.from == null ? -1 : opt.from - fr / 2;
    let i = 0; while (i < m.length && m[i] < from) i++;
    const out = [], skipped = [];
    // dernier marqueur : pas de marqueur suivant, le plan dure l'écart habituel entre tes marqueurs
    const gaps = m.slice(1).map((t, k) => t - m[k]).sort((a, b) => a - b), lastDur = opt.lastDur || (gaps.length ? gaps[gaps.length >> 1] : 1);
    for (const c of kills) {
      if (i >= m.length) { skipped.push({ id: c.id, why: "plus de marqueur ♪ libre" }); continue; }
      const start = m[i];
      let j = Math.min(m.length - 1, i + every), end = j > i ? m[j] : Math.round((start + lastDur) * fps) / fps;
      // vidéo disponible après le kill : s'il en manque, le plan va quand même jusqu'au marqueur suivant et la fin est
      // ralentie dans After Effects (slow = vitesse moyenne nécessaire, 1 = normale)
      const room = c.srcDur - c.kill - fr;
      if (room < 2 * fr) { skipped.push({ id: c.id, why: "pas assez de vidéo après le kill" }); continue; }
      if (end - start < minDur - 1e-6) { skipped.push({ id: c.id, why: "coupe trop courte" }); continue; }
      const slow = Math.min(1, room / (end - start));
      out.push({ id: c.id, start, end, kill: c.kill, frames: Math.round((end - start) * fps), slow });
      i = j > i ? j : m.length;
    }
    return { clips: out, skipped };
  }

  // Plan avec des marqueurs typés : marks = [{t, key}], queues = {key: [kills dans l'ordre voulu]}. Chaque marqueur
  // prend le prochain kill de SA catégorie (key) qui a au moins 2 images de vidéo après le kill ; même règles que
  // planEdit (plan jusqu'au marqueur suivant, dernier = écart habituel, slow < 1 = fin à ralentir).
  function planTyped(marks, queues, fps, opt) {
    opt = opt || {};
    const fr = 1 / fps, minDur = (opt.minFrames || 6) * fr, from = opt.from == null ? -1 : opt.from - fr / 2;
    // x.pin : clip choisi à la main pour cette coupe (id d'un kill, cherché dans opt.byId) ; jamais repris ailleurs
    const byId = opt.byId || {}, pinned = {};
    marks.forEach((x) => { if (x.pin) pinned[x.pin] = true; });
    const m = marks.map((x) => ({ t: Math.round(x.t * fps) / fps, key: x.key, pin: x.pin })).sort((a, b) => a.t - b.t)
      .filter((x, i, a) => !i || x.t - a[i - 1].t > fr / 2);
    const gaps = m.slice(1).map((x, k) => x.t - m[k].t).sort((a, b) => a - b), lastDur = opt.lastDur || (gaps.length ? gaps[gaps.length >> 1] : 1);
    const pos = {}, used = {}, out = [], skipped = [];
    for (let i = 0; i < m.length; i++) {
      if (m[i].t < from) continue;
      const start = m[i].t, end = i + 1 < m.length ? m[i + 1].t : Math.round((start + lastDur) * fps) / fps, q = queues[m[i].key] || [];
      if (end - start < minDur - 1e-6) { skipped.push({ t: start, key: m[i].key, why: "coupe trop courte" }); continue; }
      let c = null;
      const pk = m[i].pin && byId[m[i].pin];
      if (pk && !used[pk.id] && pk.srcDur - pk.kill - fr >= 2 * fr) c = pk;
      while (!c && (pos[m[i].key] || 0) < q.length) { const k = q[pos[m[i].key] = (pos[m[i].key] || 0)]; pos[m[i].key]++; if (!used[k.id] && !pinned[k.id] && k.srcDur - k.kill - fr >= 2 * fr) { c = k; break; } }
      if (c) used[c.id] = true;
      if (!c) { skipped.push({ t: start, key: m[i].key, why: `plus de clip « ${m[i].key} »` }); continue; }
      out.push({ id: c.id, start, end, kill: c.kill, key: m[i].key, pin: !!pk && c === pk, frames: Math.round((end - start) * fps), slow: Math.min(1, (c.srcDur - c.kill - fr) / (end - start)) });
    }
    return { clips: out, skipped };
  }
  // Nom écrit sur un marqueur → dossiers de catégorie : nom exact (sans casse), sinon tous ceux qui commencent par
  // ce nom (« dash » = dash left + dash right + dash out). [] si rien ne correspond.
  // ------------------------------------------------------------------ dash : alterner gauche / droite
  // Règle du montage : jamais deux dash du même côté de suite. Un marqueur « dash » (sans côté) prend le côté
  // opposé au dash précédent ; le premier prend l'opposé du prochain dash nommé, sinon la droite.
  function dashSide(name) {
    const n = String(name || "").toLowerCase();
    if (!/dash/.test(n)) return "";
    return /left|gauche/.test(n) ? "L" : /right|droite/.test(n) ? "R" : "";
  }
  // marks : [{ t, key, gen? }] ; gen = coupe sans côté imposé (« dash », ou sans nom quand la catégorie par défaut est un dash)
  function alternateDash(marks, names) {
    const L = names.find((n) => dashSide(n) === "L"), R = names.find((n) => dashSide(n) === "R");
    const out = marks.map((m) => Object.assign({}, m));
    if (!L || !R) return out;
    const isGen = (m) => m.gen || (/^dash\b/i.test(String(m.key || "").trim()) && !dashSide(m.key) && !names.some((n) => n.toLowerCase() === String(m.key).trim().toLowerCase()));
    const order = out.map((m, i) => i).sort((a, b) => out[a].t - out[b].t);
    let prev = "";
    order.forEach((i, j) => {
      const m = out[i];
      if (!isGen(m)) { const sd = dashSide(m.key); if (sd) prev = sd; return; }
      let s;
      if (prev) s = prev === "L" ? "R" : "L";
      else {
        const nx = order.slice(j + 1).map((k) => (isGen(out[k]) ? "" : dashSide(out[k].key))).find(Boolean);
        s = nx ? (nx === "L" ? "R" : "L") : "R";
        // le nombre de dash sans côté jusqu'au prochain nommé décide : pair → on part de l'opposé
        const gens = []; for (let k = j; k < order.length && isGen(out[order[k]]); k++) gens.push(k);
        if (nx && gens.length % 2 === 0) s = nx;
      }
      m.key = s === "L" ? L : R; m.dash = true; prev = s;
    });
    return out;
  }

  function matchCats(name, cats) {
    const n = String(name || "").trim().toLowerCase(); if (!n) return [];
    const exact = cats.filter((c) => c.toLowerCase() === n); if (exact.length) return exact;
    return cats.filter((c) => c.toLowerCase().startsWith(n));
  }

  // ------------------------------------------------------------------ Node : Clip Studio (Lapse) et ffmpeg
  // Ces fonctions reçoivent les modules Node (fs, path, child_process) : dans le panneau via cep_node.require,
  // dans les tests via require. Rien ici ne s'exécute si Clip Studio n'est pas installé.
  function csFind(N, home, custom) {
    const cands = [custom, home && N.path.join(home, "Code", "clip-studio")].filter(Boolean);
    for (const root of cands) {
      try {
        if (!N.fs.existsSync(N.path.join(root, "clipstudio.py"))) continue;
        const venv = N.path.join(root, ".venv", "Scripts", "python.exe");
        return { root, py: N.fs.existsSync(venv) ? venv : "python", cache: N.path.join(root, "cache", "analyse.json"),
                 exclus: N.path.join(root, "coaching", "exclus.json") };
      } catch (e) { }
    }
    return null;
  }
  // clé du cache de Lapse : chemin|taille|date (secondes entières), comme analyse_cached() dans clipstudio.py
  function csKey(N, file) { const st = N.fs.statSync(file); return file + "|" + st.size + "|" + Math.floor(st.mtimeMs / 1000); }
  function csReadCache(N, cs) { try { return JSON.parse(N.fs.readFileSync(cs.cache, "utf8")); } catch (e) { return {}; } }
  function csExclus(N, cs) { try { return JSON.parse(N.fs.readFileSync(cs.exclus, "utf8")).fichiers || {}; } catch (e) { return {}; } }
  // nom du clip d'origine dans un clip coupé : « <origine>-00.00.56.809-00.00.59.273[-5x-RIFE…] »
  function originName(base) { const m = /^(.*?)-\d\d\.\d\d\.\d\d\.\d{3}-\d\d\.\d\d\.\d\d\.\d{3}/.exec(base.replace(/\.[^.]+$/, "")); return m ? m[1] : null; }
  function operatorReason(N, cs, file, excl) {
    const base = N.path.basename(file), orig = originName(base);
    if (excl[base]) return excl[base];
    if (orig) for (const k in excl) if (k.replace(/\.[^.]+$/, "").trim().toLowerCase() === orig.trim().toLowerCase()) return excl[k];
    if (/[\\/]op[\\/]/i.test(file)) return "dossier « op » (Operator)";
    return "";
  }
  // analyse d'un clip : cache de Lapse, sinon « clipstudio.py analyser <clip> --json » (qui remplit le cache)
  function csAnalyse(N, cs, file, cache) {
    let key = null; try { key = csKey(N, file); } catch (e) { return Promise.reject(new Error("fichier introuvable : " + file)); }
    const hit = cache && cache[key];
    if (hit && hit.rounds !== undefined && hit.crop !== undefined) return Promise.resolve(Object.assign({ from: "cache" }, hit));
    return run(N, cs.py, [N.path.join(cs.root, "clipstudio.py"), "analyser", file, "--json"],
      { cwd: cs.root, maxBuffer: 1 << 24, timeout: 10 * 60 * 1000, env: Object.assign({}, N.env || (typeof process !== "undefined" ? process.env : {}), { PYTHONIOENCODING: "utf-8" }) })
      .then(({ err, out, errOut }) => {
        const line = String(out || "").trim().split(/\r?\n/).pop();
        try { const j = JSON.parse(line); return Object.assign({ from: "analyse" }, j); } catch (e) { }
        throw new Error("Clip Studio : " + (String(errOut || (err && err.message) || "échec").trim().split(/\r?\n/).pop() || "échec"));
      });
  }
  // Dans un panneau CEP, les rappels asynchrones de child_process ne reviennent pas toujours (l'analyse restait
  // bloquée sur un clip) : on lance en synchrone (spawnSync), après avoir rendu la main pour afficher la progression.
  // N.bg (panneau, Windows) : le programme tourne à part, ses sorties vont dans des fichiers et on sonde sa fin
  // (process.kill(pid, 0)) : le panneau ne se fige plus et l'analyse s'arrête avec stopJobs().
  const JOBS = new Set();
  function stopJobs() { JOBS.forEach((j) => { j.cancel = true; try { j.kill(); } catch (e) { } }); }
  function runBg(N, cmd, args, opt) {
    return new Promise((res) => {
      const id = "lithfx-" + Date.now() + "-" + Math.random().toString(36).slice(2), fo = N.path.join(N.os.tmpdir(), id + ".out"), fe = fo.replace(/\.out$/, ".err");
      let p, o, e;
      try {
        o = N.fs.openSync(fo, "w"); e = N.fs.openSync(fe, "w");
        p = N.cp.spawn(cmd, args, { cwd: opt.cwd, env: opt.env, windowsHide: true, stdio: ["ignore", o, e] });
      } catch (x) { try { N.fs.closeSync(o); N.fs.closeSync(e); } catch (y) { } return res({ err: x }); }
      N.fs.closeSync(o); N.fs.closeSync(e);
      const t0 = Date.now(), job = { kill: () => N.proc.kill(p.pid) };
      JOBS.add(job);
      const done = (err) => {
        JOBS.delete(job);
        let out = null, errOut = null;
        try { out = N.fs.readFileSync(fo); errOut = N.fs.readFileSync(fe); } catch (x) { }
        try { N.fs.unlinkSync(fo); N.fs.unlinkSync(fe); } catch (x) { }
        res({ err, out, errOut });
      };
      const tick = () => {
        if (job.cancel) return done(new Error("annulé"));
        let alive = !!p.pid; try { if (alive) N.proc.kill(p.pid, 0); } catch (x) { alive = false; }
        if (!alive) return done(null);
        if (opt.timeout && Date.now() - t0 > opt.timeout) { try { job.kill(); } catch (x) { } return done(new Error("trop long")); }
        setTimeout(tick, 120);
      };
      setTimeout(tick, 60);
    });
  }
  function run(N, cmd, args, opt) {
    if (N.bg && N.proc && N.os && /^win/.test(N.os.platform())) return runBg(N, cmd, args, opt || {});
    return new Promise((res) => setTimeout(() => {
      let r; try { r = N.cp.spawnSync(cmd, args, Object.assign({ windowsHide: true }, opt)); } catch (e) { r = { error: e }; }
      res({ err: r.error || (r.status ? new Error("code " + r.status) : null), out: r.stdout, errOut: r.stderr });
    }, 15));
  }
  // ffmpeg (sert à lire le killfeed image par image) : dans le PATH, sinon aux emplacements courants
  function findFfmpeg(N) {
    const cands = ["ffmpeg", "C:\\ffmpeg\\bin\\ffmpeg.exe", "C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe", "/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg"];
    for (const c of cands) { try { N.cp.execFileSync(c, ["-version"], { windowsHide: true, stdio: "ignore", timeout: 8000 }); return c; } catch (e) { } }
    return null;
  }
  // instant du fichier (ffmpeg) → temps source After Effects (si la cadence du métrage a été modifiée dans AE)
  function fileToSource(t, clip) { const n = clip.nativeFps, c = clip.conformFps; return n && c && Math.abs(n - c) > 0.01 ? t * n / c : t; }
  // zone du killfeed (comme detect_kills.py : bandes noires retirées, image ramenée en 1920×1080, x 1280-1920, y 60-420)
  // réduite en 320×180, images brutes RGB avec leur instant exact (showinfo + copyts).
  const FEED = { w: 320, h: 180 };
  function extractFeed(N, file, t0, dur, crop, maxFps) {
    const pre = crop ? `crop=${crop[0]}:${crop[1]}:${crop[2]}:${crop[3]},` : "";
    const vf = `${pre}scale=1920:1080,crop=640:360:1280:60,scale=${FEED.w}:${FEED.h}:flags=area,fps=${maxFps || 120},showinfo`;
    const args = ["-hide_banner", "-copyts", "-ss", Math.max(0, t0).toFixed(3), "-t", dur.toFixed(3), "-i", file, "-an", "-vf", vf, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"];
    return run(N, N.ffmpeg || "ffmpeg", args, { maxBuffer: 1 << 28, timeout: 60000 }).then(({ err, out, errOut }) => {
      if (err && !(out && out.length)) throw new Error("ffmpeg : " + String(errOut || err.message).trim().split(/\r?\n/).pop());
      const times = []; String(errOut || "").replace(/pts_time:\s*([0-9.]+)/g, (m, t) => { times.push(parseFloat(t)); return m; });
      const size = FEED.w * FEED.h * 3, n = Math.min(times.length, Math.floor(out.length / size)), frames = [];
      for (let i = 0; i < n; i++) frames.push({ t: times[i], px: out.subarray(i * size, (i + 1) * size) });
      return { frames, w: FEED.w, h: FEED.h };
    });
  }
  // L'analyse se fait à la cadence de la comp (60 i/s) : une image analysée peut contenir une image source jusqu'à
  // une demi-image plus tard. Sur un clip à 240/300 i/s, on relit donc les images source autour du kill pour prendre
  // la première où l'entrée dépasse l'ancien bas de la pile (sinon la coupe peut montrer le killfeed sans l'entrée).
  async function fineKill(N, file, crop, t, cfps, base) {
    const pre = crop ? `crop=${crop[0]}:${crop[1]}:${crop[2]}:${crop[3]},` : "", t0 = Math.max(0, t - 1.5 / cfps);
    const vf = `${pre}scale=1920:1080,crop=640:360:1280:60,scale=${FEED.w}:${FEED.h}:flags=area,showinfo`;
    const args = ["-hide_banner", "-copyts", "-ss", t0.toFixed(4), "-t", (2.5 / cfps).toFixed(4), "-i", file, "-an", "-vf", vf, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"];
    const f = await run(N, N.ffmpeg || "ffmpeg", args, { maxBuffer: 1 << 26, timeout: 30000 }).then(({ out, errOut }) => {
      const times = []; String(errOut || "").replace(/pts_time:\s*([0-9.]+)/g, (m, x) => { times.push(parseFloat(x)); return m; });
      const size = FEED.w * FEED.h * 3, n = out ? Math.min(times.length, Math.floor(out.length / size)) : 0, fr = [];
      for (let i = 0; i < n; i++) fr.push({ t: times[i], px: out.subarray(i * size, (i + 1) * size) });
      return fr;
    });
    if (f.length < 3) return t;
    const step = Math.round(FEED.h * 0.045);
    for (const x of f) if (x.t > t - 1 / cfps + 1e-4 && feedBottom(x.px, FEED.w, FEED.h) > base + step / 2) return x.t;
    return t;
  }
  // instant exact de chaque kill (s, temps du fichier). Si l'entrée n'est pas retrouvée (déjà là 1 s avant, ou
  // confondue avec le kill précédent), repli sur l'instant de Lapse − 5 images (retard médian mesuré), signalé.
  const LAPSE_LAG = 5 / 60;
  async function preciseKills(N, file, info, fps) { // fps : cadence d'analyse (celle de la comp)
    const kills = (info.kills_all || info.kills || []).slice().sort((a, b) => a - b), out = [];
    for (const k of kills) {
      if (out.length && Math.abs(out[out.length - 1].lapse - k) < 0.05) continue; // double kill au même instant
      const prevT = out.length ? out[out.length - 1].t : -1;
      let r = null;
      for (const back of [1.0, 2.0]) { // 1 s suffit presque toujours ; 2 s si l'entrée était déjà là
        const t0 = Math.max(prevT + 0.05, k - back, 0);
        try { const f = await extractFeed(N, file, t0, k + 0.08 - t0, info.crop, Math.min(120, Math.round(fps) || 60)); r = refineKill(f.frames, f.w, f.h, k); } catch (e) { r = null; }
        if (r || t0 <= prevT + 0.05 || t0 === 0) break;
      }
      if (r && r.t <= prevT + 0.05) r = null;
      if (r) try { r.t = await fineKill(N, file, info.crop, r.t, Math.round(fps) || 60, r.base); } catch (e) { }
      out.push(r ? { t: r.t, lapse: k, exact: true } : { t: Math.max(prevT + 0.1, k - LAPSE_LAG, 0), lapse: k, exact: false });
    }
    // Clip court (tes clips découpés, surtout les kunai) : Clip Studio y rate souvent le pseudo, on lit tout le
    // killfeed nous-mêmes et on ajoute les kills qu'il n'a pas vus
    if ((info.duration || 0) > 0 && info.duration <= 8) {
      try {
        const f = await extractFeed(N, file, 0, info.duration + 0.1, info.crop, Math.min(120, Math.round(fps) || 60));
        for (const r of scanKills(f.frames, f.w, f.h)) {
          if (out.some((k) => Math.abs(k.t - r.t) < 0.1)) continue;
          try { r.t = await fineKill(N, file, info.crop, r.t, Math.round(fps) || 60, r.base); } catch (e) { }
          out.push({ t: r.t, lapse: null, exact: true, scan: true });
        }
        out.sort((a, b) => a.t - b.t);
      } catch (e) { }
    }
    return out;
  }


  // ------------------------------------------------------------ sons de kill : attaque et skin
  // Début réel du son dans le mp3 = fin du silence de tête (fenêtres de 5 ms, pic au-dessus de −45 dB).
  // Tes sons d'arme démarrent à 10-25 ms, « defaut » à 255 ms.
  function onsetFromPcm(b, rate) {
    const n = b.length >> 1, w = Math.max(1, Math.round(rate * 0.005)), lim = 32768 * Math.pow(10, -45 / 20);
    for (let i = 0; i + w <= n; i += w) for (let j = i; j < i + w; j++) if (Math.abs(b.readInt16LE(j * 2)) > lim) return i / rate;
    return 0;
  }
  function soundOnset(N, ff, file) {
    const b = N.cp.execFileSync(ff, ["-v", "error", "-t", "1.5", "-i", file, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], { windowsHide: true, maxBuffer: 1 << 24, timeout: 15000 });
    return onsetFromPcm(b, 8000);
  }
  // sons réglés à la main : le coup du Blade Storm arrive ~110 ms après le début du mp3 (souffle avant le tir)
  // Blade Storm : le mp3 démarre pile sur la coupe (attaque 0, demandé par L1NOR), icône fournie avec LithFX (img/)
  const SOUND_PRESETS = [{ re: /blade\s*storm/i, attack: 0, name: "Blade Storm · Jett", icon: "img/blade-storm.png", key: "kunai" }];
  const soundPreset = (file) => SOUND_PRESETS.find((p) => p.re.test(String(file).split(/[\\/]/).pop())) || null;
  // nom de fichier → skin du catalogue valorant-api (noms anglais + français). « magepunk vandal 3 » → Magepunk Vandal,
  // « prime phantom » → Prime//2.0 Phantom ; sans arme dans le nom, la Vandal d'abord.
  const GUNS = ["vandal", "phantom", "classic", "ghost", "sheriff", "spectre", "operator", "odin", "ares", "judge", "bucky", "guardian", "marshal", "outlaw", "stinger", "frenzy", "shorty", "bulldog"];
  const SKIN_ALIAS = [["defaut", "standard"], ["default", "standard"], ["glitch pop", "glitchpop"], ["primoridum", "primordium"], ["neo frontiere", "neo frontier"],
    ["prelude du chaos", "prelude to chaos"], ["champion ", "champions "], ["sentinel of light", "sentinels of light"], ["sentinelles de lumiere", "sentinels of light"], ["blast x", "blastx"]];
  const skinNorm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  function matchSkin(file, skins) {
    let n = " " + skinNorm(String(file).split(/[\\/]/).pop().replace(/\.[^.]+$/, "")).replace(/\b\d\b/g, " ").replace(/\s+/g, " ").trim() + " ";
    SKIN_ALIAS.forEach(([a, b]) => { n = n.replace(" " + a, " " + b); });
    n = n.trim();
    const gun = GUNS.find((g) => new RegExp("\\b" + g + "\\b").test(n)) || null;
    const theme = n.replace(new RegExp("\\b(" + GUNS.join("|") + "|bleu|rouge|violet|blue|red|purple)\\b", "g"), " ").replace(/\s+/g, " ").trim();
    if (!theme) return null;
    let best = null, bs = 0;
    for (const sk of skins || []) for (const nm of [skinNorm(sk.en), skinNorm(sk.fr)]) {
      if (!nm) continue;
      const w = nm.split(" "), sg = w[w.length - 1], th = GUNS.indexOf(sg) >= 0 ? w.slice(0, -1).join(" ") : nm;
      if (theme === "standard" && sg !== (gun || "vandal")) continue;
      let sc = th === theme ? 10 : (th.indexOf(theme + " ") === 0 || (theme.indexOf(th + " ") === 0 && th.length > 3)) ? 6 : 0;
      if (!sc) continue;
      sc += gun ? (sg === gun ? 5 : 0) : (sg === "vandal" ? 3 : sg === "phantom" ? 1 : 0);
      if (sc > bs) { bs = sc; best = sk; }
    }
    return best;
  }
  const api = { onsetFromPcm, soundOnset, soundPreset, SOUND_PRESETS, matchSkin, skinNorm, isGold, entryIsMine, scanKills, cutPoints, isTeal, isRed, feedBottom, killerSide, refineKill, planEdit, planTyped, matchCats, dashSide, alternateDash,
                csFind, csKey, csReadCache, csExclus, originName, operatorReason, csAnalyse, findFfmpeg, fileToSource, extractFeed, fineKill, preciseKills, FEED, LAPSE_LAG, run, stopJobs };
  // Node (tests) : module.exports. Panneau CEP : Node y est activé, donc « module » existe aussi ; on expose toujours
  // LithAuto sur la fenêtre, sinon les panneaux ne le voient pas (bug de la 4.6 : Montage auto jamais affiché)
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.LithAuto = api;
  if (typeof window !== "undefined") window.LithAuto = api;
})(this);
