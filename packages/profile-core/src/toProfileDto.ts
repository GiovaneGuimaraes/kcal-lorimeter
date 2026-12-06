import type { userProfiles } from "@kcal/db";
import type { ProfileDto } from "@kcal/shared";

type ProfileRow = typeof userProfiles.$inferSelect;

/** Linha do perfil (ou `undefined`, quem ainda não tem perfil) + peso atual → `ProfileDto`. */
export function toProfileDto(row: ProfileRow | undefined, pesoAtualKg: number | null): ProfileDto {
  return {
    objetivo: row?.objetivo ?? null,
    alturaCm: row?.alturaCm ?? null,
    nascimento: row?.nascimento ?? null,
    sexoCalculo: row?.sexoCalculo ?? null,
    atividade: row?.atividade ?? null,
    pesoAlvoKg: row?.pesoAlvoKg ?? null,
    ritmo: row?.ritmo ?? null,
    tipoCorpo: row?.tipoCorpo ?? null,
    gorduraPct: row?.gorduraPct ?? null,
    pesoAtualKg,
    onboardingConcluidoEm: row?.onboardingConcluidoEm ?? null,
    onboardingPuladoEm: row?.onboardingPuladoEm ?? null,
  };
}
