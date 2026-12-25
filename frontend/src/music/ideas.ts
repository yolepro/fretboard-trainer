/**
 * Improviser › « Une idée » (FS-103): one playing instruction at a time, drawn at random — a limit to look for music
 * within, never a score. Our own wording; the spirit (one string, chosen limits, listening) is Mick Goodrick's.
 */
import type { StringCount } from "@/src/music/strings";

/** Where the player is: how many strings (0: all), and whether a mode — with its colour note — is played. */
export type IdeaContext = { strings: 0 | StringCount; modal: boolean };
/** `text`: French, the key of its English version (i18n). */
export type Idea = { id: string; text: string; when?: (c: IdeaContext) => boolean };

export const IDEAS: Idea[] = [
  { id: "two-notes", text: "Deux notes seulement : tout se passe dans le rythme." },
  { id: "three-notes", text: "Trois notes voisines, pas une de plus." },
  { id: "silence", text: "Une phrase courte, puis autant de silence." },
  { id: "sing", text: "Chante une phrase, puis joue-la." },
  { id: "slide", text: "Rejoins les notes importantes en glissant." },
  { id: "legato", text: "Attaque la première note, lie les suivantes." },
  { id: "bend", text: "Atteins une note en tirant la corde." },
  { id: "same-rhythm", text: "Garde le même rythme, change les notes." },
  { id: "answer", text: "Pose une question, puis réponds-lui." },
  { id: "repeat", text: "Répète ta phrase trois fois ; à la quatrième, change la fin." },
  { id: "third", text: "Termine chaque phrase sur la tierce de l’accord." },
  { id: "after-one", text: "Ne commence jamais une phrase sur le premier temps." },
  { id: "quiet", text: "Commence tout doucement, monte peu à peu." },
  { id: "tone", text: "La même phrase près du chevalet, puis près du manche : écoute le son changer." },
  { id: "colour", text: "Fais entendre la note de caractère dans chaque phrase.", when: (c) => c.modal },
  { id: "thirds", text: "Avance par tierces, pas par notes voisines." },
  { id: "sixth", text: "Un saut de sixte dans chaque phrase.", when: (c) => c.strings !== 1 }, // on one string: 8 or 9 frets
  { id: "one-finger", text: "Un seul doigt : écoute les distances.", when: (c) => c.strings === 1 },
  { id: "both-strings", text: "Les deux cordes ensemble : improvise à deux voix.", when: (c) => c.strings === 2 },
  { id: "travel", text: "Pars du sillet, finis au plus haut du manche.", when: (c) => c.strings !== 0 },
];

export const ideasFor = (c: IdeaContext) => IDEAS.filter((i) => !i.when || i.when(c));
export const ideaById = (id: string | undefined) => IDEAS.find((i) => i.id === id);

/** The ideas drawn so far, the new one last: each comes once before any comes back, never the same twice running. */
export function nextIdea(c: IdeaContext, seen: string[], random: () => number = Math.random): string[] {
  const last = seen[seen.length - 1];
  const pool = ideasFor(c).map((i) => i.id);
  const fresh = pool.filter((id) => !seen.includes(id));
  const among = fresh.length ? fresh : pool.filter((id) => id !== last);
  const id = among[Math.min(among.length - 1, Math.floor(random() * among.length))];
  return fresh.length ? [...seen, id] : [id];
}
