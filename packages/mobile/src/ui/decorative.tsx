import type { ReactNode } from "react";
import { Platform, View } from "react-native";

/**
 * Imagem decorativa escondida dos leitores de tela. `accessibilityElementsHidden` no `<Svg>` gera
 * aviso no web (a prop vai parar no DOM), então o esconder fica num `View` e por plataforma:
 * `aria-hidden` no web; `accessibilityElementsHidden` (iOS) + `importantForAccessibility` (Android).
 */
export function Decorativo({ children }: { children: ReactNode }) {
  if (Platform.OS === "web") return <View aria-hidden>{children}</View>;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </View>
  );
}
