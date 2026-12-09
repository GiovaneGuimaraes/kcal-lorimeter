import { drizzle, type ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import type { SQLiteDatabase } from "expo-sqlite";
import { localMigrations } from "./migrations.generated";
import * as schema from "./schema";

export type LocalDb = ExpoSQLiteDatabase<typeof schema>;

export interface LocalDbHandle {
  db: LocalDb;
  client: SQLiteDatabase;
}

/**
 * Envolve um cliente expo-sqlite (já aberto) com Drizzle síncrono: foreign keys ligadas (por
 * conexão, como no `createDb` do @kcal/db), WAL e migrações do @kcal/db aplicadas.
 * `migrate` do driver expo é `async` por assinatura, mas o corpo é síncrono (o dialeto é
 * `SQLiteSyncDialect`): ele conclui antes de devolver a promise, e os erros viram rejeição.
 */
export async function setupLocalDb(client: SQLiteDatabase): Promise<LocalDbHandle> {
  client.execSync("PRAGMA foreign_keys = ON;");
  client.execSync("PRAGMA journal_mode = WAL;");
  const db = drizzle(client, { schema });
  await migrate(db, localMigrations);
  return { db, client };
}
