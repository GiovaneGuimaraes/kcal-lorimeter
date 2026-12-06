import { z } from "zod";
import { IsoDateSchema } from "./goals";

export const ObjetivoSchema = z.enum(["perder", "manter", "ganhar", "acompanhar"], {
  error: "Objetivo inválido",
});
export type Objetivo = z.infer<typeof ObjetivoSchema>;

export const SexoCalculoSchema = z.enum(["feminino", "masculino", "nao_informado"], {
  error: "Sexo para o cálculo inválido",
});
export type SexoCalculo = z.infer<typeof SexoCalculoSchema>;

export const AtividadeSchema = z.enum(["sedentario", "leve", "moderado", "alto", "muito_alto"], {
  error: "Nível de atividade inválido",
});
export type Atividade = z.infer<typeof AtividadeSchema>;

export const RitmoSchema = z.enum(["lento", "padrao", "rapido"], {
  error: "Ritmo inválido",
});
export type Ritmo = z.infer<typeof RitmoSchema>;

/** Silhueta escolhida (1 a 6, da faixa de gordura mais baixa à mais alta; a faixa depende do sexo). */
export const TipoCorpoSchema = z
  .number({ error: "Tipo de corpo inválido" })
  .int({ error: "Tipo de corpo inválido" })
  .min(1, { error: "Tipo de corpo inválido" })
  .max(6, { error: "Tipo de corpo inválido" });

/** Percentual de gordura informado pela pessoa, 3–60 (estimativa dela; aceita decimal). */
export const GorduraPctSchema = z
  .number({ error: "Percentual de gordura inválido" })
  .min(3, { error: "O percentual de gordura deve ser de pelo menos 3%" })
  .max(60, { error: "O percentual de gordura deve ser de no máximo 60%" });

export const CampoPerfilSchema = z.enum(
  ["objetivo", "pesoKg", "alturaCm", "nascimento", "sexoCalculo", "atividade"],
  { error: "Campo de perfil inválido" },
);
export type CampoPerfil = z.infer<typeof CampoPerfilSchema>;

/** Peso em kg (atual ou alvo), 30–300; aceita qualquer decimal, a API guarda como veio. */
const pesoKg = (nome: string) =>
  z
    .number({ error: `${nome} inválido` })
    .min(30, { error: `${nome} deve ser de pelo menos 30 kg` })
    .max(300, { error: `${nome} deve ser de no máximo 300 kg` });

export const PesoKgSchema = pesoKg("Peso");
export const PesoAlvoKgSchema = pesoKg("Peso-alvo");

export const AlturaCmSchema = z
  .number({ error: "Altura inválida" })
  .int({ error: "A altura deve ser um número inteiro, em centímetros" })
  .min(120, { error: "A altura deve ser de pelo menos 120 cm" })
  .max(230, { error: "A altura deve ser de no máximo 230 cm" });

const dataValida = (s: unknown): s is string => IsoDateSchema.safeParse(s).success;

/** Idade completa em anos em `hoje` (UTC), a partir de `YYYY-MM-DD`. */
function idadeEm(nascimento: string, hoje: Date): number {
  const [a, m, d] = nascimento.split("-").map(Number) as [number, number, number];
  let idade = hoje.getUTCFullYear() - a;
  const mes = hoje.getUTCMonth() + 1;
  if (mes < m || (mes === m && hoje.getUTCDate() < d)) idade -= 1;
  return idade;
}

/** Data de nascimento válida, com idade entre 13 e 110 anos (contra a data UTC atual). */
export const NascimentoSchema = IsoDateSchema.superRefine((s, ctx) => {
  if (!dataValida(s)) return; // a mensagem de formato já foi dada
  const hoje = new Date();
  if (s > hoje.toISOString().slice(0, 10)) {
    ctx.addIssue({ code: "custom", message: "Data de nascimento inválida" });
    return;
  }
  const idade = idadeEm(s, hoje);
  if (idade < 13) ctx.addIssue({ code: "custom", message: "É preciso ter pelo menos 13 anos" });
  else if (idade > 110) ctx.addIssue({ code: "custom", message: "Data de nascimento inválida" });
});

/** Perfil devolvido por `GET /profile` (conta nova = tudo null). */
export const ProfileDtoSchema = z.object({
  objetivo: ObjetivoSchema.nullable(),
  alturaCm: z.number().nullable(),
  nascimento: z.string().nullable(),
  sexoCalculo: SexoCalculoSchema.nullable(),
  atividade: AtividadeSchema.nullable(),
  pesoAlvoKg: z.number().nullable(),
  ritmo: RitmoSchema.nullable(),
  tipoCorpo: z.number().nullable(),
  gorduraPct: z.number().nullable(),
  pesoAtualKg: z.number().nullable(),
  onboardingConcluidoEm: z.string().nullable(),
  onboardingPuladoEm: z.string().nullable(),
});
export type ProfileDto = z.infer<typeof ProfileDtoSchema>;

/** Body de `PATCH /profile`. Peso atual vai por pesagem, não por aqui. */
export const UpdateProfileSchema = z
  .object({
    objetivo: ObjetivoSchema,
    alturaCm: AlturaCmSchema,
    nascimento: NascimentoSchema,
    sexoCalculo: SexoCalculoSchema,
    atividade: AtividadeSchema,
    pesoAlvoKg: PesoAlvoKgSchema.nullable(),
    ritmo: RitmoSchema.nullable(),
    tipoCorpo: TipoCorpoSchema.nullable(),
    gorduraPct: GorduraPctSchema.nullable(),
  })
  .partial()
  .strict()
  .refine((o) => Object.values(o).some((v) => v !== undefined), { error: "Nada para atualizar" });
export type UpdateProfileBody = z.infer<typeof UpdateProfileSchema>;

export const ErroPerfilSchema = z.object({ campo: z.string(), mensagem: z.string() });
export type ErroPerfil = z.infer<typeof ErroPerfilSchema>;

/** 400 de coerência do `PATCH /profile` (`erro` = a primeira mensagem; nenhuma traz valores). */
export const ProfileCoherenceResponseSchema = z.object({
  erro: z.string(),
  erros: z.array(ErroPerfilSchema).min(1),
});
export type ProfileCoherenceResponse = z.infer<typeof ProfileCoherenceResponseSchema>;

/** Faixa de referência de IMC (kg/m²): texto de apoio no app e piso do peso-alvo ao perder. */
export const IMC_FAIXA_MIN = 18.5;
export const IMC_FAIXA_MAX = 24.9;

/**
 * Faixa de peso de referência para a altura (IMC 18,5 a 24,9), em kg com 1 casa: o mínimo sobe e o
 * máximo desce, para a faixa nunca passar dos limites. Altura inválida → `null`. Função pura.
 */
export function faixaPesoReferencia(
  alturaCm: number | null | undefined,
): { minKg: number; maxKg: number } | null {
  if (alturaCm == null || !Number.isFinite(alturaCm) || alturaCm <= 0) return null;
  const m = alturaCm / 100;
  return {
    minKg: Math.ceil(IMC_FAIXA_MIN * m * m * 10 - 1e-9) / 10,
    maxKg: Math.floor(IMC_FAIXA_MAX * m * m * 10 + 1e-9) / 10,
  };
}

/**
 * Coerência entre campos do perfil já mesclado (depende de dado salvo, por isso não é refine do
 * schema). Campos nulos/ausentes são ignorados. Função pura.
 */
export function validarCoerenciaPerfil(p: {
  objetivo?: Objetivo | null;
  alturaCm?: number | null;
  pesoAtualKg?: number | null;
  pesoAlvoKg?: number | null;
  ritmo?: Ritmo | null;
}): ErroPerfil[] {
  const erros: ErroPerfil[] = [];
  const { objetivo, alturaCm, pesoAtualKg, pesoAlvoKg, ritmo } = p;
  if (objetivo === "perder" && pesoAlvoKg != null) {
    if (pesoAtualKg != null && pesoAlvoKg >= pesoAtualKg) {
      erros.push({
        campo: "pesoAlvoKg",
        mensagem: "Para perder peso, o peso-alvo precisa ser menor que o atual.",
      });
    }
    if (alturaCm != null) {
      const m = alturaCm / 100;
      if (pesoAlvoKg < IMC_FAIXA_MIN * m * m - 1e-9) {
        erros.push({
          campo: "pesoAlvoKg",
          mensagem: "Esse peso fica abaixo da faixa saudável para a sua altura.",
        });
      }
    }
  }
  if (
    objetivo === "ganhar" &&
    pesoAlvoKg != null &&
    pesoAtualKg != null &&
    pesoAlvoKg <= pesoAtualKg
  ) {
    erros.push({
      campo: "pesoAlvoKg",
      mensagem: "Para ganhar peso, o peso-alvo precisa ser maior que o atual.",
    });
  }
  if (ritmo === "rapido" && objetivo != null && objetivo !== "perder") {
    erros.push({ campo: "ritmo", mensagem: "O ritmo rápido só vale para quem quer perder peso." });
  }
  return erros;
}

/** Body de `POST /profile/onboarding`. */
export const OnboardingActionSchema = z
  .object({ acao: z.enum(["concluir", "pular"], { error: "Ação inválida" }) })
  .strict();
export type OnboardingAction = z.infer<typeof OnboardingActionSchema>;

/** 409 de `POST /profile/onboarding` e de `GET /goals/suggestion`. */
export const OnboardingIncompleteResponseSchema = z.object({
  erro: z.string(),
  faltando: z.array(CampoPerfilSchema),
});
export type OnboardingIncompleteResponse = z.infer<typeof OnboardingIncompleteResponseSchema>;

/**
 * Data de pesagem: não pode passar de amanhã (UTC). O dia de folga cobre quem está à frente do UTC;
 * sem o limite, uma pesagem em 2099 viraria o "peso atual" para sempre.
 */
export const DataPesagemSchema = IsoDateSchema.refine(
  (s) => !dataValida(s) || s <= new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
  { error: "A data da pesagem não pode estar no futuro" },
);

/** Body de `POST /profile/weights`. */
export const LogWeightSchema = z
  .object({ pesoKg: PesoKgSchema, data: DataPesagemSchema.optional() })
  .strict();
export type LogWeightBody = z.infer<typeof LogWeightSchema>;

export const WeightDtoSchema = z.object({ data: z.string(), pesoKg: z.number() });
export type WeightDto = z.infer<typeof WeightDtoSchema>;

/** Resposta de `GET /profile/weights` (array, por data crescente). */
export const ListWeightsResponseSchema = z.array(WeightDtoSchema);

const DIA_MS = 86_400_000;

/** Query de `GET /profile/weights`. Intervalo de no máximo 366 dias. */
export const ListWeightsQuerySchema = z
  .object({ de: IsoDateSchema, ate: IsoDateSchema })
  .refine((q) => !(dataValida(q.de) && dataValida(q.ate)) || q.de <= q.ate, {
    error: "A data inicial não pode ser depois da final",
  })
  .refine(
    (q) =>
      !(dataValida(q.de) && dataValida(q.ate)) ||
      (Date.parse(`${q.ate}T00:00:00Z`) - Date.parse(`${q.de}T00:00:00Z`)) / DIA_MS <= 366,
    { error: "O intervalo pode ter no máximo 366 dias" },
  );
export type ListWeightsQuery = z.infer<typeof ListWeightsQuerySchema>;

/** Query de `GET /goals/suggestion`. */
export const SuggestionQuerySchema = z.object({ data: IsoDateSchema.optional() });

/** Sugestão de meta (não grava nada). */
export const SugestaoMetaDtoSchema = z.object({
  kcal: z.number(),
  proteinaG: z.number(),
  carboG: z.number(),
  gorduraG: z.number(),
  idade: z.number(),
  tmb: z.number(),
  gastoDiario: z.number(),
  fatorAtividade: z.number(),
  ajustePct: z.number(),
  pisoKcal: z.number(),
  pisoAplicado: z.boolean(),
  semDeficitSeguro: z.boolean(),
  carboBaixo: z.boolean(),
  pesoReferenciaKg: z.number(),
  formulaTmb: z.enum(["mifflin", "katch"]),
  gorduraPct: z.number().nullable(),
  fonteGordura: z.enum(["informado", "silhueta"]).nullable(),
  massaMagraKg: z.number().nullable(),
});
export type SugestaoMetaDto = z.infer<typeof SugestaoMetaDtoSchema>;
