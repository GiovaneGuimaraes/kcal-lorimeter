import { roundHalfUp } from "@kcal/nutrition-core";
import { AJUSTE_PCT, PISO_ABSOLUTO_KCAL, RITMO_PADRAO } from "./constantes";
import type { Objetivo, Ritmo, SexoCalculo } from "./tipos";
import { assertChave, assertPositivo } from "./validar";

export interface KcalAlvoInput {
  gasto: number;
  tmb: number;
  objetivo: Objetivo;
  ritmo?: Ritmo | null | undefined;
  sexo: SexoCalculo;
}

export interface KcalAlvo {
  /** kcal/dia sugeridas, múltiplo de 10. */
  kcal: number;
  /** Ajuste aplicado sobre o gasto, em % (0 quando não há déficit seguro). */
  ajustePct: number;
  /** Piso efetivo: maior entre a TMB e o piso absoluto do sexo. */
  pisoKcal: number;
  /** O alvo bruto ficou abaixo do piso e foi elevado até ele. */
  pisoAplicado: boolean;
  /** Objetivo perder, mas piso ≥ gasto: sugere a manutenção. */
  semDeficitSeguro: boolean;
}

/** Ajuste em % para o objetivo; ritmo ausente ou sem entrada na tabela (ganhar rápido) → padrão. */
function ajustePara(objetivo: Objetivo, ritmo: Ritmo | null | undefined): number {
  const tabela = AJUSTE_PCT[objetivo];
  return tabela[ritmo ?? RITMO_PADRAO] ?? tabela[RITMO_PADRAO] ?? 0;
}

/** Ritmos válidos (o enum completo; `ganhar` + `rapido` é válido e cai em `padrao`). */
const RITMOS: Readonly<Record<Ritmo, true>> = { lento: true, padrao: true, rapido: true };

const arredondar10 = (kcal: number): number => roundHalfUp(kcal / 10, 0) * 10;

/** kcal-alvo a partir do gasto, com ajuste por objetivo/ritmo e piso de segurança. */
export function kcalAlvo({ gasto, tmb, objetivo, ritmo, sexo }: KcalAlvoInput): KcalAlvo {
  assertPositivo(gasto, "Gasto");
  assertPositivo(tmb, "TMB");
  assertChave(AJUSTE_PCT, objetivo, "Objetivo");
  assertChave(PISO_ABSOLUTO_KCAL, sexo, "Sexo");
  if (ritmo !== null && ritmo !== undefined) assertChave(RITMOS, ritmo, "Ritmo");

  const pisoKcal = Math.max(tmb, PISO_ABSOLUTO_KCAL[sexo]);
  if (objetivo === "perder" && pisoKcal >= gasto) {
    return {
      kcal: arredondar10(gasto),
      ajustePct: 0,
      pisoKcal,
      pisoAplicado: false,
      semDeficitSeguro: true,
    };
  }
  const ajustePct = ajustePara(objetivo, ritmo);
  const bruto = gasto * (1 + ajustePct / 100);
  return {
    kcal: arredondar10(Math.max(bruto, pisoKcal)),
    ajustePct,
    pisoKcal,
    pisoAplicado: bruto < pisoKcal,
    semDeficitSeguro: false,
  };
}
