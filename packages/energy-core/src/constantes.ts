import type { Atividade, CampoPerfil, Objetivo, Ritmo, SexoCalculo } from "./tipos";

/** Constante `s` da Mifflin-St Jeor. `nao_informado` usa a média de +5 e −161. */
export const CONSTANTE_SEXO_MIFFLIN: Readonly<Record<SexoCalculo, number>> = {
  masculino: 5,
  feminino: -161,
  nao_informado: -78,
};

/** Fator que multiplica a TMB para dar o gasto diário. */
export const FATOR_ATIVIDADE: Readonly<Record<Atividade, number>> = {
  sedentario: 1.2,
  leve: 1.375,
  moderado: 1.55,
  alto: 1.725,
  muito_alto: 1.9,
};

/**
 * Ajuste sobre o gasto, em %, por objetivo e ritmo. `ganhar` não tem `rapido` (é tratado como
 * `padrao`); `manter` e `acompanhar` ignoram o ritmo.
 */
export const AJUSTE_PCT: Readonly<Record<Objetivo, Readonly<Partial<Record<Ritmo, number>>>>> = {
  perder: { lento: -10, padrao: -15, rapido: -20 },
  ganhar: { lento: 5, padrao: 10 },
  manter: { padrao: 0 },
  acompanhar: { padrao: 0 },
};

/** Ritmo usado quando a pessoa não escolheu nenhum. */
export const RITMO_PADRAO: Ritmo = "padrao";

/** Piso absoluto de kcal (o piso efetivo é o maior entre este e a TMB). */
export const PISO_ABSOLUTO_KCAL: Readonly<Record<SexoCalculo, number>> = {
  feminino: 1200,
  masculino: 1500,
  nao_informado: 1350,
};

/** Proteína em g por kg de peso de referência. */
export const PROTEINA_G_POR_KG: Readonly<Record<Objetivo, number>> = {
  perder: 1.8,
  ganhar: 1.8,
  manter: 1.6,
  acompanhar: 1.6,
};

/** IMC usado como teto do peso de referência. */
export const IMC_REFERENCIA = 25;

/** Fração das kcal que vai, no mínimo, para gordura. */
export const GORDURA_FRACAO_KCAL = 0.25;

/** Gordura mínima em g por kg de peso de referência. */
export const GORDURA_MIN_G_POR_KG = 0.6;

/** kcal por grama de cada macro. */
export const KCAL_POR_G = { proteina: 4, carbo: 4, gordura: 9 } as const;

/** Abaixo disto o carboidrato sugerido é sinalizado como baixo. */
export const CARBO_BAIXO_G = 100;

/** Faixa de idade (anos completos, inclusiva) em que a sugestão é oferecida (H-019). */
export const IDADE_MIN_SUGESTAO = 18;
export const IDADE_MAX_SUGESTAO = 100;

/** Ordem fixa dos campos obrigatórios. */
export const CAMPOS_PERFIL: readonly CampoPerfil[] = [
  "objetivo",
  "pesoKg",
  "alturaCm",
  "nascimento",
  "sexoCalculo",
  "atividade",
];
