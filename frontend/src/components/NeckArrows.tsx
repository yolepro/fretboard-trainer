import React from "react";
import { Pressable, Text, View } from "react-native";
import { CaretLeft, CaretRight } from "phosphor-react-native";

import { tourRef } from "@/src/help/tourTargets";
import { tr } from "@/src/i18n";
import { fonts, makeStyles, useTheme } from "@/src/theme";

/**
 * FS-50: change the position (or the arpeggio shape) right on the neck: an arrow on each side and the current
 * position in a small badge at the top. Put it in a `position: relative` view, after the Fretboard.
 */
export function NeckArrows({
  label,
  onPrev,
  onNext,
  testID = "neck-arrows",
  all,
  hasPrev = true,
  hasNext = true,
  tour = false,
  low = false,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  testID?: string;
  /** « Tout le manche »: its own button (top right); while on, the arrows hide (they bring back a position). */
  all?: { on: boolean; onToggle: () => void };
  /** At an end of the neck there is no arrow (it would only hide a note). */
  hasPrev?: boolean;
  hasNext?: boolean;
  /** The guided tour lights up these arrows (one screen at a time marks them). */
  tour?: boolean;
  /** The badge over the fret numbers instead of the high E string (where Gamme en zigzag changes position). */
  low?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.layer} pointerEvents="box-none" testID={testID}>
      {all?.on ? null : (
        <View style={low ? styles.badgeLow : styles.badgeRow} pointerEvents="none">
          <Text style={styles.badge} testID={`${testID}-label`}>
            {label}
          </Text>
        </View>
      )}
      {all ? (
        <Pressable
          testID={`${testID}-all`}
          onPress={all.onToggle}
          hitSlop={6}
          style={({ pressed }) => [styles.allBtn, all.on && styles.allBtnOn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityState={{ selected: all.on }}
          accessibilityLabel={tr("Tout le manche")}
        >
          <Text style={[styles.allText, all.on && styles.allTextOn]}>{tr("Tout le manche")}</Text>
        </Pressable>
      ) : null}
      {all?.on ? null : (
      <>
      {hasPrev ? <Pressable ref={tour ? tourRef("pos-prev") : undefined} testID={`${testID}-prev`} onPress={onPrev} hitSlop={8} style={({ pressed }) => [styles.arrow, styles.left, pressed && styles.pressed]} accessibilityLabel={tr("Position précédente")}>
        <CaretLeft size={20} color={colors.onFloatBtn} weight="bold" />
      </Pressable> : null}
      {hasNext ? <Pressable ref={tour ? tourRef("pos-next") : undefined} testID={`${testID}-next`} onPress={onNext} hitSlop={8} style={({ pressed }) => [styles.arrow, styles.right, pressed && styles.pressed]} accessibilityLabel={tr("Position suivante")}>
        <CaretRight size={20} color={colors.onFloatBtn} weight="bold" />
      </Pressable> : null}
      </>
      )}
    </View>
  );
}

/** Steps around a cycle: `(i + d) mod n`. */
export const cycle = (i: number, d: number, n: number) => (((i + d) % n) + n) % n;

const SIZE = 38;
const useStyles = makeStyles((c) => ({
  layer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, justifyContent: "center" },
  badgeRow: { position: "absolute", top: 2, left: 0, right: 0, alignItems: "center" },
  badgeLow: { position: "absolute", bottom: 1, left: 0, right: 0, alignItems: "center" },
  badge: {
    fontFamily: fonts.text,
    fontSize: 11,
    fontWeight: "700",
    color: c.onSurface,
    backgroundColor: c.floatBtn,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2,
    overflow: "hidden",
  },
  arrow: {
    position: "absolute",
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: c.floatBtnSoft,
    borderWidth: 1,
    borderColor: c.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  allBtn: {
    position: "absolute",
    top: 0,
    right: 6,
    height: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: c.floatBtn,
    borderWidth: 1,
    borderColor: c.border,
  },
  allBtnOn: { backgroundColor: c.brandPrimary, borderColor: c.brandPrimary },
  allText: { fontFamily: fonts.text, fontSize: 11, fontWeight: "700", color: c.onSurface },
  allTextOn: { color: c.onBrandPrimary },
  left: { left: 6 },
  right: { right: 6 },
  pressed: { opacity: 0.7, transform: [{ scale: 0.94 }] },
}));
