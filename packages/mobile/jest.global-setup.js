// Fuso fixo nos testes do app: America/Sao_Paulo (UTC-3, sem horário de verão desde 2019). Com o
// fuso diferente de UTC, um teste consegue provar que o app manda a data LOCAL ("hoje" do aparelho)
// e não a UTC; no CI (UTC) as duas coincidiriam. Roda no processo pai antes de os workers nascerem,
// e eles herdam o `TZ` (mudar `process.env.TZ` dentro de um arquivo de teste não tem efeito no Jest).
module.exports = async () => {
  process.env.TZ = "America/Sao_Paulo";
};
