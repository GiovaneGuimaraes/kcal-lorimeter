import { router } from "expo-router";
import { type ReactNode, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { errorMessage } from "../api/client";
import { setOnboarding } from "../api/profile";
import { useProfile } from "../profile/profile-store";
import { ErrorMessage, TopBar } from "../ui/components";
import { textStyles, theme } from "../ui/theme";
import { rotuloPasso } from "./passos";
import type { Passo } from "./proximo-passo";

const c = theme.color;

type StepLayoutProps = {
  passo: Passo;
  /** Título-cartaz (ex.: "O que você quer?"), exibido em maiúsculas. */
  titulo: string;
  /** Passo anterior para o "←"; `null` = sem voltar (passo 1). */
  anterior: Passo | null;
  /** Mostra só o indicador (perfil ainda não carregado). */
  carregando?: boolean;
  /** Enviando: o "←" fica desabilitado (sair no meio deixaria o passo pela metade). */
  ocupado?: boolean;
  children?: ReactNode;
  /** Rodapé fixo (botões). */
  rodape?: ReactNode;
  /** Mostra "PULAR POR AGORA" no rodapé (passos 2–5; o passo 1 tem o botão próprio). */
  pular?: boolean;
};

type StepLayoutComPularProps = Omit<StepLayoutProps, "rodape"> & {
  /**
   * Rodapé fixo; em forma de função recebe `pulando` (o "PULAR POR AGORA" está em andamento) para
   * desabilitar os botões do passo enquanto isso.
   */
  rodape?: ReactNode | ((pulando: boolean) => ReactNode);
};

/**
 * Esqueleto de um passo do onboarding (docs/ONBOARDING.md § 4): `TopBar` com "←" e "PASSO 0N / 06",
 * título display gigante, conteúdo rolável e rodapé fixo com borda superior 3. Com `pular`, o
 * rodapé ganha o link discreto "PULAR POR AGORA" (mesmo efeito do botão do passo 1).
 */
export function StepLayout({
  passo,
  anterior,
  pular,
  ocupado,
  rodape: rodapeProp,
  ...resto
}: StepLayoutComPularProps) {
  const { setProfile } = useProfile();
  const [pulando, setPulando] = useState(false);
  const [erroPular, setErroPular] = useState<string | null>(null);

  async function pularAgora() {
    setErroPular(null);
    setPulando(true);
    try {
      // O perfil devolvido tem `onboardingPuladoEm`: o gate troca o onboarding pelo painel.
      setProfile(await setOnboarding("pular"));
    } catch (err) {
      setErroPular(errorMessage(err));
      setPulando(false);
    }
  }

  const bloqueado = !!ocupado || pulando;
  const rodape = typeof rodapeProp === "function" ? rodapeProp(pulando) : rodapeProp;
  return (
    <TelaCartaz
      barra={rotuloPasso(passo)}
      onBack={anterior ? () => voltarPara(anterior) : undefined}
      ocupado={bloqueado}
      rodape={
        pular ? (
          <>
            {rodape}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Pular por agora"
              accessibilityState={{ disabled: bloqueado, busy: pulando }}
              disabled={bloqueado}
              onPress={pularAgora}
              style={styles.pular}
            >
              <Text style={[styles.pularText, bloqueado && styles.pularTextOff]}>
                PULAR POR AGORA
              </Text>
            </Pressable>
            <ErrorMessage>{erroPular}</ErrorMessage>
          </>
        ) : (
          rodape
        )
      }
      {...resto}
    />
  );
}

type TelaCartazProps = Omit<StepLayoutProps, "passo" | "anterior" | "pular"> & {
  /** Título da `TopBar`. */
  barra: string;
  onBack?(): void;
};

/** Tela no formato do onboarding (barra, título-cartaz, conteúdo, rodapé fixo). */
export function TelaCartaz({
  barra,
  onBack,
  titulo,
  carregando,
  ocupado,
  children,
  rodape,
}: TelaCartazProps) {
  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
      <TopBar title={barra} onBack={onBack} backDisabled={!!ocupado} />
      {carregando ? (
        <ActivityIndicator style={styles.loading} color={c.ink} />
      ) : (
        <KeyboardAvoidingView
          style={styles.safe}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={styles.title}>
              {titulo}
            </Text>
            {children}
          </ScrollView>
          {rodape ? <View style={styles.footer}>{rodape}</View> : null}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

/** "←": volta na pilha; se o passo foi aberto direto (retomada), abre o anterior. */
export function voltarPara(anterior: Passo) {
  if (router.canGoBack()) router.back();
  else router.replace(`/onboarding/${anterior}`);
}

/** Avança para o passo seguinte. */
export function irPara(passo: Passo) {
  router.push(`/onboarding/${passo}`);
}

/** Linha mono de explicação (hint, consentimento, avisos neutros). */
export function Nota({ texto }: { texto: string }) {
  return <Text style={styles.nota}>{texto}</Text>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.paper },
  loading: { flex: 1 },
  content: { padding: theme.space.page, gap: theme.space.block },
  title: {
    fontFamily: theme.font.display,
    fontSize: 48,
    lineHeight: 46,
    letterSpacing: -2,
    textTransform: "uppercase",
    color: c.ink,
  },
  footer: {
    gap: 10,
    padding: theme.space.page,
    borderTopWidth: theme.border.heavy,
    borderColor: c.ink,
    backgroundColor: c.paper,
  },
  nota: { ...textStyles.line, fontSize: 13, color: c.textMuted },
  pular: { minHeight: theme.touch, alignItems: "center", justifyContent: "center" },
  pularText: { ...textStyles.line, textDecorationLine: "underline", color: c.ink },
  pularTextOff: { color: c.textFaint },
});
