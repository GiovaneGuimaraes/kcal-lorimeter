import { router } from "expo-router";
import { PlaceholderScreen } from "../onboarding/placeholder";

/** Perfil (provisório: só o título; conteúdo nas próximas tarefas). */
export default function PerfilScreen() {
  return <PlaceholderScreen titulo="Perfil" onBack={() => router.back()} />;
}
