import { registerUser } from "@kcal/auth-core";
import { createDb, type DbHandle, dailyGoals } from "@kcal/db";
import { sugerirMeta } from "@kcal/energy-core";
import { logWeight, updateProfile } from "@kcal/profile-core";
import { SugestaoMetaDtoSchema } from "@kcal/shared";
import { getGoalForDate, setGoal, suggestGoalForUser } from "../src";

// Dados inventados. Nascimentos calculados relativos a HOJE (não dependem do relógio).
const HOJE = "2026-11-12";
const nasc = (anos: number) => `${Number(HOJE.slice(0, 4)) - anos}-01-15`;
const TUDO = ["objetivo", "pesoKg", "alturaCm", "nascimento", "sexoCalculo", "atividade"];

describe("goals-core: origem e suggestGoalForUser", () => {
  let handle: DbHandle;
  let ana: string;
  let beto: string;
  const contaMetas = () => handle.db.select().from(dailyGoals).all().length;

  beforeEach(async () => {
    handle = createDb({ path: ":memory:" });
    ana = (
      await registerUser(handle.db, {
        email: "ana@exemplo.com",
        nome: "Ana",
        senha: "senha-123-ana",
      })
    ).id;
    beto = (
      await registerUser(handle.db, {
        email: "beto@exemplo.com",
        nome: "Beto",
        senha: "senha-123-beto",
      })
    ).id;
  });
  afterEach(() => handle.close());

  const META = { kcal: 2000, proteinaG: 120, carboG: 220, gorduraG: 60 };

  it("origem default é manual; sugerida é gravada e devolvida", () => {
    expect(setGoal(handle.db, ana, META).origem).toBe("manual");
    expect(setGoal(handle.db, ana, { ...META, origem: "sugerida" }).origem).toBe("sugerida");
    expect(setGoal(handle.db, ana, { ...META, origem: "manual" }).origem).toBe("manual");
  });

  it("sugestão = exatamente o que o energy-core calcula, sem gravar meta", () => {
    const perfil = {
      objetivo: "perder",
      alturaCm: 165,
      nascimento: nasc(30),
      sexoCalculo: "feminino",
      atividade: "moderado",
    } as const;
    updateProfile(handle.db, ana, perfil);
    logWeight(handle.db, ana, { pesoKg: 70, data: "2026-11-01" });
    logWeight(handle.db, ana, { pesoKg: 69, data: "2026-11-10" }); // a mais recente vale
    setGoal(handle.db, ana, META);
    const antes = contaMetas();

    const r = suggestGoalForUser(handle.db, ana, HOJE);
    const esperado = sugerirMeta(perfil, 69, HOJE);
    if (r.tipo !== "sugestao" || esperado.tipo !== "sugestao") throw new Error("esperava sugestão");
    const { tipo: _t, ...dto } = esperado;
    expect(r.sugestao).toEqual(dto);
    expect(contaMetas()).toBe(antes);
  });

  it("perfil incompleto ou sem pesagem → faltando, na ordem fixa", () => {
    expect(suggestGoalForUser(handle.db, ana, HOJE)).toEqual({ tipo: "faltando", faltando: TUDO });
    updateProfile(handle.db, ana, {
      objetivo: "manter",
      alturaCm: 170,
      nascimento: nasc(30),
      sexoCalculo: "masculino",
      atividade: "leve",
    });
    expect(suggestGoalForUser(handle.db, ana, HOJE)).toEqual({
      tipo: "faltando",
      faltando: ["pesoKg"],
    });
  });

  it("idade < 18 → indisponível", () => {
    updateProfile(handle.db, ana, {
      objetivo: "manter",
      alturaCm: 170,
      nascimento: nasc(17),
      sexoCalculo: "masculino",
      atividade: "leve",
    });
    logWeight(handle.db, ana, { pesoKg: 60, data: "2026-11-01" });
    expect(suggestGoalForUser(handle.db, ana, HOJE)).toEqual({
      tipo: "indisponivel",
      motivo: "idade",
    });
  });

  it("idade > 100 → indisponível", () => {
    updateProfile(handle.db, ana, {
      objetivo: "manter",
      alturaCm: 160,
      nascimento: nasc(101),
      sexoCalculo: "feminino",
      atividade: "sedentario",
    });
    logWeight(handle.db, ana, { pesoKg: 60, data: "2026-11-01" });
    expect(suggestGoalForUser(handle.db, ana, HOJE)).toEqual({
      tipo: "indisponivel",
      motivo: "idade",
    });
  });

  it("a sugestão cumpre SugestaoMetaDtoSchema.strict()", () => {
    updateProfile(handle.db, ana, {
      objetivo: "manter",
      alturaCm: 170,
      nascimento: nasc(40),
      sexoCalculo: "masculino",
      atividade: "leve",
    });
    logWeight(handle.db, ana, { pesoKg: 75, data: "2026-11-01" });
    const r = suggestGoalForUser(handle.db, ana, HOJE);
    if (r.tipo !== "sugestao") throw new Error("esperava sugestão");
    expect(() => SugestaoMetaDtoSchema.strict().parse(r.sugestao)).not.toThrow();
  });

  it("meta inserida sem origem explícita volta manual em getGoalForDate", () => {
    handle.db
      .insert(dailyGoals)
      .values({ userId: ana, ...META, vigenteDesde: "2026-11-01" })
      .run();
    expect(getGoalForDate(handle.db, ana, HOJE)?.origem).toBe("manual");
  });

  it("ritmo rápido salvo no perfil chega ao cálculo (ajuste -20%)", () => {
    updateProfile(handle.db, ana, {
      objetivo: "perder",
      alturaCm: 170,
      nascimento: nasc(30),
      sexoCalculo: "masculino",
      atividade: "moderado",
      ritmo: "rapido",
    });
    logWeight(handle.db, ana, { pesoKg: 90, data: "2026-11-01" });
    const r = suggestGoalForUser(handle.db, ana, HOJE);
    if (r.tipo !== "sugestao") throw new Error("esperava sugestão");
    expect(r.sugestao.ajustePct).toBe(-20);
  });

  it("isolamento: a sugestão de Beto não usa perfil nem pesagem de Ana", () => {
    updateProfile(handle.db, ana, {
      objetivo: "perder",
      alturaCm: 165,
      nascimento: nasc(30),
      sexoCalculo: "feminino",
      atividade: "moderado",
    });
    logWeight(handle.db, ana, { pesoKg: 70, data: "2026-11-01" });
    expect(suggestGoalForUser(handle.db, ana, HOJE).tipo).toBe("sugestao");
    expect(suggestGoalForUser(handle.db, beto, HOJE)).toEqual({ tipo: "faltando", faltando: TUDO });

    updateProfile(handle.db, beto, {
      objetivo: "ganhar",
      alturaCm: 180,
      nascimento: nasc(25),
      sexoCalculo: "masculino",
      atividade: "leve",
    });
    logWeight(handle.db, beto, { pesoKg: 80, data: "2026-11-01" });
    const rb = suggestGoalForUser(handle.db, beto, HOJE);
    if (rb.tipo !== "sugestao") throw new Error("esperava sugestão");
    expect(rb.sugestao.kcal).toBe(2730);
    expect(rb.sugestao.idade).toBe(25);
  });

  it("produto: piso de segurança eleva a kcal em 'manter' (fem, 150 cm, 45 kg, sedentária, 60 anos)", () => {
    updateProfile(handle.db, ana, {
      objetivo: "manter",
      alturaCm: 150,
      nascimento: nasc(60),
      sexoCalculo: "feminino",
      atividade: "sedentario",
    });
    logWeight(handle.db, ana, { pesoKg: 45, data: "2026-11-01" });
    const r = suggestGoalForUser(handle.db, ana, HOJE);
    if (r.tipo !== "sugestao") throw new Error("esperava sugestão");
    expect(r.sugestao.kcal).toBe(1200);
    expect(r.sugestao.pisoAplicado).toBe(true);
    expect(r.sugestao.semDeficitSeguro).toBe(false);
  });
});
