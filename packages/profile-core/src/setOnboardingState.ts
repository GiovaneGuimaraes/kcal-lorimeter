import { type Db, userProfiles } from "@kcal/db";
import type { OnboardingAction, ProfileDto } from "@kcal/shared";
import { eq } from "drizzle-orm";
import { camposFaltando } from "./camposFaltando";
import { OnboardingIncompleteError } from "./errors";
import { latestWeight } from "./latestWeight";
import { toProfileDto } from "./toProfileDto";

export interface SetOnboardingStateOptions {
  /** Momento ISO 8601 da escrita, injetável para teste. Default: agora. */
  agora?: string | undefined;
}

/**
 * Marca o onboarding como concluído ou pulado.
 * - `concluir` exige os obrigatórios do § 1 (inclusive uma pesagem); senão lança
 *   `OnboardingIncompleteError` com `faltando` em ordem fixa e nada é gravado.
 * - `pular` não exige nada (cria o perfil vazio se preciso).
 * Idempotente: o timestamp já preenchido não é trocado; nenhum dos dois apaga o outro.
 */
export function setOnboardingState(
  db: Db,
  userId: string,
  acao: OnboardingAction["acao"],
  options: SetOnboardingStateOptions = {},
): ProfileDto {
  const agora = options.agora ?? new Date().toISOString();
  return db.transaction((tx) => {
    const atual = tx.select().from(userProfiles).where(eq(userProfiles.userId, userId)).get();
    const pesoAtualKg = latestWeight(tx, userId)?.pesoKg ?? null;

    if (acao === "concluir") {
      const faltando = camposFaltando(atual, pesoAtualKg);
      if (faltando.length > 0) throw new OnboardingIncompleteError(faltando);
    }

    const marca =
      acao === "concluir"
        ? { onboardingConcluidoEm: atual?.onboardingConcluidoEm ?? agora }
        : { onboardingPuladoEm: atual?.onboardingPuladoEm ?? agora };

    const row = tx
      .insert(userProfiles)
      .values({ userId, ...marca, atualizadoEm: agora })
      .onConflictDoUpdate({ target: userProfiles.userId, set: { ...marca, atualizadoEm: agora } })
      .returning()
      .get();
    return toProfileDto(row, pesoAtualKg);
  });
}
