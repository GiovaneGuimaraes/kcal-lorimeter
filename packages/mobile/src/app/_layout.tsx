import { Archivo_500Medium } from "@expo-google-fonts/archivo/500Medium";
import { Archivo_700Bold } from "@expo-google-fonts/archivo/700Bold";
import { Archivo_900Black } from "@expo-google-fonts/archivo/900Black";
import { IBMPlexMono_400Regular } from "@expo-google-fonts/ibm-plex-mono/400Regular";
import { IBMPlexMono_600SemiBold } from "@expo-google-fonts/ibm-plex-mono/600SemiBold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SessionProvider, useSession } from "../auth/session";
import { ProfileProvider, useProfile } from "../profile/profile-store";
import { theme } from "../ui/theme";
import { ReviewProvider } from "../voice/review-store";

/** Só os pesos usados em `theme.font` (import por peso para não empacotar a família inteira). */
const FONTS = {
  Archivo_900Black,
  Archivo_700Bold,
  Archivo_500Medium,
  IBMPlexMono_400Regular,
  IBMPlexMono_600SemiBold,
};

export default function RootLayout() {
  return (
    <SessionProvider>
      <ProfileProvider>
        <ReviewProvider>
          <RootNavigator />
        </ReviewProvider>
      </ProfileProvider>
    </SessionProvider>
  );
}

/**
 * Gate com `Stack.Protected` (rota fora do grupo liberado redireciona para a primeira disponível):
 * - sem sessão: só `login`/`cadastro`;
 * - com sessão e onboarding pendente (nem concluído nem pulado, ver `ProfileProvider`): só o grupo
 *   `onboarding/*`, que abre no passo onde a pessoa parou;
 * - com sessão e onboarding resolvido: o app (`index`, `revisao`, `meta`, `lancamento`, `perfil`).
 *
 * Enquanto a sessão, o perfil ou as fontes carregam, mostra o indicador de carregamento. Se a fonte
 * falhar, segue com a fonte do sistema; se o `GET /profile` falhar, segue para o app. "Pendente" é
 * decidido na primeira carga da sessão: um `refresh()` posterior não manda ninguém ao onboarding.
 *
 * Depois que o `Stack` montou ele não é mais desmontado (desmontar e remontar quebra o
 * redirecionamento do `Stack.Protected`): no login, enquanto o `GET /profile` não volta, a tela de
 * login continua liberada por baixo de um indicador por cima de tudo, e só então o gate decide entre
 * onboarding e painel.
 */
function RootNavigator() {
  const { status } = useSession();
  const { status: profileStatus, pendente } = useProfile();
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const carregandoPerfil = profileStatus === "loading";
  const baseCarregada = status !== "loading" && (fontsLoaded || fontError != null);
  const podeMontarStack = baseCarregada && !carregandoPerfil;
  // "Já esteve pronto": vira true no primeiro commit com o Stack na tela e não volta mais.
  const [stackMontado, setStackMontado] = useState(false);
  useEffect(() => {
    if (podeMontarStack) setStackMontado(true);
  }, [podeMontarStack]);

  if (!baseCarregada || (carregandoPerfil && !stackMontado)) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={theme.color.ink} />
      </View>
    );
  }

  const liberado = status === "signedIn" && !carregandoPerfil;
  return (
    <View style={styles.root}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={liberado && !pendente}>
          <Stack.Screen name="index" />
          <Stack.Screen name="revisao" />
          <Stack.Screen name="meta" />
          <Stack.Screen name="lancamento" />
          <Stack.Screen name="perfil" />
          <Stack.Screen name="sugestao" />
        </Stack.Protected>
        <Stack.Protected guard={liberado && pendente}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={!liberado}>
          <Stack.Screen name="login" />
          <Stack.Screen name="cadastro" />
        </Stack.Protected>
      </Stack>
      {carregandoPerfil ? (
        <View style={[StyleSheet.absoluteFill, styles.loading]}>
          <ActivityIndicator color={theme.color.ink} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.color.paper,
  },
});
