// Estende o app.json. Cleartext HTTP (a API local roda em http://<IP>:3000, sem HTTPS):
// - o liga/desliga é a variável KCAL_ALLOW_CLEARTEXT ("1"/"true" liga; "0"/"false" desliga), definida
//   explicitamente no `env` dos perfis `development` e `preview` do eas.json. `production` não define:
//   HTTPS obrigatório;
// - só se KCAL_ALLOW_CLEARTEXT não estiver definida, vale o nome do perfil em EAS_BUILD_PROFILE
//   (`development`/`preview` liberam). É um plano B: não dependemos dessa variável existir na hora
//   em que o EAS avalia este arquivo;
// - perfil `development` (APK debug): o manifest de debug do Android já libera; `preview` (APK
//   release) precisa do plugin abaixo, porque o Android 9+ bloqueia HTTP por padrão.
const ON = new Set(["1", "true"]);
const OFF = new Set(["0", "false"]);

function allowCleartext(env) {
  const flag = (env.KCAL_ALLOW_CLEARTEXT ?? "").trim().toLowerCase();
  if (ON.has(flag)) return true;
  if (OFF.has(flag)) return false;
  const profile = env.EAS_BUILD_PROFILE;
  return profile === "development" || profile === "preview";
}

module.exports = ({ config }) => {
  if (!allowCleartext(process.env)) return config;
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ["expo-build-properties", { android: { usesCleartextTraffic: true } }],
    ],
  };
};

module.exports.allowCleartext = allowCleartext;
