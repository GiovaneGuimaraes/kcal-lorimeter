import type { ProfileDto } from "@kcal/shared";

/** Perfil de conta nova (`GET /profile` sem nada salvo). Dados inventados. */
export const PERFIL_VAZIO: ProfileDto = {
  objetivo: null,
  alturaCm: null,
  nascimento: null,
  sexoCalculo: null,
  atividade: null,
  pesoAlvoKg: null,
  ritmo: null,
  tipoCorpo: null,
  gorduraPct: null,
  pesoAtualKg: null,
  onboardingConcluidoEm: null,
  onboardingPuladoEm: null,
};

/** Perfil com todos os obrigatórios, onboarding ainda pendente. Dados inventados. */
export const PERFIL_COMPLETO: ProfileDto = {
  ...PERFIL_VAZIO,
  objetivo: "manter",
  alturaCm: 170,
  nascimento: "1990-05-20",
  sexoCalculo: "nao_informado",
  atividade: "leve",
  pesoAtualKg: 70,
};

export const PERFIL_CONCLUIDO: ProfileDto = {
  ...PERFIL_COMPLETO,
  onboardingConcluidoEm: "2026-11-01T12:00:00.000Z",
};

export const PERFIL_PULADO: ProfileDto = {
  ...PERFIL_VAZIO,
  onboardingPuladoEm: "2026-11-01T12:00:00.000Z",
};
