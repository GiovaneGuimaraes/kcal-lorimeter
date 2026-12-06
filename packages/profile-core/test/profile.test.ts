import { registerUser } from "@kcal/auth-core";
import { createDb, type DbHandle, userProfiles } from "@kcal/db";
import { eq } from "drizzle-orm";
import {
  getProfile,
  latestWeight,
  listWeights,
  logWeight,
  OnboardingIncompleteError,
  ProfileValidationError,
  setOnboardingState,
  updateProfile,
  WeightRangeError,
} from "../src";

// Dados inventados.
const COMPLETO = {
  objetivo: "perder",
  alturaCm: 170,
  nascimento: "1990-05-20",
  sexoCalculo: "nao_informado",
  atividade: "leve",
} as const;

const VAZIO = {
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

describe("profile-core", () => {
  let handle: DbHandle;
  let ana: string;
  let beto: string;

  beforeEach(async () => {
    handle = createDb({ path: ":memory:" });
    ana = (
      await registerUser(handle.db, {
        email: "ana@exemplo.com",
        nome: "Ana",
        senha: "senha-123-ana",
      })
    ).id;
    beto = (
      await registerUser(handle.db, {
        email: "beto@exemplo.com",
        nome: "Beto",
        senha: "senha-123-beto",
      })
    ).id;
  });
  afterEach(() => handle.close());

  const atualizadoEm = (userId: string) =>
    handle.db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).get()
      ?.atualizadoEm;

  describe("getProfile", () => {
    it("quem não tem perfil recebe tudo null, sem lançar", () => {
      expect(getProfile(handle.db, ana)).toEqual(VAZIO);
    });

    it("traz o peso atual da última pesagem", () => {
      logWeight(handle.db, ana, { data: "2026-01-01", pesoKg: 80 });
      logWeight(handle.db, ana, { data: "2026-01-10", pesoKg: 78.4 });
      expect(getProfile(handle.db, ana)).toEqual({ ...VAZIO, pesoAtualKg: 78.4 });
    });
  });

  describe("updateProfile", () => {
    it("cria o perfil no primeiro PATCH e grava atualizado_em", () => {
      const p = updateProfile(
        handle.db,
        ana,
        { objetivo: "manter" },
        { agora: "2026-02-01T10:00:00.000Z" },
      );
      expect(p).toEqual({ ...VAZIO, objetivo: "manter" });
      expect(atualizadoEm(ana)).toBe("2026-02-01T10:00:00.000Z");
    });

    it("PATCH parcial não apaga campo já salvo e atualiza atualizado_em", () => {
      updateProfile(
        handle.db,
        ana,
        { objetivo: "manter", alturaCm: 165 },
        { agora: "2026-02-01T10:00:00.000Z" },
      );
      const p = updateProfile(
        handle.db,
        ana,
        { atividade: "moderado" },
        { agora: "2026-02-02T10:00:00.000Z" },
      );
      expect(p).toMatchObject({ objetivo: "manter", alturaCm: 165, atividade: "moderado" });
      expect(getProfile(handle.db, ana)).toEqual(p);
      expect(atualizadoEm(ana)).toBe("2026-02-02T10:00:00.000Z");
    });

    it("null explícito limpa pesoAlvoKg e ritmo", () => {
      updateProfile(handle.db, ana, { objetivo: "perder", pesoAlvoKg: 65, ritmo: "lento" });
      const p = updateProfile(handle.db, ana, { pesoAlvoKg: null, ritmo: null });
      expect(p).toMatchObject({ objetivo: "perder", pesoAlvoKg: null, ritmo: null });
    });

    it("composição corporal: grava, mantém quando ausente, null limpa e B não vê a de A", () => {
      updateProfile(handle.db, ana, { ...COMPLETO, tipoCorpo: 3, gorduraPct: 14.5 });
      expect(getProfile(handle.db, ana)).toMatchObject({ tipoCorpo: 3, gorduraPct: 14.5 });
      // Ausente mantém.
      expect(updateProfile(handle.db, ana, { atividade: "alto" })).toMatchObject({
        tipoCorpo: 3,
        gorduraPct: 14.5,
      });
      // B começa sem nada.
      expect(getProfile(handle.db, beto)).toMatchObject({ tipoCorpo: null, gorduraPct: null });
      // null limpa só o que foi enviado.
      expect(updateProfile(handle.db, ana, { gorduraPct: null })).toMatchObject({
        tipoCorpo: 3,
        gorduraPct: null,
      });
      expect(updateProfile(handle.db, ana, { tipoCorpo: null })).toMatchObject({
        tipoCorpo: null,
      });
    });

    it("null em campo obrigatório é ignorado (não limpa)", () => {
      updateProfile(handle.db, ana, { ...COMPLETO });
      // Fora do contrato (o schema da rota recusa), mas o core não apaga o salvo.
      const p = updateProfile(handle.db, ana, {
        objetivo: null,
        alturaCm: null,
        atividade: "alto",
      } as never);
      expect(p).toMatchObject({ objetivo: "perder", alturaCm: 170, atividade: "alto" });
    });

    it("incoerente com o peso atual → ProfileValidationError e nada gravado", () => {
      logWeight(handle.db, ana, { data: "2026-03-01", pesoKg: 70 });
      updateProfile(
        handle.db,
        ana,
        { objetivo: "perder", alturaCm: 170 },
        { agora: "2026-03-01T08:00:00.000Z" },
      );

      let erro: unknown;
      try {
        updateProfile(
          handle.db,
          ana,
          { pesoAlvoKg: 72, atividade: "leve" },
          { agora: "2026-03-02T08:00:00.000Z" },
        );
      } catch (e) {
        erro = e;
      }
      expect(erro).toBeInstanceOf(ProfileValidationError);
      expect((erro as ProfileValidationError).erros).toEqual([
        expect.objectContaining({ campo: "pesoAlvoKg" }),
      ]);
      // A mensagem não carrega valores de saúde.
      expect((erro as Error).message).not.toMatch(/\d/);
      expect(getProfile(handle.db, ana)).toMatchObject({ pesoAlvoKg: null, atividade: null });
      expect(atualizadoEm(ana)).toBe("2026-03-01T08:00:00.000Z");
    });

    it("valida o perfil MESCLADO: objetivo salvo antes + alvo agora", () => {
      updateProfile(handle.db, ana, { objetivo: "ganhar" });
      logWeight(handle.db, ana, { data: "2026-03-01", pesoKg: 60 });
      expect(() => updateProfile(handle.db, ana, { pesoAlvoKg: 58 })).toThrow(
        ProfileValidationError,
      );
      expect(() => updateProfile(handle.db, ana, { ritmo: "rapido" })).toThrow(
        ProfileValidationError,
      );
      expect(updateProfile(handle.db, ana, { pesoAlvoKg: 65, ritmo: "lento" })).toMatchObject({
        objetivo: "ganhar",
        pesoAlvoKg: 65,
        ritmo: "lento",
        pesoAtualKg: 60,
      });
    });

    it("IMC do alvo < 18,5 com objetivo perder é recusado mesmo sem pesagem", () => {
      updateProfile(handle.db, ana, { objetivo: "perder", alturaCm: 180 });
      expect(() => updateProfile(handle.db, ana, { pesoAlvoKg: 55 })).toThrow(
        ProfileValidationError,
      );
    });

    it("primeiro PATCH incoerente não cria o perfil", () => {
      expect(() => updateProfile(handle.db, ana, { objetivo: "manter", ritmo: "rapido" })).toThrow(
        ProfileValidationError,
      );
      expect(atualizadoEm(ana)).toBeUndefined();
    });

    describe("pesagem deixa o perfil salvo incoerente: só erro NOVO lança", () => {
      beforeEach(() => {
        logWeight(handle.db, ana, { data: "2026-08-01", pesoKg: 75 });
        updateProfile(handle.db, ana, { objetivo: "perder", alturaCm: 170, pesoAlvoKg: 70 });
        // Alcançou (e passou) o alvo: o salvo fica incoerente (alvo >= atual com objetivo perder).
        logWeight(handle.db, ana, { data: "2026-08-20", pesoKg: 69 });
      });

      it("(a) PATCH sem relação ({atividade}) é aceito e grava", () => {
        const p = updateProfile(
          handle.db,
          ana,
          { atividade: "moderado" },
          { agora: "2026-08-21T10:00:00.000Z" },
        );
        expect(p).toMatchObject({ atividade: "moderado", pesoAlvoKg: 70, pesoAtualKg: 69 });
        expect(atualizadoEm(ana)).toBe("2026-08-21T10:00:00.000Z");
      });

      it("(b) incoerência NOVA continua lançando, com só o erro novo", () => {
        let erro: unknown;
        try {
          updateProfile(handle.db, ana, { objetivo: "ganhar", pesoAlvoKg: 65 });
        } catch (e) {
          erro = e;
        }
        expect(erro).toBeInstanceOf(ProfileValidationError);
        expect((erro as ProfileValidationError).erros).toEqual([
          {
            campo: "pesoAlvoKg",
            mensagem: "Para ganhar peso, o peso-alvo precisa ser maior que o atual.",
          },
        ]);

        // Mesmo campo, mensagem nova (IMC do alvo < 18,5) também lança.
        expect(() => updateProfile(handle.db, ana, { pesoAlvoKg: 50 })).toThrow(
          ProfileValidationError,
        );
        expect(getProfile(handle.db, ana)).toMatchObject({ objetivo: "perder", pesoAlvoKg: 70 });
      });

      it("erro herdado em campo ENVIADO bloqueia: {pesoAlvoKg: 71} lança e nada é gravado", () => {
        const antes = atualizadoEm(ana);
        let erro: unknown;
        try {
          updateProfile(handle.db, ana, { pesoAlvoKg: 71 }, { agora: "2026-08-22T10:00:00.000Z" });
        } catch (e) {
          erro = e;
        }
        expect(erro).toBeInstanceOf(ProfileValidationError);
        expect((erro as ProfileValidationError).erros).toEqual([
          {
            campo: "pesoAlvoKg",
            mensagem: "Para perder peso, o peso-alvo precisa ser menor que o atual.",
          },
        ]);
        expect(getProfile(handle.db, ana)).toMatchObject({ pesoAlvoKg: 70 });
        expect(atualizadoEm(ana)).toBe(antes);
      });

      it("(c) novo alvo coerente ({pesoAlvoKg: 65}) é aceito", () => {
        expect(updateProfile(handle.db, ana, { pesoAlvoKg: 65 })).toMatchObject({
          objetivo: "perder",
          pesoAlvoKg: 65,
          pesoAtualKg: 69,
        });
      });
    });
  });

  describe("setOnboardingState", () => {
    it("concluir sem nada → faltando com todos os campos, em ordem fixa", () => {
      let erro: unknown;
      try {
        setOnboardingState(handle.db, ana, "concluir");
      } catch (e) {
        erro = e;
      }
      expect(erro).toBeInstanceOf(OnboardingIncompleteError);
      expect((erro as OnboardingIncompleteError).faltando).toEqual([
        "objetivo",
        "pesoKg",
        "alturaCm",
        "nascimento",
        "sexoCalculo",
        "atividade",
      ]);
      expect(atualizadoEm(ana)).toBeUndefined();
    });

    it("concluir sem pesagem → faltando ['pesoKg'] e nada gravado", () => {
      updateProfile(handle.db, ana, { ...COMPLETO }, { agora: "2026-04-01T00:00:00.000Z" });
      expect(() => setOnboardingState(handle.db, ana, "concluir")).toThrow(
        expect.objectContaining({ faltando: ["pesoKg"] }),
      );
      expect(getProfile(handle.db, ana).onboardingConcluidoEm).toBeNull();
      expect(atualizadoEm(ana)).toBe("2026-04-01T00:00:00.000Z");
    });

    it("concluir com perfil completo grava o timestamp e é idempotente", () => {
      updateProfile(handle.db, ana, { ...COMPLETO });
      logWeight(handle.db, ana, { data: "2026-04-01", pesoKg: 75 });
      const p = setOnboardingState(handle.db, ana, "concluir", {
        agora: "2026-04-02T09:00:00.000Z",
      });
      expect(p).toMatchObject({
        ...COMPLETO,
        pesoAtualKg: 75,
        onboardingConcluidoEm: "2026-04-02T09:00:00.000Z",
        onboardingPuladoEm: null,
      });
      expect(atualizadoEm(ana)).toBe("2026-04-02T09:00:00.000Z");

      const p2 = setOnboardingState(handle.db, ana, "concluir", {
        agora: "2026-04-03T09:00:00.000Z",
      });
      expect(p2.onboardingConcluidoEm).toBe("2026-04-02T09:00:00.000Z");
      expect(atualizadoEm(ana)).toBe("2026-04-03T09:00:00.000Z");
    });

    it("pular não exige nada, cria o perfil e preserva o primeiro timestamp", () => {
      const p = setOnboardingState(handle.db, ana, "pular", { agora: "2026-05-01T12:00:00.000Z" });
      expect(p).toEqual({ ...VAZIO, onboardingPuladoEm: "2026-05-01T12:00:00.000Z" });
      const p2 = setOnboardingState(handle.db, ana, "pular", { agora: "2026-05-02T12:00:00.000Z" });
      expect(p2.onboardingPuladoEm).toBe("2026-05-01T12:00:00.000Z");
    });

    it("pular não apaga os dados já salvos; concluir depois mantém o pulado", () => {
      updateProfile(handle.db, ana, { ...COMPLETO });
      setOnboardingState(handle.db, ana, "pular", { agora: "2026-05-01T12:00:00.000Z" });
      logWeight(handle.db, ana, { data: "2026-05-03", pesoKg: 74 });
      const p = setOnboardingState(handle.db, ana, "concluir", {
        agora: "2026-05-03T12:00:00.000Z",
      });
      expect(p).toMatchObject({
        ...COMPLETO,
        onboardingPuladoEm: "2026-05-01T12:00:00.000Z",
        onboardingConcluidoEm: "2026-05-03T12:00:00.000Z",
      });
    });
  });

  describe("pesagens", () => {
    it("pesagem do mesmo dia sobrescreve", () => {
      logWeight(handle.db, ana, { data: "2026-06-01", pesoKg: 80 });
      expect(logWeight(handle.db, ana, { data: "2026-06-01", pesoKg: 79.5 })).toEqual({
        data: "2026-06-01",
        pesoKg: 79.5,
      });
      expect(listWeights(handle.db, ana, { de: "2026-06-01", ate: "2026-06-01" })).toEqual([
        { data: "2026-06-01", pesoKg: 79.5 },
      ]);
    });

    it("latestWeight: null sem pesagem; a de maior data, não a última registrada", () => {
      expect(latestWeight(handle.db, ana)).toBeNull();
      logWeight(handle.db, ana, { data: "2026-06-10", pesoKg: 78 });
      logWeight(handle.db, ana, { data: "2026-06-05", pesoKg: 79 });
      expect(latestWeight(handle.db, ana)).toEqual({ data: "2026-06-10", pesoKg: 78 });
    });

    it("listWeights: intervalo inclusivo, ordem crescente", () => {
      for (const [data, pesoKg] of [
        ["2026-06-03", 79],
        ["2026-06-01", 80],
        ["2026-06-05", 78],
        ["2026-06-07", 77],
      ] as const) {
        logWeight(handle.db, ana, { data, pesoKg });
      }
      expect(listWeights(handle.db, ana, { de: "2026-06-01", ate: "2026-06-05" })).toEqual([
        { data: "2026-06-01", pesoKg: 80 },
        { data: "2026-06-03", pesoKg: 79 },
        { data: "2026-06-05", pesoKg: 78 },
      ]);
    });

    it("listWeights: 366 dias passa; 367 ou de > ate lança WeightRangeError", () => {
      expect(listWeights(handle.db, ana, { de: "2026-01-01", ate: "2027-01-02" })).toEqual([]);
      expect(() => listWeights(handle.db, ana, { de: "2026-01-01", ate: "2027-01-03" })).toThrow(
        WeightRangeError,
      );
      expect(() => listWeights(handle.db, ana, { de: "2026-02-01", ate: "2026-01-01" })).toThrow(
        WeightRangeError,
      );
    });

    it("a mensagem de WeightRangeError não ecoa as datas recebidas", () => {
      for (const input of [
        { de: "2026-01-01", ate: "2027-01-03" },
        { de: "2026-02-01", ate: "2026-01-01" },
        { de: "2026-13-45", ate: "2026-01-01" },
      ]) {
        let erro: unknown;
        try {
          listWeights(handle.db, ana, input);
        } catch (e) {
          erro = e;
        }
        expect(erro).toBeInstanceOf(WeightRangeError);
        const msg = (erro as Error).message;
        expect(msg).not.toContain(input.de);
        expect(msg).not.toContain(input.ate);
        expect(msg).not.toMatch(/\d{4}-\d{2}/);
      }
    });
  });

  describe("isolamento", () => {
    it("B não lê nem altera perfil/pesagem de A", () => {
      updateProfile(handle.db, ana, { ...COMPLETO, pesoAlvoKg: 65 });
      logWeight(handle.db, ana, { data: "2026-07-01", pesoKg: 75 });
      setOnboardingState(handle.db, ana, "concluir");
      const perfilAna = getProfile(handle.db, ana);

      expect(getProfile(handle.db, beto)).toEqual(VAZIO);
      expect(latestWeight(handle.db, beto)).toBeNull();
      expect(listWeights(handle.db, beto, { de: "2026-07-01", ate: "2026-07-01" })).toEqual([]);

      updateProfile(handle.db, beto, { objetivo: "ganhar", alturaCm: 190 });
      logWeight(handle.db, beto, { data: "2026-07-01", pesoKg: 90 });
      setOnboardingState(handle.db, beto, "pular");
      expect(() => setOnboardingState(handle.db, beto, "concluir")).toThrow(
        OnboardingIncompleteError,
      );

      expect(getProfile(handle.db, ana)).toEqual(perfilAna);
      expect(listWeights(handle.db, ana, { de: "2026-07-01", ate: "2026-07-01" })).toEqual([
        { data: "2026-07-01", pesoKg: 75 },
      ]);
      expect(getProfile(handle.db, beto)).toMatchObject({
        objetivo: "ganhar",
        alturaCm: 190,
        pesoAtualKg: 90,
        onboardingConcluidoEm: null,
      });
    });
  });
});
