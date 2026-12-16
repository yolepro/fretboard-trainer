// Trouve sur le manche: the settings — the levels (degree challenge) or the games with the player's own settings — and
// « Mes résultats ». Taken out of FindChallenge (1.135).
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChartBar } from "phosphor-react-native";

import { ChallengeResults } from "@/src/challenge/ChallengeResults";
import { customPill as customPillOf, customSheet } from "@/src/challenge/customSettings";
import { useFindStyles } from "@/src/challenge/findStyles";
import { FIND_TITLES, FindHeader } from "@/src/challenge/FindViews";
import type { ChallengeSetting, CustomGame } from "@/src/challenge/games";
import { LEVELS } from "@/src/challenge/levels";
import { labelOfNum, prettyLabel, scaleOf, type ChallengeKind, type ChallengeOptions } from "@/src/challenge/rounds";
import type { FindRun } from "@/src/challenge/useFindRun";
import type { FindSetup } from "@/src/challenge/useFindSetup";
import { GameCard, OptionSheet, type OptionSheetDef, type Pill } from "@/src/components/GameCard";
import { StudioBackground } from "@/src/components/StudioBackground";
import { useRevealOnOpen } from "@/src/components/useRevealOnOpen";
import { formatTime } from "@/src/ear/questions";
import { tr } from "@/src/i18n";
import { DEGREE_META, degreeKeyFromNum } from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";

export function FindSetupView({ kind, setup, run, onBack }: { kind: ChallengeKind; setup: FindSetup; run: FindRun; onBack: () => void }) {
  const styles = useFindStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = usesNativeTabs ? insets.bottom : 0;
  const { nameOf } = useSettings();
  const {
    tab, setTab, opts, setOpts, mode, setMode, catIdx, setCatIdx, levelRounds, setLevelRounds, sheet, setSheet,
    level, cat, roundsKey, customGames, setCustomId, customOf, setCustom, customGame, roundChoices, levelRoundCount, play, variant, sprint,
  } = setup;
  // The card that unfolds scrolls into view.
  const reveal = useRevealOnOpen(cat ? `cat:${cat.id}` : customGame && customGames.length > 1 ? `game:${customGame.id}` : null);

  // ---------- Setup ----------
  const micWarning = run.micDenied && play.input !== "touch" ? <Text style={styles.warn}>{tr("Micro indisponible : réponds en touchant le manche.")}</Text> : null;
  const recordText = run.best
    ? sprint
      ? tr("Record : {n} tours", { n: run.best.score ?? 0 })
      : tr("Record ({n} tours) : {time}", { n: play.rounds, time: formatTime(run.best.timeMs) })
    : null;

  // One setting = one sheet. `target`: the level games (key only) or a custom game.
  const sheetDef = (): OptionSheetDef | null => {
    if (!sheet) return null;
    const g = sheet.target === "level" ? null : customGames.find((x) => x.id === sheet.target) ?? null;
    const o = g ? customOf(g) : opts;
    const set = (patch: Partial<ChallengeOptions>) => (g ? setCustom(g, { ...o, ...patch }) : setOpts({ ...opts, ...patch }));
    if (g) return customSheet(sheet.id, o, set, nameOf);
    // The level games: the key only (fixed on the wheel, or « Au hasard » without ♯ / ♭).
    return customSheet(sheet.id, o, set, nameOf, false);
  };

  /** The pastille of a setting of a custom game. */
  const customPill = (g: CustomGame, o: ChallengeOptions, id: ChallengeSetting): Pill | null => customPillOf(kind, o, id, () => setSheet({ target: g.id, id }), nameOf);

  // Levels: every game keeps its description; the selected one opens with its settings, its rounds and the Start button.
  const levelSetup = level ? (
    <View style={styles.cats} onLayout={reveal.at("cats")}>
      {level.categories.map((c, i) => {
        const on = c === cat;
        const ctx = c.set?.scaleId ?? (level.base.scaleId as string | undefined) ?? "major";
        // What the level sets; the key can be changed when the level lets the player choose it.
        const pills: Pill[] = on
          ? summaryOf(play, nameOf).map((t, k) => ({
              id: `sum-${k}`,
              label: t.text,
              random: t.random,
              onPress:
                k !== 0
                  ? undefined
                  : level.keyChoice && !play.randomKey
                    ? () => setSheet({ target: "level", id: "key" })
                    : level.id === "inter" && play.randomKey
                      ? () => setSheet({ target: "level", id: "natural" })
                      : undefined,
            }))
          : [];
        if (on && play.randomKey && play.naturalKeys) pills[0] = { ...pills[0], label: tr("Tonalité : hasard, sans ♯ ni ♭") };
        return (
          <View key={c.id} onLayout={reveal.at(`cat:${c.id}`, "cats")}>
          <GameCard
            testID={`challenge-cat-${c.id}`}
            name={tr(c.name)}
            meta={tr(c.meta)}
            badges={
              <>
                {(c.degrees.length > 4 ? c.degrees.slice(0, 3) : c.degrees).map((n) => (
                  <DegreeBadge key={n} num={n} label={level.base.contextRandom ? n : prettyLabel(labelOfNum(ctx, n))} />
                ))}
                {c.degrees.length > 4 ? <Text style={styles.more}>…</Text> : null}
              </>
            }
            open={on}
            onToggle={() => setCatIdx({ ...catIdx, [level.id]: on ? null : i })}
            pills={pills}
            countLabel={tr("Tours")}
            counts={sprint ? undefined : roundChoices}
            count={levelRoundCount}
            onCount={(n) => setLevelRounds({ ...levelRounds, [roundsKey]: n })}
            extra={sprint ? <Text style={styles.muted}>{tr("{s} secondes : enchaîne le plus de tours possible.", { s: play.sprintSec })}</Text> : null}
            record={on ? recordText : null}
            warning={on ? micWarning : null}
            startTestID="challenge-start"
            startLabel={tr("Démarrer · {name}", { name: tr(c.name) })}
            onStart={run.requestStart}
          />
          </View>
        );
      })}
    </View>
  ) : null;

  const customSetup = (
    <View style={styles.cats} onLayout={reveal.at("cats")}>
      {customGames.map((g) => {
        const on = g === customGame;
        const o = customOf(g);
        const pills = on ? g.edit.map((id) => customPill(g, o, id)).filter((p): p is Pill => !!p) : [];
        return (
          <View key={g.id} onLayout={reveal.at(`game:${g.id}`, "cats")}>
          <GameCard
            testID={`challenge-game-${g.id}`}
            name={tr(g.name)}
            meta={tr(g.meta)}
            open={on}
            onToggle={customGames.length > 1 ? () => setCustomId(on ? null : g.id) : undefined}
            pills={pills}
            countLabel={tr("Tours")}
            counts={g.rounds}
            count={o.rounds}
            onCount={(n) => setCustom(g, { ...o, rounds: n })}
            extra={
              kind === "scale" && o.rounds > 1 && o.scales.length < 2 ? (
                <Text style={styles.warn}>{tr("Choisis au moins 2 gammes pour qu’elles changent à chaque tour.")}</Text>
              ) : null
            }
            record={on ? recordText : null}
            warning={on ? micWarning : null}
            startTestID="challenge-start"
            startLabel={tr("Démarrer · {name}", { name: tr(g.name) })}
            onStart={run.requestStart}
          />
          </View>
        );
      })}
    </View>
  );

  return (
    <View style={styles.screen} testID="find-challenge-setup">
      <StudioBackground />
      <FindHeader
        run={run}
        title={tab === "results" ? tr("Mes résultats") : tr(FIND_TITLES[kind])}
        onLeft={tab === "results" ? () => setTab("play") : onBack}
        icon="back"
        right={tab === "play" ? (
          <Pressable testID="challenge-tab-results" onPress={() => setTab("results")} style={styles.roundBtn} accessibilityLabel={tr("Mes résultats")}>
            <ChartBar size={20} color={colors.onSurface} />
          </Pressable>
        ) : null}
      />
      {tab === "results" ? (
        <View style={{ flex: 1, paddingLeft: insets.left, paddingRight: insets.right }}>
          <ChallengeResults kind={kind} nameOf={nameOf} bottomPad={bottom + spacing.xl} variant={variant} lengths={sprint ? ["sprint"] : roundChoices} />
        </View>
      ) : (
        <ScrollView {...reveal.scroll} contentContainerStyle={[styles.setup, { paddingBottom: bottom + spacing.xl, paddingLeft: insets.left + spacing.lg, paddingRight: insets.right + spacing.lg }]} showsVerticalScrollIndicator={false}>
          {kind === "degree" ? (
            <View style={styles.levels}>
              {(["beginner", "inter", "expert", "custom"] as const).map((m) => (
                <Pressable key={m} testID={`challenge-level-${m}`} onPress={() => setMode(m)} style={[styles.levelBtn, mode === m && styles.levelBtnOn]}>
                  <Text style={[styles.levelText, mode === m && styles.levelTextOn]} numberOfLines={1}>
                    {m === "custom" ? tr("Perso") : tr(LEVELS.find((l) => l.id === m)!.name)}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {level ? levelSetup : customSetup}
        </ScrollView>
      )}
      <OptionSheet def={sheetDef()} onClose={() => setSheet(null)} />
    </View>
  );
}

/** What a level sets, in plain words (shown under the categories). */
function summaryOf(o: ChallengeOptions, nameOf: (pc: number) => string): { text: string; random?: boolean }[] {
  const out: { text: string; random?: boolean }[] = [];
  out.push(o.randomKey ? { text: tr("Tonalité : hasard"), random: true } : { text: tr("Tonalité {k}", { k: nameOf(o.rootPc) }) });
  out.push(o.contextRandom ? { text: tr("Majeur / mineur : hasard"), random: true } : { text: tr(scaleOf(o.scaleId).name) });
  if (o.scope === "neck") out.push({ text: tr("Tout le manche") });
  else if (o.position === -1) out.push({ text: tr("Position : hasard"), random: true });
  else if (o.position === -2) out.push({ text: tr("Positions 1 → 5") });
  else out.push({ text: tr("Position {n}", { n: o.position + 1 }) });
  out.push({ text: o.hideTonic ? tr("Tonique cachée") : tr("Tonique affichée") });
  return out;
}

function DegreeBadge({ num, label }: { num: string; label: string }) {
  const styles = useBadgeStyles();
  const { colors } = useTheme();
  const meta = DEGREE_META[degreeKeyFromNum(Number(num) || 1)];
  return (
    <View style={[styles.badge, { backgroundColor: colors[meta.color] }]}>
      <Text style={[styles.text, { color: colors[meta.on] }]}>{label}</Text>
    </View>
  );
}

const useBadgeStyles = makeStyles(() => ({
  badge: { minWidth: 26, height: 26, paddingHorizontal: 4, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  text: { fontFamily: fonts.display, fontSize: 11, fontWeight: "700" },
}));

