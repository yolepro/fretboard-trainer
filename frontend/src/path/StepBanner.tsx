// « Étape faite »: says so over the exercise, without stopping the music; a touch opens what comes next.
import React from "react";
import { Pressable, Text, View } from "react-native";
import { CheckCircle, X } from "phosphor-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { stepById } from "@/src/path/progress";
import { closeFinished, useFinishedStep } from "@/src/path/session";
import { W, t } from "@/src/path/texts";
import { usePathNav } from "@/src/path/usePath";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

export function StepBanner() {
  const step = stepById(useFinishedStep());
  const { showDone } = usePathNav();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  if (!step) return null;
  return (
    <View style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
      <View style={styles.card}>
        <Pressable testID="path-banner" onPress={() => showDone(step)} accessibilityRole="button" style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
          <CheckCircle size={28} color={colors.success} weight="fill" />
          <View style={styles.flex}>
            <Text style={styles.title} numberOfLines={1}>{`${t(W.stepDone)} · ${t(step.title)}`}</Text>
            <Text style={styles.text}>{t(W.toast)}</Text>
          </View>
        </Pressable>
        <Pressable testID="path-banner-close" onPress={closeFinished} accessibilityRole="button" accessibilityLabel={t(W.close)} style={styles.close}>
          <X size={18} color={colors.onSurfaceTertiary} weight="bold" />
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  wrap: { position: "absolute", left: spacing.md, right: spacing.md, alignItems: "center" },
  card: { width: "100%", maxWidth: 480, flexDirection: "row", alignItems: "center", borderRadius: radius.lg, borderWidth: 1, borderColor: c.success, backgroundColor: c.surfaceSecondary },
  main: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, paddingLeft: spacing.md },
  flex: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.onSurface },
  text: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceSecondary },
  close: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.85 },
}));
