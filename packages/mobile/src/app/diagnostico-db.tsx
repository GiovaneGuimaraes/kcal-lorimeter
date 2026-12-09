import { router } from "expo-router";
import { deleteDatabaseSync, openDatabaseSync } from "expo-sqlite";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { type CheckResult, runChecks } from "../local-db/checks";
import { Button, TopBar } from "../ui/components";
import { theme } from "../ui/theme";

/**
 * Diagnóstico do banco local (spike T1 do local-first): roda no aparelho as provas de Drizzle
 * síncrono sobre expo-sqlite e do que o Hermes precisa ter. SÓ em development (`__DEV__`);
 * nenhuma tela real depende disto. Abre por `kcal-lorimeter://diagnostico-db` ou pelo link "banco
 * local (diagnóstico)" em Perfil/Login.
 */
export default function DiagnosticoDbScreen() {
  const [resultados, setResultados] = useState<CheckResult[] | null>(null);
  const [rodando, setRodando] = useState(false);

  async function rodar() {
    setRodando(true);
    try {
      setResultados(
        await runChecks({
          open: (nome) => openDatabaseSync(nome),
          remove: (nome) => deleteDatabaseSync(nome),
        }),
      );
    } catch (e) {
      setResultados([
        {
          nome: "executar as verificações",
          ok: false,
          detalhe: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
        },
      ]);
    } finally {
      setRodando(false);
    }
  }

  const falhas = resultados?.filter((r) => !r.ok).length ?? 0;
  return (
    <SafeAreaView style={styles.root}>
      <TopBar
        title="Diagnóstico do banco local"
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {__DEV__ ? (
          <>
            <Text style={styles.texto}>
              Abre um banco de teste no aparelho, aplica as migrações, roda um seed e imita
              lançar/somar o dia. Apaga o banco de teste no fim; não toca nos seus dados.
            </Text>
            <Button
              title={rodando ? "Rodando…" : "Rodar verificações"}
              onPress={() => void rodar()}
              disabled={rodando}
            />
            {resultados ? (
              <Text accessibilityRole="header" style={[styles.resumo, falhas > 0 && styles.falhou]}>
                {falhas === 0
                  ? `TUDO OK (${resultados.length}/${resultados.length})`
                  : `${falhas} FALHOU DE ${resultados.length}`}
              </Text>
            ) : null}
            {resultados?.map((r) => (
              <View key={r.nome} style={styles.linha}>
                <Text style={[styles.status, !r.ok && styles.falhou]}>
                  {r.ok ? "OK" : "FALHOU"}
                </Text>
                <View style={styles.corpo}>
                  <Text style={styles.nome}>{r.nome}</Text>
                  <Text selectable style={styles.detalhe}>
                    {r.detalhe}
                  </Text>
                </View>
              </View>
            ))}
          </>
        ) : (
          <Text style={styles.texto}>Disponível só em development build.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.color.paper },
  content: { padding: theme.space.page, gap: theme.space.row },
  texto: { fontFamily: theme.font.body, fontSize: 15, color: theme.color.textMuted },
  resumo: { fontFamily: theme.font.display, fontSize: 22, color: theme.color.ink },
  falhou: { color: theme.color.danger },
  linha: {
    flexDirection: "row",
    gap: 12,
    borderTopWidth: theme.border.hair,
    borderTopColor: theme.color.hairline,
    paddingTop: 10,
  },
  status: { width: 64, fontFamily: theme.font.monoBold, fontSize: 13, color: theme.color.ink },
  corpo: { flex: 1, gap: 2 },
  nome: { fontFamily: theme.font.bold, fontSize: 14, color: theme.color.ink },
  detalhe: { fontFamily: theme.font.mono, fontSize: 12, color: theme.color.textMuted },
});
