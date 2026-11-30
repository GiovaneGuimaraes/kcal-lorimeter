import { CONSTANTE_SEXO_MIFFLIN } from "./constantes";
import { EnergyInputError } from "./errors";
import type { SexoCalculo } from "./tipos";
import { assertChave, assertPositivo } from "./validar";

export interface TmbInput {
  pesoKg: number;
  alturaCm: number;
  idade: number;
  sexo: SexoCalculo;
}

/** Taxa metabólica basal (Mifflin-St Jeor), em kcal/dia, sem arredondar. */
export function tmbMifflin({ pesoKg, alturaCm, idade, sexo }: TmbInput): number {
  assertPositivo(pesoKg, "Peso");
  assertPositivo(alturaCm, "Altura");
  // Idade 0 é uma idade real (idadeEm pode devolvê-la); só negativo ou não finito é inválido.
  if (typeof idade !== "number" || !Number.isFinite(idade) || idade < 0) {
    throw new EnergyInputError(`Idade inválida: ${idade}`);
  }
  assertChave(CONSTANTE_SEXO_MIFFLIN, sexo, "Sexo");
  return 10 * pesoKg + 6.25 * alturaCm - 5 * idade + CONSTANTE_SEXO_MIFFLIN[sexo];
}
