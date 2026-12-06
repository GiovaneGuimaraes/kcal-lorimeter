import { ApiError } from "../src/api/client";
import { getGoalSuggestion, setGoal } from "../src/api/goals";
import {
  camposAlterados,
  getProfile,
  listWeights,
  logWeight,
  OnboardingIncompleteError,
  ProfileCoherenceError,
  setOnboarding,
  updateProfile,
} from "../src/api/profile";
import { todayLocal } from "../src/day/dates";
import { callsTo } from "./day-fixtures";
import { jsonResponse, mockFetch } from "./helpers";
import { PERFIL_COMPLETO, PERFIL_CONCLUIDO, PERFIL_VAZIO } from "./profile-fixtures";

const SUGESTAO = {
  kcal: 2100,
  proteinaG: 112,
  carboG: 270,
  gorduraG: 65,
  idade: 36,
  tmb: 1550,
  gastoDiario: 2130,
  fatorAtividade: 1.375,
  ajustePct: 0,
  pisoKcal: 1200,
  pisoAplicado: false,
  semDeficitSeguro: false,
  carboBaixo: false,
  pesoReferenciaKg: 70,
  formulaTmb: "mifflin",
  gorduraPct: null,
  fonteGordura: null,
  massaMagraKg: null,
};

function body(init: RequestInit | undefined): unknown {
  return JSON.parse(String(init?.body));
}

describe("api/profile", () => {
  it("getProfile valida a resposta com o ProfileDtoSchema", async () => {
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, PERFIL_VAZIO));
    await expect(getProfile()).resolves.toEqual(PERFIL_VAZIO);
    expect(callsTo(fetchMock, "GET", "/profile")).toHaveLength(1);

    fetchMock.mockResolvedValue(jsonResponse(200, { objetivo: "outro" }));
    await expect(getProfile()).rejects.toBeInstanceOf(ApiError);
  });

  it("updateProfile manda só os campos alterados em relação ao perfil atual", async () => {
    const fetchMock = mockFetch().mockResolvedValue(
      jsonResponse(200, { ...PERFIL_COMPLETO, alturaCm: 172 }),
    );

    const novo = await updateProfile(
      { objetivo: "manter", alturaCm: 172, atividade: "leve", ritmo: undefined },
      PERFIL_COMPLETO,
    );

    expect(novo.alturaCm).toBe(172);
    const [init] = callsTo(fetchMock, "PATCH", "/profile");
    expect(body(init)).toEqual({ alturaCm: 172 });
  });

  it("updateProfile sem nada alterado não chama a API e devolve o perfil atual", async () => {
    const fetchMock = mockFetch();
    await expect(updateProfile({ objetivo: "manter" }, PERFIL_COMPLETO)).resolves.toBe(
      PERFIL_COMPLETO,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("camposAlterados: limpar o alvo (null) conta como alteração; undefined some", () => {
    const atual = { ...PERFIL_COMPLETO, objetivo: "perder" as const, pesoAlvoKg: 65 };
    expect(camposAlterados({ pesoAlvoKg: null, ritmo: undefined }, atual)).toEqual({
      pesoAlvoKg: null,
    });
    expect(camposAlterados({ pesoAlvoKg: 65 }, atual)).toEqual({});
    expect(camposAlterados({ pesoAlvoKg: 65, objetivo: "perder" })).toEqual({
      pesoAlvoKg: 65,
      objetivo: "perder",
    });
  });

  it("400 de coerência vira ProfileCoherenceError com erros por campo", async () => {
    const erros = [{ campo: "pesoAlvoKg", mensagem: "Mensagem de teste do alvo" }];
    mockFetch().mockResolvedValue(jsonResponse(400, { erro: erros[0]?.mensagem, erros }));

    const err = await updateProfile({ pesoAlvoKg: 80 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProfileCoherenceError);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ProfileCoherenceError).status).toBe(400);
    expect((err as ProfileCoherenceError).erro).toBe("Mensagem de teste do alvo");
    expect((err as ProfileCoherenceError).erros).toEqual(erros);
  });

  it("400 de validação simples ({ erro }) continua ApiError genérico", async () => {
    mockFetch().mockResolvedValue(jsonResponse(400, { erro: "Altura inválida" }));

    const err = await updateProfile({ alturaCm: 172 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).not.toBeInstanceOf(ProfileCoherenceError);
    expect((err as ApiError).erro).toBe("Altura inválida");
  });

  it("setOnboarding manda { acao } e devolve o perfil", async () => {
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, PERFIL_CONCLUIDO));

    await expect(setOnboarding("concluir")).resolves.toEqual(PERFIL_CONCLUIDO);
    expect(body(callsTo(fetchMock, "POST", "/profile/onboarding")[0])).toEqual({
      acao: "concluir",
    });
  });

  it("409 ao concluir vira OnboardingIncompleteError com faltando", async () => {
    mockFetch().mockResolvedValue(
      jsonResponse(409, { erro: "Faltam dados", faltando: ["pesoKg", "atividade"] }),
    );

    const err = await setOnboarding("concluir").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(OnboardingIncompleteError);
    expect((err as OnboardingIncompleteError).status).toBe(409);
    expect((err as OnboardingIncompleteError).faltando).toEqual(["pesoKg", "atividade"]);
  });

  it("logWeight manda pesoKg e a data recebida", async () => {
    const fetchMock = mockFetch().mockResolvedValue(
      jsonResponse(200, { data: "2026-11-12", pesoKg: 70.4 }),
    );

    await expect(logWeight({ pesoKg: 70.4, data: "2026-11-12" })).resolves.toEqual({
      data: "2026-11-12",
      pesoKg: 70.4,
    });
    expect(body(callsTo(fetchMock, "POST", "/profile/weights")[0])).toEqual({
      pesoKg: 70.4,
      data: "2026-11-12",
    });
  });

  it("listWeights manda de/ate e valida a lista", async () => {
    const lista = [
      { data: "2026-11-01", pesoKg: 71 },
      { data: "2026-11-08", pesoKg: 70.5 },
    ];
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, lista));

    await expect(listWeights({ de: "2026-11-01", ate: "2026-11-30" })).resolves.toEqual(lista);
    expect(callsTo(fetchMock, "GET", "/profile/weights?de=2026-11-01&ate=2026-11-30")).toHaveLength(
      1,
    );
  });
});

describe("api/goals (sugestão e origem)", () => {
  it("getGoalSuggestion manda a data e valida a sugestão", async () => {
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, SUGESTAO));

    await expect(getGoalSuggestion("2026-11-12")).resolves.toEqual(SUGESTAO);
    expect(callsTo(fetchMock, "GET", "/goals/suggestion?data=2026-11-12")).toHaveLength(1);
  });

  it("409 da sugestão vira OnboardingIncompleteError; 422 fica ApiError com status 422", async () => {
    const fetchMock = mockFetch().mockResolvedValue(
      jsonResponse(409, { erro: "Faltam dados do perfil", faltando: ["alturaCm"] }),
    );
    const e409 = await getGoalSuggestion("2026-11-12").catch((e: unknown) => e);
    expect(e409).toBeInstanceOf(OnboardingIncompleteError);
    expect((e409 as OnboardingIncompleteError).faltando).toEqual(["alturaCm"]);

    fetchMock.mockResolvedValue(jsonResponse(422, { erro: "Idade fora da faixa" }));
    const e422 = await getGoalSuggestion("2026-11-12").catch((e: unknown) => e);
    expect(e422).toBeInstanceOf(ApiError);
    expect(e422).not.toBeInstanceOf(OnboardingIncompleteError);
    expect((e422 as ApiError).status).toBe(422);
  });

  it("setGoal repassa origem e devolve a meta com origem", async () => {
    const meta = {
      kcal: 2100,
      proteinaG: 112,
      carboG: 270,
      gorduraG: 65,
      vigenteDesde: "2026-11-12",
      origem: "sugerida" as const,
    };
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, { id: "g1", ...meta }));

    await expect(setGoal(meta)).resolves.toMatchObject({ origem: "sugerida" });
    expect(body(callsTo(fetchMock, "PUT", "/goals")[0])).toEqual(meta);
  });
});

describe("data local (fuso dos testes: America/Sao_Paulo, UTC-3)", () => {
  // 22:30 de 12/11 em São Paulo = 01:30 de 13/11 em UTC.
  const INSTANTE = new Date("2026-11-13T01:30:00.000Z");

  beforeEach(() => {
    jest.useFakeTimers({ now: INSTANTE, doNotFake: ["setTimeout", "setImmediate", "nextTick"] });
  });
  afterEach(() => jest.useRealTimers());

  it("o fuso de teste é ≠ UTC (senão este bloco não prova nada)", () => {
    expect(new Date().toISOString().slice(0, 10)).toBe("2026-11-13");
    expect(todayLocal()).toBe("2026-11-12");
  });

  it("logWeight e getGoalSuggestion com todayLocal() mandam a data local, não a UTC", async () => {
    const fetchMock = mockFetch().mockImplementation(async (url: string) =>
      url.includes("/suggestion")
        ? jsonResponse(200, SUGESTAO)
        : jsonResponse(200, { data: "2026-11-12", pesoKg: 70 }),
    );

    await logWeight({ pesoKg: 70, data: todayLocal() });
    await getGoalSuggestion(todayLocal());

    expect(body(callsTo(fetchMock, "POST", "/profile/weights")[0])).toEqual({
      pesoKg: 70,
      data: "2026-11-12",
    });
    expect(callsTo(fetchMock, "GET", "/goals/suggestion?data=2026-11-12")).toHaveLength(1);
  });
});
