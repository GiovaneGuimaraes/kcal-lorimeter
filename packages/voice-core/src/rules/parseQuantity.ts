import { isNumberWord, parseNumberWords } from "./numberWords";
import type { Token } from "./types";

const HALF = new Set(["meio", "meia"]);
const FRACTIONS: Record<string, number> = { quarto: 4, quartos: 4, terco: 3, tercos: 3 };

export interface Quantity {
  value: number;
  next: number;
  /** "meio", "um quarto"...: fração do todo, não contagem. */
  fraction: boolean;
}

/**
 * Quantidade em `tokens[i]`: dígitos ("200", "1,5"), número por extenso ("duzentos", "cento e
 * vinte"), "meio/meia", "um quarto", "três quartos", "um terço", e o "e meio/meia" que vem logo
 * depois do número ("um e meio", "dois e meia"). `null` se não começa uma quantidade.
 */
export function parseQuantity(tokens: readonly Token[], i: number): Quantity | null {
  const t = tokens[i];
  if (!t) return null;

  if (t.kind === "word" && HALF.has(t.norm)) return { value: 0.5, next: i + 1, fraction: true };

  let value: number;
  let next: number;
  if (t.kind === "num" && t.value !== undefined) {
    value = t.value;
    next = i + 1;
  } else if (t.kind === "word" && isNumberWord(t.norm)) {
    const words = parseNumberWords(tokens, i);
    if (!words) return null;
    value = words.value;
    next = words.next;
  } else {
    return null;
  }

  const frac = tokens[next];
  const divisor = frac?.kind === "word" ? FRACTIONS[frac.norm] : undefined;
  if (divisor) return { value: value / divisor, next: next + 1, fraction: true };

  return withHalf(tokens, { value, next, fraction: false });
}

/** "… e meio/meia" logo depois do número: soma 0,5. */
export function withHalf(tokens: readonly Token[], q: Quantity): Quantity {
  const e = tokens[q.next];
  const half = tokens[q.next + 1];
  if (e?.kind === "word" && e.norm === "e" && half?.kind === "word" && HALF.has(half.norm)) {
    return { value: q.value + 0.5, next: q.next + 2, fraction: q.fraction };
  }
  return q;
}
