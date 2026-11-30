import { router } from "expo-router";
import { MetaSugerida } from "../../onboarding/meta-sugerida";
import { passoAnterior, passoDoFaltando } from "../../onboarding/passos";
import { StepLayout } from "../../onboarding/step-layout";
import { useProfile } from "../../profile/profile-store";

/**
 * Passo 06 — "SUA META.": a sugestão (ver `MetaSugerida`) e a conclusão do onboarding. Gravar ou
 * manter a meta conclui (`POST /profile/onboarding {concluir}`); o gate leva ao painel.
 */
export default function MetaSugeridaScreen() {
  const { profile } = useProfile();
  if (!profile) return <StepLayout passo="meta" titulo="" anterior={null} carregando />;
  const anterior = passoAnterior("meta", profile.objetivo);
  return (
    <MetaSugerida
      concluirOnboarding
      completarDados={{
        titulo: "Completar dados",
        onPress: (faltando) => router.replace(`/onboarding/${passoDoFaltando(faltando)}`),
      }}
      moldura={(p) => <StepLayout passo="meta" titulo="Sua meta." anterior={anterior} {...p} />}
    />
  );
}
