// Dados puros (sem drizzle/sqlite): servem ao seed do servidor e, no app local-first, ao seed do SQLite do aparelho.
import { FOODS_INICIAIS } from "./foods-iniciais";
import { ROTULO_FOODS } from "./foods-rotulos";
import { TACO_FOODS } from "./foods-taco";
import { USDA_FOODS } from "./foods-usda";
import type { DefaultFood } from "./types";

export type { DefaultFood } from "./types";

/** Base completa: alimentos iniciais + TACO + rótulos médios + USDA (origem de cada um em FONTES.md). */
export const DEFAULT_FOODS: readonly DefaultFood[] = [
  ...FOODS_INICIAIS,
  ...TACO_FOODS,
  ...ROTULO_FOODS,
  ...USDA_FOODS,
];
