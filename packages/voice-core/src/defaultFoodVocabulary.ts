import type { Db } from "@kcal/db";
import { foods } from "@kcal/db";
import { isNull } from "drizzle-orm";

/**
 * Vocabulário para o extrator por regras: nomes e apelidos dos alimentos PADRÃO (sem dono). Serve
 * só para separar nomes colados ("arroz feijão"); alimentos da pessoa ficam de fora de propósito
 * (nenhum dado de uma pessoa entra no parser).
 */
export function defaultFoodVocabulary(db: Db): () => string[] {
  return () =>
    db
      .select({ nome: foods.nome, apelidos: foods.apelidos })
      .from(foods)
      .where(isNull(foods.userId))
      .all()
      .flatMap((f) => [f.nome, ...f.apelidos]);
}
