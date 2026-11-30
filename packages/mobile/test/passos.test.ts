import {
  desmontarNascimento,
  montarNascimento,
  passoAnterior,
  passoDoFaltando,
  passoSeguinte,
  pesoParaTexto,
  ritmoOpcoes,
  rotuloPasso,
} from "../src/onboarding/passos";

describe("navegação entre os passos do onboarding", () => {
  it("rótulo PASSO 0N / 06", () => {
    expect(rotuloPasso("objetivo")).toBe("Passo 01 / 06");
    expect(rotuloPasso("meta")).toBe("Passo 06 / 06");
  });

  it("perder/ganhar passam pelo alvo; manter/acompanhar pulam o passo 5", () => {
    expect(passoSeguinte("rotina", "perder")).toBe("alvo");
    expect(passoSeguinte("rotina", "ganhar")).toBe("alvo");
    expect(passoSeguinte("rotina", "manter")).toBe("meta");
    expect(passoSeguinte("rotina", "acompanhar")).toBe("meta");
    expect(passoAnterior("meta", "perder")).toBe("alvo");
    expect(passoAnterior("meta", "manter")).toBe("rotina");
  });

  it("ordem linear do resto", () => {
    expect(passoSeguinte("objetivo", null)).toBe("corpo");
    expect(passoSeguinte("corpo", null)).toBe("voce");
    expect(passoSeguinte("voce", null)).toBe("rotina");
    expect(passoSeguinte("alvo", "perder")).toBe("meta");
    expect(passoSeguinte("meta", "perder")).toBeNull();
    expect(passoAnterior("objetivo", null)).toBeNull();
    expect(passoAnterior("voce", null)).toBe("corpo");
  });

  it("409 faltando → primeiro passo que preenche um dos campos", () => {
    expect(passoDoFaltando(["atividade", "pesoKg"])).toBe("corpo");
    expect(passoDoFaltando(["sexoCalculo"])).toBe("voce");
    expect(passoDoFaltando([])).toBe("objetivo");
  });

  it("ritmo rápido só para perder", () => {
    expect(ritmoOpcoes("perder").map((o) => o.value)).toEqual(["lento", "padrao", "rapido"]);
    expect(ritmoOpcoes("ganhar").map((o) => o.value)).toEqual(["lento", "padrao"]);
    expect(ritmoOpcoes("manter")).toEqual([]);
    expect(ritmoOpcoes("acompanhar")).toEqual([]);
    expect(ritmoOpcoes(null)).toEqual([]);
  });
});

describe("nascimento em 3 campos", () => {
  it("monta YYYY-MM-DD com zero à esquerda", () => {
    expect(montarNascimento("5", "3", "1990")).toBe("1990-03-05");
    expect(montarNascimento(" 31 ", "12", "2000")).toBe("2000-12-31");
  });

  it("vazio, letra ou ano com menos de 4 dígitos → null", () => {
    expect(montarNascimento("", "3", "1990")).toBeNull();
    expect(montarNascimento("1a", "3", "1990")).toBeNull();
    expect(montarNascimento("1", "3", "90")).toBeNull();
    expect(montarNascimento("123", "3", "1990")).toBeNull();
  });

  it("31/02 monta a string; quem recusa é o schema (data inexistente)", () => {
    expect(montarNascimento("31", "2", "1990")).toBe("1990-02-31");
  });

  it("desmonta para preencher os campos", () => {
    expect(desmontarNascimento("1990-03-05")).toEqual({ dia: "05", mes: "03", ano: "1990" });
    expect(desmontarNascimento(null)).toEqual({ dia: "", mes: "", ano: "" });
  });
});

describe("pesoParaTexto", () => {
  it("1 casa, vírgula, sem ,0 à toa; null → vazio", () => {
    expect(pesoParaTexto(72.5)).toBe("72,5");
    expect(pesoParaTexto(81.25)).toBe("81,3");
    expect(pesoParaTexto(70)).toBe("70");
    expect(pesoParaTexto(null)).toBe("");
  });
});
