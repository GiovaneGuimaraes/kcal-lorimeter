import {
  AJUSTE_PCT,
  CAMPOS_PERFIL,
  CONSTANTE_SEXO_MIFFLIN,
  FATOR_ATIVIDADE,
  PISO_ABSOLUTO_KCAL,
  PROTEINA_G_POR_KG,
} from "../src";

// Os números do docs/ONBOARDING.md § 2 que o app mostra em "COMO CALCULAMOS".
describe("constantes exportadas", () => {
  it("batem com o desenho aprovado", () => {
    expect(CONSTANTE_SEXO_MIFFLIN).toEqual({ masculino: 5, feminino: -161, nao_informado: -78 });
    expect(FATOR_ATIVIDADE).toEqual({
      sedentario: 1.2,
      leve: 1.375,
      moderado: 1.55,
      alto: 1.725,
      muito_alto: 1.9,
    });
    expect(AJUSTE_PCT.perder).toEqual({ lento: -10, padrao: -15, rapido: -20 });
    expect(AJUSTE_PCT.ganhar).toEqual({ lento: 5, padrao: 10 });
    expect(PISO_ABSOLUTO_KCAL).toEqual({ feminino: 1200, masculino: 1500, nao_informado: 1350 });
    expect(PROTEINA_G_POR_KG).toEqual({ perder: 1.8, ganhar: 1.8, manter: 1.6, acompanhar: 1.6 });
    expect(CAMPOS_PERFIL).toEqual([
      "objetivo",
      "pesoKg",
      "alturaCm",
      "nascimento",
      "sexoCalculo",
      "atividade",
    ]);
  });
});

describe("teto de déficit", () => {
  // Mitigação de risco do desenho (docs/ONBOARDING.md § Riscos): déficit máximo de 20%. Se a
  // tabela de ritmos mudar, este teste obriga a revalidar o teto.
  it("nenhum ajuste fica abaixo de −20%", () => {
    const ajustes = Object.values(AJUSTE_PCT).flatMap((porRitmo) => Object.values(porRitmo));
    expect(Math.min(...ajustes)).toBe(-20);
  });
});
