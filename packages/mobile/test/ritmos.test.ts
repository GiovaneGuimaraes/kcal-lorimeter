import {
  infoRitmos,
  RITMO_RECOMENDADO,
  textoEfeitoRitmo,
  textoRiscoRitmo,
} from "../src/onboarding/ritmos";

const HOJE = "2026-12-06";
const R3 = ["lento", "padrao", "rapido"] as const;
/** Dados inventados. */
const PERDER = {
  alturaCm: 165,
  nascimento: "1996-03-05",
  sexoCalculo: "feminino",
  atividade: "moderado",
} as const;

describe("infoRitmos", () => {
  it("perder: ajuste nominal e kg/semana saem do gasto (energy-core), crescendo com o ritmo", () => {
    const [lento, padrao, rapido] = infoRitmos("perder", R3, PERDER, 70, HOJE);
    // 30 anos, 165 cm, 70 kg, moderado: gasto ≈ 2201 kcal (docs/ONBOARDING.md § 2.2).
    expect(lento?.efeito).toBe("normal");
    expect(Math.round(lento?.ajustePct ?? 0)).toBe(-10);
    expect(Math.round(padrao?.ajustePct ?? 0)).toBe(-15);
    expect(Math.round(rapido?.ajustePct ?? 0)).toBe(-20);
    expect(padrao?.kgSemana).toBeCloseTo((-330 * 7) / 7700, 1);
    expect(lento?.kgSemana).toBeGreaterThan(padrao?.kgSemana ?? 0);
    expect(padrao?.kgSemana).toBeGreaterThan(rapido?.kgSemana ?? 0);
  });

  it("ganhar: ajustes +5% e +10%, kg/semana positivos", () => {
    const [lento, padrao] = infoRitmos(
      "ganhar",
      ["lento", "padrao"],
      { ...PERDER, sexoCalculo: "masculino", atividade: "leve" },
      80,
      HOJE,
    );
    expect(Math.round(lento?.ajustePct ?? 0)).toBe(5);
    expect(Math.round(padrao?.ajustePct ?? 0)).toBe(10);
    expect(padrao?.kgSemana).toBeGreaterThan(lento?.kgSemana ?? 0);
    expect(lento?.kgSemana).toBeGreaterThan(0);
  });

  it("piso: o ritmo rápido cai no piso e iguala o padrão (efeito 'piso')", () => {
    const perfil = {
      ...PERDER,
      alturaCm: 155,
      atividade: "sedentario",
      nascimento: "1990-01-01",
    } as const;
    const [lento, padrao, rapido] = infoRitmos("perder", R3, perfil, 55, HOJE);
    expect(lento?.efeito).toBe("normal");
    expect(padrao?.efeito).toBe("normal");
    expect(rapido?.efeito).toBe("piso");
    expect(rapido?.pisoKcal).toBe(1200);
    expect(rapido?.ajustePct).toBeCloseTo(padrao?.ajustePct ?? 0, 5);
    expect(textoEfeitoRitmo(rapido as never)).toMatch(
      /^O piso de segurança \(1\.200 kcal\) limita este ritmo: na prática fica em −15%/,
    );
  });

  it("sem déficit seguro: todos os ritmos ficam na manutenção", () => {
    const perfil = {
      alturaCm: 150,
      nascimento: "1960-01-01",
      sexoCalculo: "feminino",
      atividade: "sedentario",
    } as const;
    const infos = infoRitmos("perder", R3, perfil, 45, HOJE);
    for (const i of infos) {
      expect(i).toMatchObject({ efeito: "sem_deficit", ajustePct: 0, kgSemana: 0 });
      expect(textoEfeitoRitmo(i)).toContain("não há déficit seguro");
    }
  });

  it("com % de gordura no perfil usa Katch-McArdle (gasto maior) como a meta do servidor", () => {
    const perfil = {
      ...PERDER,
      sexoCalculo: "masculino",
      alturaCm: 180,
      atividade: "moderado",
    } as const;
    const [sem] = infoRitmos("ganhar", ["padrao"], perfil, 95, HOJE);
    const [com] = infoRitmos("ganhar", ["padrao"], { ...perfil, gorduraPct: 12 }, 95, HOJE);
    // +10% de ~3372 kcal (Katch) em vez de ~2992 (Mifflin): ≈ +337 kcal/dia ≈ 0,3 kg/semana.
    expect(com?.kgSemana).toBeGreaterThan(sem?.kgSemana ?? 0);
    expect(com?.kgSemana).toBeCloseTo((337 * 7) / 7700, 1);
  });

  it("sem dados para o gasto: usa a tabela nominal e não inventa kg", () => {
    const infos = infoRitmos("perder", R3, { alturaCm: 165 }, 70, HOJE);
    expect(infos.map((i) => i.ajustePct)).toEqual([-10, -15, -20]);
    expect(infos.every((i) => i.kgSemana === null && i.efeito === "normal")).toBe(true);
    expect(textoEfeitoRitmo(infos[1] as never)).toBe("−15% das calorias que você gasta.");
  });

  it("idade fora de 18–100 também cai na tabela nominal", () => {
    const [i] = infoRitmos("perder", ["padrao"], { ...PERDER, nascimento: "2015-01-01" }, 70, HOJE);
    expect(i).toMatchObject({ ajustePct: -15, kgSemana: null });
  });
});

describe("textos", () => {
  it("efeito normal: % e kg por semana", () => {
    const [i] = infoRitmos("perder", ["padrao"], PERDER, 70, HOJE);
    expect(textoEfeitoRitmo(i as never)).toBe(
      "−15% das calorias que você gasta (cerca de 0,3 kg por semana).",
    );
  });

  it("efeito minúsculo vira 'menos de 0,1 kg'", () => {
    expect(
      textoEfeitoRitmo({
        ritmo: "lento",
        efeito: "normal",
        ajustePct: 5,
        kgSemana: 0.03,
        pisoKcal: null,
      }),
    ).toBe("+5% das calorias que você gasta (menos de 0,1 kg por semana).");
  });

  it("riscos por objetivo e ritmo", () => {
    expect(textoRiscoRitmo("perder", "lento")).toContain("Mais fácil de manter");
    expect(textoRiscoRitmo("perder", "padrao")).toContain("Equilíbrio");
    expect(textoRiscoRitmo("perder", "rapido")).toMatch(
      /fome e cansaço.*massa magra.*desistir.*Não é indicado por muito tempo/,
    );
    expect(textoRiscoRitmo("ganhar", "lento")).toContain("Menos gordura");
    expect(textoRiscoRitmo("ganhar", "padrao")).toContain("mais gordura junto");
  });

  it("o recomendado é o padrão", () => {
    expect(RITMO_RECOMENDADO).toBe("padrao");
  });
});
