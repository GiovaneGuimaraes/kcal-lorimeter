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

/** Percentual de gordura aceito (informado pela pessoa), inclusivo. */
export const GORDURA_PCT_MIN = 3;
export const GORDURA_PCT_MAX = 60;

/**
 * Faixas de % de gordura de cada silhueta (1 a 6), por sexo. Referência: categorias de composição
 * corporal do American Council on Exercise (ACE) — masculino: atleta 6–13, fitness 14–17, médio
 * 18–24, acima 25+; feminino: atleta 14–20, fitness 21–24, médio 25–31, acima 32+ — subdivididas em
 * 6 degraus de ~4 a 6 pontos e estendidas até 36% (M) e 44% (F). É uma **estimativa visual**, não uma
 * medida. `nao_informado` usa a média das duas.
 */
export const FAIXAS_GORDURA_PCT: Readonly<
  Record<SexoCalculo, readonly (readonly [number, number])[]>
> = {
  masculino: [
    [6, 10],
    [10, 14],
    [14, 18],
    [18, 24],
    [24, 30],
    [30, 36],
  ],
  feminino: [
    [14, 18],
    [18, 22],
    [22, 26],
    [26, 32],
    [32, 38],
    [38, 44],
  ],
  nao_informado: [
    [10, 14],
    [14, 18],
    [18, 22],
    [22, 28],
    [28, 34],
    [34, 40],
  ],
};

/**
 * Proteína por kg de massa magra (quando o % de gordura é conhecido): equivale ao g/kg do peso de
 * referência dividido por ~0,82 (perder/ganhar) e ~0,8 (manter/acompanhar), a fração magra típica.
 */
export const PROTEINA_G_POR_KG_MAGRA: Readonly<Record<Objetivo, number>> = {
  perder: 2.2,
  ganhar: 2.2,
  manter: 2,
  acompanhar: 2,
};

/** Teto de segurança da proteína com massa magra conhecida, em g por kg do peso total. */
export const PROTEINA_TETO_G_POR_KG_TOTAL = 2;

/** Katch-McArdle: TMB = 370 + 21,6 × massa magra (kg). */
export const KATCH_BASE = 370;
export const KATCH_POR_KG_MAGRO = 21.6;
