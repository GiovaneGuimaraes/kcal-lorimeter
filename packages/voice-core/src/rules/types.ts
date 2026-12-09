/**
 * Um pedaço da frase. `raw` = minúsculas com acento (vai para o nome do alimento, que a pessoa lê
 * na revisão); `norm` = sem acento (só para comparar com palavras-chave). `num` = número em
 * dígitos (`value` preenchido); `sep` = vírgula, ponto e vírgula ou "+".
 */
export interface Token {
  kind: "word" | "num" | "sep";
  raw: string;
  norm: string;
  value?: number;
}
