import type { ProfileDto } from "@kcal/shared";
import { render, screen, userEvent } from "@testing-library/react-native";
import { Platform, Text } from "react-native";
import AlvoScreen from "../src/app/onboarding/alvo";
import { Decorativo } from "../src/ui/decorative";
import { apiOnboarding, renderPasso } from "./onboarding-helpers";
import { PERFIL_VAZIO } from "./profile-fixtures";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) },
}));

const oculto = { includeHiddenElements: true } as const;

describe("Decorativo", () => {
  const original = Platform.OS;
  afterEach(() => {
    Platform.OS = original;
  });

  it("nativo: esconde por accessibilityElementsHidden / importantForAccessibility", async () => {
    Platform.OS = "ios";
    await render(
      <Decorativo>
        <Text testID="x">x</Text>
      </Decorativo>,
    );
    expect(screen.queryByTestId("x")).toBeNull();
    expect(screen.getByTestId("x", oculto)).toBeTruthy();
  });

  it("web: usa aria-hidden (e não as props nativas, que geram aviso no DOM)", async () => {
    Platform.OS = "web";
    await render(
      <Decorativo>
        <Text testID="x">x</Text>
      </Decorativo>,
    );
    const pai = screen.getByTestId("x", oculto).parent;
    expect(pai?.props["aria-hidden"]).toBe(true);
    expect(pai?.props.accessibilityElementsHidden).toBeUndefined();
  });
});

describe("Passo 05 — recomendação e risco de cada ritmo", () => {
  const completo: ProfileDto = {
    ...PERFIL_VAZIO,
    objetivo: "perder",
    alturaCm: 165,
    pesoAtualKg: 70,
    nascimento: "1990-07-09",
    sexoCalculo: "feminino",
    atividade: "moderado",
  };

  it("perder: selo RECOMENDADO só no padrão, pré-selecionado; % e kg/semana e risco em cada opção", async () => {
    apiOnboarding(completo);
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");

    expect(screen.getAllByText("RECOMENDADO")).toHaveLength(1);
    expect(screen.getByRole("radio", { name: "Padrão", checked: true })).toBeOnTheScreen();
    expect(
      screen.getByText(/^−10% das calorias que você gasta \(cerca de 0,\d kg por semana\)\.$/),
    ).toBeOnTheScreen();
    expect(screen.getByText(/^−15% das calorias/)).toBeOnTheScreen();
    expect(screen.getByText(/^−20% das calorias/)).toBeOnTheScreen();
    expect(screen.getByText("Mais fácil de manter; o resultado demora mais.")).toBeOnTheScreen();
    expect(
      screen.getByText(/Mais fome e cansaço.*Não é indicado por muito tempo/),
    ).toBeOnTheScreen();
  });

  it("o selo vai junto na descrição lida pelo leitor de tela", async () => {
    apiOnboarding(completo);
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");
    const padrao = screen.getByRole("radio", { name: "Padrão" });
    expect(padrao.props.accessibilityHint).toMatch(/^Recomendado\. /);
  });

  it("ganhar: dois ritmos com +% e a contrapartida de gordura", async () => {
    apiOnboarding({ ...completo, objetivo: "ganhar", sexoCalculo: "masculino" });
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");

    expect(screen.getAllByRole("radio")).toHaveLength(2);
    expect(screen.getByText(/^\+5% das calorias/)).toBeOnTheScreen();
    expect(screen.getByText(/^\+10% das calorias/)).toBeOnTheScreen();
    expect(screen.getByText(/Menos gordura junto/)).toBeOnTheScreen();
    expect(screen.getByText(/Ganho mais rápido, com mais gordura junto/)).toBeOnTheScreen();
  });

  it("ritmo salvo diferente do recomendado fica marcado; o selo continua no padrão", async () => {
    apiOnboarding({ ...completo, ritmo: "lento" });
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");
    expect(screen.getByRole("radio", { name: "Lento", checked: true })).toBeOnTheScreen();
    expect(screen.getAllByText("RECOMENDADO")).toHaveLength(1);
  });

  it("piso anula o ritmo: avisa na tela em vez de prometer o ajuste", async () => {
    apiOnboarding({
      ...completo,
      alturaCm: 155,
      pesoAtualKg: 55,
      atividade: "sedentario",
      nascimento: "1990-01-01",
    });
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");

    expect(
      screen.getByText(
        /^O piso de segurança \(1\.200 kcal\) limita este ritmo: na prática fica em −15%/,
      ),
    ).toBeOnTheScreen();
  });

  it("sem déficit seguro: todas as opções dizem que a meta fica na manutenção", async () => {
    apiOnboarding({
      ...completo,
      alturaCm: 150,
      pesoAtualKg: 45,
      atividade: "sedentario",
      nascimento: "1960-01-01",
    });
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");

    expect(screen.getAllByText(/não há déficit seguro/)).toHaveLength(3);
    expect(screen.queryByText(/kg por semana/)).toBeNull();
  });

  it("perfil sem dados do gasto: mostra o ajuste nominal e nenhum kg", async () => {
    apiOnboarding({ ...completo, nascimento: null, sexoCalculo: null, atividade: null });
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");

    expect(screen.getByText("−15% das calorias que você gasta.")).toBeOnTheScreen();
    expect(screen.queryByText(/kg por semana/)).toBeNull();
  });

  it("peso-alvo: faixa de referência da altura como apoio e a mensagem atual ao ficar abaixo", async () => {
    apiOnboarding(completo);
    await renderPasso(<AlvoScreen />, "Onde quer chegar?");
    const user = userEvent.setup();

    expect(
      screen.getByText(
        "Faixa de referência para a sua altura: 50,4 a 67,7 kg (IMC de 18,5 a 24,9).",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/abaixo da faixa saudável/)).toBeNull();
    await user.type(screen.getByLabelText("Peso-alvo (kg)"), "48");
    expect(
      screen.getByText("Esse peso fica abaixo da faixa saudável para a sua altura."),
    ).toBeOnTheScreen();
  });
});
