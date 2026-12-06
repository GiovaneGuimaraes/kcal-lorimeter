import {
  CAMPOS_PERFIL,
  FATOR_ATIVIDADE,
  IDADE_MAX_SUGESTAO,
  IDADE_MIN_SUGESTAO,
} from "./constantes";
import { dividirMacros } from "./dividirMacros";
import { gastoDiario } from "./gastoDiario";
import { gorduraEstimada } from "./gorduraEstimada";
import { idadeEm } from "./idadeEm";
import { kcalAlvo } from "./kcalAlvo";
import { pesoReferencia } from "./pesoReferencia";
import type {
  Atividade,
  CampoPerfil,
  DataIso,
  FonteGordura,
  FormulaTmb,
  Objetivo,
  Ritmo,
  SexoCalculo,
} from "./tipos";
import { massaMagra, tmbKatchMcArdle } from "./tmbKatchMcArdle";
import { tmbMifflin } from "./tmbMifflin";
import { assertPositivo } from "./validar";

/** Perfil como vem do banco/app: qualquer campo pode estar ausente ou nulo. */
export interface PerfilEnergia {
  objetivo?: Objetivo | null | undefined;
  alturaCm?: number | null | undefined;
  nascimento?: DataIso | null | undefined;
  sexoCalculo?: SexoCalculo | null | undefined;
  atividade?: Atividade | null | undefined;
  ritmo?: Ritmo | null | undefined;
  /** % de gordura informado (3 a 60); tem prioridade sobre a silhueta. */
  gorduraPct?: number | null | undefined;
  /** Silhueta escolhida (1 a 6); vira o ponto médio da faixa do sexo. */
  tipoCorpo?: number | null | undefined;
}

export interface SugestaoMeta {
  tipo: "sugestao";
  kcal: number;
  proteinaG: number;
  carboG: number;
  gorduraG: number;
  idade: number;
  /** Sem arredondar (o app arredonda na exibição). */
  tmb: number;
  /** Sem arredondar (o app arredonda na exibição). */
  gastoDiario: number;
  fatorAtividade: number;
  ajustePct: number;
  pisoKcal: number;
  pisoAplicado: boolean;
  semDeficitSeguro: boolean;
  carboBaixo: boolean;
  pesoReferenciaKg: number;
  /** Fórmula da TMB: Katch-McArdle com % de gordura, senão Mifflin-St Jeor. */
  formulaTmb: FormulaTmb;
  /** % de gordura usado (informado ou ponto médio da silhueta); `null` sem composição. */
  gorduraPct: number | null;
  fonteGordura: FonteGordura | null;
  massaMagraKg: number | null;
}

export interface MetaFaltando {
  tipo: "faltando";
  faltando: CampoPerfil[];
}

export interface MetaIndisponivel {
  tipo: "indisponivel";
  motivo: "idade";
}

export type ResultadoSugestao = SugestaoMeta | MetaFaltando | MetaIndisponivel;

/** Nulo, indefinido ou string vazia/só espaços (ex.: nascimento "" vindo de um formulário). */
const ausente = (v: unknown): boolean =>
  v === null || v === undefined || (typeof v === "string" && v.trim() === "");

/**
 * Compõe idade → TMB → gasto → kcal-alvo → macros. A checagem de campo faltando vem antes da de
 * idade; fora de 18–100 anos completos não há sugestão (H-019).
 */
export function sugerirMeta(
  perfil: PerfilEnergia,
  pesoKg: number | null | undefined,
  hoje: DataIso,
): ResultadoSugestao {
  const valores: Record<CampoPerfil, unknown> = {
    objetivo: perfil.objetivo,
    pesoKg,
    alturaCm: perfil.alturaCm,
    nascimento: perfil.nascimento,
    sexoCalculo: perfil.sexoCalculo,
    atividade: perfil.atividade,
  };
  const faltando = CAMPOS_PERFIL.filter((campo) => ausente(valores[campo]));
  if (faltando.length > 0) return { tipo: "faltando", faltando };

  // Depois da checagem acima nenhum destes é nulo.
  const objetivo = perfil.objetivo as Objetivo;
  const alturaCm = perfil.alturaCm as number;
  const sexo = perfil.sexoCalculo as SexoCalculo;
  const atividade = perfil.atividade as Atividade;
  const peso = pesoKg as number;
  assertPositivo(peso, "Peso");
  assertPositivo(alturaCm, "Altura");

  const idade = idadeEm(perfil.nascimento as DataIso, hoje);
  if (idade < IDADE_MIN_SUGESTAO || idade > IDADE_MAX_SUGESTAO) {
    return { tipo: "indisponivel", motivo: "idade" };
  }

  const gordura = gorduraEstimada({
    gorduraPct: perfil.gorduraPct,
    tipoCorpo: perfil.tipoCorpo,
    sexo,
  });
  const magra = gordura ? massaMagra(peso, gordura.pct) : null;
  const tmb =
    magra == null ? tmbMifflin({ pesoKg: peso, alturaCm, idade, sexo }) : tmbKatchMcArdle(magra);
  const gasto = gastoDiario(tmb, atividade);
  const alvo = kcalAlvo({ gasto, tmb, objetivo, ritmo: perfil.ritmo, sexo });
  const pesoRef = pesoReferencia(peso, alturaCm);
  const macros = dividirMacros({
    kcal: alvo.kcal,
    pesoRefKg: pesoRef,
    objetivo,
    composicao: magra == null ? undefined : { massaMagraKg: magra, pesoKg: peso },
  });

  return {
    tipo: "sugestao",
    kcal: alvo.kcal,
    proteinaG: macros.proteinaG,
    carboG: macros.carboG,
    gorduraG: macros.gorduraG,
    idade,
    tmb,
    gastoDiario: gasto,
    fatorAtividade: FATOR_ATIVIDADE[atividade],
    ajustePct: alvo.ajustePct,
    pisoKcal: alvo.pisoKcal,
    pisoAplicado: alvo.pisoAplicado,
    semDeficitSeguro: alvo.semDeficitSeguro,
    carboBaixo: macros.carboBaixo,
    pesoReferenciaKg: pesoRef,
    formulaTmb: magra == null ? "mifflin" : "katch",
    gorduraPct: gordura?.pct ?? null,
    fonteGordura: gordura?.fonte ?? null,
    massaMagraKg: magra,
  };
}
