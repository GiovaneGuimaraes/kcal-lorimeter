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
 * `pesoAlvoKg`, `ritmo`, `tipoCorpo` e `gorduraPct`.
 *
 * Coerência: `validarCoerenciaPerfil` roda sobre o perfil SALVO e sobre o MESCLADO, os dois com o
 * mesmo peso atual (última pesagem). Um erro do mesclado bloqueia (lança `ProfileValidationError`,
 * nada é gravado) se (a) é NOVO — campo + mensagem ausentes no salvo — ou (b) o `campo` dele está
 * entre as chaves enviadas no PATCH (a pessoa está gravando esse valor incoerente agora). Erro
 * herdado em campo não enviado não bloqueia. Motivo: `logWeight` não valida (pesar é fato), então
 * uma pesagem pode deixar o salvo incoerente (ex.: perder com alvo 70 e pesagem 69); isso não pode
 * travar um PATCH de `{atividade}`, mas `{pesoAlvoKg: 71}` é recusado. Primeiro PATCH (sem linha
 * salva) = salvo sem erros.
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
      tipoCorpo: input.tipoCorpo !== undefined ? input.tipoCorpo : (atual?.tipoCorpo ?? null),
      gorduraPct: input.gorduraPct !== undefined ? input.gorduraPct : (atual?.gorduraPct ?? null),
    };

    const antes = new Set(
      atual ? validarCoerenciaPerfil({ ...atual, pesoAtualKg }).map(chave) : [],
    );
    const enviados = new Set(
      Object.entries(input)
        .filter(([, v]) => v !== undefined)
        .map(([k]) => k),
    );
    const bloqueantes = validarCoerenciaPerfil({ ...mesclado, pesoAtualKg }).filter(
      (e) => !antes.has(chave(e)) || enviados.has(e.campo),
    );
    if (bloqueantes.length > 0) throw new ProfileValidationError(bloqueantes);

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
