import { router } from "expo-router";
import { Pressable, Text } from "react-native";
import { theme } from "../ui/theme";

/** Link pequeno para a tela de diagnóstico do banco local. Só aparece em development. */
export function DiagnosticoDbLink() {
  if (!__DEV__) return null;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push("/diagnostico-db")}
      style={{ minHeight: theme.touch, justifyContent: "center", alignItems: "center" }}
    >
      <Text style={{ fontFamily: theme.font.mono, fontSize: 11, color: theme.color.textFaint }}>
        banco local (diagnóstico)
      </Text>
    </Pressable>
  );
}
