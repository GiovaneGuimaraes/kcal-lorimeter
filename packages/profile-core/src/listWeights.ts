import { type Db, weightLogs } from "@kcal/db";
import { ListWeightsQuerySchema, type WeightDto } from "@kcal/shared";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { WeightRangeError } from "./errors";

export interface ListWeightsInput {
  /** Data ISO `yyyy-mm-dd`, inclusiva. */
  de: string;
  /** Data ISO `yyyy-mm-dd`, inclusiva. No máximo 366 dias depois de `de`. */
  ate: string;
}

/**
 * Pesagens da pessoa em `[de, ate]`, da mais antiga para a mais recente. Intervalo inválido
 * (formato, `de` > `ate` ou mais de 366 dias) lança `WeightRangeError`.
 */
export function listWeights(db: Db, userId: string, input: ListWeightsInput): WeightDto[] {
  const parsed = ListWeightsQuerySchema.safeParse(input);
  if (!parsed.success) {
    throw new WeightRangeError(parsed.error.issues[0]?.message ?? "Intervalo inválido");
  }
  const { de, ate } = parsed.data;
  return db
    .select({ data: weightLogs.data, pesoKg: weightLogs.pesoKg })
    .from(weightLogs)
    .where(and(eq(weightLogs.userId, userId), gte(weightLogs.data, de), lte(weightLogs.data, ate)))
    .orderBy(asc(weightLogs.data))
    .all();
}
