// Subconjunto do schema do @kcal/db só para o spike (T1). O `schema.ts` real importa `node:crypto`
// (`randomUUID`), que não existe no Metro/Hermes; separá-lo é o T2. Colunas e checks espelham o
// SQL das migrações — o teste de migrações aplica o SQL real e estas tabelas rodam em cima dele.
import { sql } from "drizzle-orm";
import { check, index, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { newId } from "./uuid";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => newId());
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

export const foods = sqliteTable(
  "foods",
  {
    id: id(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    nome: text("nome").notNull(),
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
    fonte: text("fonte").notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [index("foods_user_idx").on(t.userId)],
);

export const voiceLogs = sqliteTable(
  "voice_logs",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    transcricao: text("transcricao").notNull(),
    extracaoJson: text("extracao_json", { mode: "json" }).$type<unknown>(),
    status: text("status", { enum: ["pendente", "confirmado", "descartado"] })
      .notNull()
      .default("pendente"),
    criadoEm: criadoEm(),
  },
  (t) => [
    check("voice_logs_status_check", sql`${t.status} in ('pendente', 'confirmado', 'descartado')`),
  ],
);

export const mealEntries = sqliteTable(
  "meal_entries",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    data: text("data").notNull(),
    refeicao: text("refeicao").notNull(),
    foodId: text("food_id")
      .notNull()
      .references(() => foods.id, { onDelete: "restrict" }),
    gramas: real("gramas").notNull(),
    kcal: real("kcal").notNull(),
    proteinaG: real("proteina_g").notNull(),
    carboG: real("carbo_g").notNull(),
    gorduraG: real("gordura_g").notNull(),
    origem: text("origem", { enum: ["voz", "texto", "manual"] }).notNull(),
    voiceLogId: text("voice_log_id").references(() => voiceLogs.id, { onDelete: "set null" }),
    criadoEm: criadoEm(),
  },
  (t) => [
    index("meal_entries_user_data_idx").on(t.userId, t.data),
    check("meal_entries_origem_check", sql`${t.origem} in ('voz', 'texto', 'manual')`),
  ],
);
