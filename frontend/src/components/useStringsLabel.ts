import { tr } from "@/src/i18n";
import { TUNING, pcOf } from "@/src/music/theory";
import { useKeyNames } from "@/src/settings";

/** « Corde de Si », « Cordes de La et Ré »: strings named by their open notes, in the chosen notation (Explorer, Improviser). */
export function useStringsLabel() {
  const openNames = useKeyNames(0); // the open strings: always natural notes, whatever the key
  const one = (s: number) => {
    const n = openNames(pcOf(TUNING[s]));
    return s === 5 ? tr("{n} grave", { n }) : s === 0 ? tr("{n} aigu", { n }) : n;
  };
  return (strings: number[]) => (strings.length === 1 ? tr("Corde de {a}", { a: one(strings[0]) }) : tr("Cordes de {a} et {b}", { a: one(strings[0]), b: one(strings[1]) }));
}
