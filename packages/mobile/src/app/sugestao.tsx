import { router } from "expo-router";
import { MetaSugerida } from "../onboarding/meta-sugerida";
import { TelaCartaz } from "../onboarding/step-layout";
import { useProfile } from "../profile/profile-store";

function voltarAoPerfil() {
  if (router.canGoBack()) router.back();
  else router.replace("/perfil");
}

/**
 * "RECALCULAR SUGESTÃO" (docs/ONBOARDING.md § 4, fora do gate do onboarding): a mesma tela do passo
 * 6 com os dados atuais do perfil, aberta pelo `/perfil`. Gravar segue as mesmas regras (origem,
 * data local). Quem tinha pulado o onboarding o conclui ao gravar ou manter a meta.
 */
export default function SugestaoScreen() {
  const { profile } = useProfile();
  const concluir = profile != null && profile.onboardingConcluidoEm == null;
  return (
    <MetaSugerida
      concluirOnboarding={concluir}
      onPronto={voltarAoPerfil}
      completarDados={{ titulo: "Voltar ao perfil", onPress: voltarAoPerfil }}
      moldura={(p) => (
        <TelaCartaz barra="Recalcular sugestão" titulo="Sua meta." onBack={voltarAoPerfil} {...p} />
      )}
    />
  );
}
