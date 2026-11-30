import type { GoalDto, ProfileDto, SugestaoMetaDto } from "@kcal/shared";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import MetaSugeridaScreen from "../src/app/onboarding/meta";
import { todayLocal } from "../src/day/dates";
import { AVISOS_META } from "../src/onboarding/passos";
import { jsonResponse } from "./helpers";
import { apiOnboarding, corpos, lerSonda, type Rota, renderPasso } from "./onboarding-helpers";
import { PERFIL_COMPLETO } from "./profile-fixtures";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) },
}));

/** Caso "Perder padrão" do docs/ONBOARDING.md § 2.2 (números da fórmula, dado inventado). */
const SUGESTAO: SugestaoMetaDto = {
  kcal: 1870,
  proteinaG: 123,
  carboG: 228,
  gorduraG: 52,
  idade: 30,
  tmb: 1420.25,
  gastoDiario: 2201.39,
  fatorAtividade: 1.55,
  ajustePct: -15,
  pisoKcal: 1420.25,
  pisoAplicado: false,
  semDeficitSeguro: false,
  carboBaixo: false,
  pesoReferenciaKg: 68.0625,
};

const PERFIL: ProfileDto = { ...PERFIL_COMPLETO, objetivo: "perder" };
const CONCLUIDO: ProfileDto = { ...PERFIL, onboardingConcluidoEm: "2026-11-01T12:00:00.000Z" };
const META_ATUAL: GoalDto = {
  id: "g1",
  kcal: 2000,
  proteinaG: 120,
  carboG: 250,
  gorduraG: 70,
  vigenteDesde: "2026-01-01",
};

type Opcoes = {
  sugestao?: Response;
  atual?: GoalDto | null;
  /** Respostas do POST /profile/onboarding, em ordem (a última se repete). */
  concluir?: Response[];
};

function api(op: Opcoes = {}) {
  const concluir = op.concluir ?? [jsonResponse(200, CONCLUIDO)];
  let n = 0;
  const rota: Rota = ({ method, path, body }) => {
    if (method === "GET" && path.startsWith("/goals/suggestion"))
      return op.sugestao ?? jsonResponse(200, SUGESTAO);
    if (method === "GET" && path.startsWith("/goals?"))
      return op.atual
        ? jsonResponse(200, op.atual)
        : jsonResponse(404, { erro: "Nenhuma meta cadastrada" });
    if (method === "PUT" && path === "/goals")
      return jsonResponse(200, { id: "g2", ...(body as object) });
    if (method === "POST" && path === "/profile/onboarding") {
      const r = concluir[Math.min(n, concluir.length - 1)];
      n += 1;
      return r;
    }
    return undefined;
  };
  return apiOnboarding(PERFIL, rota);
}

async function renderMeta() {
  await renderPasso(<MetaSugeridaScreen />, "Sua meta.");
}

describe("Passo 06 — SUA META.", () => {
  beforeEach(() => jest.clearAllMocks());

  it("mostra a sugestão (data local na query), a grade de macros e os avisos fixos", async () => {
    const fetchMock = api();
    await renderMeta();

    expect(await screen.findByLabelText("1.870 kcal por dia sugeridas")).toBeOnTheScreen();
    expect(screen.getByLabelText("Proteína: 123 g")).toBeOnTheScreen();
    expect(screen.getByLabelText("Carboidrato: 228 g")).toBeOnTheScreen();
    expect(screen.getByLabelText("Gordura: 52 g")).toBeOnTheScreen();
    for (const aviso of AVISOS_META) expect(screen.getByText(aviso)).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Esta é uma estimativa a partir de fórmulas usadas por nutricionistas. Não substitui orientação de um profissional de saúde.",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByText("Se a relação com a comida estiver difícil, procure ajuda profissional."),
    ).toBeOnTheScreen();
    expect(corpos(fetchMock, "GET", `/goals/suggestion?data=${todayLocal()}`)).toHaveLength(1);
    // Sem meta atual: nada de "MANTER MINHA META".
    expect(screen.queryByRole("button", { name: "Manter minha meta" })).toBeNull();
  });

  it("USAR ESTA META sem editar: PUT com origem sugerida e data local, depois concluir", async () => {
    const fetchMock = api();
    await renderMeta();
    await screen.findByLabelText("1.870 kcal por dia sugeridas");

    await userEvent.setup().press(screen.getByRole("button", { name: "Usar esta meta" }));

    await waitFor(() => expect(lerSonda().pendente).toBe(false));
    expect(corpos(fetchMock, "PUT", "/goals")).toEqual([
      {
        kcal: 1870,
        proteinaG: 123,
        carboG: 228,
        gorduraG: 52,
        vigenteDesde: todayLocal(),
        origem: "sugerida",
      },
    ]);
    expect(corpos(fetchMock, "POST", "/profile/onboarding")).toEqual([{ acao: "concluir" }]);
    // PUT antes do concluir.
    const ordem = fetchMock.mock.calls.map(([url, init]) => `${init?.method ?? "GET"} ${url}`);
    expect(ordem.findIndex((x) => x.startsWith("PUT"))).toBeLessThan(
      ordem.findIndex((x) => x.includes("/profile/onboarding")),
    );
  });

  it("AJUSTAR abre os 4 campos preenchidos; número editado → origem manual", async () => {
    const fetchMock = api();
    await renderMeta();
    await screen.findByLabelText("1.870 kcal por dia sugeridas");
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Ajustar" }));
    expect(screen.getByLabelText("Calorias (kcal)").props.value).toBe("1870");
    expect(screen.getByLabelText("Proteína (g)").props.value).toBe("123");
    expect(screen.getByLabelText("Carboidrato (g)").props.value).toBe("228");
    expect(screen.getByLabelText("Gordura (g)").props.value).toBe("52");

    await user.clear(screen.getByLabelText("Carboidrato (g)"));
    await user.type(screen.getByLabelText("Carboidrato (g)"), "240");
    await user.press(screen.getByRole("button", { name: "Usar esta meta" }));

    await waitFor(() => expect(corpos(fetchMock, "PUT", "/goals")).toHaveLength(1));
    expect(corpos(fetchMock, "PUT", "/goals")[0]).toEqual({
      kcal: 1870,
      proteinaG: 123,
      carboG: 240,
      gorduraG: 52,
      vigenteDesde: todayLocal(),
      origem: "manual",
    });
  });

  it("AJUSTAR e deixar os números iguais à sugestão continua sugerida", async () => {
    const fetchMock = api();
    await renderMeta();
    await screen.findByLabelText("1.870 kcal por dia sugeridas");
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Ajustar" }));
    await user.clear(screen.getByLabelText("Gordura (g)"));
    await user.type(screen.getByLabelText("Gordura (g)"), "52");
    await user.press(screen.getByRole("button", { name: "Usar esta meta" }));

    await waitFor(() => expect(corpos(fetchMock, "PUT", "/goals")).toHaveLength(1));
    expect(corpos(fetchMock, "PUT", "/goals")[0]).toMatchObject({ origem: "sugerida" });
  });

  it("ajuste abaixo do piso: aviso neutro, e a meta ainda pode ser gravada (manual)", async () => {
    const fetchMock = api();
    await renderMeta();
    await screen.findByLabelText("1.870 kcal por dia sugeridas");
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Ajustar" }));
    await user.clear(screen.getByLabelText("Calorias (kcal)"));
    await user.type(screen.getByLabelText("Calorias (kcal)"), "1200");
    expect(
      screen.getByText(/abaixo do mínimo seguro sugerido para você \(1\.420 kcal\)/),
    ).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Usar esta meta" }));
    await waitFor(() => expect(corpos(fetchMock, "PUT", "/goals")).toHaveLength(1));
    expect(corpos(fetchMock, "PUT", "/goals")[0]).toMatchObject({ kcal: 1200, origem: "manual" });
  });

  it("campo inválido no ajuste: erro do schema, sem PUT", async () => {
    const fetchMock = api();
    await renderMeta();
    await screen.findByLabelText("1.870 kcal por dia sugeridas");
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Ajustar" }));
    await user.clear(screen.getByLabelText("Calorias (kcal)"));
    await user.press(screen.getByRole("button", { name: "Usar esta meta" }));

    expect(await screen.findByText("Calorias é obrigatório(a)")).toBeOnTheScreen();
    expect(corpos(fetchMock, "PUT", "/goals")).toHaveLength(0);
  });

  it("concluir falhou: tocar de novo não grava a meta duas vezes", async () => {
    const fetchMock = api({
      concluir: [jsonResponse(500, { erro: "Falhou ao concluir" }), jsonResponse(200, CONCLUIDO)],
    });
    await renderMeta();
    await screen.findByLabelText("1.870 kcal por dia sugeridas");
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Usar esta meta" }));
    expect(await screen.findByText("Falhou ao concluir")).toBeOnTheScreen();
    expect(lerSonda().pendente).toBe(true);

    await user.press(screen.getByRole("button", { name: "Usar esta meta" }));
    await waitFor(() => expect(lerSonda().pendente).toBe(false));
    expect(corpos(fetchMock, "PUT", "/goals")).toHaveLength(1);
    expect(corpos(fetchMock, "POST", "/profile/onboarding")).toHaveLength(2);
  });

  it("quem já tem meta: compara atual × sugerida; MANTER MINHA META conclui sem PUT", async () => {
    const fetchMock = api({ atual: META_ATUAL });
    await renderMeta();
    await screen.findByLabelText("1.870 kcal por dia sugeridas");

    expect(screen.getByLabelText("Sua meta atual: 2.000 kcal")).toBeOnTheScreen();
    expect(screen.getByText("Sugerida")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("button", { name: "Manter minha meta" }));

    await waitFor(() => expect(lerSonda().pendente).toBe(false));
    expect(corpos(fetchMock, "PUT", "/goals")).toHaveLength(0);
    expect(corpos(fetchMock, "POST", "/profile/onboarding")).toEqual([{ acao: "concluir" }]);
  });

  it("COMO CALCULAMOS expande TMB, fator, ajuste e piso", async () => {
    api();
    await renderMeta();
    await screen.findByLabelText("1.870 kcal por dia sugeridas");
    expect(screen.queryByText(/Mifflin-St Jeor/)).toBeNull();

    await userEvent.setup().press(screen.getByRole("button", { name: "Como calculamos" }));

    expect(screen.getByText(/Mifflin-St Jeor\): 1\.420 kcal/)).toBeOnTheScreen();
    expect(
      screen.getByText("Fator de atividade: × 1,55 = gasto do dia de 2.201 kcal."),
    ).toBeOnTheScreen();
    expect(screen.getByText("Ajuste do objetivo: −15% sobre o gasto do dia.")).toBeOnTheScreen();
    expect(screen.getByText(/Mínimo seguro \(piso\): 1\.420 kcal/)).toBeOnTheScreen();
    expect(screen.getByText(/68,1 kg de peso de referência/)).toBeOnTheScreen();
  });

  it("sem déficit seguro: linha neutra explicando", async () => {
    api({
      sugestao: jsonResponse(200, { ...SUGESTAO, kcal: 1110, semDeficitSeguro: true }),
    });
    await renderMeta();
    await screen.findByLabelText("1.110 kcal por dia sugeridas");

    expect(screen.getByText(/comer abaixo do gasto passaria do mínimo seguro/)).toBeOnTheScreen();
  });

  it("piso aplicado: linha neutra com o mínimo", async () => {
    api({
      sugestao: jsonResponse(200, { ...SUGESTAO, kcal: 1500, pisoKcal: 1500, pisoAplicado: true }),
    });
    await renderMeta();
    await screen.findByLabelText("1.500 kcal por dia sugeridas");

    expect(
      screen.getByText("A sugestão respeita um mínimo seguro de 1.500 kcal por dia."),
    ).toBeOnTheScreen();
  });

  it("idade fora da faixa (422): sem sugestão, só os 4 campos manuais; grava manual", async () => {
    const msg = "A sugestão automática vale para quem tem de 18 a 100 anos";
    const fetchMock = api({ sugestao: jsonResponse(422, { erro: msg }) });
    await renderMeta();
    const user = userEvent.setup();

    expect(await screen.findByText(msg)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/kcal por dia sugeridas/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Ajustar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Como calculamos" })).toBeNull();

    await user.type(screen.getByLabelText("Calorias (kcal)"), "2100");
    await user.type(screen.getByLabelText("Proteína (g)"), "100");
    await user.type(screen.getByLabelText("Carboidrato (g)"), "260");
    await user.type(screen.getByLabelText("Gordura (g)"), "70");
    await user.press(screen.getByRole("button", { name: "Usar esta meta" }));

    await waitFor(() => expect(lerSonda().pendente).toBe(false));
    expect(corpos(fetchMock, "PUT", "/goals")).toEqual([
      {
        kcal: 2100,
        proteinaG: 100,
        carboG: 260,
        gorduraG: 70,
        vigenteDesde: todayLocal(),
        origem: "manual",
      },
    ]);
  });

  it("perfil incompleto (409): mensagem e COMPLETAR DADOS leva ao passo que falta", async () => {
    api({
      sugestao: jsonResponse(409, { erro: "Complete o perfil", faltando: ["atividade"] }),
    });
    await renderMeta();

    expect(await screen.findByText("Complete o perfil")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("button", { name: "Completar dados" }));
    expect(router.replace).toHaveBeenCalledWith("/onboarding/rotina");
  });

  it("← volta para o alvo (perder) quando não há histórico", async () => {
    api();
    await renderMeta();
    jest.mocked(router.canGoBack).mockReturnValue(false);

    await userEvent.setup().press(screen.getByRole("button", { name: "Voltar" }));
    expect(router.replace).toHaveBeenCalledWith("/onboarding/alvo");
  });

  it("vigenteDesde e a query usam a data LOCAL (22:30 em São Paulo = dia seguinte em UTC)", async () => {
    jest.useFakeTimers({
      now: new Date("2026-11-13T01:30:00.000Z"),
      doNotFake: [
        "hrtime",
        "nextTick",
        "performance",
        "queueMicrotask",
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "requestIdleCallback",
        "cancelIdleCallback",
        "setImmediate",
        "clearImmediate",
        "setInterval",
        "clearInterval",
        "setTimeout",
        "clearTimeout",
      ],
    });
    try {
      expect(new Date().toISOString().slice(0, 10)).toBe("2026-11-13");
      const fetchMock = api();
      await renderMeta();
      await screen.findByLabelText("1.870 kcal por dia sugeridas");
      expect(corpos(fetchMock, "GET", "/goals/suggestion?data=2026-11-12")).toHaveLength(1);

      await userEvent.setup().press(screen.getByRole("button", { name: "Usar esta meta" }));

      await waitFor(() => expect(corpos(fetchMock, "PUT", "/goals")).toHaveLength(1));
      expect(corpos(fetchMock, "PUT", "/goals")[0]).toMatchObject({ vigenteDesde: "2026-11-12" });
    } finally {
      jest.useRealTimers();
    }
  });
});
