// FS-97 : la grille boucle sans coupure. Le son d'un tour boucle de lui-même ; ce qui est joué note à note (la guitare
// sur le web) est programmé un tour à l'avance ; un départ au milieu de la grille est une intro jouée une fois.
import { heardPosition, loopTick, nextLead, relayAim, type LoopState } from "@/src/audio/loop";

const run = (positions: number[], introMs: number, loopMs: number, ahead = 1500) => {
  let s: LoopState = { pass: 0, last: 0, scheduled: 0 };
  const due: [number, number][] = []; // [position, dans combien de ms]
  for (const pos of positions) {
    const r = loopTick(s, pos, introMs, loopMs, ahead);
    s = r.state;
    if (r.scheduleIn !== undefined) due.push([pos, r.scheduleIn]);
  }
  return { s, due };
};

describe("Le tour suivant, programmé à l’avance (FS-97)", () => {
  test("une grille de 8 s : le tour 2 est programmé 1,5 s avant la fin du tour 1, une seule fois", () => {
    const { due } = run([0, 3000, 6400, 6500, 6600, 7900], 0, 8000);
    expect(due).toEqual([[6500, 1500]]);
  });

  test("à chaque reprise (la position revient à 0), le tour d’après est programmé à son tour", () => {
    const { s, due } = run([6600, 7950, 100, 3000, 6600, 7000, 200, 6700], 0, 8000);
    expect(due.map(([p]) => p)).toEqual([6600, 6600, 6700]);
    expect(s.pass).toBe(2);
  });

  test("avec une intro (décompte ou départ au milieu) : rien pendant l’intro, puis la boucle compte depuis sa fin", () => {
    const { due } = run([0, 2000, 3900, 4000, 9000, 10600], 4000, 8000);
    expect(due).toEqual([[10600, 1400]]); // 4 000 + 8 000 = 12 000 : 1 400 ms avant
  });

  test("une boucle très courte (une cadence rapide, 2 s) : programmée à mi-tour", () => {
    const { due } = run([500, 1000, 1100], 0, 2000);
    expect(due).toEqual([[1000, 1000]]);
  });
});

describe("Où en est-on : le départ au milieu, puis la grille entière", () => {
  const o = { preMs: 2000, introMs: 6000, beatMs: 500, partFrom: 5 };
  test("pendant le décompte : rien ; puis les temps comptent depuis l’accord de départ", () => {
    expect(heardPosition(1000, o)).toEqual({ from: 5, beat: -2 });
    expect(heardPosition(3000, o)).toEqual({ from: 5, beat: 2 });
  });
  test("après l’intro : la grille depuis le début (accord 0)", () => {
    expect(heardPosition(6000, o)).toEqual({ from: 0, beat: 0 });
    expect(heardPosition(7250, o)).toEqual({ from: 0, beat: 2.5 });
  });
  test("sans départ au milieu : un seul repère, après le décompte", () => {
    expect(heardPosition(3000, { preMs: 2000, introMs: 2000, beatMs: 500, partFrom: 0 })).toEqual({ from: 0, beat: 2 });
  });
});

describe("Sur téléphone : deux lecteurs qui se relaient, jamais la boucle du lecteur (elle laisse un blanc)", () => {
  test("loin de la fin : on regarde de nouveau 500 ms avant ; tout près : le lecteur suivant part, en avance de son temps de démarrage", () => {
    expect(relayAim(10000, 40)).toEqual({ lookAgainIn: 9500 });
    expect(relayAim(450, 40)).toEqual({ startIn: 410 });
    expect(relayAim(20, 40)).toEqual({ startIn: 0 });
  });
  test("le temps de démarrage est mesuré à chaque relais et lissé (jamais au-delà de 200 ms)", () => {
    expect(nextLead(40, 80)).toBe(60);
    expect(nextLead(40, 1000)).toBe(120);
    expect(nextLead(40, -30)).toBe(20);
  });
});
