import type { ProfileDto } from "@kcal/shared";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import VoceScreen from "../src/app/onboarding/voce";
import { TEXTO_SEXO_TROCADO } from "../src/onboarding/composicao";
import { jsonResponse } from "./helpers";
import { apiOnboarding, corpos, renderPasso } from "./onboarding-helpers";
import { PERFIL_VAZIO } from "./profile-fixtures";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) },
}));

/** Dados inventados. */
const BASE: ProfileDto = { ...PERFIL_VAZIO, objetivo: "perder", alturaCm: 165, pesoAtualKg: 70 };
const anoHa30 = String(new Date().getFullYear() - 30);

function api(perfil: ProfileDto) {
  return apiOnboarding(perfil, ({ method, path, body }) =>
    method === "PATCH" && path === "/profile"
      ? jsonResponse(200, { ...perfil, ...(body as object) })
      : undefined,
  );
}

async function preencherData(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Dia"), "5");
  await user.type(screen.getByLabelText("Mês"), "3");
  await user.type(screen.getByLabelText("Ano"), anoHa30);
}

describe("Passo 03 — composição corporal (opcional)", () => {
  beforeEach(() => jest.clearAllMocks());

  it("só aparece depois que o sexo é escolhido; feminino mostra 6 silhuetas com as faixas dele", async () => {
    api(BASE);
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    expect(screen.queryByText("Composição corporal (opcional)")).toBeNull();
    await user.press(screen.getByRole("radio", { name: "Feminino" }));

    expect(screen.getByText("Composição corporal (opcional)")).toBeOnTheScreen();
    expect(screen.getAllByRole("radio", { name: /^Silhueta \d$/ })).toHaveLength(6);
    expect(screen.getByText("14–18%")).toBeOnTheScreen();
    expect(screen.getByText("38–44%")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Não sei", checked: true })).toBeOnTheScreen();
    expect(
      screen.getByText(/Ajuda a estimar melhor o seu gasto: músculo e gordura pesam diferente/),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Sei meu percentual de gordura (%)")).toBeOnTheScreen();
    // Neutro: nenhum rótulo de corpo.
    expect(screen.queryByText(/magro|gordo|obeso|ideal|sobrepeso/i)).toBeNull();
  });

  it("as faixas mudam com o sexo (masculino e prefiro não dizer)", async () => {
    api(BASE);
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Masculino" }));
    expect(screen.getByText("6–10%")).toBeOnTheScreen();
    expect(screen.getByText("30–36%")).toBeOnTheScreen();
    await user.press(screen.getByRole("radio", { name: "Prefiro não dizer" }));
    expect(screen.getByText("10–14%")).toBeOnTheScreen();
    expect(screen.queryByText("6–10%")).toBeNull();
  });

  it("escolher a silhueta 2 e informar o percentual: os dois vão no PATCH", async () => {
    const fetchMock = api(BASE);
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    await preencherData(user);
    await user.press(screen.getByRole("radio", { name: "Masculino" }));
    await user.press(screen.getByRole("radio", { name: "Silhueta 2" }));
    expect(screen.getByRole("radio", { name: "Silhueta 2", checked: true })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Não sei", checked: false })).toBeOnTheScreen();
    await user.type(screen.getByLabelText("Sei meu percentual de gordura (%)"), "12,5");
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/rotina"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toEqual([
      expect.objectContaining({ sexoCalculo: "masculino", tipoCorpo: 2, gorduraPct: 12.5 }),
    ]);
  });

  it("NÃO SEI (padrão) segue o cálculo atual: nada de composição no PATCH", async () => {
    const fetchMock = api(BASE);
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    await preencherData(user);
    await user.press(screen.getByRole("radio", { name: "Feminino" }));
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/rotina"));
    const [body] = corpos(fetchMock, "PATCH", "/profile") as Record<string, unknown>[];
    expect(body).toBeDefined();
    expect(body).not.toHaveProperty("tipoCorpo");
    expect(body).not.toHaveProperty("gorduraPct");
  });

  it("voltar com uma silhueta salva: ela vem marcada; trocar para NÃO SEI limpa (null)", async () => {
    const fetchMock = api({
      ...BASE,
      nascimento: "1990-03-05",
      sexoCalculo: "feminino",
      tipoCorpo: 4,
      gorduraPct: 27,
    });
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    expect(screen.getByRole("radio", { name: "Silhueta 4", checked: true })).toBeOnTheScreen();
    expect(screen.getByLabelText("Sei meu percentual de gordura (%)").props.value).toBe("27");
    await user.press(screen.getByRole("radio", { name: "Não sei" }));
    await user.clear(screen.getByLabelText("Sei meu percentual de gordura (%)"));
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/rotina"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toEqual([{ tipoCorpo: null, gorduraPct: null }]);
  });

  it("percentual fora de 3–60: mensagem e nenhum PATCH", async () => {
    const fetchMock = api(BASE);
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    await preencherData(user);
    await user.press(screen.getByRole("radio", { name: "Feminino" }));
    await user.type(screen.getByLabelText("Sei meu percentual de gordura (%)"), "2");
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    expect(
      await screen.findByText("O percentual de gordura deve ser de pelo menos 3%"),
    ).toBeOnTheScreen();
    expect(corpos(fetchMock, "PATCH", "/profile")).toHaveLength(0);
  });
});

describe("trocar o sexo depois de escolher a silhueta", () => {
  beforeEach(() => jest.clearAllMocks());

  it("passo 3: desmarca a silhueta, avisa, mantém o percentual e não manda tipoCorpo", async () => {
    const fetchMock = api(BASE);
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    await preencherData(user);
    await user.press(screen.getByRole("radio", { name: "Masculino" }));
    await user.press(screen.getByRole("radio", { name: "Silhueta 2" }));
    await user.type(screen.getByLabelText("Sei meu percentual de gordura (%)"), "14");
    expect(screen.queryByText(TEXTO_SEXO_TROCADO)).toBeNull();

    await user.press(screen.getByRole("radio", { name: "Feminino" }));

    expect(screen.getByText(TEXTO_SEXO_TROCADO)).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Não sei", checked: true })).toBeOnTheScreen();
    expect(screen.getByLabelText("Sei meu percentual de gordura (%)").props.value).toBe("14");
    // Escolher de novo some com o aviso.
    await user.press(screen.getByRole("radio", { name: "Silhueta 3" }));
    expect(screen.queryByText(TEXTO_SEXO_TROCADO)).toBeNull();
    await user.press(screen.getByRole("radio", { name: "Não sei" }));
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/rotina"));
    const [body] = corpos(fetchMock, "PATCH", "/profile") as Record<string, unknown>[];
    expect(body).toMatchObject({ sexoCalculo: "feminino", gorduraPct: 14 });
    expect(body).not.toHaveProperty("tipoCorpo");
  });

  it("sem silhueta escolhida, trocar o sexo não mostra aviso nenhum", async () => {
    api(BASE);
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Masculino" }));
    await user.press(screen.getByRole("radio", { name: "Feminino" }));
    expect(screen.queryByText(TEXTO_SEXO_TROCADO)).toBeNull();
  });

  it("voltar com silhueta salva e trocar o sexo: limpa no PATCH (null) e avisa", async () => {
    const fetchMock = api({
      ...BASE,
      nascimento: "1990-03-05",
      sexoCalculo: "masculino",
      tipoCorpo: 3,
    });
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Prefiro não dizer" }));
    expect(screen.getByText(TEXTO_SEXO_TROCADO)).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/rotina"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toEqual([
      { sexoCalculo: "nao_informado", tipoCorpo: null },
    ]);
  });
});
