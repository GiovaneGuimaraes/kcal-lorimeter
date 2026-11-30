import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import CorpoScreen from "../src/app/onboarding/corpo";
import ObjetivoScreen from "../src/app/onboarding/objetivo";
import { todayLocal } from "../src/day/dates";
import { TEXTO_CONSENTIMENTO } from "../src/onboarding/passos";
import { jsonResponse } from "./helpers";
import { apiOnboarding, corpos, lerSonda, renderPasso } from "./onboarding-helpers";
import { PERFIL_PULADO, PERFIL_VAZIO } from "./profile-fixtures";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) },
}));

describe("Passo 01 — O QUE VOCÊ QUER?", () => {
  beforeEach(() => jest.clearAllMocks());

  it("4 objetivos como rádios; CONTINUAR desabilitado com motivo até escolher", async () => {
    apiOnboarding(PERFIL_VAZIO);
    await renderPasso(<ObjetivoScreen />, "O que você quer?");

    expect(screen.getByRole("header", { name: "Passo 01 / 06" })).toBeOnTheScreen();
    // O grupo não é "accessible" (os rádios precisam continuar focáveis), então vai pelo rótulo.
    expect(screen.getByLabelText("Objetivo").props.accessibilityRole).toBe("radiogroup");
    for (const nome of ["Perder peso", "Manter o peso", "Ganhar massa", "Só acompanhar"]) {
      expect(screen.getByRole("radio", { name: nome, checked: false })).toBeOnTheScreen();
    }
    // Passo 1 não tem "←".
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
    expect(screen.getByRole("button", { name: "Escolha um objetivo" })).toBeDisabled();
  });

  it("CONTINUAR manda PATCH /profile com o enum e vai para o passo 2", async () => {
    const fetchMock = apiOnboarding(PERFIL_VAZIO, ({ method, path, body }) =>
      method === "PATCH" && path === "/profile"
        ? jsonResponse(200, { ...PERFIL_VAZIO, ...(body as object) })
        : undefined,
    );
    await renderPasso(<ObjetivoScreen />, "O que você quer?");
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Ganhar massa" }));
    expect(screen.getByRole("radio", { name: "Ganhar massa", checked: true })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/corpo"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toEqual([
      // Alvo e ritmo já eram null: `updateProfile` não reenvia o que não mudou.
      { objetivo: "ganhar" },
    ]);
    expect(lerSonda().objetivo).toBe("ganhar");
  });

  it("voltar ao passo preserva o objetivo salvo; sem mudança não chama PATCH", async () => {
    const fetchMock = apiOnboarding({ ...PERFIL_VAZIO, objetivo: "manter" });
    await renderPasso(<ObjetivoScreen />, "O que você quer?");

    expect(screen.getByRole("radio", { name: "Manter o peso", checked: true })).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/corpo"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toHaveLength(0);
  });

  it("trocar o objetivo limpa peso-alvo e ritmo salvos", async () => {
    const salvo = {
      ...PERFIL_VAZIO,
      objetivo: "perder" as const,
      pesoAlvoKg: 60,
      ritmo: "rapido" as const,
    };
    const fetchMock = apiOnboarding(salvo, ({ method, body }) =>
      method === "PATCH" ? jsonResponse(200, { ...salvo, ...(body as object) }) : undefined,
    );
    await renderPasso(<ObjetivoScreen />, "O que você quer?");
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Só acompanhar" }));
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    expect(corpos(fetchMock, "PATCH", "/profile")).toEqual([
      { objetivo: "acompanhar", pesoAlvoKg: null, ritmo: null },
    ]);
  });

  it("PULAR POR AGORA: POST /profile/onboarding {pular} e o perfil deixa de estar pendente", async () => {
    const fetchMock = apiOnboarding(PERFIL_VAZIO, ({ method, path }) =>
      method === "POST" && path === "/profile/onboarding"
        ? jsonResponse(200, PERFIL_PULADO)
        : undefined,
    );
    await renderPasso(<ObjetivoScreen />, "O que você quer?");
    expect(lerSonda().pendente).toBe(true);

    await userEvent.setup().press(screen.getByRole("button", { name: "Pular por agora" }));

    await waitFor(() => expect(lerSonda().pendente).toBe(false));
    expect(corpos(fetchMock, "POST", "/profile/onboarding")).toEqual([{ acao: "pular" }]);
    expect(corpos(fetchMock, "PATCH", "/profile")).toHaveLength(0);
  });

  it("erro da API aparece na tela e não avança", async () => {
    apiOnboarding(PERFIL_VAZIO, ({ method }) =>
      method === "PATCH" ? jsonResponse(500, { erro: "Falhou aqui" }) : undefined,
    );
    await renderPasso(<ObjetivoScreen />, "O que você quer?");
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Perder peso" }));
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    expect(await screen.findByText("Falhou aqui")).toBeOnTheScreen();
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe("Passo 02 — SEU CORPO.", () => {
  beforeEach(() => jest.clearAllMocks());

  const comObjetivo = { ...PERFIL_VAZIO, objetivo: "perder" as const };

  it("campos vazios: CONTINUAR desabilitado com o motivo; linha de consentimento visível", async () => {
    apiOnboarding(comObjetivo);
    await renderPasso(<CorpoScreen />, "Seu corpo.");
    const user = userEvent.setup();

    expect(screen.getByRole("header", { name: "Passo 02 / 06" })).toBeOnTheScreen();
    expect(screen.getByText(TEXTO_CONSENTIMENTO)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Informe o peso" })).toBeDisabled();
    await user.type(screen.getByLabelText("Peso (kg)"), "70");
    expect(screen.getByRole("button", { name: "Informe a altura" })).toBeDisabled();
  });

  it("vírgula decimal: PATCH só com a altura e pesagem de hoje (data local) com 72.5", async () => {
    const fetchMock = apiOnboarding(comObjetivo, ({ method, path, body }) => {
      if (method === "PATCH" && path === "/profile")
        return jsonResponse(200, { ...comObjetivo, ...(body as object) });
      if (method === "POST" && path === "/profile/weights")
        return jsonResponse(200, { data: todayLocal(), pesoKg: 72.5 });
      return undefined;
    });
    await renderPasso(<CorpoScreen />, "Seu corpo.");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Peso (kg)"), "72,5");
    await user.type(screen.getByLabelText("Altura (cm)"), "168");
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/voce"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toEqual([{ alturaCm: 168 }]);
    expect(corpos(fetchMock, "POST", "/profile/weights")).toEqual([
      { pesoKg: 72.5, data: todayLocal() },
    ]);
    // O peso atual não vai no PATCH, mas o provider fica sabendo dele (voltar preserva).
    expect(lerSonda().peso).toBe(72.5);
  });

  it("a pesagem usa a data LOCAL, não a UTC (22:30 em São Paulo = dia seguinte em UTC)", async () => {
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
      // O fuso dos testes (jest.global-setup.js) é America/Sao_Paulo: UTC já é dia 13.
      expect(new Date().toISOString().slice(0, 10)).toBe("2026-11-13");
      const fetchMock = apiOnboarding(comObjetivo, ({ method, path, body }) => {
        if (method === "PATCH" && path === "/profile")
          return jsonResponse(200, { ...comObjetivo, ...(body as object) });
        if (method === "POST" && path === "/profile/weights")
          return jsonResponse(200, { data: "2026-11-12", pesoKg: 70 });
        return undefined;
      });
      await renderPasso(<CorpoScreen />, "Seu corpo.");
      const user = userEvent.setup();

      await user.type(screen.getByLabelText("Peso (kg)"), "70");
      await user.type(screen.getByLabelText("Altura (cm)"), "170");
      await user.press(screen.getByRole("button", { name: "Continuar" }));

      await waitFor(() => expect(corpos(fetchMock, "POST", "/profile/weights")).toHaveLength(1));
      expect(corpos(fetchMock, "POST", "/profile/weights")).toEqual([
        { pesoKg: 70, data: "2026-11-12" },
      ]);
    } finally {
      jest.useRealTimers();
    }
  });

  it("enquanto envia, o ← fica desabilitado", async () => {
    let responder: (r: Response) => void = () => {};
    apiOnboarding(comObjetivo, ({ method }) =>
      method === "PATCH" ? new Promise<Response>((resolve) => (responder = resolve)) : undefined,
    );
    await renderPasso(<CorpoScreen />, "Seu corpo.");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Peso (kg)"), "70");
    await user.type(screen.getByLabelText("Altura (cm)"), "170");
    expect(screen.getByRole("button", { name: "Voltar" })).toBeEnabled();
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Voltar" })).toBeDisabled());
    responder(jsonResponse(500, { erro: "Falhou" }));
    expect(await screen.findByText("Falhou")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Voltar" })).toBeEnabled();
  });

  it("fora da faixa: mensagens do schema, sem chamar a API", async () => {
    const fetchMock = apiOnboarding(comObjetivo);
    await renderPasso(<CorpoScreen />, "Seu corpo.");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Peso (kg)"), "25");
    await user.type(screen.getByLabelText("Altura (cm)"), "175,5");
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    expect(await screen.findByText("Peso deve ser de pelo menos 30 kg")).toBeOnTheScreen();
    expect(
      screen.getByText("A altura deve ser um número inteiro, em centímetros"),
    ).toBeOnTheScreen();
    expect(corpos(fetchMock, "PATCH", "/profile")).toHaveLength(0);
    expect(corpos(fetchMock, "POST", "/profile/weights")).toHaveLength(0);
  });

  it("voltar ao passo preserva os valores do servidor (peso com vírgula)", async () => {
    apiOnboarding({ ...comObjetivo, pesoAtualKg: 81.25, alturaCm: 180 });
    await renderPasso(<CorpoScreen />, "Seu corpo.");

    expect(screen.getByLabelText("Peso (kg)").props.value).toBe("81,3");
    expect(screen.getByLabelText("Altura (cm)").props.value).toBe("180");
  });

  it("voltar e CONTINUAR sem mudar nada: nem PATCH nem nova pesagem", async () => {
    const fetchMock = apiOnboarding({ ...comObjetivo, pesoAtualKg: 81.25, alturaCm: 180 });
    await renderPasso(<CorpoScreen />, "Seu corpo.");

    await userEvent.setup().press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/voce"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toHaveLength(0);
    expect(corpos(fetchMock, "POST", "/profile/weights")).toHaveLength(0);
    expect(lerSonda().peso).toBe(81.25);
  });

  it("só a altura mudou: PATCH da altura, sem nova pesagem", async () => {
    const salvo = { ...comObjetivo, pesoAtualKg: 70, alturaCm: 170 };
    const fetchMock = apiOnboarding(salvo, ({ method, body }) =>
      method === "PATCH" ? jsonResponse(200, { ...salvo, ...(body as object) }) : undefined,
    );
    await renderPasso(<CorpoScreen />, "Seu corpo.");
    const user = userEvent.setup();

    await user.clear(screen.getByLabelText("Altura (cm)"));
    await user.type(screen.getByLabelText("Altura (cm)"), "172");
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/voce"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toEqual([{ alturaCm: 172 }]);
    expect(corpos(fetchMock, "POST", "/profile/weights")).toHaveLength(0);
  });

  it("só o peso mudou: nova pesagem, sem PATCH", async () => {
    const salvo = { ...comObjetivo, pesoAtualKg: 70, alturaCm: 170 };
    const fetchMock = apiOnboarding(salvo, ({ method, path }) =>
      method === "POST" && path === "/profile/weights"
        ? jsonResponse(200, { data: todayLocal(), pesoKg: 69.4 })
        : undefined,
    );
    await renderPasso(<CorpoScreen />, "Seu corpo.");
    const user = userEvent.setup();

    await user.clear(screen.getByLabelText("Peso (kg)"));
    await user.type(screen.getByLabelText("Peso (kg)"), "69,4");
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/voce"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toHaveLength(0);
    expect(corpos(fetchMock, "POST", "/profile/weights")).toEqual([
      { pesoKg: 69.4, data: todayLocal() },
    ]);
    expect(lerSonda().peso).toBe(69.4);
  });

  it("← volta para o passo anterior", async () => {
    apiOnboarding(comObjetivo);
    await renderPasso(<CorpoScreen />, "Seu corpo.");
    jest.mocked(router.canGoBack).mockReturnValue(false);

    await userEvent.setup().press(screen.getByRole("button", { name: "Voltar" }));
    expect(router.replace).toHaveBeenCalledWith("/onboarding/objetivo");
  });

  it("400 de coerência (alvo fica incoerente com a nova altura) mostra a mensagem neutra", async () => {
    apiOnboarding(
      { ...comObjetivo, pesoAtualKg: 70, alturaCm: 165, pesoAlvoKg: 52 },
      ({ method }) =>
        method === "PATCH"
          ? jsonResponse(400, {
              erro: "Esse peso fica abaixo da faixa saudável para a sua altura.",
              erros: [
                {
                  campo: "pesoAlvoKg",
                  mensagem: "Esse peso fica abaixo da faixa saudável para a sua altura.",
                },
              ],
            })
          : undefined,
    );
    await renderPasso(<CorpoScreen />, "Seu corpo.");
    const user = userEvent.setup();

    await user.clear(screen.getByLabelText("Altura (cm)"));
    await user.type(screen.getByLabelText("Altura (cm)"), "175");
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    expect(
      await screen.findByText("Esse peso fica abaixo da faixa saudável para a sua altura."),
    ).toBeOnTheScreen();
    expect(router.push).not.toHaveBeenCalled();
  });
});
