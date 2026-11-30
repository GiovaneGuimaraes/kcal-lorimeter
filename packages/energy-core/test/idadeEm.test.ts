import { EnergyInputError, idadeEm } from "../src";

describe("idadeEm", () => {
  it("conta anos completos comparando (mês, dia)", () => {
    expect(idadeEm("1996-05-10", "2026-05-09")).toBe(29); // véspera do aniversário
    expect(idadeEm("1996-05-10", "2026-05-10")).toBe(30); // no dia
    expect(idadeEm("1996-05-10", "2026-11-29")).toBe(30);
    expect(idadeEm("1996-12-31", "2026-01-01")).toBe(29);
  });

  it("nascido hoje tem 0 anos", () => {
    expect(idadeEm("2026-11-29", "2026-11-29")).toBe(0);
  });

  it("nascido em 29/02 completa anos em 01/03 nos anos não bissextos", () => {
    expect(idadeEm("2008-02-29", "2026-02-28")).toBe(17);
    expect(idadeEm("2008-02-29", "2026-03-01")).toBe(18);
    // Em ano bissexto, completa no próprio 29/02.
    expect(idadeEm("2008-02-29", "2028-02-28")).toBe(19);
    expect(idadeEm("2008-02-29", "2028-02-29")).toBe(20);
  });

  it.each([
    ["2026-02-30", "2026-11-29"],
    ["2025-02-29", "2026-11-29"], // 2025 não é bissexto
    ["2026-13-01", "2026-11-29"],
    ["2026-00-10", "2026-11-29"],
    ["96-05-10", "2026-11-29"],
    ["1996-5-10", "2026-11-29"],
    ["abc", "2026-11-29"],
    ["1996-05-10", "2026-11-31"],
    ["1996-05-10", ""],
  ])("data inválida (%s, %s) → EnergyInputError", (nascimento, hoje) => {
    expect(() => idadeEm(nascimento, hoje)).toThrow(EnergyInputError);
  });

  it("nascimento depois de hoje → EnergyInputError", () => {
    expect(() => idadeEm("2026-11-30", "2026-11-29")).toThrow(EnergyInputError);
  });
});
