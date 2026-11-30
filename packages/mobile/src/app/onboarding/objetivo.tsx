import type { Objetivo, ProfileDto, UpdateProfileBody } from "@kcal/shared";
import { useState } from "react";
import { errorMessage } from "../../api/client";
import { setOnboarding, updateProfile } from "../../api/profile";
import { OBJETIVO_OPCOES } from "../../onboarding/passos";
import { irPara, StepLayout } from "../../onboarding/step-layout";
import { useProfile } from "../../profile/profile-store";
import { OptionList } from "../../ui/choice";
import { Button, ErrorMessage } from "../../ui/components";

/**
 * Passo 01 — "O QUE VOCÊ QUER?": um dos 4 objetivos (PATCH só se mudou) ou "PULAR POR AGORA"
 * (marca o onboarding como pulado; o gate leva ao painel).
 */
export default function ObjetivoScreen() {
  const { profile } = useProfile();
  if (!profile) return <StepLayout passo="objetivo" titulo="" anterior={null} carregando />;
  return <ObjetivoForm profile={profile} />;
}

function ObjetivoForm({ profile }: { profile: ProfileDto }) {
  const { setProfile } = useProfile();
  const [escolhido, setEscolhido] = useState<Objetivo | null>(profile.objetivo);
  const [enviando, setEnviando] = useState<"continuar" | "pular" | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function continuar() {
    if (!escolhido) return;
    setErro(null);
    setEnviando("continuar");
    // Trocar de objetivo invalida o peso-alvo e o ritmo (perder × ganhar têm regras opostas;
    // manter/acompanhar não têm): limpa os dois, e o passo 5 pergunta de novo se for o caso.
    const patch: UpdateProfileBody = { objetivo: escolhido };
    if (escolhido !== profile.objetivo) {
      patch.pesoAlvoKg = null;
      patch.ritmo = null;
    }
    try {
      setProfile(await updateProfile(patch, profile));
      setEnviando(null);
      irPara("corpo");
    } catch (err) {
      setErro(errorMessage(err));
      setEnviando(null);
    }
  }

  async function pular() {
    setErro(null);
    setEnviando("pular");
    try {
      // O perfil devolvido tem `onboardingPuladoEm`: o gate troca o onboarding pelo painel.
      setProfile(await setOnboarding("pular"));
    } catch (err) {
      setErro(errorMessage(err));
      setEnviando(null);
    }
  }

  return (
    <StepLayout
      passo="objetivo"
      titulo="O que você quer?"
      ocupado={enviando !== null}
      anterior={null}
      rodape={
        <>
          <Button
            title="Continuar"
            disabledReason={escolhido ? undefined : "Escolha um objetivo"}
            busy={enviando === "continuar"}
            disabled={enviando !== null}
            onPress={continuar}
          />
          <Button
            title="Pular por agora"
            variant="secondary"
            busy={enviando === "pular"}
            disabled={enviando !== null}
            onPress={pular}
          />
        </>
      }
    >
      <OptionList
        label="Objetivo"
        options={OBJETIVO_OPCOES}
        value={escolhido}
        onChange={setEscolhido}
        disabled={enviando !== null}
      />
      <ErrorMessage>{erro}</ErrorMessage>
    </StepLayout>
  );
}
