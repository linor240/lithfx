/*
    LithFX — partie After Effects (ExtendScript)
    Appelée par le panneau HTML via FK.run("nom", "{json}").
    Chaque fonction renvoie du JSON : {"ok":true,"data":...} ou {"ok":false,"msg":"..."}.
*/
(function () {
    var G = $.global;
    var FK = G.FK = {};
    var API = {};
    var ADJ_SOURCE_NAME = "LithFX Adjustment";

    // ------------------------------------------------------------------ utilitaires
    function trim(s) { return String(s).replace(/^\s+|\s+$/g, ""); }

    var ESC = { "\\": "\\\\", '"': '\\"', "\n": "\\n", "\r": "\\r", "\t": "\\t", "\b": "\\b", "\f": "\\f" };
    function quote(s) {
        return '"' + String(s).replace(/[\\"\x00-\x1f\u2028\u2029]/g, function (c) {
            if (ESC[c]) return ESC[c];
            var h = c.charCodeAt(0).toString(16);
            return "\\u" + ("0000" + h).slice(-4);
        }) + '"';
    }
    function toJSON(v) {
        if (v === null || v === undefined) return "null";
        var t = typeof v, i, parts = [];
        if (t === "number") return isFinite(v) ? String(v) : "null";
        if (t === "boolean") return v ? "true" : "false";
        if (t === "string") return quote(v);
        if (v instanceof Array) {
            for (i = 0; i < v.length; i++) parts.push(toJSON(v[i]));
            return "[" + parts.join(",") + "]";
        }
        for (var k in v) {
            if (!v.hasOwnProperty(k) || typeof v[k] === "function" || v[k] === undefined) continue;
            parts.push(quote(k) + ":" + toJSON(v[k]));
        }
        return "{" + parts.join(",") + "}";
    }
    function fromJSON(s) {
        if (typeof JSON !== "undefined" && JSON.parse) return JSON.parse(s);
        return eval("(" + s + ")");
    }
    function hexToRgb(h) {
        h = trim(h || "").replace(/^#/, "");
        if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
        if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
        return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255];
    }
    function rgbToHex(c) {
        function p(v) { var s = Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16); return s.length < 2 ? "0" + s : s; }
        return ("#" + p(c[0]) + p(c[1]) + p(c[2])).toUpperCase();
    }
    function has(o, k) { return o && o.hasOwnProperty(k) && o[k] !== null && o[k] !== undefined; }

    // ------------------------------------------------------------------ point d'entrée
    FK.run = function (name, argsJson) {
        try {
            var args = argsJson ? fromJSON(argsJson) : {};
            if (!API[name]) return toJSON({ ok: false, msg: "Fonction inconnue : " + name });
            var r = API[name](args || {});
            return toJSON({ ok: true, data: r === undefined ? null : r });
        } catch (e) {
            return toJSON({ ok: false, msg: (e.message || e.toString()) + (e.line ? " (ligne " + e.line + ")" : "") });
        }
    };

    // ------------------------------------------------------------------ helpers AE
    function comp() {
        var c = app.project ? app.project.activeItem : null;
        if (!(c && c instanceof CompItem)) throw new Error("Ouvre une composition d'abord.");
        return c;
    }
    function selection(c, min) {
        min = min || 1;
        var s = c.selectedLayers, out = [];
        if (s.length < min) throw new Error(min > 1 ? "Sélectionne au moins " + min + " calques." : "Sélectionne au moins un calque.");
        for (var i = 0; i < s.length; i++) out.push(s[i]);
        return out;
    }
    function undo(name, fn) {
        app.beginUndoGroup("LithFX : " + name);
        try { return fn(); } finally { app.endUndoGroup(); }
    }
    function setVal(p, v, t) { if (!p) return; if (p.numKeys > 0) p.setValueAtTime(t, v); else p.setValue(v); }
    function tg(L) { return L.property("ADBE Transform Group"); }
    function getPos(L, t) {
        var tr = tg(L), p = tr.property("ADBE Position");
        if (p.dimensionsSeparated) return [tr.property("ADBE Position_0").valueAtTime(t, false), tr.property("ADBE Position_1").valueAtTime(t, false)];
        return p.valueAtTime(t, false);
    }
    function setPos(L, x, y, t) {
        var tr = tg(L), p = tr.property("ADBE Position");
        if (p.dimensionsSeparated) {
            if (x !== null) setVal(tr.property("ADBE Position_0"), x, t);
            if (y !== null) setVal(tr.property("ADBE Position_1"), y, t);
        } else {
            var v = p.valueAtTime(t, false);
            if (x !== null) v[0] = x;
            if (y !== null) v[1] = y;
            setVal(p, v, t);
        }
    }
    function r2(n) { return Math.round(n * 100) / 100; }

    // ------------------------------------------------------------------ statut
    API.status = function (a) {
        var c = app.project ? app.project.activeItem : null;
        if (!(c && c instanceof CompItem)) return { comp: null, sel: 0, text: 0, keys: 0 };
        // version légère (quand la souris n'est pas sur le panneau) : quel calque, quel temps — sans rien lire d'autre
        if (a && a.light) {
            var sl = c.selectedLayers, tx = 0;
            for (var li = 0; li < sl.length; li++) if (sl[li] instanceof TextLayer) tx++;
            return { light: 1, comp: c.name, sel: sl.length, text: tx, time: c.time, lid: sl.length ? sl[0].index + ":" + sl[0].name : "" };
        }
        var s = c.selectedLayers, t = 0, txt = null, keys = 0, i;
        for (i = 0; i < s.length; i++) if (s[i] instanceof TextLayer) {
            t++;
            if (txt === null) { try { txt = String(s[i].property("ADBE Text Properties").property("ADBE Text Document").value.text).substr(0, 80); } catch (e) { } }
        }
        try {
            var sp = c.selectedProperties;
            for (i = 0; i < sp.length; i++) {
                var p = sp[i];
                if (p.propertyType === PropertyType.PROPERTY && p.numKeys > 0) { var sk = p.selectedKeys; if (sk) keys += sk.length; }
            }
        } catch (e) { }
        var kf = null, ln = "";
        if (s.length) {
            ln = s[0].index + ":" + s[0].name;
            try { var fxp = s[0].property("ADBE Effect Parade"); if (fxp) { ln += ":" + fxp.numProperties; for (var fi = 1; fi <= fxp.numProperties; fi++) ln += (fxp.property(fi).enabled ? "+" : "-"); } } catch (e) { }
            try { kf = {}; for (var kk in KP) { var ps = kprops(s[0], kk); kf[kk] = ps.length ? [ps[0].numKeys, keyAt(ps[0], c.time, c.frameDuration) ? 1 : 0] : [0, 0]; } } catch (e) { kf = null; }
        }
        return { comp: c.name, w: c.width, h: c.height, fps: c.frameRate, sel: s.length, text: t, txt: txt, keys: keys, time: c.time, dur: c.duration, kf: kf, ln: ln, lid: s.length ? s[0].index + ":" + s[0].name : "" };
    };

    // ------------------------------------------------------------------ propriétés
    API.readTransform = function () {
        var c = comp(), L = selection(c)[0], tr = tg(L), t = c.time, v = {};
        var ap = tr.property("ADBE Anchor Point");
        if (ap) { var a = ap.valueAtTime(t, false); v.ax = r2(a[0]); v.ay = r2(a[1]); }
        if (tr.property("ADBE Position")) { var p = getPos(L, t); v.px = r2(p[0]); v.py = r2(p[1]); }
        var sc = tr.property("ADBE Scale");
        if (sc) { var s = sc.valueAtTime(t, false); v.sx = r2(s[0]); v.sy = r2(s[1]); }
        var ro = tr.property("ADBE Rotate Z"); if (ro) v.r = r2(ro.valueAtTime(t, false));
        var op = tr.property("ADBE Opacity"); if (op) v.o = r2(op.valueAtTime(t, false));
        v.name = L.name;
        return v;
    };

    API.applyTransform = function (a) {
        var c = comp(), layers = selection(c), v = a.v || {};
        return undo("Transformations", function () {
            var t = c.time, n = 0;
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i], tr = tg(L);
                if (!tr) continue;
                var ap = tr.property("ADBE Anchor Point");
                if (ap && (has(v, "ax") || has(v, "ay"))) {
                    var av = ap.valueAtTime(t, false);
                    if (has(v, "ax")) av[0] = v.ax;
                    if (has(v, "ay")) av[1] = v.ay;
                    setVal(ap, av, t);
                }
                if (tr.property("ADBE Position") && (has(v, "px") || has(v, "py")))
                    setPos(L, has(v, "px") ? v.px : null, has(v, "py") ? v.py : null, t);
                var sc = tr.property("ADBE Scale");
                if (sc && (has(v, "sx") || has(v, "sy"))) {
                    var s = sc.valueAtTime(t, false);
                    if (has(v, "sx")) s[0] = v.sx;
                    if (has(v, "sy")) s[1] = v.sy;
                    setVal(sc, s, t);
                }
                if (has(v, "r")) setVal(tr.property("ADBE Rotate Z"), v.r, t);
                if (has(v, "o")) setVal(tr.property("ADBE Opacity"), Math.max(0, Math.min(100, v.o)), t);
                n++;
            }
            return n;
        });
    };

    // Dans les scripts d'AE, un calque texte ou de forme ne répond pas à « instanceof AVLayer »
    function isVisual(L) { return (L instanceof AVLayer) || (L instanceof TextLayer) || (L instanceof ShapeLayer); }
    // renvoie true si l'ancrage a bougé
    function centerAnchor(L, t) {
        if (!isVisual(L)) return false;
        var tr = tg(L), r = L.sourceRectAtTime(t, false);
        var ap = tr.property("ADBE Anchor Point"), a = ap.valueAtTime(t, false);
        var na = [r.left + r.width / 2, r.top + r.height / 2];
        var dx = na[0] - a[0], dy = na[1] - a[1];
        var s = tr.property("ADBE Scale").valueAtTime(t, false);
        var rot = tr.property("ADBE Rotate Z").valueAtTime(t, false) * Math.PI / 180;
        var sx = dx * s[0] / 100, sy = dy * s[1] / 100;
        var pos = getPos(L, t);
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return false;
        var nv = a.slice(); nv[0] = na[0]; nv[1] = na[1];
        setVal(ap, nv, t);
        setPos(L, pos[0] + sx * Math.cos(rot) - sy * Math.sin(rot), pos[1] + sx * Math.sin(rot) + sy * Math.cos(rot), t);
        return true;
    }
    function centerInComp(L, c, t) {
        if (!tg(L).property("ADBE Position")) return;
        var par = L.parent;
        if (par) L.parent = null;
        setPos(L, c.width / 2, c.height / 2, t);
        if (par) L.parent = par;
    }
    function resetTransform(L, c, t) {
        var tr = tg(L), ap = tr.property("ADBE Anchor Point");
        if (ap) {
            var a = ap.valueAtTime(t, false);
            if ((L instanceof TextLayer) || (L instanceof ShapeLayer) || !L.source) { a[0] = 0; a[1] = 0; }
            else { a[0] = L.source.width / 2; a[1] = L.source.height / 2; }
            if (a.length > 2) a[2] = 0;
            setVal(ap, a, t);
        }
        centerInComp(L, c, t);
        var sc = tr.property("ADBE Scale");
        if (sc) { var s = sc.valueAtTime(t, false); for (var i = 0; i < s.length; i++) s[i] = 100; setVal(sc, s, t); }
        setVal(tr.property("ADBE Rotate Z"), 0, t);
        setVal(tr.property("ADBE Opacity"), 100, t);
    }
    var TOGGLES = { threeD: "threeDLayer", motionBlur: "motionBlur", adjustment: "adjustmentLayer", shy: "shy" };

    API.quick = function (a) {
        var c = comp(), layers = selection(c), t = c.time, action = a.action;
        return undo("Action rapide", function () {
            var state = null, i, L, moved = 0;
            for (i = 0; i < layers.length; i++) {
                L = layers[i];
                if (action === "centerAnchor") { if (centerAnchor(L, t)) moved++; }
                else if (action === "centerComp") centerInComp(L, c, t);
                else if (action === "reset") resetTransform(L, c, t);
                else if (TOGGLES[action]) {
                    if (!isVisual(L)) continue;
                    var attr = TOGGLES[action];
                    if (state === null) state = !L[attr];
                    try { L[attr] = state; } catch (e) { }
                    if (state && action === "motionBlur") c.motionBlur = true;
                }
            }
            return { count: layers.length, state: state, moved: moved };
        });
    };

    // ------------------------------------------------------------------ effets
    // La liste est demandée UNE seule fois à After Effects (app.effects est reconstruite à chaque accès),
    // et renvoyée sous forme de texte compact (bien plus rapide à transmettre qu'une liste d'objets).
    API.effects = function () {
        var all = app.effects, n = all.length, lines = [];
        for (var i = 0; i < n; i++) {
            var e = all[i], cat = e.category;
            if (!cat) continue;
            lines.push(e.displayName + "\t" + e.matchName + "\t" + cat);
        }
        return { v: app.version, list: lines.join("\n") };
    };
    API.applyEffect = function (a) {
        var c = comp(), layers = selection(c);
        return undo("Effet " + a.name, function () {
            var n = 0;
            for (var i = 0; i < layers.length; i++) {
                var fx = layers[i].property("ADBE Effect Parade");
                if (fx && fx.canAddProperty(a.match)) { fx.addProperty(a.match); n++; }
            }
            if (n === 0) throw new Error("« " + a.name + " » ne peut pas être ajouté à ces calques.");
            return n;
        });
    };

    // ------------------------------------------------------------------ texte
    var JUST = ["LEFT_JUSTIFY", "CENTER_JUSTIFY", "RIGHT_JUSTIFY", "FULL_JUSTIFY_LASTLINE_LEFT"];

    API.fonts = function () {
        if (!(app.fonts && app.fonts.allFonts)) return null;
        var out = [], all = app.fonts.allFonts;
        for (var i = 0; i < all.length; i++)
            for (var j = 0; j < all[i].length; j++) {
                var f = all[i][j];
                out.push({ f: f.familyName, s: f.styleName, ps: f.postScriptName });
            }
        return out;
    };

    function textProp(L) {
        if (!(L instanceof TextLayer)) return null;
        return L.property("ADBE Text Properties").property("ADBE Text Document");
    }

    API.readText = function () {
        var c = comp(), layers = selection(c), prop = null;
        for (var i = 0; i < layers.length && !prop; i++) prop = textProp(layers[i]);
        if (!prop) throw new Error("Sélectionne un calque texte.");
        var td = prop.valueAtTime(c.time, false), s = {};
        try { s.font = td.font; } catch (e) { }
        try { s.family = td.fontFamily; s.fstyle = td.fontStyle; } catch (e) { }
        try { s.size = r2(td.fontSize); } catch (e) { }
        try { s.tracking = td.tracking; } catch (e) { }
        try { s.leading = td.autoLeading ? "auto" : r2(td.leading); } catch (e) { }
        try { for (var j = 0; j < JUST.length; j++) if (td.justification === ParagraphJustification[JUST[j]]) s.just = JUST[j]; } catch (e) { }
        try { s.fillOn = !!td.applyFill; if (td.applyFill) s.fill = rgbToHex(td.fillColor); } catch (e) { }
        try { s.strokeOn = !!td.applyStroke; if (td.applyStroke) { s.stroke = rgbToHex(td.strokeColor); s.strokeWidth = r2(td.strokeWidth); } } catch (e) { }
        try { s.content = td.text; } catch (e) { }
        return s;
    };

    function applyStyle(st, L, t, content) {
        var prop = textProp(L);
        if (!prop) return false;
        var td = prop.valueAtTime(t, false);
        if (content !== null && content !== undefined) td.text = content;
        if (has(st, "font")) td.font = st.font;
        if (has(st, "size")) td.fontSize = st.size;
        if (has(st, "tracking")) td.tracking = st.tracking;
        if (st.leading === "auto") td.autoLeading = true;
        else if (has(st, "leading")) { td.autoLeading = false; td.leading = st.leading; }
        if (has(st, "just") && ParagraphJustification[st.just]) td.justification = ParagraphJustification[st.just];
        if (st.fillOn === false) td.applyFill = false;
        else if (has(st, "fill") && hexToRgb(st.fill)) { td.applyFill = true; td.fillColor = hexToRgb(st.fill); }
        if (st.strokeOn === false) td.applyStroke = false;
        else {
            if (has(st, "stroke") && hexToRgb(st.stroke)) { td.applyStroke = true; td.strokeColor = hexToRgb(st.stroke); }
            if (has(st, "strokeWidth")) {
                if (st.strokeWidth <= 0) td.applyStroke = false;
                else { td.applyStroke = true; td.strokeWidth = st.strokeWidth; }
            }
        }
        setVal(prop, td, t);
        return true;
    }

    API.applyText = function (a) {
        var c = comp(), layers = selection(c);
        return undo("Style de texte", function () {
            var n = 0;
            for (var i = 0; i < layers.length; i++) if (applyStyle(a.style || {}, layers[i], c.time, has(a, "content") ? a.content : null)) n++;
            if (n === 0) throw new Error("Aucun calque texte dans la sélection.");
            return n;
        });
    };

    API.newText = function (a) {
        var c = comp();
        return undo("Nouveau texte", function () {
            var L = c.layers.addText(a.content ? a.content : "Texte");
            applyStyle(a.style || {}, L, c.time, null);
            return L.name;
        });
    };

    // ------------------------------------------------------------------ presets (même fichier que la version ScriptUI)
    var DATA_DIR = new Folder(Folder.userData.fsName + "/LithFX"); // nom de dossier conservé (presets existants)
    var DATA_FILE = new File(DATA_DIR.fsName + "/presets.json");
    var OLD_FILE = new File(Folder.userData.fsName + "/FlowKit/presets.json"); // reprise des presets de FlowKit

    API.loadData = function () {
        var d = { presets: [], settings: {} };
        var src = DATA_FILE.exists ? DATA_FILE : (OLD_FILE.exists ? OLD_FILE : null);
        if (src) {
            src.encoding = "UTF-8";
            src.open("r");
            var s = src.read();
            src.close();
            try {
                var o = fromJSON(s);
                if (o && o.presets) d.presets = o.presets;
                if (o && o.settings) d.settings = o.settings;
            } catch (e) { }
        }
        return d;
    };
    API.saveData = function (a) {
        if (!DATA_DIR.exists) DATA_DIR.create();
        DATA_FILE.encoding = "UTF-8";
        if (!DATA_FILE.open("w")) throw new Error("Impossible d'écrire les presets. Active « Autoriser les scripts à écrire des fichiers » dans Préférences > Scripts et expressions.");
        DATA_FILE.write(toJSON(a.data));
        DATA_FILE.close();
        return true;
    };

    var isWin = $.os.indexOf("Windows") !== -1;
    function ffxEntry(f) {
        return { name: decodeURI(f.name).replace(/\.ffx$/i, ""), path: f.fsName, folder: f.parent ? decodeURI(f.parent.name) : "" };
    }
    API.pickFfx = function () {
        var filter = isWin ? "Presets d'animation:*.ffx" : function (f) { return (f instanceof Folder) || /\.ffx$/i.test(f.name); };
        var files = File.openDialog("Choisis un ou plusieurs presets (.ffx)", filter, true);
        if (!files) return [];
        if (!(files instanceof Array)) files = [files];
        var out = [];
        for (var i = 0; i < files.length; i++) out.push(ffxEntry(files[i]));
        return out;
    };
    function collect(folder, out) {
        var items = folder.getFiles();
        for (var i = 0; i < items.length; i++) {
            if (items[i] instanceof Folder) collect(items[i], out);
            else if (/\.ffx$/i.test(items[i].name)) out.push(ffxEntry(items[i]));
        }
    }
    API.pickFfxFolder = function () {
        var dir = Folder.selectDialog("Choisis un dossier de presets (.ffx) — sous-dossiers inclus");
        if (!dir) return [];
        var out = []; collect(dir, out);
        return out;
    };
    API.applyFfx = function (a) {
        var f = new File(a.path);
        if (!f.exists) throw new Error("Fichier introuvable : " + f.fsName);
        var c = comp(), layers = selection(c);
        // applyPreset s'applique à tous les calques sélectionnés de la comp
        return undo("Preset " + a.name, function () { layers[0].applyPreset(f); return layers.length; });
    };
    API.exportData = function (a) {
        var f = File.saveDialog("Exporter les presets LithFX", isWin ? "JSON:*.json" : undefined);
        if (!f) return null;
        if (!/\.json$/i.test(f.name)) f = new File(f.fsName + ".json");
        f.encoding = "UTF-8";
        if (!f.open("w")) throw new Error("Impossible d'écrire le fichier.");
        f.write(toJSON(a.data)); f.close();
        return f.fsName;
    };
    API.importData = function () {
        var f = File.openDialog("Importer des presets LithFX", isWin ? "JSON:*.json" : undefined, false);
        if (!f) return null;
        f.encoding = "UTF-8"; f.open("r"); var s = f.read(); f.close();
        var o = fromJSON(s);
        return (o && o.presets) ? o.presets : [];
    };

    // ------------------------------------------------------------------ outils
    function adjSource(c) {
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it instanceof FootageItem && it.mainSource instanceof SolidSource && it.name === ADJ_SOURCE_NAME &&
                it.width === c.width && it.height === c.height && Math.abs(it.pixelAspect - c.pixelAspect) < 0.001) return it;
        }
        return null;
    }
    function addAdj(c, inT, outT, name) {
        var src = adjSource(c), L;
        if (src) L = c.layers.add(src);
        else L = c.layers.addSolid([1, 1, 1], ADJ_SOURCE_NAME, c.width, c.height, c.pixelAspect, Math.max(c.duration, outT - inT));
        L.name = name;
        L.adjustmentLayer = true;
        L.label = 5;
        L.startTime = inT;
        L.inPoint = inT;
        L.outPoint = outT;
        return L;
    }
    function addNullLayer(c, inT, outT, name) {
        var L = c.layers.addNull(Math.max(c.duration, outT - inT));
        L.name = name;
        L.label = 1;
        L.startTime = inT;
        L.inPoint = inT;
        L.outPoint = outT;
        return L;
    }
    // un nul prend la place du calque (position) puis devient son parent, sans le faire bouger
    function linkToNull(N, L, c, t, placeOnLayer) {
        try {
            if (placeOnLayer && L.property("ADBE Transform Group").property("ADBE Position")) {
                var par = L.parent;
                if (par) L.parent = null;
                var p = getPos(L, t);
                if (par) L.parent = par;
                setPos(N, p[0], p[1], t);
            }
        } catch (e) { }
        try { if (L.parent) N.parent = L.parent; L.parent = N; } catch (e) { }
    }
    // kind : "adj" (calque d'effets) ou "null" (objet nul) ; parent : lier les calques au nul
    API.adjust = function (a) {
        var c = comp(), layers = selection(c), isNull = a.kind === "null";
        var name = trim(a.name || "") || (isNull ? "Null" : "Adjustment");
        var make = isNull ? addNullLayer : addAdj;
        return undo(isNull ? "Objet nul" : "Calque d'effets", function () {
            var created = [], i, t = c.time;
            if (a.single) {
                var top = layers[0], inT = layers[0].inPoint, outT = layers[0].outPoint;
                for (i = 1; i < layers.length; i++) {
                    if (layers[i].index < top.index) top = layers[i];
                    if (layers[i].inPoint < inT) inT = layers[i].inPoint;
                    if (layers[i].outPoint > outT) outT = layers[i].outPoint;
                }
                var A = make(c, inT, outT, name); A.moveBefore(top); created.push(A);
                if (isNull && a.parent) for (i = 0; i < layers.length; i++) linkToNull(A, layers[i], c, t, layers.length === 1);
            } else {
                for (i = 0; i < layers.length; i++) {
                    var B = make(c, layers[i].inPoint, layers[i].outPoint, name);
                    B.moveBefore(layers[i]); created.push(B);
                    if (isNull && a.parent) linkToNull(B, layers[i], c, t, true);
                }
            }
            for (i = 0; i < layers.length; i++) layers[i].selected = false;
            for (i = 0; i < created.length; i++) created[i].selected = true;
            return created.length;
        });
    };
    API.sequence = function (a) {
        var c = comp(), layers = selection(c, 2), fr = c.frameDuration, gap = (a.gap || 0) * fr;
        if (a.order === 0) layers.sort(function (x, y) { return x.index - y.index; });
        else if (a.order === 2) layers.sort(function (x, y) { return x.inPoint - y.inPoint; });
        if (a.reverse) layers.reverse();
        return undo("Enchaîner", function () {
            var t, i;
            if (a.fromCTI) t = c.time;
            else { t = layers[0].inPoint; for (i = 1; i < layers.length; i++) if (layers[i].inPoint < t) t = layers[i].inPoint; }
            for (i = 0; i < layers.length; i++) {
                var L = layers[i], target = Math.round(t / fr) * fr, locked = L.locked;
                if (locked) L.locked = false;
                L.startTime += (target - L.inPoint);
                if (locked) L.locked = true;
                t = (a.mode === 1 ? L.inPoint : L.outPoint) + gap;
            }
            return layers.length;
        });
    };

    // ------------------------------------------------------------------ graphes (courbes de vitesse)
    function easeCount(p, k) { try { return p.keyOutTemporalEase(k).length; } catch (e) { return 1; } }
    function avgSpeeds(p, k, n) {
        var t0 = p.keyTime(k), t1 = p.keyTime(k + 1), dt = t1 - t0;
        var v0 = p.keyValue(k), v1 = p.keyValue(k + 1), out = [], d;
        if (dt <= 0) return null;
        if (!(v0 instanceof Array)) { out.push((v1 - v0) / dt); return out; }
        if (n === 1) { // propriété spatiale (position…) : vitesse = distance / durée
            var sum = 0;
            for (d = 0; d < v0.length; d++) sum += (v1[d] - v0[d]) * (v1[d] - v0[d]);
            out.push(Math.sqrt(sum) / dt);
            return out;
        }
        for (d = 0; d < n; d++) out.push(((v1[d] || 0) - (v0[d] || 0)) / dt);
        return out;
    }
    function segmentsOf(p) {
        var keys = p.selectedKeys, segs = [], j, k;
        if (!keys || !keys.length) return segs;
        if (keys.length === 1) { if (keys[0] < p.numKeys) segs.push(keys[0]); return segs; }
        for (j = 0; j < keys.length - 1; j++) for (k = keys[j]; k < keys[j + 1]; k++) segs.push(k);
        return segs;
    }
    function keyedProps(c) {
        var sp = c.selectedProperties, out = [];
        for (var i = 0; i < sp.length; i++) {
            var p = sp[i];
            if (p.propertyType !== PropertyType.PROPERTY || !p.canVaryOverTime || p.numKeys < 2) continue;
            if (p.selectedKeys && p.selectedKeys.length) out.push(p);
        }
        return out;
    }
    API.applyCurve = function (a) {
        var c = comp(), b = a.bez, props = keyedProps(c);
        if (!props.length) throw new Error("Sélectionne au moins 2 images clés dans la timeline.");
        var x1 = Math.max(0.001, Math.min(1, b[0])), y1 = b[1], x2 = Math.max(0, Math.min(0.999, b[2])), y2 = b[3];
        var outInf = Math.max(0.1, Math.min(100, x1 * 100)), inInf = Math.max(0.1, Math.min(100, (1 - x2) * 100));
        return undo("Courbe", function () {
            var count = 0;
            for (var i = 0; i < props.length; i++) {
                var p = props[i], segs = segmentsOf(p);
                for (var s = 0; s < segs.length; s++) {
                    var k = segs[s], n = easeCount(p, k), avg = avgSpeeds(p, k, n);
                    if (!avg) continue;
                    var outE = [], inE = [];
                    for (var d = 0; d < n; d++) {
                        var v = avg[d] !== undefined ? avg[d] : 0;
                        outE.push(new KeyframeEase(v * y1 / x1, outInf));
                        inE.push(new KeyframeEase(v * (1 - y2) / (1 - x2), inInf));
                    }
                    try { p.setTemporalAutoBezierAtKey(k, false); p.setTemporalAutoBezierAtKey(k + 1, false); } catch (e) { }
                    try { p.setTemporalContinuousAtKey(k, false); p.setTemporalContinuousAtKey(k + 1, false); } catch (e) { }
                    p.setInterpolationTypeAtKey(k, p.keyInInterpolationType(k), KeyframeInterpolationType.BEZIER);
                    p.setInterpolationTypeAtKey(k + 1, KeyframeInterpolationType.BEZIER, p.keyOutInterpolationType(k + 1));
                    p.setTemporalEaseAtKey(k, p.keyInTemporalEase(k), outE);
                    p.setTemporalEaseAtKey(k + 1, inE, p.keyOutTemporalEase(k + 1));
                    count++;
                }
            }
            if (!count) throw new Error("Aucun segment entre deux clés sélectionnées.");
            return count;
        });
    };
    API.readCurve = function () {
        var c = comp(), props = keyedProps(c);
        for (var i = 0; i < props.length; i++) {
            var p = props[i], segs = segmentsOf(p);
            if (!segs.length) continue;
            var k = segs[0], n = easeCount(p, k), avg = avgSpeeds(p, k, n);
            if (!avg) continue;
            for (var d = 0; d < n; d++) {
                if (Math.abs(avg[d]) < 1e-9) continue;
                var o = p.keyOutTemporalEase(k)[d], ie = p.keyInTemporalEase(k + 1)[d];
                if (p.keyOutInterpolationType(k) === KeyframeInterpolationType.LINEAR && p.keyInInterpolationType(k + 1) === KeyframeInterpolationType.LINEAR) return { bez: [0, 0, 1, 1], prop: p.name };
                var x1 = o.influence / 100, x2 = 1 - ie.influence / 100;
                var y1 = x1 * o.speed / avg[d], y2 = 1 - (1 - x2) * ie.speed / avg[d];
                return { bez: [r2(x1 * 1000) / 1000, r2(y1 * 1000) / 1000, r2(x2 * 1000) / 1000, r2(y2 * 1000) / 1000], prop: p.name };
            }
        }
        throw new Error("Sélectionne 2 images clés de valeurs différentes.");
    };

    // ------------------------------------------------------------------ animations de texte (animateur + sélecteur d'expression)
    API.applyTextAnim = function (a) {
        var c = comp(), layers = selection(c), spec = a.spec, P = spec.props || {};
        var MAP = [["o", "ADBE Text Opacity"], ["sc", "ADBE Text Scale 3D"], ["bl", "ADBE Text Blur"], ["pos", "ADBE Text Position 3D"], ["rot", "ADBE Text Rotation"]];
        var need = { o: has(P, "o"), sc: has(P, "sc"), bl: has(P, "bl"), pos: has(P, "px") || has(P, "py"), rot: has(P, "rot") };
        return undo("Animation " + spec.name, function () {
            var n = 0, warn = [];
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i];
                if (!(L instanceof TextLayer)) continue;
                var anims = L.property("ADBE Text Properties").property("ADBE Text Animators");
                var ai = anims.addProperty("ADBE Text Animator").propertyIndex;
                // AE invalide les références après chaque ajout : on repasse toujours par A()
                var A = function () { return L.property("ADBE Text Properties").property("ADBE Text Animators").property(ai); };
                A().name = "LithFX · " + spec.name;
                for (var m = 0; m < MAP.length; m++) {
                    if (!need[MAP[m][0]]) continue;
                    try { A().property("ADBE Text Animator Properties").addProperty(MAP[m][1]); } catch (e) { warn.push(MAP[m][1]); }
                }
                var sels = A().property("ADBE Text Selectors");
                for (var j = sels.numProperties; j >= 1; j--) A().property("ADBE Text Selectors").property(j).remove();
                A().property("ADBE Text Selectors").addProperty("ADBE Text Expressible Selector");
                var ap = A().property("ADBE Text Animator Properties");
                try { if (need.o) ap.property("ADBE Text Opacity").setValue(P.o); } catch (e) { }
                try { if (need.sc) ap.property("ADBE Text Scale 3D").setValue([P.sc, P.sc, 100]); } catch (e) { }
                try { if (need.bl) ap.property("ADBE Text Blur").setValue([P.bl, P.bl]); } catch (e) { }
                if (need.pos) {
                    try { ap.property("ADBE Text Position 3D").setValue([P.px || 0, P.py || 0, 0]); }
                    catch (e) { try { ap.property("ADBE Text Position 3D").setValue([P.px || 0, P.py || 0]); } catch (e2) { } }
                }
                try { if (need.rot) ap.property("ADBE Text Rotation").setValue(P.rot); } catch (e) { }
                var sel = A().property("ADBE Text Selectors").property(1);
                try { sel.property("ADBE Text Range Type2").setValue(spec.based); } catch (e) { }
                sel.property("ADBE Text Expressible Amount").expression = spec.expr;
                // les lettres s'animent depuis leur centre (et pas depuis la ligne de base)
                try { L.property("ADBE Text Properties").property("ADBE Text More Options").property("ADBE Text Anchor Point Align").setValue([0, -50]); } catch (e) { }
                n++;
            }
            if (!n) throw new Error("Aucun calque texte dans la sélection.");
            return { count: n, warn: warn };
        });
    };
    API.removeTextAnims = function () {
        var c = comp(), layers = selection(c);
        return undo("Retirer les animations", function () {
            var n = 0;
            for (var i = 0; i < layers.length; i++) {
                if (!(layers[i] instanceof TextLayer)) continue;
                var anims = layers[i].property("ADBE Text Properties").property("ADBE Text Animators");
                for (var j = anims.numProperties; j >= 1; j--) {
                    if (/^(LitFX|LithFX|FlowKit)/.test(anims.property(j).name)) { anims.property(j).remove(); n++; }
                }
            }
            return n;
        });
    };

    // ------------------------------------------------------------------ mise à jour : écrit les fichiers téléchargés
    API.writeFiles = function (a) {
        var base = new Folder(a.base);
        if (!base.exists) throw new Error("Dossier de l'extension introuvable : " + a.base);
        var files = a.files || [], tmp = [], i;
        for (i = 0; i < files.length; i++)
            if (/\.\.|^[\/\\]|:/.test(files[i].p)) throw new Error("Chemin refusé : " + files[i].p);
        // 1) tout écrire en .new (si une écriture échoue, rien n'est remplacé)
        for (i = 0; i < files.length; i++) {
            var f = new File(base.fsName + "/" + files[i].p + ".new");
            if (!f.parent.exists) f.parent.create();
            f.encoding = "UTF-8";
            f.lineFeed = "Unix";
            if (!f.open("w")) {
                for (var j = 0; j < tmp.length; j++) tmp[j].remove();
                throw new Error("Écriture impossible. Active « Autoriser les scripts à écrire des fichiers » dans Préférences > Scripts et expressions.");
            }
            var c = String(files[i].c).replace(/^\uFEFF/, "");
            if (/\.jsx$/i.test(files[i].p)) c = "\uFEFF" + c; // les .jsx gardent leur en-tête UTF-8 (accents)
            f.write(c);
            f.close();
            tmp.push(f);
        }
        // 2) remplacer les anciens fichiers
        for (i = 0; i < files.length; i++) {
            var target = new File(base.fsName + "/" + files[i].p);
            if (target.exists && !target.remove()) throw new Error("Impossible de remplacer " + files[i].p);
            if (!tmp[i].rename(files[i].p.split("/").pop())) throw new Error("Impossible de renommer " + files[i].p);
        }
        return files.length;
    };

    // ------------------------------------------------------------------ vérification de l'installation
    var PREF_SECTION = "Main Pref Section", PREF_WRITE = "Pref_SCRIPTING_FILE_NETWORK_SECURITY";
    API.checkSetup = function () {
        var pref = null, canWrite = false;
        try { pref = app.preferences.getPrefAsLong(PREF_SECTION, PREF_WRITE); } catch (e) { }
        if (pref !== 0) {
            try {
                if (!DATA_DIR.exists) DATA_DIR.create();
                var f = new File(DATA_DIR.fsName + "/.test-ecriture");
                if (f.open("w")) { f.write("ok"); f.close(); f.remove(); canWrite = true; }
            } catch (e) { }
        }
        return { canWrite: canWrite, pref: pref, os: $.os, ae: app.version, mac: $.os.indexOf("Windows") === -1 };
    };
    API.enableWrite = function () {
        app.preferences.savePrefAsLong(PREF_SECTION, PREF_WRITE, 1);
        try { app.preferences.saveToDisk(); } catch (e) { }
        try { app.preferences.reload(); } catch (e) { }
        return API.checkSetup();
    };


    // ------------------------------------------------------------------ shake (expressions)
    // Un « impact » = un instant de départ. Plusieurs impacts sur un même calque s'additionnent.
    var SHAKE_TAG = "// LithFX Shake";
    function readHits(expr) {
        var m = /var hits = \[([^\]]*)\]/.exec(expr || "");
        if (!m) return [];
        var out = [], parts = m[1].split(",");
        for (var i = 0; i < parts.length; i++) { var v = parseFloat(parts[i]); if (!isNaN(v)) out.push(v); }
        return out;
    }
    function shakeHeader(hits, a, fr) {
        return SHAKE_TAG + " — modifiable : hits = instants (s), d = durée, amp = force\n" +
            "var hits = [" + hits.join(", ") + "];\n" +
            "var d = " + a.frames + " * thisComp.frameDuration, freq = " + a.freq + ";\n";
    }
    // décroissance : très fort au début, 0 à la fin
    var ENV = "var k = 1 - t / d, env = k * k * k;\n";
    function exprMove(hits, a, fr, amp, seed, oneD) {
        return shakeHeader(hits, a, fr) +
            "var amp = " + amp + ", off = " + (oneD ? "0" : "[0, 0]") + ";\n" +
            "for (var i = 0; i < hits.length; i++) {\n" +
            "  var t = time - hits[i];\n" +
            "  if (t >= 0 && t <= d) {\n    " + ENV.replace("\n", "\n    ") +
            "seedRandom(" + seed + " + i * 13);\n" +
            (oneD
                ? "    off += wiggle(freq, amp * env) - value;\n"
                : "    var w = sub(wiggle(freq, amp * env), value);\n    off = add(off, [w[0], w[1]]);\n") +
            "  }\n}\n" +
            (oneD ? "value + off;" : "value.length > 2 ? add(value, [off[0], off[1], 0]) : add(value, off);");
    }
    function exprZoom(hits, a, fr) {
        return shakeHeader(hits, a, fr) +
            "var zoom = " + a.zoom + ", z = 0;\n" +
            "for (var i = 0; i < hits.length; i++) {\n" +
            "  var t = time - hits[i];\n" +
            "  if (t >= 0 && t <= d) { var k = 1 - t / d; z += zoom * k * k * k; }\n" +
            "}\n" +
            "mul(value, 1 + z / 100);";
    }
    function isShake(p) { try { return p && p.expression && /^\/\/ Lit(h)?FX Shake/.test(p.expression); } catch (e) { return false; } }
    function freeOrShake(p) { try { return p && p.canSetExpression && (!p.expression || isShake(p)); } catch (e) { return false; } }

    API.shake = function (a) {
        var c = comp(), layers = selection(c), fr = c.frameDuration;
        a.frames = Math.max(2, Math.round(a.frames || 12));
        a.freq = a.freq || 14;
        return undo("Shake", function () {
            var n = 0, skipped = [];
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i], tr = L.property("ADBE Transform Group");
                if (!tr || !tr.property("ADBE Position")) continue;
                var t0 = a.atLayerStart ? L.inPoint : c.time;
                t0 = Math.round(t0 / fr) * fr;
                var pos = tr.property("ADBE Position"), sep = pos.dimensionsSeparated;
                var px = sep ? tr.property("ADBE Position_0") : pos, py = sep ? tr.property("ADBE Position_1") : null;
                var sc = tr.property("ADBE Scale"), ro = tr.property("ADBE Rotate Z");
                if (!freeOrShake(px) || (sep && !freeOrShake(py))) { skipped.push(L.name); continue; }
                // instants existants + le nouveau
                var hits = readHits(px.expression), key = Math.round(t0 * 1000) / 1000, found = false;
                for (var h = 0; h < hits.length; h++) if (Math.abs(hits[h] - key) < fr / 2) found = true;
                if (!found) hits.push(key);
                hits.sort(function (x, y) { return x - y; });
                if (sep) {
                    px.expression = exprMove(hits, a, fr, a.amp, 7, true);
                    py.expression = exprMove(hits, a, fr, a.amp, 19, true);
                } else {
                    px.expression = exprMove(hits, a, fr, a.amp, 7, false);
                }
                if (sc && freeOrShake(sc)) sc.expression = a.zoom > 0 ? exprZoom(hits, a, fr) : "";
                if (ro && freeOrShake(ro)) ro.expression = a.rot > 0 ? exprMove(hits, a, fr, a.rot, 31, true) : "";
                if (a.motionBlur) { try { L.motionBlur = true; c.motionBlur = true; } catch (e) { } }
                n++;
            }
            if (!n && skipped.length) throw new Error("La position de ces calques a déjà une expression : " + skipped.join(", "));
            if (!n) throw new Error("Sélectionne un calque à secouer.");
            return { count: n, skipped: skipped };
        });
    };
    API.removeShake = function () {
        var c = comp(), layers = selection(c);
        return undo("Retirer le shake", function () {
            var n = 0, names = ["ADBE Position", "ADBE Position_0", "ADBE Position_1", "ADBE Scale", "ADBE Rotate Z"];
            for (var i = 0; i < layers.length; i++) {
                var tr = layers[i].property("ADBE Transform Group"), had = false;
                if (!tr) continue;
                for (var j = 0; j < names.length; j++) {
                    var p = tr.property(names[j]);
                    if (isShake(p)) { p.expression = ""; had = true; }
                }
                if (had) n++;
            }
            return n;
        });
    };


    // ------------------------------------------------------------------ musique : marqueurs et placement
    var MK = "♪ ";
    function isAudioLayer(L) {
        try { return L.hasAudio && L.source && L.source.mainSource && L.source.mainSource.file; } catch (e) { return false; }
    }
    // le son à analyser : le calque audio sélectionné, sinon le premier calque audio de la comp
    API.audioInfo = function () {
        var c = comp(), L = null, i, s = c.selectedLayers;
        for (i = 0; i < s.length && !L; i++) if (isAudioLayer(s[i])) L = s[i];
        for (i = 1; i <= c.numLayers && !L; i++) if (isAudioLayer(c.layer(i)) && !c.layer(i).hasVideo) L = c.layer(i);
        for (i = 1; i <= c.numLayers && !L; i++) if (isAudioLayer(c.layer(i))) L = c.layer(i);
        if (!L) throw new Error("Aucun son trouvé : importe ta musique dans la comp (ou sélectionne le calque audio).");
        var f = L.source.mainSource.file;
        if (!f.exists) throw new Error("Fichier audio introuvable sur le disque : " + f.fsName);
        return { path: f.fsName, name: L.name, index: L.index, start: L.startTime, stretch: L.stretch, inPoint: L.inPoint, outPoint: L.outPoint, fps: c.frameRate };
    };
    // ------------------------------------------------------------------ speed ramp « aller, arrêt, retour »
    // Valeurs mesurées dans mes edits : aller ×1,2 (lissage 39 %), arrêt (74 % / 33 %), retour ≈ 22 % du clip à ×−4 (26 %).
    // Calcul pur (testable) : n = durée du clip en images, s0 = temps source au début du clip.
    function rampPlan(o) {
        var n = Math.round(o.n), fps = o.fps;
        if (n <= o.minFrames) return { skip: "trop court (" + n + " images)" };
        var rw = Math.max(2, Math.round(n * o.rwPct / 100));
        if (rw > n - 3) rw = Math.max(1, n - 3);
        var fw = n - rw, tf = fw / fps, tr = rw / fps;
        var room = o.srcDur - 1 / Math.max(fps, o.srcFps || fps) - o.s0;
        var fwDist = o.fwSpeed * tf;
        if (fwDist > room) fwDist = room;
        if (fwDist < tf * 0.15) return { skip: "plus assez de vidéo après ce point (allonge le clip source ou recule son début)" };
        var s2 = o.s0 + fwDist, rwDist = Math.min(o.rwSpeed * tr, s2);
        var s3 = s2 - rwDist, vF = fwDist / tf, vR = -rwDist / tr;
        return { fw: fw, rw: rw, keys: [
            { f: 0,  v: o.s0, inI: "lin", outI: "bez", inE: [vF, 16.667], outE: [vF * 1.515, 39] },
            { f: fw, v: s2,   inI: "bez", outI: "bez", inE: [0, 74], outE: [0, 33] },
            { f: n,  v: s3,   inI: "bez", outI: "lin", inE: [vR * 0.78, 26], outE: [vR, 16.667] }
        ] };
    }
    API.rampPlan = function (a) { return rampPlan(a); };
    // pose le ramp sur un calque ; renvoie "" ou la raison pour laquelle il est ignoré
    var RAMP_IT = null;
    function rampLayer(L, a, fps) {
        if (!RAMP_IT) RAMP_IT = { lin: KeyframeInterpolationType.LINEAR, bez: KeyframeInterpolationType.BEZIER };
        if (!(L instanceof AVLayer) || !L.source || !L.hasVideo) return "pas un clip vidéo";
        if (L.source instanceof FootageItem && L.source.mainSource && L.source.mainSource.isStill) return "image fixe";
        if (!L.canSetTimeRemapEnabled) return "Time Remap impossible sur ce calque";
        if (Math.abs(L.stretch - 100) > 0.01) return "étirement à " + Math.round(L.stretch) + " % (remets-le à 100 %)";
        var I = L.inPoint, O = L.outPoint, p = L.property("ADBE Time Remapping"), s0;
        if (L.timeRemapEnabled) s0 = p.valueAtTime(I, false);
        else { try { s0 = L.sourceTime(I); } catch (e) { s0 = I - L.startTime; } }
        var srcFps = 0; try { srcFps = L.source.frameRate; } catch (e) { }
        var plan = rampPlan({ n: (O - I) * fps, fps: fps, s0: s0, srcDur: L.source.duration, srcFps: srcFps,
                              fwSpeed: a.fwSpeed, rwPct: a.rwPct, rwSpeed: a.rwSpeed, minFrames: a.minFrames });
        if (plan.skip) return plan.skip;
        if (!L.timeRemapEnabled) L.timeRemapEnabled = true;
        p = L.property("ADBE Time Remapping");
        // nouvelles clés d'abord, anciennes retirées ensuite : dans AE, supprimer la dernière clé du Time Remap le désactive
        var idx = [], k, j2, old = [], keep;
        for (k = 1; k <= p.numKeys; k++) old.push(p.keyTime(k));
        for (k = 0; k < plan.keys.length; k++) p.setValueAtTime(I + plan.keys[k].f / fps, plan.keys[k].v);
        for (k = old.length - 1; k >= 0; k--) {
            keep = false;
            for (j2 = 0; j2 < plan.keys.length; j2++) if (Math.abs(I + plan.keys[j2].f / fps - old[k]) < 1e-6) keep = true;
            if (keep) continue;
            j2 = p.nearestKeyIndex(old[k]);
            if (Math.abs(p.keyTime(j2) - old[k]) < 1e-6) p.removeKey(j2);
        }
        for (k = 0; k < plan.keys.length; k++) idx.push(p.nearestKeyIndex(I + plan.keys[k].f / fps));
        for (k = 0; k < plan.keys.length; k++) {
            var K = plan.keys[k], j = idx[k];
            try { p.setTemporalContinuousAtKey(j, false); p.setTemporalAutoBezierAtKey(j, false); } catch (e) { }
            p.setInterpolationTypeAtKey(j, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
            p.setTemporalEaseAtKey(j, [new KeyframeEase(K.inE[0], K.inE[1])], [new KeyframeEase(K.outE[0], K.outE[1])]);
            p.setInterpolationTypeAtKey(j, RAMP_IT[K.inI], RAMP_IT[K.outI]);
        }
        if (L.outPoint !== O) L.outPoint = O;
        if (L.inPoint !== I) L.inPoint = I;
        return "";
    }
    API.speedRamp = function (a) {
        var c = comp(), layers = selection(c), fps = c.frameRate, done = 0, skipped = [];
        return undo("Speed ramp", function () {
            for (var i = 0; i < layers.length; i++) {
                var why;
                try { why = rampLayer(layers[i], a, fps); } catch (e) { why = String(e.message || e); }
                if (why) skipped.push({ name: layers[i].name, why: why }); else done++;
            }
            return { done: done, skipped: skipped };
        });
    };

    // ------------------------------------------------------------------ montage auto (avec Clip Studio)
    // Clips sélectionnés : fichier, durée et cadence de la source (pour convertir l'instant du kill du fichier
    // en temps source After Effects), plus les marqueurs de la comp.
    function srcInfo(L) {
        var o = { idx: L.index, name: L.name, id: 0 };
        try { o.id = L.id; } catch (e) { }
        if (!(L instanceof AVLayer) || !L.source || !L.hasVideo) { o.why = "pas un clip vidéo"; return o; }
        var src = L.source, ms = src.mainSource;
        if (!(src instanceof FootageItem) || !ms || !ms.file) { o.why = "pas un fichier vidéo (précomp ?)"; return o; }
        if (ms.isStill) { o.why = "image fixe"; return o; }
        o.file = ms.file.fsName; o.srcDur = src.duration; o.fps = src.frameRate;
        try { o.nativeFps = ms.nativeFrameRate; o.conformFps = ms.conformFrameRate; } catch (e) { }
        o.stretch = L.stretch; o.remap = L.timeRemapEnabled;
        if (!ms.file.exists) o.why = "fichier introuvable";
        else if (Math.abs(L.stretch - 100) > 0.01) o.why = "étirement à " + Math.round(L.stretch) + " % (remets-le à 100 %)";
        return o;
    }
    function compMarkers(c) {
        var mp = c.markerProperty, out = [], i, j;
        for (i = 1; i <= mp.numKeys; i++) out.push({ t: mp.keyTime(i), c: mp.keyValue(i).comment, comp: true });
        // marqueurs posés sur le calque de la musique (touche * pendant la lecture, calque sélectionné)
        for (i = 1; i <= c.numLayers; i++) {
            var L = c.layer(i);
            if (!isAudioLayer(L) || L.hasVideo) continue;
            var lm = L.property("ADBE Marker");
            for (j = 1; lm && j <= lm.numKeys; j++) out.push({ t: lm.keyTime(j), c: lm.keyValue(j).comment, layer: L.name });
        }
        return out;
    }
    API.autoInfo = function () {
        var c = comp(), s = c.selectedLayers, clips = [];
        for (var i = 0; i < s.length; i++) clips.push(srcInfo(s[i]));
        clips.sort(function (x, y) { return x.idx - y.idx; });
        return { fps: c.frameRate, time: c.time, dur: c.duration, markers: compMarkers(c), clips: clips };
    };
    // indicateur de temps de la comp active (piste de LithFX Auto, lu en direct ; -1 sans comp)
    API.autoTime = function () {
        var c = app.project ? app.project.activeItem : null;
        return (c instanceof CompItem) ? c.time : -1;
    };
    // musique de la comp pour la forme d'onde : le calque audio seul le plus long (pas un son de kill posé par le montage)
    API.autoMusic = function () {
        var c = comp(), L = null, best = 0, i, x;
        for (i = 1; i <= c.numLayers; i++) {
            x = c.layer(i);
            if (!isAudioLayer(x) || x.hasVideo || /^LithFX auto/.test(x.comment || "")) continue;
            if (x.outPoint - x.inPoint > best) { best = x.outPoint - x.inPoint; L = x; }
        }
        if (!L) return null;
        var f = L.source.mainSource.file;
        if (!f.exists) return null;
        return { path: f.fsName, name: L.name, start: L.startTime, stretch: L.stretch, inPoint: L.inPoint, outPoint: L.outPoint };
    };
    // « Annuler » sur l'écran de fin : le Ctrl+Z du montage (un seul groupe d'annulation)
    API.autoUndo = function () { app.executeCommand(16); return true; };
    // « Lire » sur l'écran de fin : indicateur au début du montage puis aperçu (commande Play Current Preview)
    API.autoPreview = function (a) {
        var c = comp(), id = 0, names = ["Play Current Preview", "Lire l'aper\u00E7u actuel", "Lire l\u2019aper\u00E7u actuel"], i;
        if (a && a.t !== undefined) c.time = Math.max(0, Math.min(c.duration, a.t));
        try { c.openInViewer(); } catch (e) { }
        for (i = 0; i < names.length && !id; i++) { try { id = app.findMenuCommandId(names[i]); } catch (e2) { } }
        if (id) app.executeCommand(id);
        return { played: !!id };
    };
    // coupes : remplace les marqueurs « ♪ syllabe » et « ♪ temps » (les autres ♪ — DROP, fort… — restent)
    API.autoCuts = function (a) {
        var c = comp();
        return undo("Coupes du montage auto", function () {
            var mp = c.markerProperty, i, fr = c.frameDuration, n = 0;
            for (i = mp.numKeys; i >= 1; i--) {
                var cm = mp.keyValue(i).comment;
                if (/^\u266A (syllabe|temps)( \u00B7 |$)/.test(cm)) mp.removeKey(i);
            }
            for (i = 0; i < a.cuts.length; i++) {
                var t = Math.round(a.cuts[i].t / fr) * fr;
                if (t < 0 || t > c.duration) continue;
                // « ♪ syllabe · kunai » : la catégorie que tu as écrite sur ton marqueur suit la coupe
                var mv = new MarkerValue(MK + a.cuts[i].k + (a.cuts[i].cat ? " \u00B7 " + a.cuts[i].cat : ""));
                try { mv.label = a.cuts[i].k === "syllabe" ? 13 : 16; } catch (e) { }
                mp.setValueAtTime(t, mv); n++;
            }
            return n;
        });
    };
    // items : [{idx, kill (temps source AE, s), start, end (temps comp), dup}] ; ramp : réglages ou null
    // clip venu d'un dossier trié : métrage déjà dans le projet (même fichier) ou importé dans le chutier « Montage auto »
    function footageFor(path, binName) {
        var p = app.project, f = File(path), i, it, bin = null, want = String(f.fsName).toLowerCase();
        if (!f.exists) throw new Error("fichier introuvable : " + path);
        for (i = 1; i <= p.numItems; i++) {
            it = p.item(i);
            try { if (it instanceof FootageItem && it.mainSource && it.mainSource.file && String(it.mainSource.file.fsName).toLowerCase() === want) return it; } catch (e) { }
        }
        it = p.importFile(new ImportOptions(f));
        for (i = 1; i <= p.numItems && !bin; i++) if (p.item(i) instanceof FolderItem && p.item(i).name === binName) bin = p.item(i);
        if (!bin) bin = p.items.addFolder(binName);
        it.parentFolder = bin;
        return it;
    }
    // le clip remplit exactement la comp, comme Calque > Transformer > Adapter à la comp (Ctrl+Alt+F) : étiré en
    // largeur et en hauteur, centré, rien ne déborde
    function fillComp(L, c) {
        var w = L.source.width * (L.source.pixelAspect || 1), h = L.source.height, tr = L.property("ADBE Transform Group");
        if (!w || !h) return;
        var sx = c.width * (c.pixelAspect || 1) / w * 100, sy = c.height / h * 100;
        var ps = tr.property("ADBE Scale"), pp = tr.property("ADBE Position"), pa = tr.property("ADBE Anchor Point");
        if (ps.numKeys || pp.numKeys || pa.numKeys) return; // animé par toi : on n'y touche pas
        pa.setValue([L.source.width / 2, L.source.height / 2].concat(pa.value.length > 2 ? [0] : []));
        pp.setValue([c.width / 2, c.height / 2].concat(pp.value.length > 2 ? [0] : []));
        ps.setValue([sx, sy].concat(ps.value.length > 2 ? [100] : []));
    }
    // Time Remap linéaire : instant du kill à la coupe, dernière image de la vidéo au marqueur suivant
    function slowTail(L, t0, t1, v0, v1) {
        var p = L.property("ADBE Time Remapping"), old = [], k, j;
        for (k = 1; k <= p.numKeys; k++) old.push(p.keyTime(k));
        p.setValueAtTime(t0, v0); p.setValueAtTime(t1, v1);
        for (k = old.length - 1; k >= 0; k--) {
            if (Math.abs(old[k] - t0) < 1e-6 || Math.abs(old[k] - t1) < 1e-6) continue;
            j = p.nearestKeyIndex(old[k]);
            if (Math.abs(p.keyTime(j) - old[k]) < 1e-6) p.removeKey(j);
        }
        for (k = 1; k <= p.numKeys; k++) p.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
    }
    API.pickClipFolder = function (a) {
        var start = Folder(a && a.folder ? a.folder : Folder.myDocuments.fsName);
        var f = start.selectDlg("Choisis ton dossier principal de clips (LithFX y crée flick, kunai, dash left, dash right)");
        return f ? f.fsName : "";
    };
    API.autoEdit = function (a) {
        var c = comp();
        return undo("Montage auto", function () { return editItems(c, a); });
    };
    function editItems(c, a) {
        var fps = c.frameRate, done = 0, ramped = 0, skipped = [];
        var byIdx = {}, i;
        for (i = 1; i <= c.numLayers; i++) byIdx[i] = c.layer(i);
        for (i = 0; i < a.items.length; i++) {
            var it = a.items[i], L = it.file ? null : byIdx[it.idx];
            try {
                if (it.file) {
                    L = c.layers.add(footageFor(it.file, a.bin || "Montage auto"));
                    if (L.timeRemapEnabled) L.timeRemapEnabled = false;
                    if (!it.srcFps) try { it.srcFps = L.source.frameRate; } catch (e) { }
                }
                if (!L) { skipped.push({ name: "calque " + it.idx, why: "introuvable" }); continue; }
                if (it.dup && !it.file) L = L.duplicate();
                var locked = L.locked; if (locked) L.locked = false;
                if (L.timeRemapEnabled) L.timeRemapEnabled = false;
                // le kill (première image où son entrée est dans le killfeed) tombe pile sur la coupe ;
                // un quart d'image source de marge pour ne pas afficher l'image d'avant
                var eps = 0.25 / Math.max(fps, it.srcFps || fps);
                // dans AE, changer le point d'entrée décale aussi la sortie (durée gardée) : entrée d'abord, sortie en dernier
                L.startTime = it.start - it.kill - eps;
                // pas assez de vidéo jusqu'au marqueur suivant : Time Remap avant d'allonger (sinon AE coupe le
                // calque à la fin de sa vidéo), la fin est ralentie par le ramp ou, sans ramp, en vitesse constante
                var srcEnd = L.startTime + L.source.duration, stretch = it.end > srcEnd - 1e-6;
                if (stretch) L.timeRemapEnabled = true;
                L.inPoint = it.start;
                L.outPoint = it.end;
                if (a.fill) fillComp(L, c);
                if (stretch && !a.ramp) slowTail(L, it.start, it.end, it.kill + eps, L.source.duration - 1 / Math.max(fps, it.srcFps || fps));
                tagLayer(L, "clip", it.key || a.key || "");
                done++;
                if (a.ramp) {
                    var why = rampLayer(L, a.ramp, fps);
                    if (why) skipped.push({ name: L.name, why: "speed ramp : " + why }); else ramped++;
                }
                if (locked) L.locked = true;
            } catch (e) { skipped.push({ name: L ? L.name : "?", why: String(e.message || e) }); }
        }
        return { done: done, ramped: ramped, skipped: skipped };
    }

    // ------------------------------------------------------------------ montage auto : habillage (impacts, sons, paroles, finitions)
    // Chaque calque créé par le montage auto porte un commentaire « LithFX auto · <sorte> · <catégorie> » : on les
    // retrouve pour habiller les plans, et on remplace l'habillage précédent au lieu de l'empiler.
    var AUTO_TAG = "LithFX auto";
    function tagLayer(L, kind, key) { try { L.comment = AUTO_TAG + " \u00B7 " + kind + (key ? " \u00B7 " + key : ""); } catch (e) { } }
    function tagOf(L) {
        var m; try { m = /^LithFX auto \u00B7 ([^\u00B7]+?)(?: \u00B7 (.*))?$/.exec(L.comment || ""); } catch (e) { m = null; }
        return m ? { kind: m[1], key: m[2] || "" } : null;
    }
    function autoLayers(c, kind) {
        var out = [], i, t;
        for (i = 1; i <= c.numLayers; i++) { t = tagOf(c.layer(i)); if (t && (!kind || t.kind === kind)) out.push(c.layer(i)); }
        return out;
    }
    function removeAuto(c, kinds) {
        var n = 0, i, t, k;
        for (i = c.numLayers; i >= 1; i--) {
            t = tagOf(c.layer(i)); if (!t) continue;
            for (k = 0; k < kinds.length; k++) if (kinds[k] === t.kind) { var L = c.layer(i); if (L.locked) L.locked = false; L.remove(); n++; break; }
        }
        return n;
    }
    // les plans à habiller : les clips du montage auto, sinon les calques sélectionnés (montage fait à la main)
    function autoPlans(c) {
        var ls = autoLayers(c, "clip"), out = [], i;
        if (!ls.length) { var s = c.selectedLayers; for (i = 0; i < s.length; i++) if (s[i].hasVideo) ls.push(s[i]); }
        for (i = 0; i < ls.length; i++) { var t = tagOf(ls[i]); out.push({ L: ls[i], start: ls[i].inPoint, end: ls[i].outPoint, key: t ? t.key : "" }); }
        out.sort(function (x, y) { return x.start - y.start; });
        if (!out.length) throw new Error("Aucun plan : lance le montage auto, ou sélectionne tes clips.");
        return out;
    }
    var FX_OK = null;
    function hasFx(m) {
        if (!FX_OK) { FX_OK = {}; try { var E = app.effects; for (var i = 0; i < E.length; i++) FX_OK[E[i].matchName] = true; } catch (e) { } }
        return !!FX_OK[m];
    }
    function easeKey(p, k, inInf, outInf) {
        for (var n = 1; n <= 3; n++) {
            var ei = [], eo = [];
            for (var d = 0; d < n; d++) { ei.push(new KeyframeEase(0, Math.max(0.1, inInf))); eo.push(new KeyframeEase(0, Math.max(0.1, outInf))); }
            try { p.setTemporalEaseAtKey(k, ei, eo); return; } catch (e) { }
        }
    }
    // clés : [[t, v, influence entrée, influence sortie], …] ; sans influence = linéaire
    function setKeys(p, keys) {
        var i, k;
        for (i = 0; i < keys.length; i++) p.setValueAtTime(keys[i][0], keys[i][1]);
        for (i = 0; i < keys.length; i++) {
            k = p.nearestKeyIndex(keys[i][0]);
            if (keys[i][2] === undefined) { try { p.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR); } catch (e) { } }
            else easeKey(p, k, keys[i][2], keys[i][3]);
        }
    }
    function fx(L, match, name) { var e = L.property("ADBE Effect Parade").addProperty(match); if (name) try { e.name = name; } catch (x) { } return e; }
    // Recette mesurée sur mes edits (ANALYSE-EDITS §4). Valeurs par plan : début s, fin e (temps comp).
    //  arrivée : Warp (style 12, axe horizontal) courbure −50 → 0 et Z Dist 0,9 → 1 en 19 images (lissage 13 / 87 %)
    //  coupe   : vers la fin, échelle hauteur 100 → 113 et courbure 0 → −70 jusqu'à la dernière image
    //  flash   : luminosité 3,24 → 1 en 25 images au début ; rotation 0 / 1 / 0 / −1 / 0 sur 12 images
    function impactPlan(s, e, fr, o) {
        var D = e - s, P = {}, arr = Math.min(19 * fr, D / 2), cut = Math.min(10 * fr, D / 2), fl = Math.min(25 * fr, D), wg = Math.min(12 * fr, D);
        var last = Math.max(s + fr, e - fr);
        P.bend = []; P.zdist = []; P.scaleH = []; P.bright = []; P.rot = [];
        if (o.arrive) { P.bend.push([s, -50, 13, 13], [s + arr, 0, 87, 87]); P.zdist.push([s, 0.9, 13, 13], [s + arr, 1, 87, 87]); }
        if (o.cut && last - cut > s + 1e-6) { P.bend.push([last - cut, 0, 33, 33], [last, -70, 80, 80]); P.scaleH.push([last - cut, 100, 33, 33], [last, 113, 80, 80]); }
        // pic sur la coupe puis retombée rapide (poignée courte au départ, longue à l'arrivée)
        if (o.flash) P.bright.push([s, o.flashPeak || 3.24, 33, 5], [s + fl, 1, 90, 33]);
        if (o.wiggle && wg >= 4 * fr) P.rot.push([s, 0], [s + wg / 4, 1], [s + wg / 2, 0], [s + 3 * wg / 4, -1], [s + wg, 0]);
        return P;
    }
    function mapKeys(keys, f) { var o = []; for (var i = 0; i < keys.length; i++) o.push([keys[i][0], f(keys[i][1]), keys[i][2], keys[i][3]]); return o; }
    var adjSrc = null;
    function adjLayer(c, name, s, e, above) {
        var L;
        try { L = adjSrc ? c.layers.add(adjSrc) : null; } catch (x) { L = null; }
        if (!L) { L = c.layers.addSolid([1, 1, 1], name, c.width, c.height, c.pixelAspect || 1, c.duration); adjSrc = L.source; }
        L.name = name; L.adjustmentLayer = true;
        L.startTime = 0; L.inPoint = s; L.outPoint = e;
        if (above) try { L.moveBefore(above); } catch (x) { }
        return L;
    }
    function doImpacts(c, a) {
        var plans = autoPlans(c), fr = c.frameDuration, sap = a.sapphire !== false && hasFx("S_BlurMoCurves"), n = 0, shaken = 0, i;
        removeAuto(c, ["impact"]); adjSrc = null;
        var only = a.keys || null; // catégories à habiller (null = toutes)
        for (i = 0; i < plans.length; i++) {
            var pl = plans[i], inKeys = !only || only.indexOf(pl.key || "") >= 0;
            var shake = !!a.shake && ((a.shakeKeys && a.shakeKeys.indexOf(pl.key || "") >= 0) || (pl.end - pl.start) <= (a.shortFrames || 13) * fr + 1e-6);
            if (!inKeys && !shake) continue;
            var P = impactPlan(pl.start, pl.end, fr, inKeys ? a : {});
            var L = adjLayer(c, "Impact " + (i + 1), pl.start, pl.end, pl.L);
            if (P.bend.length) { var w = fx(L, "ADBE WRPMESH", "Impact · Warp"); w.property("ADBE WRPMESH-0001").setValue(12); w.property("ADBE WRPMESH-0002").setValue(1); setKeys(w.property("ADBE WRPMESH-0003"), P.bend); }
            if (sap && (P.zdist.length || P.bright.length || P.rot.length)) {
                var b = fx(L, "S_BlurMoCurves", "Impact · BlurMoCurves");
                if (P.zdist.length) setKeys(b.property("S_BlurMoCurves-0051"), P.zdist);
                if (P.bright.length) setKeys(b.property("S_BlurMoCurves-0058"), P.bright);
                if (P.rot.length) setKeys(b.property("S_BlurMoCurves-0052"), P.rot);
            } else if (P.zdist.length || P.bright.length || P.rot.length) {
                // sans Sapphire : Transform (zoom qui se pose + flou de mouvement) et Exposition (flash)
                if (P.zdist.length || P.rot.length) {
                    var t1 = fx(L, "ADBE Geometry2", "Impact · Arrivée");
                    if (P.zdist.length) setKeys(t1.property("ADBE Geometry2-0003"), mapKeys(P.zdist, function (v) { return 100 / v; }));
                    if (P.rot.length) setKeys(t1.property("ADBE Geometry2-0007"), P.rot);
                    t1.property("ADBE Geometry2-0009").setValue(0); t1.property("ADBE Geometry2-0010").setValue(180);
                }
                if (P.bright.length) { var ex = fx(L, "ADBE Exposure2", "Impact · Flash"); setKeys(ex.property("ADBE Exposure2-0003"), mapKeys(P.bright, function (v) { return Math.log(v) / Math.LN2; })); }
            }
            if (P.scaleH.length) { var t2 = fx(L, "ADBE Geometry2", "Impact · Coupe"); t2.property("ADBE Geometry2-0011").setValue(0); setKeys(t2.property("ADBE Geometry2-0003"), P.scaleH); }
            if (shake) {
                var sh = fx(L, "ADBE Geometry2", "Impact · Shake"), A = { frames: a.shakeFrames || 12, freq: a.shakeFreq || 14, amp: a.shakeAmp || 40, rot: a.shakeRot || 2, zoom: a.shakeZoom || 10 };
                sh.property("ADBE Geometry2-0002").expression = exprMove([Math.round(pl.start * 1000) / 1000], A, fr, A.amp, 7 + i, false);
                if (A.zoom > 0) sh.property("ADBE Geometry2-0003").expression = exprZoom([Math.round(pl.start * 1000) / 1000], A, fr);
                if (A.rot > 0) sh.property("ADBE Geometry2-0007").expression = exprMove([Math.round(pl.start * 1000) / 1000], A, fr, A.rot, 31 + i, true);
                sh.property("ADBE Geometry2-0009").setValue(0); sh.property("ADBE Geometry2-0010").setValue(180);
                shaken++;
            }
            tagLayer(L, "impact", pl.key); n++;
        }
        return { impacts: n, shakes: shaken, sapphire: sap };
    }
    // un son de kill par plan, posé pile sur la coupe ; son choisi par catégorie, sinon le son par défaut
    function doSounds(c, a) {
        var plans = autoPlans(c), n = 0, i, miss = {};
        removeAuto(c, ["son"]);
        for (i = 0; i < plans.length; i++) {
            var f = (a.byKey && a.byKey[plans[i].key]) || a.file;
            if (!f) continue;
            if (!File(f).exists) { miss[f] = 1; continue; }
            var L = c.layers.add(footageFor(f, "Montage auto \u00B7 sons"));
            // l'attaque du son (début réel dans le mp3, mesuré par le panneau) tombe sur la coupe
            var lead = (a.lead && a.lead[f]) || 0;
            L.startTime = plans[i].start - (a.offset || 0) * c.frameDuration - lead;
            // le son s'arrête avec le plan : sinon les kills 2 à 5 du mp3 continuent derrière
            if (a.cut !== false) try { L.outPoint = Math.min(plans[i].end, L.startTime + L.source.duration); } catch (e) { }
            try { L.moveToEnd(); } catch (e) { }
            tagLayer(L, "son", plans[i].key); n++;
        }
        var m = []; for (var k in miss) m.push(k);
        return { sounds: n, missing: m };
    }
    // paroles : un mot (ou une ligne) par plan, calé sur le plan ; Bevel Alpha + Glow, mode Addition,
    // échelle 100 → 150 et opacité 100 → 0 sur toute la durée du plan
    function doTexts(c, a) {
        var plans = autoPlans(c), words = a.words || [], n = 0, i;
        removeAuto(c, ["texte"]);
        for (i = 0; i < plans.length && i < words.length; i++) {
            var w = String(words[i]); if (!w) continue;
            var pl = plans[i], L = c.layers.addText(w), td = L.property("ADBE Text Properties").property("ADBE Text Document"), d = td.value;
            d.fontSize = a.size || 150; d.fillColor = [1, 1, 1]; d.applyFill = true; d.applyStroke = false;
            try { d.justification = ParagraphJustification.CENTER_JUSTIFY; } catch (e) { }
            if (a.font) try { d.font = a.font; } catch (e) { }
            if (a.caps) d.text = w.toUpperCase();
            td.setValue(d);
            L.startTime = 0; L.inPoint = pl.start; L.outPoint = pl.end;
            var tr = L.property("ADBE Transform Group");
            try { var r = L.sourceRectAtTime(pl.start, false); tr.property("ADBE Anchor Point").setValue([r.left + r.width / 2, r.top + r.height / 2]); } catch (e) { }
            tr.property("ADBE Position").setValue([c.width / 2, c.height / 2]);
            setKeys(tr.property("ADBE Scale"), [[pl.start, [100, 100]], [pl.end, [150, 150]]]);
            setKeys(tr.property("ADBE Opacity"), [[pl.start, 100], [pl.end, 0]]);
            if (hasFx("ADBE Bevel Alpha")) { var bv = fx(L, "ADBE Bevel Alpha"); bv.property("ADBE Bevel Alpha-0001").setValue(4); bv.property("ADBE Bevel Alpha-0004").setValue(0.5); }
            if (hasFx("ADBE Glo2")) { var gl = fx(L, "ADBE Glo2"); gl.property("ADBE Glo2-0002").setValue(153); gl.property("ADBE Glo2-0003").setValue(85); gl.property("ADBE Glo2-0004").setValue(1); }
            try { L.blendingMode = BlendingMode.ADD; } catch (e) { }
            try { L.moveBefore(pl.L); } catch (e) { }
            tagLayer(L, "texte", pl.key); n++;
        }
        return { texts: n };
    }
    // finitions : flash blanc (1re coupe et/ou ♪ DROP), zoom de fin 135 → 100 sur le dernier plan, fondu au noir,
    // zone de travail sur le montage
    function doFinish(c, a) {
        var plans = autoPlans(c), fr = c.frameDuration, out = { flashes: 0, zoom: false, fade: false }, i;
        removeAuto(c, ["fin"]);
        var first = plans[0], last = plans[plans.length - 1], times = [];
        if (a.flashFirst) times.push(first.start);
        if (a.flashDrops) {
            var mp = c.markerProperty;
            for (i = 1; i <= mp.numKeys; i++) if (/^\u266A DROP/.test(mp.keyValue(i).comment)) times.push(mp.keyTime(i));
        }
        for (i = 0; i < times.length; i++) {
            var dup = false; for (var j = 0; j < i; j++) if (Math.abs(times[j] - times[i]) < fr / 2) dup = true;
            if (dup) continue;
            var t = Math.round(times[i] / fr) * fr, W = c.layers.addSolid([1, 1, 1], "Flash blanc", c.width, c.height, c.pixelAspect || 1, c.duration);
            W.startTime = 0; W.inPoint = t; W.outPoint = Math.min(c.duration, t + (a.flashFrames || 18) * fr);
            setKeys(W.property("ADBE Transform Group").property("ADBE Opacity"), [[t, 100, 33, 33], [W.outPoint - fr, 0, 70, 70]]);
            tagLayer(W, "fin", "flash"); out.flashes++;
        }
        if (a.endZoom) {
            var Z = adjLayer(c, "Zoom de fin", last.start, last.end, null), zt = fx(Z, "ADBE Geometry2", "Fin · Zoom");
            setKeys(zt.property("ADBE Geometry2-0003"), [[last.start, 135, 33, 33], [last.end - fr, 100, 80, 80]]);
            Z.moveToBeginning(); tagLayer(Z, "fin", "zoom"); out.zoom = true;
        }
        if (a.fade) {
            var f0 = Math.max(last.start, last.end - (a.fadeFrames || 10) * fr), B = c.layers.addSolid([0, 0, 0], "Fondu au noir", c.width, c.height, c.pixelAspect || 1, c.duration);
            B.startTime = 0; B.inPoint = f0; B.outPoint = last.end;
            setKeys(B.property("ADBE Transform Group").property("ADBE Opacity"), [[f0, 0], [last.end - fr, 100]]);
            B.moveToBeginning(); tagLayer(B, "fin", "noir"); out.fade = true;
        }
        if (a.workArea) { c.workAreaStart = Math.max(0, first.start - 0.2); c.workAreaDuration = Math.min(c.duration - c.workAreaStart, last.end - c.workAreaStart + 0.2); }
        return out;
    }
    API.autoImpacts = function (a) { var c = comp(); return undo("Impacts du montage auto", function () { return doImpacts(c, a); }); };
    API.autoSounds = function (a) { var c = comp(); return undo("Sons de kill", function () { return doSounds(c, a); }); };
    API.autoTexts = function (a) { var c = comp(); return undo("Paroles", function () { return doTexts(c, a); }); };
    API.autoFinish = function (a) { var c = comp(); return undo("Finitions", function () { return doFinish(c, a); }); };
    // tout le montage en une fois, un seul Ctrl+Z ; replace : retire d'abord le montage auto précédent de cette comp
    API.autoBuild = function (a) {
        var c = comp();
        return undo("Montage complet", function () {
            var r = { removed: 0 };
            if (a.replace) r.removed = removeAuto(c, ["clip", "impact", "son", "texte", "fin"]);
            r.edit = editItems(c, a);
            if (!r.edit.done) return r;
            if (a.impacts) r.impacts = doImpacts(c, a.impacts);
            if (a.sounds) r.sounds = doSounds(c, a.sounds);
            if (a.texts && a.texts.words && a.texts.words.length) r.texts = doTexts(c, a.texts);
            if (a.finish) r.finish = doFinish(c, a.finish);
            return r;
        });
    };
    API.autoClear = function (a) { var c = comp(); return undo("Retirer le montage auto", function () { return removeAuto(c, a.kinds || ["clip", "impact", "son", "texte", "fin"]); }); };
    API.autoState = function () {
        var c = null; try { c = comp(); } catch (e) { }
        var o = { sapphire: hasFx("S_BlurMoCurves"), comp: c ? c.name : "", n: {} };
        if (c) for (var i = 1; i <= c.numLayers; i++) { var t = tagOf(c.layer(i)); if (t) o.n[t.kind] = (o.n[t.kind] || 0) + 1; }
        return o;
    };
    // change la catégorie d'une coupe (« ♪ syllabe · kunai ») depuis le panneau
    API.autoSetCut = function (a) {
        var c = comp(), mp = c.markerProperty, fr = c.frameDuration;
        return undo("Catégorie de la coupe", function () {
            for (var i = 1; i <= mp.numKeys; i++) {
                if (Math.abs(mp.keyTime(i) - a.t) > fr / 2) continue;
                var mv = mp.keyValue(i), m = /^(\u266A (?:syllabe|temps))/.exec(mv.comment);
                if (!m) continue;
                var nv = new MarkerValue(m[1] + (a.key ? " \u00B7 " + a.key : ""));
                try { nv.label = mv.label; } catch (e) { }
                mp.removeKey(i); mp.setValueAtTime(a.t, nv);
                return true;
            }
            throw new Error("Coupe introuvable à " + a.t.toFixed(2) + " s");
        });
    };
    // bouton du panneau : un marqueur nommé (kunai, dash right…) à l'indicateur de temps, sans raccourci ni renommage.
    // Si les coupes sont déjà préparées, il devient directement une coupe « ♪ syllabe · kunai ».
    API.autoAddMark = function (a) {
        var c = comp(), mp = c.markerProperty, fr = c.frameDuration, t = Math.round(c.time / fr) * fr, cuts = false, i;
        for (i = 1; i <= mp.numKeys; i++) if (/^\u266A syllabe( \u00B7 |$)/.test(mp.keyValue(i).comment)) { cuts = true; break; }
        return undo("Marqueur " + (a.key || ""), function () {
            var mv = new MarkerValue(cuts ? MK + "syllabe" + (a.key ? " \u00B7 " + a.key : "") : (a.key || ""));
            try { mv.label = cuts ? 13 : 9; } catch (e) { }
            for (i = mp.numKeys; i >= 1; i--) if (Math.abs(mp.keyTime(i) - t) < fr / 2) mp.removeKey(i);
            mp.setValueAtTime(t, mv);
            return { t: t, cut: cuts };
        });
    };
    API.pickFile = function (a) {
        var f = File.openDialog(a && a.title ? a.title : "Choisis un fichier", a && a.filter ? a.filter : "*.*");
        return f ? f.fsName : "";
    };

    // ------------------------------------------------------------------ dev : structure d'un montage (JSON) pour l'analyse
    function r3(v) { if (typeof v === "number") return Math.round(v * 1000) / 1000; if (v instanceof Array) { var o = []; for (var i = 0; i < v.length; i++) o.push(r3(v[i])); return o; } return v; }
    var INTERP = {}; try { INTERP[KeyframeInterpolationType.LINEAR] = "lin"; INTERP[KeyframeInterpolationType.BEZIER] = "bez"; INTERP[KeyframeInterpolationType.HOLD] = "hold"; } catch (e) { }
    function propVal(p, t) {
        try { var v = t === undefined ? p.value : p.valueAtTime(t, true); if (typeof v === "number" || v instanceof Array) return r3(v); if (typeof v === "boolean") return v; if (v && v.text !== undefined) return String(v.text); } catch (e) { }
        return undefined;
    }
    function dumpKeys(p) {
        var out = [];
        for (var k = 1; k <= p.numKeys && k <= 400; k++) {
            var o = { t: r3(p.keyTime(k)), v: r3(p.keyValue(k)) };
            try {
                o.i = INTERP[p.keyInInterpolationType(k)] + "/" + INTERP[p.keyOutInterpolationType(k)];
                var ei = p.keyInTemporalEase(k)[0], eo = p.keyOutTemporalEase(k)[0];
                o.ei = [r3(ei.speed), r3(ei.influence)]; o.eo = [r3(eo.speed), r3(eo.influence)];
            } catch (e) { }
            if (typeof o.v !== "number" && !(o.v instanceof Array)) { try { o.v = String(p.keyValue(k).text); } catch (e2) { o.v = null; } }
            out.push(o);
        }
        return out;
    }
    // propriétés animées, avec expression, ou (pour les effets) toutes les valeurs simples
    function dumpProps(g, all, depth, out, prefix) {
        if (depth > 6) return;
        for (var i = 1; i <= g.numProperties; i++) {
            var p; try { p = g.property(i); } catch (e) { continue; }
            if (!p) continue;
            var name = prefix + p.name;
            if (p.propertyType === PropertyType.PROPERTY) {
                var hasK = false, hasE = false;
                try { hasK = p.numKeys > 0; } catch (e) { }
                try { hasE = p.canSetExpression && p.expressionEnabled && p.expression !== ""; } catch (e) { }
                if (!(hasK || hasE || all)) continue;
                var o = { n: name, m: p.matchName };
                if (hasK) o.k = dumpKeys(p); else { var v = propVal(p); if (v === undefined) continue; o.v = v; }
                if (hasE) o.x = String(p.expression).substr(0, 1500);
                out.push(o);
            } else {
                var on = true; try { if (p.canSetEnabled && !p.enabled) on = false; } catch (e) { }
                if (on) dumpProps(p, all, depth + 1, out, name + " > ");
            }
        }
    }
    function layerType(L) {
        if (L instanceof TextLayer) return "text"; if (L instanceof ShapeLayer) return "shape";
        if (L instanceof CameraLayer) return "camera"; if (L instanceof LightLayer) return "light";
        if (L.nullLayer) return "null"; if (L.adjustmentLayer) return "adjust";
        if (L.source instanceof CompItem) return "precomp";
        if (L.source && L.source.mainSource instanceof SolidSource) return "solid";
        if (L.hasVideo) return "footage"; if (L.hasAudio) return "audio"; return "other";
    }
    function dumpComp(c, seen, depth) {
        var o = { name: c.name, id: c.id, w: c.width, h: c.height, fps: r3(c.frameRate), dur: r3(c.duration), wa: [r3(c.workAreaStart), r3(c.workAreaDuration)], markers: [], layers: [] };
        if (seen[c.id]) { o.ref = true; delete o.layers; delete o.markers; return o; }
        seen[c.id] = true;
        var mp = c.markerProperty;
        for (var m = 1; m <= mp.numKeys; m++) o.markers.push({ t: r3(mp.keyTime(m)), c: mp.keyValue(m).comment, d: r3(mp.keyValue(m).duration) });
        for (var i = 1; i <= c.numLayers; i++) {
            var L = c.layer(i), d = { i: i, name: L.name, type: layerType(L), "in": r3(L.inPoint), out: r3(L.outPoint), start: r3(L.startTime) };
            try { d.stretch = r3(L.stretch); } catch (e) { }
            try { d.on = L.enabled; if (L.hasAudio) d.audio = L.audioEnabled; } catch (e) { }
            if (L.parent) d.parent = L.parent.index;
            try { if (L.isTrackMatte) d.isMatte = true; if (L.hasTrackMatte) { d.matte = String(L.trackMatteType); try { if (L.trackMatteLayer) d.matteLayer = L.trackMatteLayer.index; } catch (e) { } } } catch (e) { }
            try { if (L.blendingMode !== BlendingMode.NORMAL) d.blend = String(L.blendingMode); if (L.threeDLayer) d.threeD = true; if (L.motionBlur) d.mb = true; if (L.frameBlendingType !== FrameBlendingType.NO_FRAME_BLEND) d.frameBlend = String(L.frameBlendingType); } catch (e) { }
            if (L.source) {
                d.src = { name: L.source.name, dur: r3(L.source.duration) };
                try { if (L.source.mainSource && L.source.mainSource.file) d.src.file = decodeURI(L.source.mainSource.file.name); } catch (e) { }
                try { if (L.source.frameRate) d.src.fps = r3(L.source.frameRate); } catch (e) { }
                try { if (L.source.footageMissing) d.src.missing = true; } catch (e) { }
            }
            if (L instanceof TextLayer) { try { d.text = String(L.property("ADBE Text Properties").property("ADBE Text Document").value.text).substr(0, 300); } catch (e) { } }
            try { if (L.timeRemapEnabled) d.timeRemap = dumpKeys(L.property("ADBE Time Remapping")); } catch (e) { }
            var tf = []; try { dumpProps(L.property("ADBE Transform Group"), false, 0, tf, ""); } catch (e) { }
            if (tf.length) d.transform = tf;
            var fx = L.property("ADBE Effect Parade");
            if (fx && fx.numProperties) {
                d.effects = [];
                for (var e = 1; e <= fx.numProperties; e++) {
                    var ef = fx.property(e), props = [];
                    dumpProps(ef, true, 0, props, "");
                    d.effects.push({ name: ef.name, m: ef.matchName, on: ef.enabled, p: props });
                }
            }
            if (L instanceof TextLayer) { var an = []; try { dumpProps(L.property("ADBE Text Properties").property("ADBE Text Animators"), false, 0, an, ""); } catch (e) { } if (an.length) d.textAnim = an; }
            if (L.source instanceof CompItem && depth < 4) d.comp = dumpComp(L.source, seen, depth + 1);
            o.layers.push(d);
        }
        return o;
    }
    API.dumpStructure = function () {
        var c = app.project.activeItem;
        if (!(c instanceof CompItem)) throw new Error("Ouvre la comp de ton edit.");
        var data = { lithfx: FK.version, ae: app.version, date: new Date().toString(), project: app.project.file ? decodeURI(app.project.file.name) : "", comp: dumpComp(c, {}, 0) };
        var start = app.project.file ? app.project.file.parent.fsName : Folder.desktop.fsName;
        var f = new File(start + "/" + c.name.replace(/[\\\/:*?"<>|]/g, "_") + "_structure.json").saveDlg("Enregistrer la structure du montage", isWin ? "JSON:*.json" : undefined);
        if (!f) return null;
        if (!/\.json$/i.test(f.name)) f = new File(f.fsName + ".json");
        f.encoding = "UTF-8";
        if (!f.open("w")) throw new Error("Impossible d'écrire le fichier.");
        f.write(toJSON(data)); f.close();
        return { path: f.fsName, name: decodeURI(f.name), kb: Math.round(f.length / 1024) };
    };

    // ------------------------------------------------------------------ export : enregistrer puis rendre en ProRes
    function exportComp(a) {
        var c = app.project.activeItem;
        if (c instanceof CompItem) return c;
        var s = app.project.selection;
        for (var i = 0; i < s.length; i++) if (s[i] instanceof CompItem) return s[i];
        throw new Error("Ouvre la composition à exporter (ou sélectionne-la dans le panneau Projet).");
    }
    function pickTemplate(list, codec) {
        var prefs = codec === "4444"
            ? [/prores 4444 xq/i, /prores 4444(?!.*alpha)/i, /prores 4444/i, /prores 422 hq/i, /prores/i]
            : [/prores 422 hq/i, /prores 422(?!.*(proxy|lt))/i, /prores 4444/i, /prores/i];
        for (var p = 0; p < prefs.length; p++)
            for (var i = 0; i < list.length; i++) if (prefs[p].test(list[i])) return list[i];
        return "";
    }
    API.exportInfo = function () {
        var f = app.project.file, c = null;
        try { c = exportComp(); } catch (e) { }
        return { saved: !!f, project: f ? decodeURI(f.name) : "", dirty: app.project.dirty === true,
                 comp: c ? c.name : "", dur: c ? c.duration : 0, wa: c ? c.workAreaDuration : 0, w: c ? c.width : 0, h: c ? c.height : 0, fps: c ? c.frameRate : 0,
                 folder: f ? f.parent.fsName + (isWin ? "\\" : "/") + "Exports" : "" };
    };
    API.exportProRes = function (a) {
        var c = exportComp(), p = app.project;
        // 1) enregistrer le projet
        if (!p.file) { if (!p.saveWithDialog()) throw new Error("Export annulé : le projet doit d'abord être enregistré."); }
        else p.save();
        // 2) dossier et nom de fichier (sans écraser un export précédent)
        var dir = a.folder ? Folder(a.folder) : Folder(p.file.parent.fsName + "/Exports");
        if (!dir.exists && !dir.create()) throw new Error("Impossible de créer le dossier : " + dir.fsName);
        var base = c.name.replace(/[\\\/:*?"<>|]/g, "_"), n = 1, out = File(dir.fsName + "/" + base + ".mov");
        while (out.exists) { n++; out = File(dir.fsName + "/" + base + "_v" + (n < 10 ? "0" : "") + n + ".mov"); }
        // 3) file de rendu
        var rq = p.renderQueue, it = rq.items.add(c), om = it.outputModule(1);
        try { it.applyTemplate("Best Settings"); } catch (e) { try { it.applyTemplate("Paramètres optimaux"); } catch (e2) { } }
        try { it.setSettings({ "Time Span": a.span === "work" ? "Work Area Only" : "Length of Comp" }); } catch (e) { }
        var tpl = pickTemplate(om.templates, a.codec);
        if (!tpl) { it.remove(); throw new Error("Aucun modèle ProRes trouvé dans After Effects (Modifier > Modèles > Module de sortie). Mets AE à jour (ProRes est inclus depuis la version 2022)."); }
        om.applyTemplate(tpl);
        try { om.setSettings({ "Output Audio": "On" }); } catch (e) { }
        om.file = out;
        p.save();
        // 4) rendu
        if (a.render) {
            var paused = [];   // seul cet export est rendu ; les autres éléments de la file restent en attente
            for (var i = 1; i <= rq.numItems; i++) { var q = rq.item(i); if (q !== it && q.status === RQItemStatus.QUEUED) { try { q.render = false; paused.push(q); } catch (e) { } } }
            try { rq.render(); } finally { for (i = 0; i < paused.length; i++) { try { paused[i].render = true; } catch (e) { } } }
            if (a.reveal) { try { dir.execute(); } catch (e) { } }
        }
        return { file: out.fsName, name: decodeURI(out.name), template: tpl, rendered: !!a.render, project: decodeURI(p.file.name) };
    };
    API.openExports = function (a) { var d = Folder(a.folder); if (!d.exists) throw new Error("Le dossier n'existe pas encore : " + d.fsName); d.execute(); return true; };

    // ------------------------------------------------------------------ musique : bibliothèque de sons
    var SOUND_RE = /\.(mp3|wav|m4a|aac|aif|aiff|flac|ogg)$/i;
    function defaultSoundFolder() {
        var home = Folder("~"), cands = [home.fsName + "/Downloads", home.fsName + "/Téléchargements", Folder.myDocuments.fsName];
        for (var i = 0; i < cands.length; i++) { var f = Folder(cands[i]); if (f.exists) return f.fsName; }
        return Folder.desktop.fsName;
    }
    API.listSounds = function (a) {
        var dir = Folder(a && a.folder ? a.folder : defaultSoundFolder());
        if (!dir.exists) throw new Error("Dossier introuvable : " + dir.fsName);
        var items = dir.getFiles(), out = [];
        for (var i = 0; i < items.length; i++) {
            var f = items[i];
            if (f instanceof File && SOUND_RE.test(f.name)) out.push({ name: decodeURI(f.name), path: f.fsName, t: f.modified ? f.modified.getTime() : 0, size: f.length });
        }
        out.sort(function (x, y) { return y.t - x.t; });
        if (out.length > 300) out.length = 300;
        return { folder: dir.fsName, files: out };
    };
    API.pickSoundFolder = function (a) {
        var start = Folder(a && a.folder ? a.folder : defaultSoundFolder());
        var f = start.selectDlg("Choisis le dossier de tes sons");
        return f ? f.fsName : "";
    };
    API.importSound = function (a) {
        var c = comp(), f = File(a.path);
        if (!f.exists) throw new Error("Fichier introuvable : " + a.path);
        var item = null, i, p = app.project;
        for (i = 1; i <= p.numItems && !item; i++) {
            var it = p.item(i);
            try { if (it instanceof FootageItem && it.mainSource && it.mainSource.file && it.mainSource.file.fsName === f.fsName) item = it; } catch (e) { }
        }
        app.beginUndoGroup("LithFX : importer le son");
        try {
            if (!item) {
                item = p.importFile(new ImportOptions(f));
                var bin = null;
                for (i = 1; i <= p.numItems && !bin; i++) if (p.item(i) instanceof FolderItem && p.item(i).name === "Sons") bin = p.item(i);
                if (!bin) bin = p.items.addFolder("Sons");
                item.parentFolder = bin;
            }
            if (!item.hasAudio) throw new Error("Ce fichier n'a pas de son lisible par After Effects.");
            var L = c.layers.add(item);
            L.startTime = a.atCTI ? c.time : 0;
            L.moveToEnd();
            for (i = 1; i <= c.numLayers; i++) c.layer(i).selected = false;
            L.selected = true;
            return { name: L.name, index: L.index, dur: item.duration };
        } finally { app.endUndoGroup(); }
    };
    API.setTime = function (a) { var c = comp(); c.time = Math.max(0, Math.min(c.duration, a.t)); return c.time; };
    function lithMarkers(c) {
        var mp = c.markerProperty, out = [];
        for (var i = 1; i <= mp.numKeys; i++) {
            var cm = mp.keyValue(i).comment;
            if (cm.indexOf(MK) === 0) out.push({ i: i, t: mp.keyTime(i), c: cm });
        }
        return out;
    }
    API.clearMarkers = function () {
        var c = comp();
        return undo("Effacer les marqueurs ♪", function () {
            var list = lithMarkers(c);
            for (var i = list.length - 1; i >= 0; i--) c.markerProperty.removeKey(list[i].i);
            return list.length;
        });
    };
    // markers : [{t (temps comp), c (texte), l (couleur 1-16)}]
    API.addMarkers = function (a) {
        var c = comp();
        return undo("Marqueurs musique", function () {
            var old = lithMarkers(c), i;
            for (i = old.length - 1; i >= 0; i--) c.markerProperty.removeKey(old[i].i);
            var fr = c.frameDuration, n = 0;
            for (i = 0; i < a.markers.length; i++) {
                var m = a.markers[i], t = Math.round(m.t / fr) * fr;
                if (t < 0 || t > c.duration) continue;
                var mv = new MarkerValue(MK + m.c);
                try { if (m.l) mv.label = m.l; } catch (e) { }
                c.markerProperty.setValueAtTime(t, mv);
                n++;
            }
            return n;
        });
    };
    API.markerSummary = function () {
        var list = lithMarkers(comp()), out = {};
        for (var i = 0; i < list.length; i++) { var k = list[i].c.split(" ")[1] || "?"; out[k] = (out[k] || 0) + 1; }
        return { total: list.length, byType: out };
    };
    // place un clip sur chaque marqueur ♪ du type choisi
    API.placeOnMarkers = function (a) {
        var c = comp(), layers = selection(c), fr = c.frameDuration, types = a.types || ["DROP"];
        var list = lithMarkers(c), times = [], i;
        for (i = 0; i < list.length; i++) {
            var kind = list[i].c.substr(MK.length).split(" ")[0];
            for (var j = 0; j < types.length; j++) if (kind === types[j]) { times.push(list[i].t); break; }
        }
        times.sort(function (x, y) { return x - y; });
        var every = Math.max(1, a.every || 1), filtered = [];
        var from = a.fromCTI ? c.time - fr / 2 : -1;
        for (i = 0; i < times.length; i++) if (times[i] >= from) filtered.push(times[i]);
        times = [];
        for (i = 0; i < filtered.length; i += every) times.push(filtered[i]);
        if (!times.length) throw new Error("Aucun marqueur ♪ de ce type. Pose d'abord les marqueurs (onglet Musique > Analyse).");
        var clips = [];
        for (i = 0; i < layers.length; i++) if (layers[i].hasVideo) clips.push(layers[i]);
        if (!clips.length) throw new Error("Sélectionne les clips vidéo à placer.");
        if (a.order === 0) clips.sort(function (x, y) { return x.index - y.index; });
        return undo("Placer sur les marqueurs", function () {
            var n = 0;
            for (i = 0; i < clips.length && i < times.length; i++) {
                var L = clips[i], locked = L.locked;
                if (locked) L.locked = false;
                L.startTime += times[i] - L.inPoint;
                if (a.trim && i + 1 < times.length && times[i + 1] < L.outPoint) L.outPoint = times[i + 1];
                if (locked) L.locked = true;
                n++;
            }
            return { placed: n, markers: times.length, clips: clips.length };
        });
    };


    // ------------------------------------------------------------------ copier / coller les effets
    function findCompById(id) {
        for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof CompItem && it.id === id) return it; }
        return null;
    }
    function findSource(src) {
        var c = findCompById(src.compId);
        if (!c) throw new Error("La comp du calque source n'existe plus : recopie les effets.");
        var L = null;
        if (src.index <= c.numLayers && c.layer(src.index).name === src.name) L = c.layer(src.index);
        for (var i = 1; i <= c.numLayers && !L; i++) if (c.layer(i).name === src.name) L = c.layer(i);
        if (!L) throw new Error("Calque source « " + src.name + " » introuvable : recopie les effets.");
        return { c: c, L: L };
    }
    function firstKey(g) {
        var t = null;
        for (var i = 1; i <= g.numProperties; i++) {
            var p = g.property(i), v = null;
            try { v = p.propertyType === PropertyType.PROPERTY ? (p.numKeys > 0 ? p.keyTime(1) : null) : firstKey(p); } catch (e) { }
            if (v !== null && (t === null || v < t)) t = v;
        }
        return t;
    }
    function deselectAll(c) {
        try { var sp = c.selectedProperties; for (var i = sp.length - 1; i >= 0; i--) { try { sp[i].selected = false; } catch (e) { } } } catch (e) { }
        for (var j = 1; j <= c.numLayers; j++) if (c.layer(j).selected) c.layer(j).selected = false;
    }
    // copie « à la main » (secours) : valeurs, images clés, interpolations, expressions
    function copyProps(sg, dg, off, skipped) {
        for (var i = 1; i <= sg.numProperties; i++) {
            var sp = sg.property(i), dp = null;
            try { dp = dg.property(i); } catch (e) { }
            if (!dp) continue;
            if (sp.propertyType !== PropertyType.PROPERTY) { copyProps(sp, dp, off, skipped); continue; }
            if (sp.propertyValueType === PropertyValueType.NO_VALUE) continue;
            if (sp.propertyValueType === PropertyValueType.CUSTOM_VALUE) { skipped.push(sg.name + " > " + sp.name); continue; }
            try {
                if (sp.numKeys > 0) {
                    for (var k = 1; k <= sp.numKeys; k++) dp.setValueAtTime(sp.keyTime(k) + off, sp.keyValue(k));
                    for (k = 1; k <= sp.numKeys; k++) {
                        try { dp.setInterpolationTypeAtKey(k, sp.keyInInterpolationType(k), sp.keyOutInterpolationType(k)); } catch (e) { }
                        try { dp.setTemporalEaseAtKey(k, sp.keyInTemporalEase(k), sp.keyOutTemporalEase(k)); } catch (e) { }
                    }
                } else if (!sp.dimensionsSeparated) dp.setValue(sp.value);
            } catch (e) { }
            try { if (sp.canSetExpression && sp.expression) { dp.expression = sp.expression; dp.expressionEnabled = sp.expressionEnabled; } } catch (e) { }
        }
    }
    function scriptedCopy(S, T, off, skipped) {
        var sfx = S.property("ADBE Effect Parade");
        for (var i = 1; i <= sfx.numProperties; i++) {
            var se = sfx.property(i), tfx = T.property("ADBE Effect Parade");
            if (!tfx.canAddProperty(se.matchName)) { skipped.push(se.name + " (effet non disponible)"); continue; }
            var idx = tfx.addProperty(se.matchName).propertyIndex;
            var te = T.property("ADBE Effect Parade").property(idx);
            try { te.name = se.name; } catch (e) { }
            copyProps(se, te, off, skipped);
            try { T.property("ADBE Effect Parade").property(idx).enabled = se.enabled; } catch (e) { }
        }
    }
    API.fxSource = function () {
        var c = comp(), L = selection(c)[0], fx = L.property("ADBE Effect Parade");
        if (!fx || fx.numProperties === 0) throw new Error("« " + L.name + " » n'a aucun effet à copier.");
        var list = [];
        for (var i = 1; i <= fx.numProperties; i++) list.push({ name: fx.property(i).name, on: fx.property(i).enabled });
        var fk = firstKey(fx);
        return { compId: c.id, compName: c.name, index: L.index, name: L.name, effects: list, keyed: fk !== null };
    };
    API.fxPaste = function (a) {
        var c = comp(), src = findSource(a.src), S = src.L, sameComp = src.c === c;
        var sel = selection(c), targets = [], i;
        for (i = 0; i < sel.length; i++) if (!(sameComp && sel[i] === S) && sel[i].property("ADBE Effect Parade")) targets.push(sel[i]);
        if (!targets.length) throw new Error("Sélectionne les calques où coller (autres que le calque source).");
        var sfx = S.property("ADBE Effect Parade"), n = sfx.numProperties;
        if (!n) throw new Error("Le calque source n'a plus d'effet.");
        var fk = firstKey(sfx);
        return undo("Coller les effets", function () {
            var t0 = c.time, viaCopy = 0, viaScript = 0, skipped = [], items0 = app.project.numItems;
            // le copier-coller d'AE recopie tout (même Courbes, Lumetri…) ; il faut la comp active
            var canClip = sameComp;
            if (canClip) { try { c.openInViewer(); app.activeViewer.setActive(); } catch (e) { canClip = false; } }
            for (var t = 0; t < targets.length; t++) {
                var T = targets[t], tfx = T.property("ADBE Effect Parade");
                if (a.replace) for (var j = tfx.numProperties; j >= 1; j--) tfx.property(j).remove();
                var before = T.property("ADBE Effect Parade").numProperties, ok = false;
                var off = a.timing === "layer" ? T.inPoint - S.inPoint : 0;
                if (canClip) {
                    try {
                        deselectAll(c);
                        S.selected = true;
                        for (i = 1; i <= n; i++) S.property("ADBE Effect Parade").property(i).selected = true;
                        app.executeCommand(19); // Copier
                        deselectAll(c);
                        T.selected = true;
                        if (fk !== null) c.time = Math.max(0, fk + off);
                        app.executeCommand(20); // Coller
                        ok = T.property("ADBE Effect Parade").numProperties === before + n;
                    } catch (e) { ok = false; }
                    // sécurité : si le collage est parti ailleurs (panneau Projet), on retire ce qui a été ajouté
                    while (app.project.numItems > items0) { try { app.project.item(app.project.numItems).remove(); } catch (e) { break; } }
                }
                if (!ok) {
                    var tf = T.property("ADBE Effect Parade");
                    while (tf.numProperties > before) { tf.property(tf.numProperties).remove(); tf = T.property("ADBE Effect Parade"); }
                    scriptedCopy(S, T, off, skipped);
                    viaScript++;
                } else viaCopy++;
            }
            c.time = t0;
            deselectAll(c);
            for (i = 0; i < targets.length; i++) targets[i].selected = true;
            var uniq = [], seen = {};
            for (i = 0; i < skipped.length; i++) if (!seen[skipped[i]]) { seen[skipped[i]] = 1; uniq.push(skipped[i]); }
            return { done: targets.length, effects: n, viaCopy: viaCopy, viaScript: viaScript, skipped: uniq };
        });
    };


    // ------------------------------------------------------------------ intro texte : copie du clip cachée par le texte + presets
    var MATTES = { alpha: "ALPHA", luma: "LUMA", alphaInv: "ALPHA_INVERTED", lumaInv: "LUMA_INVERTED" };
    function applyFfxTo(c, L, path, label) {
        if (!path) return;
        var f = new File(path);
        if (!f.exists) throw new Error("Preset « " + label + " » introuvable : " + f.fsName);
        deselectAll(c);
        L.selected = true;
        L.applyPreset(f); // s'applique aux calques sélectionnés : uniquement L
    }
    API.textIntro = function (a) {
        var c = comp(), sel = selection(c), text = null, clip = null, i;
        for (i = 0; i < sel.length; i++) {
            if (!text && sel[i] instanceof TextLayer) text = sel[i];
            else if (!clip && !(sel[i] instanceof TextLayer) && sel[i].hasVideo) clip = sel[i];
        }
        if (!text) throw new Error("Sélectionne ton calque texte (et ton clip d'intro).");
        if (!clip) { // pas de clip sélectionné : le premier clip vidéo sous le texte, présent au même moment
            for (i = text.index + 1; i <= c.numLayers && !clip; i++) {
                var L = c.layer(i);
                if (!(L instanceof TextLayer) && L.hasVideo && L.inPoint < text.outPoint && L.outPoint > text.inPoint) clip = L;
            }
        }
        if (!clip) throw new Error("Aucun clip d'intro trouvé : sélectionne le texte ET le clip.");
        var mt = TrackMatteType[MATTES[a.matte] || "ALPHA"];
        return undo("Intro texte", function () {
            // 1) copie du clip au-dessus du texte
            var dup = clip.duplicate();
            dup.name = clip.name + " · dans le texte";
            dup.moveBefore(text);
            // 2) cache = le texte
            if (typeof dup.setTrackMatte === "function") {
                dup.setTrackMatte(text, mt);          // AE 2023 et plus récent
            } else {
                text.moveBefore(dup);                  // ancien fonctionnement : le cache doit être juste au-dessus
                dup.trackMatteType = mt;
            }
            // 3) 1er preset sur la copie
            applyFfxTo(c, dup, a.fxA && a.fxA.path, a.fxA && a.fxA.name);
            // 4) précomposer copie + texte
            var idx = [dup.index, text.index].sort(function (x, y) { return x - y; });
            var name = (a.name || "Intro") + " · " + text.name;
            var pc = c.layers.precompose(idx, name, true);
            var P = c.layer(idx[0]);
            // 5) 2e preset sur la précomp
            applyFfxTo(c, P, a.fxB && a.fxB.path, a.fxB && a.fxB.name);
            deselectAll(c);
            P.selected = true;
            return { name: P.name, clip: clip.name, text: text.name };
        });
    };

    // ------------------------------------------------------------------ images clés depuis le panneau
    var KP = { a: "ADBE Anchor Point", p: "ADBE Position", s: "ADBE Scale", r: "ADBE Rotate Z", o: "ADBE Opacity" };
    var KV = { a: ["ax", "ay"], p: ["px", "py"], s: ["sx", "sy"], r: ["r"], o: ["o"] };
    function kprops(L, k) {
        var tr = L.property("ADBE Transform Group");
        if (!tr) return [];
        if (k === "p") {
            var p = tr.property("ADBE Position");
            if (!p) return [];
            return p.dimensionsSeparated ? [tr.property("ADBE Position_0"), tr.property("ADBE Position_1")] : [p];
        }
        var q = tr.property(KP[k]);
        return q ? [q] : [];
    }
    function keyAt(p, t, fr) {
        if (!p || !p.numKeys) return 0;
        var i = p.nearestKeyIndex(t);
        return Math.abs(p.keyTime(i) - t) < fr / 2 ? i : 0;
    }
    // valeur de la clé : celle du panneau si elle a été modifiée, sinon celle du calque
    function keyValue(p, k, t, v, dim) {
        var cur = p.valueAtTime(t, false), names = KV[k];
        if (!v) return cur;
        if (typeof cur === "number") {
            var nm = dim === undefined ? names[0] : names[dim];
            return has(v, nm) ? (k === "o" ? Math.max(0, Math.min(100, v[nm])) : v[nm]) : cur;
        }
        var out = cur.slice();
        for (var d = 0; d < names.length && d < out.length; d++) if (has(v, names[d])) out[d] = v[names[d]];
        return out;
    }
    API.keyframe = function (a) {
        var c = comp(), layers = selection(c), t = c.time, fr = c.frameDuration;
        var ks = a.prop === "all" ? ["a", "p", "s", "r", "o"] : [a.prop], mode = a.action || "toggle";
        if (mode === "toggle") {
            var f = kprops(layers[0], ks[0])[0];
            mode = f && keyAt(f, t, fr) ? "remove" : "add";
        }
        return undo(mode === "add" ? "Ajouter une clé" : "Supprimer la clé", function () {
            var n = 0;
            for (var i = 0; i < layers.length; i++) {
                for (var j = 0; j < ks.length; j++) {
                    var ps = kprops(layers[i], ks[j]);
                    for (var q = 0; q < ps.length; q++) {
                        var p = ps[q];
                        if (!p || !p.canVaryOverTime) continue;
                        if (mode === "add") { p.setValueAtTime(t, keyValue(p, ks[j], t, a.v, ps.length > 1 ? q : undefined)); n++; }
                        else { var ki = keyAt(p, t, fr); if (ki) { p.removeKey(ki); n++; } }
                    }
                }
            }
            return { mode: mode, count: n };
        });
    };
    API.keyNav = function (a) {
        var c = comp(), layers = selection(c), t = c.time, fr = c.frameDuration, best = null;
        var ks = a.prop ? [a.prop] : ["a", "p", "s", "r", "o"];
        for (var i = 0; i < layers.length; i++) for (var j = 0; j < ks.length; j++) {
            var ps = kprops(layers[i], ks[j]);
            for (var q = 0; q < ps.length; q++) {
                var p = ps[q];
                for (var k = 1; p && k <= p.numKeys; k++) {
                    var kt = p.keyTime(k);
                    if (a.dir > 0 && kt > t + fr / 2 && (best === null || kt < best)) best = kt;
                    if (a.dir < 0 && kt < t - fr / 2 && (best === null || kt > best)) best = kt;
                }
            }
        }
        if (best === null) throw new Error("Pas d'image clé " + (a.dir > 0 ? "après" : "avant") + " l'indicateur de temps.");
        c.time = best;
        return best;
    };


    // ------------------------------------------------------------------ contrôles d'effets (comme le panneau Effect Controls)
    function fxLayer(c, ref) {
        var L = null;
        if (ref && ref.index <= c.numLayers && c.layer(ref.index).name === ref.name) L = c.layer(ref.index);
        if (!L) { var s = c.selectedLayers; if (s.length) L = s[0]; }
        if (!L) throw new Error("Sélectionne un calque.");
        return L;
    }
    function byPath(L, path) {
        var g = L.property("ADBE Effect Parade");
        for (var i = 0; i < path.length; i++) { g = g.property(path[i]); if (!g) throw new Error("Réglage introuvable (l'effet a changé ?) : clique sur ↻."); }
        return g;
    }
    function readParams(c, g, path, out, depth, t, fr) {
        for (var i = 1; i <= g.numProperties; i++) {
            var p = g.property(i), pp = path.concat([i]);
            if (p.propertyType !== PropertyType.PROPERTY) {
                if (p.numProperties) { out.push({ kind: "group", name: p.name, depth: depth }); readParams(c, p, pp, out, depth + 1, t, fr); }
                continue;
            }
            var vt = p.propertyValueType;
            if (vt === PropertyValueType.NO_VALUE) continue;
            var d = { path: pp, name: p.name, depth: depth, keys: 0, at: 0, expr: 0 };
            try { d.keys = p.numKeys; d.at = keyAt(p, t, fr) ? 1 : 0; } catch (e) { }
            try { d.expr = (p.canSetExpression && p.expression && p.expressionEnabled) ? 1 : 0; } catch (e) { }
            try { d.anim = p.canVaryOverTime ? 1 : 0; } catch (e) { d.anim = 0; }
            var v = null;
            try { v = p.valueAtTime(t, false); } catch (e) { try { v = p.value; } catch (e2) { } }
            if (vt === PropertyValueType.ONE_D) {
                d.kind = "num"; d.v = v;
                try { if (p.hasMin) d.min = p.minValue; if (p.hasMax) d.max = p.maxValue; } catch (e) { }
                var dd = false;
                try { dd = !!p.isDropdownEffect; } catch (e) { }
                if (dd || (d.min === 1 && d.max !== undefined && d.max <= 16 && Math.round(v) === v && d.max - d.min >= 1)) {
                    d.kind = "menu";
                    try { var items = p.propertyParameters; if (items && items.length) d.items = items; } catch (e) { }
                } else if (d.min === 0 && d.max === 1 && (v === 0 || v === 1)) d.kind = "check";
            } else if (vt === PropertyValueType.COLOR) { d.kind = "color"; d.v = v; }
            else if (vt === PropertyValueType.TwoD || vt === PropertyValueType.TwoD_SPATIAL || vt === PropertyValueType.ThreeD || vt === PropertyValueType.ThreeD_SPATIAL) { d.kind = "vec"; d.v = v; }
            else if (vt === PropertyValueType.LAYER_INDEX) {
                d.kind = "layer"; d.v = v; d.items = [];
                for (var k = 1; k <= c.numLayers; k++) d.items.push(k + ". " + c.layer(k).name);
            } else d.kind = "other";
            out.push(d);
        }
    }
    API.fxList = function (a) {
        var c = comp(), L = fxLayer(c, a && a.layer), fx = L.property("ADBE Effect Parade"), t = c.time, fr = c.frameDuration, out = [];
        if (!fx) return { layer: { index: L.index, name: L.name }, effects: [] };
        for (var i = 1; i <= fx.numProperties; i++) {
            var e = fx.property(i), params = [];
            readParams(c, e, [i], params, 0, t, fr);
            out.push({ i: i, name: e.name, match: e.matchName, on: e.enabled ? 1 : 0, params: params });
        }
        return { layer: { index: L.index, name: L.name }, effects: out };
    };
    API.fxSet = function (a) {
        var c = comp(), L = fxLayer(c, a.layer), p = byPath(L, a.path), t = c.time;
        return undo("Réglage d'effet", function () {
            var v = a.v;
            if (p.propertyValueType === PropertyValueType.ONE_D && typeof v !== "number") v = parseFloat(v);
            if (p.numKeys > 0 || a.key) p.setValueAtTime(t, v); else p.setValue(v);
            return true;
        });
    };
    API.fxKey = function (a) {
        var c = comp(), L = fxLayer(c, a.layer), p = byPath(L, a.path), t = c.time, fr = c.frameDuration;
        if (!p.canVaryOverTime) throw new Error("Ce réglage ne peut pas être animé.");
        return undo("Clé d'effet", function () {
            var ki = keyAt(p, t, fr);
            if (ki) { p.removeKey(ki); return "remove"; }
            p.setValueAtTime(t, p.valueAtTime(t, false)); return "add";
        });
    };
    API.fxNav = function (a) {
        var c = comp(), L = fxLayer(c, a.layer), p = byPath(L, a.path), t = c.time, fr = c.frameDuration, best = null;
        for (var k = 1; k <= p.numKeys; k++) {
            var kt = p.keyTime(k);
            if (a.dir > 0 && kt > t + fr / 2 && (best === null || kt < best)) best = kt;
            if (a.dir < 0 && kt < t - fr / 2 && (best === null || kt > best)) best = kt;
        }
        if (best === null) throw new Error("Pas d'image clé " + (a.dir > 0 ? "après" : "avant") + " l'indicateur de temps.");
        c.time = best; return best;
    };
    // op : toggle / up / down / dup / delete
    API.fxOp = function (a) {
        var c = comp(), L = fxLayer(c, a.layer), fx = L.property("ADBE Effect Parade"), e = fx.property(a.i);
        if (!e) throw new Error("Effet introuvable : clique sur ↻.");
        return undo("Effet : " + e.name, function () {
            if (a.op === "toggle") e.enabled = !e.enabled;
            else if (a.op === "up" && a.i > 1) e.moveTo(a.i - 1);
            else if (a.op === "down" && a.i < fx.numProperties) e.moveTo(a.i + 1);
            else if (a.op === "dup") e.duplicate();
            else if (a.op === "delete") e.remove();
            return true;
        });
    };

    FK.version = "4.4.2";
})();
