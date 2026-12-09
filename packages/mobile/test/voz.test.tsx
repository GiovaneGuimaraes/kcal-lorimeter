import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import * as Speech from "expo-speech-recognition";
import type { ReactNode } from "react";
import HomeScreen from "../src/app/index";
import { ProfileProvider } from "../src/profile/profile-store";
import {
  GENERIC_SPEECH_MESSAGE,
  MIC_DENIED_MESSAGE,
  NETWORK_MESSAGE,
  NOTHING_RECOGNIZED_MESSAGE,
  SERVICE_UNAVAILABLE_MESSAGE,
  SILENCE_MESSAGE,
  SPEECH_LANG,
} from "../src/voice/use-speech-recognizer";
import { callsTo, dayFetch } from "./day-fixtures";
import { AppProviders, AUTH, jsonResponse, mockFetch, REVIEW } from "./helpers";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => JSON.stringify(require("./helpers").AUTH)),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));
jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: jest.fn() },
  useFocusEffect: (cb: () => void) => require("react").useEffect(() => cb(), [cb]),
}));

// O mock global (jest.setup.js) expõe `__emit` para disparar os eventos do reconhecimento.
const emit = (Speech as unknown as { __emit(name: string, payload?: unknown): void }).__emit;
const mod = jest.mocked(Speech.ExpoSpeechRecognitionModule);

type PermissaoResposta = Awaited<ReturnType<typeof mod.requestPermissionsAsync>>;

const permissao = (granted: boolean, canAskAgain = true) =>
  mod.requestPermissionsAsync.mockResolvedValue({
    granted,
    canAskAgain,
    status: granted ? "granted" : "denied",
    expires: "never",
  } as Awaited<ReturnType<typeof mod.requestPermissionsAsync>>);

function voiceFetch(resposta: Response): jest.Mock {
  return dayFetch(mockFetch(), { outras: () => resposta });
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <AppProviders>
      <ProfileProvider>{children}</ProfileProvider>
    </AppProviders>
  );
}

async function renderHome() {
  await render(<HomeScreen />, { wrapper: Providers });
  expect(
    await screen.findByRole("button", { name: `Conta de ${AUTH.user.nome}` }),
  ).toBeOnTheScreen();
}

/** Toca em "Toque e fale" e simula o `start` do reconhecimento. */
async function comecar() {
  const user = userEvent.setup();
  await user.press(screen.getByRole("button", { name: "Toque e fale" }));
  await waitFor(() => expect(mod.start).toHaveBeenCalled());
  await act(async () => emit("start"));
  return user;
}

const resultado = (transcript: string, isFinal: boolean) => ({
  isFinal,
  results: [{ transcript, confidence: 0.9, segments: [] }],
});

describe("Lançamento por voz (reconhecimento do aparelho)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mod.isRecognitionAvailable.mockReturnValue(true);
    permissao(true);
  });

  it("começa em pt-BR com resultados parciais e mostra a privacidade", async () => {
    dayFetch(mockFetch());
    await renderHome();
    expect(screen.getByText(/serviço de voz do Android \(Google\)/)).toBeOnTheScreen();

    await comecar();

    expect(mod.start).toHaveBeenCalledWith(
      expect.objectContaining({ lang: SPEECH_LANG, interimResults: true }),
    );
    expect(SPEECH_LANG).toBe("pt-BR");
    expect(mod.start.mock.calls[0]?.[0].contextualStrings).toContain("whey");
    expect(await screen.findByRole("button", { name: "Toque para parar" })).toBeOnTheScreen();
    expect(screen.getByText("0:00 / 1:00")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Digitar o que comeu" })).toBeDisabled();
  });

  it("mostra o texto parcial ao vivo", async () => {
    dayFetch(mockFetch());
    await renderHome();
    await comecar();

    await act(async () => emit("result", resultado("duzentos gramas de ar", false)));
    expect(await screen.findByText("duzentos gramas de ar")).toBeOnTheScreen();
  });

  it("parar manda o texto final para POST /voice/text com origem voz e abre a revisão", async () => {
    const fetchMock = voiceFetch(jsonResponse(200, REVIEW));
    await renderHome();
    const user = await comecar();

    await act(async () => emit("result", resultado("200 gramas de arroz", true)));
    await act(async () => emit("result", resultado("e um scoop de whey", false)));
    await user.press(screen.getByRole("button", { name: "Toque para parar" }));
    expect(mod.stop).toHaveBeenCalled();
    await act(async () => emit("end"));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/revisao"));
    const [init] = callsTo(fetchMock, "POST", "/voice/text");
    expect(JSON.parse(init?.body as string)).toEqual({
      texto: "200 gramas de arroz e um scoop de whey",
      origem: "voz",
    });
    // Nada de áudio no servidor.
    expect(callsTo(fetchMock, "POST", "/voice")).toHaveLength(0);
  });

  it("nada reconhecido mostra mensagem e não chama a API", async () => {
    const fetchMock = voiceFetch(jsonResponse(200, REVIEW));
    await renderHome();
    const user = await comecar();

    await user.press(screen.getByRole("button", { name: "Toque para parar" }));
    await act(async () => emit("end"));

    expect(await screen.findByText(NOTHING_RECOGNIZED_MESSAGE)).toBeOnTheScreen();
    expect(callsTo(fetchMock, "POST", "/voice/text")).toHaveLength(0);
    expect(router.push).not.toHaveBeenCalled();
  });

  it("silêncio (no-speech) mostra o aviso de que não ouviu nada", async () => {
    voiceFetch(jsonResponse(200, REVIEW));
    await renderHome();
    await comecar();

    await act(async () => emit("error", { error: "no-speech", message: "" }));
    await act(async () => emit("end"));

    expect(await screen.findByText(SILENCE_MESSAGE)).toBeOnTheScreen();
  });

  it("silêncio depois de ter ouvido algo ainda envia o que foi reconhecido", async () => {
    const fetchMock = voiceFetch(jsonResponse(200, REVIEW));
    await renderHome();
    await comecar();

    await act(async () => emit("result", resultado("duas bananas", true)));
    await act(async () => emit("error", { error: "speech-timeout", message: "" }));
    await act(async () => emit("end"));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/revisao"));
    const [init] = callsTo(fetchMock, "POST", "/voice/text");
    expect(JSON.parse(init?.body as string)).toMatchObject({ texto: "duas bananas" });
  });

  it.each([
    ["service-not-allowed", SERVICE_UNAVAILABLE_MESSAGE],
    ["language-not-supported", SERVICE_UNAVAILABLE_MESSAGE],
    ["network", NETWORK_MESSAGE],
    ["audio-capture", GENERIC_SPEECH_MESSAGE],
  ])("erro %s mostra a mensagem certa e não envia", async (codigo, mensagem) => {
    const fetchMock = voiceFetch(jsonResponse(200, REVIEW));
    await renderHome();
    await comecar();

    await act(async () => emit("error", { error: codigo, message: "" }));
    await act(async () => emit("end"));

    expect(await screen.findByText(mensagem)).toBeOnTheScreen();
    expect(callsTo(fetchMock, "POST", "/voice/text")).toHaveLength(0);
  });

  it("abortado pelo sistema não mostra erro", async () => {
    voiceFetch(jsonResponse(200, REVIEW));
    await renderHome();
    await comecar();

    await act(async () => emit("error", { error: "aborted", message: "" }));
    await act(async () => emit("end"));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Toque e fale" })).toBeOnTheScreen(),
    );
    expect(screen.queryByText(GENERIC_SPEECH_MESSAGE)).toBeNull();
  });

  it("serviço de voz indisponível no aparelho: avisa sem pedir permissão", async () => {
    mod.isRecognitionAvailable.mockReturnValue(false);
    dayFetch(mockFetch());
    await renderHome();

    await userEvent.setup().press(screen.getByRole("button", { name: "Toque e fale" }));

    expect(await screen.findByText(SERVICE_UNAVAILABLE_MESSAGE)).toBeOnTheScreen();
    expect(mod.start).not.toHaveBeenCalled();
  });

  it("permissão negada mostra orientação e não começa", async () => {
    permissao(false);
    dayFetch(mockFetch());
    await renderHome();

    await userEvent.setup().press(screen.getByRole("button", { name: "Toque e fale" }));

    expect(await screen.findByText(MIC_DENIED_MESSAGE)).toBeOnTheScreen();
    expect(mod.start).not.toHaveBeenCalled();
  });

  it("permissão negada reabilita o botão: dá para tocar de novo e, concedida, começa", async () => {
    permissao(false);
    dayFetch(mockFetch());
    await renderHome();
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Toque e fale" }));
    expect(await screen.findByText(MIC_DENIED_MESSAGE)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Toque e fale" })).toBeEnabled();

    permissao(true);
    await user.press(screen.getByRole("button", { name: "Toque e fale" }));
    await waitFor(() => expect(mod.start).toHaveBeenCalledTimes(1));
    expect(mod.requestPermissionsAsync).toHaveBeenCalledTimes(2);
  });

  it("negada sem poder perguntar de novo oferece abrir as configurações", async () => {
    permissao(false, false);
    dayFetch(mockFetch());
    await renderHome();

    await userEvent.setup().press(screen.getByRole("button", { name: "Toque e fale" }));

    expect(await screen.findByRole("button", { name: "Abrir configurações" })).toBeOnTheScreen();
  });

  it("permissão revogada durante (not-allowed) cai no mesmo aviso", async () => {
    dayFetch(mockFetch());
    await renderHome();
    await comecar();

    await act(async () => emit("error", { error: "not-allowed", message: "" }));
    await act(async () => emit("end"));

    expect(await screen.findByText(MIC_DENIED_MESSAGE)).toBeOnTheScreen();
  });

  it("erro da API ao enviar o texto reconhecido aparece na tela", async () => {
    voiceFetch(
      jsonResponse(502, { erro: "Não consegui interpretar agora. Tente de novo ou digite." }),
    );
    await renderHome();
    const user = await comecar();

    await act(async () => emit("result", resultado("arroz", true)));
    await user.press(screen.getByRole("button", { name: "Toque para parar" }));
    await act(async () => emit("end"));

    expect(
      await screen.findByText("Não consegui interpretar agora. Tente de novo ou digite."),
    ).toBeOnTheScreen();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("frase longa demais (> 500 caracteres) pede para falar menos, sem chamar a API", async () => {
    const fetchMock = voiceFetch(jsonResponse(200, REVIEW));
    await renderHome();
    const user = await comecar();

    await act(async () => emit("result", resultado(`${"arroz ".repeat(100)}`, true)));
    await user.press(screen.getByRole("button", { name: "Toque para parar" }));
    await act(async () => emit("end"));

    expect(await screen.findByText(/Frase muito longa/)).toBeOnTheScreen();
    expect(callsTo(fetchMock, "POST", "/voice/text")).toHaveLength(0);
  });

  it("para sozinho em 60 s e envia o que ouviu", async () => {
    const fetchMock = voiceFetch(jsonResponse(200, REVIEW));
    let agora = 1_000_000;
    const now = jest.spyOn(Date, "now").mockImplementation(() => agora);
    try {
      await renderHome();
      await comecar();
      await act(async () => emit("result", resultado("um ovo", true)));

      agora += 60_000;
      await waitFor(() => expect(mod.stop).toHaveBeenCalled());
      await act(async () => emit("end"));
      await waitFor(() => expect(router.push).toHaveBeenCalledWith("/revisao"));
      expect(callsTo(fetchMock, "POST", "/voice/text")).toHaveLength(1);
    } finally {
      now.mockRestore();
    }
  });

  it("sair da tela ouvindo cancela o reconhecimento", async () => {
    dayFetch(mockFetch());
    await renderHome();
    await comecar();

    await screen.unmount();

    expect(mod.abort).toHaveBeenCalled();
  });

  it("duplo toque enquanto pede a permissão pede uma vez só e inicia uma vez só", async () => {
    let liberar: (v: PermissaoResposta) => void = () => {};
    mod.requestPermissionsAsync.mockReturnValue(
      new Promise((resolve) => {
        liberar = resolve;
      }) as ReturnType<typeof mod.requestPermissionsAsync>,
    );
    dayFetch(mockFetch());
    await renderHome();
    const user = userEvent.setup();

    const botao = screen.getByRole("button", { name: "Toque e fale" });
    await user.press(botao);
    await user.press(botao);
    expect(mod.requestPermissionsAsync).toHaveBeenCalledTimes(1);

    await act(async () =>
      liberar({
        granted: true,
        canAskAgain: true,
        status: "granted",
        expires: "never",
      } as PermissaoResposta),
    );
    await waitFor(() => expect(mod.start).toHaveBeenCalledTimes(1));
  });

  it("tela desmontada enquanto pede a permissão: não inicia o reconhecimento", async () => {
    let liberar: (v: PermissaoResposta) => void = () => {};
    mod.requestPermissionsAsync.mockReturnValue(
      new Promise((resolve) => {
        liberar = resolve;
      }) as ReturnType<typeof mod.requestPermissionsAsync>,
    );
    const erros = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      dayFetch(mockFetch());
      await renderHome();
      await userEvent.setup().press(screen.getByRole("button", { name: "Toque e fale" }));
      await waitFor(() => expect(mod.requestPermissionsAsync).toHaveBeenCalled());

      await screen.unmount();
      await act(async () =>
        liberar({
          granted: true,
          canAskAgain: true,
          status: "granted",
          expires: "never",
        } as PermissaoResposta),
      );

      expect(mod.start).not.toHaveBeenCalled();
      expect(erros).not.toHaveBeenCalled();
    } finally {
      erros.mockRestore();
    }
  });
});
