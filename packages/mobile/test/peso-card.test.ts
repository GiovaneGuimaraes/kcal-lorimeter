import type { WeightDto } from "@kcal/shared";
import { linhaObjetivo, montarCardPeso } from "../src/day/peso-card";
import { PERFIL_CONCLUIDO } from "./profile-fixtures";

/** Pesagens inventadas (datas fixas: aqui só importa o texto). */
const p = (data: string, pesoKg: number): WeightDto => ({ data, pesoKg });

describe("montarCardPeso", () => {
  const perder = { ...PERFIL_CONCLUIDO, objetivo: "perder" as const, pesoAlvoKg: 67 };

  it("pesagem mais recente, variação contra a mais antiga da janela, faltam e objetivo", () => {
    expect(montarCardPeso([p("2026-11-02", 73), p("2026-11-20", 71.2)], perder)).toEqual({
      tipo: "peso",
      peso: "PESO · 71,2 KG · −1,8 desde 02/11",
      falta: "faltam 4,2 kg",
      objetivo: "OBJETIVO: PERDER PESO",
    });
  });

  it("uma pesagem só: sem variação", () => {
    expect(montarCardPeso([p("2026-11-20", 71.2)], perder)).toMatchObject({
      peso: "PESO · 71,2 KG",
    });
  });

  it("variação para cima com '+', e zero como 'sem variação'", () => {
    expect(montarCardPeso([p("2026-11-02", 70), p("2026-11-20", 70.4)], null).tipo).toBe("peso");
    expect(montarCardPeso([p("2026-11-02", 70), p("2026-11-20", 70.4)], null)).toMatchObject({
      peso: "PESO · 70,4 KG · +0,4 desde 02/11",
    });
    expect(montarCardPeso([p("2026-11-02", 70), p("2026-11-20", 70.04)], null)).toMatchObject({
      peso: "PESO · 70 KG · sem variação desde 02/11",
    });
  });

  it("ganhar: falta = alvo − atual; menos de 2 kg no singular", () => {
    const ganhar = { ...PERFIL_CONCLUIDO, objetivo: "ganhar" as const, pesoAlvoKg: 72 };
    expect(montarCardPeso([p("2026-11-20", 70.5)], ganhar)).toMatchObject({
      falta: "falta 1,5 kg",
      objetivo: "OBJETIVO: GANHAR MASSA",
    });
  });

  it("alvo atingido ou passado: texto neutro", () => {
    expect(montarCardPeso([p("2026-11-20", 67)], perder).tipo).toBe("peso");
    expect(montarCardPeso([p("2026-11-20", 67)], perder)).toMatchObject({ falta: "alvo atingido" });
    expect(montarCardPeso([p("2026-11-20", 66.2)], perder)).toMatchObject({
      falta: "alvo atingido",
    });
  });

  it("sem pesagem na janela: usa o peso atual do perfil, sem variação", () => {
    expect(montarCardPeso([], { ...PERFIL_CONCLUIDO, pesoAtualKg: 70 })).toEqual({
      tipo: "peso",
      peso: "PESO · 70 KG",
      falta: null,
      objetivo: "OBJETIVO: MANTER O PESO",
    });
  });

  it("sem pesagem nenhuma: 'sem-pesagem' (com o objetivo, se houver)", () => {
    expect(montarCardPeso([], { ...PERFIL_CONCLUIDO, pesoAtualKg: null })).toEqual({
      tipo: "sem-pesagem",
      objetivo: "OBJETIVO: MANTER O PESO",
    });
    expect(montarCardPeso([], null)).toEqual({ tipo: "sem-pesagem", objetivo: null });
  });

  it("linhaObjetivo: maiúsculas com acento; sem objetivo → null", () => {
    expect(linhaObjetivo("acompanhar")).toBe("OBJETIVO: SÓ ACOMPANHAR");
    expect(linhaObjetivo(null)).toBeNull();
  });
});
