/**
 * Mon parcours (FS-110): four levels, then a path on the modes, step by step, each step opening an exercise of the app already set. The order is
 * ours; levels 2 to 4 follow an idea of Mick Goodrick's (one string, then two, then the positions). Our own texts, in
 * both languages here, like the Théorie pages. The key is never set: a shape is the same in every key.
 */
import type { L } from "@/src/help/theory";
import { OPEN_CHORDS } from "@/src/music/chordShapes";

/** How a step is done: `tempo`, one pass played through at that tempo at least; `minutes`, that long playing; `game`, one
 * game finished; `see`, the player says so; `chords`, the n chords of the card all shown once. An improvisation is never scored. */
export type StepGoal = { kind: "tempo"; bpm: number } | { kind: "minutes"; n: number } | { kind: "game" } | { kind: "see" } | { kind: "chords"; n: number };
export type StepTab = "manche" | "doigte" | "improviser" | "ear";
/** What the step opens: a card of a tab (Improviser: a family). `prefs`: the choices set before it opens. */
export type StepOpen = { tab: StepTab; id: string; prefs?: { screen: string; key: string; value: unknown }[]; idea?: string };
export type PathStep = { id: string; title: L; where: L; why: L; todo: L[]; goal: StepGoal; open?: StepOpen; ask?: boolean }; // no `open`: « Bientôt »
export type PathLevel = { id: string; level: L; name: L; who: L; goal: L; cheer: { title: L; text: L }; steps: PathStep[]; aside?: boolean }; // cheer: said once the level is finished; aside: a path of its own, not a level

const impro = (key: string, value: unknown) => ({ screen: "impro", key, value });
const modes = (key: string, value: unknown) => ({ screen: "modes", key, value });
const shared = (key: string, value: unknown) => ({ screen: "shared", key, value });
/** An improvisation: the family, its progression, and how many strings are played (0: all). */
const play = (family: "modal" | "grid", prog: string, strings: 0 | 1 | 2, more: Partial<StepOpen> = {}): StepOpen => ({
  tab: "improviser",
  id: family,
  prefs: [impro(`prog.${family}`, prog), impro(prog.startsWith("one-") ? "strings" : "stringsProg", strings), ...(more.prefs ?? [])],
  ...(more.idea ? { idea: more.idea } : {}),
});
const practice = (id: string, bpm: number, prefs: StepOpen["prefs"] = []): Pick<PathStep, "open" | "goal"> => ({
  open: { tab: "doigte", id, prefs: [shared("tempo", bpm), ...prefs] },
  goal: { kind: "tempo", bpm },
});
const scale = (id: string) => shared("scale", id);

export const PATH: PathLevel[] = [
  {
    id: "start",
    level: { fr: "Débutant", en: "Beginner" },
    name: { fr: "Poser tes repères", en: "Find your bearings" },
    who: { fr: "Tu joues des accords, mais le manche reste flou au-delà de la case 5.", en: "You play chords, but the neck stays a blur past the 5th fret." },
    goal: { fr: "Savoir où sont les notes, et jouer un premier solo dans une position.", en: "Know where the notes are, and play a first solo in one position." },
    cheer: {
      title: { fr: "Bravo, tes repères sont posés !", en: "Well done, you have found your bearings!" },
      text: { fr: "Les notes des cordes graves, l’intérieur des accords ouverts, une gamme sans bouger la main, puis ton premier solo sur un blues : tu as fait tout le chemin.", en: "The notes on the low strings, the inside of open chords, a scale without moving your hand, then your first solo over a blues: you have come all the way." },
    },
    steps: [
      {
        id: "find-notes",
        title: { fr: "Trouve les notes des cordes graves", en: "Find the notes on the low strings" },
        where: { fr: "Défis · Trouve la note", en: "Challenges · Find the note" },
        why: { fr: "Les cordes graves portent le nom des accords et des positions : c’est par elles que tout commence.", en: "The low strings give chords and positions their names: everything starts there." },
        todo: [
          { fr: "Dis le nom de la note à voix haute avant de la jouer.", en: "Say the note’s name out loud before you play it." },
          { fr: "Va lentement : la réponse juste compte plus que le temps.", en: "Go slowly: the right answer matters more than the time." },
        ],
        goal: { kind: "game" },
        open: { tab: "ear", id: "board" },
      },
      {
        id: "open-chords",
        title: { fr: "Vois les notes d’un accord ouvert", en: "See the notes of an open chord" },
        where: { fr: "Explorer · Accords ouverts", en: "Explore · Open chords" },
        why: { fr: "Tu connais ces formes avec les doigts. Regarde maintenant quelles notes elles contiennent.", en: "Your fingers know these shapes. Now look at the notes inside them." },
        todo: [
          { fr: "Parcours tous les accords de la carte, avec les flèches du manche ou la liste : chacun est compté dès qu’il s’affiche.", en: "Go through every chord of the card, with the arrows on the neck or the list: each one counts as soon as it shows." },
          { fr: "Dans chacun, trouve toutes les fondamentales : elles sont en rouge.", en: "In each one, find every root: they are in red." },
        ],
        goal: { kind: "chords", n: OPEN_CHORDS.length },
        open: { tab: "manche", id: "open" },
      },
      {
        id: "one-position",
        title: { fr: "Joue une gamme sans bouger la main", en: "Play a scale without moving your hand" },
        where: { fr: "S’exercer · Montée & descente · penta mineure", en: "Practise · Scale up & down · minor pentatonic" },
        why: { fr: "Cinq notes, une position : c’est la base de la plupart des solos de blues et de rock.", en: "Five notes, one position: the ground of most blues and rock solos." },
        todo: [
          { fr: "Un doigt par case, la main reste en place.", en: "One finger per fret, the hand stays put." },
          { fr: "Baisse le tempo si une note accroche, puis remonte.", en: "Lower the tempo if a note catches, then bring it back up." },
        ],
        ...practice("scale", 80, [scale("pentamin")]),
      },
      {
        id: "fill-position",
        title: { fr: "Retrouve la gamme de mémoire", en: "Find the scale from memory" },
        where: { fr: "Défis · Trouve la gamme", en: "Challenges · Find the scale" },
        why: { fr: "Jouer une forme est une chose, la voir sans aide en est une autre.", en: "Playing a shape is one thing, seeing it without help is another." },
        todo: [
          { fr: "Commence par les toniques, puis complète corde par corde.", en: "Start with the tonics, then fill in string by string." },
          { fr: "Une erreur te montre ce qu’il reste à regarder.", en: "A mistake shows you what is left to look at." },
        ],
        goal: { kind: "game" },
        open: { tab: "ear", id: "find-scale" },
      },
      {
        id: "first-solo",
        title: { fr: "Joue ton premier solo", en: "Play your first solo" },
        where: { fr: "Improviser · Blues 12 mesures", en: "Improvise · 12-bar blues" },
        why: { fr: "Avec la pentatonique, presque tout sonne. Il reste à raconter quelque chose.", en: "With the pentatonic, nearly everything sounds right. What is left is to say something." },
        todo: [
          { fr: "Trois ou quatre notes suffisent pour une phrase.", en: "Three or four notes are enough for a phrase." },
          { fr: "Laisse une mesure de silence après chaque phrase.", en: "Leave a bar of silence after each phrase." },
        ],
        goal: { kind: "minutes", n: 5 },
        open: play("grid", "blues", 0, { prefs: [impro("scale", "penta")] }),
        ask: true,
      },
    ],
  },
  {
    id: "string",
    level: { fr: "Intermédiaire", en: "Intermediate" },
    name: { fr: "Suivre une corde", en: "Follow a string" },
    who: { fr: "Tu connais une ou deux positions et tu tournes dedans.", en: "You know one or two positions and go round in them." },
    goal: { fr: "Sortir des positions : une corde, puis deux, d’un bout à l’autre du manche.", en: "Leave the positions: one string, then two, from one end of the neck to the other." },
    cheer: {
      title: { fr: "Bravo, la corde te mène loin !", en: "Well done, one string takes you far!" },
      text: { fr: "Une seule corde, deux notes, puis deux cordes en tierces : tu as fait de la musique avec très peu, sur toute la longueur du manche.", en: "A single string, two notes, then two strings in thirds: you have made music with very little, all along the neck." },
    },
    steps: [
      {
        id: "see-string",
        title: { fr: "Vois la gamme sur une corde", en: "See the scale on one string" },
        where: { fr: "Explorer · Gammes corde par corde", en: "Explore · Scales string by string" },
        why: { fr: "Sur une corde, une gamme devient une suite de distances : une case, ou deux.", en: "On one string, a scale becomes a row of distances: one fret, or two." },
        todo: [
          { fr: "Repère où sont les écarts d’une seule case.", en: "Notice where the one-fret gaps are." },
          { fr: "Change de corde : les écarts ne bougent pas, seul le départ change.", en: "Change string: the gaps stay the same, only the start moves." },
        ],
        goal: { kind: "see" },
        open: { tab: "manche", id: "strings", prefs: [{ screen: "explorer:strings", key: "count", value: 1 }] },
      },
      {
        id: "play-string",
        title: { fr: "Monte et descends la corde", en: "Go up and down the string" },
        where: { fr: "S’exercer · Gamme sur une corde", en: "Practise · Scale on one string" },
        why: { fr: "La main voyage, l’oreille guide : tu ne peux plus réciter un doigté.", en: "The hand travels, the ear leads: no fingering to recite any more." },
        todo: [
          { fr: "Regarde la case d’arrivée avant de déplacer la main.", en: "Look at the fret you are going to before you move." },
          { fr: "Garde le pouce léger pendant le déplacement.", en: "Keep your thumb light while you shift." },
        ],
        ...practice("string", 80, [scale("major")]),
      },
      {
        id: "impro-one-string",
        title: { fr: "Improvise sur une seule corde", en: "Improvise on a single string" },
        where: { fr: "Improviser · Un mode, un accord · 1 corde", en: "Improvise · One mode, one chord · 1 string" },
        why: { fr: "Sans position pour te guider, tu choisis chaque note à l’oreille. Une phrase simple suffit.", en: "With no position to lead you, you choose each note by ear. A simple phrase is enough." },
        todo: [
          { fr: "L’accord tourne, le mode est dorien : fais entendre la note violette, c’est sa couleur.", en: "The chord goes round, the mode is Dorian: let the violet note be heard, it is its colour." },
          { fr: "Laisse du silence entre tes phrases.", en: "Leave silence between your phrases." },
        ],
        goal: { kind: "minutes", n: 3 },
        open: play("modal", "one-dorian", 1),
        ask: true,
      },
      {
        id: "two-notes",
        title: { fr: "Fais de la musique avec deux notes", en: "Make music with two notes" },
        where: { fr: "Improviser · Une idée", en: "Improvise · An idea" },
        why: { fr: "Quand il n’y a plus de notes à chercher, il reste le rythme, la nuance et le silence.", en: "When there are no more notes to look for, rhythm, dynamics and silence remain." },
        todo: [
          { fr: "Choisis deux notes et garde-les jusqu’au bout.", en: "Choose two notes and keep them to the end." },
          { fr: "Si tu t’ennuies, change le rythme, pas les notes.", en: "If you get bored, change the rhythm, not the notes." },
        ],
        goal: { kind: "minutes", n: 5 },
        open: play("modal", "one-dorian", 1, { idea: "two-notes" }),
        ask: true,
      },
      {
        id: "thirds-two-strings",
        title: { fr: "Avance sur deux cordes, en tierces", en: "Move along two strings, in thirds" },
        where: { fr: "S’exercer · Gamme par intervalles horizontale", en: "Practise · Scale in intervals, horizontal" },
        why: { fr: "Deux cordes voisines, et déjà deux voix : la gamme prend de l’épaisseur.", en: "Two neighbouring strings, and already two voices: the scale gains depth." },
        todo: [
          { fr: "Écoute si la tierce est majeure ou mineure avant de regarder.", en: "Hear whether the third is major or minor before you look." },
          { fr: "Joue ensuite les deux notes ensemble.", en: "Then play the two notes together." },
        ],
        ...practice("intervals-h", 70, [scale("major"), { screen: "practice", key: "gap", value: "thirds" }]),
      },
      {
        id: "impro-two-strings",
        title: { fr: "Improvise sur deux cordes", en: "Improvise on two strings" },
        where: { fr: "Improviser · Un mode, un accord · 2 cordes", en: "Improvise · One mode, one chord · 2 strings" },
        why: { fr: "Tu peux avancer le long du manche ou changer de corde : à chaque note, tu as le choix.", en: "You can move along the neck or change string: with every note, you choose." },
        todo: [
          { fr: "Pars du sillet, finis au plus haut du manche.", en: "Start at the nut, finish as high as you can." },
          { fr: "Glisse quelques tierces de l’étape précédente.", en: "Slip in a few thirds from the step before." },
        ],
        goal: { kind: "minutes", n: 5 },
        open: play("modal", "one-dorian", 2),
        ask: true,
      },
    ],
  },
  {
    id: "link",
    level: { fr: "Avancé", en: "Advanced" },
    name: { fr: "Relier les positions", en: "Link the positions" },
    who: { fr: "Tu connais tes gammes, mais chaque position est une île.", en: "You know your scales, but each position is an island." },
    goal: { fr: "Traverser le manche sans couture, avec les gammes puis avec les arpèges.", en: "Cross the neck without a seam, with scales, then with arpeggios." },
    cheer: {
      title: { fr: "Bravo, le manche est relié !", en: "Well done, the neck is connected!" },
      text: { fr: "Les cinq formes, les passages, le zigzag, les triades et les arpèges : tu as traversé le manche de bout en bout, jusqu’à improviser partout.", en: "The five shapes, the slides, the zigzag, triads and arpeggios: you have crossed the neck from end to end, and improvised all over it." },
    },
    steps: [
      {
        id: "caged",
        title: { fr: "Vois les 5 formes d’un accord", en: "See the 5 shapes of a chord" },
        where: { fr: "Explorer · Système CAGED", en: "Explore · CAGED system" },
        why: { fr: "Un même accord, cinq fois le long du manche : ce sont les bornes de tout ce qui suit.", en: "One chord, five times along the neck: the landmarks for all that follows." },
        todo: [
          { fr: "Passe d’une forme à la suivante sans quitter la tonalité.", en: "Go from one shape to the next without leaving the key." },
          { fr: "Repère la fondamentale que deux formes voisines partagent.", en: "Find the root that two neighbouring shapes share." },
        ],
        goal: { kind: "see" },
        open: { tab: "manche", id: "caged" },
      },
      {
        id: "passages",
        title: { fr: "Glisse d’une position à la suivante", en: "Slide from one position to the next" },
        where: { fr: "S’exercer · Trouver les passages", en: "Practise · Find the way across" },
        why: { fr: "Entre deux positions, il y a toujours une corde où un seul glissé suffit.", en: "Between two positions there is always a string where a single slide is enough." },
        todo: [
          { fr: "Repère le carré : les notes 7, 1, 3 et 4.", en: "Find the square: the notes 7, 1, 3 and 4." },
          { fr: "Glisse avec le même doigt, sans relâcher la corde.", en: "Slide with the same finger, without letting the string go." },
        ],
        ...practice("passages", 80, [scale("major")]),
      },
      {
        id: "zigzag",
        title: { fr: "Monte par l’une, redescends par l’autre", en: "Up through one, down through the next" },
        where: { fr: "S’exercer · Gamme en zigzag", en: "Practise · Zigzag scale" },
        why: { fr: "La fin d’une position devient le début de la suivante.", en: "The end of one position becomes the start of the next." },
        todo: [
          { fr: "Commence par deux positions, puis trois, puis tout le manche.", en: "Start with two positions, then three, then the whole neck." },
          { fr: "Garde le même tempo pendant le changement.", en: "Keep the same tempo through the change." },
        ],
        ...practice("zigzag", 80, [{ screen: "practice", key: "zigzagCount", value: 2 }]),
      },
      {
        id: "triad-octaves",
        title: { fr: "Une triade, trois octaves", en: "One triad, three octaves" },
        where: { fr: "S’exercer · Triade en octaves", en: "Practise · Triad in octaves" },
        why: { fr: "La même petite forme, trois fois : tu traverses le manche avec trois notes.", en: "The same small shape, three times: three notes take you across the neck." },
        todo: [
          { fr: "Départ fondamentale d’abord, puis tierce, puis quinte, avec les flèches.", en: "Start on the root first, then the third, then the fifth, with the arrows." },
          { fr: "Passe de majeur à mineur : une seule case bouge.", en: "Go from major to minor: a single fret moves." },
        ],
        ...practice("arp-2", 80),
      },
      {
        id: "arp-chain",
        title: { fr: "Traverse le manche en 12 notes", en: "Cross the neck in 12 notes" },
        where: { fr: "S’exercer · Enchaînement d’arpèges", en: "Practise · Linking arpeggios" },
        why: { fr: "Deux notes par corde : le chemin le plus court du grave à l’aigu.", en: "Two notes per string: the shortest way from low to high." },
        todo: [
          { fr: "Apprends les notes de Mi-La : le reste se répète à l’octave.", en: "Learn the notes on E-A: the rest repeats an octave higher." },
          { fr: "Essaie deux départs différents.", en: "Try two different starts." },
        ],
        ...practice("arp-h", 70),
      },
      {
        id: "impro-widen",
        title: { fr: "Une corde, deux, puis tout le manche", en: "One string, two, then the whole neck" },
        where: { fr: "Improviser · Un mode, un accord", en: "Improvise · One mode, one chord" },
        why: { fr: "Le même accord, de plus en plus de place : garde la liberté trouvée sur une corde.", en: "The same chord, more and more room: keep the freedom you found on one string." },
        todo: [
          { fr: "Commence sur une corde ; après trois minutes, passe à deux dans Réglages › Cordes jouées.", en: "Start on one string; after three minutes, go to two in Settings › Strings played." },
          { fr: "Finis sur toutes les cordes, en traversant au moins trois positions.", en: "Finish on all the strings, crossing at least three positions." },
        ],
        goal: { kind: "minutes", n: 10 },
        open: play("modal", "one-dorian", 1),
        ask: true,
      },
    ],
  },
  {
    id: "colours",
    level: { fr: "Expert", en: "Expert" },
    name: { fr: "Les couleurs et les voix", en: "Colours and voices" },
    who: { fr: "Tu te déplaces librement et tu veux faire entendre l’harmonie.", en: "You move freely and want the harmony to be heard." },
    goal: { fr: "Faire entendre l’accord, le mode et le mouvement des voix.", en: "Let the chord, the mode and the moving voices be heard." },
    cheer: {
      title: { fr: "Bravo, tu joues avec les couleurs !", en: "Well done, you are playing with colours!" },
      text: { fr: "Les modes, les notes guides, les enclosures, puis deux standards : tu es au bout du dernier niveau. La suite, c’est ta musique.", en: "The modes, the guide tones, enclosures, then two standards: you have reached the end of the last level. What comes next is your own music." },
    },
    steps: [
      {
        id: "modes",
        title: { fr: "Écoute les modes, du clair au sombre", en: "Hear the modes, from bright to dark" },
        where: { fr: "S’exercer · Les modes sur une tonique", en: "Practise · The modes on one tonic" },
        why: { fr: "D’un mode au suivant, une seule note descend, et toute la lumière change.", en: "From one mode to the next a single note comes down, and all the light changes." },
        todo: [
          { fr: "Chante la note qui change avant de la jouer.", en: "Sing the note that changes before you play it." },
          { fr: "Donne un mot à chaque mode : le tien, pas celui d’un livre.", en: "Give each mode a word: yours, not a book’s." },
        ],
        goal: { kind: "minutes", n: 5 },
        open: { tab: "doigte", id: "modes", prefs: [{ screen: "modes", key: "order", value: "bright" }] },
      },
      {
        id: "guides",
        title: { fr: "Suis les 3ces et les 7es", en: "Follow the 3rds and the 7ths" },
        where: { fr: "S’exercer · Les notes guides", en: "Practise · Guide tones" },
        why: { fr: "Deux notes suffisent à faire entendre un accord, et elles bougent très peu d’un accord à l’autre.", en: "Two notes are enough to make a chord heard, and they hardly move from one chord to the next." },
        todo: [
          { fr: "Repère celle qui reste et celle qui descend.", en: "Notice which one stays and which one comes down." },
          { fr: "Joue-les sans regarder le manche.", en: "Play them without looking at the neck." },
        ],
        goal: { kind: "minutes", n: 5 },
        open: { tab: "doigte", id: "guides" },
      },
      {
        id: "enclosures",
        title: { fr: "Entoure les notes", en: "Surround the notes" },
        where: { fr: "S’exercer · Gamme en enclosures", en: "Practise · Enclosures through the scale" },
        why: { fr: "Une note entourée attire l’oreille bien plus qu’une note jouée seule.", en: "A surrounded note draws the ear far more than one played alone." },
        todo: [
          { fr: "Entends la note visée avant de jouer celles qui l’entourent.", en: "Hear the target before you play the notes around it." },
          { fr: "Garde une forme qui te plaît pour tes improvisations.", en: "Keep a shape you like for your improvisations." },
        ],
        ...practice("enclosures", 80, [scale("major")]),
      },
      {
        id: "voices",
        title: { fr: "Conduis trois voix à la fois", en: "Lead three voices at once" },
        where: { fr: "S’exercer · Cycles de triades", en: "Practise · Triad cycles" },
        why: { fr: "Les sept triades d’une tonalité, chaque voix allant à la note la plus proche.", en: "The seven triads of a key, each voice going to the nearest note." },
        todo: [],
        goal: { kind: "see" },
      },
      {
        id: "standard-two-strings",
        title: { fr: "Un standard sur deux cordes", en: "A standard on two strings" },
        where: { fr: "Improviser · Autumn Leaves", en: "Improvise · Autumn Leaves" },
        why: { fr: "Les accords changent, les cordes non : tu suis l’harmonie au lieu de changer de position.", en: "The chords change, the strings do not: you follow the harmony instead of changing position." },
        todo: [
          { fr: "Au changement d’accord, va à la note la plus proche.", en: "When the chord changes, go to the nearest note." },
          { fr: "Change de paire de cordes à chaque tour de grille.", en: "Change pair of strings each time round the grid." },
        ],
        goal: { kind: "minutes", n: 5 },
        open: play("grid", "autumn", 2),
        ask: true,
      },
      {
        id: "aim-third",
        title: { fr: "Vise la tierce sur un standard", en: "Aim at the third on a standard" },
        where: { fr: "Improviser · All of Me", en: "Improvise · All of Me" },
        why: { fr: "Une phrase qui finit sur la tierce fait entendre l’accord, même sans accompagnement.", en: "A phrase that ends on the third makes the chord heard, even with no backing." },
        todo: [
          { fr: "Termine chaque phrase sur la tierce de l’accord.", en: "End each phrase on the chord’s third." },
          { fr: "Prépare-la : par-dessous, par-dessus, ou en l’entourant.", en: "Prepare it: from below, from above, or by surrounding it." },
        ],
        goal: { kind: "minutes", n: 5 },
        open: play("grid", "allofme", 0, { idea: "third" }),
        ask: true,
      },
    ],
  },
  {
    id: "modes",
    aside: true,
    level: { fr: "Modes", en: "Modes" },
    name: { fr: "Une gamme, sept couleurs", en: "One scale, seven colours" },
    who: { fr: "Tu as entendu parler du dorien ou du lydien et tu veux enfin les entendre.", en: "You have heard of Dorian or Lydian and want to hear them at last." },
    goal: { fr: "Entendre les sept modes de deux façons : sur la même tonique, puis en suivant les degrés.", en: "Hear the seven modes in two ways: on the same tonic, then following the degrees." },
    cheer: {
      title: { fr: "Bravo, tu entends les sept couleurs !", en: "Well done, you can hear the seven colours!" },
      text: { fr: "La même tonique dont la lumière change, puis les mêmes notes dont le centre se déplace : ce sont les deux façons de comprendre un mode, et tu as joué les deux.", en: "The same tonic in a changing light, then the same notes around a moving centre: the two ways to understand a mode, and you have played both." },
    },
    steps: [
      {
        id: "modes-tonic",
        title: { fr: "Sept modes, une seule tonique", en: "Seven modes, a single tonic" },
        where: { fr: "S’exercer · Les modes sur une tonique · tonique fixe", en: "Practise · The modes on one tonic · fixed tonic" },
        why: { fr: "La tonique ne bouge pas : d’un mode au suivant, tu entends exactement la note qui change.", en: "The tonic stays put: from one mode to the next, you hear exactly which note changes." },
        todo: [
          { fr: "La guitare joue la position depuis la tonique : écoute un mode, puis joue avec elle.", en: "The guitar plays the position from the tonic: listen to a mode, then play along." },
          { fr: "Arrête-toi sur la note entourée : c’est elle qui vient de changer.", en: "Stop on the ringed note: it is the one that has just changed." },
        ],
        goal: { kind: "minutes", n: 3 },
        open: { tab: "doigte", id: "modes", prefs: [modes("tonic", "fixed"), modes("guitar", true), modes("order", "bright")] },
      },
      {
        id: "modes-degrees",
        title: { fr: "Sept modes, les mêmes notes", en: "Seven modes, the same notes" },
        where: { fr: "S’exercer · Les modes sur une tonique · suit les degrés", en: "Practise · The modes on one tonic · follows the degrees" },
        why: { fr: "Cette fois les notes restent et c’est le centre qui se déplace, degré par degré : C ionien, D dorien, E phrygien…", en: "This time the notes stay and the centre moves, degree by degree: C Ionian, D Dorian, E Phrygian…" },
        todo: [
          { fr: "La main ne change pas de position : repère seulement la nouvelle tonique.", en: "The hand keeps its position: just find the new tonic." },
          { fr: "Compare avec l’étape d’avant : mêmes noms de modes, une autre façon de les entendre.", en: "Compare with the step before: the same mode names, another way to hear them." },
        ],
        goal: { kind: "minutes", n: 3 },
        open: { tab: "doigte", id: "modes", prefs: [modes("tonic", "relative"), modes("guitar", true), modes("order", "scale")] },
      },
    ],
  },
];
