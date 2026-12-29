/** A curved arrow from one note of the neck to another (Chromatismes, Notes d’approche, Enclosures): pure geometry. */
export type Point = { x: number; y: number };
export type Arc = { from: Point; ctrl: Point; to: Point; head: [Point, Point] };

/**
 * `a`, `b`: the centres of the two notes; `half`: half a note. Always bent to the same side of the way: above going to
 * the body, below coming back — so there and back again make a circle round a note.
 */
export function arcBetween(a: Point, b: Point, half: number): Arc {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const bend = Math.max(half * 1.7, Math.min(half * 3.2, len * 0.4));
  const ctrl = { x: (a.x + b.x) / 2 + ((b.y - a.y) / len) * bend, y: (a.y + b.y) / 2 - ((b.x - a.x) / len) * bend };
  const towards = (p: Point, d: number): Point => {
    const l = Math.hypot(ctrl.x - p.x, ctrl.y - p.y);
    return { x: p.x + ((ctrl.x - p.x) / l) * d, y: p.y + ((ctrl.y - p.y) / l) * d };
  };
  const from = towards(a, half + 1);
  const to = towards(b, half + 3);
  const angle = Math.atan2(to.y - ctrl.y, to.x - ctrl.x);
  const barb = (turn: number): Point => ({ x: to.x - 7 * Math.cos(angle + turn), y: to.y - 7 * Math.sin(angle + turn) });
  return { from, ctrl, to, head: [barb(0.6), barb(-0.6)] };
}
