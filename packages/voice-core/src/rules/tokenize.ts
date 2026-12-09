import type { Token } from "./types";

const TOKEN_RE = /\d+(?:[.,]\d+)*|\p{L}+(?:-\p{L}+)*|[,;+]/gu;

/** "1,5" e "1.5" → 1,5; "1.500" (ponto + 3 dígitos) → 1500 (milhar). Inválido → `null`. */
export function parseDigits(texto: string): number | null {
  let limpo = texto;
  if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) limpo = limpo.replace(/\./g, "");
  else limpo = limpo.replace(",", ".");
  const n = Number(limpo);
  return Number.isFinite(n) ? n : null;
}

/**
 * Quebra a frase em palavras, números em dígitos e separadores. Pontuação solta (".", "?", "!")
 * some. "200g" vira `200` + `g`. Números que não fecham ("1.5.3") são descartados.
 */
export function tokenize(frase: string): Token[] {
  const tokens: Token[] = [];
  for (const m of frase.toLowerCase().matchAll(TOKEN_RE)) {
    const raw = m[0];
    const first = raw.charAt(0);
    if (/\d/.test(first)) {
      const value = parseDigits(raw);
      if (value !== null) tokens.push({ kind: "num", raw, norm: raw, value });
    } else if (first === "," || first === ";" || first === "+") {
      tokens.push({ kind: "sep", raw, norm: raw });
    } else {
      tokens.push({ kind: "word", raw, norm: raw.normalize("NFD").replace(/[̀-ͯ]/g, "") });
    }
  }
  return tokens;
}
