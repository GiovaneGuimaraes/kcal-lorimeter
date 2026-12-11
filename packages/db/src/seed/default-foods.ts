import { isNull } from "drizzle-orm";
import type { Db } from "../create-db";
import { foods } from "../schema";
import { DEFAULT_FOODS } from "./foods-data";

export { DEFAULT_FOODS, type DefaultFood } from "./foods-data";

/**
 * Insere os alimentos padrão que ainda não existem (chave natural: `nome` com `user_id` nulo).
 * Idempotente: rodar de novo não duplica nem sobrescreve (alimento já existente fica como está).
 */
export function seedDefaultFoods(db: Db): { inserted: number; skipped: number } {
  return db.transaction((tx) => {
    const existentes = new Set(
      tx
        .select({ nome: foods.nome })
        .from(foods)
        .where(isNull(foods.userId))
        .all()
        .map((r) => r.nome),
    );
    const faltando = DEFAULT_FOODS.filter((f) => !existentes.has(f.nome));
    if (faltando.length > 0) {
      tx.insert(foods)
        .values(faltando.map((f) => ({ ...f, apelidos: [...(f.apelidos ?? [])] })))
        .run();
    }
    return { inserted: faltando.length, skipped: DEFAULT_FOODS.length - faltando.length };
  });
}
