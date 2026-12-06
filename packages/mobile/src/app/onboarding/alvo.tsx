import {
  faixaPesoReferencia,
  type Objetivo,
  PesoAlvoKgSchema,
  type ProfileDto,
  type Ritmo,
  validarCoerenciaPerfil,
} from "@kcal/shared";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { errorMessage } from "../../api/client";
import { ProfileCoherenceError, updateProfile } from "../../api/profile";
import { passoAnterior, pesoParaTexto, ritmoOpcoes, temPassoAlvo } from "../../onboarding/passos";
import {
  infoRitmos,
  RITMO_RECOMENDADO,
  textoEfeitoRitmo,
  textoRiscoRitmo,
} from "../../onboarding/ritmos";
import { irPara, Nota, StepLayout } from "../../onboarding/step-layout";
import { useProfile } from "../../profile/profile-store";
import { todayLocal } from "../../day/dates";
import { OptionList } from "../../ui/choice";
import { Button, ErrorMessage, Field } from "../../ui/components";
import { formatGrams, parseNumber } from "../../ui/format";
import { textStyles, theme } from "../../ui/theme";

/**
 * Passo 05 — "ONDE QUER CHEGAR?" (só perder/ganhar; opcional): peso-alvo e ritmo. A coerência
 * (alvo × objetivo, IMC do alvo ≥ 18,5 para perder) é checada aqui com `validarCoerenciaPerfil` e
 * de novo no servidor (400 → mesma mensagem neutra). "PULAR" segue para a meta sem gravar nada.
 */
export default function AlvoScreen() {
  const { profile } = useProfile();
  const semAlvo = profile != null && !temPassoAlvo(profile.objetivo);

  useEffect(() => {
    // Manter/acompanhar não têm este passo (ex.: aberto pelo voltar depois de trocar o objetivo).
    if (semAlvo) router.replace("/onboarding/meta");
  }, [semAlvo]);

  if (!profile || !temPassoAlvo(profile.objetivo) || !profile.objetivo) {
    return <StepLayout passo="alvo" titulo="" anterior={null} carregando />;
  }
  return <AlvoForm profile={profile} objetivo={profile.objetivo} />;
}

function AlvoForm({ profile, objetivo }: { profile: ProfileDto; objetivo: Objetivo }) {
  const { setProfile } = useProfile();
  const opcoes = ritmoOpcoes(objetivo);
  const [alvo, setAlvo] = useState(pesoParaTexto(profile.pesoAlvoKg));
  const [ritmo, setRitmo] = useState<Ritmo>(
    opcoes.some((o) => o.value === profile.ritmo) && profile.ritmo
      ? profile.ritmo
      : RITMO_RECOMENDADO,
  );
  const [erros, setErros] = useState<{ pesoAlvoKg?: string; ritmo?: string }>({});
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const faixa = faixaPesoReferencia(profile.alturaCm);
  // Aviso ao vivo (mesma mensagem do CONTINUAR) quando o alvo digitado fica abaixo da faixa.
  const alvoNum = parseNumber(alvo);
  const avisoAlvo = Number.isFinite(alvoNum)
    ? validarCoerenciaPerfil({
        objetivo,
        alturaCm: profile.alturaCm,
        pesoAtualKg: profile.pesoAtualKg,
        pesoAlvoKg: alvoNum,
      }).find((e) => e.campo === "pesoAlvoKg")?.mensagem
    : undefined;
  const infos = infoRitmos(
    objetivo,
    opcoes.map((o) => o.value),
    profile,
    profile.pesoAtualKg,
    todayLocal(),
  );
  const opcoesRitmo = opcoes.map((o) => {
    const info = infos.find((i) => i.ritmo === o.value);
    return {
      value: o.value,
      label: o.label,
      descricao: "",
      selo: o.value === RITMO_RECOMENDADO ? "Recomendado" : undefined,
      detalhes: [info ? textoEfeitoRitmo(info) : "", textoRiscoRitmo(objetivo, o.value)].filter(
        Boolean,
      ),
    };
  });

  async function continuar() {
    let pesoAlvoKg: number | null = null;
    if (alvo.trim()) {
      const parsed = PesoAlvoKgSchema.safeParse(parseNumber(alvo));
      if (!parsed.success) {
        setErros({ pesoAlvoKg: parsed.error.issues[0]?.message });
        return;
      }
      pesoAlvoKg = parsed.data;
    }
    const incoerente = validarCoerenciaPerfil({
      objetivo,
      alturaCm: profile.alturaCm,
      pesoAtualKg: profile.pesoAtualKg,
      pesoAlvoKg,
      ritmo,
    });
    if (incoerente.length > 0) {
      setErros(porCampo(incoerente));
      return;
    }
    setErros({});
    setErro(null);
    setEnviando(true);
    try {
      setProfile(await updateProfile({ pesoAlvoKg, ritmo }, profile));
      setEnviando(false);
      irPara("meta");
    } catch (err) {
      if (err instanceof ProfileCoherenceError) setErros(porCampo(err.erros));
      else setErro(errorMessage(err));
      setEnviando(false);
    }
  }

  return (
    <StepLayout
      passo="alvo"
      pular
      titulo="Onde quer chegar?"
      ocupado={enviando}
      anterior={passoAnterior("alvo", objetivo)}
      rodape={(pulando) => (
        <>
          <Button title="Continuar" busy={enviando} disabled={pulando} onPress={continuar} />
          <Button
            title="Pular este passo"
            variant="secondary"
            disabled={enviando || pulando}
            onPress={() => irPara("meta")}
          />
        </>
      )}
    >
      <Nota texto={TEXTO_ALVO} />
      <Field
        label="Peso-alvo (kg)"
        value={alvo}
        onChangeText={setAlvo}
        error={erros.pesoAlvoKg ?? avisoAlvo}
        keyboardType="decimal-pad"
        editable={!enviando}
      />
      {faixa ? (
        <Nota
          texto={`Faixa de referência para a sua altura: ${formatGrams(faixa.minKg)} a ${formatGrams(faixa.maxKg)} kg (IMC de 18,5 a 24,9).`}
        />
      ) : null}
      <Text style={styles.rotulo}>Ritmo</Text>
      <OptionList
        label="Ritmo"
        options={opcoesRitmo}
        value={ritmo}
        onChange={setRitmo}
        disabled={enviando}
      />
      <ErrorMessage>{erros.ritmo}</ErrorMessage>
      <ErrorMessage>{erro}</ErrorMessage>
    </StepLayout>
  );
}

const TEXTO_ALVO = "Opcional. Ajuda a acompanhar o progresso; dá para mudar depois.";

/** Primeira mensagem de cada campo. */
function porCampo(erros: readonly { campo: string; mensagem: string }[]) {
  const out: Record<string, string> = {};
  for (const e of erros) if (!(e.campo in out)) out[e.campo] = e.mensagem;
  return out as { pesoAlvoKg?: string; ritmo?: string };
}

const styles = StyleSheet.create({
  rotulo: { ...textStyles.label, color: theme.color.ink },
});
