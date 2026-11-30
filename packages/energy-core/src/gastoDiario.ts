import { FATOR_ATIVIDADE } from "./constantes";
import type { Atividade } from "./tipos";
import { assertChave, assertPositivo } from "./validar";

/** Gasto energético diário = TMB × fator de atividade, sem arredondar. */
export function gastoDiario(tmb: number, atividade: Atividade): number {
  assertPositivo(tmb, "TMB");
  assertChave(FATOR_ATIVIDADE, atividade, "Atividade");
  return tmb * FATOR_ATIVIDADE[atividade];
}
