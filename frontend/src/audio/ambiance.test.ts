// La musique d'ambiance (FS-121) : quand elle joue, quand elle se tait.
jest.mock("expo-audio", () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn(async () => undefined) }));
jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }));
import { pieceFor, type Ambiance } from "@/src/audio/ambiance";

const menus: Ambiance = { on: true, volume: 0.8, cards: 0, front: true, allowed: true, track: "menus" };

test("dans les menus elle joue ; une carte ouverte, le volume à zéro, l’appli en arrière-plan ou le bouton éteint la font taire", () => {
  expect(pieceFor(menus)).toBe("menus");
  expect(pieceFor({ ...menus, track: "defis" })).toBe("defis"); // l’onglet Défis a son morceau
  for (const change of [{ cards: 1 }, { volume: 0 }, { front: false }, { on: false }, { allowed: false }]) expect([change, pieceFor({ ...menus, ...change })]).toEqual([change, null]);
});
