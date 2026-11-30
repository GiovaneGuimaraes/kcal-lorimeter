import { dividirMacros, EnergyInputError, type Objetivo } from "../src";

describe("dividirMacros", () => {
  it("caso 1 (perder, 1870 kcal, pesoRef 68,0625) → P 123 · G 52 · C 228", () => {
    // P = 1,8 × 68,0625 = 122,51 → 123
    // G = max(0,25 × 1870 / 9 = 51,94; 0,6 × 68,0625 = 40,84) → 52
    // C = (1870 − 4·123 − 9·52) / 4 = (1870 − 492 − 468) / 4 = 910 / 4 = 227,5 → 228 (.5 sobe)
    expect(dividirMacros({ kcal: 1870, pesoRefKg: 68.0625, objetivo: "perder" })).toEqual({
      proteinaG: 123,
      gorduraG: 52,
      carboG: 228,
      carboBaixo: false,
    });
  });

  it("caso 2 (ganhar, 2730 kcal, pesoRef 80) → P 144 · G 76 · C 368", () => {
    // P = 1,8 × 80 = 144
    // G = max(0,25 × 2730 / 9 = 75,83; 48) → 76
    // C = (2730 − 576 − 684) / 4 = 1470 / 4 = 367,5 → 368
    expect(dividirMacros({ kcal: 2730, pesoRefKg: 80, objetivo: "ganhar" })).toEqual({
      proteinaG: 144,
      gorduraG: 76,
      carboG: 368,
      carboBaixo: false,
    });
  });

  it("caso 3 (perder, 1110 kcal, pesoRef 45) → P 81 · G 31 · C 127", () => {
    // P = 1,8 × 45 = 81
    // G = max(0,25 × 1110 / 9 = 30,83; 0,6 × 45 = 27) → 31
    // C = (1110 − 324 − 279) / 4 = 507 / 4 = 126,75 → 127
    expect(dividirMacros({ kcal: 1110, pesoRefKg: 45, objetivo: "perder" })).toEqual({
      proteinaG: 81,
      gorduraG: 31,
      carboG: 127,
      carboBaixo: false,
    });
  });

  it("caso 4 (perder, 2720 kcal, pesoRef 72,25) → P 130 · G 76 · C 379", () => {
    // P = 1,8 × 72,25 = 130,05 → 130 (com o peso real de 120 kg seria 216)
    // G = max(0,25 × 2720 / 9 = 75,56; 0,6 × 72,25 = 43,35) → 76
    // C = (2720 − 520 − 684) / 4 = 1516 / 4 = 379
    expect(dividirMacros({ kcal: 2720, pesoRefKg: 72.25, objetivo: "perder" })).toEqual({
      proteinaG: 130,
      gorduraG: 76,
      carboG: 379,
      carboBaixo: false,
    });
  });

  it.each<Objetivo>(["manter", "acompanhar"])("%s usa 1,6 g/kg", (objetivo) => {
    // P = 1,6 × 70 = 112; G = max(55,56; 42) → 56; C = (2000 − 448 − 504) / 4 = 262
    expect(dividirMacros({ kcal: 2000, pesoRefKg: 70, objetivo })).toEqual({
      proteinaG: 112,
      gorduraG: 56,
      carboG: 262,
      carboBaixo: false,
    });
  });

  it("proteína .5 sobe: 1,6 × 65,3125 = 104,5 → 105", () => {
    expect(dividirMacros({ kcal: 2000, pesoRefKg: 65.3125, objetivo: "manter" }).proteinaG).toBe(
      105,
    );
  });

  it("gordura pelo mínimo de 0,6 g/kg e carbo negativo vira 0", () => {
    // P = 1,8 × 100 = 180; G = max(0,25 × 1200 / 9 = 33,33; 0,6 × 100 = 60) → 60
    // C = (1200 − 720 − 540) / 4 = −15 → 0
    expect(dividirMacros({ kcal: 1200, pesoRefKg: 100, objetivo: "perder" })).toEqual({
      proteinaG: 180,
      gorduraG: 60,
      carboG: 0,
      carboBaixo: true,
    });
  });

  it("carboBaixo: 100 g não é baixo, 99 g é", () => {
    // manter, pesoRef 50: P = 80; G = max(990 × 0,25 / 9 = 27,5; 30) → 30
    // C = (990 − 320 − 270) / 4 = 400 / 4 = 100
    const cem = dividirMacros({ kcal: 990, pesoRefKg: 50, objetivo: "manter" });
    expect(cem.carboG).toBe(100);
    expect(cem.carboBaixo).toBe(false);
    // kcal 986: G = max(27,39; 30) → 30; C = (986 − 320 − 270) / 4 = 396 / 4 = 99
    const noventaENove = dividirMacros({ kcal: 986, pesoRefKg: 50, objetivo: "manter" });
    expect(noventaENove.carboG).toBe(99);
    expect(noventaENove.carboBaixo).toBe(true);
  });

  it.each([
    [0, 70],
    [-1, 70],
    [Number.NaN, 70],
    [2000, 0],
    [2000, Number.POSITIVE_INFINITY],
  ])("(kcal %p, pesoRef %p) → EnergyInputError", (kcal, pesoRefKg) => {
    expect(() => dividirMacros({ kcal, pesoRefKg, objetivo: "manter" })).toThrow(EnergyInputError);
  });
});
