import React from "react";
import { Pressable, Text, View } from "react-native";

import { playChordNotes } from "@/src/audio/sampler";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { tr } from "@/src/i18n";
import { modeTable, type ModeRow } from "@/src/music/modeTable";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, radius } from "@/src/theme";

const NOTE_MS = 340;

/** The 7 modes on 12 half steps (modeTable.ts). Touching a mode plays it, its tonic sounding below. */
export function ModeTable({ tonic }: { tonic: number }) {
  const styles = useStyles();
  const { settings } = useSettings();
  const play = (r: ModeRow) => {
    resumeWebAudio();
    const semis = [...r.cells.flatMap((c, s) => (c ? [s] : [])), 12];
    const bass = [0, 4].map((k) => ({ midi: tonic - 12, at: k * NOTE_MS })); // struck again halfway: it stays present
    playChordNotes([...bass, ...semis.map((s, k) => ({ midi: tonic + s, at: k * NOTE_MS }))], settings.volume);
  };
  return (
    <View style={styles.box} testID="mode-table">
      {modeTable().map((g) => (
        <View key={g.kind} style={styles.group}>
          <Text style={styles.kind}>
            {tr(g.kind === "major" ? "Majeurs" : "Mineurs")} · {tr(g.kind === "major" ? "tierce majeure" : "tierce mineure")}
          </Text>
          {g.rows.map((r, k) => (
            <Pressable
              key={r.id}
              testID={`mode-row-${r.id}`}
              onPress={() => play(r)}
              style={({ pressed }) => [styles.mode, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${tr("Écouter {name}", { name: tr(r.name) })} : ${r.cells.flatMap((c) => (c ? [c.label] : [])).join(" ")}`}
            >
              <View style={styles.head}>
                <Text style={styles.name}>{tr(r.name)}</Text>
                <Text style={styles.steps}>{k === 0 ? tr("référence") : r.cells.flatMap((c) => (c?.changed ? [c.label] : [])).join(" · ")}</Text>
              </View>
              <View style={styles.row}>
                {r.cells.map((c, s) => (
                  <View key={s} style={[styles.cell, c && styles.note, c?.changed && styles.changed, c && s === 0 && styles.root]}>
                    {c ? <Text style={[styles.label, s === 0 && styles.rootLabel, c.changed && styles.changedLabel]}>{c.label}</Text> : null}
                  </View>
                ))}
              </View>
            </Pressable>
          ))}
        </View>
      ))}
      <Text style={styles.caption}>{tr("Touche un mode pour l’entendre sur sa tonique.")}</Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  box: { borderRadius: radius.md, backgroundColor: c.surfaceSecondary, padding: 10, gap: 14 },
  group: { gap: 8 },
  kind: { fontFamily: fonts.text, fontSize: 12, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase", color: c.onSurfaceSecondary },
  mode: { gap: 4, minHeight: 44 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  name: { fontFamily: fonts.text, fontSize: 15, fontWeight: "700", color: c.onSurface },
  steps: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.brandText },
  row: { flexDirection: "row", gap: 2 },
  cell: { flex: 1, height: 28, borderRadius: 6, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center" },
  note: { backgroundColor: c.surfaceTertiary, borderColor: c.surfaceTertiary },
  root: { backgroundColor: c.degreeRoot, borderColor: c.degreeRoot },
  changed: { backgroundColor: c.brandPrimary, borderColor: c.brandPrimary },
  label: { fontFamily: fonts.text, fontSize: 12, fontWeight: "700", color: c.onSurface },
  rootLabel: { color: c.onDegreeRoot },
  changedLabel: { color: c.onBrandPrimary },
  caption: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceSecondary, textAlign: "center" },
  pressed: { opacity: 0.7 },
}));
