import { type Atividade, EnergyInputError, gastoDiario } from "../src";

describe("gastoDiario", () => {
  it.each<[Atividade, number]>([
    // TMB 1000 × fator
    ["sedentario", 1200],
    ["leve", 1375],
    ["moderado", 1550],
    ["alto", 1725],
    ["muito_alto", 1900],
  ])("%s: 1000 × fator = %p", (atividade, esperado) => {
    expect(gastoDiario(1000, atividade)).toBeCloseTo(esperado, 9);
  });

  it("não arredonda", () => {
    expect(gastoDiario(1420.25, "moderado")).toBeCloseTo(2201.3875, 9); // 1420,25 × 1,55
    expect(gastoDiario(1805, "leve")).toBe(2481.875); // 1805 × 1,375 (exato em binário)
    expect(gastoDiario(926.5, "sedentario")).toBeCloseTo(1111.8, 9); // 926,5 × 1,2
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("tmb %p → EnergyInputError", (tmb) => {
    expect(() => gastoDiario(tmb, "leve")).toThrow(EnergyInputError);
  });

  it("atividade fora do enum → EnergyInputError", () => {
    expect(() => gastoDiario(1000, "atleta" as Atividade)).toThrow(EnergyInputError);
  });
});
