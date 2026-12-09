# kcal-lorimeter — o produto

Fonte de verdade sobre **o que** o app é. O **como** técnico vive no [`CLAUDE.md`](../CLAUDE.md);
o **quando**, em [`multi-agent/TODO-AI.md`](multi-agent/TODO-AI.md) e
[`multi-agent/BACKLOG.md`](multi-agent/BACKLOG.md). Mudar algo aqui é decisão de produto: passa
pelo humano (`TODO-HUMAN.md`).

## Problema

Contar calorias funciona, mas registrar cada refeição é chato: abrir o app, buscar o alimento,
digitar a quantidade, repetir para cada item. A maioria das pessoas desiste em poucos dias. Falar
"almocei 200 g de arroz, 150 g de frango e uma batata média" leva 5 segundos.

## Proposta

1. A pessoa **fala** o que comeu: alimento, quantidade e, se quiser, a refeição.
2. O **reconhecimento de fala do próprio Android (Google)**, feito no aparelho, transforma a fala em texto; um **analisador por regras** (sem LLM) extrai os itens (alimento + quantidade + unidade).
3. Cada item é **casado com um alimento do banco** (padrão do app ou criado pela própria pessoa).
4. A pessoa **confere e confirma** a lista antes de salvar: corrige um item, remove outro ou cria
   um alimento que o app não conhece.
5. O app **calcula os macros** de forma determinística e soma no **painel do dia** contra a meta.

## Princípios (valem para toda tarefa)

- **Quem interpreta não calcula.** Desde 2026-12-08 (decisão do dono) não há IA generativa no
  fluxo: o texto reconhecido vira `{alimento, quantidade, unidade}` por **regras** e é cruzado com o
  banco de alimentos. Kcal e macros vêm **sempre** do banco, multiplicados por uma função pura
  (`macros_por_100g × gramas / 100`). Nada **inventa** valor nutricional.
- **Nada é salvo sem confirmação.** A transcrição e a extração erram ("cem" vs "sem", "frango" vs
  "frango empanado"). A tela de revisão é parte do fluxo principal, não um detalhe.
- **Alimento desconhecido vira cadastro, não chute.** Se o item não casa com nada, o app pede para a
  pessoa informar os macros (ou escolher um alimento parecido). O cadastro fica salvo para a
  próxima vez.
- **Digitar é sempre uma alternativa.** Todo lançamento por voz também pode ser feito por texto ou
  manualmente (o áudio pode falhar, o lugar pode ser barulhento).
- **Dado de saúde é sensível.** O app nunca grava nem envia áudio ao nosso servidor: só recebe o
  texto reconhecido. O reconhecimento é do serviço de voz do Android/Google (o áudio pode ir ao
  Google; política de privacidade em `TODO-HUMAN.md`). Dados de uma pessoa nunca aparecem para outra.

## Funcionalidades

### MVP (primeira versão utilizável)

| # | Funcionalidade | Detalhe |
|---|---|---|
| F1 | Conta e login | Cada pessoa vê só os próprios dados. |
| F2 | Meta diária (sugerida ou manual) | Kcal + gramas de proteína, carboidrato e gordura. O app **sugere** uma meta calculada a partir do perfil (F9); a pessoa confirma ou edita. Sempre editável; meta manual abaixo do piso de segurança é permitida, com aviso neutro. |
| F3 | Base de alimentos padrão | Pré-carregada com os mais comuns (arroz, feijão, frango, ovo, batata, batata-doce, aveia, banana, whey…), macros por 100 g, com a fonte de cada valor. |
| F4 | Alimentos da pessoa | Ela cadastra o próprio alimento (nome, apelidos, macros por 100 g ou por porção). Visível só para ela. |
| F5 | Lançamento por voz | Falar → reconhecimento nativo do Android (texto no aparelho) → extração por regras → casar com alimentos → tela de revisão → salvar. |
| F6 | Lançamento por texto/manual | Mesma tela de revisão, entrada digitada ou busca de alimento. |
| F7 | Painel do dia | Total consumido × meta (kcal e macros), lista de lançamentos agrupada por refeição, editar/apagar lançamento. |
| F8 | Histórico | Navegar entre dias. |
| F9 | Onboarding | Objetivo (perder peso, manter o peso, ganhar massa, só acompanhar), peso, altura, nascimento, sexo para o cálculo, atividade e, se quiser, peso-alvo e ritmo → meta sugerida que a pessoa confirma. Opcional (decisão do dono, 2026-12-06): composição corporal — a pessoa escolhe a silhueta que mais se parece com a dela e/ou informa o percentual de gordura, para a meta usar massa magra. Pulável; editável depois no perfil. Pesagem (uma por dia) e card de peso no painel. Desenho em [`ONBOARDING.md`](ONBOARDING.md). |

### Depois do MVP (candidatas — ver `BACKLOG.md`)

Porções caseiras ("1 colher de sopa", "1 concha", "1 unidade média"), refeições salvas/favoritas
("meu café de sempre"), gráficos semanais, código de barras, foto do prato, sugestão de macros
para alimento desconhecido a partir de tabela oficial, exportar dados.

## Fluxo do lançamento por voz

```
[falar] ──► [reconhecimento de fala do Android (Google), no aparelho, pt-BR] ──► texto
                                                          │   (só o texto vai à nossa API)
                                                          ▼
                                    [extração por regras, sem LLM — voice-core]
                                    [{ "alimento": "arroz branco cozido",
                                       "quantidade": 200, "unidade": "g" }, …]
                                                          │
                                                          ▼
                    [casamento com o banco: nome + apelidos, depois busca aproximada]
                         │                         │                         │
                   casou com 1             vários candidatos            nenhum
                         │                         │                         │
                         ▼                         ▼                         ▼
                 item pronto            pessoa escolhe na revisão   pessoa cadastra ou troca
                         └─────────────────────────┴─────────────────────────┘
                                                   ▼
                                     [tela de revisão — confirma]
                                                   ▼
                     [salva lançamentos com snapshot dos macros calculados]
                                                   ▼
                                           [painel do dia]
```

**Extração por regras**: entende números em dígitos e por extenso ("duzentos", "cento e vinte",
"meio", "um e meio"), g/kg/ml/l, scoop, colher, fatia, xícara, concha, contagem direta ("2 ovos"),
separa itens por "e", vírgula, "mais" e "com", ignora verbos e enchimento e reconhece a refeição
dita. **Sem quantidade dita** (ou 0/negativa), o item vem marcado como "quantidade não informada":
não é assumida nenhuma porção, nenhum macro é calculado nem somado, e a revisão exige a pessoa
informar o peso ou a porção antes de salvar. O que entende e o que não entende: `packages/voice-core/CLAUDE.md`. O caminho com IA (Whisper + Claude) continua no repo,
desligado, e só liga por `ENABLE_AI_VOICE=1` no servidor.

**Snapshot dos macros no lançamento**: o lançamento guarda os valores calculados no momento em que
foi salvo. Se a pessoa editar o alimento depois, os dias passados não mudam.

**Unidades no MVP**: gramas (`g`) e mililitros (`ml`, tratado como grama para líquidos comuns,
salvo densidade cadastrada). "Unidade"/"scoop"/"fatia" só valem quando o alimento tem uma
**porção padrão** cadastrada em gramas (ex.: whey, 1 scoop = 30 g), e só quando a pessoa **disse** a
contagem. Sem porção cadastrada, a revisão pede o peso; sem quantidade dita, a revisão pede a
quantidade (nunca assume 1 unidade).

## Modelo de dados (rascunho — o schema definitivo sai na tarefa de banco)

| Entidade | Campos principais |
|---|---|
| `users` | id, email, nome, criado_em |
| `daily_goals` | user_id, kcal, proteina_g, carbo_g, gordura_g, vigente_desde, origem (`manual` / `sugerida`) |
| `user_profiles` | user_id, objetivo, altura_cm, nascimento, sexo_calculo, atividade, peso_alvo_kg, ritmo, onboarding_concluido_em, onboarding_pulado_em (dado de saúde: nunca em log) |
| `weight_logs` | user_id, data, peso_kg — uma pesagem por dia (registrar de novo sobrescreve) |
| `foods` | id, **user_id (nulo = alimento padrão)**, nome, apelidos[], kcal/proteina/carbo/gordura **por 100 g**, porcao_padrao_g (opcional), nome_porcao, fonte |
| `voice_logs` | id, user_id, transcricao, extracao_json, status (`pendente` / `confirmado` / `descartado`), criado_em |
| `meal_entries` | id, user_id, data, refeicao, food_id, gramas, **kcal/proteina/carbo/gordura calculados (snapshot)**, origem (`voz` / `texto` / `manual`), voice_log_id |

Toda consulta de `foods` para uma pessoa retorna **padrões + os dela**, nunca os de outra pessoa.

## Fora do escopo do produto (por ora)

- Dieta, cardápio ou orientação nutricional. A **meta sugerida** (F9, decisão H-015) é uma estimativa
  por fórmula (Mifflin-St Jeor + fator de atividade), com piso de segurança e o aviso "não substitui
  orientação de um profissional de saúde"; nada é gravado sem a pessoa confirmar. Menor de 18 não
  recebe sugestão (só meta manual). Nenhum LLM participa do cálculo.
- Micronutrientes (vitaminas, sódio, fibras) — candidato futuro.
- Integração com balança, wearable ou app de academia.
