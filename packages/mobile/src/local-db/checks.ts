import { macrosForGrams, sumMacros } from "@kcal/nutrition-core";
import { and, asc, eq, sql } from "drizzle-orm";
import type { SQLiteDatabase } from "expo-sqlite";
import { type LocalDbHandle, setupLocalDb } from "./open-db";
import { foods, mealEntries, users, voiceLogs } from "./schema";
import { SPIKE_FOODS, seedSpikeFoods } from "./seed";
import { newId, UUID_V4 } from "./uuid";

export interface CheckResult {
  nome: string;
  ok: boolean;
  /** Resumo do que foi observado (OK) ou mensagem de erro (FALHOU). */
  detalhe: string;
}

export interface CheckDeps {
  /** `openDatabaseSync(nome)` do expo-sqlite (no teste: um dublê sobre better-sqlite3). */
  open(nome: string): SQLiteDatabase;
  /** `deleteDatabaseSync(nome)`; o banco precisa estar fechado. */
  remove(nome: string): void;
}

export const DIAGNOSTIC_DB = "diagnostico-t1.db";
const DIA = "2026-01-15";
const TABELAS_ESPERADAS = [
  "users",
  "foods",
  "meal_entries",
  "voice_logs",
  "daily_goals",
  "user_profiles",
  "weight_logs",
];

function mensagem(e: unknown): string {
  return e instanceof Error ? `${e.name}: ${e.message}` : String(e);
}

function esperar(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
}

/** Roda `fn` e espera que lance; devolve a mensagem do erro lançado. */
function deveLancar(fn: () => unknown, oQue: string): string {
  try {
    fn();
  } catch (e) {
    return mensagem(e);
  }
  throw new Error(`${oQue}: não lançou erro`);
}

/**
 * Provas do spike T1: Drizzle SÍNCRONO sobre expo-sqlite (migrações, seed, insert/select,
 * transações) imitando `createEntry`/`getDaySummary` do entries-core, mais o que o Hermes precisa
 * ter (`normalize('NFD')`, `localeCompare('pt-BR')`, uuid). Cada verificação é isolada: uma falha
 * não impede as seguintes.
 */
export async function runChecks(deps: CheckDeps): Promise<CheckResult[]> {
  const resultados: CheckResult[] = [];
  let client: SQLiteDatabase | null = null;
  let h: LocalDbHandle | null = null;
  const userId = newId();

  const passo = async (nome: string, fn: () => string | Promise<string>) => {
    try {
      resultados.push({ nome, ok: true, detalhe: await fn() });
    } catch (e) {
      resultados.push({ nome, ok: false, detalhe: mensagem(e) });
    }
  };
  const handle = (): LocalDbHandle => {
    if (!h) throw new Error("banco não abriu (veja a verificação anterior)");
    return h;
  };

  await passo("abrir o banco (openDatabaseSync)", () => {
    try {
      deps.remove(DIAGNOSTIC_DB);
    } catch {
      // não existia
    }
    client = deps.open(DIAGNOSTIC_DB);
    const v = client.getFirstSync<{ v: string }>("select sqlite_version() as v");
    return `SQLite ${v?.v ?? "?"}`;
  });

  await passo("migrações do @kcal/db aplicadas do zero", async () => {
    if (!client) throw new Error("banco não abriu");
    h = await setupLocalDb(client);
    const tabelas = h.client
      .getAllSync<{ name: string }>("select name from sqlite_master where type = 'table'")
      .map((t) => t.name);
    const faltando = TABELAS_ESPERADAS.filter((t) => !tabelas.includes(t));
    esperar(faltando.length === 0, `tabelas ausentes: ${faltando.join(", ")}`);
    const n = h.client.getFirstSync<{ n: number }>(
      "select count(*) as n from __drizzle_migrations",
    )?.n;
    return `${TABELAS_ESPERADAS.length} tabelas; ${n} migrações registradas`;
  });

  await passo("migrar de novo não repete nada (idempotente)", async () => {
    const { client: c } = handle();
    const antes = c.getFirstSync<{ n: number }>("select count(*) as n from __drizzle_migrations");
    await setupLocalDb(c);
    const depois = c.getFirstSync<{ n: number }>("select count(*) as n from __drizzle_migrations");
    esperar(antes?.n === depois?.n, `registros ${antes?.n} → ${depois?.n}`);
    return `continua com ${depois?.n}`;
  });

  await passo("PRAGMA foreign_keys = ON", () => {
    const r = handle().client.getFirstSync<{ foreign_keys: number }>("PRAGMA foreign_keys");
    esperar(r?.foreign_keys === 1, `foreign_keys = ${r?.foreign_keys}`);
    return "ligado";
  });

  await passo("seed de alimentos em transação síncrona, idempotente", () => {
    const { db } = handle();
    const a = seedSpikeFoods(db);
    esperar(a.inserted === SPIKE_FOODS.length, `1ª passada inseriu ${a.inserted}`);
    const b = seedSpikeFoods(db);
    esperar(
      b.inserted === 0 && b.skipped === SPIKE_FOODS.length,
      `2ª passada inseriu ${b.inserted}`,
    );
    return `1ª: +${a.inserted}; 2ª: +${b.inserted} (${b.skipped} já existiam)`;
  });

  await passo("insert … returning .get() e select .all() síncronos (+ JSON, uuid)", () => {
    const { db } = handle();
    const u = db
      .insert(users)
      .values({ id: userId, email: "local@kcal.invalid", nome: "Local", senhaHash: "-" })
      .returning()
      .get();
    esperar(UUID_V4.test(u.id), `id fora do formato uuid: ${u.id}`);
    esperar(!Number.isNaN(Date.parse(u.criadoEm)), `criadoEm inválido: ${u.criadoEm}`);
    const arroz = db.select().from(foods).where(eq(foods.nome, "Arroz branco cozido")).get();
    if (!arroz) throw new Error("arroz não encontrado");
    esperar(
      Array.isArray(arroz.apelidos) && arroz.apelidos.includes("arroz"),
      `apelidos: ${JSON.stringify(arroz.apelidos)}`,
    );
    const todos = db.select().from(foods).all();
    return `usuário ${u.id.slice(0, 8)}…; ${todos.length} alimentos; apelidos JSON ok`;
  });

  // Imita createEntry: tx com insert + update…returning (confirma o voice_log) + insert…returning.
  const criarEntrada = (db: LocalDbHandle["db"], nomeAlimento: string, gramas: number) => {
    const food = db.select().from(foods).where(eq(foods.nome, nomeAlimento)).get();
    if (!food) throw new Error(`alimento ausente: ${nomeAlimento}`);
    const m = macrosForGrams(
      {
        kcal: food.kcal100g,
        proteinaG: food.proteina100g,
        carboG: food.carbo100g,
        gorduraG: food.gordura100g,
      },
      gramas,
    );
    return db.transaction((tx) => {
      const log = tx
        .insert(voiceLogs)
        .values({ userId, transcricao: "comi arroz" })
        .returning({ id: voiceLogs.id })
        .get();
      const confirmado = tx
        .update(voiceLogs)
        .set({ status: "confirmado" })
        .where(and(eq(voiceLogs.id, log.id), eq(voiceLogs.userId, userId)))
        .returning({ id: voiceLogs.id })
        .get();
      if (!confirmado) throw new Error("update … returning não devolveu a linha");
      return tx
        .insert(mealEntries)
        .values({
          userId,
          data: DIA,
          refeicao: "almoco",
          foodId: food.id,
          gramas,
          kcal: m.kcal,
          proteinaG: m.proteinaG,
          carboG: m.carboG,
          gorduraG: m.gorduraG,
          origem: "voz",
          voiceLogId: log.id,
        })
        .returning()
        .get();
    });
  };

  await passo("createEntry: transação com 3 escritas e returning", () => {
    const e = criarEntrada(handle().db, "Arroz branco cozido", 150);
    esperar(Math.abs(e.kcal - 192) < 1e-9, `kcal ${e.kcal} (esperado 192)`);
    return `entrada ${e.id.slice(0, 8)}…: ${e.kcal} kcal, voice_log ${e.voiceLogId?.slice(0, 8)}…`;
  });

  await passo("getDaySummary: join + ordem por rowid + soma", () => {
    const { db } = handle();
    criarEntrada(db, "Banana prata", 100);
    const linhas = db
      .select({ entry: mealEntries, foodNome: foods.nome })
      .from(mealEntries)
      .innerJoin(foods, eq(foods.id, mealEntries.foodId))
      .where(and(eq(mealEntries.userId, userId), eq(mealEntries.data, DIA)))
      .orderBy(asc(mealEntries.criadoEm), sql`"meal_entries"."rowid"`)
      .all();
    esperar(linhas.length === 2, `${linhas.length} linhas (esperado 2)`);
    esperar(
      linhas[0]?.foodNome === "Arroz branco cozido",
      `ordem: ${linhas.map((l) => l.foodNome)}`,
    );
    const total = sumMacros(linhas.map((l) => l.entry));
    esperar(Math.abs(total.kcal - 290) < 1e-9, `total ${total.kcal} kcal (esperado 290)`);
    return `${linhas.length} linhas, ${total.kcal} kcal`;
  });

  await passo("rollback quando a transação lança", () => {
    const { db } = handle();
    const erro = deveLancar(
      () =>
        db.transaction((tx) => {
          tx.insert(voiceLogs).values({ userId, transcricao: "vai desfazer" }).run();
          throw new Error("falha proposital");
        }),
      "transação",
    );
    esperar(erro.includes("falha proposital"), `erro inesperado: ${erro}`);
    const logs = db.select().from(voiceLogs).where(eq(voiceLogs.transcricao, "vai desfazer")).all();
    esperar(logs.length === 0, "insert não foi desfeito");
    return "insert desfeito e erro propagado";
  });

  await passo("transação aninhada (savepoint) desfaz só a interna", () => {
    const { db } = handle();
    db.transaction((tx) => {
      tx.insert(voiceLogs).values({ userId, transcricao: "externa" }).run();
      try {
        tx.transaction((tx2) => {
          tx2.insert(voiceLogs).values({ userId, transcricao: "interna" }).run();
          throw new Error("desfaz interna");
        });
      } catch {
        // esperado
      }
    });
    const nomes = db
      .select({ t: voiceLogs.transcricao })
      .from(voiceLogs)
      .all()
      .map((r) => r.t);
    esperar(nomes.includes("externa") && !nomes.includes("interna"), `logs: ${nomes}`);
    return "externa gravada, interna desfeita";
  });

  await passo("CHECK e FOREIGN KEY do SQLite rejeitam dado inválido", () => {
    const { db } = handle();
    const food = db.select().from(foods).get();
    if (!food) throw new Error("sem alimento");
    const base = {
      userId,
      data: DIA,
      refeicao: "lanche",
      gramas: 1,
      kcal: 1,
      proteinaG: 0,
      carboG: 0,
      gorduraG: 0,
    };
    const check = deveLancar(
      () =>
        db
          .insert(mealEntries)
          // biome-ignore lint/suspicious/noExplicitAny: valor inválido de propósito, fora do enum
          .values({ ...base, foodId: food.id, origem: "invalido" as any })
          .run(),
      "CHECK",
    );
    const fk = deveLancar(
      () =>
        db
          .insert(mealEntries)
          .values({ ...base, foodId: newId(), origem: "manual" })
          .run(),
      "FOREIGN KEY",
    );
    return `CHECK: ${check.slice(0, 60)} | FK: ${fk.slice(0, 60)}`;
  });

  await passo("fechar e reabrir o arquivo mantém os dados", async () => {
    handle().client.closeSync();
    h = null;
    client = deps.open(DIAGNOSTIC_DB);
    h = await setupLocalDb(client);
    const n = h.db.select().from(foods).all().length;
    const e = h.db.select().from(mealEntries).all().length;
    esperar(n === SPIKE_FOODS.length && e === 2, `${n} alimentos, ${e} lançamentos`);
    return `${n} alimentos, ${e} lançamentos`;
  });

  await passo("String.normalize('NFD') + remoção de acentos", () => {
    const entrada = "Açaí com pão de queijo, maçã e feijão";
    const nfd = entrada.normalize("NFD");
    esperar(nfd.length > entrada.length, "normalize('NFD') não decompôs os acentos");
    const faixa = nfd.replace(/[̀-ͯ]/g, ""); // o que o normalizeFoodText usa
    esperar(faixa === "Acai com pao de queijo, maca e feijao", `resultado: ${faixa}`);
    return faixa;
  });

  await passo("localeCompare('pt-BR') e Intl", () => {
    const lista = ["zebu", "ábaco", "abelha", "Água", "casa", "çedilha"];
    const ordenada = [...lista].sort((a, b) => a.localeCompare(b, "pt-BR"));
    const esperado = ["ábaco", "abelha", "Água", "casa", "çedilha", "zebu"];
    esperar(
      JSON.stringify(ordenada) === JSON.stringify(esperado),
      `ordem: ${ordenada.join(" < ")} (esperado ${esperado.join(" < ")})`,
    );
    return `${ordenada.join(" < ")}; ${typeof Intl === "object" ? "Intl presente" : "SEM Intl"}`;
  });

  await passo("uuid v4 (expo-crypto) e crypto.randomUUID global", () => {
    const ids = new Set(Array.from({ length: 50 }, () => newId()));
    esperar(ids.size === 50, "uuids repetidos");
    for (const i of ids) esperar(UUID_V4.test(i), `formato inválido: ${i}`);
    const g = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
    const global = typeof g?.randomUUID === "function" ? "existe" : "não existe";
    return `50 únicos; crypto.randomUUID global ${global}`;
  });

  try {
    (h as LocalDbHandle | null)?.client.closeSync();
    deps.remove(DIAGNOSTIC_DB);
  } catch {
    // limpeza best-effort
  }
  return resultados;
}
