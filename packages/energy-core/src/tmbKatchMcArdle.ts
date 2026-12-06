import { KATCH_BASE, KATCH_POR_KG_MAGRO } from "./constantes";
import { EnergyInputError } from "./errors";
import { assertPositivo } from "./validar";

/** Massa magra em kg = peso × (1 − %gordura/100), sem arredondar. */
export function massaMagra(pesoKg: number, gorduraPct: number): number {
  assertPositivo(pesoKg, "Peso");
  assertPositivo(gorduraPct, "Percentual de gordura");
  if (gorduraPct >= 100)
    throw new EnergyInputError(`Percentual de gordura inválido: ${gorduraPct}`);
  return pesoKg * (1 - gorduraPct / 100);
}

/** Taxa metabólica basal (Katch-McArdle), em kcal/dia, sem arredondar: 370 + 21,6 × massa magra. */
export function tmbKatchMcArdle(massaMagraKg: number): number {
  assertPositivo(massaMagraKg, "Massa magra");
  return KATCH_BASE + KATCH_POR_KG_MAGRO * massaMagraKg;
}
