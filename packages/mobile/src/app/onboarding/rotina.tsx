import type { Atividade, ProfileDto } from "@kcal/shared";
import { useState } from "react";
import { errorMessage } from "../../api/client";
import { updateProfile } from "../../api/profile";
import { ATIVIDADE_OPCOES, passoAnterior, passoSeguinte } from "../../onboarding/passos";
import { irPara, StepLayout } from "../../onboarding/step-layout";
import { useProfile } from "../../profile/profile-store";
import { OptionList } from "../../ui/choice";
import { Button, ErrorMessage } from "../../ui/components";

/**
 * Passo 04 — "SUA ROTINA.": um dos 5 níveis de atividade, com descrição concreta. Perder/ganhar
 * seguem para o passo 5 (alvo); manter/acompanhar vão direto para a meta.
 */
export default function RotinaScreen() {
  const { profile } = useProfile();
  if (!profile) return <StepLayout passo="rotina" titulo="" anterior={null} carregando />;
  return <RotinaForm profile={profile} />;
}

function RotinaForm({ profile }: { profile: ProfileDto }) {
  const { setProfile } = useProfile();
  const [atividade, setAtividade] = useState<Atividade | null>(profile.atividade);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function continuar() {
    if (!atividade) return;
    setErro(null);
    setEnviando(true);
    try {
      const atualizado = await updateProfile({ atividade }, profile);
      setProfile(atualizado);
      setEnviando(false);
      irPara(passoSeguinte("rotina", atualizado.objetivo) ?? "meta");
    } catch (err) {
      setErro(errorMessage(err));
      setEnviando(false);
    }
  }

  return (
    <StepLayout
      passo="rotina"
      pular
      titulo="Sua rotina."
      ocupado={enviando}
      anterior={passoAnterior("rotina", profile.objetivo)}
      rodape={(pulando) => (
        <Button
          title="Continuar"
          disabledReason={atividade ? undefined : "Escolha a sua rotina"}
          busy={enviando}
          disabled={pulando}
          onPress={continuar}
        />
      )}
    >
      <OptionList
        label="Nível de atividade"
        options={ATIVIDADE_OPCOES}
        value={atividade}
        onChange={setAtividade}
        disabled={enviando}
      />
      <ErrorMessage>{erro}</ErrorMessage>
    </StepLayout>
  );
}
