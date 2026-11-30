import { roundHalfUp } from "@kcal/nutrition-core";
import {
  CARBO_BAIXO_G,
  GORDURA_FRACAO_KCAL,
  GORDURA_MIN_G_POR_KG,
  KCAL_POR_G,
  PROTEINA_G_POR_KG,
} from "./constantes";
import type { Objetivo } from "./tipos";
import { assertChave, assertPositivo } from "./validar";

export interface DividirMacrosInput {
  kcal: number;
  pesoRefKg: number;
  objetivo: Objetivo;
}

export interface MacrosSugeridos {
  proteinaG: number;
  gorduraG: number;
  carboG: number;
  carboBaixo: boolean;
}

/**
 * Divide as kcal em macros inteiros: proteína por g/kg do peso de referência, gordura pelo maior
 * dos dois mínimos e o resto em carboidrato (calculado com os valores já arredondados).
 */
export function dividirMacros({ kcal, pesoRefKg, objetivo }: DividirMacrosInput): MacrosSugeridos {
  assertPositivo(kcal, "kcal");
  assertPositivo(pesoRefKg, "Peso de referência");
  assertChave(PROTEINA_G_POR_KG, objetivo, "Objetivo");

  const proteinaG = roundHalfUp(PROTEINA_G_POR_KG[objetivo] * pesoRefKg, 0);
  const gorduraG = roundHalfUp(
    Math.max((GORDURA_FRACAO_KCAL * kcal) / KCAL_POR_G.gordura, GORDURA_MIN_G_POR_KG * pesoRefKg),
    0,
  );
  const restante = kcal - KCAL_POR_G.proteina * proteinaG - KCAL_POR_G.gordura * gorduraG;
  const carboG = Math.max(0, roundHalfUp(restante / KCAL_POR_G.carbo, 0));
  return { proteinaG, gorduraG, carboG, carboBaixo: carboG < CARBO_BAIXO_G };
}
