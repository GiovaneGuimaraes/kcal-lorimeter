import {
  dividirMacros,
  EnergyInputError,
  FAIXAS_GORDURA_PCT,
  faixaGorduraDoTipo,
  gorduraEstimada,
  massaMagra,
  sugerirMeta,
  tmbKatchMcArdle,
} from "../src";

const HOJE = "2026-11-29";
/** Dados inventados: masculino, 30 anos, 180 cm, 95 kg, moderado, manter. */
const BASE = {
  objetivo: "manter",
  alturaCm: 180,
  nascimento: "1996-05-10",
  sexoCalculo: "masculino",
  atividade: "moderado",
} as const;

describe("massaMagra e tmbKatchMcArdle", () => {
  it("95 kg com 12% → 83,6 kg magros → TMB 2175,76", () => {
    // 95 × 0,88 = 83,6; 370 + 21,6 × 83,6 = 370 + 1805,76 = 2175,76
    expect(massaMagra(95, 12)).toBeCloseTo(83.6, 10);
    expect(tmbKatchMcArdle(83.6)).toBeCloseTo(2175.76, 10);
  });

  it("70 kg com 25% → 52,5 kg magros → TMB 1504", () => {
    // 370 + 21,6 × 52,5 = 370 + 1134 = 1504
    expect(tmbKatchMcArdle(massaMagra(70, 25))).toBeCloseTo(1504, 10);
  });

  it("entradas inválidas → EnergyInputError", () => {
    expect(() => massaMagra(0, 12)).toThrow(EnergyInputError);
    expect(() => massaMagra(70, 0)).toThrow(EnergyInputError);
    expect(() => massaMagra(70, 100)).toThrow(EnergyInputError);
    expect(() => tmbKatchMcArdle(Number.NaN)).toThrow(EnergyInputError);
  });
});

describe("faixas de gordura por silhueta", () => {
  it("6 degraus por sexo, contíguos e crescentes", () => {
    for (const sexo of ["feminino", "masculino", "nao_informado"] as const) {
      const faixas = FAIXAS_GORDURA_PCT[sexo];
      expect(faixas).toHaveLength(6);
      faixas.forEach(([min, max], i) => {
        expect(max).toBeGreaterThan(min);
        const prox = faixas[i + 1];
        if (prox) expect(prox[0]).toBe(max);
      });
    }
  });

  it("nao_informado é a média das faixas de masculino e feminino", () => {
    FAIXAS_GORDURA_PCT.nao_informado.forEach(([min, max], i) => {
      const m = FAIXAS_GORDURA_PCT.masculino[i] as readonly [number, number];
      const f = FAIXAS_GORDURA_PCT.feminino[i] as readonly [number, number];
      expect(min).toBe((m[0] + f[0]) / 2);
      expect(max).toBe((m[1] + f[1]) / 2);
    });
  });

  it("faixaGorduraDoTipo: ponto médio e tipo inexistente", () => {
    expect(faixaGorduraDoTipo(2, "masculino")).toEqual({ min: 10, max: 14, medio: 12 });
    expect(faixaGorduraDoTipo(4, "feminino")).toEqual({ min: 26, max: 32, medio: 29 });
    expect(faixaGorduraDoTipo(0, "masculino")).toBeNull();
    expect(faixaGorduraDoTipo(7, "masculino")).toBeNull();
    expect(faixaGorduraDoTipo(2.5, "masculino")).toBeNull();
  });
});

describe("gorduraEstimada", () => {
  it("o informado tem prioridade sobre a silhueta", () => {
    expect(gorduraEstimada({ gorduraPct: 15, tipoCorpo: 5, sexo: "masculino" })).toEqual({
      pct: 15,
      fonte: "informado",
    });
  });

  it("sem informado, usa o ponto médio da faixa do sexo", () => {
    expect(gorduraEstimada({ tipoCorpo: 2, sexo: "masculino" })).toEqual({
      pct: 12,
      fonte: "silhueta",
    });
    expect(gorduraEstimada({ tipoCorpo: 2, sexo: "feminino" })).toEqual({
      pct: 20,
      fonte: "silhueta",
    });
    expect(gorduraEstimada({ tipoCorpo: 2, sexo: "nao_informado" })).toEqual({
      pct: 16,
      fonte: "silhueta",
    });
  });

  it("nada, nulos, informado fora de 3–60 e silhueta inexistente → null (ou cai na silhueta)", () => {
    expect(gorduraEstimada({ sexo: "masculino" })).toBeNull();
    expect(gorduraEstimada({ gorduraPct: null, tipoCorpo: null, sexo: "masculino" })).toBeNull();
    expect(gorduraEstimada({ gorduraPct: 2.9, sexo: "masculino" })).toBeNull();
    expect(gorduraEstimada({ gorduraPct: 60.1, sexo: "masculino" })).toBeNull();
    expect(gorduraEstimada({ gorduraPct: Number.NaN, sexo: "masculino" })).toBeNull();
    expect(gorduraEstimada({ tipoCorpo: 9, sexo: "masculino" })).toBeNull();
    expect(gorduraEstimada({ gorduraPct: 3, sexo: "masculino" })?.pct).toBe(3);
    expect(gorduraEstimada({ gorduraPct: 60, sexo: "masculino" })?.pct).toBe(60);
    expect(gorduraEstimada({ gorduraPct: 70, tipoCorpo: 3, sexo: "masculino" })).toEqual({
      pct: 16,
      fonte: "silhueta",
    });
  });
});

describe("dividirMacros com massa magra", () => {
  it("manter, 3370 kcal, 83,6 kg magros de 95 kg → P 167 · G 94 · C 464", () => {
    // P = min(2,0 × 83,6 = 167,2; teto 2,0 × 95 = 190) = 167,2 → 167
    // G = max(0,25 × 3370 / 9 = 93,61; 0,6 × 81 = 48,6) → 94
    // C = (3370 − 4·167 − 9·94) / 4 = (3370 − 668 − 846) / 4 = 1856 / 4 = 464
    expect(
      dividirMacros({
        kcal: 3370,
        pesoRefKg: 81,
        objetivo: "manter",
        composicao: { massaMagraKg: 83.6, pesoKg: 95 },
      }),
    ).toEqual({ proteinaG: 167, gorduraG: 94, carboG: 464, carboBaixo: false });
  });

  it("o teto de 2 g/kg do peso total vale: perder, 60 kg com massa magra 58 kg → P 120", () => {
    // 2,2 × 58 = 127,6, mas o teto é 2,0 × 60 = 120 → P 120
    expect(
      dividirMacros({
        kcal: 1800,
        pesoRefKg: 60,
        objetivo: "perder",
        composicao: { massaMagraKg: 58, pesoKg: 60 },
      }).proteinaG,
    ).toBe(120);
  });

  it("sem composição, o resultado é o de sempre", () => {
    expect(dividirMacros({ kcal: 1870, pesoRefKg: 68.0625, objetivo: "perder" })).toMatchObject({
      proteinaG: 123,
    });
  });
});

describe("sugerirMeta com composição corporal", () => {
  const sem = sugerirMeta(BASE, 95, HOJE);
  const informado = sugerirMeta({ ...BASE, gorduraPct: 12 }, 95, HOJE);

  it("sem composição: Mifflin como sempre (TMB 1930 → gasto 2991,5 → 2990; P 130)", () => {
    // TMB = 950 + 1125 − 150 + 5 = 1930; × 1,55 = 2991,5 → 2990
    // pesoRef = min(95; 25 × 3,24 = 81) = 81 → P = 1,6 × 81 = 129,6 → 130
    expect(sem).toMatchObject({
      tipo: "sugestao",
      formulaTmb: "mifflin",
      tmb: 1930,
      kcal: 2990,
      proteinaG: 130,
      gorduraPct: null,
      fonteGordura: null,
      massaMagraKg: null,
    });
  });

  it("95 kg, 180 cm, 12% informado: Katch (TMB 2175,76 → gasto 3372,43 → 3370; P 167 · G 94 · C 464)", () => {
    expect(informado).toMatchObject({
      tipo: "sugestao",
      formulaTmb: "katch",
      fonteGordura: "informado",
      gorduraPct: 12,
      tmb: expect.closeTo(2175.76, 8),
      gastoDiario: expect.closeTo(3372.428, 8),
      massaMagraKg: expect.closeTo(83.6, 8),
      kcal: 3370,
      proteinaG: 167,
      gorduraG: 94,
      carboG: 464,
      pisoKcal: expect.closeTo(2175.76, 8),
    });
  });

  it("a silhueta 2 (masculino, 10–14%) dá o mesmo resultado que 12% informado", () => {
    const r = sugerirMeta({ ...BASE, tipoCorpo: 2 }, 95, HOJE);
    expect(r).toMatchObject({ formulaTmb: "katch", fonteGordura: "silhueta", gorduraPct: 12 });
    expect(r).toMatchObject({ kcal: 3370, proteinaG: 167, carboG: 464 });
  });

  it("o informado vence a silhueta", () => {
    const r = sugerirMeta({ ...BASE, gorduraPct: 12, tipoCorpo: 6 }, 95, HOJE);
    expect(r).toMatchObject({ fonteGordura: "informado", gorduraPct: 12, kcal: 3370 });
  });

  it("pessoa musculosa tem mais proteína e mais kcal que sem composição", () => {
    if (sem.tipo !== "sugestao" || informado.tipo !== "sugestao") {
      throw new Error("esperava sugestão");
    }
    expect(informado.proteinaG).toBeGreaterThan(sem.proteinaG);
    expect(informado.kcal).toBeGreaterThan(sem.kcal);
  });

  it("perder, 120 kg, 170 cm, 40% informado: proteína por massa magra", () => {
    // MM = 120 × 0,6 = 72; TMB = 370 + 21,6 × 72 = 1925,2
    // gasto = 1925,2 × 1,55 = 2984,06; −15% = 2536,45 → 2540; P = min(2,2 × 72 = 158,4; 240) → 158
    const r = sugerirMeta(
      {
        objetivo: "perder",
        alturaCm: 170,
        nascimento: "1986-03-01",
        sexoCalculo: "masculino",
        atividade: "moderado",
        gorduraPct: 40,
      },
      120,
      HOJE,
    );
    expect(r).toMatchObject({
      tipo: "sugestao",
      formulaTmb: "katch",
      tmb: expect.closeTo(1925.2, 8),
      kcal: 2540,
      proteinaG: 158,
      semDeficitSeguro: false,
    });
  });

  it("pisos continuam valendo com Katch: TMB baixa fica sob o piso absoluto", () => {
    // feminino, 45 kg, 35% → MM 29,25; TMB = 370 + 631,8 = 1001,8; sedentária: gasto 1202,16
    // piso = max(1001,8; 1200) = 1200 < gasto → perder padrão: bruto 1021,8 < 1200 → 1200, pisoAplicado
    const r = sugerirMeta(
      {
        objetivo: "perder",
        alturaCm: 150,
        nascimento: "1986-03-01",
        sexoCalculo: "feminino",
        atividade: "sedentario",
        gorduraPct: 35,
      },
      45,
      HOJE,
    );
    expect(r).toMatchObject({
      tipo: "sugestao",
      formulaTmb: "katch",
      pisoKcal: 1200,
      pisoAplicado: true,
      kcal: 1200,
      semDeficitSeguro: false,
    });
  });

  it("a idade não entra na Katch, mas a faixa 18–100 continua exigida", () => {
    expect(sugerirMeta({ ...BASE, gorduraPct: 12, nascimento: "2015-01-01" }, 95, HOJE)).toEqual({
      tipo: "indisponivel",
      motivo: "idade",
    });
  });
});
