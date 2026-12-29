import React from "react";
import Svg, { Path } from "react-native-svg";

import { arcBetween } from "@/src/components/arcs";

type Cell = { string: number; fret: number };
export type NeckArc = { from: Cell; to: Cell };

type Props = { arcs: NeckArc[]; width: number; rowH: number; mid: (fret: number) => number; half: number; color: string };

/** Curved arrows from note to note, over the strings and under the notes (absolute, takes no touch). */
export function ArcOverlay({ arcs, width, rowH, mid, half, color }: Props) {
  const centre = (c: Cell) => ({ x: mid(c.fret), y: rowH * (c.string + 0.5) });
  return (
    <Svg width={width} height={rowH * 6} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none" testID="arc-overlay">
      {arcs.map(({ from: a, to: b }, i) => {
        const { from, ctrl, to, head } = arcBetween(centre(a), centre(b), half);
        return (
          <Path
            key={i}
            d={`M ${from.x} ${from.y} Q ${ctrl.x} ${ctrl.y} ${to.x} ${to.y} M ${head[0].x} ${head[0].y} L ${to.x} ${to.y} L ${head[1].x} ${head[1].y}`}
            stroke={color}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        );
      })}
    </Svg>
  );
}
