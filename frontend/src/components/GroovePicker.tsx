import React, { useState } from "react";
import { Pressable, Text } from "react-native";

import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Pill } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { GROOVES, type GrooveChoice } from "@/src/audio/groove";
import { fonts, makeStyles, radius, spacing } from "@/src/theme";
import { tourRef } from "@/src/help/tourTargets";
import { tr } from "@/src/i18n";

export type GrooveValue = { style: GrooveChoice; guitar: boolean };

/** The label of a groove choice, short: « Rock », « Jazz · basse + batt. », « Sans rythmique ». */
export const grooveLabel = (v: GrooveValue) =>
  v.style === "none" ? tr("Sans rythmique") : v.guitar ? tr(GROOVES.find((g) => g.id === v.style)!.name) : `${tr(GROOVES.find((g) => g.id === v.style)!.name)} · ${tr("basse + batt.")}`;

/**
 * A pill « Rythmique : … » and its sheet: the groove (Rock, Jazz, none — `noneName` names the screen's own playback)
 * and with or without the guitar. Shared by every screen that plays a chord progression.
 */
export function GroovePicker({
  value,
  onChange,
  noneName,
  only,
  testID = "groove",
  variant = "pill",
  tour = false,
}: {
  value: GrooveValue;
  onChange: (v: GrooveValue) => void;
  noneName?: string;
  only?: GrooveChoice[]; // the grooves this screen can play (else all)
  testID?: string;
  /** "button": in the playback bar, between the tempo and play (« Jazz » over « Rythmique »); "compact": landscape. */
  variant?: "pill" | "button" | "compact";
  /** The guided tour lights up this button (one screen at a time marks it). */
  tour?: boolean;
}) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const meta = GROOVES.find((g) => g.id === value.style)!;
  const short = value.style === "none" ? tr(noneName ?? "Sans rythmique") : tr(meta.name);
  return (
    <>
      {variant === "pill" ? (
        <Pill testID={`${testID}-pill`} label={value.style === "none" && noneName ? tr(noneName) : grooveLabel(value)} onPress={() => setOpen(true)} />
      ) : (
        <Pressable
          ref={tour ? tourRef("groove") : undefined}
          testID={`${testID}-pill`}
          onPress={() => setOpen(true)}
          style={({ pressed }) => [styles.button, variant === "compact" && styles.buttonCompact, value.style !== "none" && styles.buttonOn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`${tr("Rythmique")} : ${short}`}
        >
          <Text style={styles.buttonText} numberOfLines={1}>
            {short}
          </Text>
          {variant === "button" ? (
            <Text style={styles.buttonSub} numberOfLines={1}>
              {value.style !== "none" && !value.guitar ? tr("basse + batt.") : tr("Rythmique")}
            </Text>
          ) : null}
        </Pressable>
      )}
      <Sheet visible={open} onClose={() => setOpen(false)} title={tr("Rythmique")} testID={`${testID}-sheet`}>
        <SectionLabel>{tr("Style")}</SectionLabel>
        <ChipRow testID={`${testID}-style`}>
          {GROOVES.filter((g) => !only || only.includes(g.id)).map((g) => (
            <Chip key={g.id} testID={`${testID}-style-${g.id}`} label={g.id === "none" && noneName ? tr(noneName) : tr(g.name)} selected={value.style === g.id} onPress={() => onChange({ ...value, style: g.id })} />
          ))}
        </ChipRow>
        <Text style={styles.hint}>{value.style === "none" && noneName ? tr("Les accords seuls, comme avant.") : tr(meta.hint)}</Text>
        {value.style === "none" ? null : (
          <>
            <SectionLabel>{tr("Guitare")}</SectionLabel>
            <ChipRow testID={`${testID}-guitar`}>
              <Chip testID={`${testID}-guitar-on`} label={tr("Avec la guitare")} selected={value.guitar} onPress={() => onChange({ ...value, guitar: true })} />
              <Chip testID={`${testID}-guitar-off`} label={tr("Basse et batterie seules")} selected={!value.guitar} onPress={() => onChange({ ...value, guitar: false })} />
            </ChipRow>
            <Text style={styles.hint}>
              {value.guitar ? tr("La guitare joue les accords de l’écran dans le rythme.") : tr("À toi de jouer les accords : l’écran te les montre en rythme.")}
            </Text>
          </>
        )}
      </Sheet>
    </>
  );
}

const useStyles = makeStyles((c) => ({
  button: { flexShrink: 1, minWidth: 60, maxWidth: 120, height: 48, paddingHorizontal: spacing.sm, borderRadius: radius.pill, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  buttonCompact: { height: 44, minWidth: 56 },
  buttonOn: { borderColor: c.brandPrimary },
  buttonText: { fontFamily: fonts.display, fontSize: 14, fontWeight: "700", color: c.onSurface },
  buttonSub: { fontFamily: fonts.text, fontSize: 10, color: c.onSurfaceTertiary },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17, paddingHorizontal: spacing.lg },
}));
