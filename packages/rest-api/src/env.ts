import fs from "node:fs";
import { isIP } from "node:net";
import path from "node:path";
import { z } from "zod";

/** Tamanho mínimo do `JWT_SECRET` (HS256 pede chave de pelo menos 256 bits). */
export const MIN_JWT_SECRET_LENGTH = 32;

/** Variável definida mas vazia (`PORT=` no `.env`) conta como ausente. */
const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const HOST_ERROR = "HOST deve ser um endereço IP (ex.: 127.0.0.1 ou 0.0.0.0) ou localhost";

const PORT_ERROR = "PORT deve ser um número inteiro entre 1 e 65535";

const EnvSchema = z.object({
  DB_PATH: z.preprocess(emptyToUndefined, z.string().trim().default("data/kcal.sqlite")),
  JWT_SECRET: z.preprocess(
    emptyToUndefined,
    z.string({ error: "JWT_SECRET não definido (veja .env.example)" }).min(MIN_JWT_SECRET_LENGTH, {
      error: `JWT_SECRET precisa ter pelo menos ${MIN_JWT_SECRET_LENGTH} caracteres`,
    }),
  ),
  HOST: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .refine((h) => h === "localhost" || isIP(h) !== 0, { error: HOST_ERROR })
      .default("127.0.0.1"),
  ),
  PORT: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: PORT_ERROR })
      .int({ error: PORT_ERROR })
      .min(1, { error: PORT_ERROR })
      .max(65535, { error: PORT_ERROR })
      .default(3000),
  ),
  ENABLE_AI_VOICE: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .toLowerCase()
      .refine((v) => ["1", "true", "0", "false"].includes(v), {
        error: "ENABLE_AI_VOICE deve ser 1/true ou 0/false",
      })
      .optional(),
  ),
  OPENAI_API_KEY: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  ANTHROPIC_API_KEY: z.preprocess(emptyToUndefined, z.string().trim().optional()),
});

export interface ServerEnv {
  /** Caminho absoluto do SQLite, ou `":memory:"`. */
  dbPath: string;
  jwtSecret: string;
  port: number;
  /** Interface de rede em que escuta. Padrão `127.0.0.1` (só esta máquina); `0.0.0.0` abre para a rede local. */
  host: string;
  /**
   * Liga o caminho antigo com IA (STT OpenAI em `POST /voice` + extração Claude), se as chaves
   * existirem. Desligado por padrão: o lançamento por voz usa o reconhecimento do aparelho e o
   * extrator por regras, sem chave nenhuma.
   */
  enableAiVoice: boolean;
  /** Chave do STT (OpenAI). Só vale com `ENABLE_AI_VOICE`; sem ela, `POST /voice` responde 503. */
  openaiApiKey?: string;
  /** Chave da extração (Anthropic). Só vale com `ENABLE_AI_VOICE`; sem ela, o extrator por regras. */
  anthropicApiKey?: string;
}

/** Variável de ambiente ausente ou inválida. A mensagem já diz o que corrigir. */
export class InvalidEnvError extends Error {
  override readonly name = "InvalidEnvError";
}

/**
 * Lê e valida as variáveis do servidor. `DB_PATH` relativo é resolvido a partir de `baseDir`
 * (o `server.ts` passa a raiz do repo, onde `data/*.sqlite*` está no `.gitignore`).
 */
export function loadEnv(env: NodeJS.ProcessEnv, baseDir: string): ServerEnv {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const msgs = parsed.error.issues.map((i) => `- ${i.message}`).join("\n");
    throw new InvalidEnvError(`Configuração inválida da rest-api:\n${msgs}`);
  }

  const { DB_PATH, HOST, JWT_SECRET, PORT, ENABLE_AI_VOICE, OPENAI_API_KEY, ANTHROPIC_API_KEY } =
    parsed.data;
  const dbPath = DB_PATH === ":memory:" ? DB_PATH : path.resolve(baseDir, DB_PATH);
  return {
    dbPath,
    jwtSecret: JWT_SECRET,
    host: HOST,
    port: PORT,
    enableAiVoice: ENABLE_AI_VOICE === "1" || ENABLE_AI_VOICE === "true",
    ...(OPENAI_API_KEY ? { openaiApiKey: OPENAI_API_KEY } : {}),
    ...(ANTHROPIC_API_KEY ? { anthropicApiKey: ANTHROPIC_API_KEY } : {}),
  };
}

/** Cria a pasta do arquivo SQLite se ainda não existir. */
export function ensureDbDir(dbPath: string): void {
  if (dbPath === ":memory:") return;
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}
