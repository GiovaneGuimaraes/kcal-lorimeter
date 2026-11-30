/** Objetivo da pessoa (mesmos valores do enum Zod do `@kcal/shared`). */
export type Objetivo = "perder" | "manter" | "ganhar" | "acompanhar";

/** Sexo usado só na constante da fórmula de Mifflin-St Jeor. */
export type SexoCalculo = "feminino" | "masculino" | "nao_informado";

/** Nível de atividade física (define o fator do gasto diário). */
export type Atividade = "sedentario" | "leve" | "moderado" | "alto" | "muito_alto";

/** Ritmo do ajuste de kcal (só faz diferença em perder/ganhar). */
export type Ritmo = "lento" | "padrao" | "rapido";

/** Campo do perfil exigido para sugerir a meta, na ordem em que é pedido. */
export type CampoPerfil =
  | "objetivo"
  | "pesoKg"
  | "alturaCm"
  | "nascimento"
  | "sexoCalculo"
  | "atividade";

/** Data no formato `YYYY-MM-DD`. */
export type DataIso = string;
