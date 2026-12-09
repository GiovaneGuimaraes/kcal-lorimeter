import { isNull } from "drizzle-orm";
import type { LocalDb } from "./open-db";
import { foods } from "./schema";

// Amostra do seed real (packages/db/src/seed/default-foods.ts), mesmos valores e fontes — o teste
// test/local-db-seed.test.ts confere que não divergiu. O T4 troca isto pelo seed completo.
export const SPIKE_FOODS = [
  {
    nome: "Arroz branco cozido",
    apelidos: ["arroz", "arroz branco"],
    kcal100g: 128,
    proteina100g: 2.5,
    carbo100g: 28.1,
    gordura100g: 0.2,
    fonte: "TACO 4ª ed. — Arroz, tipo 1, cozido",
  },
  {
    nome: "Banana prata",
    apelidos: ["banana"],
    kcal100g: 98,
    proteina100g: 1.3,
    carbo100g: 26.0,
    gordura100g: 0.1,
    fonte: "TACO 4ª ed. — Banana, prata, crua",
  },
  {
    nome: "Maçã",
    apelidos: ["maca", "maçã fuji"],
    kcal100g: 56,
    proteina100g: 0.3,
    carbo100g: 15.2,
    gordura100g: 0.4,
    fonte: "TACO 4ª ed. — Maçã, Fuji, com casca, crua",
  },
] as const;

/** Mesma lógica do `seedDefaultFoods` do @kcal/db: transação síncrona, idempotente por nome. */
export function seedSpikeFoods(db: LocalDb): { inserted: number; skipped: number } {
  return db.transaction((tx) => {
    const existentes = new Set(
      tx
        .select({ nome: foods.nome })
        .from(foods)
        .where(isNull(foods.userId))
        .all()
        .map((r) => r.nome),
    );
    const faltando = SPIKE_FOODS.filter((f) => !existentes.has(f.nome));
    if (faltando.length > 0) {
      tx.insert(foods)
        .values(faltando.map((f) => ({ ...f, apelidos: [...f.apelidos] })))
        .run();
    }
    return { inserted: faltando.length, skipped: SPIKE_FOODS.length - faltando.length };
  });
}
