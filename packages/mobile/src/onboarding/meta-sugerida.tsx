import {
  type CampoPerfil,
  type GoalDto,
  type SetGoalBody,
  SetGoalSchema,
  type SugestaoMetaDto,
} from "@kcal/shared";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ApiError, errorMessage } from "../api/client";
import { getGoal, getGoalSuggestion, setGoal } from "../api/goals";
import { OnboardingIncompleteError, setOnboarding } from "../api/profile";
import { todayLocal } from "../day/dates";
import { useProfile } from "../profile/profile-store";
import { Button, ErrorMessage, Field } from "../ui/components";
import { formatGrams, formatKcal, parseNumber } from "../ui/format";
import { textStyles, theme } from "../ui/theme";
import { fieldErrors } from "../ui/validation";
import { AVISOS_META } from "./passos";
import { Nota } from "./step-layout";

const c = theme.color;

type Carga =
  | { tipo: "carregando" }
  | { tipo: "sugestao"; sugestao: SugestaoMetaDto; atual: GoalDto | null }
  /** Idade fora de 18–100 (422): só os campos manuais. */
  | { tipo: "sem_sugestao"; mensagem: string; atual: GoalDto | null }
  | { tipo: "faltando"; mensagem: string; faltando: CampoPerfil[] }
  | { tipo: "erro"; mensagem: string };

type Campos = { kcal: string; proteinaG: string; carboG: string; gorduraG: string };
type Numeros = { kcal: number; proteinaG: number; carboG: number; gorduraG: number };

function camposDe(n: Numeros | null): Campos {
  if (!n) return { kcal: "", proteinaG: "", carboG: "", gorduraG: "" };
  return {
    kcal: String(n.kcal),
    proteinaG: String(n.proteinaG),
    carboG: String(n.carboG),
    gorduraG: String(n.gorduraG),
  };
}

/** O que a tela que usa `MetaSugerida` desenha em volta (passo 6 ou `/sugestao`). */
export type MolduraProps = {
  carregando?: boolean;
  /** Gravando: a moldura desabilita o "←". */
  ocupado: boolean;
  rodape?: ReactNode;
  children?: ReactNode;
};

type MetaSugeridaProps = {
  moldura(props: MolduraProps): ReactNode;
  /** Chama `POST /profile/onboarding {concluir}` depois de gravar ou manter a meta. */
  concluirOnboarding: boolean;
  /** Depois de gravar/manter (e concluir, se for o caso). */
  onPronto?(): void;
  /** Botão do 409 (perfil incompleto): rótulo e ação. */
  completarDados: { titulo: string; onPress(faltando: CampoPerfil[]): void };
};

/**
 * Conteúdo de "SUA META." (passo 6 do onboarding e `/sugestao`, "RECALCULAR SUGESTÃO"): mostra a
 * sugestão do servidor (`GET /goals/suggestion`, não grava) com "COMO CALCULAMOS" e os avisos
 * fixos; "USAR ESTA META" grava pelo `PUT /goals` de sempre (vigente desde hoje, data local).
 * `origem: "sugerida"` só quando a pessoa **não editou nenhum número** (abrir "AJUSTAR" sem digitar
 * continua sugerida; digitar em qualquer campo, mesmo voltando ao valor original, vira `manual`).
 * Quem já tem meta vê "SUA META ATUAL" × "SUGERIDA" e pode manter a sua (sem PUT). Idade fora de
 * 18–100 (422) → só os 4 campos manuais.
 */
export function MetaSugerida({
  moldura,
  concluirOnboarding,
  onPronto,
  completarDados,
}: MetaSugeridaProps) {
  const { setProfile } = useProfile();
  const hoje = todayLocal();
  const [carga, setCarga] = useState<Carga>({ tipo: "carregando" });
  const [ajustando, setAjustando] = useState(false);
  const [editou, setEditou] = useState(false);
  const [campos, setCampos] = useState<Campos>(camposDe(null));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [comoCalculamos, setComoCalculamos] = useState(false);
  const [enviando, setEnviando] = useState<"usar" | "manter" | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Meta já gravada nesta tela (corpo do PUT): tocar de novo depois de o "concluir" falhar não
  // grava outra meta igual. O estado `gravou` esconde o "MANTER MINHA META" (ela já mudou).
  const gravada = useRef<string | null>(null);
  const [gravou, setGravou] = useState(false);

  const carregar = useCallback(async () => {
    setCarga({ tipo: "carregando" });
    const [sug, atual] = await Promise.allSettled([getGoalSuggestion(hoje), getGoal(hoje)]);
    if (atual.status === "rejected") {
      setCarga({ tipo: "erro", mensagem: errorMessage(atual.reason) });
      return;
    }
    if (sug.status === "fulfilled") {
      setCarga({ tipo: "sugestao", sugestao: sug.value, atual: atual.value });
      setCampos(camposDe(sug.value));
      return;
    }
    const err = sug.reason;
    if (err instanceof OnboardingIncompleteError) {
      setCarga({ tipo: "faltando", mensagem: err.erro, faltando: err.faltando });
    } else if (err instanceof ApiError && err.status === 422) {
      setCarga({ tipo: "sem_sugestao", mensagem: err.erro, atual: atual.value });
      setCampos(camposDe(atual.value));
      setAjustando(true);
    } else {
      setCarga({ tipo: "erro", mensagem: errorMessage(err) });
    }
  }, [hoje]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  function campo(key: keyof Campos) {
    return (texto: string) => {
      setEditou(true);
      setCampos((atual) => ({ ...atual, [key]: texto }));
    };
  }

  /** Grava a meta (se ainda não gravou esta mesma nesta tela) e conclui o onboarding se pedido. */
  async function concluir(meta: SetGoalBody | null, qual: "usar" | "manter") {
    setErro(null);
    setEnviando(qual);
    try {
      if (meta) {
        const chave = JSON.stringify(meta);
        if (gravada.current !== chave) {
          await setGoal(meta);
          gravada.current = chave;
          setGravou(true);
        }
      }
      // No onboarding, o perfil devolvido tem `onboardingConcluidoEm`: o gate troca pelo painel.
      if (concluirOnboarding) setProfile(await setOnboarding("concluir"));
      setEnviando(null);
      onPronto?.();
    } catch (err) {
      setErro(errorMessage(err));
      setEnviando(null);
    }
  }

  function usar() {
    const sugestao = carga.tipo === "sugestao" ? carga.sugestao : null;
    if (!ajustando && sugestao) {
      const { kcal, proteinaG, carboG, gorduraG } = sugestao;
      void concluir(
        { kcal, proteinaG, carboG, gorduraG, vigenteDesde: hoje, origem: "sugerida" },
        "usar",
      );
      return;
    }
    const parsed = SetGoalSchema.safeParse({
      kcal: parseNumber(campos.kcal),
      proteinaG: parseNumber(campos.proteinaG),
      carboG: parseNumber(campos.carboG),
      gorduraG: parseNumber(campos.gorduraG),
    });
    if (!parsed.success) {
      setErros(fieldErrors(parsed.error.issues));
      // Os campos ficam no meio da rolagem: o aviso no rodapé garante que o toque não "some".
      setErro("Confira os números da meta: algum campo está vazio ou fora do limite.");
      return;
    }
    setErros({});
    setErro(null);
    const { kcal, proteinaG, carboG, gorduraG } = parsed.data;
    // Abriu "AJUSTAR" e não digitou nada = aceitou a sugestão como veio.
    const origem = sugestao && !editou ? "sugerida" : "manual";
    void concluir({ kcal, proteinaG, carboG, gorduraG, vigenteDesde: hoje, origem }, "usar");
  }

  const ocupado = enviando !== null;

  if (carga.tipo === "carregando") return moldura({ carregando: true, ocupado });

  if (carga.tipo === "faltando" || carga.tipo === "erro") {
    return moldura({
      ocupado,
      rodape:
        carga.tipo === "faltando" ? (
          <Button
            title={completarDados.titulo}
            onPress={() => completarDados.onPress(carga.faltando)}
          />
        ) : (
          <Button title="Tentar de novo" onPress={() => void carregar()} />
        ),
      children: <ErrorMessage>{carga.mensagem}</ErrorMessage>,
    });
  }

  const sugestao = carga.tipo === "sugestao" ? carga.sugestao : null;
  const atual = carga.atual;
  const podeManter = atual != null && !gravou;
  const kcalDigitada = parseNumber(campos.kcal);
  const abaixoDoPiso =
    ajustando &&
    sugestao != null &&
    Number.isFinite(kcalDigitada) &&
    kcalDigitada < sugestao.pisoKcal;

  return moldura({
    ocupado,
    rodape: (
      <>
        {/* No rodapé (fixo), não na rolagem: a falha ao gravar tem de aparecer junto do botão. */}
        <ErrorMessage>{erro}</ErrorMessage>
        {podeManter ? (
          <Button
            title="Manter minha meta"
            busy={enviando === "manter"}
            disabled={ocupado}
            onPress={() => void concluir(null, "manter")}
          />
        ) : null}
        <Button
          title="Usar esta meta"
          variant={podeManter ? "secondary" : "primary"}
          busy={enviando === "usar"}
          disabled={ocupado}
          onPress={usar}
        />
        {sugestao && !ajustando ? (
          <Button
            title="Ajustar"
            variant="secondary"
            disabled={ocupado}
            onPress={() => setAjustando(true)}
          />
        ) : null}
      </>
    ),
    children: (
      <>
        {sugestao ? (
          <>
            <Heroi sugestao={sugestao} atual={atual} />
            <GradeMacros sugestao={sugestao} />
            {sugestao.semDeficitSeguro ? (
              <Nota
                texto={
                  "Com os seus dados, comer abaixo do gasto passaria do mínimo seguro. Por isso a sugestão é o gasto do seu dia."
                }
              />
            ) : sugestao.pisoAplicado ? (
              <Nota
                texto={`A sugestão respeita um mínimo seguro de ${formatKcal(sugestao.pisoKcal)} kcal por dia.`}
              />
            ) : null}
            <ComoCalculamos
              sugestao={sugestao}
              aberto={comoCalculamos}
              onToggle={() => setComoCalculamos((v) => !v)}
            />
          </>
        ) : (
          <>
            <Nota texto={carga.tipo === "sem_sugestao" ? carga.mensagem : ""} />
            <Nota texto="Defina a sua meta do seu jeito; dá para mudar quando quiser." />
          </>
        )}

        {ajustando ? (
          <View style={styles.campos}>
            <Field
              label="Calorias (kcal)"
              value={campos.kcal}
              onChangeText={campo("kcal")}
              error={erros.kcal}
              keyboardType="number-pad"
              editable={!ocupado}
            />
            <Field
              label="Proteína (g)"
              value={campos.proteinaG}
              onChangeText={campo("proteinaG")}
              error={erros.proteinaG}
              keyboardType="number-pad"
              editable={!ocupado}
            />
            <Field
              label="Carboidrato (g)"
              value={campos.carboG}
              onChangeText={campo("carboG")}
              error={erros.carboG}
              keyboardType="number-pad"
              editable={!ocupado}
            />
            <Field
              label="Gordura (g)"
              value={campos.gorduraG}
              onChangeText={campo("gorduraG")}
              error={erros.gorduraG}
              keyboardType="number-pad"
              editable={!ocupado}
            />
            {abaixoDoPiso && sugestao ? (
              <Nota
                texto={`Esse valor fica abaixo do mínimo seguro sugerido para você (${formatKcal(sugestao.pisoKcal)} kcal). A meta é sua; se for o caso, combine com um profissional.`}
              />
            ) : null}
          </View>
        ) : null}

        <View style={styles.avisos}>
          {AVISOS_META.map((aviso) => (
            <Nota key={aviso} texto={aviso} />
          ))}
        </View>
      </>
    ),
  });
}

/** Bloco herói amarelo: kcal sugeridas (e, para quem já tem meta, a atual ao lado). */
function Heroi({ sugestao, atual }: { sugestao: SugestaoMetaDto; atual: GoalDto | null }) {
  const kcal = formatKcal(sugestao.kcal);
  return (
    <View style={styles.hero}>
      {atual ? (
        <View style={styles.comparar}>
          <Text style={styles.heroLabel}>Sua meta atual</Text>
          <Text
            accessibilityLabel={`Sua meta atual: ${formatKcal(atual.kcal)} kcal`}
            style={styles.atualNumero}
          >
            {formatKcal(atual.kcal)}
          </Text>
        </View>
      ) : null}
      <Text style={styles.heroLabel}>{atual ? "Sugerida" : "Sugerida para você"}</Text>
      <Text
        accessibilityLabel={`${kcal} kcal por dia sugeridas`}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={styles.heroNumber}
      >
        {kcal}
      </Text>
      <Text style={styles.heroLabel}>Kcal por dia</Text>
    </View>
  );
}

const MACROS: { key: "proteinaG" | "carboG" | "gorduraG"; label: string; nome: string }[] = [
  { key: "proteinaG", label: "PROTEÍNA", nome: "Proteína" },
  { key: "carboG", label: "CARBO", nome: "Carboidrato" },
  { key: "gorduraG", label: "GORDURA", nome: "Gordura" },
];

/** Grade de 3 colunas no mesmo desenho da do painel, com os gramas sugeridos. */
function GradeMacros({ sugestao }: { sugestao: SugestaoMetaDto }) {
  return (
    <View style={styles.macros}>
      {MACROS.map(({ key, label, nome }, i) => (
        <View
          key={key}
          accessible
          accessibilityLabel={`${nome}: ${formatGrams(sugestao[key])} g`}
          style={[styles.macro, i > 0 && styles.macroDivider]}
        >
          <Text style={styles.macroLabel}>{label}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.macroNumber}>
            {formatGrams(sugestao[key])}
          </Text>
          <Text style={styles.macroDetail}>g por dia</Text>
        </View>
      ))}
    </View>
  );
}

function pct(n: number): string {
  if (n === 0) return "0%";
  return `${n > 0 ? "+" : "−"}${String(Math.abs(n)).replace(".", ",")}%`;
}

/** Qual fórmula da TMB foi usada, e com que composição. */
export function textoFormula(s: SugestaoMetaDto): string {
  if (s.formulaTmb === "katch" && s.gorduraPct != null && s.massaMagraKg != null) {
    const origem = s.fonteGordura === "silhueta" ? "estimado pela silhueta" : "informado por você";
    return `Gasto em repouso (TMB, fórmula de Katch-McArdle): ${formatKcal(s.tmb)} kcal, com ${formatGrams(s.gorduraPct)}% de gordura (${origem}) e ${formatGrams(s.massaMagraKg)} kg de massa magra.`;
  }
  return `Gasto em repouso (TMB, fórmula de Mifflin-St Jeor, a partir de peso, altura, idade e sexo): ${formatKcal(s.tmb)} kcal.`;
}

/** Base da proteína e da gordura. */
export function textoProteina(s: SugestaoMetaDto): string {
  if (s.formulaTmb === "katch") {
    return `Proteína calculada sobre a massa magra (limitada a 2 g por kg do peso total); a gordura usa ${formatGrams(s.pesoReferenciaKg)} kg de peso de referência; o carboidrato completa as kcal.`;
  }
  return `Proteína e gordura calculadas sobre ${formatGrams(s.pesoReferenciaKg)} kg de peso de referência; o carboidrato completa as kcal.`;
}

/** "COMO CALCULAMOS": link que expande TMB, fator, ajuste e piso (números vêm da API). */
function ComoCalculamos({
  sugestao: s,
  aberto,
  onToggle,
}: {
  sugestao: SugestaoMetaDto;
  aberto: boolean;
  onToggle(): void;
}) {
  const fator = String(s.fatorAtividade).replace(".", ",");
  return (
    <View style={styles.como}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Como calculamos"
        accessibilityState={{ expanded: aberto }}
        onPress={onToggle}
        hitSlop={8}
        style={styles.comoLink}
      >
        <Text style={styles.comoLinkText}>
          {aberto ? "Como calculamos ▲" : "Como calculamos ▼"}
        </Text>
      </Pressable>
      {aberto ? (
        <View style={styles.comoCorpo}>
          <Nota texto={`Idade: ${s.idade} anos.`} />
          <Nota texto={textoFormula(s)} />
          <Nota
            texto={`Fator de atividade: × ${fator} = gasto do dia de ${formatKcal(s.gastoDiario)} kcal.`}
          />
          <Nota texto={`Ajuste do objetivo: ${pct(s.ajustePct)} sobre o gasto do dia.`} />
          <Nota
            texto={`Mínimo seguro (piso): ${formatKcal(s.pisoKcal)} kcal, o maior entre a TMB e um mínimo fixo.`}
          />
          <Nota texto={textoProteina(s)} />
          {s.fonteGordura === "silhueta" ? (
            <Nota texto="A silhueta é uma estimativa: usamos o meio da faixa de gordura da figura escolhida. Se você souber o seu percentual, informe no perfil." />
          ) : null}
          <Nota
            texto={
              "Fórmulas erram cerca de 10% para mais ou para menos em cada pessoa. A meta é sua: ajuste quando quiser."
            }
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: 6,
    padding: theme.space.page,
    backgroundColor: c.accent,
    borderWidth: theme.border.heavy,
    borderColor: c.ink,
  },
  heroLabel: { ...textStyles.label, fontSize: 13, color: c.ink },
  heroNumber: { ...textStyles.heroNumber, color: c.ink, paddingTop: 8 },
  comparar: {
    gap: 2,
    paddingBottom: 10,
    marginBottom: 4,
    borderBottomWidth: theme.border.heavy,
    borderColor: c.ink,
  },
  atualNumero: { ...textStyles.macroNumber, color: c.ink },
  macros: {
    flexDirection: "row",
    borderWidth: theme.border.heavy,
    borderColor: c.ink,
  },
  macro: { flex: 1, gap: 2, paddingHorizontal: 10, paddingVertical: theme.space.row },
  macroDivider: { borderLeftWidth: theme.border.heavy, borderColor: c.ink },
  macroLabel: { ...textStyles.label, color: c.ink },
  macroNumber: { ...textStyles.macroNumber, color: c.ink },
  macroDetail: { ...textStyles.label, textTransform: "none", color: c.textMuted },
  como: { gap: 8 },
  comoLink: { minHeight: theme.touch, justifyContent: "center", alignSelf: "flex-start" },
  comoLinkText: {
    ...textStyles.label,
    fontSize: 13,
    textDecorationLine: "underline",
    color: c.ink,
  },
  comoCorpo: {
    gap: 6,
    paddingLeft: theme.space.row,
    borderLeftWidth: theme.border.heavy,
    borderColor: c.ink,
  },
  campos: { gap: theme.space.row },
  avisos: {
    gap: 6,
    paddingTop: theme.space.row,
    borderTopWidth: theme.border.hair,
    borderColor: c.hairline,
  },
});
