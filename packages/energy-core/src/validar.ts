import { EnergyInputError } from "./errors";

/** Garante número finito e > 0; senão lança `EnergyInputError`. */
export function assertPositivo(valor: number, campo: string): void {
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
    throw new EnergyInputError(`${campo} inválido: ${valor}`);
  }
}

/** Garante que `valor` é uma das chaves de `tabela`; senão lança `EnergyInputError`. */
export function assertChave<K extends string>(
  tabela: Readonly<Record<K, unknown>>,
  valor: string,
  campo: string,
): asserts valor is K {
  if (!Object.hasOwn(tabela, valor)) {
    throw new EnergyInputError(`${campo} inválido: ${valor}`);
  }
}
