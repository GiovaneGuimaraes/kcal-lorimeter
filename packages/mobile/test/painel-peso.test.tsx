import type { ProfileDto, WeightDto } from "@kcal/shared";
import { act, render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { addDays, todayLocal } from "../src/day/dates";
import { DayPanel } from "../src/day/day-panel";
import { WeightCard } from "../src/day/weight-card";
import { isoToDayMonth } from "../src/profile/perfil-format";
import { callsTo, day } from "./day-fixtures";
import { AUTH, jsonResponse, mockFetch } from "./helpers";
import { OnboardingProviders } from "./onboarding-helpers";
import { PERFIL_CONCLUIDO } from "./profile-fixtures";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

/** Callbacks de foco montados: `focar()` simula voltar para a tela (ex.: do perfil). */
const mockFoco = new Set<() => void>();
jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: jest.fn() },
  useFocusEffect: (cb: () => (() => void) | undefined) =>
    require("react").useEffect(() => {
      mockFoco.add(cb);
      const limpar = cb();
      return () => {
        mockFoco.delete(cb);
        limpar?.();
      };
    }, [cb]),
}));

async function focar() {
  await act(async () => {
    for (const cb of mockFoco) cb();
  });
}

const MENOS = "−";

type Api = { perfil?: ProfileDto | "erro"; pesagens?: WeightDto[] | "erro" };

/** `fetch` da API: `/days/:data`, `/profile` e `/profile/weights` (dados inventados). */
function api(estado: Api): jest.Mock {
  return mockFetch().mockImplementation(async (url: string) => {
    const path = String(url).replace(/^https?:\/\/[^/]+/, "");
    const dia = /^\/days\/(\d{4}-\d{2}-\d{2})$/.exec(path);
    if (dia?.[1]) return jsonResponse(200, day(dia[1]));
    if (path === "/profile") {
      return estado.perfil === "erro" || !estado.perfil
        ? jsonResponse(500, { erro: "Falhou" })
        : jsonResponse(200, estado.perfil);
    }
    if (path.startsWith("/profile/weights?")) {
      return estado.pesagens === "erro"
        ? jsonResponse(500, { erro: "Falhou" })
        : jsonResponse(200, estado.pesagens ?? []);
    }
    return jsonResponse(500, { erro: `rota não mockada: ${path}` });
  });
}

async function renderPainel() {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(AUTH));
  await render(
    <OnboardingProviders>
      <DayPanel cardHoje={<WeightCard />} />
    </OnboardingProviders>,
  );
  // Herói carregado = painel do dia na tela.
  expect(await screen.findByText("AINDA CABEM")).toBeOnTheScreen();
}

describe("Card de peso no painel (T-038)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFoco.clear();
  });

  const hoje = todayLocal();
  const perder: ProfileDto = { ...PERFIL_CONCLUIDO, objetivo: "perder", pesoAlvoKg: 67 };

  it("com pesagens: peso mais recente, variação desde a mais antiga, faltam N kg e objetivo", async () => {
    const antiga = addDays(hoje, -20);
    api({
      perfil: perder,
      pesagens: [
        { data: antiga, pesoKg: 73 },
        { data: addDays(hoje, -2), pesoKg: 71.2 },
      ],
    });
    await renderPainel();

    expect(
      await screen.findByText(`PESO · 71,2 KG · ${MENOS}1,8 desde ${isoToDayMonth(antiga)}`),
    ).toBeOnTheScreen();
    expect(screen.getByText("faltam 4,2 kg")).toBeOnTheScreen();
    expect(screen.getByText("OBJETIVO: PERDER PESO")).toBeOnTheScreen();
    // O herói não muda.
    expect(screen.getByText("AINDA CABEM")).toBeOnTheScreen();
    expect(screen.queryByText("REGISTRAR PESO")).toBeNull();
  });

  it("alvo já atingido: texto neutro", async () => {
    api({ perfil: perder, pesagens: [{ data: hoje, pesoKg: 66.8 }] });
    await renderPainel();

    expect(await screen.findByText("PESO · 66,8 KG")).toBeOnTheScreen();
    expect(screen.getByText("alvo atingido")).toBeOnTheScreen();
  });

  it("sem pesagem: REGISTRAR PESO leva ao perfil; objetivo continua visível", async () => {
    api({ perfil: { ...perder, pesoAtualKg: null }, pesagens: [] });
    await renderPainel();

    await userEvent.setup().press(await screen.findByRole("button", { name: "Registrar peso" }));

    expect(router.push).toHaveBeenCalledWith("/perfil");
    expect(screen.getByText("REGISTRAR PESO")).toBeOnTheScreen();
    expect(screen.getByText("OBJETIVO: PERDER PESO")).toBeOnTheScreen();
    expect(screen.queryByText(/^PESO · /)).toBeNull();
  });

  it("sem objetivo (onboarding pulado): sem a linha de objetivo nem 'faltam'", async () => {
    api({
      perfil: { ...PERFIL_CONCLUIDO, objetivo: null, pesoAlvoKg: null },
      pesagens: [{ data: hoje, pesoKg: 70 }],
    });
    await renderPainel();

    expect(await screen.findByText("PESO · 70 KG")).toBeOnTheScreen();
    expect(screen.queryByText(/^OBJETIVO:/)).toBeNull();
    expect(screen.queryByText(/falta/)).toBeNull();
  });

  it("dia passado não mostra o card; voltar para hoje mostra de novo", async () => {
    api({ perfil: perder, pesagens: [{ data: hoje, pesoKg: 71.2 }] });
    await renderPainel();
    expect(await screen.findByTestId("card-peso")).toBeOnTheScreen();
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Dia anterior" }));
    await waitFor(() => expect(screen.getByText(/^ONTEM · /)).toBeOnTheScreen());
    expect(await screen.findByText("AINDA CABEM")).toBeOnTheScreen();
    expect(screen.queryByTestId("card-peso")).toBeNull();
    expect(screen.queryByText(/^PESO · /)).toBeNull();
    expect(screen.queryByText("REGISTRAR PESO")).toBeNull();

    await user.press(screen.getByRole("button", { name: "Voltar para hoje" }));
    expect(await screen.findByText("PESO · 71,2 KG")).toBeOnTheScreen();
  });

  it("sem perfil (GET /profile falhou) e pesagens com erro: painel normal, sem card", async () => {
    const fetchMock = api({ perfil: "erro", pesagens: "erro" });
    await renderPainel();

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/profile/weights?"))).toBe(
        true,
      ),
    );
    expect(screen.queryByTestId("card-peso")).toBeNull();
    expect(screen.getByText("AINDA CABEM")).toBeOnTheScreen();
  });

  it("sem perfil, mas com pesagens: mostra o peso sem objetivo nem alvo", async () => {
    api({ perfil: "erro", pesagens: [{ data: hoje, pesoKg: 70 }] });
    await renderPainel();

    expect(await screen.findByText("PESO · 70 KG")).toBeOnTheScreen();
    expect(screen.queryByText(/^OBJETIVO:/)).toBeNull();
  });

  it("pesagens falharam, mas o perfil tem peso: mostra o peso do perfil", async () => {
    api({ perfil: { ...perder, pesoAtualKg: 72 }, pesagens: "erro" });
    await renderPainel();

    expect(await screen.findByText("PESO · 72 KG")).toBeOnTheScreen();
    expect(screen.getByText("faltam 5 kg")).toBeOnTheScreen();
  });

  it("voltar ao painel depois de registrar peso no perfil mostra o peso novo", async () => {
    const estado: Api = { perfil: { ...perder, pesoAtualKg: null }, pesagens: [] };
    api(estado);
    await renderPainel();
    expect(await screen.findByText("REGISTRAR PESO")).toBeOnTheScreen();

    // No perfil: pesagem de hoje gravada (e o perfil relido).
    estado.pesagens = [{ data: hoje, pesoKg: 71.5 }];
    estado.perfil = { ...perder, pesoAtualKg: 71.5 };
    await focar();

    expect(await screen.findByText("PESO · 71,5 KG")).toBeOnTheScreen();
    expect(screen.queryByText("REGISTRAR PESO")).toBeNull();
  });

  it("datas locais na consulta (22:30 em São Paulo = dia seguinte em UTC)", async () => {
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
      const fetchMock = api({ perfil: perder, pesagens: [{ data: "2026-11-12", pesoKg: 71 }] });
      await renderPainel();

      expect(await screen.findByText("PESO · 71 KG")).toBeOnTheScreen();
      expect(
        callsTo(fetchMock, "GET", "/profile/weights?de=2026-10-14&ate=2026-11-12"),
      ).toHaveLength(1);
      expect(callsTo(fetchMock, "GET", "/days/2026-11-12")).toHaveLength(1);
    } finally {
      jest.useRealTimers();
    }
  });
});
