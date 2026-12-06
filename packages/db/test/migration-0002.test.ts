import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createDb, MIGRATIONS_FOLDER, userProfiles } from "../src";

// Dados inventados. Nada aqui é dado real de ninguém.

/** Copia a pasta de migrações cortando o journal nas duas primeiras entradas (0000 e 0001). */
function pastaAte0001(destino: string): string {
  const pasta = path.join(destino, "migrations-0001");
  fs.cpSync(MIGRATIONS_FOLDER, pasta, { recursive: true });
  const journalPath = path.join(pasta, "meta", "_journal.json");
  const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
    entries: { tag: string }[];
  };
  expect(journal.entries[1]?.tag).toBe("0001_profile");
  expect(journal.entries[2]?.tag).toBe("0002_composicao");
  journal.entries = journal.entries.slice(0, 2);
  fs.writeFileSync(journalPath, JSON.stringify(journal));
  return pasta;
}

describe("migração 0002_composicao — upgrade de um banco criado com 0000 e 0001", () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "kcal-db-0002-"));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("preserva o perfil existente com tipo_corpo e gordura_pct nulos e é idempotente", () => {
    const dbPath = path.join(dir, "antigo.sqlite");

    const antigo = new Database(dbPath);
    antigo.pragma("foreign_keys = ON");
    migrate(drizzle(antigo), { migrationsFolder: pastaAte0001(dir) });
    antigo
      .prepare("insert into users (id, email, nome, senha_hash, criado_em) values (?, ?, ?, ?, ?)")
      .run("u-1", "bia@exemplo.test", "Bia", "hash-fake", "2026-01-01T00:00:00.000Z");
    antigo
      .prepare(
        "insert into user_profiles (user_id, objetivo, altura_cm, sexo_calculo, atualizado_em) values (?, ?, ?, ?, ?)",
      )
      .run("u-1", "perder", 165, "feminino", "2026-01-02T00:00:00.000Z");
    antigo.close();

    const h1 = createDb({ path: dbPath });
    const [perfil] = h1.db.select().from(userProfiles).all();
    expect(perfil).toMatchObject({
      userId: "u-1",
      objetivo: "perder",
      alturaCm: 165,
      sexoCalculo: "feminino",
      tipoCorpo: null,
      gorduraPct: null,
    });
    const aplicadas = h1.sqlite.prepare("select count(*) as n from __drizzle_migrations").get() as {
      n: number;
    };
    expect(aplicadas.n).toBe(3);
    h1.close();

    const h2 = createDb({ path: dbPath });
    expect(h2.db.select().from(userProfiles).all()).toHaveLength(1);
    h2.close();
  });

  it("os CHECKs das colunas novas recusam silhueta fora de 1–6 e gordura fora de 3–60", () => {
    const h = createDb({ path: ":memory:" });
    h.sqlite
      .prepare("insert into users (id, email, nome, senha_hash, criado_em) values (?, ?, ?, ?, ?)")
      .run("u-1", "bia@exemplo.test", "Bia", "hash-fake", "2026-01-01T00:00:00.000Z");
    const inserir = (tipo: number | null, gordura: number | null) =>
      h.sqlite
        .prepare(
          "insert or replace into user_profiles (user_id, tipo_corpo, gordura_pct, atualizado_em) values (?, ?, ?, ?)",
        )
        .run("u-1", tipo, gordura, "2026-01-02T00:00:00.000Z");

    expect(() => inserir(1, 3)).not.toThrow();
    expect(() => inserir(6, 60)).not.toThrow();
    expect(() => inserir(null, null)).not.toThrow();
    expect(() => inserir(0, 12)).toThrow(/CHECK/);
    expect(() => inserir(7, 12)).toThrow(/CHECK/);
    expect(() => inserir(2, 2.9)).toThrow(/CHECK/);
    expect(() => inserir(2, 60.1)).toThrow(/CHECK/);
    h.close();
  });
});
