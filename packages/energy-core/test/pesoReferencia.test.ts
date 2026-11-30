import { EnergyInputError, pesoReferencia } from "../src";

describe("pesoReferencia", () => {
  it("IMC acima de 25 é limitado: 25 × 1,65² = 25 × 2,7225 = 68,0625 < 70", () => {
    expect(pesoReferencia(70, 165)).toBeCloseTo(68.0625, 10);
  });

  it("IMC alto: 25 × 1,70² = 25 × 2,89 = 72,25 < 120", () => {
    expect(pesoReferencia(120, 170)).toBeCloseTo(72.25, 10);
  });

  it("IMC ≤ 25 usa o próprio peso: 80 < 25 × 1,80² = 81", () => {
    expect(pesoReferencia(80, 180)).toBe(80);
    expect(pesoReferencia(45, 150)).toBe(45); // teto 56,25
  });

  it.each([
    [0, 170],
    [70, 0],
    [Number.NaN, 170],
    [70, Number.POSITIVE_INFINITY],
    [-70, 170],
  ])("(%p, %p) → EnergyInputError", (peso, altura) => {
    expect(() => pesoReferencia(peso, altura)).toThrow(EnergyInputError);
  });
});
