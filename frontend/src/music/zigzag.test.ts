// S'exercer › Gamme en zigzag (FS-113) : monter une position, redescendre la suivante ; on change de position sur une corde de Mi.
import { crossings, zigzag, zigzagStarts, zigzagView } from "./zigzag";
import { SCALES, TUNING, pcOf } from "./theory";

const KEYS = Array.from({ length: 12 }, (_, i) => i);
const scale = (id: string) => SCALES.find((s) => s.id === id)!;
const frets = (steps: { loc?: { fret: number } | null }[]) => steps.map((s) => s.loc!.fret);
const start = (root: number, id: string, pos: number, n = 22) => zigzagStarts(root, scale(id), n).findIndex((p) => p.pos === pos);

describe("Gamme en zigzag", () => {
  test("G majeur, positions 1 à 3 : on monte la 1, on passe à la 2 sur le Mi aigu, on la redescend, on passe à la 3 sur le Mi grave, on la monte", () => {
    const z = zigzag(7, scale("major"), 22, start(7, "major", 0), 3, false);
    expect(frets(z.steps.slice(0, z.turn))).toEqual([
      2, 3, 5, 2, 3, 5, 2, 4, 5, 2, 4, 5, 3, 5, 2, 3, 5, // position 1, en montant
      7, 8, // Mi aigu : les notes de la position 2
      7, 5, 8, 7, 5, 7, 5, 4, 7, 5, 4, 7, 5, 8, 7, 5, // position 2, en descendant
      7, 8, 10, // Mi grave : jusqu'à la position 3
      7, 9, 10, 7, 9, 10, 7, 9, 7, 8, 10, 7, 8, 10, // position 3, en montant
    ]);
    expect(z.boxes.map((b) => b.pos + 1)).toEqual([1, 2, 3]);
  });

  test("le retour est l’image de l’aller : on redescend la 3, on remonte la 2, on redescend la 1 jusqu’à la première note", () => {
    const z = zigzag(7, scale("major"), 22, start(7, "major", 0), 3, false);
    const up = z.steps.slice(0, z.turn);
    expect(z.steps.slice(z.turn)).toEqual([...up].reverse().slice(1));
    expect(z.at.slice(z.turn)).toEqual([...z.at.slice(0, z.turn)].reverse().slice(1));
  });

  test("en boucle, la première note n’est pas jouée deux fois", () => {
    const once = zigzag(7, scale("major"), 22, 0, 2, false).steps;
    expect(zigzag(7, scale("major"), 22, 0, 2, true).steps).toEqual(once.slice(0, -1));
  });

  test("les changements de position se font sur une corde de Mi : l’aigu en montant la 1, le grave en bas de la 2", () => {
    const z = zigzag(7, scale("major"), 22, start(7, "major", 0), 3, false);
    expect(crossings(z).map(({ string, from, to }) => [string, from, to])).toEqual([
      [0, 5, 8], [5, 5, 10], // aller
      [5, 7, 5], [0, 7, 2], // retour
    ]);
  });

  test("toutes les gammes × 12 tonalités × départs × étendues : la gamme sans trou, chaque note dans sa position, jamais hors du manche", () => {
    for (const f of SCALES)
      for (const root of KEYS) {
        const pcs = new Set(f.intervals.map((i) => pcOf(root + i.semi)));
        for (const n of [20, 22, 24]) {
          const starts = zigzagStarts(root, f, n);
          if (!starts.length) throw new Error(`${f.id} ${root} ${n} : aucun départ`);
          for (let from = 0; from < starts.length; from++)
            for (const count of [2, 3, 5, 0]) {
              const where = `${f.id} ${root} ${n} cases, départ ${from}, ${count}`;
              const z = zigzag(root, f, n, from, count, false);
              if (z.boxes.length < 2 || (count && z.boxes.length > count)) throw new Error(`${where} : ${z.boxes.length} positions`);
              z.steps.forEach((s, i) => {
                const { string, fret } = s.loc!;
                if (TUNING[string] + fret !== s.midi || fret < 0 || fret > n) throw new Error(`${where} : note ${i} mal placée`);
                if (!pcs.has(pcOf(s.midi))) throw new Error(`${where} : note ${i} hors de la gamme`);
                if (!i) return;
                const [a, b] = [z.steps[i - 1].midi, s.midi].sort((x, y) => x - y);
                if (a === b) throw new Error(`${where} : note ${i} répétée`);
                for (let m = a + 1; m < b; m++) if (pcs.has(pcOf(m))) throw new Error(`${where} : note sautée avant ${i}`);
                if (z.at[i] !== z.at[i - 1] && (string !== z.steps[i - 1].loc!.string || (string !== 0 && string !== 5))) throw new Error(`${where} : changement de position hors d’une corde de Mi`);
              });
              expect(crossings(z)).toHaveLength(2 * (z.boxes.length - 1));
            }
        }
      }
  });

  test("ce que le manche montre : la position jouée et le chemin sur la corde de Mi vers la suivante", () => {
    const z = zigzag(7, scale("major"), 22, start(7, "major", 0), 3, false);
    const see = (i: number) => {
      const v = zigzagView(z, i);
      return [v.box.pos + 1, v.up, v.crossing && [v.crossing.string, v.crossing.from, v.crossing.to]];
    };
    expect(see(0)).toEqual([1, true, [0, 5, 8]]);
    expect(see(17)).toEqual([2, true, [0, 5, 8]]); // en route, sur la case 7
    expect(see(19)).toEqual([2, false, [5, 5, 10]]);
    expect(see(40)).toEqual([3, true, null]); // dernière position : pas de flèche avant la note la plus haute
    expect(see(z.turn - 1)).toEqual([3, false, [5, 7, 5]]); // la note la plus haute : la suite descend
    expect(see(z.steps.length - 1)).toEqual([1, false, null]);
  });

  test("la note jouée est toujours éclairée, toutes gammes et tonalités", () => {
    for (const f of SCALES)
      for (const root of KEYS)
        for (const repeat of [true, false]) {
          const z = zigzag(root, f, 22, 0, 0, repeat);
          z.steps.forEach((s, i) => {
            if (!zigzagView(z, i).cells.has(`${s.loc!.string}:${s.loc!.fret}`)) throw new Error(`${f.id} ${root} : note ${i} éteinte`);
          });
        }
  });

  test("chaque position est jouée en entier, de la première à la dernière note", () => {
    for (const root of KEYS) {
      const z = zigzag(root, scale("dorian"), 24, 0, 0, false);
      const up = z.steps.slice(0, z.turn);
      z.boxes.forEach((b) => {
        const seen = new Set(up.map((s) => `${s.loc!.string}:${s.loc!.fret}`));
        b.rows.forEach((row, s) => row.forEach((f) => expect(seen.has(`${s}:${f}`)).toBe(true)));
      });
    }
  });
});
