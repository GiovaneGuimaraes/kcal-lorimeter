import type { VoiceReview } from "@kcal/shared";
import { EmptyTranscriptError, VoiceProviderUnavailableError } from "./errors";
import { interpretTranscript } from "./interpretTranscript";
import type { VoiceDeps, VoiceOrigem } from "./types";

/**
 * Lançamento por texto (F6) e pelo reconhecimento de fala do aparelho (F5): mesmo fluxo, sem STT no
 * servidor. `origem` `texto` por padrão; `voz` quando o texto veio do reconhecimento nativo.
 * Texto vazio após aparar → `EmptyTranscriptError`.
 */
export async function processText(
  { db, extractor }: VoiceDeps,
  userId: string,
  texto: string,
  origem: VoiceOrigem = "texto",
): Promise<VoiceReview> {
  if (!extractor) throw new VoiceProviderUnavailableError("llm");
  const transcricao = texto.trim();
  if (transcricao.length === 0) throw new EmptyTranscriptError();
  return interpretTranscript(db, extractor, userId, transcricao, origem);
}
