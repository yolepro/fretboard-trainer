/**
 * The « Théorie » pages of Explorer: scales, arpeggios, the degrees, the chord shapes (open, barre, power, CAGED,
 * shells) and the chord progressions. Same plan and blocks as theory.ts; keyed by the screen's theory id (useTheory).
 */
import type { TheoryPage } from "@/src/help/theory";

const one = (xs: number[]) => xs.map((x) => [x]);
const idea = { fr: "Le principe", en: "The idea" };
const neck = { fr: "Sur le manche", en: "On the neck" };
const screen = { fr: "Sur cet écran", en: "On this screen" };
const tryIt = { fr: "Pour t’en servir", en: "How to use it" };

export const EXPLORE: Record<string, TheoryPage> = {
  // ---------------------------------------------------------------------------------------------------------------
  scales: {
    minutes: 4,
    tag: { fr: "explorer", en: "explore" },
    title: { fr: "Les gammes", en: "Scales" },
    summary: {
      fr: "Une gamme, c’est un choix de notes parmi les 12 : celles qui sonnent ensemble. Ici, toutes les gammes utiles, sur tout le manche.",
      en: "A scale is a choice of notes among the 12: the ones that sound good together. Here, every useful scale, over the whole neck.",
    },
    example: { label: { fr: "Majeure puis pentatonique mineure", en: "Major then minor pentatonic" }, play: { steps: one([0, 2, 4, 5, 7, 9, 11, 12, 12, 10, 7, 5, 3, 0]), ms: 230 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Toutes les gammes se décrivent par leurs **écarts** (ton, demi-ton) ou par leurs **degrés** (1, ♭3, 5…). La **majeure** sert de référence : les autres se lisent par rapport à elle — la mineure naturelle a ♭3, ♭6, ♭7 ; la pentatonique garde 5 notes sans demi-ton.",
          en: "Every scale is described by its **steps** (whole, half) or its **degrees** (1, ♭3, 5…). The **major** scale is the reference: the others read against it — natural minor has ♭3, ♭6, ♭7; the pentatonic keeps 5 notes with no half step.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }] },
      {
        t: "cards",
        items: [
          { title: { fr: "Majeure, mineures", en: "Major, minors" }, big: { fr: "7 notes", en: "7 notes" }, sub: { fr: "naturelle, harmonique, mélodique", en: "natural, harmonic, melodic" }, accent: true },
          { title: { fr: "Pentatoniques, blues", en: "Pentatonics, blues" }, big: { fr: "5–6 notes", en: "5–6 notes" }, sub: { fr: "sans demi-ton : tout sonne", en: "no half step: everything works" } },
          { title: { fr: "Modes, symétriques", en: "Modes, symmetric" }, big: { fr: "couleurs", en: "colours" }, sub: { fr: "dorien, lydien… tons entiers, diminuée", en: "Dorian, Lydian… whole tone, diminished" } },
        ],
      },
      { t: "h", text: neck },
      { t: "p", text: { fr: "La gamme couvre tout le manche ; on l’apprend en **5 positions** de 4 à 5 cases (les flèches ‹ › passent de l’une à l’autre). La tonique, en rouge, est le repère dans chaque position.", en: "The scale covers the whole neck; learn it in **5 positions** of 4 to 5 frets (the ‹ › arrows go from one to the next). The tonic, in red, is the landmark in each position." } },
      { t: "h", text: screen },
      {
        t: "steps",
        items: [
          { fr: "La pastille de la tonalité choisit la tonique et la gamme.", en: "The key pill picks the tonic and the scale." },
          { fr: "Touche un degré pour l’éclairer partout sur le manche (la tonique l’est par défaut).", en: "Tap a degree to light it everywhere on the neck (the tonic is lit by default)." },
          { fr: "« Affichage » : noms des notes ou degrés, doigtés, partition, tablature.", en: "“Display”: note names or degrees, fingerings, notation, tab." },
          { fr: "Le bouton lecture joue la position, avec la partition.", en: "The play button plays the position, with the notation." },
        ],
      },
      { t: "keep", text: { fr: "Une gamme = des écarts. Toutes se lisent par rapport à la majeure. 5 positions pour tout le manche.", en: "A scale = steps. All read against the major. 5 positions for the whole neck." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  chords: {
    minutes: 4,
    tag: { fr: "explorer", en: "explore" },
    title: { fr: "Les arpèges", en: "Arpeggios" },
    summary: {
      fr: "Les notes d’un accord, une à une, sur tout le manche : des triades aux accords de 13e.",
      en: "A chord’s notes, one by one, over the whole neck: from triads to 13th chords.",
    },
    example: { label: { fr: "Majeur, mineur, 7, ∆7", en: "Major, minor, 7, ∆7" }, play: { steps: [[0, 4, 7], [0, 3, 7], [0, 4, 7, 10], [0, 4, 7, 11]], ms: 900 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Un accord, c’est des **tierces empilées** sur une fondamentale. Trois notes : une **triade** (majeure, mineure, diminuée, augmentée). Quatre : un accord de **septième**. Au-delà, on ajoute la 9, la 11, la 13 — ce sont les mêmes notes que 2, 4 et 6, une octave plus haut.",
          en: "A chord is **stacked thirds** over a root. Three notes: a **triad** (major, minor, diminished, augmented). Four: a **seventh** chord. Beyond that, add the 9, 11, 13 — the same notes as 2, 4 and 6, an octave higher.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 2, role: "third" }, { i: 4, role: "fifth" }, { i: 6, role: "seventh" }], caption: { fr: "1 – 3 – 5 – 7, puis 9, 11, 13", en: "1 – 3 – 5 – 7, then 9, 11, 13" } },
      {
        t: "cards",
        items: [
          { title: { fr: "Triades", en: "Triads" }, big: { fr: "1 3 5", en: "1 3 5" }, sub: { fr: "maj, m, dim, aug, sus2, sus4", en: "maj, m, dim, aug, sus2, sus4" }, accent: true },
          { title: { fr: "Septièmes", en: "Sevenths" }, big: { fr: "1 3 5 7", en: "1 3 5 7" }, sub: { fr: "7, ∆7, m7, ø, °7, 6, m6", en: "7, ∆7, m7, ø, °7, 6, m6" } },
          { title: { fr: "Extensions", en: "Extensions" }, big: { fr: "9 11 13", en: "9 11 13" }, sub: { fr: "add9, 9, ∆9, m9, 11, m11, 13", en: "add9, 9, ∆9, m9, 11, m11, 13" } },
        ],
      },
      { t: "small", text: { fr: "Les **sus** remplacent la tierce par la 2 ou la 4 : ni majeur ni mineur, un son ouvert, en suspens.", en: "**Sus** chords replace the third with the 2 or the 4: neither major nor minor, an open, suspended sound." } },
      { t: "h", text: neck },
      { t: "p", text: { fr: "Chaque note porte la couleur de son rôle : rouge la fondamentale, puis tierce, quinte, septième. Sur tout le manche, on voit les mêmes formes revenir d’une octave à l’autre.", en: "Each note wears its role’s colour: red for the root, then third, fifth, seventh. Over the whole neck you see the same shapes come back octave after octave." } },
      { t: "h", text: screen },
      {
        t: "steps",
        items: [
          { fr: "La pastille de la tonalité choisit la fondamentale et le type d’accord.", en: "The key pill picks the root and the chord type." },
          { fr: "Écoute-le arpégé puis plaqué, avec la partition.", en: "Hear it arpeggiated then strummed, with the notation." },
          { fr: "Compare deux types voisins (∆7 et 7, m7 et ø) : une seule note change.", en: "Compare two close types (∆7 and 7, m7 and ø): only one note changes." },
        ],
      },
      { t: "keep", text: { fr: "Des tierces empilées : 3 notes = triade, 4 = septième, puis 9, 11, 13.", en: "Stacked thirds: 3 notes = triad, 4 = seventh, then 9, 11, 13." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  degrees: {
    minutes: 5,
    tag: { fr: "harmonie", en: "harmony" },
    title: { fr: "Les degrés de la gamme", en: "The degrees of the scale" },
    summary: {
      fr: "Les 7 accords d’une tonalité, leur rôle (repos, départ, tension) et ceux qu’on peut échanger.",
      en: "The 7 chords of a key, their role (rest, departure, tension) and which ones can be swapped.",
    },
    example: { label: { fr: "I – IV – V – I", en: "I – IV – V – I" }, play: { steps: [[0, 4, 7, 11], [5, 9, 12, 16], [7, 11, 14, 17], [0, 4, 7, 11]], ms: 1000 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Sur chaque note de la gamme, on construit un accord avec les seules notes de la gamme. On les numérote en **chiffres romains** : c’est ce qui permet de parler d’une progression dans n’importe quelle tonalité (« un II–V–I »).",
          en: "On each note of the scale, build a chord with the scale’s notes only. Number them in **Roman numerals**: that is how you can talk about a progression in any key (“a II–V–I”).",
        },
      },
      { t: "diatonic", kind: "sevenths" },
      { t: "h", text: { fr: "Trois fonctions", en: "Three functions" } },
      {
        t: "cards",
        items: [
          { title: { fr: "Tonique", en: "Tonic" }, big: { fr: "I · III · VI", en: "I · III · VI" }, sub: { fr: "le repos, la maison", en: "rest, home" }, accent: true },
          { title: { fr: "Sous-dominante", en: "Subdominant" }, big: { fr: "IV · II", en: "IV · II" }, sub: { fr: "on s’éloigne", en: "moving away" } },
          { title: { fr: "Dominante", en: "Dominant" }, big: { fr: "V · VII", en: "V · VII" }, sub: { fr: "la tension qui veut revenir", en: "tension that wants home" } },
        ],
      },
      { t: "cadence" },
      { t: "h", text: { fr: "Les accords qui s’échangent", en: "Chords that swap" } },
      {
        t: "p",
        text: {
          fr: "Deux accords de la même fonction partagent 2 ou 3 notes : on peut **remplacer** l’un par l’autre sans casser la progression. VIm7 remplace IΔ (son **relatif**), IIm7 remplace IVΔ, VIIø remplace V7.",
          en: "Two chords with the same function share 2 or 3 notes: you can **replace** one with the other without breaking the progression. VIm7 replaces IΔ (its **relative**), IIm7 replaces IVΔ, VIIø replaces V7.",
        },
      },
      { t: "h", text: screen },
      {
        t: "steps",
        items: [
          { fr: "« Les 7 degrés » : écoute-les et vois-les sur le manche, par corde ou par zone.", en: "“The 7 degrees”: hear them and see them on the neck, by string or by area." },
          { fr: "« Fonctions » : touche un accord de I – IV – V – I pour le remplacer, et écoute la différence.", en: "“Functions”: tap a chord of I – IV – V – I to replace it, and hear the difference." },
        ],
      },
      { t: "keep", text: { fr: "Tonique (I, III, VI), sous-dominante (IV, II), dominante (V, VII). Même fonction = accords échangeables.", en: "Tonic (I, III, VI), subdominant (IV, II), dominant (V, VII). Same function = swappable chords." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  open: {
    minutes: 3,
    tag: { fr: "accords", en: "chords" },
    title: { fr: "Accords ouverts", en: "Open chords" },
    summary: {
      fr: "Les premiers accords de la guitare, près du sillet, avec des cordes à vide : pleins, sonores, faciles.",
      en: "The guitar’s first chords, near the nut, with open strings: full, ringing, easy.",
    },
    example: { label: { fr: "I – vi – IV – V", en: "I – vi – IV – V" }, play: { steps: [[0, 7, 12, 16], [-3, 4, 9, 12], [-7, 0, 5, 9], [-5, 2, 7, 11]], ms: 950 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Un accord **ouvert** utilise des **cordes à vide** : elles sonnent sans qu’on appuie, ce qui laisse peu de doigts à placer et donne un son riche. Ils vivent dans les **cases 0 à 5**.",
          en: "An **open** chord uses **open strings**: they ring without being pressed, which leaves few fingers to place and gives a rich sound. They live in **frets 0 to 5**.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 2, role: "third" }, { i: 4, role: "fifth" }], caption: { fr: "Toujours 1, 3, 5 — doublées sur plusieurs cordes", en: "Always 1, 3, 5 — doubled on several strings" } },
      { t: "h", text: neck },
      { t: "p", text: { fr: "C, A, G, E, D et leurs mineurs (Am, Em, Dm) et leurs 7. **F, B, Fm et Bm** n’ont pas de vraie forme ouverte : ils se jouent **barrés**. La fondamentale doit être la note la plus grave : ne gratte pas les cordes au-dessous (indiquées ×).", en: "C, A, G, E, D, their minors (Am, Em, Dm) and their 7ths. **F, B, Fm and Bm** have no real open shape: they are played **barre**. The root should be the lowest note: don’t strum the strings below it (marked ×)." } },
      { t: "h", text: tryIt },
      {
        t: "steps",
        items: [
          { fr: "Pose tous les doigts en même temps, puis gratte.", en: "Place all fingers at once, then strum." },
          { fr: "Écoute l’accord arpégé : chaque corde doit sonner clair.", en: "Hear the chord arpeggiated: every string should ring clear." },
          { fr: "Enchaîne deux accords en gardant les doigts communs en place.", en: "Change between two chords keeping the shared fingers in place." },
        ],
      },
      { t: "keep", text: { fr: "Des cordes à vide, cases 0 à 5. La fondamentale en bas. F et B : barrés.", en: "Open strings, frets 0 to 5. Root at the bottom. F and B: barre." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  barre: {
    minutes: 3,
    tag: { fr: "accords", en: "chords" },
    title: { fr: "Accords barrés", en: "Barre chords" },
    summary: {
      fr: "Une forme d’accord ouvert, l’index en barre à la place du sillet : la même forme se déplace partout.",
      en: "An open chord shape, the index finger barring in place of the nut: the same shape moves anywhere.",
    },
    example: { label: { fr: "Majeur puis mineur, forme de Mi", en: "Major then minor, E shape" }, play: { steps: [[0, 7, 12, 16, 19, 24], [0, 7, 12, 15, 19, 24]], ms: 1200 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "L’index **remplace le sillet** : il appuie toutes les cordes sur une case, et les autres doigts font une forme d’accord ouvert juste au-dessus. Déplacer la barre d’une case monte l’accord d’un demi-ton.",
          en: "The index **replaces the nut**: it presses every string on one fret, and the other fingers make an open chord shape just above. Moving the barre one fret raises the chord a half step.",
        },
      },
      {
        t: "cards",
        items: [
          { title: { fr: "Forme de Mi", en: "E shape" }, big: { fr: "basse sur Mi", en: "root on E" }, sub: { fr: "6 cordes, le plus plein", en: "6 strings, the fullest" }, accent: true },
          { title: { fr: "Forme de La", en: "A shape" }, big: { fr: "basse sur La", en: "root on A" }, sub: { fr: "5 cordes, plus léger", en: "5 strings, lighter" } },
        ],
      },
      { t: "h", text: neck },
      { t: "p", text: { fr: "Pour trouver un accord : cherche sa fondamentale sur la corde de Mi ou de La, et pose la forme. Chaque forme existe en **majeur, mineur, 7, m7 et maj7** : un ou deux doigts changent.", en: "To find a chord: look for its root on the E or A string, and place the shape. Each shape comes in **major, minor, 7, m7 and maj7**: one or two fingers change." } },
      { t: "h", text: tryIt },
      {
        t: "steps",
        items: [
          { fr: "Le pouce derrière le manche, l’index bien droit, près de la frette.", en: "Thumb behind the neck, index straight, close to the fret." },
          { fr: "Vérifie chaque corde une à une : arpège l’accord.", en: "Check each string one by one: arpeggiate the chord." },
          { fr: "Passe de la forme de Mi à celle de La pour le même accord.", en: "Go from the E shape to the A shape for the same chord." },
        ],
      },
      { t: "keep", text: { fr: "L’index fait le sillet. Fondamentale sur Mi ou sur La, et la forme suit.", en: "The index is the nut. Root on E or A, and the shape follows." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  power: {
    minutes: 2,
    tag: { fr: "accords", en: "chords" },
    title: { fr: "Power chords", en: "Power chords" },
    summary: {
      fr: "Deux ou trois notes, la fondamentale et la quinte : l’accord du rock, ni majeur ni mineur.",
      en: "Two or three notes, the root and the fifth: the rock chord, neither major nor minor.",
    },
    example: { label: { fr: "Un petit riff", en: "A little riff" }, play: { steps: [[0, 7], [0, 7], [5, 12], [7, 14], [0, 7, 12]], ms: 420 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Un **power chord** n’a pas de tierce : seulement la **fondamentale** et la **quinte** (« 5 », comme dans E5), parfois l’**octave** en plus. Sans tierce, il n’est ni majeur ni mineur : il marche partout, et il sonne net même avec beaucoup de saturation.",
          en: "A **power chord** has no third: only the **root** and the **fifth** (“5”, as in E5), sometimes the **octave** too. With no third it is neither major nor minor: it works everywhere, and it stays clear even with lots of distortion.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 4, role: "fifth" }], caption: { fr: "1 – 5 (– 8)", en: "1 – 5 (– 8)" } },
      { t: "h", text: neck },
      { t: "p", text: { fr: "La même forme partout : fondamentale sur **Mi, La ou Ré**, la quinte deux cases plus loin sur la corde suivante, l’octave juste en dessous. Un seul geste pour tous les accords.", en: "The same shape everywhere: root on **E, A or D**, the fifth two frets up on the next string, the octave right below. One gesture for every chord." } },
      { t: "h", text: tryIt },
      {
        t: "steps",
        items: [
          { fr: "Index sur la fondamentale, annulaire (et auriculaire) sur la quinte et l’octave.", en: "Index on the root, ring finger (and pinky) on the fifth and octave." },
          { fr: "Étouffe les autres cordes avec la paume ou les doigts libres.", en: "Mute the other strings with your palm or free fingers." },
          { fr: "Déplace la forme sans la défaire.", en: "Move the shape without undoing it." },
        ],
      },
      { t: "keep", text: { fr: "1 et 5, sans tierce. Une forme, sur Mi, La ou Ré.", en: "1 and 5, no third. One shape, on E, A or D." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  caged: {
    minutes: 4,
    tag: { fr: "accords", en: "chords" },
    title: { fr: "Système CAGED", en: "The CAGED system" },
    summary: {
      fr: "Les 5 formes d’accords ouverts — C, A, G, E, D — mises bout à bout : le même accord sur tout le manche.",
      en: "The 5 open chord shapes — C, A, G, E, D — put end to end: the same chord over the whole neck.",
    },
    example: { label: { fr: "Le même accord, plus haut", en: "The same chord, higher up" }, play: { steps: [[0, 4, 7, 12, 16], [7, 12, 16, 19], [12, 16, 19, 24, 28]], ms: 950 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Il n’y a que **5 formes** d’accord majeur ouvert : C, A, G, E, D. Déplacées avec une barre, elles donnent **n’importe quel accord** à 5 endroits du manche, et elles s’emboîtent dans cet ordre : C → A → G → E → D → C…",
          en: "There are only **5** open major chord **shapes**: C, A, G, E, D. Moved with a barre, they give **any chord** in 5 places on the neck, and they fit together in this order: C → A → G → E → D → C…",
        },
      },
      {
        t: "cards",
        items: [
          { title: { fr: "Forme", en: "Shape" }, big: { fr: "C A G E D", en: "C A G E D" }, sub: { fr: "dans cet ordre, en montant", en: "in that order, going up" }, accent: true },
          { title: { fr: "Lien", en: "Link" }, big: { fr: "5 positions", en: "5 positions" }, sub: { fr: "chaque forme = une position de la gamme", en: "each shape = one scale position" } },
        ],
      },
      { t: "h", text: neck },
      { t: "p", text: { fr: "Deux formes voisines **partagent des notes** : le haut de l’une est le bas de la suivante. Et chaque forme correspond à une **position de la gamme** : connaître l’accord, c’est déjà connaître la gamme autour.", en: "Two neighbouring shapes **share notes**: the top of one is the bottom of the next. And each shape matches a **scale position**: knowing the chord already means knowing the scale around it." } },
      { t: "h", text: screen },
      {
        t: "steps",
        items: [
          { fr: "Choisis l’accord, puis passe d’une forme à la suivante avec les flèches.", en: "Choose the chord, then go from one shape to the next with the arrows." },
          { fr: "Repère la fondamentale (rouge) dans chaque forme.", en: "Find the root (red) in each shape." },
          { fr: "Écoute arpégé puis plaqué : c’est le même accord, plus ou moins aigu.", en: "Hear it arpeggiated then strummed: the same chord, higher or lower." },
        ],
      },
      { t: "keep", text: { fr: "C-A-G-E-D : 5 formes qui s’emboîtent, une par position de la gamme.", en: "C-A-G-E-D: 5 shapes that fit together, one per scale position." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  three: {
    minutes: 4,
    title: { fr: "Accords à 3 sons", en: "3-note chords" },
    summary: { fr: "Un accord est une recette de degrés. Change un seul degré d’une case, et l’accord change de nom.", en: "A chord is a recipe of degrees. Change a single degree by one fret, and the chord changes its name." },
    example: { label: { fr: "Majeur, mineur, diminué", en: "Major, minor, diminished" }, play: { steps: [[0, 4, 7], [0, 3, 7], [0, 3, 6]], ms: 1200 } },
    blocks: [
      { t: "h", text: idea },
      { t: "p", text: { fr: "Prends une note sur deux dans la gamme majeure, en partant de la tonique : **1, 3, 5**. Ces trois notes forment l’accord majeur.", en: "Take every other note of the major scale, starting from the tonic: **1, 3, 5**. These three notes make the major chord." } },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 2, role: "third" }, { i: 4, role: "fifth" }], caption: { fr: "1, 3 et 5 dans la gamme majeure", en: "1, 3 and 5 in the major scale" } },
      { t: "p", text: { fr: "Un degré, c’est une **distance** depuis la tonique : la tierce est **4 cases** plus haut, la quinte **7 cases** plus haut, sur une même corde. Cette distance ne dépend pas de la tonalité.", en: "A degree is a **distance** from the tonic: the third is **4 frets** higher, the fifth **7 frets** higher, on one string. That distance does not depend on the key." } },
      { t: "h", text: { fr: "Le rôle de chaque degré", en: "What each degree does" } },
      {
        t: "cards",
        items: [
          { title: { fr: "Le 1, la tonique", en: "The 1, the tonic" }, big: { fr: "le nom", en: "the name" }, sub: { fr: "le C de Cm, C° ou C aug", en: "the C of Cm, C° or C aug" }, accent: true },
          { title: { fr: "Le 3, la tierce", en: "The 3, the third" }, big: { fr: "la couleur", en: "the colour" }, sub: { fr: "3 : majeur, clair · ♭3 : mineur, sombre", en: "3: major, bright · ♭3: minor, dark" } },
          { title: { fr: "Le 5, la quinte", en: "The 5, the fifth" }, big: { fr: "la stabilité", en: "the stability" }, sub: { fr: "5 : stable · ♭5 : tendu · ♯5 : suspendu", en: "5: stable · ♭5: tense · ♯5: floating" } },
        ],
      },
      { t: "h", text: { fr: "Quatre recettes", en: "Four recipes" } },
      {
        t: "cards",
        items: [
          { title: { fr: "Majeur", en: "Major" }, big: { fr: "1 3 5", en: "1 3 5" }, sub: { fr: "0, 4, 7 cases", en: "0, 4, 7 frets" }, accent: true },
          { title: { fr: "Mineur", en: "Minor" }, big: { fr: "1 ♭3 5", en: "1 ♭3 5" }, sub: { fr: "0, 3, 7 cases", en: "0, 3, 7 frets" } },
          { title: { fr: "Diminué", en: "Diminished" }, big: { fr: "1 ♭3 ♭5", en: "1 ♭3 ♭5" }, sub: { fr: "0, 3, 6 cases", en: "0, 3, 6 frets" } },
          { title: { fr: "Augmenté", en: "Augmented" }, big: { fr: "1 3 ♯5", en: "1 3 ♯5" }, sub: { fr: "0, 4, 8 cases", en: "0, 4, 8 frets" } },
        ],
      },
      { t: "h", text: { fr: "Les renversements", en: "The inversions" } },
      { t: "p", text: { fr: "Les trois notes peuvent changer d’ordre : **1 3 5**, **3 5 1** ou **5 1 3**, du grave à l’aigu. Le nom de l’accord reste le même, seule la note du bas change. Sur trois cordes voisines, cela donne trois formes qui se suivent le long du manche.", en: "The three notes can change order: **1 3 5**, **3 5 1** or **5 1 3**, from low to high. The chord keeps its name, only the bottom note changes. On three neighbouring strings that makes three shapes, one after the other along the neck." } },
      { t: "h", text: { fr: "Trois notes, mais pas une triade", en: "Three notes, but not a triad" } },
      { t: "p", text: { fr: "En jazz, tu croiseras le **shell voicing** : trois notes aussi, mais **1, 3 et 7**. C’est un accord de septième dont on enlève la quinte ; il garde la couleur et laisse de la place aux autres. Pour t’y exercer : S’exercer › Shell voicings.", en: "In jazz you will meet the **shell voicing**: three notes too, but **1, 3 and 7**. It is a seventh chord without its fifth; it keeps the colour and leaves room for the others. To practise it: Practice › Shell voicings." } },
      { t: "h", text: screen },
      {
        t: "steps",
        items: [
          { fr: "Touche le **3** : une seule note recule d’une case, l’accord devient mineur.", en: "Touch the **3**: one note moves back a fret, the chord becomes minor." },
          { fr: "Touche le **5** : le mineur devient diminué. Compare avec le bouton qui montre l’avant et l’après.", en: "Touch the **5**: minor becomes diminished. Compare with the button that shows before and after." },
          { fr: "Avec les flèches, passe par les trois renversements et cherche où est le **1** dans chaque forme.", en: "With the arrows, go through the three inversions and find the **1** in each shape." },
          { fr: "Change de cordes, puis de tonalité : les distances restent les mêmes.", en: "Change strings, then key: the distances stay the same." },
        ],
      },
      { t: "keep", text: { fr: "Le 1 donne le nom, le 3 dit majeur ou mineur, le 5 dit stable ou tendu. Une case change tout.", en: "The 1 gives the name, the 3 says major or minor, the 5 says stable or tense. One fret changes everything." } },
    ],
  },

  four: {
    minutes: 5,
    tag: { fr: "jazz", en: "jazz" },
    title: { fr: "Accords à 4 sons", en: "4-note chords" },
    summary: { fr: "On ajoute un degré, la septième. Elle dit si l’accord se pose ou s’il demande une suite.", en: "One more degree, the seventh. It says whether the chord settles or wants to move on." },
    example: { label: { fr: "∆7, 7, m7, ø, °7 : une note à la fois", en: "∆7, 7, m7, ø, °7: one note at a time" }, play: { steps: [[0, 4, 7, 11], [0, 4, 7, 10], [0, 3, 7, 10], [0, 3, 6, 10], [0, 3, 6, 9]], ms: 1300 } },
    blocks: [
      { t: "h", text: { fr: "De 3 à 4 sons", en: "From 3 to 4 notes" } },
      { t: "p", text: { fr: "Pars de l’accord de **D** ouvert. Sur les 4 cordes aiguës, il contient **1 5 1 3** : la tonique y est deux fois. Descends la tonique de la corde de Si.", en: "Start from the open **D** chord. On the 4 high strings it holds **1 5 1 3**: the tonic is there twice. Lower the tonic on the B string." } },
      {
        t: "cards",
        items: [
          { title: { fr: "D", en: "D" }, big: { fr: "1 5 1 3", en: "1 5 1 3" }, sub: { fr: "cases 0 2 3 2", en: "frets 0 2 3 2" }, accent: true },
          { title: { fr: "Une case plus bas : D∆7", en: "One fret lower: D∆7" }, big: { fr: "1 5 7 3", en: "1 5 7 3" }, sub: { fr: "cases 0 2 2 2", en: "frets 0 2 2 2" } },
          { title: { fr: "Deux cases plus bas : D7", en: "Two frets lower: D7" }, big: { fr: "1 5 ♭7 3", en: "1 5 ♭7 3" }, sub: { fr: "cases 0 2 1 2", en: "frets 0 2 1 2" } },
        ],
      },
      { t: "p", text: { fr: "La septième majeure est donc **1 case sous la tonique**, la ♭7 **2 cases sous la tonique**. C’est le moyen le plus rapide de les trouver.", en: "So the major seventh is **1 fret below the tonic**, the ♭7 **2 frets below the tonic**. That is the quickest way to find them." } },
      { t: "h", text: { fr: "Une note à la fois", en: "One note at a time" } },
      {
        t: "cards",
        items: [
          { title: { fr: "∆7", en: "∆7" }, big: { fr: "1 3 5 7", en: "1 3 5 7" }, sub: { fr: "doux, posé", en: "soft, settled" }, accent: true },
          { title: { fr: "7 : la septième descend", en: "7: the seventh drops" }, big: { fr: "1 3 5 ♭7", en: "1 3 5 ♭7" }, sub: { fr: "il demande une suite", en: "it wants to move on" } },
          { title: { fr: "m7 : la tierce descend", en: "m7: the third drops" }, big: { fr: "1 ♭3 5 ♭7", en: "1 ♭3 5 ♭7" }, sub: { fr: "sombre et doux", en: "dark and soft" } },
          { title: { fr: "ø : la quinte descend", en: "ø: the fifth drops" }, big: { fr: "1 ♭3 ♭5 ♭7", en: "1 ♭3 ♭5 ♭7" }, sub: { fr: "instable", en: "unstable" } },
          { title: { fr: "°7 : la septième descend encore", en: "°7: the seventh drops again" }, big: { fr: "1 ♭3 ♭5 ♭♭7", en: "1 ♭3 ♭5 ♭♭7" }, sub: { fr: "très tendu", en: "very tense" } },
        ],
      },
      { t: "h", text: { fr: "Pourquoi « drop »", en: "Why “drop”" } },
      { t: "p", text: { fr: "Joue C∆7 avec les notes dans l’ordre, tierce en bas : **E G B C**, cases 14 12 12 8. Il faut couvrir **7 cases**, c’est trop. Prends la **2e note en partant du haut**, le B, et descends-la d’une octave (*drop*, laisser tomber) : **B E G C**, cases 9 9 8 8. L’accord tient sous la main : c’est un **Drop 2**.", en: "Play C∆7 with the notes in order, third at the bottom: **E G B C**, frets 14 12 12 8. You would have to cover **7 frets**, which is too much. Take the **2nd note from the top**, the B, and drop it an octave: **B E G C**, frets 9 9 8 8. The chord now fits the hand: that is a **Drop 2**." } },
      { t: "p", text: { fr: "En **Drop 3**, c’est la 3e note en partant du haut qui descend. La basse s’éloigne et on saute une corde : étouffe-la avec le doigt qui joue la basse. Cette forme convient bien pour accompagner sans bassiste.", en: "In a **Drop 3**, the 3rd note from the top goes down. The bass moves away and a string is skipped: mute it with the finger that plays the bass. This shape works well for comping without a bass player." } },
      { t: "h", text: screen },
      {
        t: "steps",
        items: [
          { fr: "Touche le **7**, puis le **3**, puis le **5**, puis encore le **7** : tu passes de ∆7 à °7, une case à la fois.", en: "Touch the **7**, then the **3**, then the **5**, then the **7** again: you go from ∆7 to °7, one fret at a time." },
          { fr: "Écoute l’avant et l’après à chaque étape, et nomme la note qui a bougé avant de regarder.", en: "Hear before and after at each step, and name the note that moved before you look." },
          { fr: "Avec les flèches, apprends les 4 renversements d’un seul type, puis change de type sur place.", en: "With the arrows, learn the 4 inversions of one type, then change the type on the spot." },
          { fr: "Commence par Drop 2 sur les 4 cordes aiguës. Passe ensuite aux autres cordes, puis au Drop 3.", en: "Start with Drop 2 on the 4 high strings. Then move to the other strings, then to Drop 3." },
        ],
      },
      { t: "keep", text: { fr: "La septième est juste sous la tonique : 1 case pour ∆7, 2 cases pour 7 et m7. Un drop garde les mêmes notes et les rend jouables.", en: "The seventh sits just below the tonic: 1 fret for ∆7, 2 frets for 7 and m7. A drop keeps the same notes and makes them playable." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  chromatic: {
    minutes: 4,
    tag: { fr: "jazz", en: "jazz" },
    title: { fr: "Chromatismes", en: "Chromaticism" },
    summary: { fr: "Le chromatisme répond à la question « quelles notes ? » : celles qui ne sont pas dans la gamme.", en: "Chromaticism answers the question “which notes?”: the ones that are not in the scale." },
    example: { label: { fr: "La gamme, puis une note de passage", en: "The scale, then a passing tone" }, play: { steps: one([0, 2, 4, 5, 7, 4, 0, 2, 3, 4]), ms: 380 } },
    blocks: [
      { t: "h", text: idea },
      { t: "p", text: { fr: "La gamme garde 7 notes sur 12. Les 5 autres sont les notes **chromatiques**. Tenues, elles frottent ; de passage, elles donnent de l’élan.", en: "The scale keeps 7 notes out of 12. The other 5 are the **chromatic** notes. Held, they rub; passing through, they give momentum." } },
      { t: "p", text: { fr: "Deux autres mots reviennent souvent, et ne disent pas la même chose : la **note d’approche** dit à quoi sert une note, l’**enclosure** dit quelle forme prend le geste. Chacune a sa carte.", en: "Two other words come up often, and do not mean the same thing: an **approach note** says what a note is for, an **enclosure** says what shape the move takes. Each has its own card." } },
      { t: "h", text: { fr: "Trois usages", en: "Three uses" } },
      {
        t: "cards",
        items: [
          { title: { fr: "Note de passage", en: "Passing tone" }, big: { fr: "D → D♯ → E", en: "D → D♯ → E" }, sub: { fr: "elle relie deux notes de la gamme", en: "it links two notes of the scale" }, accent: true },
          { title: { fr: "Broderie", en: "Neighbour note" }, big: { fr: "E → D♯ → E", en: "E → D♯ → E" }, sub: { fr: "elle décore une note, puis y revient", en: "it decorates a note, then comes back" } },
          { title: { fr: "Gamme bebop, sur C7", en: "Bebop scale, over C7" }, big: { fr: "C B B♭ A G F E D", en: "C B B♭ A G F E D" }, sub: { fr: "une note de passage dans la gamme", en: "one passing tone inside the scale" } },
        ],
      },
      { t: "h", text: { fr: "Pourquoi huit notes", en: "Why eight notes" } },
      { t: "p", text: { fr: "Une mesure compte **8 croches**, une gamme seulement 7 notes : en descendant, elle se décale. Avec la note ajoutée, C, B♭, G et E tombent **sur les temps** : on entend C7. Sur C∆7, on ajoute plutôt A♭, et les temps donnent les notes de C6.", en: "A bar holds **8 eighth notes**, a scale only 7 notes: going down, it slips. With the added note, C, B♭, G and E fall **on the beats**: you hear C7. Over C∆7, A♭ is added instead, and the beats give the notes of C6." } },
      { t: "h", text: { fr: "Comment les écrire", en: "How to write them" } },
      { t: "p", text: { fr: "En général, **dièse en montant** (D, D♯, E) et **bémol en descendant** (E, E♭, D).", en: "As a rule, **sharps going up** (D, D♯, E) and **flats going down** (E, E♭, D)." } },
      { t: "h", text: screen },
      {
        t: "steps",
        items: [
          { fr: "Écoute d’abord **Gamme seule**, plusieurs fois, jusqu’à pouvoir la chanter.", en: "First listen to **Scale only**, several times, until you can sing it." },
          { fr: "Touche **Note de passage**, puis **Broderie** : seule la fin de la phrase change.", en: "Touch **Passing tone**, then **Neighbour note**: only the end of the phrase changes." },
          { fr: "Active le **métronome** et la boucle : la place de chaque note par rapport au temps compte autant que la note.", en: "Turn on the **metronome** and the loop: where each note falls against the beat matters as much as the note." },
        ],
      },
      { t: "keep", text: { fr: "Une note étrangère n’est pas fausse : elle est en route.", en: "A foreign note is not wrong: it is on its way." } },
    ],
  },

  approach: {
    minutes: 4,
    tag: { fr: "jazz", en: "jazz" },
    title: { fr: "Notes d’approche", en: "Approach notes" },
    summary: { fr: "L’approche répond à la question « à quoi sert cette note ? » : à en préparer une autre, la cible.", en: "An approach answers the question “what is this note for?”: to prepare another one, the target." },
    example: { label: { fr: "G approché par-dessous, puis par-dessus", en: "G approached from below, then from above" }, play: { steps: one([0, 4, 6, 7, 7, 0, 9, 8, 7, 7]), ms: 380 } },
    blocks: [
      { t: "h", text: idea },
      { t: "p", text: { fr: "La **cible** est une note de l’accord, ici G, la quinte de C∆7. La note d’approche se place **juste avant**. Elle peut être dans la gamme ou non.", en: "The **target** is a chord tone, here G, the fifth of C∆7. The approach note sits **just before** it. It may or may not belong to the scale." } },
      {
        t: "cards",
        items: [
          { title: { fr: "Diatonique", en: "Diatonic" }, big: { fr: "A → G", en: "A → G" }, sub: { fr: "la voisine dans la gamme", en: "the neighbour in the scale" }, accent: true },
          { title: { fr: "Chromatique, par-dessous", en: "Chromatic, from below" }, big: { fr: "F♯ → G", en: "F♯ → G" }, sub: { fr: "une case, elle tire vers le haut", en: "one fret, it pulls upwards" } },
          { title: { fr: "Chromatique, par-dessus", en: "Chromatic, from above" }, big: { fr: "A♭ → G", en: "A♭ → G" }, sub: { fr: "une case, elle retombe", en: "one fret, it falls back" } },
          { title: { fr: "Double", en: "Double" }, big: { fr: "F → F♯ → G", en: "F → F♯ → G" }, sub: { fr: "deux pas dans la même direction", en: "two steps in the same direction" } },
        ],
      },
      { t: "p", text: { fr: "La voisine **diatonique** est à une ou deux cases, selon la gamme : vers E, en C majeur, la voisine du dessus est F, à une seule case.", en: "The **diatonic** neighbour is one or two frets away, depending on the scale: towards E, in C major, the upper neighbour is F, only one fret away." } },
      { t: "h", text: { fr: "Sur le temps, ou pas", en: "On the beat, or not" } },
      { t: "p", text: { fr: "D’habitude, la cible tombe **sur le temps** : on entend l’accord. Si c’est la note d’approche qui prend le temps, c’est une **appoggiature** : la tension s’entend d’abord, la cible arrive après.", en: "Usually the target falls **on the beat**: you hear the chord. When the approach note takes the beat, it is an **appoggiatura**: the tension is heard first, the target comes after." } },
      { t: "h", text: screen },
      {
        t: "steps",
        items: [
          { fr: "Écoute d’abord **Gamme seule**, plusieurs fois, jusqu’à pouvoir la chanter.", en: "First listen to **Scale only**, several times, until you can sing it." },
          { fr: "Passe d’un exemple à l’autre : la phrase est la même, seule l’arrivée sur G change.", en: "Go from one example to the next: the phrase is the same, only the way into G changes." },
          { fr: "Active le **métronome** et la boucle : la place de chaque note par rapport au temps compte autant que la note.", en: "Turn on the **metronome** and the loop: where each note falls against the beat matters as much as the note." },
          { fr: "Compare **Par-dessus** et **Appoggiature** : la même note A♭, avant le temps puis dessus.", en: "Compare **From above** and **Appoggiatura**: the same A♭, before the beat then on it." },
        ],
      },
      { t: "keep", text: { fr: "Vise une note de l’accord, prépare-la juste avant.", en: "Aim at a chord tone, and prepare it just before." } },
    ],
  },

  enclosure: {
    minutes: 4,
    tag: { fr: "jazz", en: "jazz" },
    title: { fr: "Enclosures", en: "Enclosures" },
    summary: { fr: "L’enclosure, ou encerclement, répond à la question « quelle forme ? » : la cible est entourée des deux côtés.", en: "An enclosure answers the question “what shape?”: the target is surrounded on both sides." },
    example: { label: { fr: "G entouré par A et F♯", en: "G surrounded by A and F♯" }, play: { steps: one([0, 2, 4, 5, 4, 7, 9, 6, 7, 7]), ms: 380 } },
    blocks: [
      { t: "h", text: idea },
      { t: "p", text: { fr: "C’est une approche **par les deux côtés** : une note au-dessus, une note au-dessous, puis la cible. On dit aussi **encerclement**.", en: "It is an approach **from both sides**: a note above, a note below, then the target." } },
      {
        t: "cards",
        items: [
          { title: { fr: "Diatonique", en: "Diatonic" }, big: { fr: "A → F → G", en: "A → F → G" }, sub: { fr: "les deux voisines dans la gamme", en: "the two neighbours in the scale" }, accent: true },
          { title: { fr: "Mixte", en: "Mixed" }, big: { fr: "A → F♯ → G", en: "A → F♯ → G" }, sub: { fr: "la gamme au-dessus, un demi-ton au-dessous", en: "the scale above, a half step below" } },
          { title: { fr: "Chromatique", en: "Chromatic" }, big: { fr: "A♭ → F♯ → G", en: "A♭ → F♯ → G" }, sub: { fr: "un demi-ton de chaque côté", en: "a half step on each side" } },
          { title: { fr: "Étendue", en: "Extended" }, big: { fr: "A → A♭ → F♯ → G", en: "A → A♭ → F♯ → G" }, sub: { fr: "trois notes avant la cible", en: "three notes before the target" } },
        ],
      },
      { t: "p", text: { fr: "L’ordre peut s’inverser : le dessous d’abord, le dessus ensuite (F♯ → A → G).", en: "The order can be reversed: below first, above next (F♯ → A → G)." } },
      { t: "h", text: { fr: "Pourquoi ça marche", en: "Why it works" } },
      { t: "p", text: { fr: "La cible tombe **sur le temps**, et l’oreille l’attend depuis deux notes. Plus il y a de demi-tons autour, plus l’arrivée soulage.", en: "The target falls **on the beat**, and the ear has been waiting for it for two notes. The more half steps around it, the greater the relief." } },
      { t: "h", text: screen },
      {
        t: "steps",
        items: [
          { fr: "Écoute d’abord **Gamme seule**, plusieurs fois, jusqu’à pouvoir la chanter.", en: "First listen to **Scale only**, several times, until you can sing it." },
          { fr: "Compare **Diatonique**, **Mixte** et **Chromatique** : la tension monte.", en: "Compare **Diatonic**, **Mixed** and **Chromatic**: the tension rises." },
          { fr: "Active le **métronome** et la boucle : la place de chaque note par rapport au temps compte autant que la note.", en: "Turn on the **metronome** and the loop: where each note falls against the beat matters as much as the note." },
        ],
      },
      { t: "keep", text: { fr: "Dessus, dessous, dedans : la cible arrive sur le temps.", en: "Above, below, in: the target lands on the beat." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  cadences: {
    minutes: 4,
    tag: { fr: "harmonie", en: "harmony" },
    title: { fr: "Progressions d’accords", en: "Chord progressions" },
    summary: {
      fr: "Des suites d’accords qu’on retrouve dans des milliers de morceaux : les apprendre par degrés, c’est les jouer dans toutes les tonalités.",
      en: "Chord sequences found in thousands of songs: learning them by degree means playing them in every key.",
    },
    example: { label: { fr: "I – IV – V – I", en: "I – IV – V – I" }, play: { steps: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], ms: 900 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Une **progression d’accords** est une suite d’accords, notée en degrés : **I – IV – V – I**, **I – V – vi – IV**, **ii – V – I**… Le degré dit la fonction de l’accord ; la tonalité dit seulement sur quelle note on la joue.",
          en: "A **chord progression** is a sequence of chords, written in degrees: **I – IV – V – I**, **I – V – vi – IV**, **ii – V – I**… The degree gives the chord’s function; the key only says which note to play it on.",
        },
      },
      {
        t: "p",
        text: {
          fr: "Une **cadence** est la fin d’une phrase : 2 à 4 accords qui ramènent à la tonique (**parfaite** V7 – I, **plagale** IV – I), la laissent ouverte (**demi-cadence**, sur V) ou l’évitent (**rompue**, V7 – vi). Une **grille** est la forme entière d’un morceau, mesure par mesure (le blues 12 mesures) ; un **vamp**, deux accords en boucle qui installent un mode.",
          en: "A **cadence** is the end of a phrase: 2 to 4 chords that bring it home to the tonic (**perfect** V7 – I, **plagal** IV – I), leave it open (**half cadence**, on V) or avoid it (**deceptive**, V7 – vi). A **form** is a whole tune, bar by bar (the 12-bar blues); a **vamp**, two chords in a loop that set a mode.",
        },
      },
      { t: "diatonic", kind: "triads" },
      {
        t: "cards",
        items: [
          { title: { fr: "Pop & rock", en: "Pop & rock" }, big: { fr: "I IV V", en: "I IV V" }, sub: { fr: "pop 4 accords, années 50…", en: "four-chord pop, fifties…" }, accent: true },
          { title: { fr: "Jazz", en: "Jazz" }, big: { fr: "ii V I", en: "ii V I" }, sub: { fr: "turnaround, cycle des quintes", en: "turnaround, cycle of fifths" } },
          { title: { fr: "Mineur, blues", en: "Minor, blues" }, big: { fr: "i ♭VII ♭VI", en: "i ♭VII ♭VI" }, sub: { fr: "andalouse, blues 12 mesures", en: "Andalusian, 12-bar blues" } },
        ],
      },
      { t: "h", text: { fr: "Trois façons de jouer les accords", en: "Three ways to play the chords" } },
      { t: "p", text: { fr: "**Accords simples** : la fondamentale à la basse, la main se déplace. **Triades en position** et **accords à 4 sons en position** : la main ne bouge plus, chaque accord prend le renversement qui tombe sous les doigts — les voix bougent le moins possible.", en: "**Simple chords**: the root in the bass, the hand moves. **Triads in position** and **4-note chords in position**: the hand stays put, each chord takes the inversion under the fingers — the voices move as little as possible." } },
      { t: "h", text: screen },
      {
        t: "steps",
        items: [
          { fr: "Choisis la progression et la façon de jouer les accords.", en: "Choose the progression and the way to play the chords." },
          { fr: "Écoute en boucle avec la rythmique, puis joue avec.", en: "Listen in a loop with the backing, then play along." },
          { fr: "Change de tonalité : les degrés ne changent pas.", en: "Change key: the degrees don’t change." },
        ],
      },
      { t: "keep", text: { fr: "Une progression = des degrés. Apprise une fois, jouée dans les 12 tonalités.", en: "A progression = degrees. Learned once, played in all 12 keys." } },
    ],
  },
};
