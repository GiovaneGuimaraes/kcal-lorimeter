import { readFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_FOODS } from "../../db/src/seed/default-foods";
import { localMigrations } from "../src/local-db/migrations.generated";
import { SPIKE_FOODS } from "../src/local-db/seed";

const pastaDb = path.join(__dirname, "..", "..", "db", "migrations");

describe("migrations.generated.ts", () => {
  it("espelha packages/db/migrations (rode `pnpm --filter @kcal/mobile gen:local-migrations`)", () => {
    const journal = JSON.parse(readFileSync(path.join(pastaDb, "meta", "_journal.json"), "utf8"));
    expect(localMigrations.journal).toEqual(journal);
    for (const e of journal.entries) {
      const sql = readFileSync(path.join(pastaDb, `${e.tag}.sql`), "utf8");
      const chave = `m${String(e.idx).padStart(4, "0")}`;
      expect((localMigrations.migrations as Record<string, string>)[chave]).toBe(sql);
    }
  });
});

describe("SPIKE_FOODS", () => {
  it("são cópias exatas de itens do seed real (valores e fonte)", () => {
    for (const f of SPIKE_FOODS) {
      const real = DEFAULT_FOODS.find((d) => d.nome === f.nome);
      expect(real).toBeDefined();
      expect({ ...f, apelidos: [...f.apelidos] }).toEqual({
        nome: real?.nome,
        apelidos: real?.apelidos,
        kcal100g: real?.kcal100g,
        proteina100g: real?.proteina100g,
        carbo100g: real?.carbo100g,
        gordura100g: real?.gordura100g,
        fonte: real?.fonte,
      });
    }
  });
});
