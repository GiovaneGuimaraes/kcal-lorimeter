import type { Token } from "./types";

/** [valor, categoria]: 0 = unidade/"dez..dezenove", 1 = dezena, 2 = centena. */
const WORDS: Record<string, [number, number]> = {
  um: [1, 0],
  uma: [1, 0],
  dois: [2, 0],
  duas: [2, 0],
  tres: [3, 0],
  quatro: [4, 0],
  cinco: [5, 0],
  seis: [6, 0],
  sete: [7, 0],
  oito: [8, 0],
  nove: [9, 0],
  dez: [10, 0],
  onze: [11, 0],
  doze: [12, 0],
  treze: [13, 0],
  catorze: [14, 0],
  quatorze: [14, 0],
  quinze: [15, 0],
  dezesseis: [16, 0],
  dezessete: [17, 0],
  dezoito: [18, 0],
  dezenove: [19, 0],
  vinte: [20, 1],
  trinta: [30, 1],
  quarenta: [40, 1],
  cinquenta: [50, 1],
  sessenta: [60, 1],
  setenta: [70, 1],
  oitenta: [80, 1],
  noventa: [90, 1],
  cem: [100, 2],
  cento: [100, 2],
  duzentos: [200, 2],
  duzentas: [200, 2],
  trezentos: [300, 2],
  trezentas: [300, 2],
  quatrocentos: [400, 2],
  quatrocentas: [400, 2],
  quinhentos: [500, 2],
  quinhentas: [500, 2],
  seiscentos: [600, 2],
  seiscentas: [600, 2],
  setecentos: [700, 2],
  setecentas: [700, 2],
  oitocentos: [800, 2],
  oitocentas: [800, 2],
  novecentos: [900, 2],
  novecentas: [900, 2],
};
const MIL_CATEGORY = 3;

/** A palavra (sem acento) é parte de um número por extenso? */
export function isNumberWord(norm: string): boolean {
  return norm === "mil" || norm in WORDS;
}

/**
 * Número inteiro por extenso a partir de `start`: "duzentos", "cento e vinte", "vinte e um",
 * "dois mil e quinhentos". O "e" só é consumido quando a palavra seguinte continua o número
 * (menor categoria que a anterior); fora disso ele fica para o separador de itens.
 * Devolve `null` se `tokens[start]` não é número por extenso.
 */
export function parseNumberWords(
  tokens: readonly Token[],
  start: number,
): { value: number; next: number } | null {
  let total = 0;
  let current = 0;
  let last = -1;
  let i = start;
  let any = false;
  while (i < tokens.length) {
    const t = tokens[i];
    if (!t || t.kind !== "word") break;
    let word = t;
    let skip = 0;
    if (t.norm === "e" && any) {
      const nextTok = tokens[i + 1];
      if (!nextTok || nextTok.kind !== "word" || !isNumberWord(nextTok.norm)) break;
      word = nextTok;
      skip = 1;
    }
    if (word.norm === "mil") {
      if (last === MIL_CATEGORY) break;
      total += (current === 0 ? 1 : current) * 1000;
      current = 0;
      last = MIL_CATEGORY;
    } else {
      const entry = WORDS[word.norm];
      if (!entry) break;
      const [value, category] = entry;
      // Sem "e", só continua se for menor ("cento vinte"); depois de "mil", qualquer coisa.
      if (any && last !== MIL_CATEGORY && category >= last) break;
      current += value;
      last = category;
    }
    any = true;
    i += 1 + skip;
  }
  return any ? { value: total + current, next: i } : null;
}
