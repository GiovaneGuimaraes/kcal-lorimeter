import type { ProfileDto } from "@kcal/shared";
import { act, userEvent, waitFor } from "@testing-library/react-native";
import { useFonts } from "expo-font";
import { router as navegar } from "expo-router";
import { renderRouter, screen } from "expo-router/testing-library";
import * as SecureStore from "expo-secure-store";
import { Text } from "react-native";
import RootLayout from "../src/app/_layout";
import LoginScreen from "../src/app/login";
import OnboardingLayout from "../src/app/onboarding/_layout";
import OnboardingIndex from "../src/app/onboarding/index";
import { SESSION_STORAGE_KEY } from "../src/auth/session";
import { useProfile } from "../src/profile/profile-store";
import { AUTH, jsonResponse, mockFetch } from "./helpers";
import { PERFIL_COMPLETO, PERFIL_CONCLUIDO, PERFIL_PULADO, PERFIL_VAZIO } from "./profile-fixtures";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

const getItem = SecureStore.getItemAsync as jest.Mock;

const telaInicial = jest.fn(() => <Text>tela inicial</Text>);

/** Rotas reais do `_layout` (e do grupo onboarding), com telas-dublê (o gate é o que está em teste). */
const rotas = {
  _layout: RootLayout,
  index: telaInicial,
  login: () => <Text>tela de login</Text>,
  cadastro: () => <Text>tela de cadastro</Text>,
  revisao: () => <Text>tela de revisão</Text>,
  meta: () => <Text>tela de meta</Text>,
  lancamento: () => <Text>tela de lançamento</Text>,
  perfil: () => <Text>tela de perfil</Text>,
  sugestao: () => <Text>tela de sugestão</Text>,
  "onboarding/_layout": OnboardingLayout,
  "onboarding/index": OnboardingIndex,
  "onboarding/objetivo": () => <Text>passo objetivo</Text>,
  "onboarding/corpo": () => <Text>passo corpo</Text>,
  "onboarding/voce": () => <Text>passo voce</Text>,
  "onboarding/rotina": () => <Text>passo rotina</Text>,
  "onboarding/alvo": () => <Text>passo alvo</Text>,
  "onboarding/meta": () => <Text>passo meta</Text>,
};

/** Passo-dublê que "pula" o onboarding entregando o perfil devolvido pela API ao provider. */
function Pular() {
  const { setProfile } = useProfile();
  return <Text onPress={() => setProfile(PERFIL_PULADO)}>pular agora</Text>;
}

/** Painel-dublê que chama `refresh()` (como o "REGISTRAR PESO" do perfil faz). */
function Recarregar() {
  const { refresh, profile } = useProfile();
  return (
    <Text onPress={() => void refresh()}>
      {profile ? "perfil recarregado" : "recarregar perfil"}
    </Text>
  );
}

/** `fetch` que responde `GET /profile` com `perfil` (e o login com `AUTH`). */
function apiCom(perfil: ProfileDto) {
  return mockFetch().mockImplementation(async (url: string) =>
    url.endsWith("/auth/login") ? jsonResponse(200, AUTH) : jsonResponse(200, perfil),
  );
}

describe("RootLayout (gate de autenticação)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useFonts).mockReturnValue([true, null]);
    apiCom(PERFIL_CONCLUIDO);
  });

  it("sem sessão salva, abrir o app leva para /login", async () => {
    getItem.mockResolvedValue(null);
    const router = await renderRouter(rotas, { initialUrl: "/" });

    expect(await screen.findByText("tela de login")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/login");
    expect(getItem).toHaveBeenCalledWith(SESSION_STORAGE_KEY);
  });

  it("sem sessão, /revisao também cai no /login", async () => {
    getItem.mockResolvedValue(null);
    const router = await renderRouter(rotas, { initialUrl: "/revisao" });

    expect(await screen.findByText("tela de login")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/login");
  });

  it.each(["/meta", "/lancamento"])("sem sessão, %s também cai no /login", async (url) => {
    getItem.mockResolvedValue(null);
    const router = await renderRouter(rotas, { initialUrl: url });

    expect(await screen.findByText("tela de login")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/login");
  });

  it("com sessão salva, abre a tela inicial", async () => {
    getItem.mockResolvedValue(JSON.stringify(AUTH));
    const router = await renderRouter(rotas, { initialUrl: "/" });

    expect(await screen.findByText("tela inicial")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/");
  });

  it("login de verdade (fetch mockado) troca para a tela inicial", async () => {
    getItem.mockResolvedValue(null);
    const router = await renderRouter({ ...rotas, login: LoginScreen }, { initialUrl: "/" });
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("E-mail"), "teste@exemplo.com");
    await user.type(screen.getByLabelText("Senha"), "senha-teste-123");
    await user.press(screen.getByRole("button", { name: /entrar/i }));

    expect(await screen.findByText("tela inicial")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/");
  });

  it("enquanto as fontes carregam, segura o indicador e não mostra tela", async () => {
    getItem.mockResolvedValue(null);
    jest.mocked(useFonts).mockReturnValue([false, null]);
    await renderRouter(rotas, { initialUrl: "/" });

    await waitFor(() => expect(getItem).toHaveBeenCalled());
    // A sessão resolve logo; mesmo assim a tela não aparece enquanto a fonte não carregou.
    await expect(screen.findByText("tela de login", {}, { timeout: 300 })).rejects.toThrow();
    expect(useFonts).toHaveBeenCalledWith(
      expect.objectContaining({ Archivo_900Black: expect.anything() }),
    );
  });

  it("se a fonte falhar, segue com a fonte do sistema em vez de travar", async () => {
    getItem.mockResolvedValue(null);
    jest.mocked(useFonts).mockReturnValue([false, new Error("falha de fonte")]);
    await renderRouter(rotas, { initialUrl: "/" });

    expect(await screen.findByText("tela de login")).toBeOnTheScreen();
  });

  it("sessão salva corrompida é tratada como sem sessão", async () => {
    getItem.mockResolvedValue("{nao-e-json");
    const router = await renderRouter(rotas, { initialUrl: "/" });

    expect(await screen.findByText("tela de login")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/login");
  });
});

describe("RootLayout (gate do onboarding)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useFonts).mockReturnValue([true, null]);
    // Sessão salva no formato de sempre (`PublicUser` sem campo novo): continua válida.
    getItem.mockResolvedValue(JSON.stringify(AUTH));
  });

  it("pendente (conta nova) → onboarding no primeiro passo; o painel nunca aparece", async () => {
    apiCom(PERFIL_VAZIO);
    const router = await renderRouter(rotas, { initialUrl: "/" });

    expect(await screen.findByText("passo objetivo")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/onboarding/objetivo");
    expect(telaInicial).not.toHaveBeenCalled();
  });

  it("pendente retoma no passo onde parou (proximoPasso)", async () => {
    apiCom({ ...PERFIL_COMPLETO, nascimento: null });
    const router = await renderRouter(rotas, { initialUrl: "/" });

    expect(await screen.findByText("passo voce")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/onboarding/voce");
  });

  it("pendente com obrigatórios completos → passo meta", async () => {
    apiCom({ ...PERFIL_COMPLETO, objetivo: "perder" });
    const router = await renderRouter(rotas, { initialUrl: "/" });

    expect(await screen.findByText("passo meta")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/onboarding/meta");
  });

  it("pendente: rota do app (/meta, /perfil) também cai no onboarding", async () => {
    apiCom(PERFIL_VAZIO);
    const router = await renderRouter(rotas, { initialUrl: "/perfil" });

    expect(await screen.findByText("passo objetivo")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/onboarding/objetivo");
  });

  it("pendente: /sugestao não aparece (cai no onboarding)", async () => {
    apiCom(PERFIL_VAZIO);
    const router = await renderRouter(rotas, { initialUrl: "/sugestao" });

    expect(await screen.findByText("passo objetivo")).toBeOnTheScreen();
    expect(screen.queryByText("tela de sugestão")).toBeNull();
    expect(router.getPathname()).toBe("/onboarding/objetivo");
  });

  it("concluído ou pulado: /sugestao disponível", async () => {
    apiCom(PERFIL_PULADO);
    const router = await renderRouter(rotas, { initialUrl: "/sugestao" });

    expect(await screen.findByText("tela de sugestão")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/sugestao");
  });

  it("concluído → painel", async () => {
    apiCom(PERFIL_CONCLUIDO);
    const router = await renderRouter(rotas, { initialUrl: "/" });

    expect(await screen.findByText("tela inicial")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/");
  });

  it("pulado → painel; /perfil disponível; /onboarding volta para o painel", async () => {
    apiCom(PERFIL_PULADO);
    const router = await renderRouter(rotas, { initialUrl: "/onboarding/objetivo" });

    expect(await screen.findByText("tela inicial")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/");

    await act(() => navegar.push("/perfil"));
    expect(await screen.findByText("tela de perfil")).toBeOnTheScreen();
  });

  it("erro de rede no GET /profile → painel (não trava o app)", async () => {
    mockFetch().mockRejectedValue(new TypeError("Network request failed"));
    const router = await renderRouter(rotas, { initialUrl: "/" });

    expect(await screen.findByText("tela inicial")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/");
  });

  it("GET /profile falhou → painel; refresh depois com perfil pendente não ejeta para o onboarding", async () => {
    const fetchMock = mockFetch().mockRejectedValue(new TypeError("Network request failed"));
    const router = await renderRouter({ ...rotas, index: Recarregar }, { initialUrl: "/" });
    expect(await screen.findByText("recarregar perfil")).toBeOnTheScreen();

    // Ex.: registrar peso no perfil chama `refresh()`, e agora o GET responde com conta nova.
    fetchMock.mockResolvedValue(jsonResponse(200, PERFIL_VAZIO));
    await userEvent.setup().press(screen.getByText("recarregar perfil"));

    expect(await screen.findByText("perfil recarregado")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/");
    expect(screen.queryByText("passo objetivo")).toBeNull();
  });

  it("enquanto o GET /profile não volta, segura o indicador e não mostra tela", async () => {
    const fetchMock = mockFetch().mockImplementation(() => new Promise<Response>(() => {}));
    await renderRouter(rotas, { initialUrl: "/" });

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await expect(screen.findByText("tela inicial", {}, { timeout: 300 })).rejects.toThrow();
    expect(screen.queryByText("passo objetivo")).toBeNull();
    expect(telaInicial).not.toHaveBeenCalled();
  });

  it("setProfile com o onboarding resolvido (ex.: pular) troca do onboarding para o painel", async () => {
    apiCom(PERFIL_VAZIO);
    const router = await renderRouter(
      { ...rotas, "onboarding/objetivo": Pular },
      { initialUrl: "/" },
    );

    await userEvent.setup().press(await screen.findByText("pular agora"));

    expect(await screen.findByText("tela inicial")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/");
  });

  it("login de conta nova (fetch mockado) leva ao onboarding, não ao painel", async () => {
    getItem.mockResolvedValue(null);
    apiCom(PERFIL_VAZIO);
    const router = await renderRouter({ ...rotas, login: LoginScreen }, { initialUrl: "/" });
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("E-mail"), "teste@exemplo.com");
    await user.type(screen.getByLabelText("Senha"), "senha-teste-123");
    await user.press(screen.getByRole("button", { name: /entrar/i }));

    expect(await screen.findByText("passo objetivo")).toBeOnTheScreen();
    expect(router.getPathname()).toBe("/onboarding/objetivo");
    expect(telaInicial).not.toHaveBeenCalled();
  });
});
