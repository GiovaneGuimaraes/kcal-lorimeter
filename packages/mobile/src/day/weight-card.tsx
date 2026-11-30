import type { WeightDto } from "@kcal/shared";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { listWeights } from "../api/profile";
import { useProfile } from "../profile/profile-store";
import { textStyles, theme } from "../ui/theme";
import { addDays, todayLocal } from "./dates";
import { JANELA_PESO_DIAS, montarCardPeso } from "./peso-card";

const c = theme.color;

/**
 * Card de peso e objetivo do painel (docs/ONBOARDING.md § 3, v1 itens 3–4), só no dia de hoje:
 * "PESO · 71,2 KG · −1,8 desde 12/11", "faltam 4,2 kg" (com peso-alvo) e "OBJETIVO: …". Sem
 * pesagem → link "REGISTRAR PESO" para o perfil. Sem gráfico, previsão nem cor de alerta.
 *
 * Recarrega as pesagens ao ganhar foco (ex.: voltar do perfil depois de registrar peso). Enquanto
 * carrega, ou se a lista falhar e o perfil não tiver peso, não mostra nada (o card é secundário:
 * não vira erro no painel). Dado de saúde só em memória, nada em log.
 */
export function WeightCard() {
  const { profile } = useProfile();
  // `null` = ainda carregando; `erro` = a lista falhou (cai no peso do perfil, se houver).
  const [pesagens, setPesagens] = useState<WeightDto[] | null>(null);
  const [erro, setErro] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      // Datas locais: "hoje" é o dia do aparelho, não o UTC da API.
      const hoje = todayLocal();
      listWeights({ de: addDays(hoje, -(JANELA_PESO_DIAS - 1)), ate: hoje })
        .then((lista) => {
          if (!ativo) return;
          setPesagens(lista);
          setErro(false);
        })
        .catch(() => {
          if (ativo) setErro(true);
        });
      return () => {
        ativo = false;
      };
    }, []),
  );

  if (pesagens === null && !erro) return null;
  const card = montarCardPeso(erro ? [] : (pesagens ?? []), profile);
  // Lista falhou e o perfil não sabe o peso: não dá para afirmar "sem pesagem".
  if (erro && card.tipo === "sem-pesagem") return null;

  return (
    <View testID="card-peso" style={styles.card}>
      {card.tipo === "peso" ? (
        <>
          <Text style={styles.peso}>{card.peso}</Text>
          {card.falta ? <Text style={styles.linha}>{card.falta}</Text> : null}
        </>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Registrar peso"
          accessibilityHint="Abre o perfil para registrar o peso de hoje"
          onPress={() => router.push("/perfil")}
          hitSlop={8}
          style={styles.registrar}
        >
          <Text style={styles.registrarText}>REGISTRAR PESO</Text>
        </Pressable>
      )}
      {card.objetivo ? <Text style={styles.objetivo}>{card.objetivo}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 4,
    paddingHorizontal: theme.space.page,
    paddingVertical: theme.space.row,
    borderBottomWidth: theme.border.heavy,
    borderColor: c.ink,
  },
  peso: { ...textStyles.line, fontFamily: theme.font.monoBold, color: c.ink },
  linha: { ...textStyles.line, color: c.textMuted },
  objetivo: { ...textStyles.label, color: c.textMuted },
  registrar: { minHeight: theme.touch, justifyContent: "center", alignSelf: "flex-start" },
  registrarText: { ...textStyles.line, textDecorationLine: "underline", color: c.ink },
});
