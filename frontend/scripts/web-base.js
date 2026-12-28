// Indique à Expo le dossier du site où la version web sera servie (GitHub Pages) : node scripts/web-base.js /dossier
// Modifie app.json du dossier courant ; utilisé seulement par la CI.
const fs = require("fs");
const base = process.argv[2];
if (!base) throw new Error("Dossier manquant : node scripts/web-base.js /dossier");
const cfg = JSON.parse(fs.readFileSync("app.json", "utf8"));
cfg.expo.experiments = { ...(cfg.expo.experiments || {}), baseUrl: base };
fs.writeFileSync("app.json", JSON.stringify(cfg, null, 2));
