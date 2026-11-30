import type { ProfileDto } from "@kcal/shared";
import { render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import type { ReactElement, ReactNode } from "react";
import { Text } from "react-native";
import { SessionProvider } from "../src/auth/session";
import { ProfileProvider, useProfile } from "../src/profile/profile-store";
import { AUTH, jsonResponse, mockFetch } from "./helpers";

/**
 * Providers das telas do onboarding (sessão salva + perfil). O teste precisa mockar
 * `expo-secure-store`; aqui a sessão salva é a `AUTH` (dado inventado).
 */
export function OnboardingProviders({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <ProfileProvider>{children}</ProfileProvider>
    </SessionProvider>
  );
}

/** Mostra o estado do `ProfileProvider` para o teste ler (`pendente`, objetivo, peso atual). */
function Sonda() {
  const { profile, pendente } = useProfile();
  return (
    <Text testID="sonda">
      {JSON.stringify({ pendente, objetivo: profile?.objetivo, peso: profile?.pesoAtualKg })}
    </Text>
  );
}

export function lerSonda(): { pendente: boolean; objetivo?: string; peso?: number } {
  return JSON.parse(String(screen.getByTestId("sonda").props.children));
}

export type Rota = (req: {
  method: string;
  path: string;
  body: unknown;
}) => Response | Promise<Response> | undefined;

/**
 * `fetch` da API: `GET /profile` devolve `perfil`; o resto passa por `rota` (quem não responder
 * cai num 500, para o teste não passar sem querer).
 */
export function apiOnboarding(perfil: ProfileDto, rota: Rota = () => undefined): jest.Mock {
  return mockFetch().mockImplementation(async (url: string, init: RequestInit = {}) => {
    const path = String(url).replace(/^https?:\/\/[^/]+/, "");
    const method = init.method ?? "GET";
    const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    const r = await rota({ method, path, body });
    if (r) return r;
    if (method === "GET" && path === "/profile") return jsonResponse(200, perfil);
    return jsonResponse(500, { erro: `rota não mockada: ${method} ${path}` });
  });
}

/** Renderiza a tela com sessão salva e espera o perfil carregar (o título aparece). */
export async function renderPasso(tela: ReactElement, titulo: string) {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(AUTH));
  await render(
    <OnboardingProviders>
      {tela}
      <Sonda />
    </OnboardingProviders>,
  );
  await screen.findByRole("header", { name: titulo });
}

/** Corpo JSON das chamadas `method path` feitas ao `fetch`. */
export function corpos(fetchMock: jest.Mock, method: string, path: string): unknown[] {
  return fetchMock.mock.calls
    .filter(
      ([url, init]: [string, RequestInit | undefined]) =>
        String(url).endsWith(path) && (init?.method ?? "GET") === method,
    )
    .map(([, init]: [string, RequestInit]) =>
      typeof init.body === "string" ? JSON.parse(init.body) : undefined,
    );
}
