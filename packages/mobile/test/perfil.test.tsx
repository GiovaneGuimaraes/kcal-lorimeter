import type { ProfileDto } from "@kcal/shared";
import { act, fireEvent, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { deleteItemAsync } from "expo-secure-store";
import type { ReactNode } from "react";
import { Text } from "react-native";
import PerfilScreen, { AVISO_ESTIMATIVA } from "../src/app/perfil";
import { SessionProvider } from "../src/auth/session";
import { todayLocal } from "../src/day/dates";
import { TEXTO_SEXO_TROCADO } from "../src/onboarding/composicao";
import { ProfileProvider } from "../src/profile/profile-store";
import { ReviewProvider, useReview } from "../src/voice/review-store";
import { GOAL } from "./day-fixtures";
import { jsonResponse, mockFetch, REVIEW } from "./helpers";
import { PERFIL_CONCLUIDO, PERFIL_PULADO } from "./profile-fixtures";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => JSON.stringify(require("./helpers").AUTH)),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));
jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: jest.fn() },
  useFocusEffect: (cb: () => void) => require("react").useEffect(() => cb(), [cb]),
}));

function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <ProfileProvider>
        <ReviewProvider initialReview={REVIEW}>
          {children}
          <EstadoRevisao />
        </ReviewProvider>
      </ProfileProvider>
    </SessionProvider>
  );
}

function EstadoRevisao() {
  const { review } = useReview();
  return <Text>{review ? "com revisão" : "sem revisão"}</Text>;
}

type Opcoes = {
  perfil?: ProfileDto;
  meta?: object | null;
  pesagens?: { data: string; pesoKg: number }[];
  patch?: (body: Record<string, unknown>) => Response;
};

/** `fetch` do app: GET /profile, /goals, /profile/weights; PATCH e POST configuráveis. */
function api(opcoes: Opcoes = {}): jest.Mock {
  const perfil = opcoes.perfil ?? PERFIL_CONCLUIDO;
  return mockFetch().mockImplementation(async (url: string, init: RequestInit = {}) => {
    const caminho = String(url).replace(/^https?:\/\/[^/]+/, "");
    const metodo = init.method ?? "GET";
    if (metodo === "GET" && caminho === "/profile") return jsonResponse(200, perfil);
    if (metodo === "GET" && caminho.startsWith("/goals?")) {
      return opcoes.meta === null
        ? jsonResponse(404, { erro: "sem meta" })
        : jsonResponse(200, opcoes.meta ?? GOAL);
    }
    if (metodo === "GET" && caminho.startsWith("/profile/weights?")) {
      return jsonResponse(200, opcoes.pesagens ?? []);
    }
    if (metodo === "PATCH" && caminho === "/profile") {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      return opcoes.patch ? opcoes.patch(body) : jsonResponse(200, { ...perfil, ...body });
    }
    if (metodo === "POST" && caminho === "/profile/weights") {
      const body = JSON.parse(String(init.body)) as { pesoKg: number; data: string };
      return jsonResponse(200, body);
    }
    return jsonResponse(204);
  });
}

function chamadas(fetchMock: jest.Mock, metodo: string, caminho: string) {
  return fetchMock.mock.calls.filter(([url, init]) => {
    const c = String(url).replace(/^https?:\/\/[^/]+/, "");
    return c === caminho && ((init as RequestInit | undefined)?.method ?? "GET") === metodo;
  });
}

async function renderPerfil() {
  await render(<PerfilScreen />, { wrapper: Providers });
  expect(await screen.findByText("OBJETIVO E DADOS")).toBeOnTheScreen();
}

describe("PerfilScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("editar a atividade manda PATCH só com `atividade` e não mexe na meta", async () => {
    const fetchMock = api();
    await renderPerfil();
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Alto" }));
    await user.press(screen.getByRole("button", { name: "Salvar dados" }));

    await waitFor(() => expect(chamadas(fetchMock, "PATCH", "/profile")).toHaveLength(1));
    const [, init] = chamadas(fetchMock, "PATCH", "/profile")[0] ?? [];
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({ atividade: "alto" });
    expect(chamadas(fetchMock, "PUT", "/goals")).toHaveLength(0);
    expect(await screen.findByText("Dados salvos.")).toBeOnTheScreen();
  });

  it("composição corporal opcional: escolher silhueta e percentual manda só esses campos; NÃO SEI limpa", async () => {
    const fetchMock = api();
    await renderPerfil();
    const user = userEvent.setup();

    // Quem já tinha concluído não é obrigado a responder: nada marcado, "Não sei" por padrão.
    expect(screen.getByRole("radio", { name: "Não sei", checked: true })).toBeOnTheScreen();
    await user.press(screen.getByRole("radio", { name: "Silhueta 3" }));
    await user.type(screen.getByLabelText("Sei meu percentual de gordura (%)"), "17,5");
    await user.press(screen.getByRole("button", { name: "Salvar dados" }));

    await waitFor(() => expect(chamadas(fetchMock, "PATCH", "/profile")).toHaveLength(1));
    const [, init] = chamadas(fetchMock, "PATCH", "/profile")[0] ?? [];
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({
      tipoCorpo: 3,
      gorduraPct: 17.5,
    });
    expect(await screen.findByText("Dados salvos.")).toBeOnTheScreen();

    await user.press(screen.getByRole("radio", { name: "Não sei" }));
    await user.clear(screen.getByLabelText("Sei meu percentual de gordura (%)"));
    await user.press(screen.getByRole("button", { name: "Salvar dados" }));
    await waitFor(() => expect(chamadas(fetchMock, "PATCH", "/profile")).toHaveLength(2));
    const [, init2] = chamadas(fetchMock, "PATCH", "/profile")[1] ?? [];
    expect(JSON.parse(String((init2 as RequestInit).body))).toEqual({
      tipoCorpo: null,
      gorduraPct: null,
    });
  });

  it("trocar o sexo com silhueta salva: desmarca, avisa, mantém o percentual e manda tipoCorpo: null", async () => {
    const fetchMock = api({
      perfil: { ...PERFIL_CONCLUIDO, sexoCalculo: "masculino", tipoCorpo: 3, gorduraPct: 17.5 },
    });
    await renderPerfil();
    const user = userEvent.setup();

    expect(screen.getByRole("radio", { name: "Silhueta 3", checked: true })).toBeOnTheScreen();
    await user.press(screen.getByRole("radio", { name: "Feminino" }));

    expect(screen.getByText(TEXTO_SEXO_TROCADO)).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Não sei", checked: true })).toBeOnTheScreen();
    expect(screen.getByLabelText("Sei meu percentual de gordura (%)").props.value).toBe("17,5");
    await user.press(screen.getByRole("button", { name: "Salvar dados" }));

    await waitFor(() => expect(chamadas(fetchMock, "PATCH", "/profile")).toHaveLength(1));
    const [, init] = chamadas(fetchMock, "PATCH", "/profile")[0] ?? [];
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({
      sexoCalculo: "feminino",
      tipoCorpo: null,
    });
  });

  it("percentual inválido no perfil: mensagem no campo e nenhum PATCH", async () => {
    const fetchMock = api();
    await renderPerfil();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Sei meu percentual de gordura (%)"), "75");
    await user.press(screen.getByRole("button", { name: "Salvar dados" }));

    expect(
      await screen.findByText("O percentual de gordura deve ser de no máximo 60%"),
    ).toBeOnTheScreen();
    expect(chamadas(fetchMock, "PATCH", "/profile")).toHaveLength(0);
  });

  it("sem alteração não chama a API", async () => {
    const fetchMock = api();
    await renderPerfil();

    await userEvent.setup().press(screen.getByRole("button", { name: "Salvar dados" }));

    expect(await screen.findByText("Nada mudou.")).toBeOnTheScreen();
    expect(chamadas(fetchMock, "PATCH", "/profile")).toHaveLength(0);
  });

  it("registrar peso faz POST com a data local (não a UTC), em fuso ≠ UTC", async () => {
    // 29/11 22:00 em São Paulo (UTC-3) já é 30/11 01:00 UTC.
    jest.useFakeTimers({ now: new Date("2026-11-30T01:00:00.000Z") });
    try {
      expect(todayLocal()).toBe("2026-11-29");
      const fetchMock = api();
      await render(<PerfilScreen />, { wrapper: Providers });
      expect(await screen.findByText("OBJETIVO E DADOS")).toBeOnTheScreen();
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

      const campo = screen.getByLabelText("Peso atual (kg)");
      await user.clear(campo);
      await user.type(campo, "69,5");
      await user.press(screen.getByRole("button", { name: "Registrar peso" }));

      await waitFor(() => expect(chamadas(fetchMock, "POST", "/profile/weights")).toHaveLength(1));
      const [, init] = chamadas(fetchMock, "POST", "/profile/weights")[0] ?? [];
      expect(JSON.parse(String((init as RequestInit).body))).toEqual({
        pesoKg: 69.5,
        data: "2026-11-29",
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it("peso inválido mostra erro e não chama a API", async () => {
    const fetchMock = api();
    await renderPerfil();
    const user = userEvent.setup();

    const campo = screen.getByLabelText("Peso atual (kg)");
    await user.clear(campo);
    await user.type(campo, "10");
    await user.press(screen.getByRole("button", { name: "Registrar peso" }));

    expect(await screen.findByText("Peso deve ser de pelo menos 30 kg")).toBeOnTheScreen();
    expect(chamadas(fetchMock, "POST", "/profile/weights")).toHaveLength(0);
  });

  it("lista as últimas pesagens, mais recente primeiro", async () => {
    api({
      pesagens: [
        { data: "2026-11-10", pesoKg: 71 },
        { data: "2026-11-20", pesoKg: 70.4 },
      ],
    });
    await renderPerfil();

    expect(await screen.findByText("20/11")).toBeOnTheScreen();
    expect(screen.getByText("70,4 kg")).toBeOnTheScreen();
    expect(screen.getByText("10/11")).toBeOnTheScreen();
  });

  it("erro de coerência do servidor aparece no campo; limpar o alvo manda só pesoAlvoKg: null", async () => {
    const perfil: ProfileDto = {
      ...PERFIL_CONCLUIDO,
      objetivo: "perder",
      pesoAtualKg: 70,
      pesoAlvoKg: 60,
    };
    const mensagem = "Para perder peso, o peso-alvo precisa ser menor que o atual.";
    const fetchMock = api({
      perfil,
      patch: (body) =>
        "pesoAlvoKg" in body && body.pesoAlvoKg !== null
          ? jsonResponse(400, { erro: mensagem, erros: [{ campo: "pesoAlvoKg", mensagem }] })
          : jsonResponse(200, { ...perfil, ...body }),
    });
    await renderPerfil();
    const user = userEvent.setup();

    const campo = screen.getByLabelText("Peso-alvo (kg)");
    await user.clear(campo);
    await user.type(campo, "75");
    await user.press(screen.getByRole("button", { name: "Salvar dados" }));
    expect(await screen.findByText(mensagem)).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Limpar peso-alvo" }));
    await waitFor(() => expect(chamadas(fetchMock, "PATCH", "/profile")).toHaveLength(2));
    const [, init] = chamadas(fetchMock, "PATCH", "/profile")[1] ?? [];
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({ pesoAlvoKg: null });
    await waitFor(() => expect(screen.queryByText(mensagem)).toBeNull());
  });

  it("mostra a meta com origem e o aviso fixo; sugerida traz a data", async () => {
    api({ meta: { ...GOAL, vigenteDesde: "2026-11-05", origem: "sugerida" } });
    await renderPerfil();

    expect(await screen.findByText("SUGERIDA EM 05/11")).toBeOnTheScreen();
    expect(screen.getByText(AVISO_ESTIMATIVA)).toBeOnTheScreen();
  });

  it("meta sem origem é MANUAL", async () => {
    api();
    await renderPerfil();
    expect(await screen.findByText("MANUAL")).toBeOnTheScreen();
  });

  it("quem pulou o onboarding vê COMPLETAR PERFIL; quem concluiu não", async () => {
    api({ perfil: PERFIL_PULADO });
    await renderPerfil();
    expect(screen.getByText("COMPLETAR PERFIL")).toBeOnTheScreen();
    expect(screen.getByText(/completar os dados abaixo e tocar em RECALCULAR/)).toBeOnTheScreen();
  });

  it("concluído não vê COMPLETAR PERFIL", async () => {
    api();
    await renderPerfil();
    expect(screen.queryByText("COMPLETAR PERFIL")).toBeNull();
  });

  it("SAIR encerra a sessão e zera a revisão pendente (F-2)", async () => {
    api();
    await renderPerfil();
    expect(screen.getByText("com revisão")).toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole("button", { name: "Sair" }));

    expect(await screen.findByText("sem revisão")).toBeOnTheScreen();
    expect(deleteItemAsync).toHaveBeenCalled();
  });

  it("perder com ritmo rápido → manter manda objetivo e limpa alvo e ritmo", async () => {
    const perfil: ProfileDto = {
      ...PERFIL_CONCLUIDO,
      objetivo: "perder",
      pesoAtualKg: 70,
      pesoAlvoKg: 60,
      ritmo: "rapido",
    };
    const fetchMock = api({ perfil });
    await renderPerfil();
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Manter o peso" }));
    await user.press(screen.getByRole("button", { name: "Salvar dados" }));

    await waitFor(() => expect(chamadas(fetchMock, "PATCH", "/profile")).toHaveLength(1));
    const [, init] = chamadas(fetchMock, "PATCH", "/profile")[0] ?? [];
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({
      objetivo: "manter",
      pesoAlvoKg: null,
      ritmo: null,
    });
  });

  it("erro de coerência em campo oculto aparece na mensagem geral (não some)", async () => {
    const mensagem = "O ritmo rápido só vale para perder peso.";
    api({
      patch: () => jsonResponse(400, { erro: mensagem, erros: [{ campo: "ritmo", mensagem }] }),
    });
    await renderPerfil();
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Alto" }));
    await user.press(screen.getByRole("button", { name: "Salvar dados" }));

    expect(await screen.findByText(mensagem)).toBeOnTheScreen();
  });

  it("dois toques seguidos em Salvar mandam um único PATCH", async () => {
    let liberar: (r: Response) => void = () => {};
    const pendente = new Promise<Response>((resolve) => {
      liberar = resolve;
    });
    const fetchMock = api();
    const base = fetchMock.getMockImplementation() as (
      u: string,
      i?: RequestInit,
    ) => Promise<Response>;
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      init?.method === "PATCH" ? pendente : base(url, init),
    );
    await renderPerfil();
    await userEvent.setup().press(screen.getByRole("radio", { name: "Alto" }));
    const botao = screen.getByRole("button", { name: "Salvar dados" });

    // Os dois toques no mesmo ciclo, antes de o estado `salvando` renderizar.
    await act(async () => {
      fireEvent.press(botao);
      fireEvent.press(botao);
    });

    expect(chamadas(fetchMock, "PATCH", "/profile")).toHaveLength(1);
    await act(async () => {
      liberar(jsonResponse(200, { ...PERFIL_CONCLUIDO, atividade: "alto" }));
    });
  });

  it("peso gravado mas refresh do perfil falhou: 'Peso registrado.' e aviso separado", async () => {
    const fetchMock = api();
    await renderPerfil();
    const base = fetchMock.getMockImplementation() as (
      u: string,
      i?: RequestInit,
    ) => Promise<Response>;
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      (init?.method ?? "GET") === "GET" && String(url).endsWith("/profile")
        ? jsonResponse(500, { erro: "falhou" })
        : base(url, init),
    );
    const user = userEvent.setup();

    const campo = screen.getByLabelText("Peso atual (kg)");
    await user.clear(campo);
    await user.type(campo, "69");
    await user.press(screen.getByRole("button", { name: "Registrar peso" }));

    expect(await screen.findByText("Peso registrado.")).toBeOnTheScreen();
    expect(
      await screen.findByText("Peso registrado, mas não foi possível atualizar os dados na tela."),
    ).toBeOnTheScreen();
  });

  it("Editar meta abre /meta", async () => {
    api();
    await renderPerfil();
    await userEvent.setup().press(screen.getByRole("button", { name: "Editar meta" }));
    expect(router.push).toHaveBeenCalledWith("/meta");
  });

  it("rótulos de objetivo, sexo e atividade são os mesmos do onboarding", async () => {
    api();
    await renderPerfil();

    for (const nome of ["Perder peso", "Manter o peso", "Ganhar massa", "Só acompanhar"]) {
      expect(screen.getByRole("radio", { name: nome })).toBeOnTheScreen();
    }
    expect(screen.getByRole("radio", { name: "Prefiro não dizer" })).toBeOnTheScreen();
    expect(screen.queryByText("Prefiro não informar")).toBeNull();
    expect(screen.getByText("Sentado quase o dia todo, sem treino.")).toBeOnTheScreen();
  });

  it("RECALCULAR SUGESTÃO abre /sugestao", async () => {
    api({ perfil: PERFIL_PULADO });
    await renderPerfil();
    await userEvent.setup().press(screen.getByRole("button", { name: "Recalcular sugestão" }));
    expect(router.push).toHaveBeenCalledWith("/sugestao");
  });
});
