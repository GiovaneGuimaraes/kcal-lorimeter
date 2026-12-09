# CLAUDE.md — @kcal/voice-core

Texto → itens → casamento com a base → `voice_log` pendente. Regras gerais do repo: `../../CLAUDE.md`.

## Extrator por regras (`src/rules/`, sem LLM)

`createRuleExtractor({ vocabulary? })` implementa a mesma interface `ItemExtractor` do `@kcal/llm` e
é o padrão do `rest-api`. Entrada: o texto que o reconhecimento de fala do Android entrega (ou o que
a pessoa digita). Saída: `{ alimento, quantidade, unidade, refeicao? }[]`, igual ao contrato do LLM.
Nunca lança; frase sem alimento → `[]` (a revisão mostra "nada para salvar"). Um arquivo por função:
`tokenize`, `numberWords`, `parseQuantity`, `units`, `fillers`, `splitKnownFoods`,
`createRuleExtractor`. Testes: `test/rules.test.ts` (70+ frases) — **todo caso novo que falhar em
campo entra lá**.

### O que entende

- **Números**: dígitos (`200`, `1,5`, `1.5`, `1.500` = mil e quinhentos) e por extenso (um/uma…
  dezenove, vinte…noventa, cem/cento, duzentos…novecentos, mil; compostos: "cento e vinte",
  "vinte e cinco", "dois mil e quinhentos"); frações "meio/meia", "um quarto", "três quartos", "um
  terço", "um e meio", "uma colher e meia".
- **Unidades** → `ExtractionUnit`: g/gr/grama(s); kg/quilo(s)/quilograma(s) (×1000 → `g`); ml/
  mililitro(s); l/litro(s) (×1000 → `ml`); scoop(s)/escopo(s)/medida(s)/dose(s) → `scoop`;
  colher/colheres (com ou sem "de sopa/chá/sobremesa") → `colher`; fatia(s); concha(s); xícara(s);
  unidade(s). Copo, pedaço, lata, pote, porção, prato, tigela → `unidade` (peso pela porção padrão
  do alimento; sem porção a revisão pede o peso). Atacado ao número: "200g", "1,5kg".
- **Contagem direta**: "2 ovos", "uma banana", "comi um banana" → `unidade`.
- **Número sem unidade**: ≥ 100 vale grama ("150 frango"); de 20 a 99 vale grama só antes de "de"
  ("50 de whey"); abaixo disso é contagem.
- **Sem número**: "scoop de whey", "colher de azeite" = 1; sem nenhuma quantidade → `1 unidade` (uma
  porção a confirmar, igual ao contrato do LLM) e a revisão resolve.
- **Quantidade depois do nome**: "arroz 200 gramas".
- **Separação de itens**: "e", vírgula, ponto e vírgula, "+", "mais", "depois", "com" (sempre:
  "pão com ovo" = 2 itens; só "café com leite" fica junto) e um número novo depois de um item que já
  tem quantidade ("200 g de arroz 100 g de feijão"). Nomes colados ("arroz feijão") são separados
  quando o `vocabulary` (alimentos **padrão**, via `defaultFoodVocabulary(db)`) cobre o trecho
  inteiro com 2+ nomes conhecidos; só o primeiro leva a quantidade, os outros vão sem quantidade.
- **Enchimento ignorado**: comi, tomei, bebi, hoje, agora, "agora há pouco", "um pouco de",
  "uns/umas", "mais ou menos", "cerca de", "de manhã/tarde/noite", hesitações (é, né, tipo, hum…).
- **Refeição** (aplicada a todos os itens): "café da manhã", almoço/almocei, lanche/lanchei,
  jantar/janta/jantei, com preposição opcional ("no almoço", "para o jantar", "no lanche da tarde").

### O que NÃO entende (vira item sem quantidade, nome estranho ou fica de fora)

- `mg`, "dúzia", "meia dúzia", "metade", tamanhos como quantidade ("média", "grande" ficam no nome).
- Diferença entre colher de sopa e de chá (as duas são `colher`; a porção padrão do alimento manda).
- **Ceia** (o contrato só tem cafe/almoco/lanche/jantar: é ignorada, sem refeição) e "de manhã" não
  vira refeição.
- Datas/horas ("ontem", "às 8h": ficam no nome do alimento e a revisão mostra "desconhecido").
- Negação e correção ("sem açúcar", "não, foi 150"), listas com "ou", quantidades relativas ("o
  dobro").
- Alimentos **da própria pessoa** no vocabulário de separação de nomes colados (só os padrão;
  com "e"/vírgula tudo funciona).
- Número por extenso que o Google escreva errado ("duzentas e", "tresentos"), ordinais, "1 e pouco".
- "com" que deveria ser um prato só ("arroz com feijão" vira 2 itens sem quantidade — de propósito).
- Erros de reconhecimento do próprio Google ("cem" vs "sem"): a tela de revisão é a rede de segurança.

O casamento com a base é o de `@kcal/foods-core` (`matchFood`): nome/apelido exato → trecho →
trigramas ≥ 0,5. Não foi alterado: nenhum caso da bateria falhou ("frango grelhado", "ovos mexidos",
"batata doce", plural/acento passam).

## Outros

- `processText(deps, userId, texto, origem = "texto")`: `origem` `voz` quando o texto veio do
  reconhecimento do aparelho (gravada em `voice_logs.extracao_json.origem`).
- `processVoice` (áudio → STT) continua existindo, mas **só roda com `ENABLE_AI_VOICE=1`** no `rest-api`.
- Integrações são injetadas (`VoiceDeps`); o extrator por regras não toca o banco (o `vocabulary` é
  uma função injetada).
