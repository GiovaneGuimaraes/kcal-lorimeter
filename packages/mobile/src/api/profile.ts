import {
  type CampoPerfil,
  type ErroPerfil,
  ListWeightsResponseSchema,
  OnboardingIncompleteResponseSchema,
  ProfileCoherenceResponseSchema,
  type ProfileDto,
  ProfileDtoSchema,
  type UpdateProfileBody,
  type WeightDto,
  WeightDtoSchema,
} from "@kcal/shared";
import { ApiError, apiRequest } from "./client";

/**
 * 400 de coerência do `PATCH /profile` (`{ erro, erros: [{campo, mensagem}] }`): a tela marca cada
 * `campo` com a `mensagem`. Ex.: peso-alvo que ficou incoerente depois de uma pesagem.
 */
export class ProfileCoherenceError extends ApiError {
  readonly erros: ErroPerfil[];

  constructor(erro: string, erros: ErroPerfil[]) {
    super(400, erro, { erro, erros });
    this.name = "ProfileCoherenceError";
    this.erros = erros;
  }
}

/**
 * 409 de `POST /profile/onboarding` (concluir) e de `GET /goals/suggestion`
 * (`{ erro, faltando: [...] }`): faltam dados do perfil (ou a pesagem).
 */
export class OnboardingIncompleteError extends ApiError {
  readonly faltando: CampoPerfil[];

  constructor(erro: string, faltando: CampoPerfil[]) {
    super(409, erro, { erro, faltando });
    this.name = "OnboardingIncompleteError";
    this.faltando = faltando;
  }
}

/** Troca um `ApiError` genérico pelo erro tipado quando o corpo bate com o contrato. */
export function toTypedProfileError(err: unknown): unknown {
  if (!(err instanceof ApiError)) return err;
  if (err.status === 400) {
    const parsed = ProfileCoherenceResponseSchema.safeParse(err.corpo);
    if (parsed.success) return new ProfileCoherenceError(parsed.data.erro, parsed.data.erros);
  }
  if (err.status === 409) {
    const parsed = OnboardingIncompleteResponseSchema.safeParse(err.corpo);
    if (parsed.success)
      return new OnboardingIncompleteError(parsed.data.erro, parsed.data.faltando);
  }
  return err;
}

/** `GET /profile` — sempre 200 (conta nova: tudo `null`). */
export function getProfile(): Promise<ProfileDto> {
  return apiRequest("/profile", { schema: ProfileDtoSchema });
}

/**
 * Só os campos de `patch` que mudam em relação a `atual` (e nenhum `undefined`). Sem `atual`,
 * devolve o `patch` sem os `undefined`. É o que o `PATCH /profile` deve receber: reenviar um campo
 * que não mudou pode reativar um erro de coerência que não é desta edição.
 */
export function camposAlterados(
  patch: UpdateProfileBody,
  atual?: ProfileDto | null,
): UpdateProfileBody {
  const out: Record<string, unknown> = {};
  for (const [campo, valor] of Object.entries(patch)) {
    if (valor === undefined) continue;
    if (atual && atual[campo as keyof ProfileDto] === valor) continue;
    out[campo] = valor;
  }
  return out as UpdateProfileBody;
}

/**
 * `PATCH /profile` com **só os campos alterados** (ver `camposAlterados`). Se nada mudou e há
 * `atual`, não chama a API e devolve `atual`. 400 de coerência → `ProfileCoherenceError`.
 */
export async function updateProfile(
  patch: UpdateProfileBody,
  atual?: ProfileDto | null,
): Promise<ProfileDto> {
  const body = camposAlterados(patch, atual);
  if (atual && Object.keys(body).length === 0) return atual;
  try {
    return await apiRequest("/profile", { method: "PATCH", json: body, schema: ProfileDtoSchema });
  } catch (err) {
    throw toTypedProfileError(err);
  }
}

/** `POST /profile/onboarding`. Concluir com dados faltando → `OnboardingIncompleteError`. */
export async function setOnboarding(acao: "concluir" | "pular"): Promise<ProfileDto> {
  try {
    return await apiRequest("/profile/onboarding", {
      method: "POST",
      json: { acao },
      schema: ProfileDtoSchema,
    });
  } catch (err) {
    throw toTypedProfileError(err);
  }
}

/**
 * `POST /profile/weights` — uma pesagem por dia (repetir sobrescreve). `data` é obrigatória e deve
 * ser a data **local** (`todayLocal()`): o default da API é a data UTC.
 */
export function logWeight(body: { pesoKg: number; data: string }): Promise<WeightDto> {
  return apiRequest("/profile/weights", {
    method: "POST",
    json: { pesoKg: body.pesoKg, data: body.data },
    schema: WeightDtoSchema,
  });
}

/** `GET /profile/weights?de=&ate=` — pesagens no intervalo (máx. 366 dias), por data crescente. */
export function listWeights(range: { de: string; ate: string }): Promise<WeightDto[]> {
  const qs = `de=${encodeURIComponent(range.de)}&ate=${encodeURIComponent(range.ate)}`;
  return apiRequest(`/profile/weights?${qs}`, { schema: ListWeightsResponseSchema });
}
