import type { NewFood } from "../schema";

/** Alimento padrão: sem `userId` (visível a todos), macros por 100 g, com fonte. */
export type DefaultFood = Pick<
  NewFood,
  | "nome"
  | "apelidos"
  | "kcal100g"
  | "proteina100g"
  | "carbo100g"
  | "gordura100g"
  | "porcaoPadraoG"
  | "nomePorcao"
  | "fonte"
>;
