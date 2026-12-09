// Dublê do subconjunto de `expo-sqlite` (API síncrona) que o driver `drizzle-orm/expo-sqlite` e o
// spike usam, implementado sobre better-sqlite3 (SQLite real, em memória ou arquivo). Prova a
// lógica (SQL, migrações, transações, tipos) sem o módulo nativo; o que só o aparelho prova está
// no README.
import type { SQLiteDatabase } from "expo-sqlite";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const Database = require("better-sqlite3") as typeof import("better-sqlite3");

type Bind = unknown[];

class ShimStatement {
  constructor(private readonly stmt: import("better-sqlite3").Statement) {}

  private run(params: Bind, raw: boolean) {
    const s = this.stmt;
    if (s.reader) {
      s.raw(raw);
      const rows = s.all(...(params as never[])) as unknown[];
      return {
        changes: 0,
        lastInsertRowId: 0,
        getAllSync: () => rows,
        getFirstSync: () => rows[0] ?? null,
      };
    }
    const r = s.run(...(params as never[]));
    return {
      changes: r.changes,
      lastInsertRowId: Number(r.lastInsertRowid),
      getAllSync: () => [],
      getFirstSync: () => null,
    };
  }
  executeSync(params: Bind) {
    return this.run(params, false);
  }
  executeForRawResultSync(params: Bind) {
    return this.run(params, true);
  }
}

export function createShimDb(path = ":memory:"): SQLiteDatabase {
  const raw = new Database(path);
  const db = {
    execSync: (sql: string) => void raw.exec(sql),
    prepareSync: (sql: string) => new ShimStatement(raw.prepare(sql)),
    getFirstSync: (sql: string) => (raw.prepare(sql).get() as unknown) ?? null,
    getAllSync: (sql: string) => raw.prepare(sql).all() as unknown[],
    closeSync: () => void raw.close(),
  };
  return db as unknown as SQLiteDatabase;
}
