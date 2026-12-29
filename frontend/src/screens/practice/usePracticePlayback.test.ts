// Pendant la lecture, le manche ne doit redessiner que les cases qui changent : sa fonction de toucher reste la même.
import { act, renderHook } from "@testing-library/react-native";

import { usePracticePlayback } from "./usePracticePlayback";
import type { PathStep } from "@/src/music/theory";

const played: number[] = [];
jest.mock("@/src/audio/sampler", () => ({ initAudio: jest.fn(), preloadClicks: jest.fn(), preloadNotes: jest.fn(), playClick: jest.fn(), playNote: (m: number) => mockPlayed(m) }));
const mockPlayed = (m: number) => played.push(m);
jest.mock("@/src/audio/render", () => ({ renderedPlayback: false, prerender: jest.fn(), playRendered: jest.fn() }));
jest.mock("@/src/keepAwake", () => ({ useKeepAwakeWhile: jest.fn() }));

const sequence = [0, 2, 3, 5].map((fret) => ({ midi: 40 + fret, loc: { string: 0, fret } })) as unknown as PathStep[];
const options = {
  sequence, bpm: 80, maxBpm: 200, slow: false, pulse: { barPulses: 4, notesPerPulse: 2 }, countBeats: 4, countOffset: 0, loop: true, metronome: false,
  speedOn: false, speedStep: 4, volume: 1, soundOnTap: true, recordKey: null, setRecords: jest.fn(), commitBpm: jest.fn(),
};

test("note après note, le manche garde la même fonction de toucher, et elle agit toujours sur l’état du moment", async () => {
  const { result } = await renderHook(() => usePracticePlayback(options));
  const press = result.current.onNotePress;
  await act(async () => result.current.tapNote(2));
  expect(result.current.stepIdx).toBe(2);
  expect(result.current.onNotePress).toBe(press);
  await act(async () => press(41, 0, 5)); // une note de l’exercice : la lecture repartira de là
  expect(result.current.stepIdx).toBe(3);
  await act(async () => press(64, 5, 0)); // hors de l’exercice : seulement allumée et entendue
  expect(result.current.active).toEqual({ midi: 64, string: 5, fret: 0 });
  expect(played[played.length - 1]).toBe(64);
});
