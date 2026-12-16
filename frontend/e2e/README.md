# Tests d'écran (à venir)

Tests de bout en bout sur la version web (Playwright), prévus à l'étape 8 du plan TDD.

- `ear-mock.js` : micro simulé pour l'onglet Oreille (repris de l'ancien agent de test, décembre 2026).
  À charger avec `page.addInitScript({ path })`. Il fournit `window.__play(midi)`, `window.__setFreq(hz)`
  (30 = silence), `__parseNote('G#2')`, `__q(testID)` et `__lastPlayed()`.
  Tenir une bonne note ~1 s, une mauvaise ~1,2 s, avec 300-400 ms de silence entre deux essais.
