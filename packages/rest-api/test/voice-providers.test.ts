import { createDb, type DbHandle } from "@kcal/db";
import { createVoiceProviders } from "../src/voice-providers";

describe("createVoiceProviders", () => {
  let handle: DbHandle;
  beforeEach(() => {
    handle = createDb({ path: ":memory:" });
  });
  afterEach(() => handle.close());

  const off = { enableAiVoice: false };

  it("padrão (sem chaves): extrator por regras, sem STT e sem avisos", async () => {
    const avisos: string[] = [];
    const voice = createVoiceProviders(off, handle.db, (m) => avisos.push(m));
    expect(voice.transcriber).toBeNull();
    expect(await voice.extractor?.extract("200 g de arroz")).toEqual([
      { alimento: "arroz", quantidade: 200, unidade: "g" },
    ]);
    expect(avisos).toEqual([]);
  });

  it("chaves de IA com a flag desligada são ignoradas (avisa e usa regras)", () => {
    const avisos: string[] = [];
    const voice = createVoiceProviders(
      { ...off, openaiApiKey: "chave-falsa-1", anthropicApiKey: "chave-falsa-2" },
      handle.db,
      (m) => avisos.push(m),
    );
    expect(voice.transcriber).toBeNull();
    expect(avisos).toEqual([expect.stringContaining("Chaves de IA ignoradas")]);
  });

  it("ENABLE_AI_VOICE sem chaves: STT desligado e regras, com avisos", () => {
    const avisos: string[] = [];
    const voice = createVoiceProviders({ enableAiVoice: true }, handle.db, (m) => avisos.push(m));
    expect(voice.transcriber).toBeNull();
    expect(typeof voice.extractor?.extract).toBe("function");
    expect(avisos).toEqual([
      expect.stringContaining("STT desativado (sem OPENAI_API_KEY)"),
      expect.stringContaining("Sem ANTHROPIC_API_KEY"),
    ]);
  });

  it("ENABLE_AI_VOICE com chaves (falsas): monta STT e LLM sem chamar a rede", () => {
    const avisos: string[] = [];
    const voice = createVoiceProviders(
      { enableAiVoice: true, openaiApiKey: "chave-falsa-1", anthropicApiKey: "chave-falsa-2" },
      handle.db,
      (m) => avisos.push(m),
    );
    expect(typeof voice.transcriber?.transcribe).toBe("function");
    expect(typeof voice.extractor?.extract).toBe("function");
    expect(avisos).toEqual([]);
  });
});
