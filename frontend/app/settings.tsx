import React from "react";
import { useSharedMetronome, useSharedTempo } from "@/src/playPrefs";
import { Linking, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import {
  CaretLeft,
  CaretRight,
  ArrowCounterClockwise,
  ChartBar,
  Check,
  Eye,
  Hash,
  Info,
  Lock,
  Metronome,
  Minus,
  MusicNotes,
  Palette,
  Plus,
  SpeakerHigh,
  Stack,
  Sun,
  Target,
  TextAa,
  Trash,
  Waveform,
} from "phosphor-react-native";
import { CREDITS } from "@/src/credits";
import { clearPrefs, okPc, SHARED, usePref, writePref } from "@/src/prefs";
import { KeyButton } from "@/src/components/KeyWheel";
import { Slider } from "@/src/components/Slider";

import { MicTester } from "@/src/components/MicTester";
import { Chip } from "@/src/components/Chip";
import { FretboardStylePicker } from "@/src/components/FretboardStylePicker";
import { playClick, playNote } from "@/src/audio/sampler";
import { setClickSound } from "@/src/audio/click";
import { StudioBackground } from "@/src/components/StudioBackground";
import { useSettings } from "@/src/settings";
import { FAMILIES, clearResults, resultsSummary, type Family, type FamilySummary } from "@/src/results";
import { Sheet } from "@/src/components/Sheet";
import { APP_VERSION } from "@/src/version";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";
import { SCREEN_CLOSE_MS, goToTab, openInTab } from "@/src/tabNav";

const FAMILY_NAMES: Record<Family, string> = { ear: "Défis au micro", challenges: "Trouve le degré, la gamme, l’accord de la tonalité", chords: "Reconnais l’accord" };

type IconType = React.ComponentType<{ size?: number; color?: string; weight?: any }>;

function Row({
  icon: Icon,
  title,
  subtitle,
  right,
  testID,
}: {
  icon: IconType;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  testID: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.iconBox}>
        <Icon size={20} color={colors.brandText} weight="duotone" />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSub}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const bottomChrome = insets.bottom; // FS-87: a screen over the tabs (the Accueil’s gear), no tab bar under it
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const { settings, update, nameOf } = useSettings();
  // 1.121: the playback is the same in every exercise — Réglages shows and changes those shared values.
  const [tempo, setTempo] = useSharedTempo();
  const [metronome, setMetronome] = useSharedMetronome();
  // Mes résultats: what is recorded per family, and a sheet to erase the chosen families.
  const [summary, setSummary] = React.useState<Record<Family, FamilySummary> | null>(null);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [picked, setPicked] = React.useState<Family[]>(FAMILIES);
  const [doneText, setDoneText] = React.useState("");
  const [prefsCleared, setPrefsCleared] = React.useState(false);
  const [showInfo, setShowInfo] = usePref(SHARED, "showInfo", false); // the comments under the neck (InfoNote), every exercise
  const [workKey, setWorkKey] = usePref<number>(SHARED, "key", 0, okPc); // E8: the key every exercise opens in
  const refreshSummary = React.useCallback(() => {
    resultsSummary().then(setSummary);
  }, []);
  // Tabs stay mounted: refresh what is recorded each time Réglages is shown.
  useFocusEffect(refreshSummary);
  const familyText = (x: FamilySummary) =>
    [x.records ? tr(x.records > 1 ? "{n} records" : "{n} record", { n: x.records }) : "", x.games ? tr(x.games > 1 ? "{n} parties" : "{n} partie", { n: x.games }) : ""]
      .filter(Boolean)
      .join(" · ");
  const recorded = FAMILIES.filter((f) => summary && (summary[f].records > 0 || summary[f].games > 0));
  const summaryText = !summary
    ? " "
    : recorded.length
      ? recorded.map((f) => `${tr(FAMILY_NAMES[f])} : ${familyText(summary[f])}`).join("\n")
      : tr("Rien pour l’instant : joue une partie pour voir tes records ici.");
  const chosen = picked.filter((f) => recorded.includes(f));
  const names = (fs: Family[]) => fs.map((f) => tr(FAMILY_NAMES[f])).join(", ");
  const eraseLabel = !chosen.length
    ? tr("Coche au moins une famille")
    : chosen.length === recorded.length
      ? tr("Tout effacer")
      : tr("Effacer : {list}", { list: names(chosen) });
  const openReset = () => {
    setPicked(FAMILIES);
    setDoneText("");
    refreshSummary();
    setResetOpen(true);
  };
  const erase = async () => {
    const list = chosen;
    await clearResults(list);
    setResetOpen(false);
    setDoneText(tr("Effacé : {list}", { list: names(list) }));
    refreshSummary();
  };

  const sw = (value: boolean, onChange: (v: boolean) => void, testID: string) => (
    <Switch
      testID={testID}
      value={value}
      onValueChange={onChange}
      trackColor={{ false: colors.surfaceTertiary, true: colors.brandPrimary }}
      thumbColor={colors.switchThumb}
    />
  );

  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="settings-screen">
      <StudioBackground />
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          testID="settings-back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/" as never))}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={tr("Accueil")}
          hitSlop={8}
        >
          <CaretLeft size={18} color={colors.brandText} weight="bold" />
          <Text style={styles.backText}>{tr("Accueil")}</Text>
        </Pressable>
        <Text style={styles.title}>{tr("Réglages")}</Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: bottomChrome + spacing.xl }} showsVerticalScrollIndicator={false}>
        <Group title={tr("Langue")}>
          <Row testID="setting-language" icon={Stack} title={tr("Langue de l’application")} />
          <View style={styles.inlineChips}>
            <Chip testID="language-fr" label="Français" selected={settings.language === "fr"} onPress={() => update({ language: "fr" })} />
            <Chip testID="language-en" label="English" selected={settings.language === "en"} onPress={() => update({ language: "en" })} />
          </View>
        </Group>

        <Group title={tr("Affichage")}>
          <Row testID="setting-theme" icon={Sun} title={tr("Thème")} subtitle={tr("« Système » suit le réglage clair / sombre du téléphone")} />
          <View style={styles.inlineChips}>
            <Chip testID="theme-dark" label={tr("Sombre")} selected={settings.theme === "dark"} onPress={() => update({ theme: "dark" })} />
            <Chip testID="theme-light" label={tr("Clair")} selected={settings.theme === "light"} onPress={() => update({ theme: "light" })} />
            <Chip testID="theme-system" label={tr("Système")} selected={settings.theme === "system"} onPress={() => update({ theme: "system" })} />
          </View>
        </Group>

        <Group title={tr("Audio")}>
          <Row
            testID="setting-sound-on-tap"
            icon={SpeakerHigh}
            title={tr("Son au toucher")}
            subtitle={tr("Joue un sample de guitare acoustique")}
            right={sw(settings.soundOnTap, (v) => update({ soundOnTap: v }), "switch-sound-on-tap")}
          />
          <View style={styles.sep} />
          <Row
            testID="setting-home-music"
            icon={MusicNotes}
            title={tr("Musique d’ambiance")}
            subtitle={tr("Une bossa dans les menus, un blues rapide dans Défis et Mon parcours ; elle se tait dès que tu ouvres une carte")}
            right={sw(settings.homeMusic, (v) => update({ homeMusic: v }), "switch-home-music")}
          />
          <View style={styles.sep} />
          <Row testID="setting-volume" icon={Waveform} title={tr("Volume")} subtitle={tr("Le volume général de l’application")} />
          <View style={styles.mixRow}>
            <Slider testID="volume-slider" value={settings.volume} onChange={(v) => update({ volume: v })} accessibilityLabel={tr("Volume")} />
            <Text style={styles.mixValue}>{settings.volume === 0 ? tr("Coupé") : `${Math.round(settings.volume * 100)} %`}</Text>
          </View>
          <View style={styles.sep} />
          <Row testID="setting-mix" icon={Waveform} title={tr("Mixage")} subtitle={tr("Le niveau de chaque partie, dans le volume général")} />
          {([
            ["mixGuitar", "Guitare"],
            ["mixBass", "Basse, nappe"],
            ["mixDrums", "Batterie"],
            ["mixClick", "Métronome"],
          ] as const).map(([k, label]) => (
            <View key={k} style={styles.mixRow}>
              <Text style={styles.mixLabel} numberOfLines={1}>
                {tr(label)}
              </Text>
              <Slider testID={`${k}-slider`} value={settings[k]} onChange={(v) => update({ [k]: v })} accessibilityLabel={tr(label)} />
              <Text style={styles.mixValue}>{settings[k] === 0 ? tr("Coupé") : `${Math.round(settings[k] * 100)} %`}</Text>
            </View>
          ))}
          <View style={styles.sep} />
          {/* FS-65: one click sound for every count-in and metronome; choosing one plays a bar of it. */}
          <Row testID="setting-click-sound" icon={Metronome} title={tr("Son du métronome")} subtitle={tr("Le même pour tous les décomptes et métronomes")} />
          <View style={styles.inlineChips}>
            {([
              ["clave", "Claves"],
              ["tick", "Clic électronique"],
            ] as const).map(([k, label]) => (
              <Chip
                key={k}
                testID={`click-sound-${k}`}
                label={tr(label)}
                selected={settings.clickSound === k}
                onPress={() => {
                  update({ clickSound: k });
                  setClickSound(k); // now, for the preview
                  for (let b = 0; b < 4; b++) setTimeout(() => playClick(b, settings.volume), b * 450);
                }}
              />
            ))}
          </View>
          <View style={styles.sep} />
          <Row
            testID="setting-test-sound"
            icon={MusicNotes}
            title={tr("Tester le son")}
            subtitle={tr("La 3 (A3, 220 Hz)")}
            right={
              <Pressable testID="test-sound-button" onPress={() => playNote(57, settings.volume)} style={({ pressed }) => [styles.smallBtn, pressed && styles.pressed]}>
                <Text style={styles.smallBtnText}>{tr("Jouer")}</Text>
              </Pressable>
            }
          />
          <View style={styles.sep} />
          <Row testID="setting-mic-test" icon={Waveform} title={tr("Test du micro")} subtitle={tr("Voir le signal et la note reconnue")} />
          <MicTester />
          <View style={styles.sep} />
          <Row
            testID="setting-a4"
            icon={Waveform}
            title={tr("Diapason (La 4)")}
            subtitle={tr("Calibration de la détection")}
            right={
              <View style={styles.stepper}>
                <Pressable testID="a4-decrease" onPress={() => update({ a4: Math.max(430, settings.a4 - 1) })} style={styles.stepBtn}>
                  <Minus size={16} color={colors.onSurface} />
                </Pressable>
                <Text style={styles.stepValue} testID="a4-value">{settings.a4} Hz</Text>
                <Pressable testID="a4-increase" onPress={() => update({ a4: Math.min(450, settings.a4 + 1) })} style={styles.stepBtn}>
                  <Plus size={16} color={colors.onSurface} />
                </Pressable>
              </View>
            }
          />
        </Group>

        <Group title={tr("Notation")}>
          <Row testID="setting-notation" icon={TextAa} title={tr("Système")} subtitle={tr("Anglo-saxon ou latin")} />
          <View style={styles.inlineChips}>
            <Chip testID="notation-english" label="C D E" selected={settings.notation === "english"} onPress={() => update({ notation: "english" })} />
            <Chip testID="notation-latin" label="Do Ré Mi" selected={settings.notation === "latin"} onPress={() => update({ notation: "latin" })} />
          </View>
          <View style={styles.sep} />
          <Row testID="setting-accidental" icon={Hash} title={tr("Altérations")} subtitle={tr("Dans une tonalité, les notes suivent son armure (B♭ en Fa, F♯ en Ré). Ce choix vaut pour les notes isolées et les tonalités de Do et de F♯ / G♭.")} />
          <View style={styles.inlineChips}>
            <Chip testID="accidental-sharp" label={tr("Dièses #")} selected={settings.accidental === "sharp"} onPress={() => update({ accidental: "sharp" })} />
            <Chip testID="accidental-flat" label={tr("Bémols b")} selected={settings.accidental === "flat"} onPress={() => update({ accidental: "flat" })} />
          </View>
          <View style={styles.sep} />
          <Row testID="setting-chord-symbols" icon={TextAa} title={tr("Symboles d’accords")} subtitle={tr("Partout dans l’application")} />
          <View style={styles.inlineChips}>
            <Chip testID="chord-symbols-jazz" label={tr("Jazz : ∆7 · ø · °")} selected={settings.chordSymbols === "jazz"} onPress={() => update({ chordSymbols: "jazz" })} />
            <Chip testID="chord-symbols-classic" label={tr("Classique : maj7 · m7♭5 · dim")} selected={settings.chordSymbols === "classic"} onPress={() => update({ chordSymbols: "classic" })} />
          </View>
        </Group>

        <Group title={tr("Exercices")}>
          <Row
            testID="setting-work-key"
            icon={MusicNotes}
            title={tr("Tonalité de travail")}
            subtitle={tr("Les exercices s’ouvrent dans cette tonalité ; la changer dans un exercice la change partout")}
            right={<KeyButton rootPc={workKey} nameOf={nameOf} onChange={setWorkKey} testID="work-key" />}
          />
          <View style={styles.sep} />
          <Row
            testID="setting-start-tempo"
            icon={Target}
            title={tr("Tempo")}
            subtitle={tr("Le même dans tous les exercices ; le changer dans un exercice le change ici")}
            right={
              <View style={styles.stepper}>
                <Pressable testID="start-tempo-decrease" onPress={() => setTempo(Math.max(40, tempo - 5))} style={styles.stepBtn}>
                  <Minus size={16} color={colors.onSurface} />
                </Pressable>
                <Text style={styles.stepValue} testID="start-tempo-value">{`♩ ${tempo}`}</Text>
                <Pressable testID="start-tempo-increase" onPress={() => setTempo(Math.min(220, tempo + 5))} style={styles.stepBtn}>
                  <Plus size={16} color={colors.onSurface} />
                </Pressable>
              </View>
            }
          />
          <View style={styles.sep} />
          <Row
            testID="setting-start-metronome"
            icon={Waveform}
            title={tr("Métronome")}
            subtitle={tr("Le même dans tous les exercices")}
            right={sw(metronome, setMetronome, "switch-start-metronome")}
          />
          <View style={styles.sep} />
          <Row testID="setting-count-in" icon={Waveform} title={tr("Décompte")} subtitle={tr("Les mesures comptées avant que l’exercice ne joue")} />
          <View style={styles.inlineChips}>
            {([0, 1, 2] as const).map((n) => (
              <Chip key={n} testID={`count-in-${n}`} label={n === 0 ? tr("Aucun") : n === 1 ? tr("1 mesure") : tr("2 mesures")} selected={settings.countIn === n} onPress={() => update({ countIn: n })} />
            ))}
          </View>
          <View style={styles.sep} />
          <Row
            testID="setting-show-picks"
            icon={MusicNotes}
            title={tr("Sens du médiator")}
            subtitle={tr("⊓ aller · V retour sous la partition des exercices de S’exercer, en portrait comme en paysage")}
            right={sw(settings.showPicks, (v) => update({ showPicks: v }), "switch-show-picks")}
          />
          <View style={styles.sep} />
          <Row
            testID="setting-show-info"
            icon={Info}
            title={tr("Explications à l’écran")}
            subtitle={tr("Sous le manche : ce que fait l’exercice, la légende des doigtés et du médiator")}
            right={sw(showInfo, setShowInfo, "switch-show-info")}
          />
        </Group>

        <Group title={tr("Manche")}>
          <Row testID="setting-fretboard-style" icon={Palette} title={tr("Style du manche")} subtitle={tr("Bois, frettes, cordes et repères")} />
          <FretboardStylePicker value={settings.fretboardStyle} onChange={(id) => update({ fretboardStyle: id })} />
          <View style={styles.sep} />
          <Row testID="setting-label-mode" icon={Stack} title={tr("Étiquettes des notes")} />
          <View style={styles.inlineChips}>
            <Chip testID="settings-label-note" label={tr("Noms")} selected={!settings.showFingers && settings.labelMode === "note"} onPress={() => update({ labelMode: "note", showFingers: false })} />
            <Chip testID="settings-label-degree" label={tr("Degrés")} selected={!settings.showFingers && settings.labelMode === "degree"} onPress={() => update({ labelMode: "degree", showFingers: false })} />
            <Chip testID="settings-label-fingers" label={tr("Doigtés")} selected={settings.showFingers} onPress={() => update({ showFingers: true })} />
          </View>
          {settings.showFingers ? <Text style={styles.inlineHint}>{tr("Les doigts là où l’exercice les propose (S’exercer › les exercices sur une position) ; ailleurs, les noms ou les degrés comme avant.")}</Text> : null}
          <View style={styles.sep} />
          <Row
            testID="setting-show-neutral"
            icon={Eye}
            title={tr("Notes neutres")}
            subtitle={tr("Affiche les notes hors gamme en gris")}
            right={sw(settings.showNeutral, (v) => update({ showNeutral: v }), "switch-show-neutral")}
          />
          <View style={styles.sep} />
          <Row testID="setting-tuning" icon={Lock} title={tr("Accordage")} subtitle={tr("Standard · E A D G B E")} />
          <View style={styles.sep} />
          <Row
            testID="setting-frets"
            icon={Target}
            title={tr("Nombre de cases du manche")}
            subtitle={tr("De 20 à 24 : le manche, les positions et les exercices s’adaptent")}
            right={
              <View style={styles.stepper}>
                <Pressable testID="frets-decrease" onPress={() => update({ fretCount: Math.max(20, settings.fretCount - 1) })} style={styles.stepBtn}>
                  <Minus size={16} color={colors.onSurface} />
                </Pressable>
                <Text style={styles.stepValue} testID="frets-value">{settings.fretCount}</Text>
                <Pressable testID="frets-increase" onPress={() => update({ fretCount: Math.min(24, settings.fretCount + 1) })} style={styles.stepBtn}>
                  <Plus size={16} color={colors.onSurface} />
                </Pressable>
              </View>
            }
          />
        </Group>

        <Group title={tr("Entraînement")}>
          <Row
            testID="setting-octave-info"
            icon={Target}
            title={tr("Octave exacte")}
            subtitle={tr("Trouve la note et Rejoue la note exigent la bonne octave ; aide affichée après 2 erreurs")}
          />
          <View style={styles.sep} />
          <Row testID="setting-challenge-input" icon={Target} title={tr("Défis : répondre")} subtitle={tr("Trouve le degré, la gamme, l’accord de la tonalité : en jouant la note, en touchant le manche, ou les deux")} />
          <View style={styles.inlineChips}>
            <Chip testID="challenge-input-both" label={tr("Les deux")} selected={settings.challengeInput === "both"} onPress={() => update({ challengeInput: "both" })} />
            <Chip testID="challenge-input-mic" label={tr("Guitare (micro)")} selected={settings.challengeInput === "mic"} onPress={() => update({ challengeInput: "mic" })} />
            <Chip testID="challenge-input-touch" label={tr("Toucher l’écran")} selected={settings.challengeInput === "touch"} onPress={() => update({ challengeInput: "touch" })} />
          </View>
          <View style={styles.sep} />
          <Row testID="setting-chord-style" icon={MusicNotes} title={tr("Accords : façon de jouer")} subtitle={tr("Partout où un accord est joué : formes d’accords, progressions d’accords, harmonie, Reconnais l’accord")} />
          <View style={styles.inlineChips}>
            <Chip testID="chord-style-both" label={tr("Arpégé puis plaqué")} selected={settings.chordStyle === "both"} onPress={() => update({ chordStyle: "both" })} />
            <Chip testID="chord-style-block" label={tr("Plaqué")} selected={settings.chordStyle === "block"} onPress={() => update({ chordStyle: "block" })} />
            <Chip testID="chord-style-arp" label={tr("Arpégé")} selected={settings.chordStyle === "arp"} onPress={() => update({ chordStyle: "arp" })} />
          </View>
        </Group>

        <Group title={tr("Mes résultats")}>
          <Row testID="setting-results-summary" icon={ChartBar} title={tr("Ce qui est enregistré")} subtitle={summaryText} />
          <View style={styles.sep} />
          <Pressable testID="reset-open" onPress={openReset} style={({ pressed }) => [styles.row, pressed && styles.pressed]} accessibilityRole="button">
            <View style={styles.iconBox}>
              <Trash size={20} color={colors.error} weight="duotone" />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, styles.dangerText]}>{tr("Effacer mes résultats…")}</Text>
              {doneText ? <Text style={[styles.rowSub, { color: colors.success }]}>{doneText}</Text> : null}
            </View>
            <CaretRight size={18} color={colors.onSurfaceTertiary} weight="bold" />
          </Pressable>
          <View style={styles.sep} />
          {/* E9: each exercise keeps its key, tempo, groove… — back to the defaults here. */}
          <Pressable
            testID="prefs-reset"
            onPress={() => {
              clearPrefs();
              setPrefsCleared(true);
            }}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <View style={styles.iconBox}>
              <ArrowCounterClockwise size={20} color={colors.onSurfaceSecondary} weight="bold" />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{tr("Réglages des exercices par défaut")}</Text>
              <Text style={[styles.rowSub, prefsCleared && { color: colors.success }]}>
                {prefsCleared ? tr("Fait : chaque exercice repart de ses réglages de départ.") : tr("Chaque exercice retient sa tonalité, son tempo, sa rythmique… Touche ici pour tout remettre comme au départ.")}
              </Text>
            </View>
          </Pressable>
        </Group>

        {/* Aide: the welcome screens and the guided tour, again. */}
        <Group title={tr("Aide")}>
          <Pressable testID="help-onboarding" onPress={() => {
              goToTab(router, "index"); // the welcome screens are over the tabs, not over Réglages
              setTimeout(() => writePref(SHARED, "onboarded", false), SCREEN_CLOSE_MS);
            }} style={({ pressed }) => [styles.row, pressed && styles.pressed]} accessibilityRole="button">
            <View style={styles.iconBox}>
              <Eye size={20} color={colors.brandText} weight="duotone" />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{tr("Revoir l’accueil")}</Text>
              <Text style={styles.rowSub}>{tr("Les 4 écrans du premier lancement")}</Text>
            </View>
            <CaretRight size={18} color={colors.onSurfaceTertiary} weight="bold" />
          </Pressable>
          <View style={styles.sep} />
          <Pressable
            testID="help-tour"
            onPress={() => {
              writePref(SHARED, "tourPending", true);
              openInTab(router, { tab: "doigte", id: "scale" });
            }}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <View style={styles.iconBox}>
              <Target size={20} color={colors.brandText} weight="duotone" />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{tr("Revoir le tour guidé")}</Text>
              <Text style={styles.rowSub}>{tr("7 bulles sur un exercice : théorie, positions, tempo, accompagnement…")}</Text>
            </View>
            <CaretRight size={18} color={colors.onSurfaceTertiary} weight="bold" />
          </Pressable>
        </Group>

        <Text style={styles.footer} testID="settings-version">FretStudio · v{APP_VERSION} · {tr("Détection 100 % locale")}</Text>
        <View testID="settings-credits">
          {CREDITS.map((c) => (
            <Text key={c.id} style={[styles.footer, { marginTop: spacing.sm }]} accessibilityRole="link" onPress={() => Linking.openURL(c.licence)} testID={`credit-${c.id}`}>
              {tr(c.text)}
            </Text>
          ))}
        </View>
      </ScrollView>

      <Sheet visible={resetOpen} onClose={() => setResetOpen(false)} title={tr("Effacer mes résultats")} testID="reset-sheet">
        <View style={styles.sheetBody}>
          <Text style={styles.rowSub}>{tr("Coche ce que tu veux remettre à zéro : records, parties jouées et points faibles. Tes réglages ne changent pas.")}</Text>
          {FAMILIES.map((f) => {
            const sum = summary?.[f];
            const empty = !sum || (sum.records === 0 && sum.games === 0);
            const on = picked.includes(f) && !empty;
            return (
              <Pressable
                key={f}
                testID={`reset-family-${f}`}
                disabled={empty}
                onPress={() => setPicked((p) => (p.includes(f) ? p.filter((x) => x !== f) : [...p, f]))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled: empty }}
                style={({ pressed }) => [styles.familyRow, on && styles.familyRowOn, empty && styles.dim, pressed && styles.pressed]}
              >
                <View style={[styles.checkBox, on && styles.checkBoxOn]}>{on ? <Check size={14} color={colors.onSurface} weight="bold" /> : null}</View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{tr(FAMILY_NAMES[f])}</Text>
                  <Text style={styles.rowSub}>{empty ? tr("Rien d’enregistré") : familyText(sum!)}</Text>
                </View>
              </Pressable>
            );
          })}
          <Pressable
            testID="reset-confirm"
            disabled={!chosen.length}
            onPress={erase}
            style={({ pressed }) => [styles.eraseBtn, !chosen.length && styles.eraseBtnOff, pressed && styles.pressed]}
          >
            <Text style={[styles.eraseText, !chosen.length && styles.eraseTextOff]}>{eraseLabel}</Text>
          </Pressable>
          <Pressable testID="reset-cancel" onPress={() => setResetOpen(false)} style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}>
            <Text style={styles.cancelText}>{tr("Annuler")}</Text>
          </Pressable>
        </View>
      </Sheet>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  inlineHint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  mixRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg },
  mixLabel: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceSecondary, width: 112 },
  mixValue: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, width: 44, textAlign: "right", fontVariant: ["tabular-nums"] },
  screen: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.xs },
  back: { flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start" },
  backText: { fontFamily: fonts.display, fontSize: 15, fontWeight: "600", color: c.brandText },
  title: { fontFamily: fonts.display, fontSize: 28, fontWeight: "700", color: c.onSurface },
  group: { marginTop: spacing.lg, paddingHorizontal: spacing.lg },
  groupTitle: {
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: c.muted,
    marginBottom: spacing.sm,
  },
  card: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, paddingVertical: spacing.xs },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 56, paddingHorizontal: spacing.md },
  iconBox: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: c.brandTertiary, alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1 },
  rowTitle: { fontFamily: fonts.text, fontSize: 15, fontWeight: "600", color: c.onSurfaceSecondary },
  rowSub: { fontFamily: fonts.text, fontSize: 12, color: c.muted, marginTop: 2 },
  sep: { height: 1, backgroundColor: c.border, marginLeft: 60 },
  inlineChips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingLeft: 60, paddingRight: spacing.md, paddingBottom: spacing.md },
  smallBtn: { height: 44, paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  smallBtnText: { fontFamily: fonts.display, fontSize: 13, fontWeight: "700", color: c.onBrandPrimary },
  dangerBtn: { backgroundColor: c.surfaceTertiary, borderWidth: 1, borderColor: c.error },
  dangerText: { color: c.error },
  sheetBody: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  familyRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 56, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  familyRowOn: { borderColor: c.error },
  checkBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: c.onSurfaceTertiary, alignItems: "center", justifyContent: "center" },
  checkBoxOn: { backgroundColor: c.error, borderColor: c.error },
  dim: { opacity: 0.45 },
  eraseBtn: { height: 52, marginTop: spacing.sm, borderRadius: radius.pill, backgroundColor: c.error, alignItems: "center", justifyContent: "center" },
  eraseBtnOff: { backgroundColor: c.surfaceTertiary },
  eraseText: { fontFamily: fonts.display, fontSize: 16, fontWeight: "700", color: "#FFFFFF" },
  eraseTextOff: { color: c.onSurfaceTertiary },
  cancelBtn: { height: 44, alignItems: "center", justifyContent: "center" },
  cancelText: { fontFamily: fonts.text, fontSize: 15, color: c.onSurfaceSecondary },
  pressed: { opacity: 0.8 },
  stepper: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  stepBtn: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  stepValue: { fontFamily: fonts.display, fontSize: 14, color: c.onSurface, minWidth: 58, textAlign: "center" },
  footer: { fontFamily: fonts.text, fontSize: 12, color: c.muted, textAlign: "center", marginTop: spacing.xl },
}));
