import type { Atividade, CampoPerfil, Objetivo, Ritmo, SexoCalculo } from "@kcal/shared";
import { formatGrams } from "../ui/format";
import type { Passo } from "./proximo-passo";

/** Número do passo na barra ("PASSO 02 / 06"). */
export const NUMERO_PASSO: Readonly<Record<Passo, number>> = {
  objetivo: 1,
  corpo: 2,
  voce: 3,
  rotina: 4,
  alvo: 5,
  meta: 6,
};

export function rotuloPasso(passo: Passo): string {
  return `Passo ${String(NUMERO_PASSO[passo]).padStart(2, "0")} / 06`;
}

/** O passo 5 (peso-alvo e ritmo) só existe para quem quer perder ou ganhar. */
export function temPassoAlvo(objetivo: Objetivo | null | undefined): boolean {
  return objetivo === "perder" || objetivo === "ganhar";
}

/** Passo seguinte; manter/acompanhar pulam o `alvo`. Função pura. */
export function passoSeguinte(passo: Passo, objetivo: Objetivo | null | undefined): Passo | null {
  switch (passo) {
    case "objetivo":
      return "corpo";
    case "corpo":
      return "voce";
    case "voce":
      return "rotina";
    case "rotina":
      return temPassoAlvo(objetivo) ? "alvo" : "meta";
    case "alvo":
      return "meta";
    case "meta":
      return null;
  }
}

/** Passo anterior (para o "←" quando não há histórico de navegação). Função pura. */
export function passoAnterior(passo: Passo, objetivo: Objetivo | null | undefined): Passo | null {
  switch (passo) {
    case "objetivo":
      return null;
    case "corpo":
      return "objetivo";
    case "voce":
      return "corpo";
    case "rotina":
      return "voce";
    case "alvo":
      return "rotina";
    case "meta":
      return temPassoAlvo(objetivo) ? "alvo" : "rotina";
  }
}

/** Passo onde se preenche cada campo obrigatório (para o 409 `faltando`). */
export const PASSO_DO_CAMPO: Readonly<Record<CampoPerfil, Passo>> = {
  objetivo: "objetivo",
  pesoKg: "corpo",
  alturaCm: "corpo",
  nascimento: "voce",
  sexoCalculo: "voce",
  atividade: "rotina",
};

/** Primeiro passo (na ordem das telas) que preenche algum dos campos `faltando`. */
export function passoDoFaltando(faltando: readonly CampoPerfil[]): Passo {
  const ordem: Passo[] = ["objetivo", "corpo", "voce", "rotina"];
  const passos = new Set(faltando.map((c) => PASSO_DO_CAMPO[c]));
  return ordem.find((p) => passos.has(p)) ?? "objetivo";
}

/** Linha de consentimento (H-021), no passo dos dados: para que servem os dados de saúde. */
export const TEXTO_CONSENTIMENTO =
  "Ao continuar, você autoriza o uso do seu peso, altura, idade e sexo só para calcular a sua meta. Esses dados ficam na sua conta e não são compartilhados.";

/** Hint do sexo para o cálculo (H-017). */
export const TEXTO_SEXO =
  "A fórmula de gasto energético usa sexo biológico. Se preferir não dizer, usamos a média.";

/**
 * Avisos fixos do passo 6: os 1º e 3º são os textos do docs/ONBOARDING.md § Riscos, sem mudança;
 * o 2º é o aviso para gestantes, lactantes e condições clínicas (H-019).
 */
export const AVISOS_META = [
  "Esta é uma estimativa a partir de fórmulas usadas por nutricionistas. Não substitui orientação de um profissional de saúde.",
  "Gestação, amamentação ou condição de saúde (como diabetes ou doença renal) pedem uma meta combinada com um profissional.",
  "Se a relação com a comida estiver difícil, procure ajuda profissional.",
] as const;

/** Os 4 objetivos (docs/ONBOARDING.md § 2.1). */
export const OBJETIVO_OPCOES: readonly { value: Objetivo; label: string; descricao: string }[] = [
  { value: "perder", label: "Perder peso", descricao: "Comer um pouco abaixo do que você gasta." },
  { value: "manter", label: "Manter o peso", descricao: "Comer perto do que você gasta." },
  {
    value: "ganhar",
    label: "Ganhar massa",
    descricao: "Comer um pouco acima do que você gasta, com mais proteína.",
  },
  {
    value: "acompanhar",
    label: "Só acompanhar",
    descricao: "Registrar o que come, sem empurrar para lado nenhum.",
  },
];

/** Os 5 níveis de atividade com descrição concreta (§ 4, passo 4). */
export const ATIVIDADE_OPCOES: readonly { value: Atividade; label: string; descricao: string }[] = [
  { value: "sedentario", label: "Sedentário", descricao: "Sentado quase o dia todo, sem treino." },
  {
    value: "leve",
    label: "Leve",
    descricao: "Caminhadas ou treino leve de 1 a 3 vezes por semana.",
  },
  {
    value: "moderado",
    label: "Moderado",
    descricao: "Treino de 3 a 5 vezes por semana ou trabalho em pé.",
  },
  { value: "alto", label: "Alto", descricao: "Treino puxado de 6 a 7 vezes por semana." },
  {
    value: "muito_alto",
    label: "Muito alto",
    descricao: "Treino pesado quase todo dia ou trabalho braçal.",
  },
];

export const SEXO_OPCOES: readonly { value: SexoCalculo; label: string }[] = [
  { value: "feminino", label: "Feminino" },
  { value: "masculino", label: "Masculino" },
  { value: "nao_informado", label: "Prefiro não dizer" },
];

/**
 * Ritmo por objetivo (§ 1): perder tem lento/padrão/rápido, ganhar lento/padrão; manter, acompanhar
 * ou sem objetivo não têm ritmo (lista vazia).
 */
export function ritmoOpcoes(
  objetivo: Objetivo | null | undefined,
): readonly { value: Ritmo; label: string }[] {
  if (!temPassoAlvo(objetivo)) return [];
  const base: { value: Ritmo; label: string }[] = [
    { value: "lento", label: "Lento" },
    { value: "padrao", label: "Padrão" },
  ];
  return objetivo === "perder" ? [...base, { value: "rapido", label: "Rápido" }] : base;
}

/**
 * Nascimento digitado em 3 campos → `YYYY-MM-DD`, ou `null` se algum estiver vazio ou não for
 * número inteiro. A validade da data (31/02, idade) fica com o `NascimentoSchema`.
 */
export function montarNascimento(dia: string, mes: string, ano: string): string | null {
  const d = dia.trim();
  const m = mes.trim();
  const a = ano.trim();
  if (!/^\d{1,2}$/.test(d) || !/^\d{1,2}$/.test(m) || !/^\d{4}$/.test(a)) return null;
  return `${a}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

/** `YYYY-MM-DD` → os 3 campos (para voltar ao passo com o valor salvo). */
export function desmontarNascimento(iso: string | null | undefined): {
  dia: string;
  mes: string;
  ano: string;
} {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  if (!m) return { dia: "", mes: "", ano: "" };
  return { dia: m[3] ?? "", mes: m[2] ?? "", ano: m[1] ?? "" };
}

/** Peso para o campo de texto: 1 casa no máximo, vírgula decimal (`72.5` → `"72,5"`). */
export function pesoParaTexto(kg: number | null | undefined): string {
  return kg == null ? "" : formatGrams(kg);
}
