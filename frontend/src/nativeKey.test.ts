// deploy.sh : quand faut-il régénérer le projet natif et recompiler l'appli ? Pas pour un simple numéro de version.
const { nativeKey, isStale } = require("../scripts/native-key.js") as {
  nativeKey: (lock: string, app: object, image: (path: string) => string) => string;
  isStale: (stamp: string | null, key: string, lock: string) => boolean;
};
const app = require("../app.json") as { expo: Record<string, unknown> };

const image = () => "image";
const key = (more: object = {}, lock = "lock1", img = image) => nativeKey(lock, { expo: { ...app.expo, ...more } }, img);

describe("Recompiler l’appli", () => {
  test("nouvelle version de l’appli, rien d’autre : non", () => {
    expect(isStale(key({ version: "1.0.0" }), key({ version: "2.0.0" }), "lock1")).toBe(false);
  });
  test("une dépendance, un plugin, une autorisation ou une icône a changé : oui", () => {
    const before = key();
    expect(isStale(before, key({}, "lock2"), "lock2")).toBe(true);
    expect(isStale(before, key({ plugins: ["expo-router"] }), "lock1")).toBe(true);
    expect(isStale(before, key({ ios: {} }), "lock1")).toBe(true);
    expect(isStale(before, key({}, "lock1", () => "autre image"), "lock1")).toBe(true);
  });
  test("jamais compilée : oui", () => expect(isStale(null, key(), "lock1")).toBe(true));
  test("compilée avec l’ancien deploy.sh (« dépendances app.json ») : non, tant que les dépendances sont les mêmes", () => {
    expect(isStale("lock1 abcdef\n", key(), "lock1")).toBe(false);
    expect(isStale("lock0 abcdef\n", key(), "lock1")).toBe(true);
  });
});
