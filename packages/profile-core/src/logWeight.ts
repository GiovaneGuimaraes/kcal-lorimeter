import { type Db, weightLogs } from "@kcal/db";
import type { WeightDto } from "@kcal/shared";

export interface LogWeightInput {
  pesoKg: number;
  /** Data ISO `yyyy-mm-dd`. Obrigatória aqui; a rota põe o default ("hoje"). */
  data: string;
}

/**
 * Registra a pesagem do dia. Uma por `(pessoa, data)`: registrar de novo no mesmo dia sobrescreve
 * o peso. Não valida coerência com o peso-alvo (pesar é registrar um fato).
 */
export function logWeight(db: Db, userId: string, input: LogWeightInput): WeightDto {
  return db
    .insert(weightLogs)
    .values({ userId, data: input.data, pesoKg: input.pesoKg })
    .onConflictDoUpdate({
      target: [weightLogs.userId, weightLogs.data],
      set: { pesoKg: input.pesoKg },
    })
    .returning({ data: weightLogs.data, pesoKg: weightLogs.pesoKg })
    .get();
}
