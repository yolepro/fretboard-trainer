// Les flèches courbes des cartes Chromatismes, Notes d’approche et Enclosures.
import { arcBetween } from "./arcs";

const at = (x: number, y: number) => ({ x, y });
const away = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y);

test("la flèche part du bord d’une note et s’arrête au bord de l’autre, sans la recouvrir", () => {
  for (const [a, b] of [[at(0, 0), at(60, 0)], [at(60, 0), at(0, 0)], [at(0, 28), at(120, 0)], [at(300, 56), at(60, 28)]]) {
    const arc = arcBetween(a, b, 13);
    expect(away(arc.from, a)).toBeCloseTo(14);
    expect(away(arc.to, b)).toBeCloseTo(16);
    arc.head.forEach((h) => expect(away(h, b)).toBeGreaterThan(13));
  }
});

test("aller par-dessus, retour par-dessous : une broderie fait le tour de sa note", () => {
  expect(arcBetween(at(0, 0), at(60, 0), 13).ctrl.y).toBeLessThan(0);
  expect(arcBetween(at(60, 0), at(0, 0), 13).ctrl.y).toBeGreaterThan(0);
});
