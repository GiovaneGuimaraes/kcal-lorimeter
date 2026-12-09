import { normalizeFoodText } from "@kcal/foods-core";

/**
 * "arroz feijão" (sem "e" nem vírgula, como o Google às vezes entrega) → ["arroz", "feijão"], mas só
 * quando o trecho inteiro NÃO é um alimento conhecido e dá para cobri-lo inteiro com 2 ou mais
 * nomes conhecidos (menor número de pedaços). Sem vocabulário, ou sem cobertura total, devolve o
 * trecho como veio.
 */
export function splitKnownFoods(name: string, vocabulary: ReadonlySet<string>): string[] {
  const words = name.split(" ").filter((w) => w.length > 0);
  if (words.length < 2 || vocabulary.size === 0) return [name];
  if (vocabulary.has(normalizeFoodText(name))) return [name];

  // best[k] = menor número de pedaços que cobre as primeiras k palavras; from[k] = onde o último começa.
  const best: number[] = [0];
  const from: number[] = [];
  for (let end = 1; end <= words.length; end++) {
    best[end] = Number.POSITIVE_INFINITY;
    for (let start = 0; start < end; start++) {
      const prev = best[start] ?? Number.POSITIVE_INFINITY;
      if (!Number.isFinite(prev)) continue;
      if (!vocabulary.has(normalizeFoodText(words.slice(start, end).join(" ")))) continue;
      if (prev + 1 < (best[end] ?? Number.POSITIVE_INFINITY)) {
        best[end] = prev + 1;
        from[end] = start;
      }
    }
  }
  if (!Number.isFinite(best[words.length] ?? Number.POSITIVE_INFINITY)) return [name];
  const parts: string[] = [];
  for (let end = words.length; end > 0; ) {
    const start = from[end];
    if (start === undefined) return [name];
    parts.unshift(words.slice(start, end).join(" "));
    end = start;
  }
  return parts.length >= 2 ? parts : [name];
}
