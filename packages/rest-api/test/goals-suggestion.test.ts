import type { Db } from "@kcal/db";
import { AuthResponseSchema, GoalDtoSchema, SugestaoMetaDtoSchema } from "@kcal/shared";
import { createApp } from "../src/app";
import { ANA, makeTestApp, postJson, TEST_SECRET, type TestApp } from "./helpers";

const BETO = { email: "beto@exemplo.com", nome: "Beto Teste", senha: "senha-do-beto-123" };
const META = { kcal: 2000, proteinaG: 120, carboG: 220, gorduraG: 60 };

const iso = (d: Date) => d.toISOString().slice(0, 10);
/** Data UTC `dias` a partir de hoje. */
const emDias = (dias: number) => iso(new Date(Date.now() + dias * 86_400_000));
/** A mesma data `anos` antes (29/02 vira 28/02 se o ano de destino não é bissexto). */
function anosAntes(data: string, anos: number): string {
  const [a, m, d] = data.split("-").map(Number) as [number, number, number];
  const r = new Date(Date.UTC(a - anos, m - 1, d));
  return r.getUTCMonth() === m - 1 ? iso(r) : iso(new Date(Date.UTC(a - anos, m - 1, d - 1)));
}
/** Nascimento de quem tem `anos` completos hoje (UTC). */
const nascimentoComIdade = (anos: number) => anosAntes(emDias(0), anos);
/**
 * Quem faz 18 anos num dia "depois", com "antes" = véspera (ainda 17). Normalmente antes=hoje e
 * depois=amanhã; se amanhã é 29/02 (não existe aniversário nesse dia em ano comum), usa 29/02 e
 * 01/03 como par, com nascimento 01/03 de 18 anos antes.
 */
function parQuaseMaioridade(): { nascimento: string; antes: string; depois: string } {
  const amanha = emDias(1);
  if (amanha.endsWith("-02-29")) {
    const depois = emDias(2);
    return { nascimento: anosAntes(depois, 18), antes: amanha, depois };
  }
  return { nascimento: anosAntes(amanha, 18), antes: emDias(0), depois: amanha };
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
  async function montarPerfil(
    tk: string,
    nascimento: string,
    comPeso = true,
    corpo: { alturaCm?: number; sexoCalculo?: string; pesoKg?: number } = {},
  ) {
    const p = await req(tk, "PATCH", "/profile", {
      objetivo: "perder",
      alturaCm: corpo.alturaCm ?? 170,
      nascimento,
      sexoCalculo: corpo.sexoCalculo ?? "feminino",
      atividade: "leve",
    });
    expect(p.status).toBe(200);
    if (comPeso)
      expect(
        (await req(tk, "POST", "/profile/weights", { pesoKg: corpo.pesoKg ?? 75 })).status,
      ).toBe(200);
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
    await montarPerfil(ana, nascimentoComIdade(30));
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

    await montarPerfil(beto, nascimentoComIdade(30), false);
    const semPeso = await req(beto, "GET", "/goals/suggestion");
    expect(semPeso.status).toBe(409);
    expect(((await semPeso.json()) as { faltando: string[] }).faltando).toEqual(["pesoKg"]);
  });

  it("422 para idade fora de 18–100", async () => {
    await montarPerfil(ana, nascimentoComIdade(16)); // 13+ vale no perfil, mas < 18 na sugestão
    const res = await req(ana, "GET", "/goals/suggestion");
    expect(res.status).toBe(422);
    expect(await res.json()).toHaveProperty("erro");
  });

  it("422 para mais de 100 anos (o perfil aceita até 110)", async () => {
    await montarPerfil(ana, nascimentoComIdade(101));
    expect((await req(ana, "GET", "/goals/suggestion")).status).toBe(422);
  });

  it("a data da query entra no cálculo da idade (18 anos amanhã)", async () => {
    const par = parQuaseMaioridade();
    await montarPerfil(ana, par.nascimento);
    expect((await req(ana, "GET", `/goals/suggestion?data=${par.antes}`)).status).toBe(422);
    const amanha = await req(ana, "GET", `/goals/suggestion?data=${par.depois}`);
    expect(amanha.status).toBe(200);
    expect(SugestaoMetaDtoSchema.parse(await amanha.json()).idade).toBe(18);
  });

  it("400 para data inválida", async () => {
    await montarPerfil(ana, nascimentoComIdade(30));
    expect((await req(ana, "GET", "/goals/suggestion?data=2026-02-30")).status).toBe(400);
    expect((await req(ana, "GET", "/goals/suggestion?data=ontem")).status).toBe(400);
  });

  it("isolamento: cada pessoa recebe a sugestão do próprio perfil", async () => {
    await montarPerfil(ana, nascimentoComIdade(30));
    // B ainda sem perfil: não herda nada de A.
    expect((await req(beto, "GET", "/goals/suggestion")).status).toBe(409);

    await montarPerfil(beto, nascimentoComIdade(45), true, {
      alturaCm: 185,
      sexoCalculo: "masculino",
      pesoKg: 95,
    });
    const deAna = SugestaoMetaDtoSchema.parse(
      await (await req(ana, "GET", "/goals/suggestion")).json(),
    );
    const deBeto = SugestaoMetaDtoSchema.parse(
      await (await req(beto, "GET", "/goals/suggestion")).json(),
    );
    expect(deAna.idade).toBe(30);
    expect(deBeto.idade).toBe(45);
    expect(deBeto.kcal).not.toBe(deAna.kcal);
    expect(deBeto.pesoReferenciaKg).not.toBe(deAna.pesoReferenciaKg);
  });
  it("composição: sem ela Mifflin; com % informado ou silhueta, Katch-McArdle; isolada por pessoa", async () => {
    const corpo = { alturaCm: 180, sexoCalculo: "masculino", pesoKg: 95 };
    await montarPerfil(ana, nascimentoComIdade(30), true, corpo);
    await montarPerfil(beto, nascimentoComIdade(30), true, corpo);
    const sug = async (tk: string) =>
      SugestaoMetaDtoSchema.parse(await (await req(tk, "GET", "/goals/suggestion")).json());

    const sem = await sug(ana);
    expect(sem).toMatchObject({ formulaTmb: "mifflin", gorduraPct: null, fonteGordura: null });
    expect(sem.massaMagraKg).toBeNull();

    // 95 kg a 12% → 83,6 kg magros → TMB 2175,76 (Katch-McArdle).
    expect((await req(ana, "PATCH", "/profile", { gorduraPct: 12 })).status).toBe(200);
    const informado = await sug(ana);
    expect(informado).toMatchObject({ formulaTmb: "katch", fonteGordura: "informado" });
    expect(informado.tmb).toBeCloseTo(2175.76, 6);
    expect(informado.massaMagraKg).toBeCloseTo(83.6, 6);
    expect(informado.proteinaG).toBeGreaterThan(sem.proteinaG);

    // Silhueta 2 (masculino, 10–14%) = 12%; o informado, quando existe, vence.
    expect((await req(beto, "PATCH", "/profile", { tipoCorpo: 2 })).status).toBe(200);
    expect(await sug(beto)).toMatchObject({ fonteGordura: "silhueta", gorduraPct: 12 });
    expect((await req(beto, "PATCH", "/profile", { gorduraPct: 20 })).status).toBe(200);
    expect(await sug(beto)).toMatchObject({ fonteGordura: "informado", gorduraPct: 20 });

    // A composição do Beto não mexeu na da Ana.
    expect(await sug(ana)).toMatchObject({ fonteGordura: "informado", gorduraPct: 12 });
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

    const nasc = nascimentoComIdade(30);
    const db = {
      select: () => {
        throw new Error(`falha com alturaCm=173 pesoKg=61.7 nascimento=${nasc}`);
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
    for (const dado of ["173", "61.7", nasc, "2026-06-01"]) expect(logado).not.toContain(dado);
  });
});
