import { PASSOS, proximoPasso } from "../src/onboarding/proximo-passo";
import { PERFIL_COMPLETO, PERFIL_VAZIO } from "./profile-fixtures";

describe("proximoPasso (onde retomar o onboarding)", () => {
  it("ordem das telas", () => {
    expect(PASSOS).toEqual(["objetivo", "corpo", "voce", "rotina", "alvo", "meta"]);
  });

  it("sem objetivo → objetivo (conta nova)", () => {
    expect(proximoPasso(PERFIL_VAZIO)).toBe("objetivo");
    expect(proximoPasso({ ...PERFIL_COMPLETO, objetivo: null })).toBe("objetivo");
  });

  it("sem peso atual ou sem altura → corpo", () => {
    const comObjetivo = { ...PERFIL_VAZIO, objetivo: "perder" as const };
    expect(proximoPasso(comObjetivo)).toBe("corpo");
    expect(proximoPasso({ ...PERFIL_COMPLETO, pesoAtualKg: null })).toBe("corpo");
    expect(proximoPasso({ ...PERFIL_COMPLETO, alturaCm: null })).toBe("corpo");
  });

  it("sem nascimento ou sem sexo para o cálculo → voce", () => {
    expect(proximoPasso({ ...PERFIL_COMPLETO, nascimento: null })).toBe("voce");
    expect(proximoPasso({ ...PERFIL_COMPLETO, sexoCalculo: null })).toBe("voce");
    expect(proximoPasso({ ...PERFIL_COMPLETO, nascimento: null, atividade: null })).toBe("voce");
  });

  it("sem atividade → rotina", () => {
    expect(proximoPasso({ ...PERFIL_COMPLETO, atividade: null })).toBe("rotina");
  });

  it("obrigatórios completos → meta", () => {
    expect(proximoPasso(PERFIL_COMPLETO)).toBe("meta");
  });

  it("perder ou ganhar sem peso-alvo → meta (o alvo é opcional, não bloqueia)", () => {
    expect(proximoPasso({ ...PERFIL_COMPLETO, objetivo: "perder", pesoAlvoKg: null })).toBe("meta");
    expect(proximoPasso({ ...PERFIL_COMPLETO, objetivo: "ganhar", ritmo: null })).toBe("meta");
    expect(proximoPasso({ ...PERFIL_COMPLETO, objetivo: "perder", pesoAlvoKg: 65 })).toBe("meta");
  });
});
