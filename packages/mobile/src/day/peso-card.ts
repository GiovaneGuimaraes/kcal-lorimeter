import { roundHalfUp } from "@kcal/nutrition-core";
import type { ProfileDto, WeightDto } from "@kcal/shared";
import { OBJETIVO_OPCOES } from "../onboarding/passos";
import { isoToDayMonth } from "../profile/perfil-format";
import { formatGrams } from "../ui/format";

/** Janela das pesagens do card (hoje e os 29 dias antes, como a lista do perfil). */
export const JANELA_PESO_DIAS = 30;

/** Textos do card de peso do painel (docs/ONBOARDING.md § 3, v1 itens 3–4). */
export type CardPeso =
  | { tipo: "sem-pesagem"; objetivo: string | null }
  | { tipo: "peso"; peso: string; falta: string | null; objetivo: string | null };

/** Sinal de menos tipográfico (U+2212), como no desenho ("−1,8"). */
const MENOS = "−";

/** "OBJETIVO: PERDER PESO" (rótulo do passo 1 em maiúsculas); sem objetivo → `null`. */
export function linhaObjetivo(objetivo: ProfileDto["objetivo"] | undefined): string | null {
  const opcao = OBJETIVO_OPCOES.find((o) => o.value === objetivo);
  return opcao ? `OBJETIVO: ${opcao.label.toUpperCase()}` : null;
}

/** "−1,8 desde 12/12" / "+0,4 desde …" / "sem variação desde …" (1 casa, vírgula). */
function variacao(atual: number, primeira: WeightDto): string {
  const d = roundHalfUp(atual - primeira.pesoKg, 1);
  const desde = `desde ${isoToDayMonth(primeira.data)}`;
  if (d === 0) return `sem variação ${desde}`;
  return `${d < 0 ? MENOS : "+"}${formatGrams(Math.abs(d))} ${desde}`;
}

/**
 * Quanto falta até o peso-alvo, no sentido do objetivo (perder: atual − alvo; ganhar: alvo −
 * atual). Chegou ou passou → "alvo atingido" (neutro, sem comemorar). Sem alvo → `null`.
 */
function linhaFalta(atual: number, profile: ProfileDto | null): string | null {
  const alvo = profile?.pesoAlvoKg;
  if (alvo == null) return null;
  const bruto =
    profile?.objetivo === "ganhar"
      ? alvo - atual
      : profile?.objetivo === "perder"
        ? atual - alvo
        : Math.abs(atual - alvo);
  const falta = roundHalfUp(bruto, 1);
  if (falta <= 0) return "alvo atingido";
  // Concordância: "falta 1,5 kg", "faltam 2 kg".
  return `${falta < 2 ? "falta" : "faltam"} ${formatGrams(falta)} kg`;
}

/**
 * Monta os textos do card. `pesagens` = janela de 30 dias por data crescente (`GET
 * /profile/weights`). Peso atual = a pesagem mais recente da janela; sem nenhuma, o `pesoAtualKg`
 * do perfil (pesagem mais antiga que a janela), sem variação. A variação é contra a pesagem mais
 * antiga da janela e só aparece com duas ou mais pesagens.
 */
export function montarCardPeso(
  pesagens: readonly WeightDto[],
  profile: ProfileDto | null,
): CardPeso {
  const objetivo = linhaObjetivo(profile?.objetivo);
  const ultima = pesagens[pesagens.length - 1];
  const primeira = pesagens[0];
  const atual = ultima?.pesoKg ?? profile?.pesoAtualKg ?? null;
  if (atual == null) return { tipo: "sem-pesagem", objetivo };
  let peso = `PESO · ${formatGrams(atual)} KG`;
  if (primeira && ultima && primeira.data !== ultima.data)
    peso += ` · ${variacao(atual, primeira)}`;
  return { tipo: "peso", peso, falta: linhaFalta(atual, profile), objetivo };
}
