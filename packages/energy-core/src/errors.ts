/** Entrada inválida para um cálculo de energia (número não finito ou ≤ 0, data inválida...). */
export class EnergyInputError extends Error {
  override readonly name = "EnergyInputError";
}
