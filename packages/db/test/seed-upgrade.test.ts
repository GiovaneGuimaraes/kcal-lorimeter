import { isNull } from "drizzle-orm";
import { createDb, type DbHandle, DEFAULT_FOODS, foods, seedDefaultFoods, users } from "../src";
import { FOODS_INICIAIS } from "../src/seed/foods-iniciais";

describe("seed numa base já em uso (reiniciar a API depois da ampliação)", () => {
  let handle: DbHandle;

  beforeEach(() => {
    handle = createDb({ path: ":memory:" });
  });
  afterEach(() => handle.close());

  it("insere só os itens novos, não duplica, não apaga nem altera alimentos da pessoa", () => {
    // Estado de quem já usava o app: os alimentos iniciais antigos + alimentos próprios.
    handle.db
      .insert(foods)
      .values(FOODS_INICIAIS.map((f) => ({ ...f, apelidos: [...(f.apelidos ?? [])] })))
      .run();
    const dona = handle.db
      .insert(users)
      .values({ email: "dona@exemplo.com", nome: "Dona Teste", senhaHash: "hash-de-teste" })
      .returning({ id: users.id })
      .get().id;
    handle.db
      .insert(foods)
      .values([
        // mesmo nome de um item novo da base: é DELA (user_id), o padrão entra ao lado sem conflito
        {
          userId: dona,
          nome: "Pizza de lombo",
          apelidos: [],
          kcal100g: 999,
          proteina100g: 1,
          carbo100g: 1,
          gordura100g: 1,
          fonte: "informado pela pessoa",
        },
        {
          userId: dona,
          nome: "Bolo da vovó",
          apelidos: [],
          kcal100g: 400,
          proteina100g: 5,
          carbo100g: 50,
          gordura100g: 20,
          fonte: "informado pela pessoa",
        },
      ])
      .run();

    const r = seedDefaultFoods(handle.db);
    expect(r.skipped).toBe(FOODS_INICIAIS.length);
    expect(r.inserted).toBe(DEFAULT_FOODS.length - FOODS_INICIAIS.length);

    const padroes = handle.db.select().from(foods).where(isNull(foods.userId)).all();
    expect(padroes).toHaveLength(DEFAULT_FOODS.length);
    const nomesPadrao = padroes.map((f) => f.nome);
    expect(new Set(nomesPadrao).size).toBe(nomesPadrao.length);

    const propios = handle.db
      .select()
      .from(foods)
      .all()
      .filter((f) => f.userId === dona);
    expect(propios.map((f) => [f.nome, f.kcal100g]).sort()).toEqual([
      ["Bolo da vovó", 400],
      ["Pizza de lombo", 999],
    ]);

    // segunda partida: nada muda
    expect(seedDefaultFoods(handle.db)).toEqual({ inserted: 0, skipped: DEFAULT_FOODS.length });
  });
});
