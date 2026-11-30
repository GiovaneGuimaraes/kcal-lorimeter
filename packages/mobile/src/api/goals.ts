import {
  type GoalDto,
  GoalDtoSchema,
  type SetGoalBody,
  type SugestaoMetaDto,
  SugestaoMetaDtoSchema,
} from "@kcal/shared";
import { ApiError, apiRequest } from "./client";
import { toTypedProfileError } from "./profile";

/** `GET /goals?data=` — meta vigente na data; sem meta (404) → `null`. */
export async function getGoal(data: string): Promise<GoalDto | null> {
  try {
    return await apiRequest(`/goals?data=${encodeURIComponent(data)}`, { schema: GoalDtoSchema });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

/**
 * `PUT /goals` — grava uma nova meta (vale a partir de `vigenteDesde`; o chamador manda a data
 * local, `todayLocal()`). `origem` opcional: `"sugerida"` quando a pessoa aceitou a sugestão; sem
 * ela a API grava `"manual"`.
 */
export function setGoal(body: SetGoalBody): Promise<GoalDto> {
  return apiRequest("/goals", { method: "PUT", json: body, schema: GoalDtoSchema });
}

/**
 * `GET /goals/suggestion?data=` — sugestão calculada no servidor a partir do perfil (não grava).
 * `data` é obrigatória e deve ser a data **local** (`todayLocal()`; define a idade). Perfil
 * incompleto (409) → `OnboardingIncompleteError` com `faltando`; idade fora de 18–100 (422) →
 * `ApiError` com `status` 422 e a mensagem do servidor.
 */
export async function getGoalSuggestion(data: string): Promise<SugestaoMetaDto> {
  try {
    return await apiRequest(`/goals/suggestion?data=${encodeURIComponent(data)}`, {
      schema: SugestaoMetaDtoSchema,
    });
  } catch (err) {
    throw toTypedProfileError(err);
  }
}
