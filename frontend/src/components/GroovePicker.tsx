import React, { useState } from "react";
import { Text } from "react-native";

import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Pill } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { GROOVES, type GrooveChoice } from "@/src/audio/groove";
import { fonts, makeStyles, spacing } from "@/src/theme";
import { tr } from "@/src/i18n";

export type GrooveValue = { style: GrooveChoice; guitar: boolean };

/** The label of a groove choice, short: « Rock », « Jazz · basse + batt. », « Sans rythmique ». */
export const grooveLabel = (v: GrooveValue) =>
  v.style === "none" ? tr("Sans rythmique") : v.guitar ? tr(GROOVES.find((g) => g.id === v.style)!.name) : `${tr(GROOVES.find((g) => g.id === v.style)!.name)} · ${tr("basse + batt.")}`;

/**
 * A pill « Rythmique : … » and its sheet: the groove (Rock, Jazz, none — `noneName` names the screen's own playback)
 * and with or without the guitar. Shared by every screen that plays a chord progression.
 */
export function GroovePicker({ value, onChange, noneName, testID = "groove" }: { value: GrooveValue; onChange: (v: GrooveValue) => void; noneName?: string; testID?: string }) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const meta = GROOVES.find((g) => g.id === value.style)!;
  return (
    <>
      <Pill testID={`${testID}-pill`} label={value.style === "none" && noneName ? tr(noneName) : grooveLabel(value)} onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={tr("Rythmique")} testID={`${testID}-sheet`}>
        <SectionLabel>{tr("Style")}</SectionLabel>
        <ChipRow testID={`${testID}-style`}>
          {GROOVES.map((g) => (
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
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17, paddingHorizontal: spacing.lg },
}));
