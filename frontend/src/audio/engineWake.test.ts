// iPhone : le moteur audio se figeait quand expo-audio coupait la session du téléphone (métronome bloqué sur 1, aucun son).
// Un faux moteur, dont l'horloge n'avance que si la session est active et qu'on lui a demandé de reprendre.
import { engineAwake, watchEngine, type EngineHost } from "@/src/audio/engineWake";

const setup = (o: { dead?: boolean; onlyFresh?: boolean } = {}) => {
  let session = false;
  let now = 0;
  const ctxs: { currentTime: number; running: boolean; resume: () => Promise<void> }[] = [];
  const make = () => {
    const n = ctxs.length;
    const c = {
      currentTime: 0,
      running: false,
      state: "running", // ce que le moteur annonce, même figé
      resume: async () => {
        if (!session || o.dead || (o.onlyFresh && n === 0)) throw new Error("Failed to resume audio context.");
        c.running = true;
      },
    };
    ctxs.push(c);
    return c;
  };
  const host: EngineHost = {
    openSession: jest.fn(async () => void (session = true)),
    renew: jest.fn(() => make() as never),
    sleep: async (ms) => {
      now += ms;
      for (const c of ctxs) if (c.running && session) c.currentTime += ms / 1000;
    },
  };
  /** Un lecteur s'arrête : expo-audio coupe la session, le moteur s'arrête sans le dire. */
  const cut = () => {
    session = false;
    ctxs.forEach((c) => (c.running = false));
  };
  return { host, ctx: make() as never, cut, elapsed: () => now, ctxs };
};

test("la session coupée par un autre lecteur : le moteur est relancé avant de jouer, même s’il se dit « en marche »", async () => {
  const s = setup();
  expect(await engineAwake(s.ctx, s.host)).toBe(s.ctx);
  s.cut();
  expect(await engineAwake(s.ctx, s.host)).toBe(s.ctx);
  expect(s.ctxs[0].running).toBe(true);
});

test("un moteur qui tourne déjà ne fait pas attendre", async () => {
  const s = setup();
  await engineAwake(s.ctx, s.host);
  const before = s.elapsed();
  await engineAwake(s.ctx, s.host);
  expect(s.elapsed() - before).toBeLessThan(50);
});

test("un moteur qu’on ne peut pas relancer est remplacé par un neuf", async () => {
  const s = setup({ onlyFresh: true });
  const got = await engineAwake(s.ctx, s.host);
  expect(got).toBe(s.ctxs[1]);
});

test("un moteur mort est abandonné en moins de deux secondes : les lecteurs habituels prennent le relais", async () => {
  const s = setup({ dead: true });
  expect(await engineAwake(s.ctx, s.host)).toBeNull();
  expect(s.elapsed()).toBeLessThan(2000);
});

test("un moteur dont la reprise ne répond jamais ne bloque pas la lecture", async () => {
  const s = setup();
  s.ctxs[0].resume = () => new Promise(() => {});
  s.host.renew = () => null;
  expect(await engineAwake(s.ctx, s.host)).toBeNull();
});

describe("pendant la lecture", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test("figé une demi-seconde (appel, session coupée) : il est réveillé ; tant qu’il avance, on n’y touche pas ; après la fin, plus rien", () => {
    const ctx = { currentTime: 0 };
    let over = false;
    const wake = jest.fn();
    watchEngine(ctx, () => over, wake);
    for (let i = 0; i < 20; i++) {
      ctx.currentTime += 0.25;
      jest.advanceTimersByTime(250);
    }
    expect(wake).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1000);
    expect(wake).toHaveBeenCalled();
    over = true;
    jest.advanceTimersByTime(250);
    wake.mockClear();
    jest.advanceTimersByTime(5000);
    expect(wake).not.toHaveBeenCalled();
  });
});
