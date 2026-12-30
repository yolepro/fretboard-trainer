// Explorer › Les arpèges (FS-82) : des positions complètes, du grave à l’aigu, aller et retour.
import { arpeggioPosition, upAndDown } from "./arpPositions";
import { windowNotes } from "./exercises";
import { CHORDS, TUNING, boxVariant, hasFullSecond, pcOf, scaleBoxes, setFretCount } from "./theory";

const KEYS = Array.from({ length: 12 }, (_, i) => i);
const chord = (id: string) => CHORDS.find((c) => c.id === id)!;
afterEach(() => setFretCount(22));
const position = (root: number, id: string, pos: number, v = 0, n = 22) => arpeggioPosition(root, chord(id), boxVariant(scaleBoxes(root, chord(id), false)[pos - 1], v), n);
/** « 5:8 » = Mi grave, case 8 (6 = Mi grave … 1 = Mi aigu, comme sur une tablature). */
const played = (root: number, id: string, pos: number) => windowNotes(root, chord(id), position(root, id, pos)).map((s) => `${s.loc!.string + 1}:${s.loc!.fret}`);

test("Cm7, position 2 : du C case 8 (Mi grave) au G case 15 (Mi aigu)", () => {
  expect(played(0, "m7", 2)).toEqual(["6:8", "6:11", "5:10", "5:13", "4:10", "4:13", "3:12", "2:11", "2:13", "1:11", "1:15"]);
});

test("C∆7, position 5 : le B de la corde de Sol est là, case 4", () => {
  expect(played(0, "maj7", 5)).toEqual(["6:7", "6:8", "5:7", "4:5", "3:4", "3:5", "2:5", "2:8", "1:7", "1:8"]);
});

test("une position déjà complète ne change pas : Cm7, position 1, cases 8 à 11", () => {
  const p = position(0, "m7", 1);
  expect([p.min, p.max]).toEqual([8, 11]);
});

test("tous les accords × 12 tonalités × positions × 1/2 et 2/2 × 20, 22, 24 cases : aucune note de l’accord ne manque, rien hors du manche", () => {
  for (const n of [20, 22, 24]) {
    setFretCount(n);
    for (const f of CHORDS)
      for (const root of KEYS) {
        const pcs = new Set(f.intervals.map((i) => pcOf(root + i.semi)));
        scaleBoxes(root, f, false).forEach((box, i) => {
          for (const v of [0, 1]) {
            if (v && !hasFullSecond(box, n)) continue;
            const where = `${f.id} ${root}, position ${i + 1}, ${v + 1}/2, ${n} cases`;
            const p = arpeggioPosition(root, f, boxVariant(box, v), n);
            const notes = windowNotes(root, f, p);
            notes.forEach((s) => {
              if (s.loc!.fret < 0 || s.loc!.fret > n || !pcs.has(pcOf(s.midi)) || TUNING[s.loc!.string] + s.loc!.fret !== s.midi) throw new Error(`${where} : note mal placée`);
            });
            for (let k = 1; k < notes.length; k++) for (let m = notes[k - 1].midi + 1; m < notes[k].midi; m++) if (pcs.has(pcOf(m))) throw new Error(`${where} : il manque ${m}`);
            if (p.max - p.min + 1 > 9) throw new Error(`${where} : ${p.min} à ${p.max}, trop large`);
          }
        });
      }
  }
});

test("l’aller-retour redescend par les mêmes notes ; en boucle, la première n’est pas jouée deux fois", () => {
  const up = windowNotes(0, chord("m7"), position(0, "m7", 2));
  const both = upAndDown(up, false);
  expect(both.map((s) => s.midi)).toEqual([...up, ...[...up].reverse().slice(1)].map((s) => s.midi));
  expect(upAndDown(up, true)).toEqual(both.slice(0, -1));
  expect(upAndDown(up.slice(0, 1), true)).toEqual(up.slice(0, 1));
});
