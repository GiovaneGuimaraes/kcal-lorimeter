import type { ProfileDto } from "@kcal/shared";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as profileApi from "../api/profile";
import { useSession } from "../auth/session";

export type ProfileStatus = "loading" | "ready";

export type ProfileContextValue = {
  /** Perfil da pessoa logada; `null` sem sessão ou se o `GET /profile` falhou. */
  profile: ProfileDto | null;
  /** `loading` só enquanto o primeiro `GET /profile` da sessão não voltou. */
  status: ProfileStatus;
  /** Onboarding ainda não concluído nem pulado. Falha no `GET /profile` → `false`. */
  pendente: boolean;
  /** Busca o perfil de novo. Rejeita se a chamada falhar (o perfil anterior fica). */
  refresh(): Promise<void>;
  /** As telas entregam aqui o `ProfileDto` que um PATCH/POST devolveu (sem novo GET). */
  setProfile(profile: ProfileDto): void;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

/** Resultado do `GET /profile` para um token: o perfil, ou `null` se a chamada falhou. */
type Loaded = { token: string; profile: ProfileDto | null };

/**
 * Perfil da pessoa (fonte: `GET /profile`), dentro do `SessionProvider`. Busca quando a sessão fica
 * `signedIn` (inclusive no boot com sessão salva) e esquece no logout. Dado de saúde: fica só em
 * memória, nunca em AsyncStorage/SecureStore, e nada vai para log.
 *
 * O estado é guardado por token: enquanto o perfil carregado não é do token atual, `status` é
 * `loading` já no primeiro render depois do login (sem piscar o painel antes do onboarding).
 */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const { status: sessionStatus, token } = useSession();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const fetchFor = useCallback(async (forToken: string): Promise<void> => {
    const profile = await profileApi.getProfile();
    if (tokenRef.current === forToken) setLoaded({ token: forToken, profile });
  }, []);

  const activeToken = sessionStatus === "signedIn" ? token : null;

  useEffect(() => {
    if (!activeToken) {
      setLoaded(null);
      return;
    }
    fetchFor(activeToken).catch(() => {
      // Falha (rede, servidor): não trava o app; trata como não pendente e tenta no próximo boot.
      if (tokenRef.current === activeToken) setLoaded({ token: activeToken, profile: null });
    });
  }, [activeToken, fetchFor]);

  const refresh = useCallback(async () => {
    if (activeToken) await fetchFor(activeToken);
  }, [activeToken, fetchFor]);

  const setProfile = useCallback(
    (profile: ProfileDto) => {
      // Mesma guarda do `fetchFor`: um `setProfile` guardado de outra sessão (logout + login com
      // outra conta) não pode gravar o perfil com o token antigo.
      if (activeToken && tokenRef.current === activeToken) {
        setLoaded({ token: activeToken, profile });
      }
    },
    [activeToken],
  );

  const value = useMemo<ProfileContextValue>(() => {
    const atual = activeToken && loaded?.token === activeToken ? loaded : null;
    const profile = atual?.profile ?? null;
    return {
      profile,
      status: activeToken && !atual ? "loading" : "ready",
      pendente: profile != null && isPendente(profile),
      refresh,
      setProfile,
    };
  }, [activeToken, loaded, refresh, setProfile]);

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

/** Nenhum dos dois timestamps do onboarding preenchido. */
export function isPendente(
  profile: Pick<ProfileDto, "onboardingConcluidoEm" | "onboardingPuladoEm">,
): boolean {
  return profile.onboardingConcluidoEm == null && profile.onboardingPuladoEm == null;
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile precisa estar dentro de <ProfileProvider>");
  return ctx;
}
