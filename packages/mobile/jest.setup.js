// Fontes: nos testes o `useFonts` responde "carregadas" na hora, para o `_layout` não segurar o
// indicador de carregamento. O jest-expo só mocka o módulo nativo (ExpoFontLoader), e aí o
// carregamento fica assíncrono e as telas aparecem um tick depois. Teste que quer o estado
// "carregando" sobrescreve com `jest.mocked(useFonts).mockReturnValue([false, null])`.
jest.mock("expo-font", () => ({
  ...jest.requireActual("expo-font"),
  useFonts: jest.fn(() => [true, null]),
}));

// Reconhecimento de fala: o módulo nativo não existe no jest. O mock guarda os ouvintes dos eventos
// e `__emit(nome, payload)` dispara um evento (sempre dentro de `act`). Os testes configuram
// `ExpoSpeechRecognitionModule.*` (permissão, disponibilidade) e leem `start`/`stop`.
jest.mock("expo-speech-recognition", () => {
  const React = require("react");
  const listeners = {};
  const granted = { granted: true, canAskAgain: true, status: "granted", expires: "never" };
  return {
    ExpoSpeechRecognitionModule: {
      isRecognitionAvailable: jest.fn(() => true),
      requestPermissionsAsync: jest.fn(async () => granted),
      start: jest.fn(),
      stop: jest.fn(),
      abort: jest.fn(),
    },
    useSpeechRecognitionEvent: (name, cb) => {
      const ref = React.useRef(cb);
      ref.current = cb;
      React.useEffect(() => {
        const fn = (e) => ref.current(e);
        if (!listeners[name]) listeners[name] = new Set();
        listeners[name].add(fn);
        return () => listeners[name].delete(fn);
      }, [name]);
    },
    __emit: (name, payload) => {
      for (const fn of listeners[name] ?? []) fn(payload);
    },
  };
});
