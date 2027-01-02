#!/usr/bin/env node
/* global __dirname, Buffer */
/*
 * Le projet natif (ios/, android/) est-il encore bon, ou faut-il le régénérer et recompiler l'appli ? (deploy.sh)
 * Il dépend des dépendances (yarn.lock), de app.json sans le numéro de version, et des images que app.json cite.
 *   node scripts/native-key.js status ios   → absent | stale | ok
 *   node scripts/native-key.js stamp ios    → note que le projet natif vient d'être généré
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const hash = (x) => crypto.createHash("sha1").update(x).digest("hex");

/** `lock` : l'empreinte de yarn.lock. `image` : celle d'un fichier cité par app.json. */
function nativeKey(lock, app, image) {
  const expo = { ...app.expo };
  delete expo.version; // l'écran affiche celle de src/version.ts
  const text = JSON.stringify(expo);
  const files = [...new Set(text.match(/\.\/[^"]+\.(?:png|jpg|svg)/g) || [])].sort();
  return `v2 ${lock} ${hash(text + files.map((f) => `${f}:${image(f)}`).join())}`;
}

/** `stamp` : ce qui a été noté à la dernière génération (avant la 1.182.1 : « yarn.lock app.json »). */
function isStale(stamp, key, lock) {
  if (!stamp) return true;
  const s = stamp.trim();
  return s.startsWith("v2 ") ? s !== key : s.split(" ")[0] !== lock;
}

if (require.main === module) {
  const front = path.join(__dirname, "..");
  const [what, os] = process.argv.slice(2);
  if (!["status", "stamp"].includes(what) || !["ios", "android"].includes(os)) {
    console.error("Usage : native-key.js status|stamp ios|android");
    process.exit(2);
  }
  const dir = path.join(front, os);
  const file = path.join(dir, ".fretstudio-lock");
  const yarnLock = fs.readFileSync(path.join(front, "yarn.lock"));
  const lock = hash(Buffer.concat([Buffer.from(`blob ${yarnLock.length}\0`), yarnLock])); // comme git hash-object
  const image = (f) => (fs.existsSync(path.join(front, f)) ? hash(fs.readFileSync(path.join(front, f))) : "");
  const key = nativeKey(lock, JSON.parse(fs.readFileSync(path.join(front, "app.json"), "utf8")), image);
  if (what === "stamp") fs.writeFileSync(file, `${key}\n`);
  else if (!fs.existsSync(dir)) console.log("absent");
  else if (isStale(fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null, key, lock)) console.log("stale");
  else {
    fs.writeFileSync(file, `${key}\n`); // une ancienne note est remplacée par la nouvelle
    console.log("ok");
  }
}

module.exports = { nativeKey, isStale };
