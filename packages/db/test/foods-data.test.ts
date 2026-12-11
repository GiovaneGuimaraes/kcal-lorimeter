import { DEFAULT_FOODS } from "../src";
import { ROTULO_FOODS } from "../src/seed/foods-rotulos";
import { TACO_FOODS } from "../src/seed/foods-taco";
import { USDA_FOODS } from "../src/seed/foods-usda";

const media = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const casa1 = (x: number) => Math.round(x * 10) / 10;

describe("base de alimentos padrão: rastreabilidade", () => {
  it("tem mais de 250 alimentos, nomes únicos e todos com fonte reconhecível", () => {
    expect(DEFAULT_FOODS.length).toBeGreaterThan(250);
    const nomes = DEFAULT_FOODS.map((f) => f.nome.toLowerCase());
    expect(new Set(nomes).size).toBe(nomes.length);
    for (const f of DEFAULT_FOODS) {
      expect({
        nome: f.nome,
        ok: /^(TACO 4ª ed\.|rótulo|USDA FoodData Central)/.test(f.fonte),
      }).toEqual({
        nome: f.nome,
        ok: true,
      });
    }
  });

  it("macros plausíveis por 100 g: não negativos, soma ≤ 100 g, kcal ≤ 900", () => {
    for (const f of DEFAULT_FOODS) {
      const soma = f.proteina100g + f.carbo100g + f.gordura100g;
      expect({ nome: f.nome, ok: soma <= 100.5 && f.kcal100g <= 900 && f.kcal100g >= 0 }).toEqual({
        nome: f.nome,
        ok: true,
      });
    }
  });

  it("porção: peso e nome vêm juntos", () => {
    for (const f of DEFAULT_FOODS) {
      expect({ nome: f.nome, p: f.porcaoPadraoG == null, n: f.nomePorcao == null }).toEqual({
        nome: f.nome,
        p: f.nomePorcao == null,
        n: f.porcaoPadraoG == null,
      });
    }
  });

  it("TACO: números de item únicos e citados na fonte", () => {
    const ids = TACO_FOODS.map((f) => f.tacoId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of TACO_FOODS) {
      expect(f.fonte).toBe(`TACO 4ª ed. nº ${f.tacoId} — ${f.tacoNome}`);
    }
  });

  it("USDA: cita o número do FDC", () => {
    for (const f of USDA_FOODS) expect(f.fonte).toMatch(/nº \d+/);
  });

  it("rótulo médio: cada valor é a média das amostras registradas (marca, EAN brasileiro, rótulo coerente)", () => {
    expect(ROTULO_FOODS.length).toBeGreaterThan(25);
    for (const f of ROTULO_FOODS) {
      const a = f.amostras;
      expect({ nome: f.nome, n: a.length >= 1 }).toEqual({ nome: f.nome, n: true });
      expect(f.kcal100g).toBe(Math.round(media(a.map((x) => x.kcal))));
      expect(f.proteina100g).toBe(casa1(media(a.map((x) => x.proteina))));
      expect(f.carbo100g).toBe(casa1(media(a.map((x) => x.carbo))));
      expect(f.gordura100g).toBe(casa1(media(a.map((x) => x.gordura))));
      for (const x of a) {
        expect(x.ean).toMatch(/^789\d{10}$/);
        expect(x.marca.trim()).not.toBe("");
        const atwater = 4 * x.proteina + 4 * x.carbo + 9 * x.gordura;
        expect(Math.abs(atwater - x.kcal)).toBeLessThanOrEqual(0.12 * x.kcal + 10);
      }
      // uma amostra por marca (rótulos sem marca no cadastro podem repetir)
      const marcas = a.map((x) => x.marca).filter((m) => m !== "(sem marca)");
      expect(new Set(marcas).size).toBe(marcas.length);
    }
  });

  it("os itens pedidos pelo dono existem", () => {
    const nomes = new Set(DEFAULT_FOODS.map((f) => f.nome));
    for (const n of [
      "Leite desnatado",
      "Leite semidesnatado",
      "Leite zero lactose",
      "Pão caseiro",
      "Pizza de frango com catupiry",
      "Pizza de lombo",
      "Pizza de calabresa",
      "Iogurte grego",
      "Iogurte natural desnatado",
      "Iogurte de morango",
      "Bebida láctea de morango",
      "Batata palha",
    ]) {
      expect({ n, ok: nomes.has(n) }).toEqual({ n, ok: true });
    }
  });
});
