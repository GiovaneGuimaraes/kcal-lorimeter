import { EnergyInputError, kcalAlvo, type Objetivo, type Ritmo } from "../src";

// Caso 1: fem, TMB 1420,25, gasto 2201,3875; piso = max(1420,25; 1200) = 1420,25.
const CASO1 = { gasto: 2201.3875, tmb: 1420.25, sexo: "feminino" as const };
// Caso 2: masc, TMB 1805, gasto 2481,875; piso = max(1805; 1500) = 1805.
const CASO2 = { gasto: 2481.875, tmb: 1805, sexo: "masculino" as const };

describe("kcalAlvo — perder", () => {
  it("padrão −15%: 2201,3875 × 0,85 = 1871,18 → 1870", () => {
    expect(kcalAlvo({ ...CASO1, objetivo: "perder", ritmo: "padrao" })).toEqual({
      kcal: 1870,
      ajustePct: -15,
      pisoKcal: 1420.25,
      pisoAplicado: false,
      semDeficitSeguro: false,
    });
  });

  it("ritmo ausente ou nulo = padrão", () => {
    expect(kcalAlvo({ ...CASO1, objetivo: "perder" }).kcal).toBe(1870);
    expect(kcalAlvo({ ...CASO1, objetivo: "perder", ritmo: null }).ajustePct).toBe(-15);
  });

  it("lento −10%: 2201,3875 × 0,9 = 1981,25 → 1980", () => {
    const r = kcalAlvo({ ...CASO1, objetivo: "perder", ritmo: "lento" });
    expect(r.kcal).toBe(1980);
    expect(r.ajustePct).toBe(-10);
  });

  it("rápido −20%: 2201,3875 × 0,8 = 1761,11 → 1760", () => {
    const r = kcalAlvo({ ...CASO1, objetivo: "perder", ritmo: "rapido" });
    expect(r.kcal).toBe(1760);
    expect(r.ajustePct).toBe(-20);
  });

  it("sem déficit seguro: piso 1200 ≥ gasto 1111,8 → kcal = gasto → 1110, ajuste 0", () => {
    expect(
      kcalAlvo({
        gasto: 1111.8,
        tmb: 926.5,
        sexo: "feminino",
        objetivo: "perder",
        ritmo: "rapido",
      }),
    ).toEqual({
      kcal: 1110,
      ajustePct: 0,
      pisoKcal: 1200,
      pisoAplicado: false,
      semDeficitSeguro: true,
    });
  });

  it("piso igual ao gasto também é sem déficit seguro", () => {
    const r = kcalAlvo({ gasto: 1200, tmb: 900, sexo: "feminino", objetivo: "perder" });
    expect(r.semDeficitSeguro).toBe(true);
    expect(r.kcal).toBe(1200);
  });

  it("piso aplicado: masc, gasto 1746, rápido → bruto 1396,8 < piso 1500 < gasto → 1500", () => {
    // masc 30 a, 160 cm, 60 kg: TMB 600 + 1000 − 150 + 5 = 1455; sedentário 1455 × 1,2 = 1746.
    expect(
      kcalAlvo({ gasto: 1746, tmb: 1455, sexo: "masculino", objetivo: "perder", ritmo: "rapido" }),
    ).toEqual({
      kcal: 1500,
      ajustePct: -20,
      pisoKcal: 1500,
      pisoAplicado: true,
      semDeficitSeguro: false,
    });
  });

  it("nao_informado tem piso absoluto 1350: 1600 × 0,8 = 1280 < 1350 → 1350", () => {
    const r = kcalAlvo({
      gasto: 1600,
      tmb: 1000,
      sexo: "nao_informado",
      objetivo: "perder",
      ritmo: "rapido",
    });
    expect(r.pisoKcal).toBe(1350);
    expect(r.kcal).toBe(1350);
    expect(r.pisoAplicado).toBe(true);
  });

  it("o piso é a TMB quando ela passa do piso absoluto", () => {
    // fem TMB 1420,25 > 1200
    expect(kcalAlvo({ ...CASO1, objetivo: "perder" }).pisoKcal).toBe(1420.25);
  });
});

describe("kcalAlvo — ganhar", () => {
  it("padrão +10%: 2481,875 × 1,1 = 2730,06 → 2730", () => {
    expect(kcalAlvo({ ...CASO2, objetivo: "ganhar", ritmo: "padrao" })).toEqual({
      kcal: 2730,
      ajustePct: 10,
      pisoKcal: 1805,
      pisoAplicado: false,
      semDeficitSeguro: false,
    });
  });

  it("lento +5%: 2481,875 × 1,05 = 2605,97 → 2610", () => {
    const r = kcalAlvo({ ...CASO2, objetivo: "ganhar", ritmo: "lento" });
    expect(r.kcal).toBe(2610);
    expect(r.ajustePct).toBe(5);
  });

  it("rápido (ritmo antigo salvo) é tratado como padrão: +10% → 2730", () => {
    const r = kcalAlvo({ ...CASO2, objetivo: "ganhar", ritmo: "rapido" });
    expect(r.kcal).toBe(2730);
    expect(r.ajustePct).toBe(10);
  });
});

describe("kcalAlvo — manter e acompanhar", () => {
  it.each<Objetivo>(["manter", "acompanhar"])(
    "%s: ajuste 0 e ritmo ignorado → 2201,3875 → 2200",
    (objetivo) => {
      for (const ritmo of [undefined, "lento", "padrao", "rapido"] as const) {
        const r = kcalAlvo({ ...CASO1, objetivo, ritmo });
        expect(r.kcal).toBe(2200);
        expect(r.ajustePct).toBe(0);
        expect(r.semDeficitSeguro).toBe(false);
      }
    },
  );

  it("o piso também vale para manter: gasto 1300 < piso masc 1500 → 1500, pisoAplicado", () => {
    const r = kcalAlvo({ gasto: 1300, tmb: 1000, sexo: "masculino", objetivo: "manter" });
    expect(r.kcal).toBe(1500);
    expect(r.pisoAplicado).toBe(true);
    expect(r.semDeficitSeguro).toBe(false);
  });
});

describe("kcalAlvo — arredondamento", () => {
  it("kcal terminando em 5 sobe: 1805 → 1810", () => {
    expect(kcalAlvo({ gasto: 1805, tmb: 1000, sexo: "masculino", objetivo: "manter" }).kcal).toBe(
      1810,
    );
  });

  it("abaixo de 5 desce: 1804,99 → 1800", () => {
    expect(
      kcalAlvo({ gasto: 1804.99, tmb: 1000, sexo: "masculino", objetivo: "manter" }).kcal,
    ).toBe(1800);
  });
});

describe("kcalAlvo — entradas inválidas", () => {
  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("gasto %p → EnergyInputError", (gasto) => {
    expect(() => kcalAlvo({ gasto, tmb: 1000, sexo: "feminino", objetivo: "manter" })).toThrow(
      EnergyInputError,
    );
  });

  it.each([0, -1, Number.NaN])("tmb %p → EnergyInputError", (tmb) => {
    expect(() => kcalAlvo({ gasto: 2000, tmb, sexo: "feminino", objetivo: "manter" })).toThrow(
      EnergyInputError,
    );
  });

  it("objetivo fora do enum → EnergyInputError", () => {
    expect(() =>
      kcalAlvo({ gasto: 2000, tmb: 1000, sexo: "feminino", objetivo: "secar" as Objetivo }),
    ).toThrow(EnergyInputError);
  });

  it.each<Objetivo>(["perder", "ganhar", "manter", "acompanhar"])(
    "ritmo fora do enum com %s → EnergyInputError",
    (objetivo) => {
      expect(() => kcalAlvo({ ...CASO1, objetivo, ritmo: "xyz" as Ritmo })).toThrow(
        EnergyInputError,
      );
      expect(() => kcalAlvo({ ...CASO1, objetivo, ritmo: "" as Ritmo })).toThrow(EnergyInputError);
    },
  );
});
