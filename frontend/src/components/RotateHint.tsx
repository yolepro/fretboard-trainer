import React, { useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { DeviceRotate, X } from "phosphor-react-native";

import { tr } from "@/src/i18n";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

let hidden = false; // closed: not shown again until the app is opened again

/** Tests only. */
export const resetRotateHint = () => {
  hidden = false;
};

/**
 * Playing along the strings travels over the whole neck: in portrait on a phone only 5 frets show, so the player is
 * invited to turn it. Nothing in landscape, nor on a tablet (the neck is wide enough).
 */
export function RotateHint() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const [off, setOff] = useState(hidden);
  if (off || width > height || width >= 600) return null;
  return (
    <View style={styles.box} testID="rotate-hint">
      <DeviceRotate size={20} color={colors.brandText} weight="bold" />
      <Text style={styles.text}>{tr("Tourne ton téléphone pour voir tout le manche.")}</Text>
      <Pressable
        testID="rotate-hint-close"
        onPress={() => {
          hidden = true;
          setOff(true);
        }}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={tr("Masquer ce conseil")}
      >
        <X size={16} color={colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.panel,
  },
  text: { flex: 1, minWidth: 0, fontFamily: fonts.text, fontSize: 13, color: c.onSurface },
}));
