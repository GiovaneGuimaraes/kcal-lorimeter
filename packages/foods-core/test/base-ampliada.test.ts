import type { DbHandle } from "@kcal/db";
import { DEFAULT_FOODS } from "@kcal/db";
import type { MatchFoodResult } from "@kcal/shared";
import { foodKeys, matchFood, normalizeFoodText } from "../src";
import { setupDb } from "./helpers";

function nomes(r: MatchFoodResult): string[] {
  if (r.kind === "exact") return [r.food.nome];
  if (r.kind === "candidates") return r.foods.map((f) => f.nome);
  return [];
}

describe("base de alimentos ampliada: casamento por nome", () => {
  let handle: DbHandle;
  let ana: string;
  beforeEach(() => {
    ({ handle, ana } = setupDb());
  });
  afterEach(() => handle.close());
  const casar = (t: string) => matchFood(handle.db, ana, t);

  it("nenhum nome ou apelido aparece em dois alimentos padrão (senão o casamento exato viraria empate)", () => {
    const dono = new Map<string, string>();
    for (const f of DEFAULT_FOODS) {
      for (const k of foodKeys({ nome: f.nome, apelidos: [...(f.apelidos ?? [])] })) {
        const outro = dono.get(k);
        expect({ k, outro: outro && outro !== f.nome ? outro : undefined }).toEqual({
          k,
          outro: undefined,
        });
        dono.set(k, f.nome);
      }
    }
  });

  it.each([
    ["leite desnatado", "Leite desnatado"],
    ["leite semidesnatado", "Leite semidesnatado"],
    ["leite semi desnatado", "Leite semidesnatado"],
    ["leite zero lactose", "Leite zero lactose"],
    ["leite sem lactose", "Leite zero lactose"],
    ["pão caseiro", "Pão caseiro"],
    ["pizza de frango com catupiry", "Pizza de frango com catupiry"],
    ["pizza frango com catupiry", "Pizza de frango com catupiry"],
    ["pizza de lombo", "Pizza de lombo"],
    ["pizza de calabresa", "Pizza de calabresa"],
    ["pizza de 4 queijos", "Pizza quatro queijos"],
    ["iogurte grego", "Iogurte grego"],
    ["iogurte desnatado", "Iogurte natural desnatado"],
    ["iogurte de morango", "Iogurte de morango"],
    ["iogurte com frutas", "Iogurte de morango"],
    ["bebida láctea de morango", "Bebida láctea de morango"],
    ["batata palha", "Batata palha"],
    ["batatas fritas", "Batata frita"],
    ["coxinha", "Coxinha de frango frita"],
    ["pão de hambúrguer", "Pão de hambúrguer"],
    ["macarrão", "Macarrão cozido"],
  ])("%s casa exato com %s", (texto, esperado) => {
    expect(casar(texto)).toMatchObject({ kind: "exact", food: { nome: esperado } });
  });

  describe("nome curto não passa a casar com o item errado (decisão: o genérico fica com o mais comum)", () => {
    it.each([
      ["pão", "Pão francês"],
      ["leite", "Leite integral"],
      ["iogurte", "Iogurte natural"],
      ["batata", "Batata inglesa cozida"],
      ["queijo", "Queijo mussarela"],
      ["arroz", "Arroz branco cozido"],
      ["feijão", "Feijão carioca cozido"],
      ["bife", "Patinho grelhado"],
      ["frango", "Peito de frango grelhado"],
      ["ovo", "Ovo cozido"],
    ])('"%s" continua em %s', (texto, esperado) => {
      expect(casar(texto)).toMatchObject({ kind: "exact", food: { nome: esperado } });
    });
  });

  it('"pizza" sozinha não escolhe sabor: devolve candidatos para a pessoa escolher', () => {
    const r = casar("pizza");
    expect(r.kind).toBe("candidates");
    expect(nomes(r).every((n) => n.startsWith("Pizza"))).toBe(true);
  });

  it("pizza baiana não existe na base: não casa com outro sabor", () => {
    expect(casar("pizza baiana")).toEqual({ kind: "none" });
  });

  it("erro de transcrição ainda acha: 'iogurti grego'", () => {
    expect(nomes(casar("iogurti grego"))).toContain("Iogurte grego");
  });

  it("desempenho: casar numa base de ~270 itens leva poucos ms (limite folgado de 50 ms por chamada)", () => {
    expect(DEFAULT_FOODS.length).toBeGreaterThan(250);
    const frases = ["pizza de frango com catupiry", "lentilia", "iogurte grego", "xyzxyz", "pão"];
    const t0 = performance.now();
    for (let i = 0; i < 100; i++) matchFood(handle.db, ana, frases[i % frases.length] as string);
    const porChamada = (performance.now() - t0) / 100;
    expect(porChamada).toBeLessThan(50);
  });

  it("normalizeFoodText mantém 'catupiry' e 'zero lactose' legíveis", () => {
    expect(normalizeFoodText("Pizza de Frango com Catupiry")).toBe("pizza de frango com catupiry");
    expect(normalizeFoodText("zero lactose")).toBe("zero lactose");
  });
});
