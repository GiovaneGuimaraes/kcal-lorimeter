import { normalizeFoodText } from "@kcal/foods-core";
import type { ItemExtractor } from "@kcal/llm";
import type { ExtractedItem, ExtractionUnit } from "@kcal/shared";
import { stripFillers } from "./fillers";
import { isNumberWord } from "./numberWords";
import { parseQuantity, withHalf } from "./parseQuantity";
import { splitKnownFoods } from "./splitKnownFoods";
import { tokenize } from "./tokenize";
import type { Token } from "./types";
import { parseUnit } from "./units";

export interface RuleExtractorOptions {
  /**
   * Nomes e apelidos de alimentos conhecidos, só para separar nomes colados sem "e"/vírgula
   * ("arroz feijão"). Chamada a cada frase. Opcional: sem ela, nomes colados ficam juntos.
   */
  vocabulary?: () => Iterable<string>;
}

/** Palavras que separam um item do próximo. */
const SEPARATOR_WORDS = new Set(["e", "mais", "com", "depois"]);
/** Artigos/preposições que ficam colados nas pontas do nome ("de arroz", "o arroz"). */
const EDGE_NOISE = new Set(["de", "do", "da", "dos", "das", "o", "a", "os", "as"]);
/** "um", "meio"... no meio de um nome não abrem item novo ("chocolate meio amargo"). */
const WEAK_NUMBERS = new Set(["um", "uma", "meio", "meia", "quarto", "quartos"]);
/** Sem unidade dita, número ≥ 100 (ou ≥ 20 antes de "de") é grama: "150 de frango". */
const BARE_GRAMS = 100;
const BARE_GRAMS_WITH_DE = 20;

interface Draft {
  quantidade?: number;
  unidade?: ExtractionUnit;
  nameTokens: Token[];
}

function isSeparator(t: Token, prev: Token | undefined, next: Token | undefined): boolean {
  if (t.kind === "sep") return true;
  if (t.kind !== "word" || !SEPARATOR_WORDS.has(t.norm)) return false;
  // "café com leite" é uma coisa só.
  if (t.norm === "com" && prev?.norm === "cafe" && next?.norm === "leite") return false;
  return true;
}

/** Número que abre um item novo no meio de um nome (dígitos ou número por extenso "forte"). */
function startsNewNumber(t: Token): boolean {
  if (t.kind === "num") return true;
  return t.kind === "word" && isNumberWord(t.norm) && !WEAK_NUMBERS.has(t.norm);
}

/** Lê um item a partir de `start`; `next` é o primeiro token que não é dele (sempre > `start`). */
function parseItem(tokens: readonly Token[], start: number): { draft: Draft; next: number } {
  const draft: Draft = { nameTokens: [] };
  let i = start;

  const q = parseQuantity(tokens, i);
  if (q) {
    i = q.next;
    const unit = parseUnit(tokens, i);
    const fractionOfUnit = q.fraction && tokens[i]?.norm === "de" ? parseUnit(tokens, i + 1) : null;
    if (unit) {
      draft.quantidade = q.value * unit.factor;
      draft.unidade = unit.unit;
      i = unit.next;
      // "uma colher e meia", "um litro e meio".
      const half = withHalf(tokens, { value: q.value, next: i, fraction: false });
      if (half.next !== i) {
        draft.quantidade = half.value * unit.factor;
        i = half.next;
      }
    } else if (fractionOfUnit) {
      // "um quarto de quilo": a fração é da unidade que vem depois.
      draft.quantidade = q.value * fractionOfUnit.factor;
      draft.unidade = fractionOfUnit.unit;
      i = fractionOfUnit.next;
    } else {
      const comDe = tokens[i]?.norm === "de";
      draft.quantidade = q.value;
      draft.unidade =
        !q.fraction && (q.value >= BARE_GRAMS || (comDe && q.value >= BARE_GRAMS_WITH_DE))
          ? "g"
          : "unidade";
    }
  } else {
    // "scoop de whey", "colher de azeite": sem número, vale 1.
    const unit = parseUnit(tokens, i);
    if (unit && tokens[unit.next]?.norm === "de") {
      draft.quantidade = unit.factor;
      draft.unidade = unit.unit;
      i = unit.next;
    }
  }

  const bodyStart = i;
  for (; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t || isSeparator(t, tokens[i - 1], tokens[i + 1])) break;
    if (startsNewNumber(t)) {
      if (draft.quantidade !== undefined) break;
      // "arroz 200 gramas": quantidade depois do nome.
      const post = parseQuantity(tokens, i);
      const unit = post ? parseUnit(tokens, post.next) : null;
      if (post && unit) {
        draft.quantidade = post.value * unit.factor;
        draft.unidade = unit.unit;
        i = unit.next - 1;
        continue;
      }
      break;
    }
    draft.nameTokens.push(t);
  }
  // Nunca devolve `next === start`: sem progresso o laço de fora não termina.
  return { draft, next: Math.max(i, bodyStart, start + 1) };
}

function cleanName(nameTokens: readonly Token[]): string {
  let from = 0;
  let to = nameTokens.length;
  while (from < to && EDGE_NOISE.has(nameTokens[from]?.norm ?? "")) from++;
  while (to > from && EDGE_NOISE.has(nameTokens[to - 1]?.norm ?? "")) to--;
  return nameTokens
    .slice(from, to)
    .map((t) => t.raw)
    .join(" ");
}

/**
 * Extrator por regras (sem IA): mesma interface do `ItemExtractor` do LLM. Lê pt-BR falado ou
 * transcrito (números em dígitos e por extenso, g/kg/ml/l, scoop, colher, fatia, xícara, concha,
 * contagem direta), separa os itens por "e", vírgula, "mais" e "com", ignora verbos e enchimento
 * e devolve `{alimento, quantidade, unidade, refeicao?}`. Sem quantidade dita → 1 `unidade` (uma
 * porção a confirmar na revisão, igual ao contrato do LLM). Nunca lança: frase sem alimento → `[]`.
 * O que entende e o que não entende: `packages/voice-core/CLAUDE.md`.
 */
export function createRuleExtractor(options: RuleExtractorOptions = {}): ItemExtractor {
  return {
    async extract(text) {
      const { tokens, refeicao } = stripFillers(tokenize(text));
      const vocabulary = new Set<string>();
      if (options.vocabulary) {
        for (const nome of options.vocabulary()) {
          const key = normalizeFoodText(nome);
          if (key) vocabulary.add(key);
        }
      }
      const base = refeicao ? { refeicao } : {};

      const items: ExtractedItem[] = [];
      let i = 0;
      while (i < tokens.length) {
        const t = tokens[i];
        if (t && isSeparator(t, tokens[i - 1], tokens[i + 1])) {
          i++;
          continue;
        }
        const { draft, next } = parseItem(tokens, i);
        i = next;
        const nome = cleanName(draft.nameTokens);
        const quantidade = draft.quantidade ?? 1;
        if (nome.length === 0 || !(quantidade > 0)) continue;
        const [primeiro, ...resto] = splitKnownFoods(nome, vocabulary);
        if (primeiro === undefined) continue;
        items.push({
          alimento: primeiro,
          quantidade,
          unidade: draft.unidade ?? "unidade",
          ...base,
        });
        for (const outro of resto) {
          items.push({ alimento: outro, quantidade: 1, unidade: "unidade", ...base });
        }
      }
      return items;
    },
  };
}
