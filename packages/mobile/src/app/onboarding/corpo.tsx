import { AlturaCmSchema, type ProfileDto, PesoKgSchema } from "@kcal/shared";
import { useState } from "react";
import { errorMessage } from "../../api/client";
import { logWeight, ProfileCoherenceError, updateProfile } from "../../api/profile";
import { todayLocal } from "../../day/dates";
import { passoAnterior, pesoParaTexto, TEXTO_CONSENTIMENTO } from "../../onboarding/passos";
import { irPara, Nota, StepLayout } from "../../onboarding/step-layout";
import { useProfile } from "../../profile/profile-store";
import { Button, ErrorMessage, Field } from "../../ui/components";
import { parseNumber } from "../../ui/format";

/**
 * Passo 02 — "SEU CORPO.": peso (decimal, aceita vírgula) e altura (cm, inteiro). A altura vai no
 * `PATCH /profile` (só se mudou); o peso vira a pesagem de hoje (`POST /profile/weights` com a data
 * local, só se não há peso ou se ele mudou) — o peso atual não fica no perfil.
 */
export default function CorpoScreen() {
  const { profile } = useProfile();
  if (!profile) return <StepLayout passo="corpo" titulo="" anterior={null} carregando />;
  return <CorpoForm profile={profile} />;
}

function CorpoForm({ profile }: { profile: ProfileDto }) {
  const { setProfile } = useProfile();
  const [peso, setPeso] = useState(pesoParaTexto(profile.pesoAtualKg));
  const [altura, setAltura] = useState(profile.alturaCm == null ? "" : String(profile.alturaCm));
  const [erros, setErros] = useState<{ peso?: string; altura?: string }>({});
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const motivo = !peso.trim() ? "Informe o peso" : !altura.trim() ? "Informe a altura" : undefined;

  async function continuar() {
    const pesoOk = PesoKgSchema.safeParse(parseNumber(peso));
    const alturaOk = AlturaCmSchema.safeParse(parseNumber(altura));
    const novos = {
      peso: pesoOk.success ? undefined : pesoOk.error.issues[0]?.message,
      altura: alturaOk.success ? undefined : alturaOk.error.issues[0]?.message,
    };
    setErros(novos);
    if (!pesoOk.success || !alturaOk.success) return;
    setErro(null);
    setEnviando(true);
    try {
      const atualizado = await updateProfile({ alturaCm: alturaOk.data }, profile);
      // Voltar e CONTINUAR sem mexer no peso não regrava a pesagem de hoje. Compara com o valor
      // exibido no campo (1 casa): 81,25 salvo aparece como "81,3" e não conta como mudança.
      const pesoExibido =
        profile.pesoAtualKg == null ? null : parseNumber(pesoParaTexto(profile.pesoAtualKg));
      if (pesoOk.data !== pesoExibido) {
        const pesagem = await logWeight({ pesoKg: pesoOk.data, data: todayLocal() });
        setProfile({ ...atualizado, pesoAtualKg: pesagem.pesoKg });
      } else {
        setProfile(atualizado);
      }
      setEnviando(false);
      irPara("voce");
    } catch (err) {
      // Ex.: a nova altura deixa o peso-alvo salvo abaixo da faixa saudável.
      setErro(
        err instanceof ProfileCoherenceError
          ? err.erros.map((e) => e.mensagem).join(" ")
          : errorMessage(err),
      );
      setEnviando(false);
    }
  }

  return (
    <StepLayout
      passo="corpo"
      pular
      titulo="Seu corpo."
      ocupado={enviando}
      anterior={passoAnterior("corpo", profile.objetivo)}
      rodape={(pulando) => (
        <Button
          title="Continuar"
          disabledReason={motivo}
          busy={enviando}
          disabled={pulando}
          onPress={continuar}
        />
      )}
    >
      <Field
        label="Peso (kg)"
        value={peso}
        onChangeText={setPeso}
        error={erros.peso}
        keyboardType="decimal-pad"
        editable={!enviando}
      />
      <Field
        label="Altura (cm)"
        value={altura}
        onChangeText={setAltura}
        error={erros.altura}
        keyboardType="number-pad"
        editable={!enviando}
      />
      <Nota texto={TEXTO_CONSENTIMENTO} />
      <ErrorMessage>{erro}</ErrorMessage>
    </StepLayout>
  );
}
