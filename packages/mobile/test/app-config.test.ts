import fs from "node:fs";
import path from "node:path";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const appConfig = require("../app.config.js") as {
  (ctx: { config: { plugins?: unknown[] } }): { plugins?: unknown[] };
  allowCleartext(env: Record<string, string | undefined>): boolean;
};

const CLEARTEXT_PLUGIN = ["expo-build-properties", { android: { usesCleartextTraffic: true } }];

function pluginsFor(env: Record<string, string | undefined>) {
  const saved = { ...process.env };
  delete process.env.KCAL_ALLOW_CLEARTEXT;
  delete process.env.EAS_BUILD_PROFILE;
  Object.assign(process.env, env);
  try {
    return appConfig({ config: { plugins: ["expo-router"] } }).plugins;
  } finally {
    process.env = saved;
  }
}

describe("app.config.js — cleartext HTTP", () => {
  it.each([
    [{ KCAL_ALLOW_CLEARTEXT: "1" }, true],
    [{ KCAL_ALLOW_CLEARTEXT: "true" }, true],
    [{ KCAL_ALLOW_CLEARTEXT: "TRUE" }, true],
    [{ KCAL_ALLOW_CLEARTEXT: "0" }, false],
    [{ KCAL_ALLOW_CLEARTEXT: "false" }, false],
    // A variável explícita vence o nome do perfil.
    [{ KCAL_ALLOW_CLEARTEXT: "0", EAS_BUILD_PROFILE: "development" }, false],
    [{ KCAL_ALLOW_CLEARTEXT: "1", EAS_BUILD_PROFILE: "production" }, true],
    // Plano B: sem a variável, vale o perfil.
    [{ EAS_BUILD_PROFILE: "development" }, true],
    [{ EAS_BUILD_PROFILE: "preview" }, true],
    [{ EAS_BUILD_PROFILE: "production" }, false],
    [{}, false],
    [{ KCAL_ALLOW_CLEARTEXT: "" }, false],
    [{ KCAL_ALLOW_CLEARTEXT: "talvez" }, false],
  ])("%j → cleartext %s", (env, esperado) => {
    const plugins = pluginsFor(env);
    expect(plugins).toEqual(esperado ? ["expo-router", CLEARTEXT_PLUGIN] : ["expo-router"]);
  });

  it("eas.json: development e preview definem KCAL_ALLOW_CLEARTEXT=1; production não", () => {
    const eas = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "eas.json"), "utf8")) as {
      build: Record<string, { env?: Record<string, string> }>;
    };
    expect(eas.build.development?.env?.KCAL_ALLOW_CLEARTEXT).toBe("1");
    expect(eas.build.preview?.env?.KCAL_ALLOW_CLEARTEXT).toBe("1");
    expect(eas.build.production?.env?.KCAL_ALLOW_CLEARTEXT).toBeUndefined();
  });

  it("app.json: plugin de reconhecimento de fala registrado e expo-audio fora", () => {
    const app = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "app.json"), "utf8")) as {
      expo: { plugins: Array<string | [string, unknown]> };
    };
    const nomes = app.expo.plugins.map((p) => (Array.isArray(p) ? p[0] : p));
    expect(nomes).toContain("expo-speech-recognition");
    expect(nomes).not.toContain("expo-audio");
  });
});
