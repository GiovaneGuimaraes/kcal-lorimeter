import { VoiceReviewSchema, type VoiceTextOrigem } from "@kcal/shared";
import type { PendingReview } from "../voice/review-store";
import { apiRequest } from "./client";

/**
 * `POST /voice/text` — a revisão a partir de um texto: `origem: "voz"` quando veio do
 * reconhecimento de fala do aparelho, `"texto"` (padrão) quando foi digitado. O app não envia
 * áudio ao servidor. A origem também volta marcada na revisão (vai na confirmação dos lançamentos).
 */
export async function sendVoiceText(
  texto: string,
  origem: VoiceTextOrigem = "texto",
): Promise<PendingReview> {
  const review = await apiRequest("/voice/text", {
    method: "POST",
    json: { texto, origem },
    schema: VoiceReviewSchema,
  });
  return { ...review, origem };
}
