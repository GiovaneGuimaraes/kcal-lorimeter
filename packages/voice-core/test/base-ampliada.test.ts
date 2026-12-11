import type { DbHandle } from "@kcal/db";
import { createRuleExtractor, defaultFoodVocabulary, processText } from "../src";
import { setupDb } from "./helpers";

describe("base ampliada: frases do dia a dia (extrator por regras + casamento)", () => {
  let handle: DbHandle;
  let ana: string;

  beforeEach(() => {
    ({ handle, ana } = setupDb());
  });

  afterEach(() => handle.close());

  const extrator = () => createRuleExtractor({ vocabulary: defaultFoodVocabulary(handle.db) });
  const revisar = async (frase: string) =>
    (await processText({ db: handle.db, transcriber: null, extractor: extrator() }, ana, frase))
      .itens;

  it('"pizza de frango com catupiry": o "com" não separa um nome conhecido', async () => {
    const itens = await extrator().extract("duas fatias de pizza de frango com catupiry");
    expect(itens).toEqual([
      { alimento: "pizza de frango com catupiry", quantidade: 2, unidade: "fatia" },
    ]);
    const [pizza] = await revisar("duas fatias de pizza de frango com catupiry");
    expect(pizza?.match).toMatchObject({
      kind: "exact",
      food: { nome: "Pizza de frango com catupiry" },
    });
    // fatia (77 g do rótulo) × 2
    expect(pizza?.gramas).toBe(154);
  });

  it('"com" continua separando quando o conjunto não é um nome conhecido', async () => {
    const itens = await extrator().extract("um pão caseiro com manteiga");
    expect(itens.map((i) => i.alimento)).toEqual(["pão caseiro", "manteiga"]);
  });

  it('"zero lactose" fica no nome (zero não abre item novo)', async () => {
    const itens = await extrator().extract("200 ml de leite zero lactose");
    expect(itens).toEqual([{ alimento: "leite zero lactose", quantidade: 200, unidade: "ml" }]);
    const [leite] = await revisar("200 ml de leite zero lactose");
    expect(leite?.match).toMatchObject({ kind: "exact", food: { nome: "Leite zero lactose" } });
  });

  it("copo de leite desnatado e semidesnatado usam o copo de 200 g do rótulo", async () => {
    const [d, s] = await revisar("um copo de leite desnatado e um copo de leite semidesnatado");
    expect(d?.match).toMatchObject({ kind: "exact", food: { nome: "Leite desnatado" } });
    expect(d?.gramas).toBe(200);
    expect(s?.match).toMatchObject({ kind: "exact", food: { nome: "Leite semidesnatado" } });
    expect(s?.gramas).toBe(200);
  });

  it("pote de iogurte grego (90 g) e porção de batata palha (25 g)", async () => {
    const [iogurte, palha] = await revisar("um pote de iogurte grego e uma porção de batata palha");
    expect(iogurte?.match).toMatchObject({ kind: "exact", food: { nome: "Iogurte grego" } });
    expect(iogurte?.gramas).toBe(90);
    expect(palha?.match).toMatchObject({ kind: "exact", food: { nome: "Batata palha" } });
    expect(palha?.gramas).toBe(25);
  });

  it("pão caseiro sem porção cadastrada: pede o peso em vez de chutar", async () => {
    const [pao] = await revisar("dois pães caseiros");
    expect(pao?.match).toMatchObject({ kind: "exact", food: { nome: "Pão caseiro" } });
    expect(pao?.precisaPeso).toBe(true);
    expect(pao?.macros).toBeUndefined();
  });

  it("pizza baiana (sem fonte pública) não casa com outro sabor: none", async () => {
    const [pizza] = await revisar("2 fatias de pizza baiana");
    expect(pizza?.match.kind).toBe("none");
  });
});
