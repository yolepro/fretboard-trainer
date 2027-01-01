// Expo Go n’a pas le moteur audio natif : l’appli ne doit même pas essayer de le charger. Un module qui échoue au
// chargement est signalé par Metro comme une erreur fatale, avant que notre try/catch ne la voie (1.176.1).
let mockInstalled: object | null = null;
const mockLoaded = jest.fn();
jest.mock("react-native", () => ({ Platform: { OS: "ios" }, TurboModuleRegistry: { get: (name: string) => (name === "AudioAPIModule" ? mockInstalled : null) } }));
jest.mock("react-native-audio-api", () => {
  mockLoaded();
  return { AudioManager: { disableSessionManagement: jest.fn() }, AudioContext: class {} };
});

const open = () => {
  jest.resetModules();
  mockLoaded.mockClear();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require("@/src/audio/nativeAudio") as typeof import("@/src/audio/nativeAudio")).nativeAudioContext();
};

test("dans Expo Go, le moteur absent n’est jamais chargé : les lecteurs habituels jouent, sans message d’erreur", () => {
  mockInstalled = null;
  expect(open()).toBeNull();
  expect(mockLoaded).not.toHaveBeenCalled();
});

test("dans une version compilée, le moteur présent est bien utilisé", () => {
  mockInstalled = {};
  expect(open()).not.toBeNull();
  expect(mockLoaded).toHaveBeenCalledTimes(1);
});
