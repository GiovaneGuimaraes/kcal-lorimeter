import { type Db, userProfiles } from "@kcal/db";
import {
  type ErroPerfil,
  type ProfileDto,
  type UpdateProfileBody,
  validarCoerenciaPerfil,
} from "@kcal/shared";
import { eq } from "drizzle-orm";
import { ProfileValidationError } from "./errors";
import { latestWeight } from "./latestWeight";
import { toProfileDto } from "./toProfileDto";

export interface UpdateProfileOptions {
  /** Momento ISO 8601 da escrita, injetável para teste. Default: agora. */
  agora?: string | undefined;
}

const chave = (e: ErroPerfil) => `${e.campo}\u0000${e.mensagem}`;

/**
 * Upsert parcial do perfil. Campo ausente (`undefined`) mantém o salvo; `null` explícito só limpa
 * `pesoAlvoKg` e `ritmo`.
 *
 * Coerência: `validarCoerenciaPerfil` roda sobre o perfil SALVO e sobre o MESCLADO, os dois com o
 * mesmo peso atual (última pesagem). Só erros NOVOS (campo + mensagem presentes no mesclado e
 * ausentes no salvo) lançam `ProfileValidationError`, e aí nada é gravado. Motivo: `logWeight` não
 * valida (pesar é fato), então uma pesagem pode deixar o perfil salvo incoerente (ex.: perder com
 * alvo 70 e pesagem 69); isso não pode travar PATCHes que não pioram a situação. Primeiro PATCH
 * (sem linha salva) = salvo sem erros.
 *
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

    // `??` nos obrigatórios: `null` neles é ignorado (mantém o salvo) porque a rota já o recusa
    // (`UpdateProfileSchema` só aceita null em pesoAlvoKg/ritmo); aqui é só defesa.
    const mesclado = {
      objetivo: input.objetivo ?? atual?.objetivo ?? null,
      alturaCm: input.alturaCm ?? atual?.alturaCm ?? null,
      nascimento: input.nascimento ?? atual?.nascimento ?? null,
      sexoCalculo: input.sexoCalculo ?? atual?.sexoCalculo ?? null,
      atividade: input.atividade ?? atual?.atividade ?? null,
      pesoAlvoKg: input.pesoAlvoKg !== undefined ? input.pesoAlvoKg : (atual?.pesoAlvoKg ?? null),
      ritmo: input.ritmo !== undefined ? input.ritmo : (atual?.ritmo ?? null),
    };

    const antes = new Set(
      atual ? validarCoerenciaPerfil({ ...atual, pesoAtualKg }).map(chave) : [],
    );
    const novos = validarCoerenciaPerfil({ ...mesclado, pesoAtualKg }).filter(
      (e) => !antes.has(chave(e)),
    );
    if (novos.length > 0) throw new ProfileValidationError(novos);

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
