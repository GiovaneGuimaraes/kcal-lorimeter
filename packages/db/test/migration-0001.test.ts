import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import {
  createDb,
  type DbHandle,
  dailyGoals,
  MIGRATIONS_FOLDER,
  userProfiles,
  users,
  weightLogs,
} from "../src";

// Dados inventados. Nada aqui é dado real de ninguém.

function tabelas(sqlite: Database.Database): string[] {
  return sqlite
    .prepare("select name from sqlite_master where type = 'table' order by name")
    .all()
    .map((r) => (r as { name: string }).name);
}

/** Copia a pasta de migrações cortando o journal na primeira entrada (só a 0000). */
function pastaSo0000(destino: string): string {
  const pasta = path.join(destino, "migrations-0000");
  fs.cpSync(MIGRATIONS_FOLDER, pasta, { recursive: true });
  const journalPath = path.join(pasta, "meta", "_journal.json");
  const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
    entries: { tag: string }[];
  };
  expect(journal.entries[0]?.tag).toBe("0000_init");
  journal.entries = journal.entries.slice(0, 1);
  fs.writeFileSync(journalPath, JSON.stringify(journal));
  return pasta;
}

describe("migração 0001_profile — upgrade de um banco criado só com a 0000", () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "kcal-db-0001-"));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("preserva a meta antiga com origem='manual', cria as tabelas novas e é idempotente", () => {
    const dbPath = path.join(dir, "antigo.sqlite");

    // 1. Banco "de quem já usa o app": só a 0000, com um usuário e uma meta.
    const antigo = new Database(dbPath);
    antigo.pragma("foreign_keys = ON");
    migrate(drizzle(antigo), { migrationsFolder: pastaSo0000(dir) });
    expect(tabelas(antigo)).not.toContain("user_profiles");
    const aplicadas0 = antigo.prepare("select count(*) as n from __drizzle_migrations").get() as {
      n: number;
    };
    expect(aplicadas0.n).toBe(1);
    antigo
      .prepare("insert into users (id, email, nome, senha_hash, criado_em) values (?, ?, ?, ?, ?)")
      .run("u-1", "bia@exemplo.test", "Bia", "hash-fake", "2026-01-01T00:00:00.000Z");
    antigo
      .prepare(
        "insert into daily_goals (id, user_id, kcal, proteina_g, carbo_g, gordura_g, vigente_desde) values (?, ?, ?, ?, ?, ?, ?)",
      )
      .run("g-1", "u-1", 2000, 120, 230, 60, "2026-01-01");
    antigo.close();

    // 2. Abre com todas as migrações.
    const h1 = createDb({ path: dbPath });
    expect(tabelas(h1.sqlite)).toEqual(expect.arrayContaining(["user_profiles", "weight_logs"]));
    const metas = h1.db.select().from(dailyGoals).all();
    expect(metas).toEqual([
      {
        id: "g-1",
        userId: "u-1",
        kcal: 2000,
        proteinaG: 120,
        carboG: 230,
        gorduraG: 60,
        vigenteDesde: "2026-01-01",
        origem: "manual",
      },
    ]);
    const indices = h1.sqlite
      .prepare("select name from sqlite_master where type = 'index'")
      .all()
      .map((r) => (r as { name: string }).name);
    expect(indices).toEqual(
      expect.arrayContaining(["daily_goals_user_vigente_idx", "weight_logs_user_data_unique"]),
    );
    // A migração não preenche perfil de ninguém (H-020).
    expect(h1.db.select().from(userProfiles).all()).toEqual([]);
    const aplicadas = h1.sqlite.prepare("select count(*) as n from __drizzle_migrations").get() as {
      n: number;
    };
    expect(aplicadas.n).toBe(2);
    h1.close();

    // 3. Abre de novo: sem erro e sem duplicar nada.
    const h2 = createDb({ path: dbPath });
    expect(h2.db.select().from(dailyGoals).all()).toHaveLength(1);
    expect(h2.db.select().from(users).all()).toHaveLength(1);
    const aplicadas2 = h2.sqlite
      .prepare("select count(*) as n from __drizzle_migrations")
      .get() as {
      n: number;
    };
    expect(aplicadas2.n).toBe(2);
    h2.close();
  });
});

describe("schema 0001 — restrições", () => {
  let handle: DbHandle;
  let ana: string;
  let beto: string;

  beforeEach(() => {
    handle = createDb({ path: ":memory:" });
    const inseridos = handle.db
      .insert(users)
      .values([
        { email: "ana@exemplo.test", nome: "Ana", senhaHash: "hash-fake" },
        { email: "beto@exemplo.test", nome: "Beto", senhaHash: "hash-fake" },
      ])
      .returning()
      .all();
    ana = inseridos[0]?.id ?? "";
    beto = inseridos[1]?.id ?? "";
  });

  afterEach(() => {
    handle.close();
  });

  const insertPerfilCru = (coluna: string, valor: string | null) =>
    handle.sqlite
      .prepare(`insert into user_profiles (user_id, ${coluna}, atualizado_em) values (?, ?, ?)`)
      .run(ana, valor, "2026-01-01T00:00:00.000Z");

  it("perfil aceita todas as colunas nulas (salvar parcial)", () => {
    handle.db.insert(userProfiles).values({ userId: ana }).run();
    const [p] = handle.db.select().from(userProfiles).all();
    expect(p).toMatchObject({
      userId: ana,
      objetivo: null,
      alturaCm: null,
      nascimento: null,
      sexoCalculo: null,
      atividade: null,
      pesoAlvoKg: null,
      ritmo: null,
      onboardingConcluidoEm: null,
      onboardingPuladoEm: null,
    });
    expect(p?.atualizadoEm).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it.each([
    ["objetivo", "perder"],
    ["sexo_calculo", "nao_informado"],
    ["atividade", "muito_alto"],
    ["ritmo", "padrao"],
  ])("CHECK de %s aceita valor válido e NULL", (coluna, valido) => {
    expect(() => insertPerfilCru(coluna, valido)).not.toThrow();
    handle.sqlite.prepare("delete from user_profiles").run();
    expect(() => insertPerfilCru(coluna, null)).not.toThrow();
  });

  it.each([
    ["objetivo", "emagrecer"],
    ["sexo_calculo", "outro"],
    ["atividade", "atleta"],
    ["ritmo", "turbo"],
  ])("CHECK de %s recusa enum inválido", (coluna, invalido) => {
    expect(() => insertPerfilCru(coluna, invalido)).toThrow(/CHECK constraint failed/);
  });

  it("perfil é um por pessoa (PK em user_id)", () => {
    handle.db.insert(userProfiles).values({ userId: ana }).run();
    expect(() => handle.db.insert(userProfiles).values({ userId: ana }).run()).toThrow(/UNIQUE/);
  });

  it("uma pesagem por pessoa por dia; outra pessoa ou outro dia pode", () => {
    handle.db.insert(weightLogs).values({ userId: ana, data: "2026-03-01", pesoKg: 70.5 }).run();
    expect(() =>
      handle.db.insert(weightLogs).values({ userId: ana, data: "2026-03-01", pesoKg: 71 }).run(),
    ).toThrow(/UNIQUE/);
    handle.db.insert(weightLogs).values({ userId: beto, data: "2026-03-01", pesoKg: 80 }).run();
    handle.db.insert(weightLogs).values({ userId: ana, data: "2026-03-02", pesoKg: 70.2 }).run();
    expect(handle.db.select().from(weightLogs).all()).toHaveLength(3);
  });

  it("apagar o usuário apaga perfil e pesagens (cascade), sem tocar nos da outra pessoa", () => {
    handle.db
      .insert(userProfiles)
      .values([{ userId: ana }, { userId: beto }])
      .run();
    handle.db
      .insert(weightLogs)
      .values([
        { userId: ana, data: "2026-03-01", pesoKg: 70.5 },
        { userId: beto, data: "2026-03-01", pesoKg: 80 },
      ])
      .run();
    handle.db.delete(users).where(eq(users.id, ana)).run();
    expect(
      handle.db
        .select()
        .from(userProfiles)
        .all()
        .map((p) => p.userId),
    ).toEqual([beto]);
    expect(
      handle.db
        .select()
        .from(weightLogs)
        .all()
        .map((w) => w.userId),
    ).toEqual([beto]);
  });

  it("meta sem origem informada nasce 'manual'; 'sugerida' é aceita; outro valor falha", () => {
    const base = { kcal: 2000, proteinaG: 120, carboG: 230, gorduraG: 60 };
    const [m] = handle.db
      .insert(dailyGoals)
      .values({ ...base, userId: ana, vigenteDesde: "2026-01-01" })
      .returning()
      .all();
    expect(m?.origem).toBe("manual");
    const [s] = handle.db
      .insert(dailyGoals)
      .values({ ...base, userId: ana, vigenteDesde: "2026-02-01", origem: "sugerida" })
      .returning()
      .all();
    expect(s?.origem).toBe("sugerida");
    expect(() =>
      handle.sqlite
        .prepare(
          "insert into daily_goals (id, user_id, kcal, proteina_g, carbo_g, gordura_g, vigente_desde, origem) values (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run("g-x", ana, 2000, 120, 230, 60, "2026-03-01", "x"),
    ).toThrow(/CHECK constraint failed/);
  });
});
