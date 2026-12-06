import {
  lerGorduraPct,
  medidasSilhueta,
  rotuloFaixa,
  TIPOS_CORPO,
} from "../src/onboarding/silhuetas";

describe("medidasSilhueta", () => {
  it("6 figuras por sexo; fora de 1–6 não existe", () => {
    for (const sexo of ["masculino", "feminino", "nao_informado"] as const) {
      for (const t of TIPOS_CORPO) expect(medidasSilhueta(t, sexo)).not.toBeNull();
      expect(medidasSilhueta(0, sexo)).toBeNull();
      expect(medidasSilhueta(7, sexo)).toBeNull();
      expect(medidasSilhueta(2.5, sexo)).toBeNull();
    }
  });

  it("a silhueta 2 é a claramente musculosa: ombros largos e braços mais grossos que as vizinhas", () => {
    for (const sexo of ["masculino", "feminino", "nao_informado"] as const) {
      const [um, dois, tres] = [1, 2, 3].map((t) => medidasSilhueta(t, sexo));
      expect(dois?.braco).toBeGreaterThan(Math.max(um?.braco ?? 0, tres?.braco ?? 0));
      expect(dois?.ombros).toBeGreaterThan(um?.ombros ?? 99);
      // cintura estreita em relação aos ombros
      expect((dois?.cintura ?? 99) / (dois?.ombros ?? 1)).toBeLessThan(0.55);
    }
  });

  it("de 3 a 6 a cintura só aumenta", () => {
    for (const sexo of ["masculino", "feminino", "nao_informado"] as const) {
      const cinturas = [3, 4, 5, 6].map((t) => medidasSilhueta(t, sexo)?.cintura ?? 0);
      expect([...cinturas].sort((a, b) => a - b)).toEqual(cinturas);
    }
  });

  it("a figura neutra fica entre a masculina e a feminina", () => {
    for (const t of TIPOS_CORPO) {
      const m = medidasSilhueta(t, "masculino");
      const f = medidasSilhueta(t, "feminino");
      const n = medidasSilhueta(t, "nao_informado");
      expect(n?.ombros).toBe(((m?.ombros ?? 0) + (f?.ombros ?? 0)) / 2);
      expect(n?.quadril).toBe(((m?.quadril ?? 0) + (f?.quadril ?? 0)) / 2);
    }
  });
});

describe("rotuloFaixa", () => {
  it("mostra a faixa do sexo, só com números", () => {
    expect(rotuloFaixa(1, "masculino")).toBe("6–10%");
    expect(rotuloFaixa(1, "feminino")).toBe("14–18%");
    expect(rotuloFaixa(1, "nao_informado")).toBe("10–14%");
    expect(rotuloFaixa(6, "feminino")).toBe("38–44%");
    expect(rotuloFaixa(9, "feminino")).toBe("");
  });
});

describe("lerGorduraPct", () => {
  it("vazio, valor (vírgula e %) e erro", () => {
    expect(lerGorduraPct("")).toEqual({ vazio: true });
    expect(lerGorduraPct("  ")).toEqual({ vazio: true });
    expect(lerGorduraPct("18")).toEqual({ vazio: false, valor: 18 });
    expect(lerGorduraPct("18,5")).toEqual({ vazio: false, valor: 18.5 });
    expect(lerGorduraPct("18,5 %")).toEqual({ vazio: false, valor: 18.5 });
    expect(lerGorduraPct("3")).toEqual({ vazio: false, valor: 3 });
    expect(lerGorduraPct("60")).toEqual({ vazio: false, valor: 60 });
    expect(lerGorduraPct("2,9")).toMatchObject({ vazio: false, erro: expect.any(String) });
    expect(lerGorduraPct("61")).toMatchObject({ vazio: false, erro: expect.any(String) });
    expect(lerGorduraPct("abc")).toMatchObject({ vazio: false, erro: expect.any(String) });
  });
});
