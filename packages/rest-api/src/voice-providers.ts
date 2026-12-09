import type { Db } from "@kcal/db";
import { createAnthropicClient, createItemExtractor } from "@kcal/llm";
import { createOpenAiTranscriber } from "@kcal/stt";
import { createRuleExtractor, defaultFoodVocabulary } from "@kcal/voice-core";
import type { ServerEnv } from "./env";
import type { VoiceProviders } from "./types";

/**
 * Monta os provedores do lançamento por voz/texto.
 *
 * Padrão (sem chave nenhuma): o texto (reconhecido no aparelho ou digitado) vai para o extrator
 * **por regras**; não há transcrição no servidor (`POST /voice` responde 503). Chaves de IA no `.env`
 * são ignoradas, a menos que `ENABLE_AI_VOICE=1`: aí `OPENAI_API_KEY` liga o STT e
 * `ANTHROPIC_API_KEY` troca o extrator pelo LLM (caminho antigo, mantido só por flag explícita).
 */
export function createVoiceProviders(
  env: Pick<ServerEnv, "openaiApiKey" | "anthropicApiKey" | "enableAiVoice">,
  db: Db,
  log: (msg: string) => void = console.warn,
): VoiceProviders {
  const rules = createRuleExtractor({ vocabulary: defaultFoodVocabulary(db) });
  if (!env.enableAiVoice) {
    if (env.openaiApiKey || env.anthropicApiKey) {
      log(
        "Chaves de IA ignoradas: o lançamento por voz usa o extrator por regras (ENABLE_AI_VOICE=1 liga a IA).",
      );
    }
    return { transcriber: null, extractor: rules };
  }

  const transcriber = env.openaiApiKey
    ? createOpenAiTranscriber({ apiKey: env.openaiApiKey })
    : null;
  if (!transcriber) log("STT desativado (sem OPENAI_API_KEY): POST /voice responde 503.");

  const extractor = env.anthropicApiKey
    ? createItemExtractor({ client: createAnthropicClient({ apiKey: env.anthropicApiKey }) })
    : rules;
  if (!env.anthropicApiKey) log("Sem ANTHROPIC_API_KEY: usando o extrator por regras.");

  return { transcriber, extractor };
}
