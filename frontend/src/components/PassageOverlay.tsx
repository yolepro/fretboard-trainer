import React from "react";
import Svg, { Path, Polygon } from "react-native-svg";

import { squareOutline, type Slide, type Square } from "@/src/music/passages";

/** What « Trouver les passages » draws on a neck: the squares (7-1 · 3-4) and the slides; a passage not played is lighter. */
export type PassageDrawing = { squares: Square[]; slides: (Slide & { strong: boolean })[] };

type Props = PassageDrawing & {
  width: number;
  rowH: number;
  /** Left edge and width of a fret. */
  left: (fret: number) => number;
  fretW: (fret: number) => number;
  /** Half the width of a note: the arrows stop there. */
  half: number;
  squareColor: string;
  slideColor: string;
};

/** Laid over the strings, under the notes (absolute, takes no touch). */
export function PassageOverlay({ squares, slides, width, rowH, left, fretW, half, squareColor, slideColor }: Props) {
  const mid = (f: number) => left(f) + fretW(f) / 2;
  const row = (f: number): [number, number] => [left(f) + 3, left(f + 1) + fretW(f + 1) - 3];
  return (
    <Svg width={width} height={rowH * 6} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none" testID="passage-overlay">
      {squares.map((q) => {
        const pts = squareOutline({ bottom: row(q.fret), top: row(q.fret + q.shift), y0: rowH * (q.string - 1) + 1, y1: rowH * q.string, y2: rowH * (q.string + 1) - 1 });
        return <Polygon key={`${q.string}:${q.fret}`} points={pts.map((p) => p.join(",")).join(" ")} fill={squareColor} fillOpacity={0.14} stroke={squareColor} strokeWidth={2.5} strokeLinejoin="round" />;
      })}
      {slides.map((s) => {
        const dir = s.to > s.from ? 1 : -1;
        const y = rowH * (s.string + 0.5);
        const x1 = mid(s.from) + dir * half;
        const x2 = mid(s.to) - dir * (half + 3);
        return (
          <Path
            key={`${s.string}:${s.from}`}
            d={`M ${x1} ${y} L ${x2} ${y} M ${x2 - dir * 8} ${y - 6} L ${x2} ${y} L ${x2 - dir * 8} ${y + 6}`}
            stroke={slideColor}
            strokeWidth={s.strong ? 4 : 2.5}
            strokeOpacity={s.strong ? 1 : 0.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        );
      })}
    </Svg>
  );
}
