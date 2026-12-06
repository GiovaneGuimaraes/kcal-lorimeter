import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/** Id textual (uuid v4) gerado na aplicação. */
const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => randomUUID());

/** Momento de criação em ISO 8601 (UTC), gerado na aplicação. */
const criadoEm = () =>
  text("criado_em")
    .notNull()
    .$defaultFn(() => new Date().toISOString());

export const users = sqliteTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  nome: text("nome").notNull(),
  senhaHash: text("senha_hash").notNull(),
  criadoEm: criadoEm(),
});

export const dailyGoalOrigem = ["manual", "sugerida"] as const;

export const dailyGoals = sqliteTable(
  "daily_goals",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kcal: integer("kcal").notNull(),
    proteinaG: real("proteina_g").notNull(),
    carboG: real("carbo_g").notNull(),
    gorduraG: real("gordura_g").notNull(),
    /** Data ISO `yyyy-mm-dd` a partir da qual a meta vale. */
    vigenteDesde: text("vigente_desde").notNull(),
    /** Como a meta nasceu: digitada pela pessoa ou aceita a partir da sugestão calculada. */
    origem: text("origem", { enum: dailyGoalOrigem }).notNull().default("manual"),
  },
  (t) => [
    index("daily_goals_user_vigente_idx").on(t.userId, t.vigenteDesde),
    check("daily_goals_origem_check", sql`${t.origem} in ('manual', 'sugerida')`),
  ],
);

export const profileObjetivo = ["perder", "manter", "ganhar", "acompanhar"] as const;
export const profileSexoCalculo = ["feminino", "masculino", "nao_informado"] as const;
export const profileAtividade = ["sedentario", "leve", "moderado", "alto", "muito_alto"] as const;
export const profileRitmo = ["lento", "padrao", "rapido"] as const;

/**
 * Perfil para a sugestão de meta. Colunas anuláveis de propósito: o onboarding salva parcial a cada
 * passo. Peso atual não fica aqui (é a última linha de `weight_logs`). Dado sensível de saúde.
 */
export const userProfiles = sqliteTable(
  "user_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    objetivo: text("objetivo", { enum: profileObjetivo }),
    alturaCm: integer("altura_cm"),
    /** Data ISO `yyyy-mm-dd`. */
    nascimento: text("nascimento"),
    sexoCalculo: text("sexo_calculo", { enum: profileSexoCalculo }),
    atividade: text("atividade", { enum: profileAtividade }),
    pesoAlvoKg: real("peso_alvo_kg"),
    ritmo: text("ritmo", { enum: profileRitmo }),
    /** Silhueta escolhida (1 a 6); opcional. Dado sensível de saúde. */
    tipoCorpo: integer("tipo_corpo"),
    /** % de gordura informado (3 a 60); opcional. Dado sensível de saúde. */
    gorduraPct: real("gordura_pct"),
    /** Momento ISO 8601 em que a pessoa concluiu o onboarding. */
    onboardingConcluidoEm: text("onboarding_concluido_em"),
    /** Momento ISO 8601 em que a pessoa pulou o onboarding. */
    onboardingPuladoEm: text("onboarding_pulado_em"),
    atualizadoEm: text("atualizado_em")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    check(
      "user_profiles_objetivo_check",
      sql`${t.objetivo} is null or ${t.objetivo} in ('perder', 'manter', 'ganhar', 'acompanhar')`,
    ),
    check(
      "user_profiles_sexo_calculo_check",
      sql`${t.sexoCalculo} is null or ${t.sexoCalculo} in ('feminino', 'masculino', 'nao_informado')`,
    ),
    check(
      "user_profiles_atividade_check",
      sql`${t.atividade} is null or ${t.atividade} in ('sedentario', 'leve', 'moderado', 'alto', 'muito_alto')`,
    ),
    check(
      "user_profiles_ritmo_check",
      sql`${t.ritmo} is null or ${t.ritmo} in ('lento', 'padrao', 'rapido')`,
    ),
    check(
      "user_profiles_tipo_corpo_check",
      sql`${t.tipoCorpo} is null or ${t.tipoCorpo} between 1 and 6`,
    ),
    check(
      "user_profiles_gordura_pct_check",
      sql`${t.gorduraPct} is null or ${t.gorduraPct} between 3 and 60`,
    ),
  ],
);

/** Pesagens: uma por pessoa por dia (o core faz upsert). Dado sensível de saúde. */
export const weightLogs = sqliteTable(
  "weight_logs",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Data ISO `yyyy-mm-dd` da pesagem. */
    data: text("data").notNull(),
    pesoKg: real("peso_kg").notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex("weight_logs_user_data_unique").on(t.userId, t.data)],
);

export const foods = sqliteTable(
  "foods",
  {
    id: id(),
    /** Nulo = alimento padrão (visível para todos). */
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    nome: text("nome").notNull(),
    /** Lista de apelidos, guardada como JSON. */
    apelidos: text("apelidos", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .$defaultFn(() => []),
    kcal100g: real("kcal_100g").notNull(),
    proteina100g: real("proteina_100g").notNull(),
    carbo100g: real("carbo_100g").notNull(),
    gordura100g: real("gordura_100g").notNull(),
    porcaoPadraoG: real("porcao_padrao_g"),
    nomePorcao: text("nome_porcao"),
    /** De onde vêm os valores (ex.: "TACO 4ª ed.", "rótulo médio", "informado pela pessoa"). */
    fonte: text("fonte").notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [index("foods_user_idx").on(t.userId)],
);

export const voiceLogStatus = ["pendente", "confirmado", "descartado"] as const;

export const voiceLogs = sqliteTable(
  "voice_logs",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    transcricao: text("transcricao").notNull(),
    extracaoJson: text("extracao_json", { mode: "json" }).$type<unknown>(),
    status: text("status", { enum: voiceLogStatus }).notNull().default("pendente"),
    criadoEm: criadoEm(),
  },
  (t) => [
    index("voice_logs_user_idx").on(t.userId),
    check("voice_logs_status_check", sql`${t.status} in ('pendente', 'confirmado', 'descartado')`),
  ],
);

export const mealEntryOrigem = ["voz", "texto", "manual"] as const;

export const mealEntries = sqliteTable(
  "meal_entries",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Data ISO `yyyy-mm-dd` do dia do lançamento. */
    data: text("data").notNull(),
    refeicao: text("refeicao").notNull(),
    foodId: text("food_id")
      .notNull()
      .references(() => foods.id, { onDelete: "restrict" }),
    gramas: real("gramas").notNull(),
    // Snapshot dos macros no momento do lançamento: editar o alimento não reescreve o passado.
    kcal: real("kcal").notNull(),
    proteinaG: real("proteina_g").notNull(),
    carboG: real("carbo_g").notNull(),
    gorduraG: real("gordura_g").notNull(),
    origem: text("origem", { enum: mealEntryOrigem }).notNull(),
    voiceLogId: text("voice_log_id").references(() => voiceLogs.id, { onDelete: "set null" }),
    criadoEm: criadoEm(),
  },
  (t) => [
    index("meal_entries_user_data_idx").on(t.userId, t.data),
    check("meal_entries_origem_check", sql`${t.origem} in ('voz', 'texto', 'manual')`),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type DailyGoal = typeof dailyGoals.$inferSelect;
export type NewDailyGoal = typeof dailyGoals.$inferInsert;
export type DailyGoalOrigem = (typeof dailyGoalOrigem)[number];
export type UserProfile = typeof userProfiles.$inferSelect;
export type NewUserProfile = typeof userProfiles.$inferInsert;
export type ProfileObjetivo = (typeof profileObjetivo)[number];
export type ProfileSexoCalculo = (typeof profileSexoCalculo)[number];
export type ProfileAtividade = (typeof profileAtividade)[number];
export type ProfileRitmo = (typeof profileRitmo)[number];
export type WeightLog = typeof weightLogs.$inferSelect;
export type NewWeightLog = typeof weightLogs.$inferInsert;
export type Food = typeof foods.$inferSelect;
export type NewFood = typeof foods.$inferInsert;
export type VoiceLog = typeof voiceLogs.$inferSelect;
export type NewVoiceLog = typeof voiceLogs.$inferInsert;
export type VoiceLogStatus = (typeof voiceLogStatus)[number];
export type MealEntry = typeof mealEntries.$inferSelect;
export type NewMealEntry = typeof mealEntries.$inferInsert;
export type MealEntryOrigem = (typeof mealEntryOrigem)[number];
