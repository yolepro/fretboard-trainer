// S'exercer : les réglages d'un exercice. Ils vivent au niveau de l'onglet (pas de l'écran d'exercice), pour rester
// les mêmes quand on revient à la bibliothèque puis à un exercice (jeu de cordes, schéma d'arpège, motif perso…).
import { useCallback, useEffect, useMemo, useState } from "react";

import { PRESETS, type ExercisePreset } from "@/src/library/exercises";
import type { ArpTypeId, TriadId } from "@/src/music/arpeggios";
import { BROKEN_PATTERNS, exerciseAllowed, fittingExercise, intervalScale, isInterval, type ExerciseId, type Extent, type IntervalId } from "@/src/music/exercises";
import { NECK_ROUTES, passageScale } from "@/src/music/passages";
import { brokenMotif, type PassageMode, type PracticeSubject } from "@/src/music/practicePlan";
import { SCALES } from "@/src/music/theory";
import { BERTHA_FORMS, type BerthaForm } from "@/src/music/bertha";
import { enclosureScales } from "@/src/music/enclosures";
import { ZIGZAG_COUNTS } from "@/src/music/zigzag";
import type { PairStyle } from "@/src/music/triadPairs";
import { useSharedScale } from "@/src/playPrefs";
import { SHARED, okPc, usePref } from "@/src/prefs";

export function usePracticeSettings() {
  const [presetId, setPresetId] = useState<string | null>(null);
  const preset = PRESETS.find((x) => x.id === presetId);
  const [keptPc, keepPc] = usePref<number>(SHARED, "key", 0, okPc);
  const [keptScale, keepScale] = useSharedScale(); // 1.121: one scale for the whole app
  // Gamme par intervalles: three scales only, D dorian plays as C major. The app keeps D dorian until something is chosen
  // here — then the key and the scale go together (G from C major is G major, not G dorian).
  const gaps = !!preset?.gaps;
  const majorOnly = preset?.subject === "passages" || preset?.subject === "bertha"; // Trouver les passages: the major scale (its modes have the same passages)
  // Enclosures: seven notes; on another scale kept by the app, the major scale of the same key.
  const sevenOnly = preset?.subject === "enclosures" && !enclosureScales().includes(keptScale);
  const { rootPc, scaleId } = useMemo(() => (sevenOnly ? { rootPc: keptPc, scaleId: "major" } : majorOnly ? { rootPc: passageScale(keptPc, keptScale), scaleId: "major" } : gaps ? intervalScale(keptPc, keptScale) : { rootPc: keptPc, scaleId: keptScale }), [gaps, majorOnly, sevenOnly, keptPc, keptScale]);
  const setRootPc = useCallback(
    (pc: number) => {
      keepScale(scaleId);
      keepPc(pc);
    },
    [keepPc, keepScale, scaleId],
  );
  const setScaleId = useCallback(
    (id: string) => {
      keepPc(rootPc);
      keepScale(id);
    },
    [keepPc, keepScale, rootPc],
  );
  const formula = useMemo(() => SCALES.find((s) => s.id === scaleId)!, [scaleId]);

  const [position, setPosition] = useState(0);
  const [variants, setVariants] = useState<number[]>([]);
  const [exerciseId, setExerciseId] = useState<ExerciseId>("scale");
  const [gap, setGap] = usePref<IntervalId>("practice", "gap", "thirds", isInterval); // Gamme par intervalles
  // Intervalles: the interval, in half steps, and the fret of the hand.
  const [interval, setInterval] = usePref<number>("practice", "intervalSemis", 5, (n) => Number.isInteger(n) && n >= 1 && n <= 12);
  const [intervalFret, setIntervalFret] = useState(5);
  // Trouver les passages: the exercise, and the pair of positions (routeKey).
  const [passage, setPassage] = usePref<PassageMode>("practice", "passage", "pair", (m) => m === "pair" || NECK_ROUTES.some((r) => r.id === m));
  const [passageFrom, setPassageFrom] = useState(0);
  // Gamme en zigzag: the first position (placeKey), and how many positions (0: the whole neck).
  const [zigzagFrom, setZigzagFrom] = useState(0);
  const [zigzagCount, setZigzagCount] = usePref<number>("practice", "zigzagCount", 0, (n) => ZIGZAG_COUNTS.includes(n));
  const [berthaForm, setBerthaForm] = usePref<BerthaForm>("practice", "bertha", "dominant", (f) => BERTHA_FORMS.some((x) => x.id === f));
  const [startOnRoot, setStartOnRoot] = useState(false);
  // Gammes brisées: two cards (motifs of 3 and of 4 notes); the motif is one of BROKEN_PATTERNS of that size, or
  // « custom », built in the exercise sheet (as many notes as the card's size).
  const [brokenId, setBrokenId] = useState("p3");
  const [brokenSize, setBrokenSize] = useState<3 | 4>(3);
  const [customs, setCustoms] = useState<Record<3 | 4, number[]>>({ 3: [], 4: [] }); // empty until the player types one
  const [draft, setDraft] = useState<number[] | null>(null); // a custom motif being typed (not full yet)
  const custom = customs[brokenSize];
  const [horizontal, setHorizontal] = useState(false);
  const [setIdx, setSetIdx] = useState(0);
  // Horizontal: number of strings a group is spread over (null = one note per string).
  const [stringCount, setStringCount] = useState<number | null>(null);
  const [extent, setExtent] = useState<Extent>("octave");
  // Subject of the exercises: scales (with the exercises above), the 4-note arpeggio shapes, or the triad pairs.
  const [subject, setSubject] = useState<PracticeSubject>("scale");
  const brokenOffsets = useMemo(() => brokenMotif({ subject, exerciseId, brokenId, brokenSize, custom }), [subject, exerciseId, brokenId, brokenSize, custom]);
  const arp = subject === "arp";
  const pairs = subject === "pairs";
  const [pairStyle, setPairStyle] = useState<PairStyle>("up");
  const [arpType, setArpType] = useState<ArpTypeId>("maj7");
  const [arpShape, setArpShape] = useState(0);
  const [arpVariant, setArpVariant] = useState(0);
  const [chainFrom, setChainFrom] = useState<number | null>(null); // Enchaînement d’arpèges: the line (chainKey)
  // Horizontal arpeggios: the lines across the neck, or the triad on pairs of strings.
  const [triadFrom, setTriadFrom] = useState<number | null>(1); // Triade en octaves: from the root, its first shape
  const [arpKind, setArpKind] = useState<"shapes" | "twoStrings">("shapes");
  const [arpTriad, setArpTriad] = useState<TriadId>("maj");

  // The card's own exercise, or what replaces it on a scale it doesn't fit (triads on a pentatonic…): it comes back with a
  // scale that allows it, so the screen and the card opened agree again (1.120.1; along the neck too since 1.153).
  const own = gaps ? gap : preset?.exerciseId;
  useEffect(() => {
    if (subject !== "scale") return;
    const next = fittingExercise(own ?? exerciseId, formula, horizontal);
    if (next !== exerciseId) setExerciseId(next);
  }, [subject, own, exerciseId, formula, horizontal]);
  // Horizontal mode: needs groups of 2+ notes (no single-note scale) and a 7-note or pentatonic scale (no special scale).
  const horizontalOk = !pairs && (arp || own === "string" || (!formula.special && exerciseId !== "broken")); // broken scales: in a position only
  useEffect(() => {
    const want = !!preset?.horizontal && horizontalOk; // back along the neck with a scale that allows it
    if (horizontal !== want) setHorizontal(want);
  }, [horizontal, horizontalOk, preset]);
  // Lowest strings by default whenever the exercise (so the group size) changes; Gamme par intervalles is one exercise:
  // from fourths to sixths the low string stays.
  const stringsOf = gaps ? "gaps" : exerciseId;
  useEffect(() => {
    setSetIdx(0);
  }, [stringsOf]);
  useEffect(() => {
    setArpVariant(0);
  }, [arpType, rootPc, horizontal]);

  /** A card of the library: the exercise is set for it (the modes, guide tones… have their own screens). */
  const applyPreset = (p: ExercisePreset) => {
    setPresetId(p.id);
    if (p.subject === "modes" || p.subject === "guides" || p.subject === "shells") return;
    setSubject(p.subject);
    const wanted = p.gaps ? gap : p.exerciseId;
    if (wanted) setExerciseId(wanted);
    // 1.120.1: a card whose exercise does not fit the scale kept (triads on a half-whole scale…) opens on the major
    // scale of the same key, instead of quietly showing the plain scale.
    if (wanted && !p.gaps && !exerciseAllowed(wanted, formula)) setScaleId("major");
    if (p.pattern) {
      setBrokenId(p.pattern);
      setBrokenSize((BROKEN_PATTERNS.find((b) => b.id === p.pattern)?.offsets.length ?? 3) === 4 ? 4 : 3);
      setDraft(null);
    }
    setHorizontal(p.horizontal);
    if (p.arpKind) setArpKind(p.arpKind);
  };

  return {
    rootPc, setRootPc, scaleId, setScaleId, formula,
    position, setPosition, variants, setVariants, exerciseId, gaps, gap, setGap, interval, setInterval, intervalFret, setIntervalFret, passage, setPassage, passageFrom, setPassageFrom, zigzagFrom, setZigzagFrom, zigzagCount, setZigzagCount, berthaForm, setBerthaForm, startOnRoot, setStartOnRoot,
    brokenId, setBrokenId, brokenSize, customs, setCustoms, draft, setDraft, custom, brokenOffsets,
    horizontal, setIdx, setSetIdx, stringCount, setStringCount, extent, setExtent,
    subject, arp, pairs, presetId, pairStyle, setPairStyle,
    arpType, setArpType, arpShape, setArpShape, arpVariant, setArpVariant, chainFrom, setChainFrom, triadFrom, setTriadFrom, arpKind, arpTriad, setArpTriad,
    applyPreset,
  };
}
export type PracticeSettings = ReturnType<typeof usePracticeSettings>;
