import type { ProfileDto } from "@kcal/shared";

/** Passos do onboarding, na ordem das telas (`src/app/onboarding/<passo>.tsx`). */
export const PASSOS = ["objetivo", "corpo", "voce", "rotina", "alvo", "meta"] as const;
export type Passo = (typeof PASSOS)[number];

/**
 * Onde retomar o onboarding: o primeiro passo com campo obrigatório faltando (§ 4 do
 * docs/ONBOARDING.md). `corpo` = peso atual + altura; `voce` = nascimento + sexo; `rotina` =
 * atividade. `alvo` (só perder/ganhar) é **opcional** e não bloqueia: com os obrigatórios todos
 * preenchidos, o próximo é `meta`, tenha ou não peso-alvo. Função pura.
 */
export function proximoPasso(perfil: ProfileDto): Passo {
  if (perfil.objetivo == null) return "objetivo";
  if (perfil.pesoAtualKg == null || perfil.alturaCm == null) return "corpo";
  if (perfil.nascimento == null || perfil.sexoCalculo == null) return "voce";
  if (perfil.atividade == null) return "rotina";
  return "meta";
}
