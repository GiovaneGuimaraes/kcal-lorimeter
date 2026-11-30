import {
  getProfile,
  listWeights,
  logWeight,
  OnboardingIncompleteError,
  ProfileValidationError,
  setOnboardingState,
  updateProfile,
  WeightRangeError,
} from "@kcal/profile-core";
import {
  type ErrorResponse,
  type ErroPerfil,
  ListWeightsQuerySchema,
  LogWeightSchema,
  OnboardingActionSchema,
  type OnboardingIncompleteResponse,
  type ProfileDto,
  UpdateProfileSchema,
  type WeightDto,
} from "@kcal/shared";
import { Hono } from "hono";
import { parseBody } from "../http/parse-body";
import { requireUser } from "../middleware/require-user";
import type { AppDeps, AuthedEnv } from "../types";

/**
 * `/profile`: perfil, estado do onboarding e pesagens. Dado de saúde: nenhuma rota loga body ou
 * query, e as mensagens de erro de coerência não carregam valores.
 */
export function profileRoutes({ db, jwtSecret }: AppDeps): Hono<AuthedEnv> {
  const routes = new Hono<AuthedEnv>();
  routes.use("*", requireUser(jwtSecret));

  routes.get("/", (c) => c.json<ProfileDto>(getProfile(db, c.get("userId"))));

  routes.patch("/", async (c) => {
    const body = await parseBody(c, UpdateProfileSchema);
    if (!body.ok) return c.json<ErrorResponse>({ erro: body.erro }, 400);
    try {
      return c.json<ProfileDto>(updateProfile(db, c.get("userId"), body.data));
    } catch (err) {
      if (err instanceof ProfileValidationError) {
        return c.json<ErrorResponse & { erros: ErroPerfil[] }>(
          { erro: err.erros[0]?.mensagem ?? "Perfil inválido", erros: err.erros },
          400,
        );
      }
      throw err;
    }
  });

  routes.post("/onboarding", async (c) => {
    const body = await parseBody(c, OnboardingActionSchema);
    if (!body.ok) return c.json<ErrorResponse>({ erro: body.erro }, 400);
    try {
      return c.json<ProfileDto>(setOnboardingState(db, c.get("userId"), body.data.acao));
    } catch (err) {
      if (err instanceof OnboardingIncompleteError) {
        return c.json<OnboardingIncompleteResponse>(
          { erro: "Faltam dados para concluir o onboarding", faltando: err.faltando },
          409,
        );
      }
      throw err;
    }
  });

  routes.post("/weights", async (c) => {
    const body = await parseBody(c, LogWeightSchema);
    if (!body.ok) return c.json<ErrorResponse>({ erro: body.erro }, 400);
    const data = body.data.data ?? new Date().toISOString().slice(0, 10);
    return c.json<WeightDto>(logWeight(db, c.get("userId"), { pesoKg: body.data.pesoKg, data }));
  });

  routes.get("/weights", (c) => {
    const query = ListWeightsQuerySchema.safeParse({
      de: c.req.query("de"),
      ate: c.req.query("ate"),
    });
    if (!query.success) {
      return c.json<ErrorResponse>(
        { erro: query.error.issues[0]?.message ?? "Intervalo inválido" },
        400,
      );
    }
    try {
      return c.json<WeightDto[]>(listWeights(db, c.get("userId"), query.data));
    } catch (err) {
      if (err instanceof WeightRangeError) return c.json<ErrorResponse>({ erro: err.message }, 400);
      throw err;
    }
  });

  return routes;
}
