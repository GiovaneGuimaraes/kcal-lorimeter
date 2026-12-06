import { faixaGorduraDoTipo } from "@kcal/energy-core";
import { GorduraPctSchema, type SexoCalculo } from "@kcal/shared";
import { formatGrams } from "../ui/format";

/** As 6 silhuetas, em ordem (a faixa de gordura de cada uma está em `FAIXAS_GORDURA_PCT`). */
export const TIPOS_CORPO = [1, 2, 3, 4, 5, 6] as const;

/** Medidas de uma figura, em unidades do viewBox (`SILHUETA_VIEWBOX`). */
export interface MedidasSilhueta {
  /** Largura dos ombros. */
  ombros: number;
  /** Largura da cintura. */
  cintura: number;
  /** Largura do quadril. */
  quadril: number;
  /** Espessura do traço dos braços (a silhueta 2 é clara e visualmente musculosa: braços grossos). */
  braco: number;
}

export const SILHUETA_VIEWBOX = { largura: 60, altura: 112 } as const;

const MASCULINO: readonly MedidasSilhueta[] = [
  { ombros: 30, cintura: 17, quadril: 19, braco: 3.2 },
  { ombros: 38, cintura: 19, quadril: 20, braco: 6.4 },
  { ombros: 33, cintura: 22, quadril: 22, braco: 3.6 },
  { ombros: 34, cintura: 28, quadril: 26, braco: 4 },
  { ombros: 36, cintura: 34, quadril: 31, braco: 4.4 },
  { ombros: 38, cintura: 40, quadril: 36, braco: 4.8 },
];

const FEMININO: readonly MedidasSilhueta[] = [
  { ombros: 26, cintura: 15, quadril: 19, braco: 3 },
  { ombros: 31, cintura: 16, quadril: 21, braco: 5.6 },
  { ombros: 28, cintura: 19, quadril: 24, braco: 3.4 },
  { ombros: 29, cintura: 24, quadril: 28, braco: 3.8 },
  { ombros: 31, cintura: 30, quadril: 33, braco: 4.2 },
  { ombros: 33, cintura: 36, quadril: 38, braco: 4.6 },
];

/** Figura neutra (prefiro não dizer): média das duas. */
const NEUTRO: readonly MedidasSilhueta[] = MASCULINO.map((m, i) => {
  const f = FEMININO[i] as MedidasSilhueta;
  return {
    ombros: (m.ombros + f.ombros) / 2,
    cintura: (m.cintura + f.cintura) / 2,
    quadril: (m.quadril + f.quadril) / 2,
    braco: (m.braco + f.braco) / 2,
  };
});

/** Medidas da silhueta `tipo` (1 a 6) para o sexo; `null` fora de 1–6. Função pura. */
export function medidasSilhueta(tipo: number, sexo: SexoCalculo): MedidasSilhueta | null {
  const tabela = sexo === "masculino" ? MASCULINO : sexo === "feminino" ? FEMININO : NEUTRO;
  return Number.isInteger(tipo) ? (tabela[tipo - 1] ?? null) : null;
}

/** "6–10%": faixa de gordura da silhueta para o sexo (número, sem juízo). */
export function rotuloFaixa(tipo: number, sexo: SexoCalculo): string {
  const f = faixaGorduraDoTipo(tipo, sexo);
  return f ? `${formatGrams(f.min)}–${formatGrams(f.max)}%` : "";
}

/**
 * Texto do campo "sei meu percentual de gordura" → `{ vazio }`, `{ valor }` (3 a 60) ou `{ erro }`.
 * Aceita vírgula decimal.
 */
export function lerGorduraPct(
  texto: string,
): { vazio: true } | { vazio: false; valor: number } | { vazio: false; erro: string } {
  const limpo = texto.trim().replace("%", "").trim();
  if (limpo === "") return { vazio: true };
  const parsed = GorduraPctSchema.safeParse(Number(limpo.replace(",", ".")));
  return parsed.success
    ? { vazio: false, valor: parsed.data }
    : { vazio: false, erro: parsed.error.issues[0]?.message ?? "Percentual de gordura inválido" };
}
