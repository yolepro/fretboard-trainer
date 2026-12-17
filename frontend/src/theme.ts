// Design tokens for FretStudio — dark studio theme and day theme (1.116) (from /app/design_guidelines.json).
// Components import `useTheme()` / `makeStyles` from here. No color literals in components.

import { useMemo, useSyncExternalStore } from "react";
import { Appearance, StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";

export type ColorScheme = "light" | "dark";

const dark = {
  surface: "#101114",
  onSurface: "#F4F4F5",
  surfaceSecondary: "#1C1E24",
  onSurfaceSecondary: "#E4E4E7",
  surfaceTertiary: "#272A31",
  onSurfaceTertiary: "#D4D4D8",
  surfaceInverse: "#FFFFFF",
  onSurfaceInverse: "#101114",
  muted: "#71717A",

  brand: "#F59E0B",
  onBrand: "#101114",
  brandPrimary: "#F59E0B",
  onBrandPrimary: "#101114",
  brandSecondary: "#3B82F6",
  onBrandSecondary: "#FFFFFF",
  brandTertiary: "#2A2015",
  onBrandTertiary: "#FDE68A",

  success: "#10B981",
  onSuccess: "#022C22",
  warning: "#F59E0B",
  onWarning: "#451A03",
  error: "#EF4444",
  onError: "#450A0A",
  info: "#06B6D4",
  onInfo: "#083344",

  border: "#272A31",
  borderStrong: "#3F4350",
  divider: "#1C1E24",

  // Harmonic degrees (strict)
  degreeRoot: "#EF4444",
  onDegreeRoot: "#FFFFFF",
  degree3rd: "#3B82F6",
  onDegree3rd: "#FFFFFF",
  degree5th: "#10B981",
  onDegree5th: "#022C22",
  degree7th: "#F59E0B",
  onDegree7th: "#1A1205",
  degree9th: "#8B5CF6",
  onDegree9th: "#FFFFFF",
  degree11th: "#EC4899",
  onDegree11th: "#FFFFFF",
  degree13th: "#06B6D4",
  onDegree13th: "#083344",
  degreeNeutral: "#52525B",
  onDegreeNeutral: "#E4E4E7",
  degreeUniform: "#D4D4D8",
  onDegreeUniform: "#101114",
  boxHighlight: "#3A2E1C",

  // Fretboard
  fretboardWood: "#1A1715",
  fretboardWoodAlt: "#211C19",
  fretWire: "#52525B",
  fretMarker: "#9A6B43", // brown inlays: distinct from the (light grey / colored) notes
  fretMarkerText: "#C79A6B", // lighter brown so the marked fret numbers stay readable
  nut: "#D6D3D1",
  stringPlain: "#C4C4CC",
  stringWound: "#B08D57",

  // Glass & scrims
  glass: "rgba(28,30,36,0.78)",
  scrimTop: "rgba(16,17,20,0.55)",
  scrimBottom: "#101114",
  pulse: "rgba(245,158,11,0.25)",

  // 1.116 — tokens for what used to be written in the components (so the day theme can change them too)
  /** The amber used as text or icon (on a light background the button amber is too pale to read). */
  brandText: "#F59E0B",
  /** Secondary text, brighter than `muted`. */
  textSecondary: "#A1A1AA",
  /** Panels laid over the studio photo. */
  panel: "rgba(28,30,36,0.80)",
  /** Selected step / chip: amber tint, its border, and a light amber wash. */
  amberTint: "#2A2215",
  amberTintBorder: "#5C4518",
  amberWash: "rgba(245,158,11,0.16)",
  blueTint: "#16233A",
  blueText: "#93C5FD",
  teal: "#2DD4BF",
  tealTint: "#0E2A27",
  violet: "#A78BFA",
  /** Fretboard: the next chord's notes, the note played now, the notes to avoid, a muted string. */
  next: "#FFB020",
  nextText: "#FFB020",
  active: "#F58A07",
  avoid: "#E5484D",
  avoidTint: "rgba(229,72,77,0.15)",
  avoidText: "#FF8A8D",
  mutedMark: "#F87171",
  ghostFill: "rgba(244,244,245,0.22)",
  ghostBorder: "rgba(244,244,245,0.5)",
  /** Right / wrong messages. */
  goodText: "#34D399",
  goodTint: "#06281D",
  badText: "#F97316",
  badTint: "#2A1203",
  /** Round buttons laid on the neck (arrows). */
  floatBtn: "rgba(16,17,20,0.78)",
  floatBtnSoft: "rgba(16,17,20,0.72)",
  onFloatBtn: "#FFFFFF",
  scrollFade: "rgba(16,17,20,0.25)",
  scrollHint: "rgba(16,17,20,0.55)",
  backdrop: "rgba(0,0,0,0.6)",
  backdropSoft: "rgba(10,11,14,0.30)",
  openShade: "rgba(0,0,0,0.35)",
  ghostCell: "rgba(16,17,20,0.6)",
  overlay: "rgba(16,17,20,0.92)",
  tourDim: "rgba(8,9,11,0.74)",
  /** Text drawn on `tourDim`. */
  onTourDim: "#F4F4F5",
  onTourDimSoft: "#D4D4D8",
  onTourDimMuted: "#A1A1AA",
  faint: "rgba(255,255,255,0.02)",
  switchThumb: "#F4F4F5",
  /** The selected tab of a segmented control. */
  tabOn: "#2A2015",
  onTabOn: "#FDE68A",
  /** Explorer › Harmonie: tonic, subdominant, dominant. */
  fnT: "#2DD4BF",
  fnTBg: "#0E2A27",
  fnSD: "#A78BFA",
  fnSDBg: "#221B38",
  fnD: "#FB923C",
  fnDBg: "#2E1A0C",
};

export type ThemeColors = typeof dark;

// 1.116 — the day theme (« papier et érable »): warm off-white, maple neck, the same cues in deeper shades.
const light: ThemeColors = {
  surface: "#F7F5F0",
  onSurface: "#18181B",
  surfaceSecondary: "#FFFFFF",
  onSurfaceSecondary: "#27272A",
  surfaceTertiary: "#ECE8E1",
  onSurfaceTertiary: "#3F3F46",
  surfaceInverse: "#18181B",
  onSurfaceInverse: "#F7F5F0",
  muted: "#63636B",

  brand: "#F59E0B",
  onBrand: "#18181B",
  brandPrimary: "#F59E0B",
  onBrandPrimary: "#18181B",
  brandSecondary: "#2563EB",
  onBrandSecondary: "#FFFFFF",
  brandTertiary: "#F6EEDC",
  onBrandTertiary: "#6B4F24",

  success: "#047857",
  onSuccess: "#FFFFFF",
  warning: "#D97706",
  onWarning: "#FFFFFF",
  error: "#DC2626",
  onError: "#FFFFFF",
  info: "#0891B2",
  onInfo: "#FFFFFF",

  border: "#E4E0D8",
  borderStrong: "#CFC9BE",
  divider: "#ECE8E1",

  degreeRoot: "#DC2626",
  onDegreeRoot: "#FFFFFF",
  degree3rd: "#2563EB",
  onDegree3rd: "#FFFFFF",
  degree5th: "#059669",
  onDegree5th: "#FFFFFF",
  degree7th: "#D97706",
  onDegree7th: "#FFFFFF",
  degree9th: "#7C3AED",
  onDegree9th: "#FFFFFF",
  degree11th: "#DB2777",
  onDegree11th: "#FFFFFF",
  degree13th: "#0891B2",
  onDegree13th: "#FFFFFF",
  degreeNeutral: "#A1A1AA",
  onDegreeNeutral: "#18181B",
  degreeUniform: "#3F3F46",
  onDegreeUniform: "#FFFFFF",
  boxHighlight: "#F6D9A8",

  fretboardWood: "#F5ECDD",
  fretboardWoodAlt: "#EFE3CF",
  fretWire: "#A39A8E",
  fretMarker: "#7A5F45",
  fretMarkerText: "#7A5F45",
  nut: "#BDB3A4",
  stringPlain: "#5E5E66",
  stringWound: "#8A6A3A",

  glass: "rgba(255,252,246,0.85)",
  scrimTop: "rgba(247,245,240,0.35)",
  scrimBottom: "#F7F5F0",
  pulse: "rgba(217,119,6,0.22)",

  brandText: "#B45309",
  textSecondary: "#52525B",
  panel: "rgba(255,252,246,0.88)",
  amberTint: "#FBEBCB",
  amberTintBorder: "#E8C98A",
  amberWash: "rgba(217,119,6,0.14)",
  blueTint: "#DCE7FB",
  blueText: "#1D4ED8",
  teal: "#0D9488",
  tealTint: "#D5F2EE",
  violet: "#7C3AED",
  next: "#EA7A00",
  nextText: "#B45309",
  active: "#EA580C",
  avoid: "#C2262B",
  avoidTint: "rgba(194,38,43,0.10)",
  avoidText: "#B91C1C",
  mutedMark: "#DC2626",
  ghostFill: "rgba(24,24,27,0.10)",
  ghostBorder: "rgba(24,24,27,0.35)",
  goodText: "#047857",
  goodTint: "#D6F3E6",
  badText: "#C2410C",
  badTint: "#FDE6D3",
  floatBtn: "rgba(255,252,246,0.92)",
  floatBtnSoft: "rgba(255,252,246,0.85)",
  onFloatBtn: "#18181B",
  scrollFade: "rgba(247,245,240,0.4)",
  scrollHint: "rgba(255,252,246,0.9)",
  backdrop: "rgba(24,24,27,0.45)",
  backdropSoft: "rgba(24,24,27,0.25)",
  openShade: "rgba(24,24,27,0.06)",
  ghostCell: "rgba(247,245,240,0.65)",
  overlay: "rgba(247,245,240,0.95)",
  tourDim: "rgba(24,24,27,0.62)",
  onTourDim: "#FFFFFF",
  onTourDimSoft: "#F4F4F5",
  onTourDimMuted: "#E4E4E7",
  faint: "rgba(24,24,27,0.02)",
  switchThumb: "#FFFFFF",
  tabOn: "#F59E0B",
  onTabOn: "#18181B",
  fnT: "#0D9488",
  fnTBg: "#D5F2EE",
  fnSD: "#7C3AED",
  fnSDBg: "#EBE4FB",
  fnD: "#C2410C",
  fnDBg: "#FCE5D4",
};

export const defaultScheme = "dark" satisfies ColorScheme;

export const themes: { light: ThemeColors; dark: ThemeColors } = { light, dark };

/** Réglages › Thème: dark (default), day, or the phone's setting. */
export type ThemeMode = "dark" | "light" | "system";

// The chosen theme (Réglages › Thème), null: the phone's / browser's setting. Kept here too: on the web
// Appearance.setColorScheme does nothing and useColorScheme only reports the browser's setting (1.118).
let chosen: ColorScheme | null = defaultScheme;
const listeners = new Set<() => void>();

export function setColorScheme(scheme: ColorScheme | null) {
  chosen = scheme;
  Appearance.setColorScheme?.(scheme ?? "unspecified");
  listeners.forEach((l) => l());
}

setColorScheme?.(defaultScheme);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getChosen = () => chosen;

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  const system = useColorScheme();
  const picked = useSyncExternalStore(subscribe, getChosen, getChosen);
  const scheme: ColorScheme = picked ?? ((system === "light" || system === "dark") && themes[system] ? system : defaultScheme);
  return { scheme, colors: themes[scheme] ?? dark };
}

// React Native 0.88 no longer exports StyleSheet.NamedStyles: the same shape, here.
type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

export function makeStyles<T extends NamedStyles<T>>(factory: (colors: ThemeColors) => T): () => T {
  return function useStyles(): T {
    const { colors } = useTheme();
    return useMemo(() => StyleSheet.create(factory(colors)), [colors]);
  };
}

export const fonts = { display: "SpaceGrotesk", text: "DMSans" };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { sm: 6, md: 12, lg: 20, pill: 999 };
