import type { MealKind } from "@kcal/shared";
import type { Token } from "./types";

/** Palavras soltas ignoradas: verbos de comer/beber, hesitações e enchimento. */
const FILLER_WORDS = new Set([
  "comi",
  "comemos",
  "comeu",
  "comer",
  "comendo",
  "tomei",
  "tomamos",
  "tomou",
  "tomar",
  "tomando",
  "bebi",
  "bebeu",
  "beber",
  "bebendo",
  "consumi",
  "mandei",
  "uns",
  "umas",
  "quase",
  "aproximadamente",
  "eu",
  "hoje",
  "agora",
  "tipo",
  "ne",
  "entao",
  "ai",
  "hum",
  "uhm",
  "ah",
  "bom",
  "assim",
  "so",
  "tambem",
  "foi",
]);

/** Frases ignoradas (sem acento). Mais longas primeiro. */
const FILLER_PHRASES: string[][] = [
  ["agora", "ha", "pouco"],
  ["ha", "pouco"],
  ["mais", "cedo"],
  ["mais", "ou", "menos"],
  ["cerca", "de"],
  ["um", "pouquinho", "de"],
  ["um", "pouco", "de"],
  ["de", "manha"],
  ["de", "tarde"],
  ["de", "noite"],
  ["a", "noite"],
].sort((a, b) => b.length - a.length);

const MEAL_PREPOSITIONS = ["no", "na", "de", "do", "da", "pro", "pra", "para", "durante"];
const MEAL_ARTICLES = ["o", "a", "meu", "minha"];
const TIME_OF_DAY = [
  ["da", "manha"],
  ["da", "tarde"],
  ["da", "noite"],
];

/** Palavras de refeição. "ceia" é ignorada (o contrato só tem cafe/almoco/lanche/jantar). */
const MEAL_PHRASES: { words: string[]; meal: MealKind | null }[] = [
  { words: ["cafe", "da", "manha"], meal: "cafe" },
  { words: ["almoco"], meal: "almoco" },
  { words: ["almocei"], meal: "almoco" },
  { words: ["almocando"], meal: "almoco" },
  { words: ["lanche"], meal: "lanche" },
  { words: ["lanchei"], meal: "lanche" },
  { words: ["lanchando"], meal: "lanche" },
  { words: ["jantar"], meal: "jantar" },
  { words: ["janta"], meal: "jantar" },
  { words: ["jantei"], meal: "jantar" },
  { words: ["jantando"], meal: "jantar" },
  { words: ["ceia"], meal: null },
];

function matchWords(tokens: readonly Token[], i: number, words: readonly string[]): boolean {
  return words.every((w, k) => tokens[i + k]?.norm === w && tokens[i + k]?.kind === "word");
}

/** Tamanho (em tokens) da frase de refeição que começa em `i` e a refeição, ou `null`. */
function matchMeal(
  tokens: readonly Token[],
  i: number,
): { length: number; meal: MealKind | null } | null {
  let start = i;
  // Preposição/artigo opcional antes: "no almoço", "para o jantar", "no meu lanche".
  const prep = tokens[start];
  if (prep && MEAL_PREPOSITIONS.includes(prep.norm) && prep.kind === "word") {
    start++;
    const art = tokens[start];
    if (art && MEAL_ARTICLES.includes(art.norm) && art.kind === "word") start++;
  }
  for (const { words, meal } of MEAL_PHRASES) {
    if (!matchWords(tokens, start, words)) continue;
    let end = start + words.length;
    for (const t of TIME_OF_DAY) {
      if (matchWords(tokens, end, t)) {
        end += t.length;
        break;
      }
    }
    return { length: end - i, meal };
  }
  return null;
}

/**
 * Remove verbos, hesitações, marcadores de tempo e refeição da frase. Devolve o que sobrou e a
 * refeição dita (a última, se a pessoa disser mais de uma). "é" (hesitação) é diferente de "e"
 * (conjunção): só o `raw` com acento é filler.
 */
export function stripFillers(tokens: readonly Token[]): { tokens: Token[]; refeicao?: MealKind } {
  const out: Token[] = [];
  let refeicao: MealKind | undefined;
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (!t) break;
    if (t.kind !== "word") {
      out.push(t);
      i++;
      continue;
    }
    const meal = matchMeal(tokens, i);
    if (meal) {
      if (meal.meal) refeicao = meal.meal;
      i += meal.length;
      continue;
    }
    const phrase = FILLER_PHRASES.find((p) => matchWords(tokens, i, p));
    if (phrase) {
      i += phrase.length;
      continue;
    }
    if (t.raw === "é" || FILLER_WORDS.has(t.norm)) {
      i++;
      continue;
    }
    out.push(t);
    i++;
  }
  return refeicao ? { tokens: out, refeicao } : { tokens: out };
}
