import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { spacing } from "@/src/theme";

/**
 * Landscape (1.116.5): the content goes up to the iPhone's safe area, with no extra margin inside it (the bands on the
 * sides were 47 + 16 px). For a screen padded by the insets whose body has `paddingHorizontal: spacing.lg`:
 * `availW` = the width the body's content gets, `bodyMargin` = the margins that pull the body out by the extra 16 px.
 */
export function landEdges(width: number, insets: { left: number; right: number }) {
  const l = Math.max(insets.left, spacing.lg);
  const r = Math.max(insets.right, spacing.lg);
  return {
    availW: width - l - r,
    bodyMargin: { marginLeft: l - insets.left - spacing.lg, marginRight: r - insets.right - spacing.lg },
    /** The content's right edge, from the screen's right side (the landscape navigation lines up on it). */
    right: r,
  };
}

/**
 * Landscape (1.117.2): the string spacing of a framed exercise's neck, from the height left under the header (the
 * pills are up there since 1.117): 26 → up to 40 px. `extra`: what the left column shows besides the neck (and its gaps).
 */
export function useLandRowH(extra = 0) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const free = height - insets.top - insets.bottom - 48 - spacing.xs - spacing.sm - 22 - 6 - extra; // header, padding, fret numbers
  return Math.floor(Math.max(26, Math.min(40, free / 6)));
}
