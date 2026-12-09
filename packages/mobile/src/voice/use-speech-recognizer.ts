import {
  type ExpoSpeechRecognitionErrorCode,
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";
import { useCallback, useEffect, useRef, useState } from "react";
import { CONTEXTUAL_STRINGS } from "./contextual-strings";

/** Idioma fixo do reconhecimento. */
export const SPEECH_LANG = "pt-BR";
/** Tempo máximo ouvindo: ao chegar nele, para e segue com o que foi reconhecido. */
export const MAX_LISTENING_MS = 60_000;
/** Depois de pedir para parar, espera o evento `end` por até isto antes de seguir sem ele. */
const STOP_GRACE_MS = 4_000;
const TICK_MS = 250;

/** Orientação quando a permissão do microfone é negada. */
export const MIC_DENIED_MESSAGE =
  "Sem acesso ao microfone. Para falar, permita o uso do microfone para este app nas " +
  "configurações do aparelho. Enquanto isso, você pode digitar o que comeu abaixo.";
export const NOTHING_RECOGNIZED_MESSAGE =
  "Não entendi nada. Fale mais perto do microfone e tente de novo, ou digite o que comeu.";
export const SILENCE_MESSAGE =
  "Não ouvi nada. Toque, espere o aviso do aparelho e fale; ou digite o que comeu.";
export const SERVICE_UNAVAILABLE_MESSAGE =
  "O serviço de voz do Android (Google) não está disponível neste aparelho. Atualize ou ative o " +
  "app Google, ou digite o que comeu.";
export const NETWORK_MESSAGE =
  "O reconhecimento de voz precisa de internet agora e não conseguiu conexão. Tente de novo ou digite o que comeu.";
export const GENERIC_SPEECH_MESSAGE =
  "Não consegui ouvir agora. Tente de novo ou digite o que comeu.";

export type RecognizerPhase = "idle" | "starting" | "listening" | "stopping";
export type MicPermission = "unknown" | "granted" | "denied";

/** Mensagem em pt-BR para um código de erro do reconhecimento; `null` = não mostrar (ex.: abortado). */
export function speechErrorMessage(code: ExpoSpeechRecognitionErrorCode): string | null {
  switch (code) {
    case "aborted":
      return null;
    case "no-speech":
    case "speech-timeout":
      return SILENCE_MESSAGE;
    case "service-not-allowed":
    case "language-not-supported":
      return SERVICE_UNAVAILABLE_MESSAGE;
    case "network":
      return NETWORK_MESSAGE;
    default:
      return GENERIC_SPEECH_MESSAGE;
  }
}

/**
 * Reconhecimento de fala do aparelho (Android: serviço de voz do Google) com `expo-speech-recognition`,
 * em pt-BR, com resultado parcial ao vivo (`liveText`). O app só recebe o texto: nenhum áudio é
 * gravado nem enviado. Ao parar (botão, 60 s ou fim da fala), entrega o texto final a `onText`.
 * Sem texto → erro "não entendi"; permissão negada, serviço indisponível, sem rede e silêncio
 * têm mensagem própria.
 */
export function useSpeechRecognizer(onText: (texto: string) => void) {
  const [phase, setPhase] = useState<RecognizerPhase>("idle");
  const [liveText, setLiveText] = useState("");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [permission, setPermission] = useState<MicPermission>("unknown");
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const startedAt = useRef<number | null>(null);
  const finals = useRef<string[]>([]);
  const partial = useRef("");
  const failed = useRef(false);
  const active = useRef(false);
  /** Pedindo a permissão: um segundo toque nesse intervalo não faz nada. */
  const requesting = useRef(false);
  const mounted = useRef(true);
  const graceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const compose = useCallback(
    () => [...finals.current, partial.current].join(" ").replace(/\s+/g, " ").trim(),
    [],
  );

  /** Fecha a sessão (uma vez só) e entrega o texto, se houver e não deu erro. */
  const finish = useCallback(() => {
    if (!active.current) return;
    active.current = false;
    startedAt.current = null;
    if (graceTimer.current) clearTimeout(graceTimer.current);
    graceTimer.current = null;
    const texto = compose();
    const deuErro = failed.current;
    finals.current = [];
    partial.current = "";
    setLiveText("");
    setPhase("idle");
    if (deuErro) return;
    if (texto) onTextRef.current(texto);
    else setError(NOTHING_RECOGNIZED_MESSAGE);
  }, [compose]);

  useSpeechRecognitionEvent("start", () => {
    if (!active.current) return;
    startedAt.current = Date.now();
    setElapsedMs(0);
    setPhase("listening");
  });

  useSpeechRecognitionEvent("result", (event) => {
    if (!active.current) return;
    const transcript = event.results[0]?.transcript?.trim() ?? "";
    if (event.isFinal) {
      if (transcript) finals.current.push(transcript);
      partial.current = "";
    } else {
      partial.current = transcript;
    }
    setLiveText(compose());
  });

  useSpeechRecognitionEvent("error", (event) => {
    if (!active.current) return;
    if (event.error === "not-allowed") {
      setPermission("denied");
      setCanAskAgain(false);
      failed.current = true;
      return;
    }
    // Silêncio com texto parcial já ouvido ainda vale: segue com o que há.
    const silencio = event.error === "no-speech" || event.error === "speech-timeout";
    if (silencio && compose()) return;
    failed.current = true;
    const msg = speechErrorMessage(event.error);
    if (msg) setError(msg);
  });

  useSpeechRecognitionEvent("end", finish);

  const start = useCallback(async () => {
    if (active.current || requesting.current) return;
    requesting.current = true;
    setError(null);
    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
      requesting.current = false;
      setError(SERVICE_UNAVAILABLE_MESSAGE);
      return;
    }
    let perm: Awaited<ReturnType<typeof ExpoSpeechRecognitionModule.requestPermissionsAsync>>;
    try {
      perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    } catch {
      if (mounted.current) setError(GENERIC_SPEECH_MESSAGE);
      return;
    } finally {
      requesting.current = false;
    }
    // A tela saiu enquanto o aparelho perguntava a permissão: não inicia nem mexe no estado.
    if (!mounted.current) return;
    if (!perm.granted) {
      setPermission("denied");
      setCanAskAgain(perm.canAskAgain);
      return;
    }
    setPermission("granted");
    finals.current = [];
    partial.current = "";
    failed.current = false;
    active.current = true;
    setLiveText("");
    setPhase("starting");
    try {
      ExpoSpeechRecognitionModule.start({
        lang: SPEECH_LANG,
        interimResults: true,
        continuous: true,
        maxAlternatives: 1,
        contextualStrings: CONTEXTUAL_STRINGS,
      });
    } catch {
      active.current = false;
      setPhase("idle");
      setError(GENERIC_SPEECH_MESSAGE);
    }
  }, []);

  const stop = useCallback(() => {
    if (!active.current) return;
    setPhase("stopping");
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      finish();
      return;
    }
    // Se o `end` não vier, segue com o que já foi reconhecido.
    graceTimer.current = setTimeout(finish, STOP_GRACE_MS);
  }, [finish]);

  // Relógio + parada automática em 60 s.
  useEffect(() => {
    if (phase !== "listening") return;
    const id = setInterval(() => {
      if (startedAt.current === null) return;
      const elapsed = Date.now() - startedAt.current;
      setElapsedMs(Math.min(elapsed, MAX_LISTENING_MS));
      if (elapsed >= MAX_LISTENING_MS) stop();
    }, TICK_MS);
    return () => clearInterval(id);
  }, [phase, stop]);

  // Saiu da tela ouvindo: cancela sem entregar nada.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (graceTimer.current) clearTimeout(graceTimer.current);
      if (!active.current) return;
      active.current = false;
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        // Nada a fazer: a tela já saiu.
      }
    };
  }, []);

  return { phase, liveText, elapsedMs, permission, canAskAgain, error, start, stop };
}

/** `m:ss` para o relógio. */
export function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000);
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}
