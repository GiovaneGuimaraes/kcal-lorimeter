import { render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { deleteItemAsync } from "expo-secure-store";
import type { ReactNode } from "react";
import { Alert } from "react-native";
import HomeScreen from "../src/app/index";
import { todayLocal } from "../src/day/dates";
import { ProfileProvider } from "../src/profile/profile-store";
import { callsTo, dayFetch } from "./day-fixtures";
import { AppProviders, AUTH, jsonResponse, mockFetch, REVIEW } from "./helpers";

jest.mock("expo-secure-store", () => ({
  // Sessão já salva: a tela inicial só existe para quem está logado.
  getItemAsync: jest.fn(async () => JSON.stringify(require("./helpers").AUTH)),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));
jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: jest.fn() },
  useFocusEffect: (cb: () => void) => require("react").useEffect(() => cb(), [cb]),
}));

/** `fetch` com o painel (GET /days) respondendo e `resposta` para o resto (POST /voice...). */
function voiceFetch(resposta: Response): jest.Mock {
  return dayFetch(mockFetch(), { outras: () => resposta });
}

/** A tela inicial agora lê o perfil (card de peso): sessão + perfil + revisão. */
function HomeProviders({ children }: { children: ReactNode }) {
  return (
    <AppProviders>
      <ProfileProvider>{children}</ProfileProvider>
    </AppProviders>
  );
}

async function renderHome() {
  await render(<HomeScreen />, { wrapper: HomeProviders });
  // A sessão carrega do SecureStore no boot.
  expect(
    await screen.findByRole("button", { name: `Conta de ${AUTH.user.nome}` }),
  ).toBeOnTheScreen();
}

describe("HomeScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("texto enviado vai para POST /voice/text e navega para /revisao", async () => {
    const fetchMock = voiceFetch(jsonResponse(200, REVIEW));
    await renderHome();
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Digitar o que comeu" }));
    await user.type(screen.getByLabelText("O que você comeu?"), "200 g de arroz");
    await user.press(screen.getByRole("button", { name: "Enviar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/revisao"));
    const [init] = callsTo(fetchMock, "POST", "/voice/text");
    expect(JSON.parse(init?.body as string)).toEqual({ texto: "200 g de arroz", origem: "texto" });
  });

  it("acima da barra de voz mostra o painel de hoje (GET /days/<hoje>)", async () => {
    const fetchMock = dayFetch(mockFetch());
    await renderHome();

    // consumido 1234,6 de 2000: ainda cabem 765.
    expect(await screen.findByText("765")).toBeOnTheScreen();
    expect(screen.getByText("AINDA CABEM")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Toque e fale" })).toBeOnTheScreen();
    expect(callsTo(fetchMock, "GET", `/days/${todayLocal()}`)).toHaveLength(1);
  });

  it("texto vazio mostra erro de validação sem chamar a API", async () => {
    const fetchMock = dayFetch(mockFetch());
    await renderHome();

    const user = userEvent.setup();
    await user.press(screen.getByRole("button", { name: "Digitar o que comeu" }));
    await user.press(screen.getByRole("button", { name: "Enviar" }));

    expect(await screen.findByText("Texto é obrigatório")).toBeOnTheScreen();
    expect(callsTo(fetchMock, "POST", "/voice/text")).toHaveLength(0);
  });

  it("cabeçalho mostra as iniciais; tocar nelas abre /perfil (sem menu)", async () => {
    dayFetch(mockFetch());
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await renderHome();
    expect(screen.getByText("PT")).toBeOnTheScreen();

    await userEvent
      .setup()
      .press(screen.getByRole("button", { name: `Conta de ${AUTH.user.nome}` }));

    expect(router.push).toHaveBeenCalledWith("/perfil");
    expect(alert).not.toHaveBeenCalled();
    expect(deleteItemAsync).not.toHaveBeenCalled();
    alert.mockRestore();
  });
});
