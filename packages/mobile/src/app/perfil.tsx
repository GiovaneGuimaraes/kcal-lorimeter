import {
  type Atividade,
  type GoalDto,
  type Objetivo,
  PesoKgSchema,
  type ProfileDto,
  type Ritmo,
  type SexoCalculo,
  type UpdateProfileBody,
  UpdateProfileSchema,
  type WeightDto,
} from "@kcal/shared";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { errorMessage } from "../api/client";
import { getGoal } from "../api/goals";
import {
  camposAlterados,
  listWeights,
  logWeight,
  ProfileCoherenceError,
  updateProfile,
} from "../api/profile";
import { useSession } from "../auth/session";
import { addDays, todayLocal } from "../day/dates";
import { DiagnosticoDbLink } from "../local-db/dev-link";
import { ComposicaoCorporal } from "../onboarding/composicao";
import { ATIVIDADE_OPCOES, OBJETIVO_OPCOES, ritmoOpcoes, SEXO_OPCOES } from "../onboarding/passos";
import { lerGorduraPct } from "../onboarding/silhuetas";
import { brToIso, isoToBr, isoToDayMonth } from "../profile/perfil-format";
import { useProfile } from "../profile/profile-store";
import { OptionList, SegmentedRow } from "../ui/choice";
import { Button, ErrorMessage, Field, TopBar } from "../ui/components";
import { formatGrams, formatKcal, parseNumber } from "../ui/format";
import { textStyles, theme } from "../ui/theme";
import { fieldErrors } from "../ui/validation";
import { useReview } from "../voice/review-store";

const c = theme.color;

export const AVISO_ESTIMATIVA =
  "Esta é uma estimativa a partir de fórmulas usadas por nutricionistas. Não substitui orientação de um profissional de saúde.";

const ERRO_PERFIL = "Não foi possível carregar o seu perfil.";
const ERRO_ATUALIZAR = "Peso registrado, mas não foi possível atualizar os dados na tela.";

/** Quantas pesagens da janela de 30 dias a lista mostra (mais recentes primeiro). */
const PESAGENS_VISIVEIS = 7;

type Rascunho = {
  objetivo: Objetivo | null;
  alturaCm: string;
  nascimento: string;
  sexoCalculo: SexoCalculo | null;
  atividade: Atividade | null;
  pesoAlvoKg: string;
  ritmo: Ritmo | null;
  tipoCorpo: number | null;
  gorduraPct: string;
};

function kgTexto(kg: number | null): string {
  return kg == null ? "" : String(kg).replace(".", ",");
}

function rascunhoDe(p: ProfileDto): Rascunho {
  return {
    objetivo: p.objetivo,
    alturaCm: p.alturaCm == null ? "" : String(p.alturaCm),
    nascimento: isoToBr(p.nascimento),
    sexoCalculo: p.sexoCalculo,
    atividade: p.atividade,
    pesoAlvoKg: kgTexto(p.pesoAlvoKg),
    ritmo: p.ritmo,
    tipoCorpo: p.tipoCorpo,
    gorduraPct: kgTexto(p.gorduraPct),
  };
}

/**
 * Monta o corpo do PATCH a partir do rascunho. Campo vazio que a API não aceita limpar fica de
 * fora; só `pesoAlvoKg` e `ritmo` aceitam `null` (limpar o alvo). `camposAlterados` tira depois o
 * que não mudou.
 */
function corpoDe(
  r: Rascunho,
  atual: ProfileDto,
): { corpo: UpdateProfileBody; erros: Record<string, string> } {
  const erros: Record<string, string> = {};
  const corpo: Record<string, unknown> = {};
  if (r.objetivo) corpo.objetivo = r.objetivo;
  if (r.alturaCm.trim() !== "") corpo.alturaCm = parseNumber(r.alturaCm);
  if (r.nascimento.trim() !== "") {
    const iso = brToIso(r.nascimento);
    if (iso) corpo.nascimento = iso;
    else erros.nascimento = "Use o formato DD/MM/AAAA";
  }
  if (r.sexoCalculo) corpo.sexoCalculo = r.sexoCalculo;
  if (r.atividade) corpo.atividade = r.atividade;
  // Composição corporal é opcional: tirar a escolha / esvaziar o campo limpa o que existia.
  if (r.tipoCorpo !== null || atual.tipoCorpo !== null) corpo.tipoCorpo = r.tipoCorpo;
  const g = lerGorduraPct(r.gorduraPct);
  if ("erro" in g) erros.gorduraPct = g.erro;
  else if (!g.vazio) corpo.gorduraPct = g.valor;
  else if (atual.gorduraPct !== null) corpo.gorduraPct = null;
  if (r.objetivo !== "perder" && r.objetivo !== "ganhar") {
    // Manter/acompanhar não têm alvo nem ritmo (e os campos ficam ocultos): limpa o que existir.
    if (atual.pesoAlvoKg != null) corpo.pesoAlvoKg = null;
    if (atual.ritmo != null) corpo.ritmo = null;
  } else if (r.pesoAlvoKg.trim() !== "") {
    corpo.pesoAlvoKg = parseNumber(r.pesoAlvoKg);
    if (r.ritmo) corpo.ritmo = r.ritmo;
  } else if (atual.pesoAlvoKg != null) {
    // Campo esvaziado: é limpar o alvo (e o ritmo, que só existe com alvo).
    corpo.pesoAlvoKg = null;
    corpo.ritmo = null;
  }
  return { corpo: corpo as UpdateProfileBody, erros };
}

/**
 * Perfil (§ 4 "Editar depois"): objetivo e dados editáveis com PATCH só do que mudou, peso atual e
 * pesagens, meta atual com origem, aviso fixo e "SAIR". Editar o perfil **não** mexe na meta: ela
 * só muda por `/meta` (PUT /goals). Dado de saúde fica só em memória (nada de storage nem log).
 */
export default function PerfilScreen() {
  const { profile, refresh, setProfile } = useProfile();
  const { user, signOut } = useSession();
  const { setReview } = useReview();
  const hoje = todayLocal();

  const [rascunho, setRascunho] = useState<Rascunho | null>(profile ? rascunhoDe(profile) : null);
  const patchEmVoo = useRef(false);
  const pesoEmVoo = useRef(false);
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [silhuetaDesmarcada, setSilhuetaDesmarcada] = useState(false);

  const [pesoTexto, setPesoTexto] = useState(kgTexto(profile?.pesoAtualKg ?? null));
  const [pesando, setPesando] = useState(false);
  const [erroPeso, setErroPeso] = useState<string | undefined>();
  const [pesagens, setPesagens] = useState<WeightDto[]>([]);
  const [meta, setMeta] = useState<GoalDto | null>(null);
  const [erroCarga, setErroCarga] = useState<string | null>(null);

  // O perfil pode chegar depois da tela (ex.: "tentar de novo"): preenche o rascunho uma vez.
  useEffect(() => {
    if (profile && !rascunho) {
      setRascunho(rascunhoDe(profile));
      setPesoTexto(kgTexto(profile.pesoAtualKg));
    }
  }, [profile, rascunho]);

  const carregarPesagens = useCallback(async () => {
    try {
      setPesagens(await listWeights({ de: addDays(hoje, -29), ate: hoje }));
    } catch (err) {
      setErroCarga(errorMessage(err));
    }
  }, [hoje]);

  // Ao ganhar foco (inclusive ao voltar de /meta ou /sugestao, que podem ter gravado outra meta).
  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      void carregarPesagens();
      getGoal(hoje)
        .then((g) => {
          if (ativo) setMeta(g);
        })
        .catch((err) => {
          if (ativo) setErroCarga(errorMessage(err));
        });
      return () => {
        ativo = false;
      };
    }, [hoje, carregarPesagens]),
  );

  function voltar() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  function mudar<K extends keyof Rascunho>(campo: K, valor: Rascunho[K]) {
    setRascunho((r) => {
      if (!r) return r;
      // Trocar o sexo muda a faixa de cada silhueta: desmarca a escolha (o percentual digitado fica).
      if (
        campo === "sexoCalculo" &&
        r.sexoCalculo &&
        valor !== r.sexoCalculo &&
        r.tipoCorpo != null
      ) {
        return { ...r, sexoCalculo: valor as Rascunho["sexoCalculo"], tipoCorpo: null };
      }
      return { ...r, [campo]: valor };
    });
    if (campo === "sexoCalculo" && rascunho?.sexoCalculo && valor !== rascunho.sexoCalculo) {
      if (rascunho.tipoCorpo != null) setSilhuetaDesmarcada(true);
    }
    if (campo === "tipoCorpo") setSilhuetaDesmarcada(false);
    setAviso(null);
  }

  async function enviarPatch(corpo: UpdateProfileBody) {
    // Ref (e não só o estado): dois toques antes do re-render não viram dois PATCH.
    if (!profile || patchEmVoo.current) return;
    patchEmVoo.current = true;
    setSalvando(true);
    setErro(null);
    setErros({});
    try {
      const novo = await updateProfile(corpo, profile);
      setProfile(novo);
      setRascunho(rascunhoDe(novo));
      setAviso("Dados salvos.");
    } catch (err) {
      if (err instanceof ProfileCoherenceError) {
        const porCampo: Record<string, string> = {};
        for (const e of err.erros) if (!(e.campo in porCampo)) porCampo[e.campo] = e.mensagem;
        setErros(porCampo);
        setAviso(null);
      } else {
        setErro(errorMessage(err));
      }
    } finally {
      patchEmVoo.current = false;
      setSalvando(false);
    }
  }

  async function salvar() {
    if (!profile || !rascunho) return;
    const { corpo, erros: errosForma } = corpoDe(rascunho, profile);
    const mudou = camposAlterados(corpo, profile);
    const vazio = Object.keys(mudou).length === 0;
    if (vazio && Object.keys(errosForma).length === 0) {
      setAviso("Nada mudou.");
      return;
    }
    const parsed = UpdateProfileSchema.safeParse(mudou);
    const errosSchema = vazio || parsed.success ? {} : fieldErrors(parsed.error.issues);
    const todos = { ...errosSchema, ...errosForma };
    if (Object.keys(todos).length > 0) {
      setErros(todos);
      setAviso(null);
      return;
    }
    await enviarPatch(mudou);
  }

  async function limparAlvo() {
    await enviarPatch({ pesoAlvoKg: null, ritmo: null });
  }

  async function registrarPeso() {
    if (pesoEmVoo.current) return;
    const parsed = PesoKgSchema.safeParse(parseNumber(pesoTexto));
    if (!parsed.success) {
      setErroPeso(parsed.error.issues[0]?.message);
      return;
    }
    pesoEmVoo.current = true;
    setErroPeso(undefined);
    setErro(null);
    setPesando(true);
    try {
      // `data` local: o default da API é a data UTC, que vira o dia errado à noite no Brasil.
      await logWeight({ pesoKg: parsed.data, data: todayLocal() });
      setAviso("Peso registrado.");
      // O peso já foi gravado: falha ao reler o perfil é um aviso à parte, não "erro ao registrar".
      try {
        await refresh();
      } catch {
        setErro(ERRO_ATUALIZAR);
      }
      await carregarPesagens();
    } catch (err) {
      setErro(errorMessage(err));
    } finally {
      pesoEmVoo.current = false;
      setPesando(false);
    }
  }

  async function sair() {
    // Transcrição pendente é dado sensível: some antes de a sessão encerrar (F-2).
    setReview(null);
    await signOut();
  }

  const ocupado = salvando || pesando;
  const opcoesRitmo = ritmoOpcoes(rascunho?.objetivo);
  const comAlvo = rascunho?.objetivo === "perder" || rascunho?.objetivo === "ganhar";
  // Campos com `ErrorMessage`/`error` visível agora; erro de qualquer outro campo vai para o geral.
  const visiveis = new Set([
    "objetivo",
    "alturaCm",
    "nascimento",
    "sexoCalculo",
    "atividade",
    "gorduraPct",
    "tipoCorpo",
  ]);
  if (comAlvo) visiveis.add("pesoAlvoKg");
  if (comAlvo && opcoesRitmo.length > 0 && rascunho?.pesoAlvoKg.trim() !== "")
    visiveis.add("ritmo");
  const semDestino =
    Object.entries(erros)
      .filter(([campo]) => !visiveis.has(campo))
      .map(([, mensagem]) => mensagem)
      .join(" ") || null;
  const recentes = [...pesagens].reverse().slice(0, PESAGENS_VISIVEIS);

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
      <TopBar title="Perfil" onBack={voltar} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.conta}>{user ? `${user.nome} · ${user.email}` : ""}</Text>

        {profile?.onboardingPuladoEm != null && profile.onboardingConcluidoEm == null ? (
          <View style={styles.completar}>
            <Text accessibilityRole="header" style={styles.completarTitulo}>
              COMPLETAR PERFIL
            </Text>
            <Text style={styles.texto}>
              Para receber uma meta sugerida, basta completar os dados abaixo e tocar em RECALCULAR
              SUGESTÃO.
            </Text>
          </View>
        ) : null}

        {!profile || !rascunho ? (
          <View style={styles.bloco}>
            <ErrorMessage>{ERRO_PERFIL}</ErrorMessage>
            <Button title="Tentar de novo" variant="secondary" onPress={() => void refresh()} />
          </View>
        ) : (
          <>
            <Text accessibilityRole="header" style={styles.secao}>
              OBJETIVO E DADOS
            </Text>
            <View style={styles.atividade}>
              <Text style={styles.rotulo}>Objetivo</Text>
              <OptionList
                label="Objetivo"
                options={OBJETIVO_OPCOES}
                value={rascunho.objetivo}
                onChange={(v) => mudar("objetivo", v)}
                disabled={ocupado}
              />
            </View>
            <ErrorMessage>{erros.objetivo}</ErrorMessage>
            <Field
              label="Altura (cm)"
              value={rascunho.alturaCm}
              onChangeText={(t) => mudar("alturaCm", t)}
              error={erros.alturaCm}
              keyboardType="number-pad"
              editable={!ocupado}
            />
            <Field
              label="Nascimento (DD/MM/AAAA)"
              value={rascunho.nascimento}
              onChangeText={(t) => mudar("nascimento", t)}
              error={erros.nascimento}
              placeholder="20/05/1990"
              keyboardType="numbers-and-punctuation"
              editable={!ocupado}
            />
            <SegmentedRow
              label="Sexo para o cálculo"
              options={SEXO_OPCOES}
              value={rascunho.sexoCalculo}
              onChange={(v) => mudar("sexoCalculo", v)}
              disabled={ocupado}
            />
            <ErrorMessage>{erros.sexoCalculo}</ErrorMessage>
            {rascunho.sexoCalculo ? (
              <ComposicaoCorporal
                sexo={rascunho.sexoCalculo}
                tipo={rascunho.tipoCorpo}
                onTipo={(v) => mudar("tipoCorpo", v)}
                gordura={rascunho.gorduraPct}
                onGordura={(t) => mudar("gorduraPct", t)}
                erroGordura={erros.gorduraPct ?? erros.tipoCorpo}
                silhuetaDesmarcada={silhuetaDesmarcada}
                disabled={ocupado}
              />
            ) : null}
            <AtividadeList
              value={rascunho.atividade}
              onChange={(v) => mudar("atividade", v)}
              disabled={ocupado}
            />
            <ErrorMessage>{erros.atividade}</ErrorMessage>
            {comAlvo ? (
              <>
                <Field
                  label="Peso-alvo (kg)"
                  value={rascunho.pesoAlvoKg}
                  onChangeText={(t) => mudar("pesoAlvoKg", t)}
                  error={erros.pesoAlvoKg}
                  keyboardType="decimal-pad"
                  editable={!ocupado}
                />
                {opcoesRitmo.length > 0 && rascunho.pesoAlvoKg.trim() !== "" ? (
                  <SegmentedRow
                    label="Ritmo"
                    options={opcoesRitmo}
                    value={rascunho.ritmo}
                    onChange={(v) => mudar("ritmo", v)}
                    disabled={ocupado}
                  />
                ) : null}
                <ErrorMessage>{erros.ritmo}</ErrorMessage>
                {profile.pesoAlvoKg != null ? (
                  <Button
                    title="Limpar peso-alvo"
                    variant="secondary"
                    disabled={ocupado}
                    onPress={() => void limparAlvo()}
                  />
                ) : null}
              </>
            ) : null}
            <ErrorMessage>{erro}</ErrorMessage>
            <ErrorMessage>{semDestino}</ErrorMessage>
            {aviso ? (
              <Text accessibilityLiveRegion="polite" style={styles.texto}>
                {aviso}
              </Text>
            ) : null}
            <Button title="Salvar dados" busy={salvando} disabled={pesando} onPress={salvar} />

            <Text accessibilityRole="header" style={styles.secao}>
              PESO
            </Text>
            <Field
              label="Peso atual (kg)"
              value={pesoTexto}
              onChangeText={setPesoTexto}
              error={erroPeso}
              keyboardType="decimal-pad"
              editable={!ocupado}
            />
            <Button
              title="Registrar peso"
              busy={pesando}
              disabled={salvando}
              onPress={registrarPeso}
            />
            {recentes.length > 0 ? (
              <View style={styles.lista}>
                {recentes.map((w) => (
                  <View key={w.data} style={styles.linha}>
                    <Text style={styles.texto}>{isoToDayMonth(w.data)}</Text>
                    <Text style={styles.texto}>{`${formatGrams(w.pesoKg)} kg`}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.mudo}>Nenhuma pesagem nos últimos 30 dias.</Text>
            )}
          </>
        )}

        <Text accessibilityRole="header" style={styles.secao}>
          META ATUAL
        </Text>
        {meta ? (
          <View style={styles.bloco}>
            <Text style={styles.kcal}>{`${formatKcal(meta.kcal)} kcal`}</Text>
            <Text style={styles.texto}>
              {`P ${formatGrams(meta.proteinaG)} g · C ${formatGrams(meta.carboG)} g · G ${formatGrams(meta.gorduraG)} g`}
            </Text>
            <Text style={styles.mudo}>
              {meta.origem === "sugerida"
                ? `SUGERIDA EM ${isoToDayMonth(meta.vigenteDesde)}`
                : "MANUAL"}
            </Text>
          </View>
        ) : (
          <Text style={styles.mudo}>Você ainda não definiu uma meta.</Text>
        )}
        <Button title="Editar meta" variant="secondary" onPress={() => router.push("/meta")} />
        <Button
          title="Recalcular sugestão"
          variant="secondary"
          onPress={() => router.push("/sugestao")}
        />
        <ErrorMessage>{erroCarga}</ErrorMessage>

        <Text style={styles.aviso}>{AVISO_ESTIMATIVA}</Text>

        <Button title="Sair" variant="danger" onPress={() => void sair()} />
        <DiagnosticoDbLink />
      </ScrollView>
    </SafeAreaView>
  );
}

/** Cinco níveis de atividade: a mesma lista (rótulos e descrições) do passo 4 do onboarding. */
function AtividadeList(props: {
  value: Atividade | null;
  onChange(v: Atividade): void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.atividade}>
      <Text style={styles.rotulo}>Atividade</Text>
      <OptionList
        label="Atividade"
        options={ATIVIDADE_OPCOES}
        value={props.value}
        onChange={props.onChange}
        disabled={props.disabled}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.paper },
  container: { padding: theme.space.page, gap: theme.space.block },
  conta: { ...textStyles.label, color: c.textMuted },
  secao: { ...textStyles.mealTitle, color: c.ink },
  texto: { ...textStyles.body, color: c.ink },
  mudo: { ...textStyles.label, textTransform: "none", color: c.textMuted },
  aviso: { ...textStyles.body, color: c.textMuted },
  kcal: { ...textStyles.macroNumber, color: c.ink },
  bloco: { gap: 6 },
  completar: {
    gap: 6,
    padding: theme.space.row,
    borderWidth: theme.border.heavy,
    borderColor: c.ink,
    backgroundColor: c.accent,
  },
  completarTitulo: { ...textStyles.label, color: c.ink },
  lista: { borderTopWidth: theme.border.medium, borderColor: c.ink },
  linha: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: theme.border.hair,
    borderColor: c.hairline,
  },
  atividade: { gap: 6 },
  rotulo: { ...textStyles.label, color: c.ink },
});
