// Single source of truth for the version shown in the app.
// Bump the minor number (middle digit) at each feature change so a reload can be verified on screen.
// Keep app.json and package.json "version" in sync.
//
// 1.74.0 — Shell voicings : rythme « II–V–I sur 2 mesures » (doublé) pour les II–V–I et les 12 tonalités : le II sur le 1, le V sur le 3, le I sur le 1 de la mesure suivante puis 3 temps pour la basse et la batterie seules ; la walking bass suit (2 notes sur les accords de 2 temps). Le moteur rythmique décrit désormais chaque accord par sa durée et ses attaques
// 1.73.0 — Shell voicings : « II–V–I dans les 12 tonalités » (cycle des quartes, shells fixés : II, V, puis 2 mesures de I par tonalité ; la pastille dit la tonalité en cours) ; accompagnement swing (walking bass, ride, charley sur 2 et 4, synthétisés) avec la guitare en Charleston swingué, tout mixé d’avance (iOS / Android) : rien ne se décale. Choix Swing / Guitare seule dans les réglages ; métronome désactivé par défaut avec le swing
// 1.72.2 — Shell voicings : le métronome bat bien les 4 temps (chaque temps a son propre son de clic : avec un seul, un clic encore en cours avalait les suivants et l’on n’entendait que des temps « Charleston ») ; sur le web, clics calés sur l’horloge audio comme les accords
// 1.72.1 — S’exercer › Shell voicings : une progression au nombre d’accords impair prend une mesure de plus (le dernier accord répété : II–V–I = Dm7 G7 C∆7 C∆7, cycle des quintes + C∆7) ; métronome (le 1 accentué), activé par défaut, bouton à côté de la boucle
// 1.72.0 — FS-53 : Shell voicings. Explorer › Accords › Shell voicings : les 2 formes (basse sur Mi 1–7–3, basse sur La 1–3–7) des 4 types (∆7, m7, 7, ø avec sa ♭5) dans une tonalité, l’autre forme en anneaux, partition et écoute. S’exercer › Arpèges › Shell voicings : une progression d’accords en shells, la basse passe de Mi à La pour que la main reste en place, la voix qui bouge entourée, l’accord suivant en anneaux, ce qui reste / glisse ; joué à la guitare en rythme Charleston (ou une attaque par mesure), tempo, boucle. Notes guides : la voix « Avec la fondamentale » est retirée (elle devient cet exercice)
// 1.71.6 — Progressions d’accords › Accords à 4 sons en position : de vrais accords (4 notes, une par corde, chaque note de l’accord une fois, 4 cases au plus) au lieu de toutes les notes de l’accord dans la position (un arpège). Drop 2 sur Ré-Sol-Si-Mi ou La-Ré-Sol-Si, drop 3 sinon ; le jeu de cordes et chaque renversement sont choisis pour toute la progression, les voix bougent le moins possible ; cordes non jouées en ×
// 1.71.5 — Progressions d’accords en paysage : à partir de 4 accords, les boutons d’accords passent sur 2 colonnes pour que la partition reste visible sans défiler
// 1.71.4 — FS-40 : Progressions d’accords en paysage. Le manche à gauche (environ 2/3) avec la tonalité, la progression et la façon de jouer dessous ; à droite, les boutons des accords en liste et la partition, qui suit l’accord joué. Boucle, tempo et lecture dans la ligne du haut
// 1.71.3 — Correctif : après une gamme brisée, Paires de triades et les arpèges reprenaient son titre-bouton et sa feuille de motifs (le choix de l’exercice de gamme restait « broken ») ; le motif ne s’applique plus qu’aux exercices de gamme
// 1.71.2 — Gammes brisées : le titre de l’exercice devient un bouton (cadre orange, flèche ▾) pour montrer qu’on y choisit la forme et le motif perso, en portrait comme en paysage
// 1.71.1 — Gammes brisées regroupées en 2 cartes : « par 3 » (123, 321, 124 + perso) et « par 4 » (1234, 4321, 3135 + perso). La forme se choisit dans la feuille du titre ; « Perso » : on touche 3 ou 4 degrés, le motif s’applique dès qu’il est complet
// 1.71.0 — FS-10 : nouvelle famille S’exercer › Gammes brisées. Par 3 (123 234…), par 3 à l’envers (321 432…), par 3 avec un saut (124 235…), par 4 (1234 2345…), par 4 à l’envers (4321 5432…), tierce et arpège (3135 4246…), et « Mon motif » : on compose son motif de 2 à 4 degrés. En position, toutes les gammes (sauf spéciales), montée puis miroir, partition, tempo et suivi comme les autres exercices de gamme ; le motif se change dans la feuille du titre
// 1.70.0 — FS-13 : S’exercer › Arpèges › Les notes guides. Seules la 3ce et la 7e de chaque accord d’une progression (celles d’Explorer, blues sur 12 mesures) ; la voix qui vient de bouger est entourée en turquoise, les notes de l’accord suivant en anneaux, et l’explication dit ce qui reste (=) et ce qui glisse (↓½). Voix : sur 2 cordes (Ré-Sol), dans la position, une ligne, avec la fondamentale. Nappe : basse + 3ce et 7e, en boucle, tempo, mesures par accord. Positions avec les flèches du manche. Paysage : manche et réglages à gauche, accords et explication à droite
// 1.69.8 — FS-52 : l’écran ne se met plus en veille pendant une lecture (gammes, arpèges, formes d’accords, progressions, harmonie, modes, S’exercer) ni pendant un défi en cours (manche et oreille) ; il peut se remettre en veille dès l’arrêt (expo-keep-awake)
// 1.69.7 — Formes d’accords (CAGED, barrés, power chords) : la lecture joue toutes les formes des boutons, pas seulement celles de la partition affichée ; la partition se recentre sur l’accord joué (en paysage comme en portrait). Accords ouverts inchangés
// 1.69.6 — Vocabulaire : « Progressions d’accords » (section et carte d’Explorer, feuille de choix, réglage du défi, Réglages, accueil) ; l’introduction devient « Une progression d’accords jouée en accords simples ou sans changer de position »
// 1.69.5 — Explorer › Accords : « Cadences » devient « Progressions » (section, carte, feuille de choix) ; vocabulaire adapté dans le défi Trouve l’accord de la tonalité, Réglages et l’accueil. Les noms consacrés restent (cadence andalouse, cadence rompue, II–V–I « la cadence du jazz »)
// 1.69.4 — Modes : chaque position existe en 1/2 et en 2/2 (une octave plus loin, quand elle tient sur le manche), dans l’ordre du manche ; numérotation Pos. 1–5 comme ailleurs ; chaque mode prend sa forme la plus proche, 2/2 comprises
// 1.69.3 — Modes : en paysage, la tonalité et les réglages passent sous le manche (sous les degrés) ; la position par défaut est celle de la tonique sur la corde de mi grave, sous l’index (C : cases 7–10)
// 1.69.2 — Modes en paysage : la tonalité et les réglages descendent en haut de la colonne de droite (ils étaient cachés dans la ligne du haut) ; manche plus large (cases 0 à 12 à l’écran, colonne de droite à 30 %)
// 1.69.1 — Modes : l’accompagnement devient une nappe de synthé douce (scies désaccordées filtrées, attaque et relâchement lents, fondu d’un accord à l’autre) et une basse ronde, synthétisées d’avance pour tout le tour et jouées en boucle par un seul lecteur ; « Préparation… » pendant le calcul
// 1.69.0 — S’exercer › Modes › « Les modes sur une tonique » (maquettes 50–52) : les 7 modes de la gamme majeure sur la même tonique, chacun sur son accord (Cmaj7(♯11) Lydien → Cm7♭5 Locrien), 4 mesures par défaut ; la note qui change entourée sur le manche et dans la formule ; accompagnement accord + basse en boucle, tempo ; réglages : ordre (clair → sombre, gamme, hasard), mesures, accompagnement, affichage ; position avec les flèches du manche ; paysage : manche sur 2/3, accords à droite
// 1.68.3 — Positions 2/2 : proposées seulement si toutes les notes de la 1/2 tiennent sur le manche (ex. Pos. 2 en C supprimée, gammes et arpèges) ; S’exercer › Arpèges : les flèches suivent aussi le manche (schémas et 2/2 triés par case de départ)
// 1.68.2 — Flèches du manche : plus de retour au début ; la flèche disparaît au bout du manche (première ou dernière position, premier ou dernier schéma) pour ne pas cacher une note
// 1.68.1 — Flèches du manche : l’ordre suit le manche (Pos. 1 → 5, puis les 2/2 une octave plus haut) ; « Tout le manche » devient un bouton à part, en haut à droite du manche (les flèches ramènent la dernière position)
// 1.68.0 — FS-50 : la position se change directement sur le manche (une flèche de chaque côté, la position en badge en haut) dans Explorer › Les gammes / Les arpèges et les exercices de S’exercer ; les arpèges à 4 sons changent de schéma de la même façon (E 1/2 → E 2/2 → D…) ; le bouton Position disparaît, « Départ » passe dans Affichage
// 1.67.4 — Feuille « Tonalité et mode » (nouveau titre partout) : sans les titres « Tonalité » / « Gamme » / « Type », la rosace est plus grande (paysage : toute la hauteur de la feuille ; portrait : jusqu’à 320 px)
// 1.67.3 — Feuille « Tonalité et gamme / arpège » en portrait : la rosace reste en haut et seule la liste défile (le défilement vers la gamme sélectionnée ne cache plus la rosace) ; rosace un peu plus petite en portrait
// 1.67.2 — Liste des gammes / accords (feuille « Tonalité et … ») : à l’ouverture, elle défile jusqu’à la gamme ou l’accord sélectionné (ex. mineure mélodique), en portrait comme en paysage
// 1.67.1 — FS-46 : en paysage, la feuille « Tonalité et … » met la rosace à gauche et la liste à droite (Les gammes, Les arpèges, exercices, accords barrés, CAGED) ; Power chords : la tonalité et le type (1-5 / 1-5-8) redeviennent deux boutons. FS-47 : dans les défis (Trouve la gamme…), la tonalité se choisit sur la rosace, « Au hasard » en dessous
// 1.67.0 — FS-42 : un seul bouton pour la tonalité et la couleur (« C · Dorien », « C∆7 · … », « C · Mineur 7 ») dans Explorer › Les gammes / Les arpèges, S’exercer (gammes et arpèges) et les formes d’accords (barrés, power chords, CAGED) ; il ouvre une feuille avec la rosace des tonalités (reste ouverte) puis la liste des gammes / types d’accord du contexte. Harmonie, Cadences et les triades sur 2 cordes n’ont qu’une tonalité : la rosace seule
// 1.66.9 — Crash d’Expo Go (simulateur) dans Trouve la gamme : le micro se coupait et repartait à chaque note touchée, et iOS plantait au redémarrage de l’entrée audio (installTap / AURemoteIO). Les redémarrages du micro sont maintenant espacés (450 ms mini, 150 ms après le changement de mode audio), une coupure brève n’atteint plus le flux natif, et la relance automatique ne se fait que si aucun son n’arrive (2 fois au plus)
// 1.66.8 — Étiquette « À VENIR » pour les défis désactivés (Défis) et les cartes pas encore faites (Explorer, au lieu de « Étape 2 »)
// 1.66.7 — Défis : « Trouve le degré » et « Trouve l’accord de la tonalité » désactivés (cartes grisées « En travaux », ne s’ouvrent plus) : pas utilisables en l’état
// 1.66.6 — Défis en paysage : les jeux sur 2 colonnes, comme Explorer (une carte dépliée ne rallonge pas sa voisine)
// 1.66.5 — Reconnais l’intervalle en paysage : le manche prend les deux tiers de la largeur, les choix le dernier tiers (2 colonnes, boutons qui remplissent la hauteur)
// 1.66.4 — Reconnais l’intervalle en paysage : les choix vont jusqu’au bord droit de l’écran (la place du menu n’était à réserver que sur la ligne du haut)
// 1.66.3 — Reconnais l’intervalle : largeur des boutons de choix en pixels (sur iPhone, chaque bouton prenait toute la largeur et la liste débordait en paysage) ; manche un peu plus grand en paysage (cases 0 à 12 à l’écran)
// 1.66.2 — Reconnais l’intervalle en paysage : la colonne des choix prend toute la hauteur de l’écran (les boutons grandissent pour la remplir) et un peu plus de largeur
// 1.66.1 — Reconnais l’intervalle : en paysage, les choix à droite du manche ; boutons plus petits sur 3 colonnes en Expert (plus de défilement) ; Défis et réglages des défis : la carte qui se déplie défile pour être visible en entier
// 1.66.0 — FS-38 : Défis › Entraîner l’oreille › « Reconnais l’intervalle » remplace « Rejoue l’intervalle » : l’intervalle est joué en arpège dès l’affichage et montré sur le manche (fondamentale 1, note ?), liste de choix, niveaux Débutant (3, 4, 5, 8), Intermédiaire (8 intervalles), Expert (les 12, en montant ou en descendant) ; records par niveau dans Mes résultats
// 1.65.3 — app.json : owner « yolepros-team » (le propriétaire du projet sur expo.dev), eas update refusait de publier
// 1.65.2 (branche feature/fs-18-cadences) — FS-37 micro sur iPhone, 2e correction : avant chaque reprise du micro, tous les sons (notes et sons de réponse) sont mis en pause (c’est ce que faisait « Écouter », qui débloquait la détection) ; le micro revient 450 ms après la fin du son ; s’il ne transmet plus rien pendant 1,5 s, un nouveau flux est lancé automatiquement
// 1.65.1 (branche feature/fs-18-cadences) — Défis au micro sur iPhone : après la première note plus rien n’était détecté (le micro se coupe pendant chaque son de réponse et un flux arrêté ne redémarre pas) ; chaque reprise du micro crée maintenant un nouveau flux, et les changements de mode audio ne se chevauchent plus
// 1.65.0 (branche feature/fs-18-cadences) — FS-36 : appuyer sur un onglet du menu (même celui en cours) ouvre toujours sa première page (Explorer, S’exercer, Défis) ; pendant un défi, la partie est mise en pause et une fenêtre demande « Reprendre le défi » ou « Quitter le défi »
// 1.64.0 (branche feature/fs-18-cadences) — Les Cadences passent de S’exercer à Explorer › Accords ; « La bible des accords › Les accords » devient la famille « Arpèges › Les arpèges » (filtre Arpèges) ; S’exercer garde Arpèges, Triades, Gammes
// 1.63.0 (branche feature/fs-18-cadences) — Explorer › Les formes à jouer : Écouter joue à la suite tous les accords affichés sur la partition (chacun une fois, selon le réglage), l’accord joué est sélectionné et la partition ne bouge pas pendant la lecture
// 1.62.1 (branche feature/fs-18-cadences) — Harmonie en paysage : en haut seulement la tonalité et Écouter ; Degrés / Fonctions, placement et corde de basse dans une barre en bas de l’écran
// 1.62.0 (branche feature/fs-18-cadences) — Harmonie : placement « Par corde » (toutes les fondamentales sur la corde choisie) ou « Par zone » (IΔ sur la corde choisie, les autres accords sur la corde 6, 5 ou 4 au plus près, 7 accords en 6 cases au plus) ; en paysage, Degrés / Fonctions en bas à gauche ; Cadences : chaque accord joué une seule fois au tempo (arpège, plaqué ou les deux), comme les formes d’accords
// 1.61.0 (branche feature/fs-18-cadences) — Harmonie : sélecteur « Basse sur la corde 6 · 5 · 4 », la corde allumée est celle affichée (corde 6 par défaut) ; nouvelles formes avec la fondamentale sur la corde 4 (drop 2) ; une seule position par accord, toujours sans corde à vide (cases 1 à 14)
// 1.60.2 (branche feature/fs-18-cadences) — Harmonie : chaque accord joué une seule fois (arpège, plaqué, ou arpège puis plaqué selon le réglage), comme les formes d’accords, au lieu d’une mesure répétée ; l’écran s’ouvre sur le degré I
// 1.60.1 (branche feature/fs-18-cadences) — FS-34 : le réglage « Accords : façon de jouer » (arpégé puis plaqué, plaqué, arpégé) s’applique aussi aux Cadences et à Harmonie (déjà appliqué aux formes d’accords et à Reconnais l’accord)
// 1.60.0 (branche feature/fs-18-cadences) — FS-33 : Harmonie › Les 7 degrés, Écouter joue tous les degrés à la suite (IΔ → VIIø → IΔ, une mesure chacun, le cadre du degré joué s’allume) ; toucher un cadre fait entendre son accord
// 1.59.2 (branche feature/fs-18-cadences) — FS-32 en paysage : glissière Degrés / Fonctions plus petite ; manche raccourci (cases 0 à 12) à gauche, cadres colorés des degrés (ou la progression) et explications à droite
// 1.59.1 (branche feature/fs-18-cadences) — FS-32 en paysage : sur une ligne en haut, tonalité, basse, glissière Degrés / Fonctions et bouton Écouter (à gauche du menu) ; manche entier à gauche avec les degrés ou la progression dessous, explications dans un panneau à droite
// 1.59.0 (branche feature/fs-18-cadences) — FS-32 : Explorer › Harmonie › Les degrés de la gamme (IΔ…VIIø en accords à 4 sons, fonctions tonique / sous-dominante / dominante, accords interchangeables et notes communes, vue Fonctions avec remplacement dans I – IV – V – I)
// 1.58.3 (branche feature/fs-18-cadences) — FS-8 : Fm et Bm barrés dans Accords ouverts ; FS-9 : en paysage, Doigts / Degrés rejoint le bouton Écouter (plus coupé)
// 1.58.2 (branche feature/fs-18-cadences) — Les accords avant les gammes : Explorer (La bible des accords, Les formes à jouer, puis Gammes ; filtres Tout · Accords · Gammes), S’exercer (Accords · Arpèges · Triades · Gammes), texte de l’Accueil
// 1.58.1 (branche feature/fs-18-cadences) — S’exercer : retour des familles Gammes · Arpèges · Triades, plus Accords (Cadences), avec les filtres Tout / par famille
// 1.58.0 (branche feature/fs-18-cadences) — FS-18 : S’exercer › Cadences (11 cadences par nom : Les bases du rock, Pop 4 accords, II–V–I…, en G par défaut, jouées en accords simples, triades en position ou accords à 4 sons en position ; manche, partition, boucle, tempo) ; Défis › Trouve l’accord de la tonalité (Débutant : fondamentale sur Mi ou La ; Intermédiaire : triades en position ; Expert : 4 sons en position ; cadences au choix, dans l’ordre ou mélangés ; micro ou toucher, records)
// 1.57.0 — Formes d’accords : le manche de Les gammes (apparence des Réglages, défilement et surbrillance de la zone comme une position) ; cordes à vide jouées remplies, autres formes en anneaux, × pour les cordes étouffées, barré dessiné ; ‹ › sous le manche en portrait
// 1.56.2 — Partition des formes : plus d’espace entre la portée et la tablature (lignes supplémentaires des notes graves)
// 1.56.1 — Formes d’accords : tablature plus aérée (les chiffres ne se chevauchent plus), portée plus grande en paysage, manche plus haut, titre réduit pour laisser la place à la pastille Doigts / Degrés
// 1.56.0 — Formes d’accords : portrait = positions (pastilles), tout le manche (la forme encadrée, les autres en anneaux), zoom ‹ ›, partition solfège + tab de toutes les formes du même accord ; paysage = tout le manche à gauche, partition à côté (nombre de mesures adapté à l’écran, centrée sur la forme en cours), Doigts / Degrés en pastille, Écouter en haut à droite
// 1.55.1 — Accords ouverts : ajout de F (barré case 1) et B (barré case 2) pour couvrir tous les accords des cases 0 à 5 ; mention sur la carte et sous le nom de l’accord
// 1.55.0 — 5 onglets : Accueil · Explorer · S’exercer · Défis · Réglages. Explorer = Gammes (Les gammes) + La bible des accords (Les accords) + Les formes à jouer : Accords ouverts, Accords barrés (formes de Mi / La), Power chords (1-5, 1-5-8), Système CAGED — doigts ou degrés, barré, ○ / ×, ‹ › entre les formes, écoute arpégé / plaqué ; Accords à 3 et 4 sons annoncés (étape 2). S’exercer = les exercices seuls
// 1.54.1 — Les gammes / Les accords : plus de sélecteur « Gammes · Accords / Triades » dans la feuille Gamme / Accord (la rubrique choisie le dit déjà)
// 1.54.0 — Nouvelle organisation en 4 onglets : Accueil · Apprendre · Défis · Réglages. Apprendre = une bibliothèque Explorer (Les gammes, Les accords) + S’exercer (exercices renommés : Montée & descente de gamme, Gamme par tierces…). Défis = Connaître le manche (Trouve la note, Trouve le degré, Trouve la gamme, Trouve le degré de l’accord) + Entraîner l’oreille (Rejoue la note, Rejoue l’intervalle, Reconnais l’accord à 4 niveaux) ; icônes micro / toucher sur les cartes
// 1.53.2 — Positions : la version 2/2 n’est proposée que si elle tient sur le manche (réglage du nombre de cases) et donne quelque chose à jouer ; sinon pas de badge 1/2, pas de bascule (exercices et Explorer)
// 1.53.1 — Manche : les exercices horizontaux (Tierces, Triades, Arpèges 7e horizontaux, Enchaînement de schémas) se placent sur le début du parcours (centré s’il tient à l’écran) ; le placement est redemandé une fois la largeur du manche connue (Android)
// 1.53.0 — iPhone : même principe qu’Android — gamme mixée à l’avance (fichier WAV dans le cache, expo-file-system) jouée par un seul lecteur, surbrillance pilotée par la position du son ; échantillons PCM communs (pcm.native.ts)
// 1.52.1 — Android : la surbrillance suit le son lui-même (position du lecteur, recalée sur ses rapports) à chaque image ; une image en retard ne s’empile plus, la note affichée saute directement à celle qu’on entend
// 1.52.0 — Android : la gamme (Explorer, exercices) est mixée à l’avance en un seul fichier son (décompte, notes, métronome) et jouée par un seul lecteur ; le rythme ne dépend plus du fil JavaScript. Mixage préparé pendant les temps morts après chaque changement ; repli sur la lecture note à note si le fichier ne se charge pas
// 1.51.1 — Trouve le degré › Intermédiaire : « Arpège 7 » (3, 5, 7) retiré, doublon des Piliers (1, 3, 5, 7)
// 1.51.0 — Une seule façon de choisir un jeu : carte dépliable partagée (GameCard) avec pastilles = un réglage par feuille, longueur, record et Démarrer · <jeu>. Oreille devient une liste de jeux (Joue sur ta guitare : Manche, Écoute & rejoue, Degrés d’accord, Intervalles ; Accords : ses 4 jeux), sans sélecteur de sections ni cadre ; Trouve la gamme et Perso passent en carte à pastilles ; Trouve le degré : la tonalité se change par sa pastille. Jeux décrits dans src/ear/games.ts et src/challenge/games.ts
// 1.50.0 — Réglages › Mes résultats : ce qui est enregistré par famille (Oreille, Challenges, Accords : records et parties) ; « Effacer mes résultats… » ouvre une feuille où l’on coche les familles à remettre à zéro (records, parties, points faibles), bouton « Tout effacer » / « Effacer : … » ; les écrans ouverts rechargent leurs records après effacement
// 1.49.1 — Corrections (tests sur simulateur) : paysage — le X des jeux d’Oreille et l’icône Résultats ne passent plus sous la pastille d’onglets, listes et réglages décalés de l’encoche ; Réinitialiser demande confirmation et efface aussi les records des Challenges et d’Accords ; choix d’accords recalculés après rotation ; plus de pause au lancement à cause de la demande du micro ; records d’Accords par jeu dans Mes résultats
// 1.49.0 — Vocabulaire : « tour » pour une étape de partie (Tour 3/5, Tours 3·5·10, 12 tours en 60 s), « manche » réservé à la guitare ; « partie » au lieu de « challenge » dans Oreille ; boutons « Démarrer · <jeu> » partout
// 1.48.2 — Oreille › Accords : titre de section « ACCORDS » comme les familles de S’exercer
// 1.48.1 — Oreille › Accords : explication en texte simple (plus de cadre qui ressemblait à un jeu), mise en page alignée sur S’exercer › Challenges
// 1.48.0 — Oreille › Accords : choix des jeux comme dans S’exercer (aucun présélectionné, le jeu choisi se déplie avec ses questions, son record et le bouton Démarrer) ; « façon de jouer » déplacée dans Réglages › Entraînement
// 1.47.4 — Oreille › Accords : l’accord précédent s’éteint (fondu) avant le suivant et après une bonne réponse ; arrêt aussi en quittant / Stop ; Safari iPhone : horloge audio réveillée au démarrage
// 1.47.3 — Oreille › Accords : les notes de l’accord sonnent ensemble (lecture polyphonique ; avant, chaque note coupait la précédente), échantillons préchargés
// 1.47.2 — Oreille › Accords : retour possible depuis les résultats (la section restait bloquée sur son bilan) ; titre du bilan = nom de la section, flèche de retour vers les jeux
// 1.47.1 — Oreille : glissière Jouer / Résultats remplacée par une icône Résultats dans l’en-tête (comme S’exercer), masquée sur le bilan ; bilans : « Changer les réglages » devient « Retour aux jeux »
// 1.47.0 — Oreille : nouvelle section « Accords » (un accord est joué, choisir son type : majeur / mineur, 4 triades avec quintes diminuée et augmentée, accords 7, tout ; arpégé et/ou plaqué ; correction réécoutable)
// 1.46.1 — Challenges : phrase « Réponse : … » retirée ; Réglages : test du micro et diapason déplacés dans Audio
// 1.46.0 — Challenges : pause automatique (chrono arrêté, micro coupé) quand on change d’onglet ou que l’appli passe en arrière-plan, bouton Reprendre ; Débutant : tonalité au choix (C par défaut) ; Intermédiaire « tonalité au hasard » : option toniques sans ♯ ni ♭
// 1.45.1 — Réglages › Entraînement : test du micro (niveau du signal, note reconnue, fréquence, écart en cents, netteté, avec les seuils utilisés par les jeux)
// 1.45.0 — Challenges : note touchée = la note jouée, note trouvée à la guitare = « tic » très court ; micro plus tolérant (seuil de netteté abaissé pour les bonnes notes, correction des erreurs d’octave, signal plus faible accepté) ; positions 1 → 5 qui démarrent au hasard, tirage mieux mélangé
// 1.44.2 — Challenges : la liste des jeux s’affiche aussi quand aucun jeu n’est ouvert
// 1.44.1 — Challenges : jeux « tout le manche » démarrés une fois le téléphone tourné ; aucun jeu présélectionné (on peut refermer un jeu) ; dépliage animé du jeu choisi ; chrono visible en paysage (marge du menu + zone sûre)
// 1.44.0 — Trouve le degré : le jeu sélectionné s’ouvre avec ses réglages, ses manches et le bouton Démarrer ; Résultats en icône dans l’en-tête ; « Répondre » déplacé dans Réglages › Entraînement ; « Les piliers » aussi en Débutant (1-3-5)
// 1.43.2 — Trouve le degré : « Les piliers » passe en Intermédiaire (1-3-5-7, tonalité au hasard), placé avant « Les couleurs » ; « Les 7 degrés » après « Les couleurs »
// 1.43.1 — Challenges en paysage : tout le manche sur toute la largeur (cases aux vraies proportions, position encadrée et éclairée, le reste assombri) et consigne sur une seule ligne
// 1.43.0 — Challenges : petit son à chaque note trouvée ; nouveau manche « mini-carte + zoom » (tout le manche en petit aux vraies proportions avec la position encadrée, la position en grand avec une case de contexte de chaque côté et les repères 3-5-7-9-12)
// 1.42.1 — Challenges : colonne des cordes à vide touchable sur le web (elle était de largeur nulle : manche bloquée) ; degrés tirés « en sac » (chacun sort avant qu’un autre revienne) ; après 3 erreurs (5 sur tout le manche) la réponse s’affiche, chrono en pause, puis manche suivante
// 1.42.0 — « Trouve le degré » : niveaux Débutant / Intermédiaire / Expert avec catégories (manches réglables par niveau) + Perso ; tout le manche (5 positions, toniques affichées) ; contre-la-montre 60 s ; records par niveau/catégorie ; carte « Degré sur tout le manche » dans la bibliothèque
// 1.41.1 — Challenges : « Trouve le degré » toujours un degré par manche (option « tous à la fois » retirée) ; manche : la case 0 (corde à vide) est une colonne courte avant le sillet
// 1.41.0 — Challenges : « Trouve le degré » mélange les degrés (un degré différent à chaque manche, ou tous à la fois), 5/10/20 manches ; « Trouve la gamme » : 1 manche par défaut, et avec plusieurs manches une gamme différente à chaque manche
// 1.40.0 (refonte) — S’exercer : famille Challenges (Trouve le degré, Trouve la gamme) : position à remplir en jouant (micro) ou en touchant, tonique affichée pour les degrés, ordre libre ou montant, manches 3/5/10, records, résultats par degré et carte du manche
// 1.39.0 (refonte) — Oreille : « Travailler cette zone » sur la carte du manche, étiquette « Point faible · raison » pendant le challenge, encadré « Tes progrès » au bilan ; paysage : chrono et bouton Arrêter à côté du menu
// 1.38.0 (refonte) — Oreille : mode « Mes points faibles » (score de faiblesse : ratés récents, lenteur vs ta médiane, oubli ; 7 notes sur 10 parmi les points faibles) ; choix Au hasard / Mes points faibles + bouton dans Mes notes
// 1.37.1 (refonte) — Oreille : bouton « Voir mes résultats » sur le bilan de fin de challenge
// 1.37.0 (refonte) — Oreille : onglet Résultats (records 5/10/20 avec date, courbe des dernières parties, carte du manche Vitesse/Justesse, tops rapides/lentes/sûres/fragiles) ; historique local des réponses, effaçable dans Réglages
// 1.36.1 (refonte) — Oreille : bonne note à la mauvaise hauteur → « trop grave / trop aiguë, joue-la plus aiguë / grave (sur la corde …) », sans numéro d’octave
// 1.36.0 (refonte) — Oreille : après 2 ratés, la réponse reste affichée jusqu’à ce que la bonne note soit jouée (chrono en pause pendant ce temps ; « Passer » reste possible)
// 1.35.2 (refonte) — Oreille : son de réussite plus doux (deux notes rondes montantes, moins fort)
// 1.35.1 (refonte) — Oreille : son cristal quand la note est juste, son grave et doux quand elle est fausse (micro en pause pendant le son)
// 1.35.0 (refonte) — Oreille/Manche : après 2 ratés, petit manche (cases 0–12) sous la note pendant 3 s ; encadré « Joue la note sur ta guitare » retiré
// 1.34.5 (refonte) — paysage : métronome et Jouer regroupés dans un carré arrondi au style des pastilles de réglage
// 1.34.4 (refonte) — rangées de sélecteurs qui défilent : un « > » discret à droite tant qu’il reste des choix cachés (non cliquable, disparaît en fin de rangée)
// 1.34.3 (refonte) — Explorer portrait : le titre n’affiche plus la tonalité et la gamme / l’accord (déjà sur les pastilles)
// 1.34.2 (refonte) — Explorer : sélecteur Gammes / Accords retiré de l’écran (il reste dans le menu de la pastille Gamme / Accord)
// 1.34.1 (refonte) — portrait : les pastilles ne sont plus écrasées quand l’écran est plein ; Explorer : partition, couleurs et intervalles défilent entre le manche et la barre de lecture
// 1.34.0 (refonte) — Explorer harmonisé avec S’exercer : portrait = titre, Gammes / Accords, pastilles (tonalité, gamme, position, affichage), barre de lecture en bas ; paysage = une rangée en haut (Explorer, tonalité, Gamme · abrégé, position, affichage, tempo + ▶), couleurs des degrés dans Affichage
// 1.33.0 (refonte) — S’exercer s’ouvre sur la bibliothèque d’exercices (cartes par famille : Gammes, Arpèges, Triades ; filtres) ; une carte ouvre l’écran d’exercice réglé ; bouton retour ; le titre montre la description de l’exercice
// 1.32.0 (refonte) — paysage S’exercer : une rangée en haut (exercice, tonalité, gamme abrégée, position, tempo + ▶ dans une pastille), plus de rangée en bas ; Explorer : tempo + ▶ dans une pastille, gamme abrégée en paysage ; note jouée plus écrite (trop rapide)
// 1.31.4 (refonte) — correctif : toucher un onglet plantait (navigation absente sur le web) ; repli sur le routeur
// 1.31.3 (refonte) — paysage : barre d’onglets compacte en haut à droite (icônes), toute la hauteur pour le manche ; barre d’onglets maison partout (plus la barre native iOS 26)
// 1.31.2 (refonte) — reprend la 1.30.5 de main : backend FastAPI / MongoDB supprimés, app 100 % locale
// 1.31.1 (refonte) — feuille Tempo : − / valeur / + tiennent sur petit écran, valeur centrée
// 1.31.0 (branche refonte-ecran-exercice) — onglets Explorer / S’exercer ; S’exercer : titre = exercice, pastilles (tonalité, gamme, position, variante, affichage) qui ouvrent chacune leur réglage, barre de lecture en bas (boucle, métronome, tempo, ▶) ; en paysage pastilles + lecture sur une seule rangée
// 1.30.5 — suppression du backend FastAPI et de la base MongoDB (jamais utilisés) : l’app est 100 % locale
// 1.30.4 — menus : même transparence que la rosace (80 %, sans flou)
// 1.30.3 — menu Exercice : hauteur fixe (le haut du menu ne bouge plus entre Gammes / Arpèges / Paires de triades), rubriques des paires dans le même ordre
// 1.30.2 — popups de réglage unifiés (même cadre, en-tête, marges et ordre des rubriques) ; cadre en transparence (flou sur iOS / web)
// 1.30.1 — métronome : sons programmés sur l’horloge audio (Web Audio) sur le web ; une boucle dure toujours un nombre entier de temps (plus de demi-temps au raccord)
// 1.30.0 — Doigté : nouvelle matière « Paires de triades » (IV et V de la tonalité, 5 positions, variantes Up / Down / Alterné, en triolets) ; « Arpèges 4 sons » renommé « Arpèges » ; noms d’accords des triades renversées sur la partition
// 1.29.2 — tous les exercices : la descente est l’exact miroir de la montée (groupe du haut rejoué à l’envers)
// 1.29.1 — arpège sur 2 cordes : la descente reprend toute la montée à l’envers (la note du haut est jouée deux fois)
// 1.29.0 — Arpèges horizontaux : « 3 sons sur 2 cordes » (triade sur Mi-La, Ré-Sol, Si-Mi), avec ou sans la 7e en tête de groupe, pour ∆, 7, m7 et Ø
// 1.28.8 — Manche : choix « Notes neutres » retiré du menu (il reste dans Réglages)
// 1.28.7 — Manche, accords : la partition et l’écoute reprennent toutes les notes de la position choisie
// 1.28.6 — en-tête téléphone : bouton lecture rond (44), boutons qui ne rétrécissent plus ni ne sortent de l’écran
// 1.28.5 — Doigté portrait : seul le nom de la gamme reste en haut à gauche ; position / schéma et détails de la note en bas à gauche
// 1.28.4 — paysage : détails de la note de nouveau dans l’en-tête
// 1.28.3 — décompte affiché dans le bouton Tempo ; détails de la note déplacés tout en bas (portrait) ; manche collé sous l’en-tête
// 1.28.2 — Manche : mention « Touchez une note pour l’écouter » supprimée
// 1.28.1 — Doigté : mention « exercice · nombre de notes » supprimée de la ligne d’information
// 1.28.0 — bouton rond Tempo dans l’en-tête : feuille « Tempo et lecture » (tempo, raccourcis, débit, boucle, métronome) ; menu en bouton rond sur téléphone
// 1.27.3 — en-tête : bouton Écouter / Jouer sans texte sur téléphone, bandeau orange « FRETSTUDIO · … » supprimé
// 1.27.2 — rosace : points du bouton recentrés ; relatif mineur de la tonalité choisie seulement entouré
// 1.27.1 — correctif web : le choix d’une tonalité dans la rosace plantait (position du clic absente sur le web)
// 1.27.0 — tonalité : bouton rond dans l’en-tête (Manche, Doigté) ouvrant une rosace en cercle des quintes ; sélecteur retiré des menus
// 1.26.1 — Doigté : sélecteur Gammes / Arpèges 4 sons au même style que Gammes / Accords de Manche
// 1.26.0 — Doigté : arpèges 4 sons (∆, 7, m7, Ø), 5 schémas Do / La / Sol / Fa / Ré, sur une position ou en horizontal (vers la caisse ou vers le sillet, d’un schéma au schéma voisin)
// 1.25.0 — Horizontal : triades sur 2 ou 3 cordes, triades 7e sur 2, 3 ou 4 cordes (répartition des notes choisie pour le plus petit écart)
// 1.24.0 — application bilingue : français / anglais (Réglages → Langue ; langue de l’appareil par défaut)
// 1.23.1 — nombre de cases du manche : 22 par défaut
// 1.23.0 — Réglages : nombre de cases du manche (20 à 24) ; le manche, les positions, l’écoute et les exercices s’adaptent
// 1.22.4 — Horizontal : plus de notes orphelines (un groupe n’existe que si toutes ses notes sont sur le manche, en bas comme en haut)
// 1.22.3 — correctif : le mode Horizontal plantait (fonction scaleCellsOnStrings supprimée par erreur en 1.21.0)
// 1.22.2 — décompte automatique : 1 mesure, ou une demi-mesure (affichée 3/4 puis 4/4) quand le tempo est sous 70 ; bouton Décompte supprimé
// 1.22.1 — partition : indication de tempo au-dessus de la clé (noire ou blanche = BPM)
// 1.22.0 — partition : chiffrage de mesure (4/4, 2/2 pour les triolets de noires) et nouvelle clé de sol ; triolets de noires : pulsation, tempo, décompte et métronome à la blanche ; décompte en mesures ; Manche : tempo, boucle, décompte et métronome dans le menu
// 1.21.0 — Doigté : débit des notes « Lent » (par défaut : un groupe sur 2 temps — noires, triolets de noires, croches ; tempos 110 / 85 / 70) ou « Normal » ; décompte 4 temps, 2 temps ou aucun ; la partition écrit les vraies valeurs de notes
// 1.20.2 — retour du tempo à la noire (annulation de la 1.20.1 : croches 80, triolets 60, doubles croches 50)
// 1.20.0 — tous les filtres passent dans le menu (bouton « Gamme / Accord » dans Manche, « Exercice » dans Doigté), visible en portrait et en paysage ; panneau du bas supprimé en portrait ; partition + tablature affichées par défaut (paysage : tablature si la hauteur le permet)
// 1.19.2 — note active : orange un peu moins foncé, plus proche du groupe à venir
// 1.19.1 — manche : la note active est entourée en orange foncé
// 1.19.0 — Horizontal : départ sur la fondamentale (position 1), « Tout le manche » affiche toutes les notes de la gamme sur les cordes choisies ; Doigté : le groupe de notes à venir est entouré en orange sur le manche
// 1.18.2 — Horizontal : cordes graves par défaut, exercice Gamme désactivé, le parcours part de la note la plus grave du degré choisi (E case 0, F# case 2…), étendue effective
// 1.18.1 — Doigté : tempo par défaut selon l’exercice (croches 80, triolets 60, doubles croches 50)
// 1.18.0 — Doigté : exercice horizontal (les groupes restent sur les mêmes cordes et montent le long du manche) ; choix des cordes, du premier accord et de l’étendue ; manche : seules les notes du parcours sont allumées
// 1.17.2 — exercice Tierces : plus de symboles m3 / M3 au-dessus de la partition
// 1.17.1 — Manche : en mode Gamme, la position 1 est affichée par défaut
// 1.17.0 — Manche : avec une position sélectionnée, la partition et « Écouter » couvrent toutes les notes de la position ; sélecteur de départ (note la plus grave / tonique)
// 1.16.2 — accueil : texte des fonctionnalités aligné à gauche, cadre centré
// 1.16.1 — accueil centré (web), partition sans rangée d’accords quand il n’y en a pas, menu Gamme : bas du panneau sans bande noire
// 1.16.0 — partition + tablature sous le manche (Manche et Doigté) synchronisées avec la surbrillance et l’écoute ; BPM à la noire saisi au clavier ; rythme réel (croches, triolets, doubles croches) ; métronome optionnel ; descente alignée sur les temps
// 1.15.1 — décompte en claves (4 sons garantis, un lecteur dédié par temps) ; séquenceur testé
// 1.15.0 — Doigté : lecture sans délai ni dérive (notes préchargées, horloge absolue, affichage allégé) et décompte de 4 temps avec cloche
// 1.14.0 — description des fonctionnalités sur la page d’accueil
// 1.13.2 — fond photo de studio aussi sur Oreille et Réglages
// 1.13.1 — nouveau fond d’écran : photo de studio de musique (noir et blanc), embarquée dans l’app
// 1.13.0 — page d’accueil (logo + version), nouveau logo FretStudio comme icône / écran de démarrage ; Manche devient le 2e onglet
// 1.12.1 — Doigté en paysage : le manche tient dans l’écran (infos dans l’en-tête, bande de notes réduite) et menu Gamme accessible
// 1.12.0 — nouvelle section Doigté (entre Manche et Oreille) : montée/descente en gamme, tierces, triades 1-3-5, triades 7e 1-3-5-7 sur une position, avec lecture, tempo, boucle
// 1.11.1 — positions des gammes spéciales complétées : plus aucune note manquante (ex. demi-ton/ton de Do P1 = 8–12, avec Mi et La en case 12), même schéma dans les 12 tonalités
// 1.11.0 — positions pour les gammes spéciales (fenêtres de 4–5 cases ancrées sur la tonique : chromatique 3, tons entiers 3, demi-ton/ton et ton/demi-ton 4) ; Écouter joue les notes affichées
// 1.10.0 — gammes spéciales : chromatique, tons entiers, demi-ton/ton, ton/demi-ton (manche entier uniquement, sans positions)
// 1.9.0 — position 2/2 coupée par la fin du manche : utilise l'octave du dessous, complète, avec les plus petits écarts (Sol P5 2/2 = cases 0–4)
// 1.8.1 — correctif iPhone : plantage (transform) en changeant plusieurs fois de style de manche
// 1.8.0 — boutons de position sans numéros de cases ; choix des étiquettes (notes / degrés) dans le menu Gamme (utile en mode horizontal)
// 1.7.0 — positions ancrées sur la fondamentale : Pos. 1 = box dont la tonique est la 1ʳᵉ note (pentatoniques) / 2ᵉ note (majeure) de la corde 6, même schéma dans les 12 tonalités (Sol P1 = 2–5, Do P1 = 7–10)
// 1.6.1 — changer de position remet tous les boutons de position sur 1/2
// 1.6.0 — positions de gamme = ensemble exact de notes : lues corde par corde elles se suivent dans la gamme, sans trou ni note répétée (Do P1 = 2–6, Sol P4 = 9–13...)
// 1.5.3 — Écouter : sur une position coupée par la fin du manche (2/2 de la dernière position), ne joue que les notes affichées
// 1.5.2 — positions de gamme complétées : plus aucune note manquante (ex. Do Pos. 2 = cases 4–8), vérifié sur 12 tonalités × 12 gammes
// 1.5.1 — « Écouter » part toujours de la fondamentale la plus grave de la position
// 1.5.0 — suppression du sélecteur Octave ; « Écouter » part de la tonique dans la position choisie, monte jusqu’à l’octave au-dessus et surligne chaque note sur le manche
// 1.4.1 — badges 1/2 (bleu) et 2/2 (ambre) bien distincts
// 1.4.0 — sélecteurs 1/2 · 2/2 des positions en badge arrondi coloré
// 1.3.0 — 5 styles de manche au choix (Réglages → Manche) : Studio, Palissandre, Érable miel, Ébène, Nuit indigo
// 1.2.0 — repères de touche en marron (se détachent des notes)
// 1.1.0 — positions décalées (ancienne Pos. 2 = Pos. 1) + bascule 1/2 ↔ 2/2 (position homologue +12 frets)
export const APP_VERSION = "1.74.0";
