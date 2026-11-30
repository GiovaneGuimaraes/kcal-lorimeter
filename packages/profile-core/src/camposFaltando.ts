import type { userProfiles } from "@kcal/db";
import { type CampoPerfil, CampoPerfilSchema } from "@kcal/shared";

type ProfileRow = typeof userProfiles.$inferSelect;

/**
 * Campos obrigatórios (ONBOARDING § 1) que ainda faltam, na ordem fixa de `CampoPerfilSchema`:
 * objetivo, pesoKg (= há pesagem), alturaCm, nascimento, sexoCalculo, atividade.
 */
export function camposFaltando(
  row: ProfileRow | undefined,
  pesoAtualKg: number | null,
): CampoPerfil[] {
  const preenchido: Record<CampoPerfil, boolean> = {
    objetivo: row?.objetivo != null,
    pesoKg: pesoAtualKg != null,
    alturaCm: row?.alturaCm != null,
    nascimento: row?.nascimento != null,
    sexoCalculo: row?.sexoCalculo != null,
    atividade: row?.atividade != null,
  };
  return CampoPerfilSchema.options.filter((c) => !preenchido[c]);
}
