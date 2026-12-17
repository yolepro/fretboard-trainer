// Trouve sur le manche: the game's settings — a ready-made level (degree challenge) or a game with the player's own
// settings — and what is actually played (`play`). Taken out of FindChallenge (1.135).
import { useState } from "react";

import { CUSTOM_GAMES, type ChallengeSetting, type CustomGame } from "@/src/challenge/games";
import { LEVELS, levelOptions, neckRounds, type LevelId } from "@/src/challenge/levels";
import { DEFAULT_CHALLENGE, ROUND_CHOICES, type ChallengeKind, type ChallengeOptions } from "@/src/challenge/rounds";
import { usePref } from "@/src/prefs";
import { useSettings } from "@/src/settings";

export type FindSheet = { target: string; id: ChallengeSetting | "natural" } | null;

export function useFindSetup(kind: ChallengeKind, preset?: "neck") {
  const { settings } = useSettings();
  const [tab, setTab] = useState<"play" | "results">("play");
  const [opts, setOpts] = useState<ChallengeOptions>({ ...DEFAULT_CHALLENGE, rounds: kind === "degree" ? 10 : 1 });
  // Degree challenge: a ready-made level (and one of its categories), or “custom” = every setting by hand.
  const [mode, setMode] = useState<LevelId | "custom">(kind === "degree" ? (preset === "neck" ? "inter" : "beginner") : "custom");
  // No game selected when arriving on a level (except the library's “whole neck” shortcut); tapping it again closes it.
  const [catIdx, setCatIdx] = useState<Record<LevelId, number | null>>({
    beginner: null,
    inter: preset === "neck" ? LEVELS[1].categories.findIndex((c) => c.id === "neck") : null,
    expert: null,
  });
  const [levelRounds, setLevelRounds] = useState<Record<string, number>>({});
  const [sheet, setSheet] = useState<FindSheet>(null);

  const level = mode === "custom" ? null : LEVELS.find((l) => l.id === mode)!;
  const sel = level ? catIdx[level.id] : null;
  const cat = level && sel !== null ? (level.categories[sel] ?? null) : null;
  const neckCat = cat?.set?.scope === "neck";
  const roundsKey = level && cat ? `${level.id}-${neckCat ? "neck" : "pos"}` : "";
  // Games with the player's own settings (src/challenge/games.ts): Trouve la gamme, Perso.
  const customGames = CUSTOM_GAMES[kind];
  const [customId, setCustomId] = useState<string | null>(null);
  // Remembered (E9) and shared with the Défis library card, which opens with the same settings.
  const [customOpts, setCustomOpts] = usePref<Record<string, ChallengeOptions>>(`challenge:${kind}`, "custom", {}, (v) => typeof v === "object" && !Array.isArray(v));
  const customOf = (g: CustomGame): ChallengeOptions => customOpts[g.id] ?? { ...DEFAULT_CHALLENGE, rounds: g.defaultRounds, ...g.preset };
  const setCustom = (g: CustomGame, o: ChallengeOptions) => setCustomOpts((m) => ({ ...m, [g.id]: o }));
  // A single game is always open; with several, none until one is chosen.
  const customGame = level ? null : customGames.length === 1 ? customGames[0] : (customGames.find((g) => g.id === customId) ?? null);
  const roundChoices = level ? (neckCat ? neckRounds : level.rounds) : (customGame?.rounds ?? ROUND_CHOICES[kind]);
  const levelRoundCount = level ? (levelRounds[roundsKey] ?? (neckCat ? neckRounds[0] : level.defaultRounds)) : 0;
  // What is actually played. The answer mode (guitar / touch / both) is a global setting (Réglages › Entraînement).
  const play: ChallengeOptions = {
    ...(level && cat ? levelOptions(opts, level, cat, levelRoundCount) : customGame ? customOf(customGame) : opts),
    input: settings.challengeInput,
  };
  const variant = level && cat ? `${level.id}-${cat.id}` : (customGame?.id ?? "custom");
  const sprint = play.sprintSec > 0;

  return {
    tab, setTab, opts, setOpts, mode, setMode, catIdx, setCatIdx, levelRounds, setLevelRounds, sheet, setSheet,
    level, cat, roundsKey, customGames, customId, setCustomId, customOf, setCustom, customGame, roundChoices, levelRoundCount,
    play, variant, sprint,
  };
}
export type FindSetup = ReturnType<typeof useFindSetup>;
