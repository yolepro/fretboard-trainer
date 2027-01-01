/**
 * The « Théorie » pages of S'exercer, after the first three (theory.ts): the other scale exercises, the arpeggios, the
 * broken scales, the modes and the jazz harmony. Same plan and same blocks as theory.ts; keyed by the exercise's
 * preset id (ExerciseLibrary) or the frame's `theoryId`.
 */
import type { TheoryPage } from "@/src/help/theory";

const one = (xs: number[]) => xs.map((x) => [x]);

const practise = { fr: "Comment t’exercer", en: "How to practise" };
const idea = { fr: "Le principe", en: "The idea" };
const neck = { fr: "Sur le manche", en: "On the neck" };

export const PRACTICE: Record<string, TheoryPage> = {
  // ---------------------------------------------------------------------------------------------------------------
  string: {
    minutes: 3,
    title: { fr: "Gamme sur une corde", en: "Scale on one string" },
    summary: { fr: "Une seule corde, trois notes par endroit, et la main qui glisse : la gamme vue comme une ligne.", en: "A single string, three notes per place, and the hand sliding: the scale seen as a line." },
    example: { label: { fr: "Écouter", en: "Listen" }, play: { steps: [[0], [2], [4], [5], [7], [9], [11], [12], [14]], ms: 380 } },
    blocks: [
      { t: "h", text: idea },
      { t: "p", text: { fr: "La gamme est découpée en **groupes de trois notes**. Tu joues un groupe sans bouger la main, puis elle glisse vers le suivant. Un groupe par temps, en triolets.", en: "The scale is cut into **groups of three notes**. Play a group without moving the hand, then slide to the next. One group per beat, in triplets." } },
      { t: "h", text: neck },
      { t: "p", text: { fr: "En G majeur sur la corde de Sol : A B C en cases 2, 4, 5 ; D E F♯ en 7, 9, 11 ; G A B en 12, 14, 16. Dans une gamme majeure, un groupe a trois formes possibles :", en: "In G major on the G string: A B C on frets 2, 4, 5; D E F♯ on 7, 9, 11; G A B on 12, 14, 16. In a major scale a group has three possible shapes:" } },
      {
        t: "cards",
        items: [
          { title: { fr: "Ton – ton", en: "Whole – whole" }, big: { fr: "2 + 2", en: "2 + 2" }, sub: { fr: "la plus large", en: "the widest" }, accent: true },
          { title: { fr: "Ton – demi-ton", en: "Whole – half" }, big: { fr: "2 + 1", en: "2 + 1" }, sub: { fr: "4 cases sous la main", en: "4 frets under the hand" } },
          { title: { fr: "Demi-ton – ton", en: "Half – whole" }, big: { fr: "1 + 2", en: "1 + 2" }, sub: { fr: "4 cases sous la main", en: "4 frets under the hand" } },
        ],
      },
      { t: "p", text: { fr: "La corde à vide n’est pas jouée : tous les groupes gardent ainsi leurs trois doigts. Le bouton de la corde permet d’en changer, et d’aller jusqu’à la case 12 ou au bout du manche.", en: "The open string is not played, so every group keeps its three fingers. The string button lets you change string, and go up to fret 12 or to the end of the neck." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Avant de glisser, regarde la case où l’index va se poser.", en: "Before sliding, look at the fret where your index will land." },
          { fr: "Dis les degrés en jouant : 2 3 4, 5 6 7, 1 2 3…", en: "Say the degrees as you play: 2 3 4, 5 6 7, 1 2 3…" },
          { fr: "Garde un son lié : le glissement ne doit pas s’entendre comme un trou.", en: "Keep it legato: the slide should not sound like a gap." },
          { fr: "Change de corde, puis de gamme. Ensuite, invente : **Improviser** › Réglages › Cordes jouées › 1 corde.", en: "Change string, then scale. Then make things up: **Improvise** › Settings › Strings played › 1 string." },
        ],
      },
      { t: "keep", text: { fr: "Trois notes, la main glisse, trois notes. Deux tons : 2 + 2 ; avec un demi-ton : 2 + 1 ou 1 + 2.", en: "Three notes, the hand slides, three notes. Two whole steps: 2 + 2; with a half step: 2 + 1 or 1 + 2." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  intervals: {
    minutes: 3,
    title: { fr: "Intervalles", en: "Intervals" },
    summary: { fr: "La distance entre deux notes, sans gamme ni tonalité : une forme à reconnaître partout sur le manche.", en: "The distance between two notes, with no scale and no key: a shape to recognise all over the neck." },
    example: { label: { fr: "Écouter la quarte", en: "Hear the fourth" }, play: { steps: [[0], [5], [5], [10], [10], [15], [15], [20]], ms: 480 } },
    blocks: [
      { t: "h", text: idea },
      { t: "p", text: { fr: "Un intervalle se compte en **demi-tons**. Une quarte juste en fait 5, qu’elle parte de C ou de F♯ : même son, même forme. Choisis-en un et joue-le depuis la même case, sur chaque jeu de cordes.", en: "An interval is counted in **half steps**. A perfect fourth has 5, whether it starts from C or F♯: same sound, same shape. Pick one and play it from the same fret, on every set of strings." } },
      {
        t: "cards",
        items: [
          { title: { fr: "Seconde à quinte", en: "Second to fifth" }, big: { fr: "1 → 2", en: "1 → 2" }, sub: { fr: "deux cordes voisines", en: "two neighbouring strings" }, accent: true },
          { title: { fr: "Sixte à octave", en: "Sixth to octave" }, big: { fr: "1 → 3", en: "1 → 3" }, sub: { fr: "en sautant une corde", en: "skipping a string" } },
        ],
      },
      { t: "h", text: neck },
      { t: "p", text: { fr: "Où tombe la note du haut, par rapport à la note grave. Entre parenthèses : dès qu’on passe entre **Sol et Si**, accordées plus serré, elle est **une case plus loin**.", en: "Where the top note falls, compared with the low one. In brackets: as soon as you cross between **G and B**, tuned closer together, it is **one fret further**." } },
      {
        t: "steps",
        items: [
          { fr: "Seconde mineure : 4 cases en arrière (3). Majeure : 3 en arrière (2).", en: "Minor second: 4 frets back (3). Major: 3 back (2)." },
          { fr: "Tierce mineure : 2 cases en arrière (1). Majeure : 1 en arrière (même case).", en: "Minor third: 2 frets back (1). Major: 1 back (same fret)." },
          { fr: "Quarte juste : même case (1 plus loin). Triton : 1 plus loin (2). Quinte juste : 2 plus loin (3).", en: "Perfect fourth: same fret (1 further). Tritone: 1 further (2). Perfect fifth: 2 further (3)." },
          { fr: "Sixte mineure : 2 cases en arrière (1). Majeure : 1 en arrière (même case).", en: "Minor sixth: 2 frets back (1). Major: 1 back (same fret)." },
          { fr: "Septième mineure : même case (1 plus loin). Majeure : 1 plus loin (2). Octave : 2 plus loin (3).", en: "Minor seventh: same fret (1 further). Major: 1 further (2). Octave: 2 further (3)." },
        ],
      },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Un seul intervalle par séance : reste dessus jusqu’à l’entendre avant de le jouer.", en: "One interval per session: stay on it until you hear it before you play it." },
          { fr: "Chante la deuxième note, puis vérifie.", en: "Sing the second note, then check." },
          { fr: "Change de case avec les flèches : la forme ne bouge pas, seules les notes changent.", en: "Change fret with the arrows: the shape stays, only the notes change." },
          { fr: "Pour l’oreille seule : **Défis** › Reconnais l’intervalle.", en: "For the ear alone: **Challenges** › Name the interval." },
        ],
      },
      { t: "keep", text: { fr: "Un intervalle = une forme. Une case de plus quand on passe entre Sol et Si.", en: "One interval = one shape. One more fret when you cross between G and B." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  "scale-intervals": {
    minutes: 4,
    title: { fr: "Gamme par intervalles", en: "Scale in intervals" },
    summary: { fr: "Jouer la gamme en sautant toujours du même nombre de degrés : de la seconde à l’octave.", en: "Playing the scale always jumping by the same number of degrees: from the second to the octave." },
    example: { label: { fr: "Écouter les tierces", en: "Hear the thirds" }, play: { steps: [[0], [4], [2], [5], [4], [7], [5], [9], [7], [11], [9], [12], [11], [14], [12]], ms: 360 } },
    blocks: [
      { t: "h", text: idea },
      { t: "p", text: { fr: "Joue chaque note de la gamme, suivie de celle qui vient quelques degrés plus loin, puis avance d’un cran. Pour la **tierce**, on saute une note : 1-3, 2-4, 3-5… La gamme devient une phrase.", en: "Play each note of the scale followed by the one a few degrees further, then move one step on. For the **third**, skip one note: 1-3, 2-4, 3-5… The scale becomes a phrase." } },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 1, role: "dim" }, { i: 2, role: "third" }], caption: { fr: "1 → 3 : on saute le 2", en: "1 → 3: skip the 2" } },
      { t: "h", text: { fr: "Deux tailles", en: "Two sizes" } },
      { t: "p", text: { fr: "Un même intervalle n’a pas toujours la même taille : cela dépend du degré de départ. Dans une gamme **majeure** :", en: "The same interval is not always the same size: it depends on the degree you start from. In a **major** scale:" } },
      {
        t: "steps",
        items: [
          { fr: "Secondes : 5 majeures, 2 mineures (3–4 et 7–1).", en: "Seconds: 5 major, 2 minor (3–4 and 7–1)." },
          { fr: "Tierces : 3 majeures (sur 1, 4, 5), 4 mineures. Ce sont elles qui rendent chaque accord majeur ou mineur.", en: "Thirds: 3 major (on 1, 4, 5), 4 minor. They make each chord major or minor." },
          { fr: "Quartes : toutes justes, sauf 4–7 (F–B en C).", en: "Fourths: all perfect but 4–7 (F–B in C)." },
          { fr: "Quintes : toutes justes, sauf 7–4 (B–F en C).", en: "Fifths: all perfect but 7–4 (B–F in C)." },
          { fr: "Sixtes : 4 majeures (sur 1, 2, 4, 5), 3 mineures. La tierce à l’envers.", en: "Sixths: 4 major (on 1, 2, 4, 5), 3 minor. The third upside down." },
          { fr: "Septièmes : 2 majeures (sur 1 et 4), 5 mineures. La couleur des accords de quatre sons.", en: "Sevenths: 2 major (on 1 and 4), 5 minor. The colour of four-note chords." },
          { fr: "Octaves : la même note, plus haut.", en: "Octaves: the same note, higher up." },
        ],
      },
      { t: "thirds" },
      { t: "h", text: { fr: "Trois gammes suffisent", en: "Three scales are enough" } },
      { t: "p", text: { fr: "Un **mode** a les mêmes paires que sa majeure : D dorien et C majeur, c’est le même exercice, parti d’ailleurs. La **mineure harmonique** et la **mineure mélodique** apportent d’autres formes : trois quartes n’y sont pas justes, dont une de 4 demi-tons, qui sonne comme une tierce majeure (B–E♭ en C mineur).", en: "A **mode** has the same pairs as its major: D dorian and C major are the same exercise, started elsewhere. The **harmonic** and **melodic minor** bring other shapes: three fourths are not perfect, one of them 4 half steps wide, sounding like a major third (B–E♭ in C minor)." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Commence par les tierces, lentement (60) : deux notes par temps.", en: "Start with thirds, slowly (60): two notes per beat." },
          { fr: "Dis les degrés en jouant : 1-3, 2-4, 3-5…", en: "Say the degrees as you play: 1-3, 2-4, 3-5…" },
          { fr: "Chante la deuxième note avant de la jouer.", en: "Sing the second note before you play it." },
          { fr: "Quartes sur deux cordes à la même case : roule le bout du doigt au lieu de le soulever.", en: "Fourths on two strings at the same fret: roll the fingertip instead of lifting it." },
          { fr: "À partir de la quinte, la main droite saute des cordes : ralentis, puis passe à la version horizontale.", en: "From the fifth on, the picking hand skips strings: slow down, then move on to the horizontal version." },
        ],
      },
      { t: "keep", text: { fr: "Même saut sur chaque degré, deux tailles possibles. Deux tierces empilées font une triade : c’est l’exercice suivant.", en: "The same jump on every degree, two possible sizes. Two stacked thirds make a triad: that is the next exercise." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  bertha: {
    minutes: 4,
    tag: { fr: "jazz", en: "jazz" },
    title: { fr: "Majeure et Bertha", en: "Major and diminished" },
    summary: { fr: "Entrer dans la tension et en sortir : la gamme majeure, puis la gamme diminuée, sans rupture.", en: "Into the tension and out of it: the major scale, then the diminished scale, without a break." },
    example: { label: { fr: "C majeur, G7 Bertha, C", en: "C major, G7 diminished, C" }, play: { steps: one([0, 2, 4, 5, 7, 9, 11, 12, 13, 14, 16, 17, 19, 20, 22, 23, 24]), ms: 240 } },
    blocks: [
      { t: "h", text: { fr: "Qui est Bertha ?", en: "The diminished scale" } },
      { t: "p", text: { fr: "Le **mode de Bertha** est le nom français de la **gamme diminuée** : huit notes, un ton et un demi-ton en alternance. Selon l’intervalle par lequel on commence, elle a deux visages.", en: "French jazz players call the **diminished scale** the **Bertha mode**: eight notes, whole and half steps in turn. It has two faces, depending on the step it starts with." } },
      {
        t: "cards",
        items: [
          { title: { fr: "Demi-ton / ton, sur G7", en: "Half / whole, over G7" }, big: { fr: "G A♭ B♭ B C♯ D E F", en: "G A♭ B♭ B C♯ D E F" }, sub: { fr: "l’accord 7, avec ♭9, ♯9 et ♯11", en: "the 7 chord, with ♭9, ♯9 and ♯11" }, accent: true },
          { title: { fr: "Ton / demi-ton, sur C°7", en: "Whole / half, over C°7" }, big: { fr: "C D E♭ F G♭ A♭ A B", en: "C D E♭ F G♭ A♭ A B" }, sub: { fr: "l’accord diminué, avant de revenir à C", en: "the diminished chord, before coming back to C" } },
        ],
      },
      { t: "h", text: idea },
      { t: "p", text: { fr: "Sur G7, cinq notes de Bertha sont déjà dans C majeur : **D E F G B**. Il n’y a donc que deux choses à changer : **A** s’ouvre en A♭ et B♭, **C** monte en C♯. Ce sont les notes en **violet** sur le manche.", en: "Over G7, five of its notes are already in C major: **D E F G B**. So only two things change: **A** opens into A♭ and B♭, **C** rises to C♯. They are the notes in **violet** on the neck." } },
      { t: "p", text: { fr: "La règle de l’exercice : huit notes de l’une, huit notes de l’autre, et **jamais de saut** au passage. C’est ce demi-ton ou ce ton de raccord qui fait entendre la résolution.", en: "The rule here: eight notes of one, eight of the other, and **never a leap** in between. That half or whole step is what makes the resolution heard." } },
      { t: "small", text: { fr: "La forme se répète toutes les 3 cases : il n’existe que trois gammes de Bertha différentes.", en: "The shape repeats every 3 frets: there are only three different diminished scales." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Joue d’abord la position en majeur, puis arrête-toi au premier changement et cherche les notes violettes.", en: "First play the position in major, then stop at the first change and find the violet notes." },
          { fr: "Quatre notes avant le changement, la gamme qui vient apparaît en **pointillés** : regarde déjà où tu vas.", en: "Four notes before the change, the coming scale shows in **dashes**: look ahead to where you are going." },
          { fr: "Très lentement, chante la note qui suit le changement avant de la jouer.", en: "Very slowly, sing the note after the change before you play it." },
          { fr: "Passe de **G7 → C** à **C°7 → C** dans la pastille, et compare les deux tensions.", en: "Switch from **G7 → C** to **C°7 → C** in the pill, and compare the two tensions." },
          { fr: "Enchaîne avec l’arpège **°7** : ses quatre notes sont une note de Bertha sur deux.", en: "Follow with the **°7** arpeggio: its four notes are every other note of this scale." },
        ],
      },
      { t: "keep", text: { fr: "Majeure, Bertha, majeure : deux notes changent, et on passe toujours par la voisine.", en: "Major, diminished, major: two notes change, and you always go through the neighbour." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  enclosures: {
    minutes: 4,
    tag: { fr: "jazz", en: "jazz" },
    title: { fr: "Gamme en enclosures", en: "Enclosures through the scale" },
    summary: { fr: "Une seule règle, appliquée à toutes les notes d’une position : on les entoure une par une, de l’aigu au grave.", en: "One rule, applied to every note of a position: surround them one by one, from high to low." },
    example: { label: { fr: "Écouter une octave", en: "Hear one octave" }, play: { steps: [12, 9, 10, 11, 10, 7, 8, 9, 8, 5, 6, 7, 6, 4, 5, 2, 3, 4, 3, 0, 1, 2, 1, -1, 0].map((n) => [n]), ms: 230 } },
    blocks: [
      { t: "h", text: idea },
      { t: "p", text: { fr: "Entourer une note, c’est jouer ce qu’il y a **juste au-dessus** et **juste au-dessous**, puis arriver dessus. Ici, pas besoin de penser à l’accord : on le fait sur **toutes les notes de la gamme**.", en: "Surrounding a note means playing what is **just above** and **just below** it, then landing on it. No need to think about the chord here: do it on **every note of the scale**." } },
      { t: "h", text: { fr: "La règle, en trois gestes", en: "The rule, in three moves" } },
      {
        t: "steps",
        items: [
          { fr: "**Descends** jusqu’à une case au-dessus de la note visée.", en: "**Come down** to one fret above the note you aim at." },
          { fr: "**Saute** sur la note de la gamme juste en dessous.", en: "**Skip** to the scale note just below it." },
          { fr: "**Remonte** case par case jusqu’à la note visée. Elle devient le départ de la suivante.", en: "**Climb back** fret by fret to the note. It becomes the start of the next one." },
        ],
      },
      { t: "h", text: { fr: "Trois formes, selon les écarts", en: "Three shapes, depending on the gaps" } },
      { t: "small", text: { fr: "En C majeur.", en: "In C major." } },
      {
        t: "cards",
        items: [
          { title: { fr: "Un ton de chaque côté", en: "A whole step on each side" }, big: { fr: "E E♭ C C♯ → D", en: "E E♭ C C♯ → D" }, sub: { fr: "quatre notes autour de la cible", en: "four notes around the target" }, accent: true },
          { title: { fr: "Un demi-ton au-dessus", en: "A half step above" }, big: { fr: "C A A♯ → B", en: "C A A♯ → B" }, sub: { fr: "on est déjà à côté : on saute tout de suite", en: "already next to it: skip at once" } },
          { title: { fr: "Un demi-ton au-dessous", en: "A half step below" }, big: { fr: "G G♭ E → F", en: "G G♭ E → F" }, sub: { fr: "rien à remonter : E touche F", en: "nothing to climb: E touches F" } },
        ],
      },
      { t: "p", text: { fr: "Les formes n’ont pas toutes la même longueur : la cible ne tombe donc **pas toujours sur le temps**. C’est un exercice de doigts et d’oreille ; dans une phrase, tu choisiras où la poser.", en: "The shapes are not all the same length, so the target does **not always fall on the beat**. This is an exercise for the fingers and the ear; in a phrase, you choose where to place it." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Joue d’abord la gamme seule en descendant : il faut la **voir** avant de l’entourer.", en: "First play the plain scale coming down: you need to **see** it before you surround it." },
          { fr: "Très lentement, arrête-toi sur chaque note **cerclée de violet** : c’est la cible.", en: "Very slowly, stop on each note **ringed in violet**: it is the target." },
          { fr: "Garde une seule forme qui te plaît, et place-la dans une improvisation.", en: "Keep one shape you like, and use it in an improvisation." },
          { fr: "Change de position avec les flèches, puis de tonalité.", en: "Change position with the arrows, then change key." },
        ],
      },
      { t: "small", text: { fr: "D’après un exercice de Jared, de la chaîne Sound Guitar Lessons (« Ultimate Jazz Guitar Enclosures Exercise »).", en: "After an exercise by Jared, from the Sound Guitar Lessons channel (“Ultimate Jazz Guitar Enclosures Exercise”)." } },
      { t: "keep", text: { fr: "Descendre à côté, sauter dessous, remonter dessus.", en: "Down beside it, skip below it, climb onto it." } },
    ],
  },
  zigzag: {
    minutes: 3,
    title: { fr: "Gamme en zigzag", en: "Zigzag scale" },
    summary: { fr: "Monter une position, redescendre la suivante, remonter celle d’après : la gamme avance sur le manche sans jamais s’arrêter.", en: "Up one position, down the next, up the one after: the scale moves along the neck and never stops." },
    example: { label: { fr: "Écouter deux positions", en: "Hear two positions" }, play: { steps: [-1, 0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24, 26, 28, 29, 28, 26, 24, 23, 21, 19, 17, 16, 14, 12, 11, 9, 7, 5, 4, 2].map((n) => [n]), ms: 260 } },
    blocks: [
      { t: "h", text: idea },
      { t: "p", text: { fr: "Travaillées une par une, les positions restent des **îlots** : on monte, on redescend, on s’arrête. Ici, chaque position mène à la suivante, et on change toujours au même endroit : sur une **corde de Mi**.", en: "Practised one by one, positions stay **islands**: up, down, stop. Here each position leads to the next, and you always change at the same place: on an **E string**." } },
      { t: "p", text: { fr: "Une position sur deux se joue en montant, l’autre en descendant. Tu apprends donc à y **entrer par le haut**, ce qu’on travaille rarement.", en: "Every other position is played going up, the others coming down. So you learn to **enter from the top**, which is rarely practised." } },
      { t: "h", text: neck },
      {
        t: "steps",
        items: [
          { fr: "Monte la première position, du Mi grave au Mi aigu.", en: "Climb the first position, from the low E to the high E." },
          { fr: "Reste sur le **Mi aigu** et continue la gamme jusqu’à la dernière note de la position suivante.", en: "Stay on the **high E** and carry on the scale up to the last note of the next position." },
          { fr: "Redescends toute cette position jusqu’au Mi grave.", en: "Come all the way down that position to the low E." },
          { fr: "Reste sur le **Mi grave**, continue jusqu’à la position d’après, et remonte.", en: "Stay on the **low E**, carry on to the position after, and climb again." },
          { fr: "En haut du manche, reviens par le même chemin.", en: "At the top of the neck, come back the same way." },
        ],
      },
      { t: "p", text: { fr: "En G majeur, de la position 1 à la 2 : le Mi aigu passe des cases 2, 3, 5 aux cases 7 et 8. De la 2 à la 3, le Mi grave passe de la case 5 aux cases 7, 8 et 10.", en: "In G major, from position 1 to 2: the high E goes from frets 2, 3, 5 to frets 7 and 8. From 2 to 3, the low E goes from fret 5 to frets 7, 8 and 10." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Commence par **2 positions**, en boucle, à un tempo où le changement ne s’entend pas.", en: "Start with **2 positions**, looped, at a tempo where the change cannot be heard." },
          { fr: "Passe à 3 positions, puis à tout le manche.", en: "Move on to 3 positions, then to the whole neck." },
          { fr: "Change le départ avec les flèches : chaque position doit se jouer dans les deux sens.", en: "Change the start with the arrows: every position should be played both ways." },
          { fr: "Avant de bouger, **regarde la case d’arrivée**, pas ta main.", en: "Before you move, **look at the fret you are going to**, not at your hand." },
        ],
      },
      { t: "keep", text: { fr: "On change de position sur une corde de Mi : l’aigu en haut, le grave en bas.", en: "Change position on an E string: the high one at the top, the low one at the bottom." } },
    ],
  },
  passages: {
    minutes: 4,
    title: { fr: "Trouver les passages", en: "Finding the ways across" },
    summary: { fr: "Passer d’une position à la suivante sans saut : un doigt glisse de deux cases, et la main a changé de place.", en: "Going from one position to the next without a jump: a finger slides two frets, and the hand has moved." },
    example: { label: { fr: "Écouter la montée", en: "Hear the way up" }, play: { steps: [[-1], [0], [2], [4], [5], [7], [9], [11], [12], [14], [16], [17], [19], [21], [23], [24]], ms: 320 } },
    blocks: [
      { t: "h", text: { fr: "Le carré, ton repère", en: "The square, your landmark" } },
      { t: "p", text: { fr: "Les degrés **7-1** et **3-4** sont les deux demi-tons de la gamme majeure. Sur deux cordes voisines, ils se touchent et forment un **carré**. Chaque position en a deux : les repérer suffit à savoir où tu es.", en: "Degrees **7-1** and **3-4** are the two half steps of the major scale. On two neighbouring strings they sit side by side and form a **square**. Each position has two: spot them and you know where you are." } },
      { t: "p", text: { fr: "Entre Sol et Si, accordées plus serré, le carré est décalé d’une case.", en: "Between G and B, tuned closer together, the square is shifted by one fret." } },
      { t: "h", text: { fr: "Où glisser", en: "Where to slide" } },
      { t: "p", text: { fr: "On glisse là où la position suivante n’ajoute **qu’une note** sur la corde. C’est toujours la dernière note de la corde, un **1**, un **4** ou un **5**, qui avance de **deux cases** avec le même doigt.", en: "Slide where the next position adds **only one note** on the string. It is always the last note of the string, a **1**, a **4** or a **5**, that moves **two frets** with the same finger." } },
      { t: "passages" },
      { t: "p", text: { fr: "Touche **Retour** pour voir la descente : c’est la première note de la corde qui recule de deux cases, **7 → 6**, **3 → 2** ou **6 → 5**. Le 7 et le 3 sont le bord du carré.", en: "Touch **Back** to see the way down: the first note of the string moves back two frets, **7 → 6**, **3 → 2** or **6 → 5**. The 7 and the 3 are the edge of the square." } },
      { t: "h", text: { fr: "Exercice 1 : aller-retour", en: "Exercise 1: there and back" } },
      {
        t: "steps",
        items: [
          { fr: "Monte la position. Arrivé au 5, glisse sur le 6 : tu es dans la position suivante.", en: "Climb the position. At the 5, slide to the 6: you are in the next position." },
          { fr: "Continue jusqu’à la note la plus aiguë, puis redescends.", en: "Go on to the highest note, then come back down." },
          { fr: "Sur la corde juste au-dessus du premier glissé, glisse du 7 au 6 : te voilà revenu.", en: "On the string just above the first slide, slide from the 7 to the 6: you are back." },
          { fr: "Change de paire avec les flèches du manche.", en: "Change pair with the arrows on the neck." },
        ],
      },
      { t: "h", text: { fr: "Exercice 2 : tout le manche", en: "Exercise 2: the whole neck" } },
      { t: "p", text: { fr: "Le même geste revient toutes les deux cordes. En partant de la position 5 : **6 7 1**, **2 3 4**, glissé sur 5. En partant de la position 1 : **7 1 2**, **3 4 5**, glissé sur 6.", en: "The same move comes back every two strings. Starting from position 5: **6 7 1**, **2 3 4**, slide to 5. Starting from position 1: **7 1 2**, **3 4 5**, slide to 6." } },
      { t: "p", text: { fr: "En A♭, depuis la position 5 : cases 1 3 4 sur Mi et La, 3 5 6 sur Ré et Sol, 6 8 9 sur Si et Mi, et un dernier glissé jusqu’à la case 11.", en: "In A♭, from position 5: frets 1 3 4 on E and A, 3 5 6 on D and G, 6 8 9 on B and E, and a last slide up to fret 11." } },
      { t: "p", text: { fr: "Le retour suit la même idée. Depuis la position 5 : **5 4 3**, glissé sur 2, **1 7 6**. Depuis la position 1 : **5 4 3**, **2 1 7**, glissé sur 6. Tu retombes sur ta première note, et la boucle repart.", en: "The way back follows the same idea. From position 5: **5 4 3**, slide to 2, **1 7 6**. From position 1: **5 4 3**, **2 1 7**, slide to 6. You land on your first note, and the loop starts again." } },
      { t: "h", text: { fr: "Et les autres gammes ?", en: "What about other scales?" } },
      { t: "p", text: { fr: "Un **mode** a les passages de sa gamme majeure : D dorien se joue avec ceux de C majeur. Les mineures harmonique et mélodique ont d’autres formes, et d’autres passages.", en: "A **mode** has the ways across of its major scale: D dorian uses those of C major. The harmonic and melodic minor have other shapes, and other ways across." } },
      { t: "keep", text: { fr: "Deux carrés par position. En montant, le 1, le 4 ou le 5 glisse de deux cases ; en descendant, 7 → 6.", en: "Two squares per position. Going up, the 1, the 4 or the 5 slides two frets; coming down, 7 → 6." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  "intervals-h": {
    minutes: 4,
    title: { fr: "Intervalles le long du manche", en: "Intervals along the neck" },
    summary: { fr: "De la seconde à l’octave sur deux cordes : la main glisse au lieu de rester dans une position.", en: "From the second to the octave on two strings: the hand slides instead of staying in one position." },
    example: { label: { fr: "Écouter les tierces", en: "Hear the thirds" }, play: { steps: [[0, 4], [2, 5], [4, 7], [5, 9], [7, 11], [9, 12], [11, 14], [12, 16]], ms: 520 } },
    blocks: [
      { t: "h", text: idea },
      { t: "p", text: { fr: "On garde **deux cordes** et c’est la main qui **glisse** d’une paire à la suivante. En majeur, un intervalle n’a que deux formes au plus : on les **voit** revenir, et la gamme devient une ligne qui traverse tout le manche.", en: "Keep **two strings** and let the hand **slide** from one pair to the next. In major an interval has two shapes at most: you **see** them come back, and the scale becomes a line across the whole neck." } },
      {
        t: "cards",
        items: [
          { title: { fr: "Seconde à quinte", en: "Second to fifth" }, big: { fr: "1 → 2", en: "1 → 2" }, sub: { fr: "deux cordes voisines", en: "two neighbouring strings" }, accent: true },
          { title: { fr: "Sixte à octave", en: "Sixth to octave" }, big: { fr: "1 → 3", en: "1 → 3" }, sub: { fr: "en sautant une corde", en: "skipping a string" } },
        ],
      },
      { t: "h", text: neck },
      { t: "p", text: { fr: "Où tombe la note du haut. Entre parenthèses : quand on passe entre **Sol et Si**, elle est une case plus loin.", en: "Where the top note falls. In brackets: when you cross between **G and B**, it is one fret further." } },
      {
        t: "steps",
        items: [
          { fr: "Secondes : majeure 3 cases en arrière (2), mineure 4 (3).", en: "Seconds: major 3 frets back (2), minor 4 (3)." },
          { fr: "Tierces : majeure 1 case en arrière (même case), mineure 2 (1).", en: "Thirds: major 1 fret back (same fret), minor 2 (1)." },
          { fr: "Quarte juste : même case (1 plus loin). Quinte juste : 2 plus loin (3).", en: "Perfect fourth: same fret (1 further). Perfect fifth: 2 further (3)." },
          { fr: "Sixtes : majeure 1 case en arrière (même case), mineure 2 (1).", en: "Sixths: major 1 fret back (same fret), minor 2 (1)." },
          { fr: "Septièmes : majeure 1 case plus loin (2), mineure même case (1 plus loin). Octave : 2 plus loin (3).", en: "Sevenths: major 1 fret further (2), minor same fret (1 further). Octave: 2 further (3)." },
        ],
      },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Joue d’abord les deux notes ensemble, puis l’une après l’autre. En sautant une corde, étouffe celle du milieu avec le doigt qui tient la grave.", en: "Play both notes together first, then one after the other. When skipping a string, mute the middle one with the finger holding the low note." },
          { fr: "Glisse avec les mêmes doigts : la main ne saute pas, elle se déplace.", en: "Slide with the same fingers: the hand does not jump, it travels." },
          { fr: "Écoute l’alternance majeure / mineure : elle dessine la gamme.", en: "Listen to the major / minor pattern: it draws the scale." },
          { fr: "Les sixtes sur Sol et Mi aigu sont les plus chantantes : essaie-les après les tierces.", en: "The sixths on G and high E sing the most: try them after the thirds." },
        ],
      },
      { t: "keep", text: { fr: "Deux cordes, la main qui glisse. Jusqu’à la quinte : cordes voisines ; ensuite, on saute une corde.", en: "Two strings, the hand sliding. Up to the fifth: neighbouring strings; beyond, skip a string." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  triads: {
    minutes: 4,
    title: { fr: "Triades diatoniques", en: "Diatonic triads" },
    summary: {
      fr: "Empiler deux tierces sur chaque degré de la gamme : on obtient les 7 accords de la tonalité.",
      en: "Stack two thirds on each degree of the scale: you get the 7 chords of the key.",
    },
    example: {
      label: { fr: "Les 7 accords", en: "The 7 chords" },
      play: { steps: [[0, 4, 7], [2, 5, 9], [4, 7, 11], [5, 9, 12], [7, 11, 14], [9, 12, 16], [11, 14, 17], [12, 16, 19]], ms: 750 },
    },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Une **triade**, c’est trois notes : une fondamentale, sa **tierce** et sa **quinte** — deux tierces empilées. En partant de chaque degré et en ne prenant que les notes de la gamme, on obtient 7 accords.",
          en: "A **triad** is three notes: a root, its **third** and its **fifth** — two stacked thirds. Starting on each degree and using only the notes of the scale gives 7 chords.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 2, role: "third" }, { i: 4, role: "fifth" }], caption: { fr: "1 – 3 – 5 : la triade du Ier degré", en: "1 – 3 – 5: the triad of degree I" } },
      { t: "h", text: { fr: "Majeur, mineur, diminué", en: "Major, minor, diminished" } },
      {
        t: "cards",
        items: [
          { title: { fr: "Majeur", en: "Major" }, big: { fr: "I · IV · V", en: "I · IV · V" }, sub: { fr: "tierce majeure + tierce mineure", en: "major third + minor third" }, accent: true },
          { title: { fr: "Mineur", en: "Minor" }, big: { fr: "ii · iii · vi", en: "ii · iii · vi" }, sub: { fr: "tierce mineure + tierce majeure", en: "minor third + major third" } },
          { title: { fr: "Diminué", en: "Diminished" }, big: { fr: "vii°", en: "vii°" }, sub: { fr: "deux tierces mineures", en: "two minor thirds" } },
        ],
      },
      { t: "diatonic", kind: "triads" },
      { t: "small", text: { fr: "Les chiffres romains notent le degré : en majuscules les accords majeurs, en minuscules les mineurs.", en: "Roman numerals give the degree: capitals for major chords, lower case for minor ones." } },
      { t: "h", text: neck },
      { t: "p", text: { fr: "Dans la position, chaque triade se joue en arpège : fondamentale, tierce, quinte, puis on monte d’un degré. Les couleurs montrent le rôle de chaque note.", en: "In the position, each triad is played as an arpeggio: root, third, fifth, then up one degree. The colours show each note’s role." } },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "Trois notes par temps : des **triolets**. La fondamentale de chaque triade tombe sur le temps (l’allure **Lent**, dans le tempo, les étale sur deux temps). On choisit la gamme (majeure, mineures…) et la position dans les pastilles.", en: "Three notes per beat: **triplets**. The root of each triad falls on the beat (the **Slow** pace, in the tempo, spreads them over two beats). Pick the scale (major, minors…) and the position in the pills." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Dis le nom de l’accord avant de le jouer : C, Dm, Em…", en: "Say the chord’s name before you play it: C, Dm, Em…" },
          { fr: "Écoute la différence majeur / mineur à chaque accord.", en: "Hear the major / minor difference on each chord." },
          { fr: "Lentement, puis un cran de tempo (+4) quand c’est propre deux fois.", en: "Slowly, then one tempo notch (+4) when it is clean twice." },
        ],
      },
      { t: "keep", text: { fr: "Triade = 1-3-5. En majeur : I, IV, V majeurs ; ii, iii, vi mineurs ; vii° diminué.", en: "Triad = 1-3-5. In major: I, IV, V major; ii, iii, vi minor; vii° diminished." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  "triads-h": {
    minutes: 4,
    title: { fr: "Triades horizontales", en: "Triads along the neck" },
    summary: {
      fr: "Les mêmes triades sur 2 ou 3 cordes, en glissant le long du manche — et leurs renversements.",
      en: "The same triads on 2 or 3 strings, sliding along the neck — and their inversions.",
    },
    example: { label: { fr: "Do majeur, 3 formes", en: "C major, 3 shapes" }, play: { steps: [[0, 4, 7], [4, 7, 12], [7, 12, 16], [12, 16, 19]], ms: 800 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Une triade a trois notes, donc trois façons de les ranger : la fondamentale en bas (**état fondamental**), la tierce en bas (**1er renversement**) ou la quinte en bas (**2e renversement**). Sur un groupe de cordes, ces trois formes se suivent le long du manche.",
          en: "A triad has three notes, so three ways to stack them: root at the bottom (**root position**), third at the bottom (**1st inversion**) or fifth at the bottom (**2nd inversion**). On one string group, the three shapes follow each other along the neck.",
        },
      },
      {
        t: "cards",
        items: [
          { title: { fr: "Fondamental", en: "Root position" }, big: { fr: "1 3 5", en: "1 3 5" }, sub: { fr: "la plus stable", en: "the most stable" }, accent: true },
          { title: { fr: "1er renv.", en: "1st inv." }, big: { fr: "3 5 1", en: "3 5 1" }, sub: { fr: "la tierce en bas", en: "third at the bottom" } },
          { title: { fr: "2e renv.", en: "2nd inv." }, big: { fr: "5 1 3", en: "5 1 3" }, sub: { fr: "la quinte en bas", en: "fifth at the bottom" } },
        ],
      },
      { t: "h", text: neck },
      { t: "p", text: { fr: "Les cordes aiguës (sol-si-mi) sonnent clair et servent beaucoup en accompagnement. En montant d’une forme à l’autre, **une seule note bouge à la fois** : c’est ce qui rend les enchaînements fluides.", en: "The high strings (G-B-E) sound bright and are used a lot for comping. Going from one shape to the next, **only one note moves at a time**: that is what makes the changes smooth." } },
      { t: "diatonic", kind: "triads" },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "Trois notes par temps (triolets). Les triades de chaque degré restent sur le même groupe de cordes — **sur 2 ou 3 cordes**, au choix — et montent le long du manche.", en: "Three notes per beat (triplets). Each degree’s triad stays on the same string group — **on 2 or 3 strings**, your choice — and climbs the neck." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Repère la fondamentale (rouge) dans chaque forme : c’est ton point d’appui.", en: "Find the root (red) in each shape: it is your anchor." },
          { fr: "Monte un degré à la fois en gardant le même groupe de cordes.", en: "Go up one degree at a time on the same string group." },
          { fr: "Puis essaie de rester dans une zone en changeant de renversement.", en: "Then try staying in one area by changing inversion." },
        ],
      },
      { t: "keep", text: { fr: "Trois formes par accord et par groupe de cordes : 1-3-5, 3-5-1, 5-1-3. Une note bouge à la fois.", en: "Three shapes per chord and string group: 1-3-5, 3-5-1, 5-1-3. One note moves at a time." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  sevenths: {
    minutes: 4,
    title: { fr: "Arpèges 7e diatoniques", en: "Diatonic seventh arpeggios" },
    summary: {
      fr: "Une tierce de plus sur chaque triade : les 7 accords à 4 sons de la tonalité, la base de l’harmonie jazz.",
      en: "One more third on each triad: the 7 four-note chords of the key, the basis of jazz harmony.",
    },
    example: {
      label: { fr: "Les 7 accords", en: "The 7 chords" },
      play: { steps: [[0, 4, 7, 11], [2, 5, 9, 12], [4, 7, 11, 14], [5, 9, 12, 16], [7, 11, 14, 17], [9, 12, 16, 19], [11, 14, 17, 21], [12, 16, 19, 23]], ms: 850 },
    },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "On empile une troisième tierce : **1-3-5-7**. La septième ajoute une couleur — douce sur ∆7, tendue sur 7, sombre sur m7. Chaque degré a la sienne.",
          en: "Stack a third third: **1-3-5-7**. The seventh adds a colour — soft on ∆7, tense on 7, dark on m7. Each degree has its own.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 2, role: "third" }, { i: 4, role: "fifth" }, { i: 6, role: "seventh" }], caption: { fr: "1 – 3 – 5 – 7", en: "1 – 3 – 5 – 7" } },
      { t: "diatonic", kind: "sevenths" },
      {
        t: "small",
        text: {
          fr: "Deux ∆7 (I, IV), trois m7 (ii, iii, vi), un seul 7 (V) et un ø (vii). Le V7 est le seul accord de **dominante** : il contient le triton (3 et 7) qui veut se résoudre sur I.",
          en: "Two ∆7 (I, IV), three m7 (ii, iii, vi), a single 7 (V) and one ø (vii). V7 is the only **dominant** chord: it holds the tritone (3 and 7) that wants to resolve to I.",
        },
      },
      { t: "h", text: neck },
      { t: "p", text: { fr: "Dans la position, chaque arpège monte de la fondamentale à la septième, puis on passe au degré suivant. La 7e (en violet) est souvent juste un ton ou un demi-ton sous l’octave.", en: "In the position, each arpeggio climbs from the root to the seventh, then on to the next degree. The 7th (purple) is often a whole or half step below the octave." } },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "Quatre notes par temps : des **doubles croches** (1-3-5-7, 2-4-6-8…). La fondamentale tombe sur le temps ; l’allure **Lent** passe en croches. Gamme et position se choisissent dans les pastilles.", en: "Four notes per beat: **sixteenths** (1-3-5-7, 2-4-6-8…). The root falls on the beat; the **Slow** pace switches to eighths. Scale and position are chosen in the pills." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Dis le nom complet : C∆7, Dm7, Em7, F∆7, G7, Am7, Bø.", en: "Say the full name: C∆7, Dm7, Em7, F∆7, G7, Am7, Bø." },
          { fr: "Écoute la 7e : un demi-ton sous l’octave (∆7) ou un ton (7, m7, ø).", en: "Hear the 7th: a half step below the octave (∆7) or a whole step (7, m7, ø)." },
          { fr: "Enchaîne-les sans t’arrêter, le métronome sur les temps.", en: "Chain them without stopping, the metronome on the beats." },
        ],
      },
      { t: "keep", text: { fr: "I∆7 ii m7 iii m7 IV∆7 V7 vi m7 vii ø. Un seul accord de dominante : V7.", en: "I∆7 ii m7 iii m7 IV∆7 V7 vi m7 vii ø. A single dominant chord: V7." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  "sevenths-h": {
    minutes: 3,
    title: { fr: "Arpèges 7e horizontaux", en: "Seventh arpeggios along the neck" },
    summary: {
      fr: "Les accords à 4 sons sur 2 à 4 cordes, le long du manche : pour relier les positions entre elles.",
      en: "Four-note chords on 2 to 4 strings, along the neck: to join the positions together.",
    },
    example: { label: { fr: "Écouter", en: "Listen" }, play: { steps: one([0, 4, 7, 11, 12, 16, 19, 23, 24]), ms: 300 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Au lieu de jouer l’arpège dans une boîte, on le **déroule** sur peu de cordes : deux notes par corde, puis on glisse vers l’aigu. On découvre ainsi les mêmes notes à d’autres endroits du manche.",
          en: "Instead of playing the arpeggio in a box, **unroll** it on few strings: two notes per string, then slide up. You find the same notes in other places on the neck.",
        },
      },
      { t: "diatonic", kind: "sevenths" },
      { t: "h", text: neck },
      { t: "p", text: { fr: "Les **notes communes** entre deux accords voisins sont tes points de passage : elles restent sous le doigt pendant que les autres bougent.", en: "The **common notes** between neighbouring chords are your crossing points: they stay under the finger while the others move." } },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "Quatre notes par temps (doubles croches). Au choix **sur 2, 3 ou 4 cordes** : moins il y a de cordes, plus la main voyage.", en: "Four notes per beat (sixteenths). Your choice **on 2, 3 or 4 strings**: the fewer strings, the more the hand travels." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Commence sur 2 cordes, puis passe à 3 et 4.", en: "Start on 2 strings, then go to 3 and 4." },
          { fr: "Garde le même doigté d’un accord à l’autre quand c’est possible.", en: "Keep the same fingering from chord to chord when possible." },
          { fr: "Vise la 3ce et la 7e : ce sont elles qui disent l’accord.", en: "Aim for the 3rd and the 7th: they say what the chord is." },
        ],
      },
      { t: "keep", text: { fr: "Peu de cordes, beaucoup de manche. Les notes communes relient les positions.", en: "Few strings, lots of neck. Common notes join the positions." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  arp: {
    minutes: 4,
    title: { fr: "Arpèges à 4 sons", en: "Four-note arpeggios" },
    summary: {
      fr: "Jouer un accord note par note : les couleurs de septième, schéma par schéma.",
      en: "Playing a chord note by note: the seventh colours, shape by shape.",
    },
    example: { label: { fr: "Les 4 couleurs", en: "The 4 colours" }, play: { steps: [[0, 4, 7, 11], [0, 4, 7, 10], [0, 3, 7, 10], [0, 3, 6, 10]], ms: 1000 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Un **arpège**, c’est un accord dont on joue les notes l’une après l’autre. Contrairement à la gamme, il ne contient **que** les notes de l’accord : chaque note sonne juste sur lui.",
          en: "An **arpeggio** is a chord played one note after another. Unlike the scale, it holds **only** the chord’s notes: every note sounds right over it.",
        },
      },
      {
        t: "cards",
        items: [
          { title: { fr: "∆7 · majeur 7", en: "∆7 · major 7" }, big: { fr: "1 3 5 7", en: "1 3 5 7" }, sub: { fr: "doux, lumineux", en: "soft, bright" }, accent: true },
          { title: { fr: "7 · dominante", en: "7 · dominant" }, big: { fr: "1 3 5 ♭7", en: "1 3 5 ♭7" }, sub: { fr: "tendu, veut avancer", en: "tense, wants to move" } },
          { title: { fr: "m7 · mineur 7", en: "m7 · minor 7" }, big: { fr: "1 ♭3 5 ♭7", en: "1 ♭3 5 ♭7" }, sub: { fr: "sombre, posé", en: "dark, settled" } },
        ],
      },
      { t: "cards", items: [{ title: { fr: "ø · demi-diminué", en: "ø · half-diminished" }, big: { fr: "1 ♭3 ♭5 ♭7", en: "1 ♭3 ♭5 ♭7" }, sub: { fr: "instable, le II des cadences mineures", en: "unstable, the II of minor cadences" } }, { title: { fr: "°7 · diminué", en: "°7 · diminished" }, big: { fr: "1 ♭3 ♭5 ♭♭7", en: "1 ♭3 ♭5 ♭♭7" }, sub: { fr: "trois cases entre chaque note", en: "three frets between notes" } }] },
      { t: "p", text: { fr: "Le **°7** sort de la gamme diminuée, que les jazzmen français appellent **Bertha**. Ses quatre notes sont à égale distance : une seule forme, à déplacer de 3 cases en 3 cases. Joué une case au-dessus de la basse d’un accord 7, il donne ses 3, 5, ♭7 et **♭9** : A♭°7 sur G7.", en: "The **°7** comes from the diminished scale, which French jazz players call **Bertha**. Its four notes are evenly spaced: a single shape, moved 3 frets at a time. Played one fret above the bass of a 7 chord, it gives its 3, 5, ♭7 and **♭9**: A♭°7 over G7." } },
      { t: "h", text: neck },
      { t: "p", text: { fr: "Chaque arpège a **5 schémas**, comme la gamme a 5 positions. Change la couleur sans bouger la main : seule une ou deux notes se déplacent d’une case.", en: "Each arpeggio has **5 shapes**, just as the scale has 5 positions. Change colour without moving the hand: only one or two notes move by a fret." } },
      { t: "small", text: { fr: "Le sens du médiator se choisit dans la pastille **Réglages** de l’exercice : aller-retour strict, sweep (un coup qui balaie les cordes) ou économie (le plus court chemin).", en: "Pick strokes are chosen in the exercise’s **Settings** pill: strict alternate, sweep (one stroke across the strings) or economy (the shortest path)." } },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "L’arpège monte du grave à l’aigu dans le schéma, puis redescend, en **doubles croches** (4 notes par temps). La couleur (∆7, 7, m7, ø, °7) se choisit dans la pastille, le schéma avec les flèches.", en: "The arpeggio climbs from low to high in the shape, then comes back down, in **sixteenths** (4 notes per beat). The colour (∆7, 7, m7, ø, °7) is chosen in the pill, the shape with the arrows." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Un schéma, une couleur : maîtrise-les avant de changer.", en: "One shape, one colour: master them before changing." },
          { fr: "Puis passe de ∆7 à 7 à m7 dans le même schéma, et écoute ce qui change.", en: "Then go ∆7 to 7 to m7 in the same shape, and hear what changes." },
          { fr: "Chante la 7e avant de la jouer.", en: "Sing the 7th before you play it." },
        ],
      },
      { t: "keep", text: { fr: "∆7 1-3-5-7 · 7 1-3-5-♭7 · m7 1-♭3-5-♭7 · ø 1-♭3-♭5-♭7. Une case suffit pour changer de couleur.", en: "∆7 1-3-5-7 · 7 1-3-5-♭7 · m7 1-♭3-5-♭7 · ø 1-♭3-♭5-♭7. One fret is enough to change colour." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  "arp-h": {
    minutes: 3,
    title: { fr: "Enchaînement d’arpèges", en: "Linking arpeggios" },
    summary: {
      fr: "Un seul arpège, deux notes par corde : 12 notes pour traverser le manche, du Mi grave au Mi aigu.",
      en: "One arpeggio, two notes per string: 12 notes to cross the neck, from the low E to the high E.",
    },
    example: { label: { fr: "C∆7, départ tierce", en: "C∆7, starting on the third" }, play: { steps: one([4, 7, 11, 12, 16, 19, 23, 24, 28, 31, 35, 36, 35, 31, 28, 24, 23, 19, 16, 12, 11, 7, 4]), ms: 220 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Dans une position, un arpège à 4 sons reste sous la main. Avec **deux notes par corde**, la main avance un peu à chaque corde : on va **le plus haut possible avec le moins de notes**, sans écart de plus de 4 cases.",
          en: "In one position, a 4-note arpeggio stays under the hand. With **two notes per string**, the hand moves on a little at each string: you go **as high as possible with as few notes as possible**, never stretching more than 4 frets.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 2, role: "third" }, { i: 4, role: "fifth" }, { i: 6, role: "seventh" }], caption: { fr: "Toujours les mêmes 4 notes", en: "Always the same 4 notes" } },
      { t: "h", text: { fr: "Quatre départs", en: "Four starts" } },
      {
        t: "p",
        text: {
          fr: "La ligne porte le nom de sa **première note sur le Mi grave** : fondamentale, tierce, quinte ou septième. Les paires de cordes se répondent : ce que tu joues sur mi-la revient une octave plus haut sur ré-sol, puis sur si-mi.",
          en: "A line is named after its **first note on the low E string**: root, third, fifth or seventh. The pairs of strings answer each other: what you play on E-A comes back an octave higher on D-G, then on B-E.",
        },
      },
      {
        t: "cards",
        items: [
          { title: { fr: "Départ fondamentale (1)", en: "Start on the root (1)" }, big: { fr: "1 3 · 5 7", en: "1 3 · 5 7" }, sub: { fr: "finit sur la septième", en: "ends on the seventh" } },
          { title: { fr: "Départ tierce (3)", en: "Start on the third (3)" }, big: { fr: "3 5 · 7 1", en: "3 5 · 7 1" }, sub: { fr: "finit sur la fondamentale", en: "ends on the root" } },
          { title: { fr: "Départ quinte (5)", en: "Start on the fifth (5)" }, big: { fr: "5 7 · 1 3", en: "5 7 · 1 3" }, sub: { fr: "finit sur la tierce", en: "ends on the third" } },
          { title: { fr: "Départ septième (7)", en: "Start on the seventh (7)" }, big: { fr: "7 1 · 3 5", en: "7 1 · 3 5" }, sub: { fr: "la « Triade en octaves », la 7e en plus", en: "the “Triad in octaves”, plus the 7th" }, accent: true },
        ],
      },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Apprends d’abord les 4 notes de mi-la : le reste est la même chose, une puis deux octaves plus haut.", en: "First learn the 4 notes on E-A: the rest is the same, one then two octaves higher." },
          { fr: "Repère les fondamentales en rouge avant de jouer : ce sont tes points d’appui.", en: "Find the roots in red before playing: they are your landmarks." },
          { fr: "Redescends par le même chemin, au même tempo.", en: "Come back down the same way, at the same tempo." },
          { fr: "Change de départ avec les flèches, puis de couleur d’accord.", en: "Change the start with the arrows, then the chord colour." },
        ],
      },
      { t: "keep", text: { fr: "Deux notes par corde, quatre départs : tout le manche en 12 notes.", en: "Two notes per string, four starts: the whole neck in 12 notes." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  "arp-2": {
    minutes: 3,
    title: { fr: "Triade en octaves", en: "Triad in octaves" },
    summary: {
      fr: "Une seule forme de triade sur deux cordes, apprise une fois, puis remontée d’octave en octave sur tout le manche.",
      en: "One triad shape on two strings, learned once, then moved up octave by octave over the whole neck.",
    },
    example: { label: { fr: "La même forme, trois octaves", en: "The same shape, three octaves" }, play: { steps: one([0, 4, 7, 12, 16, 19, 24, 28, 31]), ms: 300 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Trois notes, fondamentale, tierce et quinte, sur deux cordes voisines : une petite forme qui tient sous la main. Comme mi-la, ré-sol et si-mi sont toutes accordées en **quarte**, cette forme est **identique** sur les trois paires : on l’apprend une fois et on la retrouve une octave plus haut, puis encore une.",
          en: "Three notes, root, third and fifth, on two neighbouring strings: a small shape under the hand. As E-A, D-G and B-E are all tuned a **fourth** apart, the shape is **identical** on the three pairs: learn it once and find it again an octave higher, and again.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 2, role: "third" }, { i: 4, role: "fifth" }] },
      { t: "h", text: { fr: "Trois départs", en: "Three starts" } },
      {
        t: "cards",
        items: [
          { title: { fr: "Départ fondamentale (1)", en: "Start on the root (1)" }, big: { fr: "1 | 3 5", en: "1 | 3 5" }, sub: { fr: "une note, puis deux", en: "one note, then two" }, accent: true },
          { title: { fr: "Départ tierce (3)", en: "Start on the third (3)" }, big: { fr: "3 5 | 1", en: "3 5 | 1" }, sub: { fr: "deux notes, puis une", en: "two notes, then one" } },
          { title: { fr: "Départ quinte (5)", en: "Start on the fifth (5)" }, big: { fr: "5 | 1 3", en: "5 | 1 3" }, sub: { fr: "une note, puis deux", en: "one note, then two" } },
        ],
      },
      { t: "small", text: { fr: "Le trait marque le changement de corde. La quinte et la fondamentale ne sont jamais sur la même corde : elles sont trop loin l’une de l’autre.", en: "The bar marks the change of string. The fifth and the root are never on the same string: they are too far apart." } },
      { t: "h", text: neck },
      {
        t: "p",
        text: {
          fr: "Mi-la, puis ré-sol, puis si-mi : à chaque paire, la forme monte d’une octave et se décale vers la caisse (2 cases de mi-la à ré-sol, 3 de ré-sol à si-mi). C’est le chemin le plus direct pour traverser le manche sur un accord.",
          en: "E-A, then D-G, then B-E: on each pair the shape goes up an octave and moves towards the body (2 frets from E-A to D-G, 3 from D-G to B-E). It is the most direct way across the neck on one chord.",
        },
      },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "Trois notes par temps (triolets). La triade est **majeure**, **mineure** ou **diminuée**. Pour ajouter la 7e, va dans « Enchaînement d’arpèges », départ septième : c’est le départ fondamentale, la 7e en plus.", en: "Three notes per beat (triplets). The triad is **major**, **minor** or **diminished**. To add the 7th, go to “Linking arpeggios”, starting on the seventh: it is the start on the root, plus the 7th." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Apprends la forme sur mi-la, départ fondamentale.", en: "Learn the shape on E-A, starting on the root." },
          { fr: "Remonte-la sur ré-sol puis si-mi sans regarder : c’est la même.", en: "Move it to D-G then B-E without looking: it is the same." },
          { fr: "Passe de majeur à mineur, puis à diminué : une seule case bouge à chaque fois.", en: "Go from major to minor, then to diminished: one fret moves each time." },
          { fr: "Change de départ avec les flèches : mêmes notes, autre forme.", en: "Change the start with the arrows: same notes, another shape." },
        ],
      },
      { t: "keep", text: { fr: "Une forme sur deux cordes, la même sur mi-la, ré-sol et si-mi : trois octaves d’un seul geste.", en: "One shape on two strings, the same on E-A, D-G and B-E: three octaves in one gesture." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  pairs: {
    minutes: 3,
    title: { fr: "Paires de triades", en: "Triad pairs" },
    summary: {
      fr: "Deux triades voisines, IV et V, alternées : 6 notes différentes de la gamme et un son moderne, ouvert.",
      en: "Two neighbouring triads, IV and V, alternated: 6 different notes of the scale and a modern, open sound.",
    },
    example: { label: { fr: "IV / V en boucle", en: "IV / V in a loop" }, play: { steps: one([5, 9, 12, 7, 11, 14, 5, 9, 12, 7, 11, 14]), ms: 280 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "IV et V n’ont **aucune note en commun** : ensemble, ils donnent 6 des 7 notes de la gamme (il manque la tonique). En les alternant, on obtient des lignes qui sonnent à la fois mélodiques et modernes, très utilisées en jazz.",
          en: "IV and V share **no note**: together they give 6 of the scale’s 7 notes (only the tonic is missing). Alternating them makes lines that sound both melodic and modern, much used in jazz.",
        },
      },
      { t: "diatonic", kind: "triads" },
      { t: "small", text: { fr: "Ici : le IV et le V de la tonalité.", en: "Here: the IV and the V of the key." } },
      { t: "h", text: { fr: "Up, Down, Alterné", en: "Up, Down, Alternate" } },
      { t: "p", text: { fr: "**Up** : les deux triades en montant. **Down** : en descendant. **Alterné** : l’une monte, l’autre descend — le plus musical, et le plus difficile.", en: "**Up**: both triads going up. **Down**: going down. **Alternate**: one up, the other down — the most musical, and the hardest." } },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "Trois notes par temps (triolets), une triade par temps. Les deux triades passent par leurs **renversements** (fondamentale, tierce ou quinte en bas) sans quitter **une position** de la gamme. Up, Down ou Alterné se choisissent dans les pastilles. Les mêmes triades marchent aussi en **mineur mélodique** (IV et V y sont aussi majeurs).", en: "Three notes per beat (triplets), one triad per beat. Both triads go through their **inversions** (root, third or fifth at the bottom) without leaving **one position** of the scale. Up, Down or Alternate are chosen in the pills. The same triads also work in **melodic minor** (IV and V are major there too)." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Joue chaque triade seule d’abord.", en: "Play each triad on its own first." },
          { fr: "Puis Up, Down, et enfin Alterné.", en: "Then Up, Down, and finally Alternate." },
          { fr: "Puis passe d’un renversement à l’autre sans quitter la position.", en: "Then go from one inversion to the next without leaving the position." },
        ],
      },
      { t: "keep", text: { fr: "IV + V = 6 notes de la gamme, aucune en commun. Un son ouvert, moderne.", en: "IV + V = 6 notes of the scale, none shared. An open, modern sound." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  "broken-3": {
    minutes: 3,
    title: { fr: "Gammes brisées par 3", en: "Broken scales in 3s" },
    summary: {
      fr: "Un motif de 3 notes qui avance d’une note : la gamme devient une phrase, en triolets.",
      en: "A 3-note pattern that moves on by one note: the scale becomes a phrase, in triplets.",
    },
    example: { label: { fr: "123 · 234 · 345…", en: "123 · 234 · 345…" }, play: { steps: one([0, 2, 4, 2, 4, 5, 4, 5, 7, 5, 7, 9, 7, 9, 11, 9, 11, 12]), ms: 210 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "On ne joue plus la gamme d’un trait : on joue un **motif** (1-2-3), puis le même motif un degré plus haut (2-3-4), et ainsi de suite. C’est une **séquence** — la façon la plus simple de transformer une gamme en musique.",
          en: "No more playing the scale in one go: play a **pattern** (1-2-3), then the same pattern one degree higher (2-3-4), and so on. It is a **sequence** — the simplest way to turn a scale into music.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 1, role: "third" }, { i: 2, role: "fifth" }], caption: { fr: "Le motif 1-2-3, puis 2-3-4…", en: "The pattern 1-2-3, then 2-3-4…" } },
      { t: "p", text: { fr: "En descente, le motif se retourne : 3-2-1, 4-3-2… On peut aussi sauter une note (1-2-4) ou choisir **ton motif** dans **Réglages**.", en: "Going down, the pattern turns over: 3-2-1, 4-3-2… You can also skip a note (1-2-4) or pick **your own pattern** in **Settings**." } },
      { t: "h", text: { fr: "Le rythme", en: "The rhythm" } },
      { t: "p", text: { fr: "Trois notes par temps : des **triolets**. Le premier de chaque groupe tombe sur le temps — accentue-le légèrement pour sentir la pulsation.", en: "Three notes per beat: **triplets**. The first of each group falls on the beat — accent it slightly to feel the pulse." } },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "Le motif se choisit dans **Réglages** : 123·234…, 321·432… (en descendant), 124·235… (avec un saut), ou le tien. L’allure **Lent**, dans le tempo, étale chaque triolet sur deux temps.", en: "Pick the pattern in **Settings**: 123·234…, 321·432… (going down), 124·235… (with a skip), or your own. The **Slow** pace, in the tempo, spreads each triplet over two beats." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Lentement (60), en comptant « 1-et-a ».", en: "Slowly (60), counting “1-and-a”." },
          { fr: "Écoute le métronome : le 1 de chaque motif tombe avec le clic.", en: "Listen to the metronome: the 1 of each pattern lands on the click." },
          { fr: "Puis 90, puis invente ton motif.", en: "Then 90, then invent your pattern." },
        ],
      },
      { t: "keep", text: { fr: "Un motif qui avance d’un degré. Trois notes par temps, la première sur le temps.", en: "A pattern moving up a degree. Three notes per beat, the first on the beat." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  "broken-4": {
    minutes: 3,
    title: { fr: "Gammes brisées par 4", en: "Broken scales in 4s" },
    summary: {
      fr: "Le même principe avec 4 notes : en doubles croches, le motif retombe toujours sur le temps.",
      en: "The same idea with 4 notes: in sixteenths, the pattern always lands on the beat.",
    },
    example: { label: { fr: "1234 · 2345…", en: "1234 · 2345…" }, play: { steps: one([0, 2, 4, 5, 2, 4, 5, 7, 4, 5, 7, 9, 5, 7, 9, 11, 7, 9, 11, 12]), ms: 190 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Quatre notes (1-2-3-4), puis on repart du degré suivant (2-3-4-5). Avec quatre notes par temps, chaque motif commence **sur le temps** : c’est très carré, idéal pour travailler la régularité.",
          en: "Four notes (1-2-3-4), then start again from the next degree (2-3-4-5). With four notes per beat, each pattern starts **on the beat**: very square, ideal for working on evenness.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 1, role: "third" }, { i: 2, role: "fifth" }, { i: 3, role: "seventh" }], caption: { fr: "1-2-3-4, puis 2-3-4-5…", en: "1-2-3-4, then 2-3-4-5…" } },
      { t: "p", text: { fr: "Variantes : 4-3-2-1 en descente, ou des motifs qui sautent (3-1-3-5, en arpège) : ils mélangent gamme et accord.", en: "Variants: 4-3-2-1 going down, or patterns that skip (3-1-3-5, arpeggio-like): they mix scale and chord." } },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "Le motif se choisit dans **Réglages** : 1234·2345…, 4321·5432…, 3135·4246…, ou le tien. L’allure **Lent** passe en croches (2 notes par temps).", en: "Pick the pattern in **Settings**: 1234·2345…, 4321·5432…, 3135·4246…, or your own. The **Slow** pace switches to eighths (2 notes per beat)." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Compte « 1-i-et-a » : une note par syllabe.", en: "Count “1-e-and-a”: one note per syllable." },
          { fr: "Aller-retour strict au médiator : bas sur le temps.", en: "Strict alternate picking: down on the beat." },
          { fr: "Régulier avant rapide : un cran de tempo (+4) seulement quand c’est propre.", en: "Even before fast: one tempo notch (+4) only when it is clean." },
        ],
      },
      { t: "keep", text: { fr: "Quatre notes par temps, chaque motif sur le temps. La régularité d’abord.", en: "Four notes per beat, each pattern on the beat. Evenness first." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  modes: {
    minutes: 4,
    tag: { fr: "modes", en: "modes" },
    title: { fr: "Les modes sur une tonique", en: "The modes on one tonic" },
    summary: {
      fr: "Les 7 modes de la gamme majeure, joués sur la même tonique : du plus clair au plus sombre, une note change à chaque fois.",
      en: "The 7 modes of the major scale, played on the same tonic: from brightest to darkest, one note changes each time.",
    },
    example: {
      label: { fr: "Lydien puis locrien", en: "Lydian then Locrian" },
      play: { steps: one([0, 2, 4, 6, 7, 9, 11, 12, 12, 10, 8, 6, 5, 3, 1, 0]), ms: 240 },
    },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Un **mode**, c’est la gamme majeure jouée à partir d’un autre degré : de ré à ré dans la gamme de do, on obtient **ré dorien**. Ici on fait l’inverse : on garde la **même tonique** et on change la gamme. On entend alors chaque mode pour sa couleur.",
          en: "A **mode** is the major scale played from another degree: from D to D in the C scale gives **D Dorian**. Here we do the reverse: keep the **same tonic** and change the scale. Then you hear each mode for its colour.",
        },
      },
      { t: "modes" },
      { t: "h", text: { fr: "La note qui colore", en: "The colour note" } },
      {
        t: "p",
        text: {
          fr: "Chaque mode a une note qui le distingue du majeur ou du mineur : la **♯4** du lydien, la **♭7** du mixolydien, la **6 majeure** du dorien, la **♭2** du phrygien. C’est elle qu’il faut faire entendre.",
          en: "Each mode has a note that sets it apart from major or minor: the Lydian **♯4**, the Mixolydian **♭7**, the Dorian **major 6**, the Phrygian **♭2**. That is the note to bring out.",
        },
      },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "Chaque mode dure le nombre de mesures choisi, sur son accord, avec la rythmique (Jazz, Rock ou Nappe). La guitare peut **jouer la position depuis la tonique** pour te montrer le chemin, ou se taire pour te laisser improviser. Autre façon de les voir : **Gamme de…**, les 7 modes d’une même gamme parente, chacun sur son degré — mêmes notes, tonique qui change.", en: "Each mode lasts the chosen number of bars, over its chord, with the backing (Jazz, Rock or Pad). The guitar can **play the position from the tonic** to show you the way, or stay silent and let you improvise. Another way to see them: **Scale of…**, the 7 modes of one parent scale, each on its degree — same notes, moving tonic." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Écoute l’accord de chaque mode avant de jouer : il change avec lui.", en: "Hear each mode’s chord before playing: it changes with it." },
          { fr: "Cherche la note qui a bougé par rapport au mode d’avant.", en: "Find the note that moved from the previous mode." },
          { fr: "Termine tes phrases sur la tonique, puis sur la note colorée.", en: "End your phrases on the tonic, then on the colour note." },
        ],
      },
      { t: "keep", text: { fr: "Lydien, ionien, mixolydien, dorien, éolien, phrygien, locrien : du plus clair au plus sombre, une note à la fois.", en: "Lydian, Ionian, Mixolydian, Dorian, Aeolian, Phrygian, Locrian: brightest to darkest, one note at a time." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  guides: {
    minutes: 4,
    tag: { fr: "jazz", en: "jazz" },
    title: { fr: "Les notes guides", en: "Guide tones" },
    summary: {
      fr: "La tierce et la septième de chaque accord : deux notes qui suffisent à faire entendre toute une progression.",
      en: "The third and seventh of each chord: two notes that are enough to make a whole progression heard.",
    },
    example: { label: { fr: "II – V – I, 3ce et 7e", en: "II – V – I, 3rd and 7th" }, play: { steps: [[-10, 0, 5], [-5, -1, 5], [-12, -1, 4]], ms: 1100 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "La fondamentale et la quinte sont les mêmes dans un accord majeur ou mineur. Ce sont la **tierce** (majeur ou mineur ?) et la **septième** (quelle couleur ?) qui disent vraiment ce qu’est l’accord. On les appelle **notes guides**.",
          en: "The root and fifth are the same in a major or minor chord. The **third** (major or minor?) and the **seventh** (which colour?) really say what the chord is. They are called **guide tones**.",
        },
      },
      { t: "cadence" },
      { t: "guides" },
      { t: "h", text: { fr: "Elles bougent à peine", en: "They barely move" } },
      {
        t: "p",
        text: {
          fr: "D’un accord au suivant, chaque note guide reste sur place ou bouge **d’un demi-ton ou d’un ton**. La 7e d’un accord devient souvent la 3ce du suivant. Sur le manche, la progression avance d’une case à la fois.",
          en: "From one chord to the next, each guide tone stays or moves **by a half or whole step**. The 7th of one chord often becomes the 3rd of the next. On the neck, the progression moves one fret at a time.",
        },
      },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "La progression se choisit dans les pastilles — II–V–I, turnaround, cycle des quintes, blues, mineur… — avec 1, 2 ou 4 mesures par accord. Trois façons de voir les voix : **sur 2 cordes** (ré et sol, le plus compact), **dans la position** (toutes les 3ces et 7es du bloc) ou **une ligne** (une note par accord, la plus proche). La rythmique (Nappe, Rock ou Jazz) joue la progression, et la guitare peut jouer les notes guides avec toi.", en: "The progression is chosen in the pills — II–V–I, turnaround, cycle of fifths, blues, minor… — with 1, 2 or 4 bars per chord. Three ways to see the voices: **on 2 strings** (D and G, the most compact), **in the position** (every 3rd and 7th of the block) or **one line** (one note per chord, the nearest). The backing (Pad, Rock or Jazz) plays the progression, and the guitar can play the guide tones with you." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Joue seulement les notes guides, une par accord, sur la rythmique.", en: "Play only the guide tones, one per chord, over the backing." },
          { fr: "Puis les deux ensemble, comme un petit accord.", en: "Then both together, like a small chord." },
          { fr: "Chante-les : c’est la mélodie cachée de la progression.", en: "Sing them: they are the progression’s hidden melody." },
        ],
      },
      { t: "keep", text: { fr: "3ce et 7e disent l’accord. Elles bougent d’un demi-ton ou d’un ton au plus.", en: "3rd and 7th say the chord. They move by a half or whole step at most." } },
    ],
  },

  // ---------------------------------------------------------------------------------------------------------------
  shells: {
    minutes: 4,
    tag: { fr: "jazz", en: "jazz" },
    title: { fr: "Shell voicings", en: "Shell voicings" },
    summary: {
      fr: "L’accord réduit à l’essentiel : fondamentale, tierce, septième. Trois notes pour accompagner tout le jazz.",
      en: "The chord stripped to the essentials: root, third, seventh. Three notes to comp through all of jazz.",
    },
    example: { label: { fr: "II – V – I en shells", en: "II – V – I in shells" }, play: { steps: [[-10, 0, 5], [-5, -1, 5], [-12, -1, 4]], ms: 1100 } },
    blocks: [
      { t: "h", text: idea },
      {
        t: "p",
        text: {
          fr: "Un **shell** garde la **fondamentale** à la basse et les deux **notes guides** (3 et 7). On enlève la quinte : elle n’apporte rien à la couleur et elle encombre. Résultat : un accord léger, clair, qui laisse de la place aux autres.",
          en: "A **shell** keeps the **root** in the bass and the two **guide tones** (3 and 7). The fifth goes: it adds nothing to the colour and it clutters. The result: a light, clear chord that leaves room for others.",
        },
      },
      { t: "scale", marks: [{ i: 0, role: "root" }, { i: 2, role: "third" }, { i: 4, role: "dim" }, { i: 6, role: "seventh" }], caption: { fr: "1 – 3 – 7 : sans la quinte", en: "1 – 3 – 7: no fifth" } },
      { t: "h", text: neck },
      {
        t: "cards",
        items: [
          { title: { fr: "Basse sur mi", en: "Root on E" }, big: { fr: "1 – 7 – 3", en: "1 – 7 – 3" }, sub: { fr: "la 7e en dessous de la 3ce", en: "the 7th below the 3rd" }, accent: true },
          { title: { fr: "Basse sur la", en: "Root on A" }, big: { fr: "1 – 3 – 7", en: "1 – 3 – 7" }, sub: { fr: "la 3ce en dessous de la 7e", en: "the 3rd below the 7th" } },
        ],
      },
      { t: "p", text: { fr: "En alternant basse sur mi et basse sur la, la main reste dans la même zone pour tout un II–V–I. Étouffe les autres cordes avec les doigts libres.", en: "Alternating root on E and root on A, the hand stays in the same area for a whole II–V–I. Mute the other strings with your free fingers." } },
      { t: "cadence" },
      { t: "h", text: { fr: "Le rythme Charleston", en: "The Charleston rhythm" } },
      { t: "p", text: { fr: "Un accord sur le 1, un autre sur le « et » du 2 : le rythme d’accompagnement le plus classique du swing.", en: "One chord on 1, another on the “and” of 2: the most classic swing comping rhythm." } },
      { t: "h", text: { fr: "Rythme et options", en: "Rhythm and options" } },
      { t: "p", text: { fr: "La progression se choisit dans les pastilles (II–V–I, turnaround, blues…), ou **le II–V–I dans les 12 tonalités**, qui fait le tour du cycle. Le rythme : **Charleston** ou **une attaque par mesure**, avec 1, 2 ou 4 mesures par accord. Les notes s’affichent en degrés (3, ♭7…) ou en noms.", en: "The progression is chosen in the pills (II–V–I, turnaround, blues…), or **II–V–I in all 12 keys**, going round the cycle. The rhythm: **Charleston** or **one hit per bar**, with 1, 2 or 4 bars per chord. Notes show as degrees (3, ♭7…) or names." } },
      { t: "h", text: practise },
      {
        t: "steps",
        items: [
          { fr: "Un accord par mesure, en rondes, pour placer les doigts.", en: "One chord per bar, as whole notes, to place the fingers." },
          { fr: "Puis le Charleston, court et léger.", en: "Then the Charleston, short and light." },
          { fr: "Écoute les notes guides bouger d’un accord à l’autre.", en: "Hear the guide tones move from chord to chord." },
        ],
      },
      { t: "keep", text: { fr: "1, 3, 7 : pas de quinte. Basse sur mi ou sur la, la main ne bouge presque pas.", en: "1, 3, 7: no fifth. Root on E or A, the hand barely moves." } },
    ],
  },
};
