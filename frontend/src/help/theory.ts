/**
 * The « Théorie » pages (aide, FS-help): one per exercise, the same plan everywhere — in one sentence, the theory
 * (diagrams in the working key), on the neck, how to practise, to remember — with an example to hear.
 *
 * The text is written in both languages here (not in i18n.ts: whole paragraphs). `**bold**` marks a word to stress.
 * Blocks marked « generated » are drawn by TheoryScreen from the working key (their notes are never written here).
 */
import { EXPLORE } from "@/src/help/theoryExplore";
import { APPROACH } from "@/src/help/theoryApproach";
import { PRACTICE } from "@/src/help/theoryPractice";

export type L = { fr: string; en: string };
export type Role = "root" | "third" | "fifth" | "seventh" | "dim" | "plain";

export type Block =
  | { t: "h"; text: L } // a section title (numbered in order)
  | { t: "p"; text: L }
  | { t: "small"; text: L } // a muted remark
  | { t: "scale"; marks: { i: number; role: Role }[]; caption?: L } // generated: the major scale of the key, 8 notes
  | { t: "thirds" } // generated: the 7 thirds of the major scale, major or minor
  | { t: "cards"; items: { title: L; big: L; sub: L; accent?: boolean }[] }
  | { t: "cadence" } // generated: II–V–I of the key
  | { t: "guides" } // generated: the 3rd and the 7th of II–V–I
  | { t: "diatonic"; kind: "triads" | "sevenths" } // generated: the 7 chords of the key, I to vii
  | { t: "modes" } // generated: the 7 modes on the tonic, brightest to darkest, with the note each one changes
  | { t: "modeTable" } // generated: the 7 modes on 12 half steps, major then minor, what changes in amber; a row plays
  | { t: "passages" } // generated: the 5 positions with their squares and their slides to the next one
  | { t: "link"; text: L; url: string }
  | { t: "steps"; items: L[] }
  | { t: "keep"; text: L }; // « À retenir »

/** An example to hear: notes (semitones from the tonic) or chords, one step every `ms`. */
export type Example = { steps: number[][]; ms: number };

export type TheoryPage = {
  minutes: number;
  tag?: L; // « jazz »…
  title: L;
  summary: L;
  example?: { label: L; play: Example };
  blocks: Block[];
};

const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12];
const up = MAJOR.map((s) => [s]);

export const THEORY: Record<string, TheoryPage> = {
  ...PRACTICE,
  ...EXPLORE,
  ...APPROACH,
  // ---------------------------------------------------------------------------------------------------------------
  scale: {
    minutes: 3,
    title: { fr: "Montée & descente de gamme", en: "Scale up & down" },
    summary: {
      fr: "La gamme majeure, note après note, dans une position. Tout le reste — accords, arpèges, modes — en découle.",
      en: "The major scale, note by note, in one position. Everything else — chords, arpeggios, modes — comes from it.",
    },
    example: { label: { fr: "Écouter la gamme", en: "Hear the scale" }, play: { steps: [...up, ...up.slice(0, -1).reverse()], ms: 380 } },
    blocks: [
      { t: "h", text: { fr: "Le principe", en: "The idea" } },
      {
        t: "p",
        text: {
          fr: "Une gamme, c’est une suite de notes choisies parmi les 12 de l’octave. La gamme **majeure** en garde 7, toujours avec les mêmes écarts : **ton – ton – ½ – ton – ton – ton – ½**.",
          en: "A scale is a set of notes chosen among the 12 of the octave. The **major** scale keeps 7, always with the same steps: **whole – whole – half – whole – whole – whole – half**.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 7, role: "root" }], caption: { fr: "Les 7 degrés, de la tonique à l’octave", en: "The 7 degrees, from the tonic to the octave" } },
      {
        t: "p",
        text: {
          fr: "Sur la guitare, **une case = un demi-ton** : un ton, c’est deux cases. Les deux demi-tons tombent entre les degrés 3–4 et 7–8.",
          en: "On the guitar, **one fret = one half step**: a whole step is two frets. The two half steps fall between degrees 3–4 and 7–8.",
        },
      },
      { t: "h", text: { fr: "Sur le manche", en: "On the neck" } },
      {
        t: "p",
        text: {
          fr: "La gamme couvre tout le manche. On l’apprend par **positions** : des zones de 4 à 5 cases où la main ne bouge pas, **un doigt par case**. Il en faut 5 pour couvrir le manche ; chacune recouvre un bout de la suivante.",
          en: "The scale covers the whole neck. We learn it by **positions**: zones of 4 to 5 frets where the hand stays put, **one finger per fret**. Five of them cover the neck; each one overlaps the next.",
        },
      },
      {
        t: "small",
        text: {
          fr: "« Note la plus grave » joue toute la position ; « Tonique » part de la tonique et s’arrête à la dernière tonique de la position.",
          en: "« Lowest note » plays the whole position; « Tonic » starts on the tonic and stops on the position’s last tonic.",
        },
      },
      { t: "h", text: { fr: "Comment t’exercer", en: "How to practise" } },
      {
        t: "steps",
        items: [
          { fr: "Lentement (60), deux notes par temps, sans accélérer.", en: "Slowly (60), two notes per beat, without rushing." },
          { fr: "Dis les degrés en jouant : 1, 2, 3… Repère où tombent les toniques.", en: "Say the degrees as you play: 1, 2, 3… Notice where the tonics fall." },
          { fr: "Suis les doigtés affichés et le sens du médiator : aller, retour.", en: "Follow the fingerings shown and the pick strokes: down, up." },
          { fr: "Propre deux fois de suite ? Monte le tempo d’un cran (+4, ou l’entraîneur de vitesse le fait pour toi), puis la position suivante.", en: "Clean twice in a row? Raise the tempo a notch (+4, or let the speed trainer do it), then the next position." },
        ],
      },
      {
        t: "keep",
        text: {
          fr: "T – T – ½ – T – T – T – ½. Cinq positions pour tout le manche, un doigt par case.",
          en: "W – W – H – W – W – W – H. Five positions for the whole neck, one finger per fret.",
        },
      },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  impro: {
    minutes: 5,
    tag: { fr: "jazz", en: "jazz" },
    title: { fr: "Improviser sur une progression", en: "Improvising over a progression" },
    summary: {
      fr: "Improviser, ce n’est pas jouer « la bonne gamme » : c’est faire entendre chaque accord. On vise ses notes, et on prépare le suivant.",
      en: "Improvising is not playing « the right scale »: it is making each chord heard. Aim for its notes, and prepare the next one.",
    },
    example: {
      label: { fr: "Écouter un II–V–I", en: "Hear a II–V–I" },
      play: { steps: [[2, 5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 11]], ms: 1500 },
    },
    blocks: [
      { t: "h", text: { fr: "La cadence II–V–I", en: "The II–V–I" } },
      {
        t: "p",
        text: {
          fr: "Les accords construits sur les degrés II, V et I de la gamme. C’est l’enchaînement le plus courant du jazz : une tension (V) qui se résout (I).",
          en: "The chords built on degrees II, V and I of the scale. It is the most common progression in jazz: a tension (V) that resolves (I).",
        },
      },
      { t: "cadence" },
      { t: "h", text: { fr: "Les notes cibles", en: "Target notes" } },
      {
        t: "p",
        text: {
          fr: "Les notes de l’accord (1, 3, 5, 7) sonnent « juste » sur les temps forts. Les plus parlantes sont la **3ce** et la **7e** : elles disent si l’accord est majeur, mineur ou de dominante. Ce sont les **notes guides**.",
          en: "The chord’s notes (1, 3, 5, 7) sound « right » on the strong beats. The most telling are the **3rd** and the **7th**: they say whether the chord is major, minor or dominant. These are the **guide tones**.",
        },
      },
      { t: "guides" },
      {
        t: "small",
        text: {
          fr: "La 7e de chaque accord descend d’un demi-ton sur la 3ce du suivant : d’un accord à l’autre, les voix bougent à peine.",
          en: "Each chord’s 7th falls a half step onto the next chord’s 3rd: from one chord to the next, the voices barely move.",
        },
      },
      { t: "h", text: { fr: "Quelle gamme sur quel accord", en: "Which scale over which chord" } },
      {
        t: "cards",
        items: [
          { title: { fr: "Une gamme parente", en: "One parent scale" }, big: { fr: "La tonalité", en: "The key" }, sub: { fr: "Sur toute la cadence : seules les cibles bougent.", en: "Over the whole progression: only the targets move." } },
          { title: { fr: "Une gamme par accord", en: "A scale per chord" }, big: { fr: "Les modes", en: "The modes" }, sub: { fr: "Dorien sur II, mixolydien sur V, ionien sur I.", en: "Dorian on II, mixolydian on V, ionian on I." }, accent: true },
        ],
      },
      {
        t: "small",
        text: {
          fr: "En majeur, les deux donnent les mêmes notes. En mineur, le V prend une note étrangère (la sensible) : la gamme change vraiment. Les notes à éviter (en rouge) sont un demi-ton au-dessus d’une note de l’accord : à jouer en passant, pas en appui.",
          en: "In major, both give the same notes. In minor, the V borrows a foreign note (the leading tone): the scale really changes. Avoid notes (in red) lie a half step above a chord tone: play them in passing, not on a strong beat.",
        },
      },
      { t: "h", text: { fr: "Anticiper le changement", en: "Anticipate the change" } },
      {
        t: "p",
        text: {
          fr: "Un bon chorus « tombe » sur la cible de l’accord suivant au moment où il arrive. L’exercice montre les cibles suivantes un peu avant le changement, cerclées en orange.",
          en: "A good solo « lands » on the next chord’s target the moment it arrives. The exercise shows the next targets a little before the change, ringed in orange.",
        },
      },
      { t: "h", text: { fr: "Les progressions modales", en: "Modal progressions" } },
      {
        t: "p",
        text: {
          fr: "Dans le groupe **Modal**, on reste longtemps sur un ou deux accords : on joue **le mode** — dorien, éolien, mixolydien, lydien, phrygien — en faisant entendre **sa note caractéristique** (6, ♭6, ♭7, ♯4, ♭2). La **pentatonique associée** est plus simple : 5 notes, aucune à éviter ; seules les notes de l’accord qu’elle contient sont des cibles. En lydien, c’est la penta majeure du II (D sur C∆7) qui donne la ♯4.",
          en: "In the **Modal** group you stay a long time on one or two chords: play **the mode** — Dorian, Aeolian, Mixolydian, Lydian, Phrygian — bringing out **its characteristic note** (6, ♭6, ♭7, ♯4, ♭2). The **matching pentatonic** is simpler: 5 notes, none to avoid; only the chord tones it holds are targets. In Lydian, the major pentatonic of the II (D over C∆7) gives the ♯4.",
        },
      },
      {
        t: "p",
        text: {
          fr: "**Un mode, un accord** va plus loin : l’accord est tenu, la tonique ne bouge pas, et tu passes d’un mode à l’autre sans arrêter la musique. Compare C ionien et C lydien : une seule note change, et toute la couleur avec elle.",
          en: "**One mode, one chord** goes further: the chord is held, the tonic stays, and you move from mode to mode without stopping the music. Compare C Ionian and C Lydian: a single note changes, and the whole colour with it.",
        },
      },
      { t: "h", text: { fr: "Sur une ou deux cordes", en: "On one or two strings" } },
      {
        t: "p",
        text: {
          fr: "Dans Réglages, **Cordes jouées** ne garde qu’une corde, ou deux voisines, sur toute la longueur du manche. Plus de doigté à réciter : tu joues des distances et des phrases. Commence sur un mode et un accord, puis essaie sur une progression. L’idée vient de Mick Goodrick.",
          en: "In Settings, **Strings played** keeps a single string, or two neighbouring ones, along the whole neck. No fingering to recite: you play distances and phrases. Start with one mode and one chord, then try it over a progression. The idea comes from Mick Goodrick.",
        },
      },
      { t: "h", text: { fr: "Sur l’écran", en: "On the screen" } },
      {
        t: "steps",
        items: [
          { fr: "Dans Réglages, change de gamme (par accord, gamme parente, mode ou penta) sans arrêter la lecture.", en: "In Settings, change the scale (by chord, parent scale, mode or pentatonic) without stopping the playback." },
          { fr: "Les cibles en couleur ; les autres notes de la gamme en gris, avec leur nom sur l’accord (9, 11, 13…).", en: "Targets in colour; the scale’s other notes in grey, with their name over the chord (9, 11, 13…)." },
          { fr: "Cerclée de blanc : la note de départ de la gamme (du mode, de la penta ou de la gamme parente).", en: "Ringed in white: the scale’s starting note (of the mode, the pentatonic or the parent scale)." },
          { fr: "En violet, dans les progressions modales : la note de caractère du mode (♯4 en lydien, 6 en dorien…). Un cercle violet quand elle est déjà dans l’accord (la ♭7 du mixolydien).", en: "In violet, in modal progressions: the mode’s colour note (♯4 in Lydian, 6 in Dorian…). A violet ring when it is already in the chord (the ♭7 of Mixolydian)." },
          { fr: "En portrait, le bouton d’agrandissement met la grille en plein écran : il ne reste que les accords et les commandes. Touche-le de nouveau pour retrouver le manche.", en: "In portrait, the enlarge button puts the grid full screen: only the chords and the controls remain. Tap it again to bring the neck back." },
          { fr: "Avec la rythmique Jazz, touche le tempo pour choisir ce que joue la guitare. **Phrasé** joue comme un guitariste de jazz : accords de 4 ou 5 sons qui bougent, anticipations, silences. Charleston, quatre temps, syncopé et tenue sont plus simples : la tierce, la septième et une couleur (9 ou 13), la fondamentale étant à la basse.", en: "With the Jazz groove, tap the tempo to choose what the guitar plays. **Phrased** plays like a jazz guitarist: chords of 4 or 5 notes that move, anticipations, rests. Charleston, four to the bar, syncopated and held are simpler: the 3rd, the 7th and a colour (9 or 13), the bass having the root." },
          { fr: "**Une idée** (l’ampoule) propose une façon de jouer : garde-la le temps d’y trouver quelque chose, ou demandes-en une autre. Rien n’est noté.", en: "**An idea** (the bulb) suggests a way to play: keep it until you find something in it, or ask for another. Nothing is scored." },
          { fr: "En rouge : les notes à éviter en appui, un demi-ton au-dessus d’une note de l’accord.", en: "In red: notes to avoid landing on, a half step above a chord tone." },
          { fr: "Avant le changement : les cibles suivantes cerclées en orange, les notes qui arrivent en pointillés, celles qui partent estompées.", en: "Before the change: the next targets ringed in orange, incoming notes dotted, leaving ones faded." },
          { fr: "Pause : l’écran reste tel quel. « Passage vers… » montre l’accord suivant avec celui-ci, et pour chaque cible la plus proche de l’accord suivant (reste, ½ ton, 1 ton) : le chemin d’un accord à l’autre.", en: "Pause: the screen stays as it is. “Way to…” shows the next chord with this one, and for each target the nearest one of the next chord (stays, ½ step, 1 step): the way from one chord to the other." },
        ],
      },
      { t: "h", text: { fr: "Comment t’exercer", en: "How to practise" } },
      {
        t: "steps",
        items: [
          { fr: "Les notes guides seules, une par mesure, sur le premier temps.", en: "Guide tones only, one per bar, on beat one." },
          { fr: "Puis des croches dans la gamme, en arrivant sur une cible à chaque changement.", en: "Then eighth notes in the scale, landing on a target at each change." },
          { fr: "Réduis l’anticipation (1 mesure → 1 temps → aucune) quand tu entends venir l’accord.", en: "Shorten the anticipation (1 bar → 1 beat → none) once you hear the chord coming." },
        ],
      },
      {
        t: "keep",
        text: {
          fr: "Vise la 3ce et la 7e. Prépare l’accord suivant. La gamme sert à relier les cibles, pas l’inverse.",
          en: "Aim for the 3rd and the 7th. Prepare the next chord. The scale connects the targets, not the other way round.",
        },
      },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  minorway: {
    minutes: 3,
    tag: { fr: "jazz", en: "jazz" },
    title: { fr: "Improviser en mineur", en: "Improvising in minor" },
    summary: {
      fr: "Au lieu d’une gamme par accord, une seule couleur mineure pour plusieurs accords. Moins à penser, plus de place pour la phrase.",
      en: "Instead of one scale per chord, a single minor colour for several chords. Less to think about, more room for the phrase.",
    },
    blocks: [
      { t: "h", text: { fr: "L’idée", en: "The idea" } },
      {
        t: "p",
        text: {
          fr: "Eø contient les notes de **Gm6** : E G B♭ D. Seule la basse change. Penser Gm sur Eø, c’est donc jouer l’accord avec des repères que tu connais déjà. La même idée s’étend à tous les accords de la grille.",
          en: "Eø holds the notes of **Gm6**: E G B♭ D. Only the bass changes. So thinking Gm over Eø is playing the chord with landmarks you already know. The same idea extends to every chord of the grid.",
        },
      },
      {
        t: "small",
        text: {
          fr: "Inspiré de l’approche du guitariste Pat Martino, la « conversion en mineur ».",
          en: "Inspired by the approach of guitarist Pat Martino, “minor conversion”.",
        },
      },
      { t: "h", text: { fr: "Quel mineur sur quel accord", en: "Which minor over which chord" } },
      {
        t: "steps",
        items: [
          { fr: "**Mineur** (m7, m6) : le même. Dm7 → Dm.", en: "**Minor** (m7, m6): the same one. Dm7 → Dm." },
          { fr: "**Demi-diminué** (ø) : une tierce mineure au-dessus. Eø → Gm.", en: "**Half-diminished** (ø): a minor third up. Eø → Gm." },
          { fr: "**Dominante** (7) : le mineur de sa quinte. C7 → Gm.", en: "**Dominant** (7): the minor of its fifth. C7 → Gm." },
          { fr: "**Dominante vers un accord mineur** : un ton en dessous. A7 → Gm, avant Dm.", en: "**Dominant going to a minor chord**: a whole step down. A7 → Gm, before Dm." },
          { fr: "**Majeur** (∆7, 6) : son relatif mineur. F∆7 → Dm.", en: "**Major** (∆7, 6): its relative minor. F∆7 → Dm." },
        ],
      },
      {
        t: "small",
        text: {
          fr: "L’accord diminué (°7) garde sa propre gamme.",
          en: "The diminished chord (°7) keeps its own scale.",
        },
      },
      { t: "h", text: { fr: "Deux cadences, un seul chemin", en: "Two cadences, one path" } },
      {
        t: "cards",
        items: [
          { title: { fr: "II–V–I en F", en: "II–V–I in F" }, big: { fr: "Gm → Dm", en: "Gm → Dm" }, sub: { fr: "Gm7 et C7, puis F∆7", en: "Gm7 and C7, then F∆7" } },
          { title: { fr: "II–V–I en D mineur", en: "II–V–I in D minor" }, big: { fr: "Gm → Dm", en: "Gm → Dm" }, sub: { fr: "Eø et A7, puis Dm7", en: "Eø and A7, then Dm7" }, accent: true },
        ],
      },
      {
        t: "p",
        text: {
          fr: "Une phrase en Gm qui arrive sur Dm marche donc dans les deux tonalités.",
          en: "So a phrase in Gm that lands on Dm works in both keys.",
        },
      },
      { t: "h", text: { fr: "Sur le manche", en: "On the neck" } },
      {
        t: "steps",
        items: [
          { fr: "En couleur : **1, ♭3 et 5 du mineur à penser**. Les autres notes sont en gris. Les degrés affichés sont ceux du mineur, pas de l’accord.", en: "In colour: **1, ♭3 and 5 of the minor to think**. The other notes are grey. The degrees shown are the minor’s, not the chord’s." },
          { fr: "En violet : **la tierce de l’accord**, la note qui le fait entendre. Un cercle violet quand elle est déjà en couleur.", en: "In violet: **the chord’s third**, the note that makes it heard. A violet ring when it is already in colour." },
          { fr: "Sur A7 pensé Gm, cette tierce (C♯) n’est pas dans la gamme : c’est elle qui crée la tension avant Dm.", en: "Over A7 thought as Gm, that third (C♯) is not in the scale: it creates the tension before Dm." },
        ],
      },
      { t: "h", text: { fr: "Comment t’exercer", en: "How to practise" } },
      {
        t: "steps",
        items: [
          { fr: "Sur un II–V–I lent, ne joue que 1, ♭3 et 5 du mineur affiché.", en: "Over a slow II–V–I, play only 1, ♭3 and 5 of the minor shown." },
          { fr: "Ajoute les autres notes, sans monter ni descendre toute la gamme : cherche des phrases courtes.", en: "Add the other notes, without running the whole scale up or down: look for short phrases." },
          { fr: "Relie-les par des demi-tons, et arrive sur une note en couleur ou en violet quand l’accord change.", en: "Connect them with half steps, and land on a coloured or violet note when the chord changes." },
          { fr: "Passe à Autumn Leaves : sur les huit premières mesures, Cm et Gm suffisent (en G mineur).", en: "Move on to Autumn Leaves: over the first eight bars, Cm and Gm are enough (in G minor)." },
        ],
      },
      {
        t: "keep",
        text: {
          fr: "Pense un seul mineur tant qu’il tient, et vise la tierce de l’accord quand il change.",
          en: "Think one minor as long as it holds, and aim for the chord’s third when it changes.",
        },
      },
    ],
  },
};

export const hasTheory = (id: string | null | undefined) => !!id && Object.prototype.hasOwnProperty.call(THEORY, id);
