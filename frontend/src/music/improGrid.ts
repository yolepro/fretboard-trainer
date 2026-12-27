/**
 * Impro, expert mode: the grid as in a Real Book — bar by bar, 4 bars a line, the sections (A, B…) at the head of
 * their line — and, in landscape, the strip of bars under the neck. Pure: improGrid.test.ts.
 */

/** One bar of the grid: the chords heard in it (2 for a half-bar change), `cont` when it goes on with the chord before. */
export type GridBar = { chords: number[]; cont?: boolean };

/** The bars of a grid from each chord's length in bars (1, ½, 2…): half bars share a bar, a long chord takes several. */
export function gridBars(lens: number[]): GridBar[] {
  const out: GridBar[] = [];
  let fill = 0; // how much of the last bar is taken
  lens.forEach((len, i) => {
    if (len < 1) {
      if (fill > 0 && fill < 1) out[out.length - 1].chords.push(i);
      else out.push({ chords: [i] });
      fill = fill > 0 && fill < 1 ? fill + len : len;
      if (fill >= 1) fill = 0;
      return;
    }
    fill = 0;
    for (let k = 0; k < Math.round(len); k++) out.push(k ? { chords: [i], cont: true } : { chords: [i] });
  });
  return out;
}

/**
 * The bars as heard (FS-106): the grooves play phrases of an even number of bars, so an odd progression (II V I) holds
 * its last chord one bar more — and the grid shows it. A single held chord stays as it is.
 */
export function evenBars(lens: number[]): number[] {
  const total = lens.reduce((t, l) => t + l, 0);
  return lens.length > 1 && Math.round(total) % 2 ? [...lens.slice(0, -1), lens[lens.length - 1] + 1] : lens;
}

/** The bar heard: `beat` beats into the chord, `barBeats` beats a bar of the grid — a chord of several bars moves on. */
export function barAt(bars: GridBar[], chord: number, beat: number, barBeats: number): number {
  const first = barOfChord(bars, chord);
  let last = first;
  while (bars[last + 1]?.cont && bars[last + 1].chords[0] === chord) last += 1;
  return Math.min(last, first + Math.max(0, Math.floor(beat / barBeats)));
}

/** The bar a chord starts in. */
export const barOfChord = (bars: GridBar[], chord: number) => Math.max(0, bars.findIndex((b) => b.chords.includes(chord)));

/** The lines of the grid, `per` bars each; a section ([name, first bar]) names the line it starts. */
export function gridRows(nBars: number, per: number, sections: [string, number][] = []): { sec?: string; bars: number[] }[] {
  const rows: { sec?: string; bars: number[] }[] = [];
  for (let start = 0; start < nBars; start += per) {
    const bars = Array.from({ length: Math.min(per, nBars - start) }, (_, k) => start + k);
    const sec = sections.find(([, at]) => at >= start && at < start + per)?.[0];
    rows.push(sec ? { sec, bars } : { bars });
  }
  return rows;
}

export type BarState = "cur" | "next" | "past" | "todo";
/** How a bar is drawn: the one heard (full), the next one (dashed — the first again at the end of a loop), the others. */
export function barState(bar: number, cur: number, nBars: number, loop: boolean): BarState {
  if (bar === cur) return "cur";
  const next = cur + 1 < nBars ? cur + 1 : loop ? 0 : -1;
  if (bar === next) return "next";
  return bar < cur ? "past" : "todo";
}

/**
 * The bars in the landscape strip: `before` bars before the one heard, then the rest up to `count` in all; with the
 * loop the grid starts again after its end (and before its start), without it the strip stays inside the grid.
 */
export function stripWindow(nBars: number, cur: number, before: number, count: number, loop: boolean): number[] {
  if (nBars <= count) return Array.from({ length: nBars }, (_, i) => i);
  if (loop) return Array.from({ length: count }, (_, k) => (((cur - before + k) % nBars) + nBars) % nBars);
  const start = Math.max(0, Math.min(cur - before, nBars - count));
  return Array.from({ length: count }, (_, k) => start + k);
}

/**
 * Portrait: the neck's string spacing — the height the screen leaves once the grid is shown in full (`rows` lines of
 * 44: a bar of 40 and its gap), the header, the chord line, the grid's title and the play bar (280 together, the fret
 * numbers and the position arrows included) set aside. Between 20 (a long grid) and 32.
 */
export function portraitRowH(height: number, insetsV: number, rows: number): number {
  const free = height - insetsV - 280 - rows * 44;
  return Math.max(20, Math.min(32, Math.floor(free / 6)));
}

/**
 * The bars written « % » (as in a Real Book): a bar of one chord that is the same as the previous bar's single chord
 * (same root, same quality) — or the rest of a chord held several bars. A section starts with its chord written out,
 * and a half-bar change is always written.
 */
export function repeatBars(bars: GridBar[], steps: readonly (readonly [number, string, string, ...unknown[]])[], sections: [string, number][] = []): Set<number> {
  const out = new Set<number>();
  const starts = new Set(sections.map(([, at]) => at));
  bars.forEach((b, i) => {
    if (i === 0 || starts.has(i) || b.chords.length !== 1) return;
    const prev = bars[i - 1];
    if (b.cont) return void out.add(i);
    if (prev.chords.length !== 1) return;
    const [x, y] = [steps[b.chords[0]], steps[prev.chords[0]]];
    if (x[0] === y[0] && x[2] === y[2]) out.add(i);
  });
  return out;
}
