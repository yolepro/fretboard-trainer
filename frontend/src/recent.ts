/**
 * « Reprendre » (E10), the pure part: the exercises opened last, in Explorer, S’exercer and Improviser (FS-87).
 * The storage and the open requests are in resume.ts.
 */
export type RecentTab = "manche" | "doigte" | "improviser";
export type Recent = { tab: RecentTab; id: string; name: string };

const TABS: RecentTab[] = ["manche", "doigte", "improviser"];
export const okRecent = (list: Recent[]) =>
  Array.isArray(list) && list.every((r) => r && TABS.includes(r.tab) && typeof r.id === "string" && typeof r.name === "string");

/** The S'exercer cards that moved: « Impro sur une cadence » to Improviser, the thirds to Gamme par intervalles (1.156). */
const MOVED: Record<string, Recent> = {
  impro: { tab: "improviser", id: "cadence", name: "Sur une cadence" },
  thirds: { tab: "doigte", id: "scale-intervals", name: "Gamme par intervalles" },
  "thirds-h": { tab: "doigte", id: "intervals-h", name: "Gamme par intervalles horizontale" },
};

/** The Explorer cards that are gone: Shell voicings, in favour of Accords à 4 sons (1.162). */
const MOVED_EXPLORER: Record<string, Recent> = {
  shells: { tab: "manche", id: "four", name: "Accords à 4 sons" },
};
const moved = (r: Recent) => (r.tab === "doigte" ? MOVED : r.tab === "manche" ? MOVED_EXPLORER : {});

/** The list as it opens today: a card that moved opens where it is now, once. */
export const liveRecent = (list: Recent[]): Recent[] =>
  list
    .map((r) => (Object.hasOwn(moved(r), r.id) ? moved(r)[r.id] : r))
    .filter((r, i, all) => all.findIndex((x) => x.tab === r.tab && x.id === r.id) === i);

/** The tab's name, under the exercise's (to translate with tr). */
export const tabLabel = (tab: RecentTab) => ({ manche: "Explorer", doigte: "S’exercer", improviser: "Improviser" })[tab];
