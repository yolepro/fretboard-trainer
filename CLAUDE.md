# FretStudio — règles de travail

Application Expo / React Native (iPhone, Android, web) pour apprendre le manche de la guitare.
Le code est dans `frontend/`. Toutes les commandes ci-dessous se lancent depuis `frontend/`.

## Vérifier avant chaque commit

- `yarn typecheck` : 0 erreur TypeScript (aucune tolérée).
- `yarn test` : tous les tests verts.
- La CI GitHub (`.github/workflows/ci.yml`) relance les deux à chaque push, sur toutes les branches.

## Développer en TDD

Cycle rouge → vert → refactor :

1. **Rouge** : écrire d'abord un test qui décrit le comportement attendu, et le voir échouer pour la bonne raison.
2. **Vert** : écrire le code minimal qui le fait passer.
3. **Refactor** : nettoyer, tests toujours verts.

Règles :

- **Tout bug commence par un test qui le reproduit.** Le test part dans le même commit que la correction.
- **Toute nouvelle règle musicale arrive avec son test** (gamme, position, voicing, rythmique, anticipation…).
- Préférer les tests qui couvrent **toutes les combinaisons** (12 tonalités × positions × progressions × modes)
  à un seul exemple : c'est là que se cachent les régressions. Garder aussi un exemple lisible, tiré d'un cas réel.
- Pour vérifier un test, le faire échouer une fois (remettre le bug, ou casser une valeur attendue).
- Les noms des tests sont en français et disent ce qu'un musicien constaterait
  (« E dorien, position 1 ½ : la penta de Gm7 complète en cases 3 à 6 »).
- Les valeurs attendues viennent de la musique (une forme connue, un schéma validé), pas d'une copie du résultat
  actuel du code, sauf pour un test de caractérisation qui fige un comportement déjà validé.

Où mettre la logique :

- La logique musicale vit dans des fonctions pures (`src/music`, `src/audio/patterns.ts`, `src/challenge`, `src/ear`),
  sans React : elle se teste directement.
- Un écran qui calcule quelque chose (temps restants, anticipation, pause, enchaînement, règles d'un défi) :
  sortir ce calcul dans une fonction pure ou un reducer avant d'y ajouter une fonctionnalité, puis le tester.
- Le son, les timings réels et le rendu sur téléphone ne se testent pas en unitaire : les vérifier à la main,
  ou par un test d'écran (Playwright sur la version web, voir `frontend/e2e/`).

Où mettre les tests :

- À côté du fichier testé : `src/music/impro.ts` → `src/music/impro.test.ts`.
- Composants : React Native Testing Library (`await render(...)`, `screen`, `fireEvent`), fichiers `*.test.tsx`.

## Versions et journal

- Chaque livraison incrémente la version dans **trois fichiers** : `frontend/package.json`, `frontend/app.json`
  et `APP_VERSION` dans `frontend/src/version.ts`.
- Ajouter en tête du journal de `src/version.ts` une ligne `// x.y.z — …` en français, qui décrit le changement
  du point de vue de l'utilisateur.
- Message de commit : `x.y.z — résumé en français`.
- **À chaque livraison, dire à l'utilisateur s'il doit recompiler l'appli installée** (simulateur, version compilée) :
  « Rebuild : non » ou « Rebuild : oui, parce que… ». Oui si une dépendance (`yarn.lock`), `app.json` (hors numéro de
  version) ou une image citée par `app.json` a changé (règle de `frontend/scripts/native-key.js`) ; non pour du code
  TypeScript, des sons ou des images de l'appli. Une version « autonome » se recompile à chaque fois.
- Mineure (x.y.0) pour une fonctionnalité, correctif (x.y.z) pour un bug.

## Types React Native 0.88

- Une référence sur une vue : `useRef<ViewRef>` / `ScrollViewRef` (`src/types/refs.ts`), pas `useRef<View>`.
