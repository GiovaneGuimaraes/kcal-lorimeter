import type { ProfileDto } from "@kcal/shared";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import AlvoScreen from "../src/app/onboarding/alvo";
import CorpoScreen from "../src/app/onboarding/corpo";
import RotinaScreen from "../src/app/onboarding/rotina";
import VoceScreen from "../src/app/onboarding/voce";
import { TEXTO_SEXO } from "../src/onboarding/passos";
import { jsonResponse } from "./helpers";
import { apiOnboarding, corpos, lerSonda, renderPasso } from "./onboarding-helpers";
import { PERFIL_VAZIO } from "./profile-fixtures";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) },
}));

/** Dados inventados: perder peso, 165 cm, 70 kg. */
const BASE: ProfileDto = { ...PERFIL_VAZIO, objetivo: "perder", alturaCm: 165, pesoAtualKg: 70 };

/** PATCH devolve o perfil mesclado com o body. */
function apiComPatch(perfil: ProfileDto) {
  return apiOnboarding(perfil, ({ method, path, body }) =>
    method === "PATCH" && path === "/profile"
      ? jsonResponse(200, { ...perfil, ...(body as object) })
      : undefined,
  );
}

const anoHa30 = String(new Date().getFullYear() - 30);

describe("Passo 03 — SOBRE VOCÊ.", () => {
  beforeEach(() => jest.clearAllMocks());

  it("3 campos de data, sexo com 3 opções e o hint; motivo no CONTINUAR", async () => {
    apiComPatch(BASE);
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    expect(screen.getByRole("header", { name: "Passo 03 / 06" })).toBeOnTheScreen();
    expect(screen.getByText(TEXTO_SEXO)).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Prefiro não dizer" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Informe a data de nascimento" })).toBeDisabled();
    await user.type(screen.getByLabelText("Dia"), "5");
    await user.type(screen.getByLabelText("Mês"), "3");
    await user.type(screen.getByLabelText("Ano"), anoHa30);
    expect(screen.getByRole("button", { name: "Escolha o sexo para o cálculo" })).toBeDisabled();
  });

  it("'Prefiro não dizer' → nao_informado; data montada YYYY-MM-DD; vai para a rotina", async () => {
    const fetchMock = apiComPatch(BASE);
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Dia"), "5");
    await user.type(screen.getByLabelText("Mês"), "3");
    await user.type(screen.getByLabelText("Ano"), anoHa30);
    await user.press(screen.getByRole("radio", { name: "Prefiro não dizer" }));
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/rotina"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toEqual([
      { nascimento: `${anoHa30}-03-05`, sexoCalculo: "nao_informado" },
    ]);
  });

  it("31/02 é recusado sem chamar a API", async () => {
    const fetchMock = apiComPatch(BASE);
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Dia"), "31");
    await user.type(screen.getByLabelText("Mês"), "02");
    await user.type(screen.getByLabelText("Ano"), anoHa30);
    await user.press(screen.getByRole("radio", { name: "Feminino" }));
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    expect(await screen.findByText("Data de nascimento inválida")).toBeOnTheScreen();
    expect(corpos(fetchMock, "PATCH", "/profile")).toHaveLength(0);
  });

  it("menos de 13 anos: mensagem do schema", async () => {
    apiComPatch(BASE);
    await renderPasso(<VoceScreen />, "Sobre você.");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Dia"), "1");
    await user.type(screen.getByLabelText("Mês"), "1");
    await user.type(screen.getByLabelText("Ano"), String(new Date().getFullYear() - 5));
    await user.press(screen.getByRole("radio", { name: "Masculino" }));
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    expect(await screen.findByText("É preciso ter pelo menos 13 anos")).toBeOnTheScreen();
  });

  it("voltar preserva: campos e sexo vêm do perfil salvo", async () => {
    apiComPatch({ ...BASE, nascimento: "1990-07-09", sexoCalculo: "feminino" });
    await renderPasso(<VoceScreen />, "Sobre você.");

    expect(screen.getByLabelText("Dia").props.value).toBe("09");
    expect(screen.getByLabelText("Mês").props.value).toBe("07");
    expect(screen.getByLabelText("Ano").props.value).toBe("1990");
    expect(screen.getByRole("radio", { name: "Feminino", checked: true })).toBeOnTheScreen();
  });
});

describe("Passo 04 — SUA ROTINA.", () => {
  beforeEach(() => jest.clearAllMocks());

  const comVoce: ProfileDto = { ...BASE, nascimento: "1990-07-09", sexoCalculo: "feminino" };

  it("5 níveis com descrição; perder segue para o alvo", async () => {
    const fetchMock = apiComPatch(comVoce);
    await renderPasso(<RotinaScreen />, "Sua rotina.");
    const user = userEvent.setup();

    for (const nome of ["Sedentário", "Leve", "Moderado", "Alto", "Muito alto"]) {
      expect(screen.getByRole("radio", { name: nome })).toBeOnTheScreen();
    }
    expect(screen.getByText("Sentado quase o dia todo, sem treino.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Escolha a sua rotina" })).toBeDisabled();

    await user.press(screen.getByRole("radio", { name: "Moderado" }));
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/alvo"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toEqual([{ atividade: "moderado" }]);
  });

  it.each(["manter", "acompanhar"] as const)("%s pula o passo 5 (vai para a meta)", async (o) => {
    apiComPatch({ ...comVoce, objetivo: o });
    await renderPasso(<RotinaScreen />, "Sua rotina.");
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Leve" }));
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/meta"));
    expect(router.push).not.toHaveBeenCalledWith("/onboarding/alvo");
  });
});

describe("Passo 05 — ONDE QUER CHEGAR?", () => {
  beforeEach(() => jest.clearAllMocks());

  const completo: ProfileDto = {
    ...BASE,
    nascimento: "1990-07-09",
    sexoCalculo: "feminino",
    atividade: "moderado",
  };

  it("perder: 3 ritmos, padrão marcado; alvo + ritmo vão no PATCH", async () => {
    const fetchMock = apiComPatch(completo);
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");
    const user = userEvent.setup();

    expect(screen.getByRole("header", { name: "Passo 05 / 06" })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Padrão", checked: true })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Rápido" })).toBeOnTheScreen();
    await user.type(screen.getByLabelText("Peso-alvo (kg)"), "62,5");
    await user.press(screen.getByRole("radio", { name: "Lento" }));
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/onboarding/meta"));
    expect(corpos(fetchMock, "PATCH", "/profile")).toEqual([{ pesoAlvoKg: 62.5, ritmo: "lento" }]);
  });

  it("ganhar: sem ritmo rápido", async () => {
    apiComPatch({ ...completo, objetivo: "ganhar" });
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");

    expect(screen.getByRole("radio", { name: "Lento" })).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "Rápido" })).toBeNull();
  });

  it("alvo abaixo da faixa saudável: mensagem neutra, sem PATCH", async () => {
    const fetchMock = apiComPatch(completo);
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");
    const user = userEvent.setup();

    // 165 cm → IMC 18,5 = 50,4 kg.
    await user.type(screen.getByLabelText("Peso-alvo (kg)"), "48");
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    expect(
      await screen.findByText("Esse peso fica abaixo da faixa saudável para a sua altura."),
    ).toBeOnTheScreen();
    expect(corpos(fetchMock, "PATCH", "/profile")).toHaveLength(0);
  });

  it("ganhar com alvo menor que o atual: mensagem de coerência", async () => {
    apiComPatch({ ...completo, objetivo: "ganhar" });
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Peso-alvo (kg)"), "65");
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    expect(
      await screen.findByText("Para ganhar peso, o peso-alvo precisa ser maior que o atual."),
    ).toBeOnTheScreen();
  });

  it("400 de coerência do servidor aparece no campo", async () => {
    const msg = "Para perder peso, o peso-alvo precisa ser menor que o atual.";
    apiOnboarding(completo, ({ method }) =>
      method === "PATCH"
        ? jsonResponse(400, { erro: msg, erros: [{ campo: "pesoAlvoKg", mensagem: msg }] })
        : undefined,
    );
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Peso-alvo (kg)"), "60");
    await user.press(screen.getByRole("button", { name: "Continuar" }));

    expect(await screen.findByText(msg)).toBeOnTheScreen();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("PULAR ESTE PASSO vai para a meta sem gravar nada (não pula o onboarding)", async () => {
    const fetchMock = apiComPatch(completo);
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");

    await userEvent.setup().press(screen.getByRole("button", { name: "Pular este passo" }));

    expect(router.push).toHaveBeenCalledWith("/onboarding/meta");
    expect(corpos(fetchMock, "PATCH", "/profile")).toHaveLength(0);
    expect(corpos(fetchMock, "POST", "/profile/onboarding")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Pular" })).toBeNull();
  });

  it("voltar preserva alvo e ritmo salvos", async () => {
    apiComPatch({ ...completo, pesoAlvoKg: 63.4, ritmo: "rapido" });
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");

    expect(screen.getByLabelText("Peso-alvo (kg)").props.value).toBe("63,4");
    expect(screen.getByRole("radio", { name: "Rápido", checked: true })).toBeOnTheScreen();
  });

  it("manter/acompanhar não têm este passo: redireciona para a meta", async () => {
    apiComPatch({ ...completo, objetivo: "manter" });
    await renderPasso(<AlvoScreen />, "Passo 05 / 06");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/onboarding/meta"));
  });
});

describe("PULAR POR AGORA nos passos 2–5", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ["02", <CorpoScreen key="corpo" />, "Seu corpo."],
    ["03", <VoceScreen key="voce" />, "Sobre você."],
    ["04", <RotinaScreen key="rotina" />, "Sua rotina."],
    ["05", <AlvoScreen key="alvo" />, "Onde quer chegar?"],
  ])(
    "passo %s: POST /profile/onboarding {pular} e o perfil deixa de estar pendente",
    async (_n, tela, titulo) => {
      const fetchMock = apiOnboarding(BASE, ({ method, path }) =>
        method === "POST" && path === "/profile/onboarding"
          ? jsonResponse(200, { ...BASE, onboardingPuladoEm: "2026-11-01T12:00:00.000Z" })
          : undefined,
      );
      await renderPasso(tela, titulo);
      expect(lerSonda().pendente).toBe(true);

      await userEvent.setup().press(screen.getByRole("button", { name: "Pular por agora" }));

      await waitFor(() => expect(lerSonda().pendente).toBe(false));
      expect(corpos(fetchMock, "POST", "/profile/onboarding")).toEqual([{ acao: "pular" }]);
      expect(corpos(fetchMock, "PATCH", "/profile")).toHaveLength(0);
      expect(corpos(fetchMock, "POST", "/profile/weights")).toHaveLength(0);
    },
  );

  it.each([
    ["02", <CorpoScreen key="corpo" />, "Seu corpo.", ["Continuar"]],
    ["03", <VoceScreen key="voce" />, "Sobre você.", ["Continuar"]],
    ["04", <RotinaScreen key="rotina" />, "Sua rotina.", ["Continuar"]],
    ["05", <AlvoScreen key="alvo" />, "Onde quer chegar?", ["Continuar", "Pular este passo"]],
  ])(
    "passo %s: enquanto o pular está em andamento, o rodapé e o ← ficam desabilitados",
    async (_n, tela, titulo, botoes) => {
      let responder: (r: Response) => void = () => {};
      // Passos com os campos já preenchidos: o CONTINUAR começa habilitado.
      const preenchido: ProfileDto = {
        ...BASE,
        nascimento: "1990-05-20",
        sexoCalculo: "nao_informado",
        atividade: "leve",
      };
      apiOnboarding(preenchido, ({ method, path }) =>
        method === "POST" && path === "/profile/onboarding"
          ? new Promise<Response>((resolve) => (responder = resolve))
          : undefined,
      );
      await renderPasso(tela, titulo);
      for (const nome of botoes) expect(screen.getByRole("button", { name: nome })).toBeEnabled();

      await userEvent.setup().press(screen.getByRole("button", { name: "Pular por agora" }));

      await waitFor(() => expect(screen.getByRole("button", { name: "Voltar" })).toBeDisabled());
      for (const nome of botoes) expect(screen.getByRole("button", { name: nome })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Pular por agora" })).toBeDisabled();

      responder(jsonResponse(500, { erro: "Falhou ao pular" }));
      expect(await screen.findByText("Falhou ao pular")).toBeOnTheScreen();
      for (const nome of botoes) expect(screen.getByRole("button", { name: nome })).toBeEnabled();
    },
  );

  it("erro ao pular aparece no rodapé e o passo continua", async () => {
    apiOnboarding(BASE, ({ method, path }) =>
      method === "POST" && path === "/profile/onboarding"
        ? jsonResponse(500, { erro: "Falhou ao pular" })
        : undefined,
    );
    await renderPasso(<RotinaScreen />, "Sua rotina.");

    await userEvent.setup().press(screen.getByRole("button", { name: "Pular por agora" }));

    expect(await screen.findByText("Falhou ao pular")).toBeOnTheScreen();
    expect(lerSonda().pendente).toBe(true);
    expect(screen.getByRole("button", { name: "Pular por agora" })).toBeEnabled();
  });
});
