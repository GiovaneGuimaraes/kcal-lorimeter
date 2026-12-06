import type { Db } from "@kcal/db";
import { AuthResponseSchema, ProfileDtoSchema } from "@kcal/shared";
import { createApp } from "../src/app";
import { ANA, makeTestApp, postJson, TEST_SECRET, type TestApp } from "./helpers";

const BETO = { email: "beto@exemplo.com", nome: "Beto Teste", senha: "senha-do-beto-123" };

describe("/profile", () => {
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

  beforeEach(async () => {
    t = makeTestApp();
    ana = await registrar(ANA);
    beto = await registrar(BETO);
  });
  afterEach(() => t.handle.close());

  it("sem token → 401 em toda rota", async () => {
    const rotas: [string, string, unknown?][] = [
      ["GET", "/profile"],
      ["PATCH", "/profile", { alturaCm: 170 }],
      ["POST", "/profile/onboarding", { acao: "pular" }],
      ["POST", "/profile/weights", { pesoKg: 70 }],
      ["GET", "/profile/weights?de=2026-01-01&ate=2026-01-31"],
    ];
    for (const [m, p, b] of rotas) expect((await req(null, m, p, b)).status).toBe(401);
  });

  it("GET sem perfil → 200 com nulos", async () => {
    const res = await req(ana, "GET", "/profile");
    expect(res.status).toBe(200);
    const dto = ProfileDtoSchema.parse(await res.json());
    expect(dto.objetivo).toBeNull();
    expect(dto.alturaCm).toBeNull();
    expect(dto.pesoAtualKg).toBeNull();
    expect(dto.onboardingConcluidoEm).toBeNull();
    expect(dto.onboardingPuladoEm).toBeNull();
  });

  it("PATCH parcial: o segundo não apaga o primeiro", async () => {
    expect(
      (await req(ana, "PATCH", "/profile", { alturaCm: 170, objetivo: "manter" })).status,
    ).toBe(200);
    const res = await req(ana, "PATCH", "/profile", { atividade: "leve" });
    expect(res.status).toBe(200);
    const dto = ProfileDtoSchema.parse(await res.json());
    expect(dto).toMatchObject({ alturaCm: 170, objetivo: "manter", atividade: "leve" });
    const got = ProfileDtoSchema.parse(await (await req(ana, "GET", "/profile")).json());
    expect(got).toEqual(dto);
  });

  it("PATCH inválido → 400 (campo desconhecido, faixa, enum, JSON)", async () => {
    for (const body of [{ cor: "azul" }, { alturaCm: 5 }, { objetivo: "voar" }]) {
      const res = await req(ana, "PATCH", "/profile", body);
      expect(res.status).toBe(400);
      expect(await res.json()).toHaveProperty("erro");
    }
    const ruim = await t.app.request("/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ana}` },
      body: "{",
    });
    expect(ruim.status).toBe(400);
  });

  it("composição corporal: aceita silhueta 1–6 e gordura 3–60, null limpa, recusa o resto", async () => {
    const ok = await req(ana, "PATCH", "/profile", { tipoCorpo: 2, gorduraPct: 12.5 });
    expect(ok.status).toBe(200);
    expect(ProfileDtoSchema.parse(await ok.json())).toMatchObject({
      tipoCorpo: 2,
      gorduraPct: 12.5,
    });
    for (const body of [
      { tipoCorpo: 0 },
      { tipoCorpo: 7 },
      { tipoCorpo: 2.5 },
      { tipoCorpo: "2" },
      { gorduraPct: 2.9 },
      { gorduraPct: 60.1 },
      { gorduraPct: "12" },
    ]) {
      expect((await req(ana, "PATCH", "/profile", body)).status).toBe(400);
    }
    // Recusado não grava nada.
    expect(ProfileDtoSchema.parse(await (await req(ana, "GET", "/profile")).json())).toMatchObject({
      tipoCorpo: 2,
      gorduraPct: 12.5,
    });
    // Beto não vê a composição da Ana.
    expect(ProfileDtoSchema.parse(await (await req(beto, "GET", "/profile")).json())).toMatchObject(
      {
        tipoCorpo: null,
        gorduraPct: null,
      },
    );
    const limpo = await req(ana, "PATCH", "/profile", { tipoCorpo: null, gorduraPct: null });
    expect(ProfileDtoSchema.parse(await limpo.json())).toMatchObject({
      tipoCorpo: null,
      gorduraPct: null,
    });
  });

  it("PATCH incoerente → 400 com erros, sem valores, e nada gravado", async () => {
    await req(ana, "POST", "/profile/weights", { pesoKg: 70 });
    await req(ana, "PATCH", "/profile", { objetivo: "perder" });
    const res = await req(ana, "PATCH", "/profile", { pesoAlvoKg: 85.5 });
    expect(res.status).toBe(400);
    const corpo = (await res.json()) as { erro: string; erros: { campo: string }[] };
    expect(corpo.erros[0]?.campo).toBe("pesoAlvoKg");
    expect(JSON.stringify(corpo)).not.toContain("85");
    const got = ProfileDtoSchema.parse(await (await req(ana, "GET", "/profile")).json());
    expect(got.pesoAlvoKg).toBeNull();
  });

  it("onboarding: concluir incompleto → 409 com faltando; pular → 200; concluir completo → 200", async () => {
    const r409 = await req(ana, "POST", "/profile/onboarding", { acao: "concluir" });
    expect(r409.status).toBe(409);
    const corpo = (await r409.json()) as { erro: string; faltando: string[] };
    expect(corpo.faltando).toEqual(expect.arrayContaining(["objetivo", "alturaCm", "pesoKg"]));

    const pulo = await req(ana, "POST", "/profile/onboarding", { acao: "pular" });
    expect(pulo.status).toBe(200);
    expect(ProfileDtoSchema.parse(await pulo.json()).onboardingPuladoEm).not.toBeNull();

    await req(ana, "PATCH", "/profile", {
      objetivo: "manter",
      alturaCm: 170,
      nascimento: "1990-05-10",
      sexoCalculo: "feminino",
      atividade: "leve",
    });
    await req(ana, "POST", "/profile/weights", { pesoKg: 68 });
    const ok = await req(ana, "POST", "/profile/onboarding", { acao: "concluir" });
    expect(ok.status).toBe(200);
    expect(ProfileDtoSchema.parse(await ok.json()).onboardingConcluidoEm).not.toBeNull();

    expect((await req(ana, "POST", "/profile/onboarding", { acao: "x" })).status).toBe(400);
  });

  it("pesagens: POST com e sem data, sobrescreve no dia, GET lista e atualiza pesoAtualKg", async () => {
    const hoje = new Date().toISOString().slice(0, 10);
    const semData = await req(ana, "POST", "/profile/weights", { pesoKg: 70.5 });
    expect(semData.status).toBe(200);
    expect(await semData.json()).toEqual({ data: hoje, pesoKg: 70.5 });

    await req(ana, "POST", "/profile/weights", { pesoKg: 72, data: "2026-01-02" });
    await req(ana, "POST", "/profile/weights", { pesoKg: 71, data: "2026-01-02" });

    const lista = await req(ana, "GET", "/profile/weights?de=2026-01-01&ate=2026-01-31");
    expect(lista.status).toBe(200);
    expect(await lista.json()).toEqual([{ data: "2026-01-02", pesoKg: 71 }]);

    const perfil = ProfileDtoSchema.parse(await (await req(ana, "GET", "/profile")).json());
    expect(perfil.pesoAtualKg).toBe(70.5);

    expect((await req(ana, "POST", "/profile/weights", { pesoKg: 5 })).status).toBe(400);
    expect((await req(ana, "POST", "/profile/weights", { pesoKg: 70, x: 1 })).status).toBe(400);
    // Data futura (além da folga de 1 dia de fuso) não vira "peso atual".
    const futura = await req(ana, "POST", "/profile/weights", { pesoKg: 70, data: "2099-01-01" });
    expect(futura.status).toBe(400);
    expect(await futura.json()).toEqual({ erro: "A data da pesagem não pode estar no futuro" });
  });

  it("GET weights: intervalo inválido ou ausente → 400", async () => {
    for (const q of [
      "?de=2026-02-01&ate=2026-01-01",
      "?de=2026-01-01&ate=2028-01-01",
      "?de=abc&ate=2026-01-01",
      "",
    ]) {
      expect((await req(ana, "GET", `/profile/weights${q}`)).status).toBe(400);
    }
  });

  it("isolamento: Beto não lê nem escreve dado da Ana", async () => {
    await req(ana, "PATCH", "/profile", { alturaCm: 170, objetivo: "manter" });
    await req(ana, "POST", "/profile/weights", { pesoKg: 70, data: "2026-01-02" });
    await req(ana, "POST", "/profile/onboarding", { acao: "pular" });

    const perfilBeto = ProfileDtoSchema.parse(await (await req(beto, "GET", "/profile")).json());
    expect(perfilBeto).toMatchObject({
      alturaCm: null,
      objetivo: null,
      pesoAtualKg: null,
      onboardingPuladoEm: null,
    });
    const lista = await req(beto, "GET", "/profile/weights?de=2026-01-01&ate=2026-01-31");
    expect(await lista.json()).toEqual([]);

    // A escrita do Beto cai só no perfil dele.
    await req(beto, "PATCH", "/profile", { alturaCm: 190 });
    await req(beto, "POST", "/profile/weights", { pesoKg: 90, data: "2026-01-02" });
    const perfilAna = ProfileDtoSchema.parse(await (await req(ana, "GET", "/profile")).json());
    expect(perfilAna).toMatchObject({ alturaCm: 170, pesoAtualKg: 70 });
    const listaAna = await req(ana, "GET", "/profile/weights?de=2026-01-01&ate=2026-01-31");
    expect(await listaAna.json()).toEqual([{ data: "2026-01-02", pesoKg: 70 }]);
  });
});

describe("log de erro de /profile sem dado de saúde", () => {
  afterEach(() => jest.restoreAllMocks());

  it("PATCH com falha interna não loga peso nem altura enviados", async () => {
    const t = makeTestApp();
    const token = AuthResponseSchema.parse(
      await (await postJson(t.app, "/auth/register", ANA)).json(),
    ).token;
    t.handle.close();

    // Banco que lança, com o peso/altura na mensagem do erro, como um driver poderia fazer.
    const db = {
      transaction: () => {
        throw new Error("falha com alturaCm=173 pesoAlvoKg=61.7 gorduraPct=17.3");
      },
      select: () => ({
        from: () => ({
          where: () => ({ get: () => ({ id: "x" }), all: () => [{ id: "x" }] }),
        }),
      }),
    } as unknown as Db;
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => {}),
    );
    const app = createApp({ db, jwtSecret: TEST_SECRET });
    const res = await app.request("/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ alturaCm: 173, pesoAlvoKg: 61.7, gorduraPct: 17.3, tipoCorpo: 4 }),
    });
    expect(res.status).toBe(500);
    const logado = spies
      .flatMap((s) => s.mock.calls.map((c) => c.map(String).join(" ")))
      .join("\n");
    expect(logado).toContain("erro 500");
    expect(logado).not.toContain("173");
    expect(logado).not.toContain("61.7");
    expect(logado).not.toContain("17.3");
  });
});
