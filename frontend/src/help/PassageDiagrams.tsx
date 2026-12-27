import React from "react";
import { Text, View } from "react-native";
import Svg, { Circle, G, Line, Text as SvgText } from "react-native-svg";

import { PassageOverlay } from "@/src/components/PassageOverlay";
import { tr } from "@/src/i18n";
import { linkedPositions, passagesUp, squares } from "@/src/music/passages";
import { TUNING, pcOf } from "@/src/music/theory";
import { fonts, makeStyles, useTheme } from "@/src/theme";

const COL = 40;
const ROW = 26;
const R = 10;
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** Théorie › Trouver les passages: each position with its squares and its slides to the next, in degrees (generated). */
export function PassageDiagrams({ rootPc }: { rootPc: number }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const all = linkedPositions(rootPc, 24);
  const degree = (s: number, f: number) => String(MAJOR.indexOf(pcOf(TUNING[s] + f - rootPc)) + 1);
  return (
    <View style={styles.list}>
      {[0, 1, 2, 3, 4].map((pos) => {
        const i = all.findIndex((b, k) => b.pos === pos && b.min >= 1 && k + 1 < all.length);
        const p = all[i];
        const slides = passagesUp(p, all[i + 1]);
        const first = p.min;
        const n = Math.max(...slides.map((s) => s.to), p.max) - first + 1;
        const w = n * COL;
        const left = (f: number) => (f - first) * COL;
        const lit = new Set(slides.flatMap((s) => [`${s.string}:${s.from}`]));
        return (
          <View key={pos} testID={`passage-diagram-${pos + 1}`} style={styles.item}>
            <Text style={styles.title}>{tr("Position {a} → {b}", { a: pos + 1, b: ((pos + 1) % 5) + 1 })}</Text>
            <View style={{ width: w, height: ROW * 6 + 18 }}>
              <Svg width={w} height={ROW * 6} style={styles.abs}>
                {Array.from({ length: n + 1 }, (_, k) => (
                  <Line key={`f${k}`} x1={k * COL} x2={k * COL} y1={ROW / 2} y2={ROW * 5.5} stroke={colors.borderStrong} strokeWidth={1} />
                ))}
                {TUNING.map((_, s) => (
                  <Line key={`s${s}`} x1={0} x2={w} y1={ROW * (s + 0.5)} y2={ROW * (s + 0.5)} stroke={colors.borderStrong} strokeWidth={1} />
                ))}
              </Svg>
              <PassageOverlay squares={squares(rootPc, p)} slides={slides.map((s) => ({ ...s, strong: true }))} width={w} rowH={ROW} left={left} fretW={() => COL} half={R} squareColor={colors.next} slideColor={colors.violet} />
              <Svg width={w} height={ROW * 6 + 18} style={styles.abs}>
                {p.rows.flatMap((row, s) =>
                  row.map((f) => {
                    const go = lit.has(`${s}:${f}`);
                    const root = degree(s, f) === "1";
                    return (
                      <G key={`${s}:${f}`}>
                        <Circle cx={left(f) + COL / 2} cy={ROW * (s + 0.5)} r={R} fill={go ? colors.violet : root ? colors.degreeRoot : colors.surfaceTertiary} stroke={go ? colors.violet : colors.borderStrong} strokeWidth={1} />
                        <SvgText x={left(f) + COL / 2} y={ROW * (s + 0.5) + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={go ? colors.surface : root ? colors.onDegreeRoot : colors.onSurface}>
                          {degree(s, f)}
                        </SvgText>
                      </G>
                    );
                  }),
                )}
                {slides.map((s) => (
                  <G key={`to${s.string}`}>
                    <Circle cx={left(s.to) + COL / 2} cy={ROW * (s.string + 0.5)} r={R} fill={colors.surfaceSecondary} stroke={colors.violet} strokeWidth={2} strokeDasharray="3 2" />
                    <SvgText x={left(s.to) + COL / 2} y={ROW * (s.string + 0.5) + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={colors.onSurface}>
                      {degree(s.string, s.to)}
                    </SvgText>
                  </G>
                ))}
                {Array.from({ length: n }, (_, k) => (
                  <SvgText key={`n${k}`} x={k * COL + COL / 2} y={ROW * 6 + 12} fontSize={11} textAnchor="middle" fill={colors.muted}>
                    {first + k}
                  </SvgText>
                ))}
              </Svg>
            </View>
          </View>
        );
      })}
      <Text style={styles.caption}>{tr("Cadre : le carré 7-1 · 3-4. Flèche : le glissé, deux cases plus loin.")}</Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  list: { gap: 18, borderRadius: 12, backgroundColor: c.surfaceSecondary, paddingVertical: 14, paddingHorizontal: 8 },
  item: { alignItems: "center", gap: 4 },
  title: { fontFamily: fonts.text, fontSize: 14, fontWeight: "700", color: c.onSurface },
  abs: { position: "absolute", left: 0, top: 0 },
  caption: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceSecondary, textAlign: "center" },
}));
