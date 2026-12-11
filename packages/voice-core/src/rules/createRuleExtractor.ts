import { normalizeFoodText } from "@kcal/foods-core";
import type { ItemExtractor } from "@kcal/llm";
import type { ExtractedItem, ExtractionUnit } from "@kcal/shared";
import { TextTooLongError } from "../errors";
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
const WEAK_NUMBERS = new Set(["um", "uma", "meio", "meia", "quarto", "quartos", "zero"]);
/** Sem unidade dita, número ≥ 100 (ou ≥ 20 antes de "de") é grama: "150 de frango". */
const BARE_GRAMS = 100;
const BARE_GRAMS_WITH_DE = 20;

/** Tamanho máximo do texto: acima disso o extrator recusa (`TextTooLongError`). */
export const RULE_EXTRACTOR_MAX_CHARS = 500;

interface Draft {
  /** A pessoa disse alguma quantidade (mesmo inválida): impede outro número de virar a dela. */
  declared: boolean;
  quantidade?: number;
  unidade?: ExtractionUnit;
  nameTokens: Token[];
}

/** Quantas palavras de cada lado de um "com" entram na busca por um nome conhecido que o contenha. */
const COM_WINDOW = 5;

/**
 * Posições de "com" que fazem parte de um alimento conhecido ("pizza de frango com catupiry",
 * "pão com ovo" só se estiver no vocabulário): ali o "com" não separa itens. Sem vocabulário, vazio.
 */
function protectedCom(tokens: readonly Token[], vocabulary: ReadonlySet<string>): Set<number> {
  const out = new Set<number>();
  if (vocabulary.size === 0) return out;
  tokens.forEach((t, i) => {
    if (t.kind !== "word" || t.norm !== "com") return;
    for (let a = Math.max(0, i - COM_WINDOW); a < i; a++) {
      for (let b = i + 1; b <= Math.min(tokens.length - 1, i + COM_WINDOW); b++) {
        const janela = tokens.slice(a, b + 1);
        if (janela.some((x) => x.kind !== "word")) continue;
        if (vocabulary.has(normalizeFoodText(janela.map((x) => x.raw).join(" ")))) out.add(i);
      }
    }
  });
  return out;
}

function isSeparator(
  tokens: readonly Token[],
  i: number,
  protectedIdx: ReadonlySet<number>,
): boolean {
  const t = tokens[i];
  if (!t) return false;
  if (t.kind === "sep") return true;
  if (t.kind !== "word" || !SEPARATOR_WORDS.has(t.norm)) return false;
  // "café com leite" é uma coisa só; "pizza de frango com catupiry" também (nome conhecido).
  if (t.norm === "com" && tokens[i - 1]?.norm === "cafe" && tokens[i + 1]?.norm === "leite")
    return false;
  if (protectedIdx.has(i)) return false;
  return true;
}

/** Número que abre um item novo no meio de um nome (dígitos ou número por extenso "forte"). */
function startsNewNumber(t: Token): boolean {
  if (t.kind === "num") return true;
  return t.kind === "word" && isNumberWord(t.norm) && !WEAK_NUMBERS.has(t.norm);
}

/** Lê um item a partir de `start`; `next` é o primeiro token que não é dele (sempre > `start`). */
function parseItem(
  tokens: readonly Token[],
  start: number,
  protectedIdx: ReadonlySet<number>,
): { draft: Draft; next: number } {
  const draft: Draft = { declared: false, nameTokens: [] };
  let i = start;

  const q = parseQuantity(tokens, i);
  if (q) {
    draft.declared = true;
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
        // "um litro e meio" = 1500 ml; mas "200 gramas e meio" é ambíguo (nunca 200,5 g): consome o
        // "e meio" e deixa a quantidade como não informada para a revisão perguntar.
        const pesoPequeno = unit.factor === 1 && (unit.unit === "g" || unit.unit === "ml");
        draft.quantidade = pesoPequeno ? 0 : half.value * unit.factor;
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
      draft.declared = true;
      draft.quantidade = unit.factor;
      draft.unidade = unit.unit;
      i = unit.next;
    }
  }

  const bodyStart = i;
  for (; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t) break;
    // "dois pães e meio": o "e meio" no fim do item soma 0,5 à contagem (não a gramas/ml).
    if (
      t.norm === "e" &&
      draft.quantidade !== undefined &&
      draft.unidade !== "g" &&
      draft.unidade !== "ml" &&
      isHalf(tokens[i + 1]) &&
      isEndOfItem(tokens, i + 2, protectedIdx)
    ) {
      draft.quantidade += 0.5;
      i += 2;
      break;
    }
    if (isSeparator(tokens, i, protectedIdx)) break;
    if (startsNewNumber(t)) {
      if (draft.declared) break;
      // "arroz 200 gramas": quantidade depois do nome.
      const post = parseQuantity(tokens, i);
      const unit = post ? parseUnit(tokens, post.next) : null;
      if (post && unit) {
        draft.declared = true;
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

const SEM_QUANTIDADE = (alimento: string): ExtractedItem => ({
  alimento,
  quantidade: 1,
  unidade: "unidade",
  quantidadeInformada: false,
});

function isHalf(t: Token | undefined): boolean {
  return t?.kind === "word" && (t.norm === "meio" || t.norm === "meia");
}

/** Em `i` o item acaba: fim da frase ou um separador. */
function isEndOfItem(
  tokens: readonly Token[],
  i: number,
  protectedIdx: ReadonlySet<number>,
): boolean {
  return tokens[i] === undefined || isSeparator(tokens, i, protectedIdx);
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
      if (text.length > RULE_EXTRACTOR_MAX_CHARS)
        throw new TextTooLongError(RULE_EXTRACTOR_MAX_CHARS);
      const { tokens, refeicao } = stripFillers(tokenize(text));
      const vocabulary = new Set<string>();
      if (options.vocabulary) {
        for (const nome of options.vocabulary()) {
          const key = normalizeFoodText(nome);
          if (key) vocabulary.add(key);
        }
      }
      const base = refeicao ? { refeicao } : {};
      const protegidos = protectedCom(tokens, vocabulary);

      const items: ExtractedItem[] = [];
      let i = 0;
      while (i < tokens.length) {
        if (isSeparator(tokens, i, protegidos)) {
          i++;
          continue;
        }
        const { draft, next } = parseItem(tokens, i, protegidos);
        i = next;
        const nome = cleanName(draft.nameTokens);
        if (nome.length === 0) continue;
        // Sem quantidade dita, ou 0/negativa: preenche 1 unidade e marca como não informada.
        const informada = draft.quantidade !== undefined && draft.quantidade > 0;
        const [primeiro, ...resto] = splitKnownFoods(nome, vocabulary);
        if (primeiro === undefined) continue;
        items.push(
          informada
            ? {
                alimento: primeiro,
                quantidade: draft.quantidade as number,
                unidade: draft.unidade ?? "unidade",
                ...base,
              }
            : { ...SEM_QUANTIDADE(primeiro), ...base },
        );
        for (const outro of resto) items.push({ ...SEM_QUANTIDADE(outro), ...base });
      }
      return items;
    },
  };
}
