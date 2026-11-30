import type { Db } from "@kcal/db";
import { AuthResponseSchema, GoalDtoSchema, SugestaoMetaDtoSchema } from "@kcal/shared";
import { createApp } from "../src/app";
import { ANA, makeTestApp, postJson, TEST_SECRET, type TestApp } from "./helpers";

const BETO = { email: "beto@exemplo.com", nome: "Beto Teste", senha: "senha-do-beto-123" };
const META = { kcal: 2000, proteinaG: 120, carboG: 220, gorduraG: 60 };

const iso = (d: Date) => d.toISOString().slice(0, 10);
/** Data UTC `dias` a partir de hoje. */
const emDias = (dias: number) => iso(new Date(Date.now() + dias * 86_400_000));
/** Nascimento de quem faz 18 anos amanhã (UTC). */
function nascimentoFaz18Amanha(): string {
  const a = new Date(`${emDias(1)}T00:00:00Z`);
  a.setUTCFullYear(a.getUTCFullYear() - 18);
  return iso(a);
}

describe("GET /goals/suggestion e origem de /goals", () => {
  let t: TestApp;
  let ana: string;
  let beto: string;

  async function registrar(p: typeof ANA): Promise<string> {
    const res = await postJson(t.app, "/auth/register", p);
    return AuthResponseSchema.parse(await res.json()).token;
  }
  const req = (tk: string | null, method: string, path: string, body?: unknown) =>
    t.app.request(path, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(tk ? { Authorization: `Bearer ${tk}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  async function montarPerfil(tk: string, nascimento: string, comPeso = true) {
    const p = await req(tk, "PATCH", "/profile", {
      objetivo: "perder",
      alturaCm: 170,
      nascimento,
      sexoCalculo: "feminino",
      atividade: "leve",
    });
    expect(p.status).toBe(200);
    if (comPeso)
      expect((await req(tk, "POST", "/profile/weights", { pesoKg: 75 })).status).toBe(200);
  }

  beforeEach(async () => {
    t = makeTestApp();
    ana = await registrar(ANA);
    beto = await registrar(BETO);
  });
  afterEach(() => t.handle.close());

  it("sem token → 401", async () => {
    expect((await req(null, "GET", "/goals/suggestion")).status).toBe(401);
  });

  it("200 com perfil e pesagem completos; não grava meta", async () => {
    await montarPerfil(ana, "1990-05-10");
    const res = await req(ana, "GET", "/goals/suggestion");
    expect(res.status).toBe(200);
    const s = SugestaoMetaDtoSchema.parse(await res.json());
    expect(s.kcal).toBeGreaterThan(0);
    expect((await req(ana, "GET", "/goals")).status).toBe(404);
  });

  it("409 com faltando quando o perfil está vazio ou sem pesagem", async () => {
    const vazio = await req(ana, "GET", "/goals/suggestion");
    expect(vazio.status).toBe(409);
    const corpo = (await vazio.json()) as { erro: string; faltando: string[] };
    expect(corpo.faltando).toEqual(expect.arrayContaining(["pesoKg", "alturaCm", "nascimento"]));

    await montarPerfil(beto, "1990-05-10", false);
    const semPeso = await req(beto, "GET", "/goals/suggestion");
    expect(semPeso.status).toBe(409);
    expect(((await semPeso.json()) as { faltando: string[] }).faltando).toEqual(["pesoKg"]);
  });

  it("422 para idade fora de 18–100", async () => {
    await montarPerfil(ana, "2010-01-01"); // 13+ vale no perfil, mas < 18 na sugestão
    const res = await req(ana, "GET", "/goals/suggestion");
    expect(res.status).toBe(422);
    expect(await res.json()).toHaveProperty("erro");
  });

  it("a data da query entra no cálculo da idade (18 anos amanhã)", async () => {
    await montarPerfil(ana, nascimentoFaz18Amanha());
    expect((await req(ana, "GET", `/goals/suggestion?data=${emDias(0)}`)).status).toBe(422);
    const amanha = await req(ana, "GET", `/goals/suggestion?data=${emDias(1)}`);
    expect(amanha.status).toBe(200);
    expect(SugestaoMetaDtoSchema.parse(await amanha.json()).idade).toBe(18);
  });

  it("400 para data inválida", async () => {
    await montarPerfil(ana, "1990-05-10");
    expect((await req(ana, "GET", "/goals/suggestion?data=2026-02-30")).status).toBe(400);
    expect((await req(ana, "GET", "/goals/suggestion?data=ontem")).status).toBe(400);
  });

  it("isolamento: B não recebe sugestão a partir do perfil de A", async () => {
    await montarPerfil(ana, "1990-05-10");
    expect((await req(ana, "GET", "/goals/suggestion")).status).toBe(200);
    expect((await req(beto, "GET", "/goals/suggestion")).status).toBe(409);
  });

  it("PUT sem origem → manual; com sugerida → sugerida, e GET devolve", async () => {
    const manual = GoalDtoSchema.parse(
      await (await req(ana, "PUT", "/goals", { ...META, vigenteDesde: "2026-01-01" })).json(),
    );
    expect(manual.origem).toBe("manual");

    const sug = await req(ana, "PUT", "/goals", {
      ...META,
      vigenteDesde: "2026-02-01",
      origem: "sugerida",
    });
    expect(GoalDtoSchema.parse(await sug.json()).origem).toBe("sugerida");

    const got = GoalDtoSchema.parse(await (await req(ana, "GET", "/goals?data=2026-02-15")).json());
    expect(got.origem).toBe("sugerida");
    const antes = GoalDtoSchema.parse(
      await (await req(ana, "GET", "/goals?data=2026-01-15")).json(),
    );
    expect(antes.origem).toBe("manual");

    expect((await req(ana, "PUT", "/goals", { ...META, origem: "outra" })).status).toBe(400);
  });
});

describe("log de erro de /goals/suggestion sem dado de saúde", () => {
  afterEach(() => jest.restoreAllMocks());

  it("falha interna não loga o perfil", async () => {
    const t = makeTestApp();
    const token = AuthResponseSchema.parse(
      await (await postJson(t.app, "/auth/register", ANA)).json(),
    ).token;
    t.handle.close();

    const db = {
      select: () => {
        throw new Error("falha com alturaCm=173 pesoKg=61.7 nascimento=1990-05-10");
      },
    } as unknown as Db;
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => {}),
    );
    const app = createApp({ db, jwtSecret: TEST_SECRET });
    const res = await app.request("/goals/suggestion?data=2026-06-01", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(500);
    const logado = spies
      .flatMap((s) => s.mock.calls.map((c) => c.map(String).join(" ")))
      .join("\n");
    expect(logado).toContain("erro 500");
    for (const dado of ["173", "61.7", "1990-05-10", "2026-06-01"])
      expect(logado).not.toContain(dado);
  });
});
