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
    API.status = function () {
        var c = app.project ? app.project.activeItem : null;
        if (!(c && c instanceof CompItem)) return { comp: null, sel: 0, text: 0, keys: 0 };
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
        return { comp: c.name, w: c.width, h: c.height, fps: c.frameRate, sel: s.length, text: t, txt: txt, keys: keys };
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

    function centerAnchor(L, t) {
        if (!(L instanceof AVLayer)) return;
        var tr = tg(L), r = L.sourceRectAtTime(t, false);
        var ap = tr.property("ADBE Anchor Point"), a = ap.valueAtTime(t, false);
        var na = [r.left + r.width / 2, r.top + r.height / 2];
        var dx = na[0] - a[0], dy = na[1] - a[1];
        var s = tr.property("ADBE Scale").valueAtTime(t, false);
        var rot = tr.property("ADBE Rotate Z").valueAtTime(t, false) * Math.PI / 180;
        var sx = dx * s[0] / 100, sy = dy * s[1] / 100;
        var pos = getPos(L, t);
        var nv = a.slice(); nv[0] = na[0]; nv[1] = na[1];
        setVal(ap, nv, t);
        setPos(L, pos[0] + sx * Math.cos(rot) - sy * Math.sin(rot), pos[1] + sx * Math.sin(rot) + sy * Math.cos(rot), t);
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
            var state = null, i, L;
            for (i = 0; i < layers.length; i++) {
                L = layers[i];
                if (action === "centerAnchor") centerAnchor(L, t);
                else if (action === "centerComp") centerInComp(L, c, t);
                else if (action === "reset") resetTransform(L, c, t);
                else if (TOGGLES[action]) {
                    if (!(L instanceof AVLayer)) continue;
                    var attr = TOGGLES[action];
                    if (state === null) state = !L[attr];
                    try { L[attr] = state; } catch (e) { }
                    if (state && action === "motionBlur") c.motionBlur = true;
                }
            }
            return { count: layers.length, state: state };
        });
    };

    // ------------------------------------------------------------------ effets
    API.effects = function () {
        var out = [];
        for (var i = 0; i < app.effects.length; i++) {
            var e = app.effects[i];
            if (!e.category || e.category === "") continue;
            out.push({ n: e.displayName, m: e.matchName, c: e.category });
        }
        return out;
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
    var DATA_DIR = new Folder(Folder.userData.fsName + "/LithFX");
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
                    if (/^(LithFX|FlowKit)/.test(anims.property(j).name)) { anims.property(j).remove(); n++; }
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

    // ------------------------------------------------------------------ apparition brûlée
    // Carte (dégradé radial + bruit en Incrustation) dans une précomp, Balayage en dégradé animé
    // sur le calque, puis copies en dessous (bord incandescent, bord charbonneux) un peu « en avance ».
    function lithFolder() {
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it instanceof FolderItem && it.name === "LithFX") return it;
        }
        return app.project.items.addFolder("LithFX");
    }
    // cherche un paramètre d'effet par nom (anglais / français), sinon par nom interne
    function param(fx, names, match) {
        if (match) { try { var m = fx.property(match); if (m) return m; } catch (e) { } }
        for (var i = 1; i <= fx.numProperties; i++) {
            var p = fx.property(i);
            for (var j = 0; j < names.length; j++) if (p.name === names[j]) return p;
        }
        return null;
    }
    function firstColorParam(fx) {
        for (var i = 1; i <= fx.numProperties; i++) {
            try { if (fx.property(i).propertyValueType === PropertyValueType.COLOR) return fx.property(i); } catch (e) { }
        }
        return null;
    }
    function setP(p, v) { try { if (p) p.setValue(v); } catch (e) { } }
    function hexRGBA(h) { var c = hexToRgb(h) || [1, 0.42, 0]; return [c[0], c[1], c[2], 1]; }
    function burnMap(c, name, noiseScale) {
        var mc = app.project.items.addComp(name, c.width, c.height, c.pixelAspect, Math.max(c.duration, 1), c.frameRate);
        mc.parentFolder = lithFolder();
        var g = mc.layers.addSolid([0, 0, 0], "Dégradé", c.width, c.height, c.pixelAspect, mc.duration);
        var ramp = g.property("ADBE Effect Parade").addProperty("ADBE Ramp");
        setP(ramp.property("ADBE Ramp-0001"), [c.width / 2, c.height / 2]);       // début : centre
        setP(ramp.property("ADBE Ramp-0002"), [0, 0, 0, 1]);                       // noir au centre
        setP(ramp.property("ADBE Ramp-0003"), [c.width * 0.875, c.height * 0.875]); // fin : vers le coin
        setP(ramp.property("ADBE Ramp-0004"), [1, 1, 1, 1]);                       // blanc sur les bords
        setP(ramp.property("ADBE Ramp-0005"), 2);                                  // radial
        var nz = mc.layers.addSolid([0, 0, 0], "Bruit", c.width, c.height, c.pixelAspect, mc.duration);
        var fn = nz.property("ADBE Effect Parade").addProperty("ADBE Fractal Noise");
        setP(param(fn, ["Contrast", "Contraste"], "ADBE Fractal Noise-0004"), 120);
        setP(param(fn, ["Scale", "Échelle"]), noiseScale || 100);
        var evo = param(fn, ["Evolution", "Évolution"]);
        try { if (evo) evo.expression = "time*140"; } catch (e) { }
        nz.blendingMode = BlendingMode.OVERLAY;
        return mc;
    }
    function keyWipe(p, t0, t1, v0, v1) {
        p.setValueAtTime(t0, v0);
        p.setValueAtTime(t1, v1);
        try {
            var ease = [new KeyframeEase(0, 60)];
            p.setTemporalEaseAtKey(p.nearestKeyIndex(t0), ease, ease);
            p.setTemporalEaseAtKey(p.nearestKeyIndex(t1), ease, ease);
        } catch (e) { }
    }
    API.burn = function (a) {
        var c = comp(), layers = selection(c);
        var dur = Math.max(0.1, a.dur || 1.5), edge = Math.max(0.5, a.edge || 4), color = a.color || "#FF6A00";
        return undo("Apparition brûlée", function () {
            var n = 0, warn = [];
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i];
                if (!(L instanceof AVLayer) || L.adjustmentLayer) continue;
                var t0 = a.dir === -1 ? L.outPoint - dur : L.inPoint, t1 = t0 + dur;
                var from = a.dir === -1 ? 0 : 100, to = a.dir === -1 ? 100 : 0;

                // 1) carte du feu
                var mc = burnMap(c, "LithFX Carte feu · " + L.name, a.noise);
                var ml = c.layers.add(mc);
                ml.name = "LithFX Carte feu · " + L.name;
                ml.enabled = false;
                ml.shy = true;
                ml.moveAfter(L);

                // 2) balayage sur le calque
                var gw = L.property("ADBE Effect Parade").addProperty("ADBE Gradient Wipe");
                var gwIdx = gw.propertyIndex;
                setP(gw.property("ADBE Gradient Wipe-0002"), Math.max(2, edge * 1.5)); // adoucissement
                var comp1 = L.property("ADBE Effect Parade").property(gwIdx).property("ADBE Gradient Wipe-0001");
                keyWipe(comp1, t0, t1, from, to);

                // 3) copies « en avance » : bord incandescent puis bord charbonneux
                var bands = [{ off: edge, col: color, glow: a.glow !== false, add: true, label: "bord feu" }];
                if (a.char !== false) bands.push({ off: edge * 2, col: "#1A0A04", glow: false, add: false, label: "bord charbon" });
                var below = L;
                for (var b = 0; b < bands.length; b++) {
                    var B = L.duplicate();
                    B.name = L.name + " · " + bands[b].label;
                    B.moveAfter(below);
                    below = B;
                    var bfx = B.property("ADBE Effect Parade");
                    var bc = bfx.property(gwIdx).property("ADBE Gradient Wipe-0001");
                    while (bc.numKeys > 0) bc.removeKey(1);
                    bc.expression = 'thisComp.layer("' + L.name.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '").effect(' + gwIdx + ')(1) - ' + bands[b].off;
                    var fill = bfx.addProperty("ADBE Fill");
                    var fc = firstColorParam(fill);
                    if (fc) fc.setValue(hexRGBA(bands[b].col)); else warn.push("Remplissage");
                    if (bands[b].glow) {
                        try {
                            var gl = B.property("ADBE Effect Parade").addProperty("ADBE Glo2");
                            setP(param(gl, ["Glow Radius", "Rayon de la lueur", "Rayon lumineux"]), 30);
                            setP(param(gl, ["Glow Intensity", "Intensité de la lueur", "Intensité lumineuse"]), 1.6);
                        } catch (e) { warn.push("Lueur"); }
                    }
                    if (bands[b].add) B.blendingMode = BlendingMode.ADD;
                }

                // 4) toutes les copies lisent la même carte (index à jour après les déplacements)
                var all = [L];
                for (var k = 1; k <= bands.length; k++) all.push(c.layer(L.index + k));
                for (var q = 0; q < all.length; q++) {
                    try { all[q].property("ADBE Effect Parade").property(gwIdx).property("ADBE Gradient Wipe-0003").setValue(ml.index); } catch (e) { warn.push("Calque de dégradé"); }
                }
                n++;
            }
            if (!n) throw new Error("Sélectionne un calque visible (vidéo, image, texte, forme…).");
            return { count: n, warn: warn };
        });
    };

    FK.version = "2.7";
})();
