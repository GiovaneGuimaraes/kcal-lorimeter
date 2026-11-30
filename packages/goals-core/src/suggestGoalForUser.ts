import type { Db } from "@kcal/db";
import { sugerirMeta } from "@kcal/energy-core";
import { getProfile } from "@kcal/profile-core";
import type { SuggestGoalResult } from "./types";

/**
 * Sugestão de meta para a pessoa, calculada no servidor a partir do perfil salvo + última pesagem
 * (peso atual) + `sugerirMeta` do energy-core, para a idade em `data` (`yyyy-mm-dd`).
 * NÃO grava nada: quem confirma é a pessoa, via `setGoal` (origem `sugerida` se aceitou sem mexer).
 * Nenhum valor de saúde entra em mensagem de erro.
 */
export function suggestGoalForUser(db: Db, userId: string, data: string): SuggestGoalResult {
  const perfil = getProfile(db, userId);
  const r = sugerirMeta(perfil, perfil.pesoAtualKg, data);
  if (r.tipo === "faltando") return { tipo: "faltando", faltando: r.faltando };
  if (r.tipo === "indisponivel") return { tipo: "indisponivel", motivo: r.motivo };
  const { tipo: _tipo, ...sugestao } = r;
  return { tipo: "sugestao", sugestao };
}
