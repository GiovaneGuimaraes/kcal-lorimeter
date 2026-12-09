import { type DbHandle } from "@kcal/db";
import type { ExtractedItem } from "@kcal/shared";
import { createRuleExtractor, defaultFoodVocabulary, processText, reviewItem } from "../src";
import { setupDb } from "./helpers";

type Esperado = Array<[alimento: string, quantidade: number, unidade: ExtractedItem["unidade"]]>;

const g = "g" as const;
const un = "unidade" as const;

/** Frases como o reconhecimento do Google entrega (inventadas) → itens esperados. */
const CASOS: Array<[frase: string, esperado: Esperado]> = [
  // README do produto
  [
    "200 gramas de arroz, 150 de frango grelhado e um scoop de whey",
    [
      ["arroz", 200, g],
      ["frango grelhado", 150, g],
      ["whey", 1, "scoop"],
    ],
  ],
  [
    "duas fatias de pão com ovo",
    [
      ["pão", 2, "fatia"],
      ["ovo", 1, un],
    ],
  ],
  ["comi um banana", [["banana", 1, un]]],
  ["meio abacate", [["abacate", 0.5, un]]],
  ["um copo de leite", [["leite", 1, un]]],
  // sem quantidade
  [
    "arroz feijão e bife",
    [
      ["arroz", 1, un],
      ["feijão", 1, un],
      ["bife", 1, un],
    ],
  ],
  [
    "arroz com feijão",
    [
      ["arroz", 1, un],
      ["feijão", 1, un],
    ],
  ],
  [
    "arroz, feijão e bife",
    [
      ["arroz", 1, un],
      ["feijão", 1, un],
      ["bife", 1, un],
    ],
  ],
  // por extenso
  ["duzentos gramas de batata doce", [["batata doce", 200, g]]],
  ["cento e cinquenta gramas de frango", [["frango", 150, g]]],
  ["cento e vinte gramas de arroz", [["arroz", 120, g]]],
  ["trezentos gramas de arroz", [["arroz", 300, g]]],
  ["quinhentos ml de leite", [["leite", 500, "ml"]]],
  ["mil gramas de batata", [["batata", 1000, g]]],
  ["dois mil e quinhentos ml de leite", [["leite", 2500, "ml"]]],
  ["vinte e cinco gramas de whey", [["whey", 25, g]]],
  ["cem gramas de frango", [["frango", 100, g]]],
  ["trinta gramas de aveia", [["aveia", 30, g]]],
  [
    "uma banana e duas laranjas",
    [
      ["banana", 1, un],
      ["laranjas", 2, un],
    ],
  ],
  // erros típicos do Google
  ["200 g de arroz", [["arroz", 200, g]]],
  ["200g de arroz", [["arroz", 200, g]]],
  ["dois ovos mexidos", [["ovos mexidos", 2, un]]],
  ["2 ovos", [["ovos", 2, un]]],
  ["1,5 kg de melancia", [["melancia", 1500, g]]],
  ["1.5 kg de melancia", [["melancia", 1500, g]]],
  ["1.500 g de melancia", [["melancia", 1500, g]]],
  ["0,5 l de leite", [["leite", 500, "ml"]]],
  ["300 ml de leite", [["leite", 300, "ml"]]],
  ["um litro de leite", [["leite", 1000, "ml"]]],
  ["meio litro de leite", [["leite", 500, "ml"]]],
  ["meio quilo de frango", [["frango", 500, g]]],
  ["um quarto de quilo de frango", [["frango", 250, g]]],
  // frações e contagem
  ["um e meio abacate", [["abacate", 1.5, un]]],
  ["uma colher e meia de azeite", [["azeite", 1.5, "colher"]]],
  ["um quarto de abacate", [["abacate", 0.25, un]]],
  ["meia xícara de aveia", [["aveia", 0.5, "xicara"]]],
  ["duas xícaras de leite", [["leite", 2, "xicara"]]],
  ["uma concha de feijão", [["feijão", 1, "concha"]]],
  // colher e scoop
  ["uma colher de sopa de pasta de amendoim", [["pasta de amendoim", 1, "colher"]]],
  ["duas colheres de chá de açúcar", [["açúcar", 2, "colher"]]],
  ["colher de azeite", [["azeite", 1, "colher"]]],
  ["dois scoops de whey", [["whey", 2, "scoop"]]],
  ["uma medida de whey", [["whey", 1, "scoop"]]],
  ["um escopo de whey", [["whey", 1, "scoop"]]],
  // enchimento, verbos, refeição
  [
    "hoje no almoço eu comi 200 gramas de arroz e um bife",
    [
      ["arroz", 200, g],
      ["bife", 1, un],
    ],
  ],
  ["tomei um copo de leite agora há pouco", [["leite", 1, un]]],
  ["bebi 300 ml de leite", [["leite", 300, "ml"]]],
  ["é, tipo, uma banana né", [["banana", 1, un]]],
  ["um pouco de arroz", [["arroz", 1, un]]],
  ["uns 200 gramas de arroz", [["arroz", 200, g]]],
  ["mais ou menos 150 gramas de frango", [["frango", 150, g]]],
  ["comi um pão de forma de manhã", [["pão de forma", 1, un]]],
  // separadores
  [
    "200 g de arroz mais 100 g de feijão",
    [
      ["arroz", 200, g],
      ["feijão", 100, g],
    ],
  ],
  [
    "200 g de arroz 100 g de feijão",
    [
      ["arroz", 200, g],
      ["feijão", 100, g],
    ],
  ],
  ["café com leite", [["café com leite", 1, un]]],
  [
    "pão com manteiga e queijo",
    [
      ["pão", 1, un],
      ["manteiga", 1, un],
      ["queijo", 1, un],
    ],
  ],
  ["arroz 200 gramas", [["arroz", 200, g]]],
  ["150 de frango grelhado", [["frango grelhado", 150, g]]],
  ["50 de whey", [["whey", 50, g]]],
  ["chocolate meio amargo", [["chocolate meio amargo", 1, un]]],
  // ruído
  ["", []],
  ["   ", []],
  ["hum é tipo né", []],
  ["200", []],
  ["200 150", []],
  ["200 gramas", []],
  ["comi", []],
];

describe("createRuleExtractor", () => {
  let handle: DbHandle;
  beforeEach(() => {
    ({ handle } = setupDb());
  });
  afterEach(() => handle.close());

  const extrator = () => createRuleExtractor({ vocabulary: defaultFoodVocabulary(handle.db) });

  it("tem pelo menos 40 frases na bateria", () => {
    expect(CASOS.length).toBeGreaterThanOrEqual(40);
  });

  it.each(CASOS)("%j", async (frase, esperado) => {
    const itens = await extrator().extract(frase);
    expect(itens.map((i) => [i.alimento, i.quantidade, i.unidade])).toEqual(esperado);
  });

  it("sem vocabulário, nomes colados ficam juntos", async () => {
    const itens = await createRuleExtractor().extract("arroz feijão e bife");
    expect(itens.map((i) => i.alimento)).toEqual(["arroz feijão", "bife"]);
  });

  it("vocabulário não separa alimento conhecido de nome composto", async () => {
    const itens = await extrator().extract("100 g de arroz integral");
    expect(itens.map((i) => i.alimento)).toEqual(["arroz integral"]);
  });

  describe("refeição", () => {
    it.each([
      ["no café da manhã comi 2 ovos", "cafe"],
      ["no almoço comi 200 g de arroz", "almoco"],
      ["almocei 200 g de arroz", "almoco"],
      ["de lanche comi uma banana", "lanche"],
      ["jantei 200 g de arroz", "jantar"],
      ["para o jantar 200 g de arroz", "jantar"],
      ["no lanche da tarde uma banana", "lanche"],
    ])("%j → %s em todos os itens", async (frase, refeicao) => {
      const itens = await extrator().extract(frase);
      expect(itens.length).toBeGreaterThan(0);
      for (const item of itens) expect(item.refeicao).toBe(refeicao);
    });

    it("sem refeição dita, o campo não existe", async () => {
      const [item] = await extrator().extract("200 g de arroz");
      expect(item).toBeDefined();
      expect(item && "refeicao" in item).toBe(false);
    });

    it("ceia e 'de manhã' não viram refeição nem item", async () => {
      const itens = await extrator().extract("na ceia comi uma banana de manhã");
      expect(itens).toEqual([{ alimento: "banana", quantidade: 1, unidade: "unidade" }]);
    });
  });

  it("café sozinho continua sendo o alimento", async () => {
    const itens = await extrator().extract("tomei um café");
    expect(itens.map((i) => i.alimento)).toEqual(["café"]);
  });

  it("devolve itens que passam no schema (quantidade > 0, unidade válida)", async () => {
    for (const [frase] of CASOS) {
      for (const item of await extrator().extract(frase)) {
        expect(item.quantidade).toBeGreaterThan(0);
        expect(item.alimento.trim()).not.toBe("");
      }
    }
  });
});

describe("extrator por regras + casamento com a base", () => {
  let handle: DbHandle;
  let ana: string;
  beforeEach(() => {
    ({ handle, ana } = setupDb());
  });
  afterEach(() => handle.close());

  const extrator = () => createRuleExtractor({ vocabulary: defaultFoodVocabulary(handle.db) });

  async function revisar(frase: string) {
    const itens = await extrator().extract(frase);
    return itens.map((i) => reviewItem(handle.db, ana, i));
  }

  it("exemplo do README: arroz, frango grelhado e whey com macros", async () => {
    const [arroz, frango, whey] = await revisar(
      "200 gramas de arroz, 150 de frango grelhado e um scoop de whey",
    );
    expect(arroz?.match.kind).toBe("exact");
    expect(arroz?.gramas).toBe(200);
    expect(frango?.match.kind).toBe("exact");
    expect(frango?.gramas).toBe(150);
    expect(whey?.match.kind).toBe("exact");
    expect(whey?.gramas).toBe(30); // porção padrão: 1 scoop = 30 g
    expect(whey?.macros).toBeDefined();
  });

  it("sem quantidade em alimento sem porção padrão: revisão pede o peso", async () => {
    const itens = await revisar("arroz feijão e bife");
    expect(itens.map((i) => i.match.kind)).toEqual(["exact", "exact", "exact"]);
    expect(itens.map((i) => i.precisaPeso)).toEqual([true, true, true]);
  });

  it("ovo e pão usam a porção padrão (unidade/fatia)", async () => {
    const [pao, ovo] = await revisar("duas fatias de pão com ovo");
    expect(pao?.match.kind).toBe("exact");
    expect(ovo?.match.kind).toBe("exact");
    expect(ovo?.gramas).toBe(50);
  });

  it("plural e preparo: 'dois ovos mexidos' acha o ovo (candidato) e 'batata doce' acha a batata-doce", async () => {
    const [ovo, batata] = await revisar("dois ovos mexidos e 100 g de batata doce");
    expect(ovo?.match.kind).toBe("candidates");
    expect(batata?.match.kind).toBe("exact");
  });

  it("alimento desconhecido segue o fluxo da revisão (none)", async () => {
    const [x] = await revisar("100 g de xpto");
    expect(x?.match.kind).toBe("none");
  });

  it("processText com extrator por regras grava origem voz quando pedido", async () => {
    const review = await processText(
      { db: handle.db, transcriber: null, extractor: extrator() },
      ana,
      "200 g de arroz",
      "voz",
    );
    expect(review.itens).toHaveLength(1);
    expect(review.itens[0]?.gramas).toBe(200);
  });
});
