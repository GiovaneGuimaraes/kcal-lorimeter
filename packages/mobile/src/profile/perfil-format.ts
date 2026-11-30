/**
 * Datas da tela de perfil. Sem `Intl` (mesma ideia de `day/dates.ts`). Os rótulos de objetivo,
 * sexo, atividade e ritmo vêm de `onboarding/passos.ts` (uma fonte só para as duas telas).
 */

/** `1990-05-20` → `20/05/1990`. */
export function isoToBr(iso: string | null): string {
  if (!iso) return "";
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

/** `20/05/1990` → `1990-05-20`; formato inválido → `null` (data real é conferida pelo schema). */
export function brToIso(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** `2026-11-30` (ou timestamp ISO) → `30/11`. */
export function isoToDayMonth(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}
