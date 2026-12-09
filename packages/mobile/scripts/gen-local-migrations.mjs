// Gera src/local-db/migrations.generated.ts a partir das migrações SQLite do @kcal/db
// (packages/db/migrations + meta/_journal.json), no formato que `drizzle-orm/expo-sqlite/migrator`
// espera: `{ journal, migrations: { m0000: "<sql>", ... } }`. O Metro não empacota .sql, então o
// SQL vai embutido em TypeScript. Rode depois de `pnpm --filter @kcal/db db:generate`:
//   pnpm --filter @kcal/mobile gen:local-migrations
// O teste test/local-db-migrations.test.ts falha se este arquivo ficar defasado.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const pastaDb = path.join(aqui, "..", "..", "db", "migrations");
const saida = path.join(aqui, "..", "src", "local-db", "migrations.generated.ts");

const journal = JSON.parse(readFileSync(path.join(pastaDb, "meta", "_journal.json"), "utf8"));
const migrations = {};
for (const entry of journal.entries) {
  const chave = `m${String(entry.idx).padStart(4, "0")}`;
  migrations[chave] = readFileSync(path.join(pastaDb, `${entry.tag}.sql`), "utf8");
}

const corpo = `// GERADO por scripts/gen-local-migrations.mjs a partir de packages/db/migrations. Não edite.
export const localMigrations = ${JSON.stringify({ journal, migrations }, null, 2)};
`;
writeFileSync(saida, corpo);
console.log(`gerado ${path.relative(process.cwd(), saida)} (${journal.entries.length} migrações)`);
