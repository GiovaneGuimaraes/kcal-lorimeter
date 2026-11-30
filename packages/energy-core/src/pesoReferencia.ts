import { IMC_REFERENCIA } from "./constantes";
import { assertPositivo } from "./validar";

/** Peso de referência = menor entre o peso e o peso de IMC 25 na altura, sem arredondar. */
export function pesoReferencia(pesoKg: number, alturaCm: number): number {
  assertPositivo(pesoKg, "Peso");
  assertPositivo(alturaCm, "Altura");
  const alturaM = alturaCm / 100;
  return Math.min(pesoKg, IMC_REFERENCIA * alturaM * alturaM);
}
