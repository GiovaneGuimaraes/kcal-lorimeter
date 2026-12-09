import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ensureDbDir, InvalidEnvError, loadEnv } from "../src/env";

const SECRET = "segredo-de-teste-com-mais-de-32-caracteres";
const BASE = path.resolve("/repo");

describe("loadEnv", () => {
  it("aplica defaults: DB_PATH data/kcal.sqlite (relativo à base) e PORT 3000", () => {
    expect(loadEnv({ JWT_SECRET: SECRET }, BASE)).toEqual({
      dbPath: path.join(BASE, "data", "kcal.sqlite"),
      jwtSecret: SECRET,
      port: 3000,
      host: "127.0.0.1",
      enableAiVoice: false,
    });
  });

  it("variáveis vazias contam como ausentes", () => {
    expect(loadEnv({ JWT_SECRET: SECRET, DB_PATH: "", PORT: " " }, BASE)).toMatchObject({
      dbPath: path.join(BASE, "data", "kcal.sqlite"),
      port: 3000,
    });
  });

  it("lê DB_PATH e PORT; DB_PATH absoluto e :memory: ficam como estão", () => {
    const abs = path.resolve("/outro/lugar/k.sqlite");
    expect(loadEnv({ JWT_SECRET: SECRET, DB_PATH: abs, PORT: "8080" }, BASE)).toEqual({
      dbPath: abs,
      jwtSecret: SECRET,
      port: 8080,
      host: "127.0.0.1",
      enableAiVoice: false,
    });
    expect(loadEnv({ JWT_SECRET: SECRET, DB_PATH: ":memory:" }, BASE).dbPath).toBe(":memory:");
  });

  it("HOST: default 127.0.0.1; lê 0.0.0.0 (rede local); vazio conta como ausente", () => {
    expect(loadEnv({ JWT_SECRET: SECRET, HOST: "0.0.0.0" }, BASE).host).toBe("0.0.0.0");
    expect(loadEnv({ JWT_SECRET: SECRET, HOST: " " }, BASE).host).toBe("127.0.0.1");
  });

  it("JWT_SECRET ausente → erro claro", () => {
    expect(() => loadEnv({}, BASE)).toThrow(InvalidEnvError);
    expect(() => loadEnv({}, BASE)).toThrow(/JWT_SECRET não definido/);
  });

  it("JWT_SECRET com menos de 32 caracteres → erro claro", () => {
    expect(() => loadEnv({ JWT_SECRET: "a".repeat(31) }, BASE)).toThrow(
      /JWT_SECRET precisa ter pelo menos 32 caracteres/,
    );
    expect(loadEnv({ JWT_SECRET: "a".repeat(32) }, BASE).jwtSecret).toHaveLength(32);
  });

  it.each([["abc"], ["0"], ["70000"], ["3.5"]])("PORT inválida %j → erro claro", (port) => {
    expect(() => loadEnv({ JWT_SECRET: SECRET, PORT: port }, BASE)).toThrow(
      /PORT deve ser um número inteiro entre 1 e 65535/,
    );
  });
});

describe("ensureDbDir", () => {
  it("cria a pasta do arquivo se faltar", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kcal-env-"));
    try {
      const dbPath = path.join(tmp, "data", "sub", "kcal.sqlite");
      ensureDbDir(dbPath);
      expect(fs.statSync(path.dirname(dbPath)).isDirectory()).toBe(true);
      ensureDbDir(dbPath); // idempotente
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("não faz nada para :memory:", () => {
    expect(() => ensureDbDir(":memory:")).not.toThrow();
  });
});

describe("loadEnv — HOST e ENABLE_AI_VOICE", () => {
  it.each(["127.0.0.1", "0.0.0.0", "192.168.0.10", "::1", "::", "localhost"])(
    "HOST %s é aceito",
    (host) => {
      expect(loadEnv({ JWT_SECRET: SECRET, HOST: host }, BASE).host).toBe(host);
    },
  );

  it.each(["abc!", "999.1.1.1", "http://localhost", "1.2.3", "127.0.0.1:3000"])(
    "HOST %s é inválido → erro claro",
    (host) => {
      expect(() => loadEnv({ JWT_SECRET: SECRET, HOST: host }, BASE)).toThrow(
        /HOST deve ser um endereço IP/,
      );
    },
  );

  it("ENABLE_AI_VOICE: desligado por padrão; 1/true liga; 0/false/vazio desligam; lixo → erro", () => {
    expect(loadEnv({ JWT_SECRET: SECRET }, BASE).enableAiVoice).toBe(false);
    expect(loadEnv({ JWT_SECRET: SECRET, ENABLE_AI_VOICE: "" }, BASE).enableAiVoice).toBe(false);
    expect(loadEnv({ JWT_SECRET: SECRET, ENABLE_AI_VOICE: "0" }, BASE).enableAiVoice).toBe(false);
    expect(loadEnv({ JWT_SECRET: SECRET, ENABLE_AI_VOICE: "false" }, BASE).enableAiVoice).toBe(
      false,
    );
    expect(loadEnv({ JWT_SECRET: SECRET, ENABLE_AI_VOICE: "1" }, BASE).enableAiVoice).toBe(true);
    expect(loadEnv({ JWT_SECRET: SECRET, ENABLE_AI_VOICE: "TRUE" }, BASE).enableAiVoice).toBe(true);
    expect(() => loadEnv({ JWT_SECRET: SECRET, ENABLE_AI_VOICE: "talvez" }, BASE)).toThrow(
      /ENABLE_AI_VOICE/,
    );
  });
});

describe("loadEnv — chaves de STT/LLM", () => {
  it("são opcionais: ausentes ou vazias ficam fora do resultado", () => {
    const env = loadEnv({ JWT_SECRET: SECRET, OPENAI_API_KEY: "", ANTHROPIC_API_KEY: " " }, BASE);
    expect(env).not.toHaveProperty("openaiApiKey");
    expect(env).not.toHaveProperty("anthropicApiKey");
  });

  it("lê as duas quando definidas", () => {
    expect(
      loadEnv(
        { JWT_SECRET: SECRET, OPENAI_API_KEY: "chave-falsa-1", ANTHROPIC_API_KEY: "chave-falsa-2" },
        BASE,
      ),
    ).toMatchObject({ openaiApiKey: "chave-falsa-1", anthropicApiKey: "chave-falsa-2" });
  });
});
