import { type Db, userProfiles } from "@kcal/db";
import { type ProfileDto, type UpdateProfileBody, validarCoerenciaPerfil } from "@kcal/shared";
import { eq } from "drizzle-orm";
import { ProfileValidationError } from "./errors";
import { latestWeight } from "./latestWeight";
import { toProfileDto } from "./toProfileDto";

export interface UpdateProfileOptions {
  /** Momento ISO 8601 da escrita, injetável para teste. Default: agora. */
  agora?: string | undefined;
}

/**
 * Upsert parcial do perfil. Campo ausente (`undefined`) mantém o salvo; `null` explícito só limpa
 * `pesoAlvoKg` e `ritmo` (nos demais é ignorado). A coerência é checada sobre o perfil MESCLADO + o
 * peso atual (última pesagem); se houver erro lança `ProfileValidationError` e nada é gravado.
 * A entrada já vem validada pelo `UpdateProfileSchema` (faixas, formatos) na rota.
 */
export function updateProfile(
  db: Db,
  userId: string,
  input: UpdateProfileBody,
  options: UpdateProfileOptions = {},
): ProfileDto {
  const agora = options.agora ?? new Date().toISOString();
  return db.transaction((tx) => {
    const atual = tx.select().from(userProfiles).where(eq(userProfiles.userId, userId)).get();
    const pesoAtualKg = latestWeight(tx, userId)?.pesoKg ?? null;

    const mesclado = {
      objetivo: input.objetivo ?? atual?.objetivo ?? null,
      alturaCm: input.alturaCm ?? atual?.alturaCm ?? null,
      nascimento: input.nascimento ?? atual?.nascimento ?? null,
      sexoCalculo: input.sexoCalculo ?? atual?.sexoCalculo ?? null,
      atividade: input.atividade ?? atual?.atividade ?? null,
      pesoAlvoKg: input.pesoAlvoKg !== undefined ? input.pesoAlvoKg : (atual?.pesoAlvoKg ?? null),
      ritmo: input.ritmo !== undefined ? input.ritmo : (atual?.ritmo ?? null),
    };

    const erros = validarCoerenciaPerfil({ ...mesclado, pesoAtualKg });
    if (erros.length > 0) throw new ProfileValidationError(erros);

    const row = tx
      .insert(userProfiles)
      .values({ userId, ...mesclado, atualizadoEm: agora })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: { ...mesclado, atualizadoEm: agora },
      })
      .returning()
      .get();
    return toProfileDto(row, pesoAtualKg);
  });
}
