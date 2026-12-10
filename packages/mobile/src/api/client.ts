import { ErrorResponseSchema } from "@kcal/shared";

/**
 * URL da nossa API. `EXPO_PUBLIC_*` é embutida no bundle (pública): aqui só vai endereço, nunca
 * segredo. O Expo só substitui o valor com acesso direto `process.env.EXPO_PUBLIC_API_URL`.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);

/** Status usado quando a requisição nem chegou ao servidor (rede, URL errada, servidor fora). */
export const NETWORK_ERROR_STATUS = 0;

const ERRO_REDE = "Não foi possível falar com o servidor. Verifique sua conexão e tente de novo.";
const ERRO_RESPOSTA = "Resposta inesperada do servidor. Tente de novo.";
const ERRO_TIMEOUT =
  "O servidor demorou demais para responder. Verifique sua conexão e tente de novo.";

/**
 * Tempo máximo de uma requisição (conexão + resposta). Sem isso, um servidor que aceita a conexão e
 * não responde deixa a tela girando para sempre.
 */
export const REQUEST_TIMEOUT_MS = 20_000;

/** Erro da API com a mensagem em pt-BR que vai direto para a tela (`{ erro }` do servidor). */
export class ApiError extends Error {
  readonly status: number;
  readonly erro: string;

  constructor(status: number, erro: string, corpo?: unknown) {
    super(erro);
    this.name = "ApiError";
    this.status = status;
    this.erro = erro;
    if (corpo !== undefined) corposDeErro.set(this, corpo);
  }

  /**
   * Corpo JSON da resposta de erro, sem validar (o cliente de cada rota lê o que precisa, ex.
   * `erros` ou `faltando`, com o schema do `@kcal/shared`). Fica fora das propriedades do erro:
   * não entra em `toEqual` nem em `JSON.stringify`.
   */
  get corpo(): unknown {
    return corposDeErro.get(this);
  }
}

const corposDeErro = new WeakMap<ApiError, unknown>();

/** Mensagem para mostrar na tela a partir de qualquer erro. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.erro;
  return "Algo deu errado. Tente de novo.";
}

/** Validador mínimo (compatível com os schemas zod do `@kcal/shared`). */
interface ResponseSchema<T> {
  safeParse(data: unknown): { success: true; data: T } | { success: false };
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

/** Token mandado em `Authorization: Bearer`. Quem guarda/carrega é a sessão (`auth/session`). */
export function setAuthToken(token: string | null): void {
  authToken = token;
}

/** Chamado quando uma requisição autenticada volta 401 (token expirado/inválido). */
export function setOnUnauthorized(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

type RequestOptions<T> = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Corpo JSON. */
  json?: unknown;
  /** Schema da resposta de sucesso: resposta fora do contrato vira `ApiError`. */
  schema?: ResponseSchema<T>;
};

/**
 * `fetch` na nossa API. Sucesso → corpo validado pelo `schema`. Erro → `ApiError` com o `erro`
 * do servidor (pt-BR); sem `{ erro }` legível, uma mensagem genérica com o status.
 */
export async function apiRequest<T = void>(
  path: string,
  options: RequestOptions<T> = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const sentToken = authToken;
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  let body: string | undefined;
  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  }

  const controller = new AbortController();
  let estourou = false;
  const timer = setTimeout(() => {
    estourou = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  let res: Response;
  let data: unknown;
  try {
    try {
      res = await fetch(`${API_URL}${path}`, {
        method: options.method ?? (body === undefined ? "GET" : "POST"),
        headers,
        body,
        signal: controller.signal,
      });
    } catch {
      throw new ApiError(NETWORK_ERROR_STATUS, estourou ? ERRO_TIMEOUT : ERRO_REDE);
    }
    data = await readJson(res);
    if (estourou) throw new ApiError(NETWORK_ERROR_STATUS, ERRO_TIMEOUT);
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    if (res.status === 401 && sentToken) onUnauthorized?.();
    const parsed = ErrorResponseSchema.safeParse(data);
    throw new ApiError(
      res.status,
      parsed.success ? parsed.data.erro : `Erro no servidor (${res.status}). Tente de novo.`,
      data,
    );
  }

  if (!options.schema) return undefined as T;
  const parsed = options.schema.safeParse(data);
  if (!parsed.success) throw new ApiError(res.status, ERRO_RESPOSTA);
  return parsed.data;
}

async function readJson(res: Response): Promise<unknown> {
  try {
    const text = await res.text();
    return text ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}
