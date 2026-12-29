import React from "react";
import { Text, View } from "react-native";
import Animated from "react-native-reanimated";
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";

import { useBusy } from "@/src/busy";
import { tr } from "@/src/i18n";
import { fonts, makeStyles, useTheme } from "@/src/theme";

// CSS animations (Reanimated 4): they run outside the JavaScript thread — the guitar keeps playing while the app computes.
const ROCK = { from: { transform: [{ rotate: "-9deg" }, { translateY: 1 }] }, to: { transform: [{ rotate: "7deg" }, { translateY: -2 }] } };
const RISE = {
  "0%": { opacity: 0, transform: [{ translateY: 10 }, { scale: 0.6 }] },
  "30%": { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
  "100%": { opacity: 0, transform: [{ translateY: -22 }, { scale: 1 }] },
};
const APPEAR = { from: { opacity: 0 }, to: { opacity: 1 } };
const NOTES = [
  { sign: "♪", left: "8%", delay: "0ms" },
  { sign: "♫", left: "70%", delay: "500ms" },
  { sign: "♩", left: "40%", delay: "1000ms" },
] as const;

/** A guitar that rocks in rhythm; with notes flying out of it when it is big enough. `ink`: one colour (inside a button). */
export function GuitarLoader({ size, ink }: { size: number; ink?: string }) {
  const { colors } = useTheme();
  const wood = ink ?? colors.brandPrimary;
  const dark = ink ? colors.brandPrimary : colors.surface;
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={{ animationName: ROCK, animationDuration: "430ms", animationIterationCount: "infinite", animationDirection: "alternate", animationTimingFunction: "ease-in-out" }}>
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <G rotation={40} origin="32,32">
            <Rect x={29.5} y={2} width={5} height={30} rx={1.5} fill={wood} opacity={ink ? 1 : 0.85} />
            <Rect x={27.5} y={-4} width={9} height={9} rx={2.5} fill={wood} />
            <Path d="M32 25 C39 25 42 28.5 41 33 C40.3 36 42 37.5 44 40 C48.5 46 45.5 60 32 60 C18.5 60 15.5 46 20 40 C22 37.5 23.7 36 23 33 C22 28.5 25 25 32 25 Z" fill={wood} />
            <Circle cx={32} cy={41} r={5} fill={dark} />
            <Rect x={26.5} y={51} width={11} height={2.8} rx={1.2} fill={dark} />
            {ink ? null : [30.6, 32, 33.4].map((x) => <Line key={x} x1={x} y1={-1} x2={x} y2={52} stroke={colors.onSurface} strokeWidth={0.6} opacity={0.8} />)}
          </G>
        </Svg>
      </Animated.View>
      {ink
        ? null
        : NOTES.map((n) => (
            <Animated.View key={n.sign} style={{ position: "absolute", top: 0, left: n.left, opacity: 0, animationName: RISE, animationDuration: "1500ms", animationDelay: n.delay, animationIterationCount: "infinite", animationTimingFunction: "ease-out" }}>
              <Text style={{ fontSize: size * 0.26, color: colors.violet }}>{n.sign}</Text>
            </Animated.View>
          ))}
    </View>
  );
}

/** In the middle of the screen while something is prepared. It appears only if it lasts (a third of a second). */
export function BusyOverlay() {
  const busy = useBusy();
  const styles = useStyles();
  if (!busy) return null;
  return (
    <View style={styles.fill} pointerEvents="none" testID="busy">
      <Animated.View style={[styles.card, { animationName: APPEAR, animationDuration: "180ms", animationDelay: "300ms", animationFillMode: "both" }]}>
        <GuitarLoader size={72} />
        <Text style={styles.text}>{tr("Un instant…")}</Text>
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  card: { alignItems: "center", gap: 6, paddingHorizontal: 26, paddingTop: 22, paddingBottom: 14, borderRadius: 24, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surfaceSecondary },
  text: { fontFamily: fonts.text, fontSize: 14, color: c.onSurfaceSecondary },
}));
