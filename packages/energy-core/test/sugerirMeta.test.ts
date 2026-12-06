import { EnergyInputError, type PerfilEnergia, sugerirMeta } from "../src";

const HOJE = "2026-11-29";

describe("sugerirMeta — casos completos", () => {
  it("caso 1, perder padrão: fem, 30 a, 165 cm, 70 kg, moderado", () => {
    // TMB = 700 + 1031,25 − 150 − 161 = 1420,25
    // gasto = 1420,25 × 1,55 = 2201,3875
    // bruto = 2201,3875 × 0,85 = 1871,18 → 1870 (piso 1420,25)
    // pesoRef = min(70; 25 × 1,65²) = 68,0625
    // P = 1,8 × 68,0625 = 122,51 → 123; G = max(51,94; 40,84) → 52
    // C = (1870 − 492 − 468) / 4 = 227,5 → 228
    const r = sugerirMeta(
      {
        objetivo: "perder",
        alturaCm: 165,
        nascimento: "1996-05-10",
        sexoCalculo: "feminino",
        atividade: "moderado",
        ritmo: "padrao",
      },
      70,
      HOJE,
    );
    expect(r).toEqual({
      tipo: "sugestao",
      kcal: 1870,
      proteinaG: 123,
      carboG: 228,
      gorduraG: 52,
      idade: 30,
      tmb: 1420.25,
      gastoDiario: expect.closeTo(2201.3875, 9),
      fatorAtividade: 1.55,
      ajustePct: -15,
      pisoKcal: 1420.25,
      pisoAplicado: false,
      semDeficitSeguro: false,
      carboBaixo: false,
      pesoReferenciaKg: expect.closeTo(68.0625, 9),
      formulaTmb: "mifflin",
      gorduraPct: null,
      fonteGordura: null,
      massaMagraKg: null,
    });
  });

  it("caso 2, ganhar padrão (ritmo ausente): masc, 25 a, 180 cm, 80 kg, leve", () => {
    // TMB = 800 + 1125 − 125 + 5 = 1805; gasto = 1805 × 1,375 = 2481,875
    // bruto = 2481,875 × 1,1 = 2730,06 → 2730; pesoRef = min(80; 81) = 80
    // P = 144; G = max(75,83; 48) → 76; C = (2730 − 576 − 684) / 4 = 367,5 → 368
    const r = sugerirMeta(
      {
        objetivo: "ganhar",
        alturaCm: 180,
        nascimento: "2001-01-15",
        sexoCalculo: "masculino",
        atividade: "leve",
      },
      80,
      HOJE,
    );
    expect(r).toMatchObject({
      tipo: "sugestao",
      idade: 25,
      tmb: 1805,
      gastoDiario: 2481.875,
      fatorAtividade: 1.375,
      kcal: 2730,
      ajustePct: 10,
      pesoReferenciaKg: 80,
      proteinaG: 144,
      gorduraG: 76,
      carboG: 368,
    });
  });

  it("caso 3, sem déficit seguro: fem, 60 a, 150 cm, 45 kg, sedentária, perder rápido", () => {
    // TMB = 450 + 937,5 − 300 − 161 = 926,5; gasto = 926,5 × 1,2 = 1111,8
    // piso = max(926,5; 1200) = 1200 ≥ 1111,8 → kcal = gasto → 1110, ajuste 0
    // pesoRef = min(45; 56,25) = 45; P = 81; G = max(30,83; 27) → 31
    // C = (1110 − 324 − 279) / 4 = 126,75 → 127
    const r = sugerirMeta(
      {
        objetivo: "perder",
        ritmo: "rapido",
        alturaCm: 150,
        nascimento: "1966-01-01",
        sexoCalculo: "feminino",
        atividade: "sedentario",
      },
      45,
      HOJE,
    );
    expect(r).toMatchObject({
      tipo: "sugestao",
      idade: 60,
      tmb: 926.5,
      gastoDiario: expect.closeTo(1111.8, 9),
      kcal: 1110,
      ajustePct: 0,
      pisoKcal: 1200,
      semDeficitSeguro: true,
      pisoAplicado: false,
      proteinaG: 81,
      gorduraG: 31,
      carboG: 127,
    });
  });

  it("caso 4, IMC alto: masc, 40 a, 170 cm, 120 kg, moderado, perder padrão", () => {
    // TMB = 1200 + 1062,5 − 200 + 5 = 2067,5; gasto = 2067,5 × 1,55 = 3204,625
    // bruto = 3204,625 × 0,85 = 2723,93 → 2720 (piso 2067,5)
    // pesoRef = min(120; 25 × 1,7²) = 72,25 → P = 1,8 × 72,25 = 130,05 → 130 (não 216)
    // G = max(0,25 × 2720 / 9 = 75,56; 43,35) → 76; C = (2720 − 520 − 684) / 4 = 1516 / 4 = 379
    const r = sugerirMeta(
      {
        objetivo: "perder",
        ritmo: "padrao",
        alturaCm: 170,
        nascimento: "1986-06-01",
        sexoCalculo: "masculino",
        atividade: "moderado",
      },
      120,
      HOJE,
    );
    expect(r).toMatchObject({
      tipo: "sugestao",
      idade: 40,
      tmb: 2067.5,
      gastoDiario: expect.closeTo(3204.625, 9),
      kcal: 2720,
      pesoReferenciaKg: expect.closeTo(72.25, 9),
      proteinaG: 130,
      gorduraG: 76,
      carboG: 379,
    });
  });

  it("piso aplicado: masc, 30 a, 160 cm, 60 kg, sedentário, perder rápido", () => {
    // TMB = 600 + 1000 − 150 + 5 = 1455; gasto = 1746; bruto = 1746 × 0,8 = 1396,8
    // piso = max(1455; 1500) = 1500 < gasto → kcal = 1500, pisoAplicado
    // pesoRef = min(60; 64) = 60; P = 108; G = max(41,67; 36) → 42
    // C = (1500 − 432 − 378) / 4 = 690 / 4 = 172,5 → 173
    const r = sugerirMeta(
      {
        objetivo: "perder",
        ritmo: "rapido",
        alturaCm: 160,
        nascimento: "1996-01-01",
        sexoCalculo: "masculino",
        atividade: "sedentario",
      },
      60,
      HOJE,
    );
    expect(r).toMatchObject({
      tipo: "sugestao",
      kcal: 1500,
      ajustePct: -20,
      pisoKcal: 1500,
      pisoAplicado: true,
      semDeficitSeguro: false,
      proteinaG: 108,
      gorduraG: 42,
      carboG: 173,
    });
  });

  it("nao_informado usa −78: 30 a, 165 cm, 70 kg, moderado, manter", () => {
    // TMB = 700 + 1031,25 − 150 − 78 = 1503,25; gasto = 1503,25 × 1,55 = 2330,04 → 2330
    // pesoRef 68,0625; P = 1,6 × 68,0625 = 108,9 → 109; G = max(64,72; 40,84) → 65
    // C = (2330 − 436 − 585) / 4 = 1309 / 4 = 327,25 → 327
    const r = sugerirMeta(
      {
        objetivo: "manter",
        alturaCm: 165,
        nascimento: "1996-05-10",
        sexoCalculo: "nao_informado",
        atividade: "moderado",
      },
      70,
      HOJE,
    );
    expect(r).toMatchObject({
      tipo: "sugestao",
      tmb: 1503.25,
      kcal: 2330,
      pisoKcal: 1503.25,
      proteinaG: 109,
      gorduraG: 65,
      carboG: 327,
    });
  });
});

describe("sugerirMeta — piso de segurança fora do perder", () => {
  // Comportamento do desenho (docs/ONBOARDING.md § 2.2): kcal = max(bruto, piso) vale para todo
  // objetivo; só o `perder` com piso ≥ gasto vira "sem déficit seguro". Quem gasta menos que o piso
  // recebe o piso mesmo em manter/ganhar.
  // fem, 60 a, 150 cm, 45 kg, sedentária: TMB = 450 + 937,5 − 300 − 161 = 926,5
  // gasto = 926,5 × 1,2 = 1111,8 < piso 1200; pesoRef = min(45; 56,25) = 45
  const perfil: PerfilEnergia = {
    objetivo: "manter",
    alturaCm: 150,
    nascimento: "1966-01-01",
    sexoCalculo: "feminino",
    atividade: "sedentario",
  };

  it("manter: gasto 1111,8 < piso 1200 → 1200 com pisoAplicado", () => {
    // P = 1,6 × 45 = 72; G = max(33,3; 27) → 33; C = (1200 − 288 − 297) / 4 = 153,75 → 154
    expect(sugerirMeta(perfil, 45, HOJE)).toMatchObject({
      tipo: "sugestao",
      kcal: 1200,
      ajustePct: 0,
      pisoKcal: 1200,
      pisoAplicado: true,
      semDeficitSeguro: false,
      proteinaG: 72,
      gorduraG: 33,
      carboG: 154,
    });
  });

  it("ganhar lento: 1111,8 × 1,05 = 1167,39 < piso 1200 → 1200 com pisoAplicado", () => {
    // P = 1,8 × 45 = 81; G = 33; C = (1200 − 324 − 297) / 4 = 144,75 → 145
    expect(sugerirMeta({ ...perfil, objetivo: "ganhar", ritmo: "lento" }, 45, HOJE)).toMatchObject({
      tipo: "sugestao",
      kcal: 1200,
      ajustePct: 5,
      pisoAplicado: true,
      semDeficitSeguro: false,
      proteinaG: 81,
      gorduraG: 33,
      carboG: 145,
    });
  });
});

describe("sugerirMeta — pesos extremos", () => {
  const base: PerfilEnergia = {
    objetivo: "manter",
    alturaCm: 170,
    nascimento: "1996-01-01", // 30 a
    sexoCalculo: "masculino",
    atividade: "moderado",
  };

  it("30 kg", () => {
    // TMB = 300 + 1062,5 − 150 + 5 = 1217,5; gasto = 1887,125 → 1890 (piso 1500)
    // pesoRef 30; P = 48; G = max(0,25 × 1890 / 9 = 52,5; 18) → 53 (.5 sobe)
    // C = (1890 − 192 − 477) / 4 = 1221 / 4 = 305,25 → 305
    expect(sugerirMeta(base, 30, HOJE)).toMatchObject({
      tipo: "sugestao",
      tmb: 1217.5,
      kcal: 1890,
      proteinaG: 48,
      gorduraG: 53,
      carboG: 305,
    });
  });

  it("300 kg", () => {
    // TMB = 3000 + 1062,5 − 150 + 5 = 3917,5; gasto = 6072,125 → 6070
    // pesoRef = 72,25; P = 1,6 × 72,25 = 115,6 → 116; G = max(168,61; 43,35) → 169
    // C = (6070 − 464 − 1521) / 4 = 4085 / 4 = 1021,25 → 1021
    expect(sugerirMeta(base, 300, HOJE)).toMatchObject({
      tipo: "sugestao",
      tmb: 3917.5,
      kcal: 6070,
      proteinaG: 116,
      gorduraG: 169,
      carboG: 1021,
    });
  });
});

describe("sugerirMeta — idade", () => {
  const perfil = (nascimento: string): PerfilEnergia => ({
    objetivo: "manter",
    alturaCm: 150,
    nascimento,
    sexoCalculo: "feminino",
    atividade: "leve",
  });
  const INDISPONIVEL = { tipo: "indisponivel", motivo: "idade" };

  it("17 anos → indisponível", () => {
    expect(sugerirMeta(perfil("2009-01-01"), 50, HOJE)).toEqual(INDISPONIVEL);
  });

  it("18 exatos no dia do aniversário → sugestão", () => {
    expect(sugerirMeta(perfil("2008-11-29"), 50, HOJE)).toMatchObject({
      tipo: "sugestao",
      idade: 18,
    });
  });

  it("véspera do 18º aniversário → indisponível", () => {
    expect(sugerirMeta(perfil("2008-11-29"), 50, "2026-11-28")).toEqual(INDISPONIVEL);
  });

  it("29/02: 17 em 28/02 de ano não bissexto, 18 em 01/03", () => {
    expect(sugerirMeta(perfil("2008-02-29"), 50, "2026-02-28")).toEqual(INDISPONIVEL);
    expect(sugerirMeta(perfil("2008-02-29"), 50, "2026-03-01")).toMatchObject({
      tipo: "sugestao",
      idade: 18,
    });
  });

  it("100 anos → sugestão; 101 → indisponível", () => {
    expect(sugerirMeta(perfil("1926-11-29"), 50, HOJE)).toMatchObject({
      tipo: "sugestao",
      idade: 100,
    });
    expect(sugerirMeta(perfil("1925-11-29"), 50, HOJE)).toEqual(INDISPONIVEL);
  });
});

describe("sugerirMeta — faltando", () => {
  it("perfil vazio e peso nulo → os 6 campos em ordem", () => {
    expect(sugerirMeta({}, null, HOJE)).toEqual({
      tipo: "faltando",
      faltando: ["objetivo", "pesoKg", "alturaCm", "nascimento", "sexoCalculo", "atividade"],
    });
  });

  it("campos nulos contam como faltando", () => {
    expect(
      sugerirMeta(
        {
          objetivo: null,
          alturaCm: null,
          nascimento: null,
          sexoCalculo: null,
          atividade: null,
          ritmo: null,
        },
        undefined,
        HOJE,
      ),
    ).toEqual({
      tipo: "faltando",
      faltando: ["objetivo", "pesoKg", "alturaCm", "nascimento", "sexoCalculo", "atividade"],
    });
  });

  it("só o peso nulo → ['pesoKg']", () => {
    expect(
      sugerirMeta(
        {
          objetivo: "manter",
          alturaCm: 165,
          nascimento: "1996-05-10",
          sexoCalculo: "feminino",
          atividade: "leve",
        },
        null,
        HOJE,
      ),
    ).toEqual({ tipo: "faltando", faltando: ["pesoKg"] });
  });

  it("ritmo não é obrigatório; lista só o que falta", () => {
    expect(sugerirMeta({ objetivo: "perder", alturaCm: 165 }, 70, HOJE)).toEqual({
      tipo: "faltando",
      faltando: ["nascimento", "sexoCalculo", "atividade"],
    });
  });

  it.each(["", "   ", "\t"])(
    "nascimento %p (vazio/só espaços) conta como faltando",
    (nascimento) => {
      expect(
        sugerirMeta(
          {
            objetivo: "manter",
            alturaCm: 165,
            nascimento,
            sexoCalculo: "feminino",
            atividade: "leve",
          },
          70,
          HOJE,
        ),
      ).toEqual({ tipo: "faltando", faltando: ["nascimento"] });
    },
  );

  it("faltando vem antes da checagem de idade", () => {
    expect(
      sugerirMeta(
        { objetivo: "manter", alturaCm: 140, nascimento: "2016-01-01", sexoCalculo: "feminino" },
        35,
        HOJE,
      ),
    ).toEqual({ tipo: "faltando", faltando: ["atividade"] });
  });
});

describe("sugerirMeta — entradas inválidas", () => {
  const perfil: PerfilEnergia = {
    objetivo: "manter",
    alturaCm: 165,
    nascimento: "1996-05-10",
    sexoCalculo: "feminino",
    atividade: "leve",
  };

  it.each([0, -70, Number.NaN, Number.POSITIVE_INFINITY])("peso %p → EnergyInputError", (peso) => {
    expect(() => sugerirMeta(perfil, peso, HOJE)).toThrow(EnergyInputError);
  });

  it.each([0, -165, Number.NaN])("altura %p → EnergyInputError", (alturaCm) => {
    expect(() => sugerirMeta({ ...perfil, alturaCm }, 70, HOJE)).toThrow(EnergyInputError);
  });

  it("nascimento inválido ou no futuro → EnergyInputError", () => {
    expect(() => sugerirMeta({ ...perfil, nascimento: "1996-02-30" }, 70, HOJE)).toThrow(
      EnergyInputError,
    );
    expect(() => sugerirMeta({ ...perfil, nascimento: "2027-01-01" }, 70, HOJE)).toThrow(
      EnergyInputError,
    );
  });
});
