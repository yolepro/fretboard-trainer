// Expo Go n’a pas le moteur audio natif : l’appli ne doit même pas essayer de le charger. Un module qui échoue au
// chargement est signalé par Metro comme une erreur fatale, avant que notre try/catch ne la voie (1.176.1).
let mockInstalled: object | null = null;
const mockLoaded = jest.fn();
const mockPlay = jest.fn();
const mockCreatePlayer = jest.fn((..._args: unknown[]) => ({ volume: 1, play: mockPlay }));
const mockActivate = jest.fn(async (_on: boolean) => {});
const mockInit = jest.fn();
jest.mock("expo-audio", () => ({ createAudioPlayer: (...a: unknown[]) => mockCreatePlayer(...a), setIsAudioActiveAsync: (on: boolean) => mockActivate(on) }));
jest.mock("@/src/audio/sampler", () => ({ initAudio: () => mockInit() }));
jest.mock("react-native", () => ({ Platform: { OS: "ios" }, TurboModuleRegistry: { get: (name: string) => (name === "AudioAPIModule" ? mockInstalled : null) } }));
jest.mock("react-native-audio-api", () => {
  mockLoaded();
  return { AudioManager: { disableSessionManagement: jest.fn() }, AudioContext: class {
    t = 0;
    get currentTime() { return (this.t += 0.01); }
    resume = async () => {};
  } };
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

test("avant de jouer sur iPhone : la session est ouverte, et un lecteur la garde ouverte quand les autres s’arrêtent", async () => {
  mockInstalled = {};
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { awakeEngine } = require("@/src/audio/nativeAudio") as typeof import("@/src/audio/nativeAudio");
  expect(await awakeEngine()).not.toBeNull();
  await awakeEngine();
  expect(mockInit).toHaveBeenCalled();
  expect(mockCreatePlayer).toHaveBeenCalledTimes(1); // un seul, gardé
  expect(mockCreatePlayer.mock.calls[0][1]).toEqual({ keepAudioSessionActive: true });
  expect(mockPlay).toHaveBeenCalledTimes(1);
  expect(mockActivate).toHaveBeenLastCalledWith(true);
});
