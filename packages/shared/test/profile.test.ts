import {
  faixaPesoReferencia,
  GoalDtoSchema,
  GorduraPctSchema,
  ListWeightsQuerySchema,
  LogWeightSchema,
  NascimentoSchema,
  OnboardingActionSchema,
  OnboardingIncompleteResponseSchema,
  ProfileCoherenceResponseSchema,
  ProfileDtoSchema,
  SetGoalSchema,
  SugestaoMetaDtoSchema,
  TipoCorpoSchema,
  UpdateProfileSchema,
  validarCoerenciaPerfil,
} from "../src";

const ok = (s: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) =>
  s.safeParse(v).success;

/** Hoje menos `anos` anos; em 29/02 cai em 28/02 (nunca transborda para 01/03). */
function anosAtras(anos: number, diasExtra = 0): string {
  const h = new Date();
  const ano = h.getUTCFullYear() - anos;
  const mes = h.getUTCMonth();
  let dia = h.getUTCDate();
  if (mes === 1 && dia === 29) dia = 28;
  const d = new Date(Date.UTC(ano, mes, dia));
  d.setUTCDate(d.getUTCDate() + diasExtra);
  return d.toISOString().slice(0, 10);
}

const mensagens = (s: { safeParse: (v: unknown) => unknown }, v: unknown): string[] => {
  const r = s.safeParse(v) as { success: boolean; error?: { issues: { message: string }[] } };
  return r.success ? [] : (r.error?.issues.map((i) => i.message) ?? []);
};

describe("UpdateProfileSchema", () => {
  it.each([
    [{ pesoAlvoKg: 29.9 }, false],
    [{ pesoAlvoKg: 30 }, true],
    [{ pesoAlvoKg: 300 }, true],
    [{ pesoAlvoKg: 300.1 }, false],
    [{ pesoAlvoKg: 72.55 }, true],
    [{ alturaCm: 119 }, false],
    [{ alturaCm: 120 }, true],
    [{ alturaCm: 230 }, true],
    [{ alturaCm: 231 }, false],
    [{ alturaCm: 170.5 }, false],
    [{ nascimento: "2026-02-30" }, false],
    [{ nascimento: anosAtras(30) }, true],
    [{ objetivo: "emagrecer" }, false],
    [{ atividade: "extremo" }, false],
    [{ sexoCalculo: "outro" }, false],
    [{ pesoAlvoKg: null }, true],
    [{ ritmo: null }, true],
    [{ objetivo: null }, false],
    [{ alturaCm: null }, false],
    [{ pesoKg: 70 }, false],
    [{ objetivo: "manter", extra: 1 }, false],
    [{}, false],
    [{ objetivo: "perder", ritmo: "rapido", atividade: "leve" }, true],
  ])("%j -> %s", (input, esperado) => {
    expect(ok(UpdateProfileSchema, input)).toBe(esperado);
  });

  it("objeto vazio traz a mensagem pt-BR", () => {
    const r = UpdateProfileSchema.safeParse({});
    expect(r.success ? "" : r.error.issues[0]?.message).toBe("Nada para atualizar");
  });
});

describe("NascimentoSchema (idade 13–110)", () => {
  it("12 anos recusado; 13 anos aceito (relativo a hoje)", () => {
    expect(ok(NascimentoSchema, anosAtras(12))).toBe(false);
    expect(ok(NascimentoSchema, anosAtras(13))).toBe(true);
    expect(ok(NascimentoSchema, anosAtras(13, 1))).toBe(false); // falta 1 dia para os 13
  });
  it("110 aceito; 111 recusado", () => {
    expect(ok(NascimentoSchema, anosAtras(110))).toBe(true);
    expect(ok(NascimentoSchema, anosAtras(111))).toBe(false);
  });
  it("data inexistente recusada", () => {
    expect(ok(NascimentoSchema, "2026-02-30")).toBe(false);
  });
});

describe("mensagens únicas e corretas", () => {
  it("data inválida em nascimento dá uma só issue", () => {
    for (const v of ["1900-02-30", "abc", "2026-02-30"]) {
      const m = mensagens(NascimentoSchema, v);
      expect(m).toHaveLength(1);
      expect(m[0]).toMatch(/^Data inválida/);
    }
  });
  it("data inválida em ListWeightsQuery dá uma só issue por campo", () => {
    const m = mensagens(ListWeightsQuerySchema, { de: "abc", ate: "2026-01-01" });
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/^Data inválida/);
    expect(mensagens(ListWeightsQuerySchema, { de: "2026-02-30", ate: "2026-01-01" })).toHaveLength(
      1,
    );
  });
  it("nascimento no futuro é 'Data de nascimento inválida'", () => {
    expect(mensagens(NascimentoSchema, anosAtras(-1))).toEqual(["Data de nascimento inválida"]);
    expect(mensagens(NascimentoSchema, anosAtras(5))).toEqual(["É preciso ter pelo menos 13 anos"]);
  });
  it("'Nada para atualizar' ignora chaves undefined", () => {
    expect(mensagens(UpdateProfileSchema, { objetivo: undefined })).toEqual([
      "Nada para atualizar",
    ]);
    expect(ok(UpdateProfileSchema, { objetivo: undefined, ritmo: null })).toBe(true);
  });
  it("anosAtras não transborda (29/02)", () => {
    expect(anosAtras(0)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("validarCoerenciaPerfil", () => {
  it("perder com alvo >= atual é erro", () => {
    const e = validarCoerenciaPerfil({ objetivo: "perder", pesoAtualKg: 80, pesoAlvoKg: 80 });
    expect(e).toEqual([
      {
        campo: "pesoAlvoKg",
        mensagem: "Para perder peso, o peso-alvo precisa ser menor que o atual.",
      },
    ]);
  });
  it("perder com alvo menor é ok", () => {
    expect(validarCoerenciaPerfil({ objetivo: "perder", pesoAtualKg: 80, pesoAlvoKg: 70 })).toEqual(
      [],
    );
  });
  it("ganhar com alvo <= atual é erro; maior é ok", () => {
    expect(
      validarCoerenciaPerfil({ objetivo: "ganhar", pesoAtualKg: 60, pesoAlvoKg: 55 }),
    ).toHaveLength(1);
    expect(validarCoerenciaPerfil({ objetivo: "ganhar", pesoAtualKg: 60, pesoAlvoKg: 65 })).toEqual(
      [],
    );
  });
  it("perder: IMC do alvo abaixo de 18,5 é erro neutro", () => {
    const e = validarCoerenciaPerfil({
      objetivo: "perder",
      alturaCm: 170,
      pesoAtualKg: 80,
      pesoAlvoKg: 50,
    });
    expect(e).toEqual([
      {
        campo: "pesoAlvoKg",
        mensagem: "Esse peso fica abaixo da faixa saudável para a sua altura.",
      },
    ]);
  });
  it("perder: IMC exatamente 18,5 é aceito (200 cm, 74 kg)", () => {
    expect(
      validarCoerenciaPerfil({
        objetivo: "perder",
        alturaCm: 200,
        pesoAtualKg: 90,
        pesoAlvoKg: 74,
      }),
    ).toEqual([]);
    expect(
      validarCoerenciaPerfil({
        objetivo: "perder",
        alturaCm: 200,
        pesoAtualKg: 90,
        pesoAlvoKg: 73.9,
      }),
    ).toHaveLength(1);
  });
  it("ritmo rápido só com perder", () => {
    expect(validarCoerenciaPerfil({ objetivo: "ganhar", ritmo: "rapido" })).toEqual([
      { campo: "ritmo", mensagem: "O ritmo rápido só vale para quem quer perder peso." },
    ]);
    expect(validarCoerenciaPerfil({ objetivo: "perder", ritmo: "rapido" })).toEqual([]);
  });
  it("manter/acompanhar com ritmo lento ou alvo não é erro", () => {
    expect(
      validarCoerenciaPerfil({
        objetivo: "manter",
        ritmo: "lento",
        pesoAlvoKg: 70,
        pesoAtualKg: 80,
      }),
    ).toEqual([]);
    expect(validarCoerenciaPerfil({ objetivo: "acompanhar", pesoAlvoKg: 70 })).toEqual([]);
  });
  it("campos nulos são ignorados", () => {
    expect(
      validarCoerenciaPerfil({
        objetivo: "perder",
        alturaCm: null,
        pesoAtualKg: null,
        pesoAlvoKg: null,
        ritmo: null,
      }),
    ).toEqual([]);
    expect(validarCoerenciaPerfil({})).toEqual([]);
  });
});

describe("Onboarding", () => {
  it("ação", () => {
    expect(ok(OnboardingActionSchema, { acao: "concluir" })).toBe(true);
    expect(ok(OnboardingActionSchema, { acao: "pular" })).toBe(true);
    expect(ok(OnboardingActionSchema, { acao: "x" })).toBe(false);
    expect(ok(OnboardingActionSchema, { acao: "pular", y: 1 })).toBe(false);
  });
  it("resposta 409", () => {
    expect(ok(OnboardingIncompleteResponseSchema, { erro: "x", faltando: ["pesoKg"] })).toBe(true);
    expect(ok(OnboardingIncompleteResponseSchema, { erro: "x", faltando: ["foo"] })).toBe(false);
  });
});

describe("ProfileDtoSchema", () => {
  it("conta nova = tudo null", () => {
    const vazio = {
      objetivo: null,
      alturaCm: null,
      nascimento: null,
      sexoCalculo: null,
      atividade: null,
      pesoAlvoKg: null,
      ritmo: null,
      tipoCorpo: null,
      gorduraPct: null,
      pesoAtualKg: null,
      onboardingConcluidoEm: null,
      onboardingPuladoEm: null,
    };
    expect(ProfileDtoSchema.parse(vazio)).toEqual(vazio);
  });
});

describe("pesagens", () => {
  it("LogWeightSchema", () => {
    expect(ok(LogWeightSchema, { pesoKg: 70.5 })).toBe(true);
    expect(ok(LogWeightSchema, { pesoKg: 70, data: "2026-01-02" })).toBe(true);
    expect(ok(LogWeightSchema, { pesoKg: 29.9 })).toBe(false);
  });

  it("LogWeightSchema recusa data futura além de amanhã (UTC)", () => {
    const emDias = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
    expect(ok(LogWeightSchema, { pesoKg: 70, data: emDias(0) })).toBe(true);
    expect(ok(LogWeightSchema, { pesoKg: 70, data: emDias(1) })).toBe(true);
    expect(ok(LogWeightSchema, { pesoKg: 70, data: emDias(2) })).toBe(false);
    expect(ok(LogWeightSchema, { pesoKg: 70, data: "2099-01-01" })).toBe(false);
    expect(ok(LogWeightSchema, { pesoKg: 300.1 })).toBe(false);
    expect(ok(LogWeightSchema, { pesoKg: 70, data: "2026-02-30" })).toBe(false);
    expect(ok(LogWeightSchema, { pesoKg: 70, x: 1 })).toBe(false);
  });
  it("ListWeightsQuerySchema: ordem e limite de 366 dias", () => {
    expect(ok(ListWeightsQuerySchema, { de: "2026-01-01", ate: "2026-01-01" })).toBe(true);
    expect(ok(ListWeightsQuerySchema, { de: "2026-01-02", ate: "2026-01-01" })).toBe(false);
    // 2025-01-01 -> 2026-01-02 = 366 dias
    expect(ok(ListWeightsQuerySchema, { de: "2025-01-01", ate: "2026-01-02" })).toBe(true);
    expect(ok(ListWeightsQuerySchema, { de: "2025-01-01", ate: "2026-01-03" })).toBe(false);
    expect(ok(ListWeightsQuerySchema, { de: "2025-01-01" })).toBe(false);
  });
});

describe("SugestaoMetaDtoSchema", () => {
  it("aceita o contrato completo e recusa faltando campo", () => {
    const s = {
      kcal: 2000,
      proteinaG: 120,
      carboG: 220,
      gorduraG: 60,
      idade: 30,
      tmb: 1500,
      gastoDiario: 2300,
      fatorAtividade: 1.55,
      ajustePct: -15,
      pisoKcal: 1200,
      pisoAplicado: false,
      semDeficitSeguro: false,
      carboBaixo: false,
      pesoReferenciaKg: 70,
      formulaTmb: "katch",
      gorduraPct: 12,
      fonteGordura: "informado",
      massaMagraKg: 61.6,
    };
    expect(ok(SugestaoMetaDtoSchema, s)).toBe(true);
    expect(
      ok(SugestaoMetaDtoSchema, {
        ...s,
        formulaTmb: "mifflin",
        gorduraPct: null,
        fonteGordura: null,
        massaMagraKg: null,
      }),
    ).toBe(true);
    expect(ok(SugestaoMetaDtoSchema, { ...s, formulaTmb: "outra" })).toBe(false);
    expect(ok(SugestaoMetaDtoSchema, { ...s, fonteGordura: "chute" })).toBe(false);
    const { tmb: _tmb, ...sem } = s;
    expect(ok(SugestaoMetaDtoSchema, sem)).toBe(false);
  });
});

describe("origem da meta", () => {
  const base = { kcal: 2000, proteinaG: 100, carboG: 200, gorduraG: 60 };
  it("opcional em SetGoalSchema", () => {
    expect(ok(SetGoalSchema, base)).toBe(true);
    expect(ok(SetGoalSchema, { ...base, origem: "sugerida" })).toBe(true);
    expect(ok(SetGoalSchema, { ...base, origem: "manual" })).toBe(true);
    expect(ok(SetGoalSchema, { ...base, origem: "outra" })).toBe(false);
  });
  it("opcional em GoalDtoSchema", () => {
    const dto = { id: "a", ...base, vigenteDesde: "2026-01-01" };
    expect(ok(GoalDtoSchema, dto)).toBe(true);
    expect(ok(GoalDtoSchema, { ...dto, origem: "manual" })).toBe(true);
    expect(ok(GoalDtoSchema, { ...dto, origem: "x" })).toBe(false);
  });
});

describe("ProfileCoherenceResponseSchema (400 de coerência do PATCH /profile)", () => {
  it("aceita { erro, erros: [{campo, mensagem}] } e recusa sem erros", () => {
    const erros = [{ campo: "pesoAlvoKg", mensagem: "Mensagem de teste" }];
    expect(ok(ProfileCoherenceResponseSchema, { erro: "Mensagem de teste", erros })).toBe(true);
    expect(ok(ProfileCoherenceResponseSchema, { erro: "x", erros: [] })).toBe(false);
    expect(ok(ProfileCoherenceResponseSchema, { erro: "x" })).toBe(false);
    expect(ok(ProfileCoherenceResponseSchema, { erro: "x", erros: [{ campo: "a" }] })).toBe(false);
  });
});

describe("composição corporal no perfil", () => {
  it("TipoCorpoSchema: inteiro de 1 a 6", () => {
    for (const v of [1, 3, 6]) expect(ok(TipoCorpoSchema, v)).toBe(true);
    for (const v of [0, 7, 2.5, "2", null]) expect(ok(TipoCorpoSchema, v)).toBe(false);
  });

  it("GorduraPctSchema: 3 a 60, aceita decimal", () => {
    for (const v of [3, 12.5, 60]) expect(ok(GorduraPctSchema, v)).toBe(true);
    for (const v of [2.9, 60.1, "12", Number.NaN]) expect(ok(GorduraPctSchema, v)).toBe(false);
  });

  it("UpdateProfileSchema aceita os dois (e null para limpar) e recusa fora da faixa", () => {
    expect(ok(UpdateProfileSchema, { tipoCorpo: 2, gorduraPct: 14 })).toBe(true);
    expect(ok(UpdateProfileSchema, { tipoCorpo: null, gorduraPct: null })).toBe(true);
    expect(ok(UpdateProfileSchema, { tipoCorpo: 9 })).toBe(false);
    expect(ok(UpdateProfileSchema, { gorduraPct: 70 })).toBe(false);
  });
});

describe("faixaPesoReferencia", () => {
  it("IMC 18,5 a 24,9 em kg com 1 casa (mínimo sobe, máximo desce)", () => {
    expect(faixaPesoReferencia(165)).toEqual({ minKg: 50.4, maxKg: 67.7 });
    expect(faixaPesoReferencia(150)).toEqual({ minKg: 41.7, maxKg: 56 });
    expect(faixaPesoReferencia(190)).toEqual({ minKg: 66.8, maxKg: 89.8 });
  });

  it("o mínimo da faixa passa na validação de coerência do alvo", () => {
    for (const h of [120, 150, 165, 173, 190, 230]) {
      const f = faixaPesoReferencia(h);
      expect(f).not.toBeNull();
      expect(
        validarCoerenciaPerfil({
          objetivo: "perder",
          alturaCm: h,
          pesoAtualKg: 300,
          pesoAlvoKg: f?.minKg,
        }),
      ).toEqual([]);
    }
  });

  it("altura vazia ou inválida → null", () => {
    expect(faixaPesoReferencia(null)).toBeNull();
    expect(faixaPesoReferencia(undefined)).toBeNull();
    expect(faixaPesoReferencia(0)).toBeNull();
    expect(faixaPesoReferencia(Number.NaN)).toBeNull();
  });
});
