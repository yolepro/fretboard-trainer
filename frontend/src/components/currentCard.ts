import type { ThemeColors } from "@/src/theme";

/** The card just left (or open) in the lists of Explorer, S’exercer, Improviser and Défis: one look, for it alone (FS-105). */
export const currentCard = (c: ThemeColors) => ({ borderColor: c.brandPrimary, backgroundColor: c.amberTint });
