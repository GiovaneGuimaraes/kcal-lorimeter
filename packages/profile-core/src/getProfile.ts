import { type Db, userProfiles } from "@kcal/db";
import type { ProfileDto } from "@kcal/shared";
import { eq } from "drizzle-orm";
import { latestWeight } from "./latestWeight";
import { toProfileDto } from "./toProfileDto";

/**
 * Perfil da pessoa + peso atual (última pesagem). Quem ainda não tem perfil recebe tudo `null`
 * (não lança: conta nova é o caso normal).
 */
export function getProfile(db: Db, userId: string): ProfileDto {
  const row = db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).get();
  return toProfileDto(row, latestWeight(db, userId)?.pesoKg ?? null);
}
