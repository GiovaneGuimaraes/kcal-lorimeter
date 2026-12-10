import type { MiddlewareHandler } from "hono";

/**
 * Log de requisição só para desenvolvimento: `PUT /goals 200 12ms`. Nunca leva corpo, query
 * (`?data=`), cabeçalho nem token: só método, caminho, status e tempo. Pedido que quebra com 500
 * sai com o status 500 (o `onError` do app já responde antes de este log escrever).
 */
export function requestLog(write: (linha: string) => void): MiddlewareHandler {
  return async (c, next) => {
    const inicio = Date.now();
    await next();
    write(`${c.req.method} ${c.req.path} ${c.res.status} ${Date.now() - inicio}ms`);
  };
}
