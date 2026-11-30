import { EnergyInputError, type SexoCalculo, tmbMifflin } from "../src";

describe("tmbMifflin", () => {
  it("feminino: 10·70 + 6,25·165 − 5·30 − 161 = 700 + 1031,25 − 150 − 161 = 1420,25", () => {
    expect(tmbMifflin({ pesoKg: 70, alturaCm: 165, idade: 30, sexo: "feminino" })).toBe(1420.25);
  });

  it("masculino: 10·80 + 6,25·180 − 5·25 + 5 = 800 + 1125 − 125 + 5 = 1805", () => {
    expect(tmbMifflin({ pesoKg: 80, alturaCm: 180, idade: 25, sexo: "masculino" })).toBe(1805);
  });

  it("nao_informado usa −78: 700 + 1031,25 − 150 − 78 = 1503,25", () => {
    expect(tmbMifflin({ pesoKg: 70, alturaCm: 165, idade: 30, sexo: "nao_informado" })).toBe(
      1503.25,
    );
  });

  it("não arredonda: 10·45 + 6,25·150 − 5·60 − 161 = 450 + 937,5 − 300 − 161 = 926,5", () => {
    expect(tmbMifflin({ pesoKg: 45, alturaCm: 150, idade: 60, sexo: "feminino" })).toBe(926.5);
  });

  it("pesos extremos 30 e 300 kg sem erro (masc, 170 cm, 30 a)", () => {
    // 300 + 1062,5 − 150 + 5 = 1217,5
    expect(tmbMifflin({ pesoKg: 30, alturaCm: 170, idade: 30, sexo: "masculino" })).toBe(1217.5);
    // 3000 + 1062,5 − 150 + 5 = 3917,5
    expect(tmbMifflin({ pesoKg: 300, alturaCm: 170, idade: 30, sexo: "masculino" })).toBe(3917.5);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("peso %p → EnergyInputError", (pesoKg) => {
    expect(() => tmbMifflin({ pesoKg, alturaCm: 165, idade: 30, sexo: "feminino" })).toThrow(
      EnergyInputError,
    );
  });

  it.each([0, -165, Number.NaN])("altura %p → EnergyInputError", (alturaCm) => {
    expect(() => tmbMifflin({ pesoKg: 70, alturaCm, idade: 30, sexo: "feminino" })).toThrow(
      EnergyInputError,
    );
  });

  it.each([-1, Number.NaN, Number.NEGATIVE_INFINITY])("idade %p → EnergyInputError", (idade) => {
    expect(() => tmbMifflin({ pesoKg: 70, alturaCm: 165, idade, sexo: "feminino" })).toThrow(
      EnergyInputError,
    );
  });

  it("sexo fora do enum → EnergyInputError", () => {
    expect(() =>
      tmbMifflin({ pesoKg: 70, alturaCm: 165, idade: 30, sexo: "outro" as SexoCalculo }),
    ).toThrow(EnergyInputError);
  });
});
