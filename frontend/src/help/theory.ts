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
  thirds: {
    minutes: 3,
    title: { fr: "Gamme par tierces", en: "Scale in thirds" },
    summary: {
      fr: "Jouer la gamme en sautant une note sur deux. C’est la brique des accords, des arpèges et de beaucoup de mélodies.",
      en: "Playing the scale skipping every other note. It is the building block of chords, arpeggios and many melodies.",
    },
    example: {
      label: { fr: "Écouter les tierces", en: "Hear the thirds" },
      play: { steps: [[0], [4], [2], [5], [4], [7], [5], [9], [7], [11], [9], [12], [11], [14], [12]], ms: 360 },
    },
    blocks: [
      { t: "h", text: { fr: "Le principe", en: "The idea" } },
      {
        t: "p",
        text: {
          fr: "Une **tierce**, c’est l’écart entre une note et celle qui vient deux crans plus loin dans la gamme : on saute le 2e degré pour arriver sur le 3e. On joue chaque note suivie de sa tierce, puis on avance d’un cran.",
          en: "A **third** is the distance from a note to the one two steps further in the scale: skip the 2nd degree to land on the 3rd. Play each note followed by its third, then move one step on.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 1, role: "dim" }, { i: 2, role: "third" }], caption: { fr: "1 → 3 : on saute le 2", en: "1 → 3: skip the 2" } },
      { t: "h", text: { fr: "Majeure ou mineure", en: "Major or minor" } },
      {
        t: "p",
        text: {
          fr: "Toutes les tierces n’ont pas la même taille. On compte les demi-tons — une case = un demi-ton.",
          en: "Not all thirds are the same size. Count the half steps — one fret = one half step.",
        },
      },
      {
        t: "cards",
        items: [
          { title: { fr: "Tierce majeure", en: "Major third" }, big: { fr: "4 cases", en: "4 frets" }, sub: { fr: "2 tons · son clair", en: "2 whole steps · bright" }, accent: true },
          { title: { fr: "Tierce mineure", en: "Minor third" }, big: { fr: "3 cases", en: "3 frets" }, sub: { fr: "1 ton ½ · plus sombre", en: "1½ steps · darker" } },
        ],
      },
      { t: "thirds" },
      {
        t: "small",
        text: {
          fr: "Dans une gamme majeure : 3 tierces majeures (sur I, IV, V), 4 mineures. Ce sont elles qui rendent l’accord de chaque degré majeur ou mineur.",
          en: "In a major scale: 3 major thirds (on I, IV, V), 4 minor. They make the chord on each degree major or minor.",
        },
      },
      { t: "h", text: { fr: "Sur le manche", en: "On the neck" } },
      {
        t: "p",
        text: {
          fr: "Tierce majeure : 4 cases plus loin sur la même corde, ou **1 case en arrière sur la corde du dessus**. Tierce mineure : 3 cases, ou 2 cases en arrière. Entre sol et si, la corde du dessus se décale d’une case : majeure à la même case, mineure 1 case en arrière.",
          en: "Major third: 4 frets up on the same string, or **1 fret back on the next higher string**. Minor third: 3 frets, or 2 frets back. Between G and B the next string shifts by one fret: major on the same fret, minor 1 fret back.",
        },
      },
      { t: "h", text: { fr: "Comment t’exercer", en: "How to practise" } },
      {
        t: "steps",
        items: [
          { fr: "Commence lentement (60) : deux notes par temps.", en: "Start slowly (60): two notes per beat." },
          { fr: "Dis les degrés : 1-3, 2-4, 3-5…", en: "Say the degrees: 1-3, 2-4, 3-5…" },
          { fr: "Un doigt par case : la main ne bouge pas.", en: "One finger per fret: the hand stays put." },
          { fr: "Propre deux fois de suite ? Monte le tempo d’un cran (+4), puis une autre position.", en: "Clean twice in a row? Raise the tempo a notch (+4), then another position." },
        ],
      },
      {
        t: "keep",
        text: {
          fr: "Tierce = une note sautée. Majeure 4 cases, mineure 3. Deux tierces empilées font une triade : c’est l’exercice suivant.",
          en: "Third = one note skipped. Major 4 frets, minor 3. Two stacked thirds make a triad: that is the next exercise.",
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
          { fr: "En portrait, la lecture laisse seulement la grille et les commandes. Les flèches en haut à droite ramènent le manche ; Réglages permet de toujours le garder.", en: "In portrait, playing leaves only the grid and the controls. The arrows at the top right bring the neck back; Settings can keep it all the time." },
          { fr: "Avec la rythmique Jazz, touche le tempo pour choisir ce que joue la guitare : Charleston, quatre temps, syncopé ou tenue. Elle joue la tierce, la septième et une couleur (9 ou 13) : la fondamentale est à la basse.", en: "With the Jazz groove, tap the tempo to choose what the guitar plays: Charleston, four to the bar, syncopated or held. It plays the 3rd, the 7th and a colour (9 or 13): the bass has the root." },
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
};

export const hasTheory = (id: string | null | undefined) => !!id && Object.prototype.hasOwnProperty.call(THEORY, id);
