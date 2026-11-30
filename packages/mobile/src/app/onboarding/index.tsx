import { Redirect } from "expo-router";
import { proximoPasso } from "../../onboarding/proximo-passo";
import { useProfile } from "../../profile/profile-store";

/**
 * Entrada do onboarding: retoma no primeiro passo com campo faltando. O perfil sempre existe aqui
 * (o grupo só abre com `pendente`, que exige perfil carregado); sem ele, começa do primeiro passo.
 */
export default function OnboardingIndex() {
  const { profile } = useProfile();
  const passo = profile ? proximoPasso(profile) : "objetivo";
  return <Redirect href={`/onboarding/${passo}`} />;
}
