import { bestRecord, mergeThirds } from "./records";

describe("Meilleurs tempos : les tierces rejoignent Gamme par intervalles", () => {
  test("un tempo tenu sur l’ancienne carte Gamme par tierces reste, sous Tierces", () => {
    expect(mergeThirds({ "thirds|0|n": 96, "thirds-h|7|s": 80, "scale|0|n": 120 })).toEqual({ "scale-intervals|0|n|thirds": 96, "intervals-h|7|s|thirds": 80, "scale|0|n": 120 });
  });
  test("s’il existe déjà un tempo dans la nouvelle carte, le plus rapide reste", () => {
    expect(mergeThirds({ "thirds|0|n": 96, "scale-intervals|0|n|thirds": 104 })).toEqual({ "scale-intervals|0|n|thirds": 104 });
    expect(mergeThirds({ "thirds|0|n": 96, "scale-intervals|0|n|thirds": 72 })).toEqual({ "scale-intervals|0|n|thirds": 96 });
  });
  test("Accueil : le meilleur tempo de la carte, tous intervalles confondus ; sinon celui du mode lent", () => {
    const r = { "scale|0|n": 120, "scale-intervals|0|n|thirds": 96, "scale-intervals|0|n|sixths": 88, "intervals-h|0|s|octaves": 60 };
    expect(bestRecord(r, "scale", 0)).toBe(120);
    expect(bestRecord(r, "scale-intervals", 0)).toBe(96);
    expect(bestRecord(r, "intervals-h", 0)).toBe(60);
    expect(bestRecord(r, "scale", 5)).toBeNull();
  });
});
