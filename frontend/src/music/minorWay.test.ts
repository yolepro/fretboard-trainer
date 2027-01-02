// Improviser › « En mineur » : une seule couleur mineure pour plusieurs accords (inspiré de Pat Martino).
import { improCells, improChords, improFrames, labelOver, minorChanges, modesFor, scaleIn, thirdIsSharp, type ImproChord } from "@/src/music/impro";
import { IMPRO_GROUPS, improProgById } from "@/src/music/improProgs";
import { SCALES, pcOf, scaleBoxes } from "@/src/music/theory";

const FRETS = 22;
const NOTES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const thought = (c: ImproChord) => (c.minor ? `${NOTES[c.minor.root]}m` : "—");
const line = (id: string, key: number) => improChords(improProgById(id), key).map((c) => `${NOTES[c.root]}${c.quality}:${thought(c)}`);
const PROGS = IMPRO_GROUPS.flatMap((g) => g.items).filter((p) => !p.modal);

describe("En mineur : quel mineur sur quel accord", () => {
  test("II–V–I en F : Gm sur Gm7 et C7, puis Dm sur F∆7", () => {
    expect(line("251", 5)).toEqual(["Gm7:Gm", "C7:Gm", "F∆7:Dm"]);
  });

  test("II–V–I en D mineur : Gm sur Eø et A7, puis Dm — les mêmes mineurs qu'en F majeur", () => {
    expect(line("251min", 5)).toEqual(["Eø:Gm", "A7:Gm", "Dm7:Dm"]);
  });

  test("Autumn Leaves en G mineur, les 8 premières mesures : Cm et Gm suffisent", () => {
    expect(line("autumn", 10).slice(0, 8)).toEqual(["Cm7:Cm", "F7:Cm", "B♭∆7:Gm", "E♭∆7:Cm", "Aø:Cm", "D7:Cm", "Gm6:Gm", "Gm6:Gm"]);
  });

  test("All of Me : A7 tenu deux mesures vers Dm7 se pense Gm du début à la fin ; E♭°7 garde sa gamme diminuée", () => {
    const cs = improChords(improProgById("allofme"), 0);
    expect(cs.slice(4, 7).map(thought)).toEqual(["Gm", "Gm", "Dm"]);
    const dim = cs.find((c) => c.quality === "°7")!;
    expect(dim.minor).toBeNull();
    expect(scaleIn(dim, "minor")).toEqual(dim.scale);
  });

  test("toutes les progressions, 12 tonalités : le II et le V qui le suit partagent le même mineur ; seuls les °7 n'en ont pas", () => {
    let pairs = 0;
    for (const p of PROGS)
      for (let key = 0; key < 12; key++) {
        const cs = improChords(p, key);
        cs.forEach((c, i) => {
          expect([p.id, c.quality, c.minor === null]).toEqual([p.id, c.quality, c.quality === "°7"]);
          const next = cs[(i + 1) % cs.length];
          if (!["ø"].includes(c.quality) || next.quality !== "7" || pcOf(next.root - c.root) !== 5) return;
          pairs++;
          expect([p.id, key, i, next.minor!.root]).toEqual([p.id, key, i, c.minor!.root]);
        });
      }
    expect(pairs).toBeGreaterThan(0);
  });

  test("proposé partout sauf sur les progressions modales", () => {
    for (const p of IMPRO_GROUPS.flatMap((g) => g.items)) expect(modesFor(p).includes("minor")).toBe(!p.modal);
  });
});

describe("En mineur : ce que montre le manche", () => {
  const all = (c: ImproChord, next: ImproChord | null = null) => improCells(c, next, { mode: "minor", targets: "arp", lo: 0, hi: FRETS, wholeNeck: true });

  test("sur A7 pensé Gm : G B♭ D en couleur (1 ♭3 5), et C♯, la tierce de A7, à part bien qu'elle ne soit pas dans G mineur", () => {
    const [, a7] = improChords(improProgById("251min"), 5);
    const cells = all(a7);
    const pcs = (f: (c: (typeof cells)[number]) => boolean) => [...new Set(cells.filter(f).map((c) => NOTES[c.pc]))].sort();
    expect(pcs((c) => c.role !== null)).toEqual(["B♭", "D", "G"]);
    expect(pcs((c) => c.chordThird)).toEqual(["D♭"]);
    expect(labelOver(a7, 7, "minor")).toBe("1");
    expect(labelOver(a7, 10, "minor")).toBe("♭3");
    expect(labelOver(a7, 1, "minor")).toBe("♯4");
    expect(labelOver(a7, 1, "chord")).toBe("3"); // « Par accord » : les degrés de l'accord, comme avant
  });

  test("la tierce majeure de D7, A7, E7 et B7 s'écrit avec un dièse (F♯, pas G♭), même dans une tonalité à bémols", () => {
    const sharp = PROGS.flatMap((p) => [...Array(12).keys()].flatMap((key) => improChords(p, key))).filter(thirdIsSharp);
    expect([...new Set(sharp.map((c) => `${NOTES[c.root]} ${c.third}`))].sort()).toEqual(["A 1", "B 3", "D 6", "E 8"]);
    expect(thirdIsSharp(improChords(improProgById("autumn"), 10)[5])).toBe(true); // D7
    expect(thirdIsSharp(improChords(improProgById("autumn"), 10)[0])).toBe(false); // Cm7 : E♭
  });

  test("Eø → A7 : le même Gm, seule la tierce de A7 est annoncée ; A7 → Dm7 : le mineur change", () => {
    const [e, a7, d] = improChords(improProgById("251min"), 5);
    const coming = (c: ImproChord, n: ImproChord) => [...new Set(all(c, n).filter((x) => x.nextRole).map((x) => NOTES[x.pc]))].sort();
    expect(coming(e, a7)).toEqual(["D♭"]);
    expect(coming(a7, d)).toEqual(["A", "D", "F"]);
    expect(minorChanges(e, a7)).toBe(false);
    expect(minorChanges(a7, d)).toBe(true);
  });

  test("toutes les progressions, tonalités et positions : la tierce de l'accord est toujours dans la position, jamais deux fois à la même hauteur", () => {
    const major = SCALES.find((f) => f.id === "major")!;
    const missing: string[] = [];
    for (const p of PROGS)
      for (let key = 0; key < 12; key++) {
        const cs = improChords(p, key);
        scaleBoxes(key, major, true).forEach((box, k) => {
          const { frames, all: w } = improFrames(cs, "minor", box, FRETS);
          cs.forEach((c, i) => {
            const cells = improCells(c, null, { mode: "minor", targets: "arp", lo: w.min, hi: w.max, curFrame: frames[i] });
            if (!cells.some((x) => x.pc === c.third)) missing.push(`${p.id} ${key} pos ${k + 1} accord ${i + 1}`);
            const midis = cells.filter((x) => x.chordThird).map((x) => x.midi);
            if (new Set(midis).size !== midis.length) missing.push(`${p.id} ${key} pos ${k + 1} accord ${i + 1} : tierce en double`);
          });
        });
      }
    expect(missing).toEqual([]);
  });
});
