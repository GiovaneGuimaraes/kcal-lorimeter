import type { Token } from "./types";

const TOKEN_RE = /-?\d+(?:[.,]\d+)*|\p{L}+(?:-\p{L}+)*|[,;+]/gu;

/**
 * "1,5" e "1.5" → 1,5; "1.500" (ponto + 3 dígitos) → 1500 (milhar); "-200" → -200.
 * Inválido → `null`.
 */
export function parseDigits(texto: string): number | null {
  const negativo = texto.startsWith("-");
  let limpo = negativo ? texto.slice(1) : texto;
  if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) limpo = limpo.replace(/\./g, "");
  else limpo = limpo.replace(",", ".");
  const n = Number(limpo);
  return Number.isFinite(n) ? (negativo ? -n : n) : null;
}

/**
 * Quebra a frase em palavras, números em dígitos e separadores. Pontuação solta (".", "?", "!")
 * some. "200g" vira `200` + `g`. Números que não fecham ("1.5.3") são descartados. "-200" fica
 * negativo (o "-" colado numa palavra ou número, como "200-300", é só hífen e some).
 */
export function tokenize(frase: string): Token[] {
  const tokens: Token[] = [];
  const lower = frase.toLowerCase();
  for (const m of lower.matchAll(TOKEN_RE)) {
    let raw = m[0];
    const before = lower.charAt((m.index ?? 0) - 1);
    if (raw.startsWith("-") && /[\p{L}\d]/u.test(before)) raw = raw.slice(1);
    const first = raw.charAt(0);
    if (first === "-" || /\d/.test(first)) {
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
