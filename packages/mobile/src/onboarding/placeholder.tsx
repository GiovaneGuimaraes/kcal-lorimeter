import { StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TopBar } from "../ui/components";
import { textStyles, theme } from "../ui/theme";

/**
 * Tela provisória do onboarding/perfil (T-033): só o título. O conteúdo de cada passo vem nas
 * próximas tarefas (T-034 a T-037).
 */
export function PlaceholderScreen({
  titulo,
  rotulo,
  onBack,
}: {
  titulo: string;
  rotulo?: string;
  onBack?(): void;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <TopBar title={titulo} onBack={onBack} />
      {rotulo ? <Text style={styles.rotulo}>{rotulo}</Text> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.color.paper },
  rotulo: { ...textStyles.label, color: theme.color.textMuted, padding: theme.space.page },
});
