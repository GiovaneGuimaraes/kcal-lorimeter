import { Stack } from "expo-router";

/**
 * Grupo do onboarding: só existe enquanto ele está pendente (gate no `_layout` da raiz). Entra pelo
 * `index`, que redireciona para o passo onde a pessoa parou (`proximoPasso`).
 */
export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
