import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import type { ReactNode } from "react";
import { SessionProvider, useSession } from "../src/auth/session";
import { ProfileProvider, useProfile } from "../src/profile/profile-store";
import { callsTo } from "./day-fixtures";
import { AUTH, jsonResponse, mockFetch } from "./helpers";
import { PERFIL_COMPLETO, PERFIL_CONCLUIDO, PERFIL_PULADO, PERFIL_VAZIO } from "./profile-fixtures";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

const getItem = SecureStore.getItemAsync as jest.Mock;

function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <ProfileProvider>{children}</ProfileProvider>
    </SessionProvider>
  );
}

function useBoth() {
  return { session: useSession(), profile: useProfile() };
}

describe("ProfileProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("sem sessão: não chama a API, ready, sem perfil e não pendente", async () => {
    getItem.mockResolvedValue(null);
    const fetchMock = mockFetch();
    const { result } = await renderHook(useBoth, { wrapper: Providers });

    await waitFor(() => expect(result.current.session.status).toBe("signedOut"));
    expect(result.current.profile).toMatchObject({
      status: "ready",
      profile: null,
      pendente: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sessão salva: GET /profile no boot; loading até voltar; conta nova → pendente", async () => {
    getItem.mockResolvedValue(JSON.stringify(AUTH));
    let responder: (r: Response) => void = () => {};
    const fetchMock = mockFetch().mockImplementation(
      () => new Promise<Response>((resolve) => (responder = resolve)),
    );
    const { result } = await renderHook(useBoth, { wrapper: Providers });

    await waitFor(() => expect(result.current.session.status).toBe("signedIn"));
    // Já no primeiro render com sessão o perfil está "loading" (sem piscar o painel).
    expect(result.current.profile.status).toBe("loading");
    expect(callsTo(fetchMock, "GET", "/profile")).toHaveLength(1);

    await act(async () => responder(jsonResponse(200, PERFIL_VAZIO)));
    await waitFor(() => expect(result.current.profile.status).toBe("ready"));
    expect(result.current.profile.profile).toEqual(PERFIL_VAZIO);
    expect(result.current.profile.pendente).toBe(true);
  });

  it.each([
    ["concluído", PERFIL_CONCLUIDO],
    ["pulado", PERFIL_PULADO],
  ])("onboarding %s → não pendente", async (_nome, perfil) => {
    getItem.mockResolvedValue(JSON.stringify(AUTH));
    mockFetch().mockResolvedValue(jsonResponse(200, perfil));
    const { result } = await renderHook(useBoth, { wrapper: Providers });

    await waitFor(() => expect(result.current.profile.profile).toEqual(perfil));
    expect(result.current.profile.pendente).toBe(false);
  });

  it("falha de rede no GET /profile → ready e não pendente (não trava o app)", async () => {
    getItem.mockResolvedValue(JSON.stringify(AUTH));
    mockFetch().mockRejectedValue(new TypeError("Network request failed"));
    const { result } = await renderHook(useBoth, { wrapper: Providers });

    await waitFor(() => expect(result.current.session.status).toBe("signedIn"));
    await waitFor(() => expect(result.current.profile.status).toBe("ready"));
    expect(result.current.profile.profile).toBeNull();
    expect(result.current.profile.pendente).toBe(false);
  });

  it("setProfile troca o perfil sem novo GET (ex.: depois de pular)", async () => {
    getItem.mockResolvedValue(JSON.stringify(AUTH));
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, PERFIL_VAZIO));
    const { result } = await renderHook(useBoth, { wrapper: Providers });
    await waitFor(() => expect(result.current.profile.pendente).toBe(true));

    await act(async () => result.current.profile.setProfile(PERFIL_PULADO));

    expect(result.current.profile.profile).toEqual(PERFIL_PULADO);
    expect(result.current.profile.pendente).toBe(false);
    expect(callsTo(fetchMock, "GET", "/profile")).toHaveLength(1);
  });

  it("refresh busca de novo; se falhar, rejeita e mantém o perfil anterior", async () => {
    getItem.mockResolvedValue(JSON.stringify(AUTH));
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, PERFIL_VAZIO));
    const { result } = await renderHook(useBoth, { wrapper: Providers });
    await waitFor(() => expect(result.current.profile.profile).toEqual(PERFIL_VAZIO));

    fetchMock.mockResolvedValue(jsonResponse(200, PERFIL_COMPLETO));
    await act(() => result.current.profile.refresh());
    expect(result.current.profile.profile).toEqual(PERFIL_COMPLETO);

    fetchMock.mockRejectedValue(new TypeError("Network request failed"));
    await act(() => expect(result.current.profile.refresh()).rejects.toBeDefined());
    expect(result.current.profile.profile).toEqual(PERFIL_COMPLETO);
    expect(result.current.profile.status).toBe("ready");
  });

  it("GET falhou no boot: refresh com perfil pendente não vira pendente (sem ejetar no meio do uso)", async () => {
    getItem.mockResolvedValue(JSON.stringify(AUTH));
    const fetchMock = mockFetch().mockRejectedValue(new TypeError("Network request failed"));
    const { result } = await renderHook(useBoth, { wrapper: Providers });
    await waitFor(() => expect(result.current.profile.status).toBe("ready"));
    expect(result.current.profile.pendente).toBe(false);

    fetchMock.mockResolvedValue(jsonResponse(200, PERFIL_VAZIO));
    await act(() => result.current.profile.refresh());

    expect(result.current.profile.profile).toEqual(PERFIL_VAZIO);
    expect(result.current.profile.pendente).toBe(false);
  });

  it("onboarding resolvido: setProfile com perfil pendente não reabre o gate", async () => {
    getItem.mockResolvedValue(JSON.stringify(AUTH));
    mockFetch().mockResolvedValue(jsonResponse(200, PERFIL_PULADO));
    const { result } = await renderHook(useBoth, { wrapper: Providers });
    await waitFor(() => expect(result.current.profile.profile).toEqual(PERFIL_PULADO));

    await act(async () => result.current.profile.setProfile(PERFIL_COMPLETO));

    expect(result.current.profile.profile).toEqual(PERFIL_COMPLETO);
    expect(result.current.profile.pendente).toBe(false);
  });

  it("pendente continua pendente em refresh/setProfile até pular ou concluir", async () => {
    getItem.mockResolvedValue(JSON.stringify(AUTH));
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, PERFIL_VAZIO));
    const { result } = await renderHook(useBoth, { wrapper: Providers });
    await waitFor(() => expect(result.current.profile.pendente).toBe(true));

    fetchMock.mockResolvedValue(jsonResponse(200, PERFIL_COMPLETO));
    await act(() => result.current.profile.refresh());
    expect(result.current.profile.pendente).toBe(true);
    await act(async () => result.current.profile.setProfile(PERFIL_COMPLETO));
    expect(result.current.profile.pendente).toBe(true);

    await act(async () => result.current.profile.setProfile(PERFIL_CONCLUIDO));
    expect(result.current.profile.pendente).toBe(false);
  });

  it("logout limpa o perfil; login de novo busca outra vez", async () => {
    getItem.mockResolvedValue(JSON.stringify(AUTH));
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, PERFIL_CONCLUIDO));
    const { result } = await renderHook(useBoth, { wrapper: Providers });
    await waitFor(() => expect(result.current.profile.profile).toEqual(PERFIL_CONCLUIDO));

    await act(() => result.current.session.signOut());
    expect(result.current.profile).toMatchObject({ profile: null, pendente: false });

    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/auth/login") ? jsonResponse(200, AUTH) : jsonResponse(200, PERFIL_VAZIO),
    );
    await act(() =>
      result.current.session.signIn({ email: "teste@exemplo.com", senha: "senha-de-teste" }),
    );
    await waitFor(() => expect(result.current.profile.profile).toEqual(PERFIL_VAZIO));
    expect(result.current.profile.pendente).toBe(true);
    expect(callsTo(fetchMock, "GET", "/profile")).toHaveLength(2);
  });

  it("troca de conta: setProfile guardado da sessão A não mexe no perfil de B", async () => {
    const AUTH_B = {
      token: "token-de-teste-b",
      user: { id: "u2", email: "outra@exemplo.com", nome: "Outra Pessoa" },
    };
    getItem.mockResolvedValue(JSON.stringify(AUTH));
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, PERFIL_VAZIO));
    const { result } = await renderHook(useBoth, { wrapper: Providers });
    await waitFor(() => expect(result.current.profile.profile).toEqual(PERFIL_VAZIO));
    const setProfileDeA = result.current.profile.setProfile;

    await act(() => result.current.session.signOut());
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/auth/login") ? jsonResponse(200, AUTH_B) : jsonResponse(200, PERFIL_COMPLETO),
    );
    await act(() =>
      result.current.session.signIn({ email: "outra@exemplo.com", senha: "senha-de-teste" }),
    );
    await waitFor(() => expect(result.current.profile.profile).toEqual(PERFIL_COMPLETO));

    await act(async () => setProfileDeA(PERFIL_PULADO));

    expect(result.current.session.token).toBe(AUTH_B.token);
    expect(result.current.profile.status).toBe("ready");
    expect(result.current.profile.profile).toEqual(PERFIL_COMPLETO);
    expect(result.current.profile.pendente).toBe(true);
  });

  it("nada do perfil vai para o SecureStore", async () => {
    getItem.mockResolvedValue(null);
    mockFetch().mockImplementation(async (url: string) =>
      url.endsWith("/auth/login") ? jsonResponse(200, AUTH) : jsonResponse(200, PERFIL_COMPLETO),
    );
    const { result } = await renderHook(useBoth, { wrapper: Providers });
    await waitFor(() => expect(result.current.session.status).toBe("signedOut"));

    await act(() =>
      result.current.session.signIn({ email: "teste@exemplo.com", senha: "senha-de-teste" }),
    );
    await waitFor(() => expect(result.current.profile.profile).toEqual(PERFIL_COMPLETO));

    const gravado = (SecureStore.setItemAsync as jest.Mock).mock.calls
      .map(([, v]) => String(v))
      .join("\n");
    expect(gravado).not.toMatch(/alturaCm|pesoAtualKg|nascimento|objetivo/);
    expect(JSON.parse(gravado)).toEqual(AUTH);
  });
});
