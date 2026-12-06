import { FAIXAS_GORDURA_PCT, GORDURA_PCT_MAX, GORDURA_PCT_MIN } from "./constantes";
import type { FonteGordura, SexoCalculo, TipoCorpo } from "./tipos";

export interface GorduraEstimadaInput {
  gorduraPct?: number | null | undefined;
  tipoCorpo?: number | null | undefined;
  sexo: SexoCalculo;
}

export interface GorduraEstimada {
  pct: number;
  fonte: FonteGordura;
}

/** Faixa de % de gordura da silhueta para o sexo, ou `null` se a silhueta não existe (1 a 6). */
export function faixaGorduraDoTipo(
  tipo: TipoCorpo | number,
  sexo: SexoCalculo,
): { min: number; max: number; medio: number } | null {
  const faixa = Number.isInteger(tipo) ? FAIXAS_GORDURA_PCT[sexo]?.[tipo - 1] : undefined;
  return faixa ? { min: faixa[0], max: faixa[1], medio: (faixa[0] + faixa[1]) / 2 } : null;
}

/**
 * % de gordura usado no cálculo: o **informado** (3 a 60) tem prioridade; senão o ponto médio da
 * faixa da silhueta para o sexo; senão `null` (cálculo cai na Mifflin-St Jeor). Valor informado fora
 * de 3–60 ou silhueta inexistente são ignorados (a validação de entrada é do contrato).
 */
export function gorduraEstimada({
  gorduraPct,
  tipoCorpo,
  sexo,
}: GorduraEstimadaInput): GorduraEstimada | null {
  if (
    typeof gorduraPct === "number" &&
    Number.isFinite(gorduraPct) &&
    gorduraPct >= GORDURA_PCT_MIN &&
    gorduraPct <= GORDURA_PCT_MAX
  ) {
    return { pct: gorduraPct, fonte: "informado" };
  }
  const faixa = tipoCorpo == null ? null : faixaGorduraDoTipo(tipoCorpo, sexo);
  return faixa ? { pct: faixa.medio, fonte: "silhueta" } : null;
}
