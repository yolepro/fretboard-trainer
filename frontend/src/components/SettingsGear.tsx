// Réglages, from the first page of each tab: the same gear as on the Accueil, at the top right.
import React from "react";
import { Pressable } from "react-native";
import { useRouter } from "expo-router";
import { GearSix } from "phosphor-react-native";

import { tr } from "@/src/i18n";
import { makeStyles, useTheme } from "@/src/theme";

export function SettingsGear({ testID }: { testID: string }) {
  const router = useRouter();
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable testID={testID} onPress={() => router.push("/settings" as never)} style={({ pressed }) => [styles.btn, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={tr("Réglages")} hitSlop={4}>
      <GearSix size={22} color={colors.onSurface} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  btn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceSecondary },
  pressed: { opacity: 0.85 },
}));
