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
