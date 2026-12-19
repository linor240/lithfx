// Vérifie que host.jsx est du JavaScript ES3 strict (le moteur ExtendScript d'After Effects).
// Un seul mot réservé mal placé (ex. « in: » comme nom de champ) empêche AE de charger tout le fichier.
const acorn = require("acorn"), fs = require("fs");
const file = process.argv[2] || "LithFX/jsx/host.jsx";
const src = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
try { acorn.parse(src, { ecmaVersion: 3, allowReserved: "never" }); console.log(file + " : ES3 OK"); }
catch (e) { console.error(file + " : ERREUR ES3 : " + e.message); process.exit(1); }
