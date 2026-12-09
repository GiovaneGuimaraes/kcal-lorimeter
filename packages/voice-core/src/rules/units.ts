import type { ExtractionUnit } from "@kcal/shared";
import type { Token } from "./types";

interface UnitInfo {
  unit: ExtractionUnit;
  /** Multiplicador para a unidade final: "kg" → `g` × 1000, "litro" → `ml` × 1000. */
  factor: number;
}

const g = (): UnitInfo => ({ unit: "g", factor: 1 });
const kg = (): UnitInfo => ({ unit: "g", factor: 1000 });
const ml = (): UnitInfo => ({ unit: "ml", factor: 1 });
const litro = (): UnitInfo => ({ unit: "ml", factor: 1000 });
const un = (unit: ExtractionUnit): UnitInfo => ({ unit, factor: 1 });

/**
 * Palavras (sem acento) que viram unidade. Copo, pedaço, lata, pote etc. viram `unidade`: o peso
 * vem da porção padrão do alimento (se não tiver, a revisão pede). "escopo" é como o Google às
 * vezes escreve "scoop".
 */
const UNITS: Record<string, UnitInfo> = {
  g: g(),
  gr: g(),
  grama: g(),
  gramas: g(),
  kg: kg(),
  quilo: kg(),
  quilos: kg(),
  kilo: kg(),
  kilos: kg(),
  quilograma: kg(),
  quilogramas: kg(),
  ml: ml(),
  mililitro: ml(),
  mililitros: ml(),
  l: litro(),
  litro: litro(),
  litros: litro(),
  scoop: un("scoop"),
  scoops: un("scoop"),
  escopo: un("scoop"),
  escopos: un("scoop"),
  medida: un("scoop"),
  medidas: un("scoop"),
  dose: un("scoop"),
  doses: un("scoop"),
  colher: un("colher"),
  colheres: un("colher"),
  fatia: un("fatia"),
  fatias: un("fatia"),
  concha: un("concha"),
  conchas: un("concha"),
  xicara: un("xicara"),
  xicaras: un("xicara"),
  unidade: un("unidade"),
  unidades: un("unidade"),
  copo: un("unidade"),
  copos: un("unidade"),
  pedaco: un("unidade"),
  pedacos: un("unidade"),
  lata: un("unidade"),
  latas: un("unidade"),
  pote: un("unidade"),
  potes: un("unidade"),
  porcao: un("unidade"),
  porcoes: un("unidade"),
  prato: un("unidade"),
  pratos: un("unidade"),
  tigela: un("unidade"),
  tigelas: un("unidade"),
};

/** Complementos de "colher" que não mudam a unidade (o modelo de dados só conhece `colher`). */
const COLHER_MODIFIERS = new Set(["sopa", "cha", "sobremesa"]);

/** A palavra (sem acento) é uma unidade que o parser conhece? */
export function isUnitWord(norm: string): boolean {
  return Object.hasOwn(UNITS, norm);
}

/**
 * Unidade em `tokens[i]` (se houver): devolve a unidade, o fator e quantos tokens ocupa
 * ("colher de sopa" = 3). Não consome o "de" que liga a unidade ao alimento.
 */
export function parseUnit(
  tokens: readonly Token[],
  i: number,
): { unit: ExtractionUnit; factor: number; next: number } | null {
  const t = tokens[i];
  if (!t || t.kind !== "word" || !isUnitWord(t.norm)) return null;
  const info = UNITS[t.norm];
  if (!info) return null;
  let next = i + 1;
  if (info.unit === "colher") {
    const de = tokens[next];
    const mod = tokens[next + 1];
    if (de?.norm === "de" && mod && COLHER_MODIFIERS.has(mod.norm)) next += 2;
  }
  return { ...info, next };
}
