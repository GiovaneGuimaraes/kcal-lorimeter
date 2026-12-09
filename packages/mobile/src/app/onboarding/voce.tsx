import { NascimentoSchema, type ProfileDto, type SexoCalculo } from "@kcal/shared";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { errorMessage } from "../../api/client";
import { updateProfile } from "../../api/profile";
import { ComposicaoCorporal } from "../../onboarding/composicao";
import {
  desmontarNascimento,
  montarNascimento,
  passoAnterior,
  SEXO_OPCOES,
  TEXTO_SEXO,
} from "../../onboarding/passos";
import { lerGorduraPct } from "../../onboarding/silhuetas";
import { irPara, Nota, StepLayout } from "../../onboarding/step-layout";
import { useProfile } from "../../profile/profile-store";
import { SegmentedRow } from "../../ui/choice";
import { Button, ErrorMessage, Field } from "../../ui/components";

/**
 * Passo 03 — "SOBRE VOCÊ.": nascimento em 3 campos (DIA · MÊS · ANO, sem date picker) validado pelo
 * `NascimentoSchema` (data real, idade 13–110), o sexo para o cálculo (3 opções, H-017) e, depois do
 * sexo (as faixas de gordura dependem dele), a composição corporal opcional (silhuetas + percentual).
 */
export default function VoceScreen() {
  const { profile } = useProfile();
  if (!profile) return <StepLayout passo="voce" titulo="" anterior={null} carregando />;
  return <VoceForm profile={profile} />;
}

function VoceForm({ profile }: { profile: ProfileDto }) {
  const { setProfile } = useProfile();
  const inicial = desmontarNascimento(profile.nascimento);
  const [dia, setDia] = useState(inicial.dia);
  const [mes, setMes] = useState(inicial.mes);
  const [ano, setAno] = useState(inicial.ano);
  const [sexo, setSexo] = useState<SexoCalculo | null>(profile.sexoCalculo);
  const [tipo, setTipo] = useState<number | null>(profile.tipoCorpo);
  const [gordura, setGordura] = useState(
    profile.gorduraPct == null ? "" : String(profile.gorduraPct).replace(".", ","),
  );
  const [silhuetaDesmarcada, setSilhuetaDesmarcada] = useState(false);
  const [erroGordura, setErroGordura] = useState<string | undefined>();
  const [erroData, setErroData] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const motivo =
    !dia.trim() || !mes.trim() || !ano.trim()
      ? "Informe a data de nascimento"
      : !sexo
        ? "Escolha o sexo para o cálculo"
        : undefined;

  /** Trocar o sexo muda a faixa de cada silhueta: desmarca a escolha (o percentual digitado fica). */
  function trocarSexo(novo: SexoCalculo) {
    if (sexo && novo !== sexo && tipo != null) {
      setTipo(null);
      setSilhuetaDesmarcada(true);
    }
    setSexo(novo);
  }

  async function continuar() {
    if (!sexo) return;
    const iso = montarNascimento(dia, mes, ano);
    const parsed = NascimentoSchema.safeParse(iso ?? "");
    if (!iso || !parsed.success) {
      setErroData(parsed.success ? "Data de nascimento inválida" : dataMensagem(parsed));
      return;
    }
    const g = lerGorduraPct(gordura);
    if ("erro" in g) {
      setErroGordura(g.erro);
      return;
    }
    setErroGordura(undefined);
    setErroData(null);
    setErro(null);
    setEnviando(true);
    try {
      setProfile(
        await updateProfile(
          {
            nascimento: parsed.data,
            sexoCalculo: sexo,
            // Opcionais: vazio limpa o que já existia (e é omitido se nada mudou).
            tipoCorpo: tipo,
            gorduraPct: g.vazio ? null : g.valor,
          },
          profile,
        ),
      );
      setEnviando(false);
      irPara("rotina");
    } catch (err) {
      setErro(errorMessage(err));
      setEnviando(false);
    }
  }

  return (
    <StepLayout
      passo="voce"
      pular
      titulo="Sobre você."
      ocupado={enviando}
      anterior={passoAnterior("voce", profile.objetivo)}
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
      <View style={styles.data}>
        <View style={styles.dia}>
          <Field
            label="Dia"
            value={dia}
            onChangeText={setDia}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="DD"
            editable={!enviando}
          />
        </View>
        <View style={styles.dia}>
          <Field
            label="Mês"
            value={mes}
            onChangeText={setMes}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="MM"
            editable={!enviando}
          />
        </View>
        <View style={styles.ano}>
          <Field
            label="Ano"
            value={ano}
            onChangeText={setAno}
            keyboardType="number-pad"
            maxLength={4}
            placeholder="AAAA"
            editable={!enviando}
          />
        </View>
      </View>
      <ErrorMessage>{erroData}</ErrorMessage>
      <SegmentedRow
        label="Sexo para o cálculo"
        options={SEXO_OPCOES}
        value={sexo}
        onChange={trocarSexo}
        disabled={enviando}
      />
      <Nota texto={TEXTO_SEXO} />
      {sexo ? (
        <ComposicaoCorporal
          sexo={sexo}
          tipo={tipo}
          onTipo={(t) => {
            setTipo(t);
            setSilhuetaDesmarcada(false);
          }}
          silhuetaDesmarcada={silhuetaDesmarcada}
          gordura={gordura}
          onGordura={setGordura}
          erroGordura={erroGordura}
          disabled={enviando}
        />
      ) : null}
      <ErrorMessage>{erro}</ErrorMessage>
    </StepLayout>
  );
}

/** Mensagem do schema; a de formato ("use AAAA-MM-DD") não faz sentido com 3 campos. */
function dataMensagem(parsed: { error: { issues: { message: string }[] } }): string {
  const msg = parsed.error.issues[0]?.message ?? "Data de nascimento inválida";
  return msg.startsWith("Data inválida") ? "Data de nascimento inválida" : msg;
}

const styles = StyleSheet.create({
  data: { flexDirection: "row", gap: 10 },
  dia: { flex: 1 },
  ano: { flex: 1.6 },
});
