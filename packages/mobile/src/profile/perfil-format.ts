import type { Atividade, Objetivo, Ritmo, SexoCalculo } from "@kcal/shared";

/** Textos da tela de perfil. Sem `Intl`: nomes fixos (mesma ideia de `day/dates.ts`). */

export const OBJETIVO_OPTIONS: { value: Objetivo; label: string }[] = [
  { value: "perder", label: "Perder" },
  { value: "manter", label: "Manter" },
  { value: "ganhar", label: "Ganhar" },
  { value: "acompanhar", label: "Só acompanhar" },
];

export const SEXO_OPTIONS: { value: SexoCalculo; label: string }[] = [
  { value: "feminino", label: "Feminino" },
  { value: "masculino", label: "Masculino" },
  { value: "nao_informado", label: "Prefiro não informar" },
];

export const ATIVIDADE_OPTIONS: { value: Atividade; label: string }[] = [
  { value: "sedentario", label: "Sedentário" },
  { value: "leve", label: "Leve" },
  { value: "moderado", label: "Moderado" },
  { value: "alto", label: "Alto" },
  { value: "muito_alto", label: "Muito alto" },
];

/** Ritmo existe só para perder (3 opções) e ganhar (2); manter/acompanhar não têm. */
export function ritmoOptions(objetivo: Objetivo | null): { value: Ritmo; label: string }[] {
  if (objetivo === "perder") {
    return [
      { value: "lento", label: "Lento" },
      { value: "padrao", label: "Padrão" },
      { value: "rapido", label: "Rápido" },
    ];
  }
  if (objetivo === "ganhar") {
    return [
      { value: "lento", label: "Lento" },
      { value: "padrao", label: "Padrão" },
    ];
  }
  return [];
}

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
