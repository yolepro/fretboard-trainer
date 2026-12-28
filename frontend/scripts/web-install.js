// Version web d'essai sur iPhone : « Sur l'écran d'accueil » l'ouvre en plein écran, sans les barres de Safari
// (indispensable en paysage). node scripts/web-install.js dist/index.html
const fs = require("fs");
const file = process.argv[2];
const html = fs.readFileSync(file, "utf8");
const out = html
  .replace(/(<meta name="viewport" content=")([^"]*)"/, '$1$2, viewport-fit=cover"')
  .replace("</title>", '</title><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="FretStudio essai">');
if (!out.includes("viewport-fit=cover") || !out.includes("apple-mobile-web-app-capable")) throw new Error("index.html inattendu : " + file);
fs.writeFileSync(file, out);
