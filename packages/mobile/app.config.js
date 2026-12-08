// Estende o app.json. Cleartext HTTP (a API local roda em http://<IP>:3000, sem HTTPS):
// - perfil `development` (APK debug): o manifest de debug do Android já libera, não precisa de nada;
// - perfil `preview` (APK release): o Android 9+ bloqueia HTTP por padrão, então liberamos aqui;
// - `production` e qualquer outro: NUNCA libera (HTTPS obrigatório).
// EAS_BUILD_PROFILE é definida pelo EAS Build com o nome do perfil do eas.json.
module.exports = ({ config }) => {
  const profile = process.env.EAS_BUILD_PROFILE;
  if (profile !== "development" && profile !== "preview") return config;
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ["expo-build-properties", { android: { usesCleartextTraffic: true } }],
    ],
  };
};
