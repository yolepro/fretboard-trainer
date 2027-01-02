// Explorer, on the card of a step of Mon parcours: the step's name and « C'est vu », under the card. Portrait only: held
// sideways, the card needs the whole height. A step on all the chords of a card: how many are seen instead, it ends by itself.
import React from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { Check, X } from "phosphor-react-native";

import { seenOf } from "@/src/path/progress";
import { leaveStep, stepSeen, useSeeStep } from "@/src/path/session";
import { W, t } from "@/src/path/texts";
import { usePathNav, usePathState } from "@/src/path/usePath";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

export function SeeBar() {
  const step = useSeeStep();
  const { showDone } = usePathNav();
  const p = usePathState();
  const { width, height } = useWindowDimensions();
  const styles = useStyles();
  const { colors } = useTheme();
  if (!step || width > height) return null;
  const n = step.goal.kind === "chords" ? step.goal.n : 0;
  const k = n ? seenOf(p, step.id).length : 0;
  return (
    <View style={styles.bar} testID="path-see">
      <Pressable testID="path-see-close" onPress={leaveStep} accessibilityRole="button" accessibilityLabel={t(W.close)} style={styles.close}>
        <X size={16} color={colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
      <View style={styles.flex}>
        <Text style={styles.small}>{t(W.current)}</Text>
        <Text style={styles.title} numberOfLines={1}>
          {t(step.title)}
        </Text>
        {n ? (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round((100 * k) / n)}%` }]} />
          </View>
        ) : null}
      </View>
      {n ? (
        <Text style={styles.count} testID="path-see-count" accessibilityLabel={t(k === 1 ? W.chordsHere1 : W.chordsHere, { k, n })}>
          {`${k} / ${n}`}
        </Text>
      ) : (
        <Pressable
          testID="path-see-ok"
          onPress={() => {
            stepSeen();
            showDone(step);
          }}
          accessibilityRole="button"
          style={({ pressed }) => [styles.ok, pressed && styles.pressed]}
        >
          <Check size={16} color={colors.onBrandPrimary} weight="bold" />
          <Text style={styles.okText}>{t(W.seenHere)}</Text>
        </Pressable>
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  bar: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingRight: spacing.md, paddingVertical: 6, borderTopWidth: 1, borderColor: c.brandPrimary, backgroundColor: c.surfaceSecondary },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1, minWidth: 0 },
  small: { fontFamily: fonts.text, fontSize: 12, color: c.brandText },
  title: { fontFamily: fonts.display, fontSize: 14, fontWeight: "700", color: c.onSurface },
  track: { height: 4, marginTop: 6, borderRadius: 2, overflow: "hidden", backgroundColor: c.border },
  fill: { height: 4, borderRadius: 2, backgroundColor: c.brandPrimary },
  count: { minWidth: 64, paddingLeft: spacing.sm, textAlign: "right", fontFamily: fonts.display, fontSize: 16, fontWeight: "700", color: c.onSurface },
  ok: { flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: c.brandPrimary },
  okText: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.onBrandPrimary },
  pressed: { opacity: 0.85 },
}));
