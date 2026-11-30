import { type Db, weightLogs } from "@kcal/db";
import type { WeightDto } from "@kcal/shared";
import { desc, eq } from "drizzle-orm";

/** Pesagem mais recente da pessoa (maior `data`), ou `null` se ela nunca se pesou. */
export function latestWeight(db: Db, userId: string): WeightDto | null {
  const row = db
    .select({ data: weightLogs.data, pesoKg: weightLogs.pesoKg })
    .from(weightLogs)
    .where(eq(weightLogs.userId, userId))
    .orderBy(desc(weightLogs.data))
    .limit(1)
    .get();
  return row ?? null;
}
