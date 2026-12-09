import { AJUSTE_PCT, type PerfilEnergia, sugerirMeta } from "@kcal/energy-core";
import type { Objetivo, Ritmo } from "@kcal/shared";
import { formatGrams, formatKcal } from "../ui/format";

/** O ritmo recomendado (o "padrão" do energy-core) nos dois objetivos com ritmo. */
export const RITMO_RECOMENDADO: Ritmo = "padrao";

/** ~7700 kcal por kg de massa corporal (mesma conta da recalibração prevista no desenho). */
const KCAL_POR_KG = 7700;

export type EfeitoRitmo =
  /** O ajuste vale como anunciado. */
  | "normal"
  /** O piso de segurança elevou as kcal: o ajuste real é menor que o anunciado. */
  | "piso"
  /** Perder, mas o piso ≥ gasto: a sugestão fica na manutenção, qualquer que seja o ritmo. */
  | "sem_deficit";

export interface InfoRitmo {
  ritmo: Ritmo;
  efeito: EfeitoRitmo;
  /** Ajuste efetivo sobre o gasto, em % (com sinal). */
  ajustePct: number;
  /** Variação semanal de peso em kg (com sinal), ou `null` sem dados para calcular o gasto. */
  kgSemana: number | null;
  /** Piso de segurança em kcal (só quando o gasto foi calculado). */
  pisoKcal: number | null;
}

/**
 * Para cada ritmo do objetivo, o que ele significa **para esta pessoa**, calculado pelo energy-core
 * (`sugerirMeta` com o ritmo trocado): ajuste efetivo (descontado o piso) e kg/semana a partir do
 * gasto. Sem dados suficientes (perfil incompleto, idade fora de 18–100), cai na tabela nominal
 * `AJUSTE_PCT` e `kgSemana` fica `null`. Nada daqui vai para o servidor. Função pura.
 */
export function infoRitmos(
  objetivo: Objetivo,
  ritmos: readonly Ritmo[],
  perfil: Omit<PerfilEnergia, "objetivo" | "ritmo">,
  pesoKg: number | null | undefined,
  hoje: string,
): InfoRitmo[] {
  return ritmos.map((ritmo): InfoRitmo => {
    const r = sugerirMeta({ ...perfil, objetivo, ritmo }, pesoKg, hoje);
    if (r.tipo !== "sugestao") {
      return {
        ritmo,
        efeito: "normal",
        ajustePct: AJUSTE_PCT[objetivo][ritmo] ?? 0,
        kgSemana: null,
        pisoKcal: null,
      };
    }
    const delta = r.kcal - r.gastoDiario;
    return {
      ritmo,
      efeito: r.semDeficitSeguro ? "sem_deficit" : r.pisoAplicado ? "piso" : "normal",
      ajustePct: r.semDeficitSeguro ? 0 : (delta / r.gastoDiario) * 100,
      kgSemana: r.semDeficitSeguro ? 0 : (delta * 7) / KCAL_POR_KG,
      pisoKcal: r.pisoKcal,
    };
  });
}

const sinal = (n: number): string => (n < 0 ? "−" : "+");

/** "cerca de 0,4 kg por semana" (módulo; o sinal já vem do ajuste em %). */
export function textoKgSemana(kg: number): string {
  const abs = Math.abs(kg);
  return abs < 0.05 ? "menos de 0,1 kg por semana" : `cerca de ${formatGrams(abs)} kg por semana`;
}

/**
 * Linha do que o ritmo significa (ajuste em % e kg/semana, ou o aviso de que o piso muda o
 * resultado). Linguagem neutra, sem promessa que o cálculo não cumpre.
 */
export function textoEfeitoRitmo(info: InfoRitmo): string {
  if (info.efeito === "sem_deficit") {
    return "Para o seu gasto não há déficit seguro: a meta sugerida fica na manutenção (sem perda por semana), qualquer que seja o ritmo.";
  }
  const pct = Math.round(Math.abs(info.ajustePct));
  const base = `${sinal(info.ajustePct)}${pct}% das calorias que você gasta`;
  const kg = info.kgSemana == null ? "" : ` (${textoKgSemana(info.kgSemana)})`;
  if (info.efeito === "piso" && info.pisoKcal != null) {
    return `O piso de segurança (${formatKcal(info.pisoKcal)} kcal) limita este ritmo: na prática fica em ${base}${kg}.`;
  }
  return `${base}${kg}.`;
}

/** Contrapartida de cada ritmo, em linguagem neutra (não é orientação médica). */
export function textoRiscoRitmo(objetivo: Objetivo, ritmo: Ritmo): string {
  if (objetivo === "ganhar") {
    return ritmo === "lento"
      ? "Menos gordura junto com o ganho; o peso sobe mais devagar."
      : "Ganho mais rápido, com mais gordura junto.";
  }
  switch (ritmo) {
    case "lento":
      return "Mais fácil de manter; o resultado demora mais.";
    case "padrao":
      return "Equilíbrio entre resultado e conforto no dia a dia.";
    case "rapido":
      return "Mais fome e cansaço, maior chance de perder massa magra e de desistir. Não é indicado por muito tempo.";
  }
}
