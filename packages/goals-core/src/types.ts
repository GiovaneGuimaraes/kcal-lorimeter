import type { CampoPerfil, OrigemMeta, SugestaoMetaDto } from "@kcal/shared";

export interface Goal {
  id: string;
  kcal: number;
  proteinaG: number;
  carboG: number;
  gorduraG: number;
  /** Data ISO `yyyy-mm-dd` a partir da qual a meta vale. */
  vigenteDesde: string;
  /** `manual` (digitada/editada) ou `sugerida` (aceita da sugestão sem mexer). */
  origem: OrigemMeta;
}

/**
 * Resultado de `suggestGoalForUser`, discriminado por `tipo` (a rota traduz: `sugestao` → 200,
 * `faltando` → 409 com `faltando`, `indisponivel` → 422).
 */
export type SuggestGoalResult =
  | { tipo: "sugestao"; sugestao: SugestaoMetaDto }
  | { tipo: "faltando"; faltando: CampoPerfil[] }
  | { tipo: "indisponivel"; motivo: "idade" };
