/**
 * The « Théorie » pages of the two ways of going through the neck (FS-104), opened from the sections « En position »
 * and « Le long des cordes » of S'exercer and Explorer. Same plan and same blocks as theory.ts; each page sends to the
 * other. Our own words: the names quoted are inspirations, not methods the app follows.
 */
import type { TheoryPage } from "@/src/help/theory";

const practise = { fr: "Comment t’exercer", en: "How to practise" };
const idea = { fr: "Le principe", en: "The idea" };
const from = { fr: "D’où ça vient", en: "Where it comes from" };

export const APPROACH: Record<string, TheoryPage> = {
  "approach-position": {
    minutes: 3,
    title: { fr: "Jouer en position", en: "Playing in position" },
    summary: {
      fr: "La main se pose à un endroit du manche et n’en bouge plus : ce sont les notes qui changent de corde.",
      en: "The hand settles at one place on the neck and stays there: the notes change strings.",
    },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Une **position**, c’est une zone de 4 à 5 cases où chaque doigt a sa case. Tu y trouves la gamme, ses accords et ses arpèges, **sans déplacer la main**. Il en faut 5 pour couvrir le manche.",
          en: "A **position** is an area of 4 to 5 frets where each finger has its fret. The scale, its chords and its arpeggios are all there, **without moving the hand**. It takes 5 to cover the neck.",
        },
      },
      {
        t: "cards",
        items: [
          { title: { fr: "La main", en: "The hand" }, big: { fr: "fixe", en: "still" }, sub: { fr: "un doigt par case", en: "one finger per fret" }, accent: true },
          { title: { fr: "Les notes", en: "The notes" }, big: { fr: "↕", en: "↕" }, sub: { fr: "d’une corde à l’autre", en: "from string to string" } },
        ],
      },
      { t: "h", text: from },
      {
        t: "p",
        text: {
          fr: "Le **système CAGED** relie les 5 positions aux 5 formes d’accords ouverts (C, A, G, E, D) : connaître l’accord, c’est déjà connaître la gamme autour. Les 5 positions de l’appli sont de cette famille.",
          en: "The **CAGED system** ties the 5 positions to the 5 open chord shapes (C, A, G, E, D): knowing the chord already means knowing the scale around it. The app’s 5 positions belong to this family.",
        },
      },
      {
        t: "p",
        text: {
          fr: "**William Leavitt**, longtemps à la tête du département guitare de Berklee, en a fait une discipline : rester dans une position et y jouer plusieurs tonalités. Ses doigtés ne sont pas les nôtres ; c’est l’exercice qui inspire.",
          en: "**William Leavitt**, long the head of Berklee’s guitar department, made it a discipline: stay in one position and play several keys there. His fingerings are not ours; the practice is what inspires.",
        },
      },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Une seule position à la fois : la gamme, puis ses triades, puis ses arpèges.", en: "One position at a time: the scale, then its triads, then its arpeggios." },
          { fr: "Repère les toniques, et la forme d’accord cachée dans la position.", en: "Find the tonics, and the chord shape hidden in the position." },
          { fr: "Garde la main au même endroit et change de tonalité : quelle position tombe sous tes doigts ?", en: "Keep the hand in the same place and change key: which position falls under your fingers?" },
          { fr: "Quand tu te sens enfermé dans la boîte, passe à l’autre approche : **Le long des cordes**.", en: "When you feel stuck in the box, switch to the other approach: **Along the strings**." },
        ],
      },
      { t: "keep", text: { fr: "Main fixe, notes qui changent de corde. Idéal pour voir l’accord et la gamme ensemble.", en: "Hand still, notes changing strings. Ideal to see the chord and the scale together." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  "approach-strings": {
    minutes: 6,
    title: { fr: "Jouer le long des cordes", en: "Playing along the strings" },
    summary: {
      fr: "On reste sur une corde, ou sur deux, et c’est la main qui voyage. La gamme devient une distance qu’on voit et qu’on entend.",
      en: "Stay on one string, or on two, and let the hand travel. The scale becomes a distance you can see and hear.",
    },
    example: {
      label: { fr: "Écouter la gamme", en: "Hear the scale" },
      play: { steps: [0, 2, 4, 5, 7, 9, 11, 12].map((s) => [s]), ms: 380 },
    },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Sur une seule corde, **une case = un demi-ton**, toujours. La gamme majeure s’y lit comme sur un clavier : 2 – 2 – 1 – 2 – 2 – 2 – 1 cases. Plus de schéma à réciter : tu vois l’intervalle avant de le jouer.",
          en: "On a single string, **one fret = a half step**, always. The major scale reads as on a keyboard: 2 – 2 – 1 – 2 – 2 – 2 – 1 frets. No shape to recite: you see the interval before you play it.",
        },
      },
      {
        t: "cards",
        items: [
          { title: { fr: "Une corde", en: "One string" }, big: { fr: "↔", en: "↔" }, sub: { fr: "la mélodie, les distances", en: "melody and distances" }, accent: true },
          { title: { fr: "Deux cordes", en: "Two strings" }, big: { fr: "1–4 · 5–8", en: "1–4 · 5–8" }, sub: { fr: "quatre notes par corde, une octave sous la main", en: "four notes per string, an octave under the hand" } },
        ],
      },
      { t: "h", text: { fr: "Les 7 modes, case par case", en: "The 7 modes, fret by fret" } },
      {
        t: "p",
        text: {
          fr: "Garde la **même tonique** et compare. Chaque colonne est une case de la corde. La tierce fait deux familles : **majeurs** et **mineurs**. Dans chacune, apprends la première ligne ; pour les autres, retiens seulement ce qui change, **en couleur**.",
          en: "Keep the **same tonic** and compare. Each column is a fret of the string. The third makes two families: **major** and **minor**. In each, learn the first line; for the others, remember only what changes, **in colour**.",
        },
      },
      { t: "modeTable" },
      { t: "small", text: { fr: "Tableau d’après Andy Bowen (Jazz guitar with Andy), qui part des modes parallèles de Goodrick.", en: "Table after Andy Bowen (Jazz guitar with Andy), building on Goodrick’s parallel modes." } },
      { t: "link", text: { fr: "Voir sa vidéo (en anglais)", en: "Watch his video" }, url: "https://youtu.be/tfDQzYnApco" },
      { t: "h", text: from },
      {
        t: "p",
        text: {
          fr: "**Mick Goodrick**, guitariste de jazz et professeur à Berklee, propose de commencer par là dans « The Advancing Guitarist » : une corde, puis deux, et les positions ensuite. Il ne donne pas de méthode toute faite : à toi de chercher.",
          en: "**Mick Goodrick**, jazz guitarist and Berklee teacher, suggests starting there in « The Advancing Guitarist »: one string, then two, and positions afterwards. He gives no ready-made method: it is for you to search.",
        },
      },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Choisis une corde et une gamme. Monte et descends en disant les degrés.", en: "Pick a string and a scale. Go up and down saying the degrees." },
          { fr: "Pour la montée et la descente guidées : **S’exercer** › Gamme sur une corde.", en: "For a guided way up and down: **Practice** › Scale on one string." },
          { fr: "Invente une phrase de 3 ou 4 notes, puis chante-la avant de la rejouer.", en: "Make up a phrase of 3 or 4 notes, then sing it before playing it again." },
          { fr: "Tu n’as plus d’idée ? C’est normal, et c’est là que l’exercice commence : reste sur la corde, laisse des silences.", en: "Out of ideas? That is normal, and that is where the exercise begins: stay on the string, leave silences." },
          { fr: "En musique : **Improviser** › Progressions modales › Un mode, un accord, puis Réglages › Cordes jouées › 1 corde.", en: "With music: **Improvise** › Modal progressions › One mode, one chord, then Settings › Strings played › 1 string." },
          { fr: "Passe à deux cordes voisines, puis rejoins les positions : **En position**.", en: "Move to two neighbouring strings, then join the positions: **In position**." },
        ],
      },
      { t: "keep", text: { fr: "Une case = un demi-ton. Une corde pour entendre, deux pour relier, les positions pour tout rassembler.", en: "One fret = a half step. One string to hear, two to connect, positions to bring it all together." } },
    ],
  },
};
