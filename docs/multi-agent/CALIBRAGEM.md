# Calibragem dos modelos

O dado que ajusta o roteamento de [`README.md`](./README.md) § "Roteamento de modelos". Só entra
aqui o que **muda uma decisão futura** de roteamento; o resto vai no corpo da PR.

## Placar

| Tarefa | Complexidade | Executor | Ciclos | Reprovações (causa) |
|---|---|---|---|---|
| T-001 scaffold | alta | Opus 5.5 | 1 | 0 — 4 sugestões (AGENTS.md do template, conflito de CLAUDE.md por base antiga do worktree) |
| T-009 stt | média | Sonnet 5.5 | 1 | 0 — 3 sugestões (redact no corpo do 401, casos de teste extras) |
| T-004 nutrition-core | alta | Opus 5.5 | 1 | 0 — 2 sugestões (ordem da multiplicação, alias de tipo) |
| T-003 db | alta | Opus 5.5 | 1 | 0 — 3 sugestões (CHECK refeicao, testes cascade, índice food_id) |
| T-010 llm | alta | Opus 5.5 | 1 | 0 — 3 sugestões (sentinela de quantidade não dita) |
| T-002 seed | média | Sonnet 5.5 | 1 | 0 — dados de memória do modelo (H-009) |
| T-005 auth | alta | Opus 5.5 | 1 | 0 — 2 sugestões (log do onError, dev:api não exercitado) |
| T-007 goals | média | Sonnet 5.5 | 1 | 0 — 2 sugestões (fuso de "hoje") |
| T-006 foods | alta | Opus 5.5 | 1 | 0 — 3 sugestões (falso positivo por trigramas) |
| T-008 entries | alta | Opus 5.5 | 1 | 0 — 3 sugestões (semântica do PATCH documentada) |
| T-011 voice | alta | Opus 5.5 | 1 | 0 — 2 sugestões (log com causa sensível, corrigido inline) |
| T-012 app login/gravação | alta | Opus 5.5 | 1 | 0 — nível 4 pendente |
| T-013 app revisão | alta | Opus 5.5 | 1 | 0 — 3 sugestões; achou 2 lacunas de contrato (T-017) |
| T-014 app painel | média | Opus 5.5 | 1 | 0 — 3 sugestões |
| T-017 voice_log confirmado | média | Sonnet 5.5 | 1 | 0 |
| T-019 log 500 | média | Sonnet 5.5 | 1 | 0 |
| T-018 correções app | média | Sonnet 5.5 | 1 | 0 |
| T-020 macros na revisão | alta | Opus 5.5 | 1 | 0 |
| T-021 tema D | alta | Opus 5.5 | 1 | 0 — sem prints (sem web) |
| T-022 telas simples D | alta | Opus 5.5 | 1 | 0 |
| T-024 revisão D | alta | Opus 5.5 | 1 | 0 |
| T-023 painel D | alta | Opus 5.5 | 1 | 0 |
| T-026 energy-core | alta | Opus 5.5 | 1 | 0 — revisor Opus refez as contas; spike tinha caso 1 errado (pego pelo orquestrador) |
| T-027 shared perfil | média | Sonnet 5.5 | 1 | 0 — 7 sugestões (refines do Zod 4 rodam após falha) |
| T-028 migração 0001 | alta | Opus 5.5 | 1 | 0 — executor achou SQL quebrado do drizzle-kit (recriação com CHECK) |
| T-029 profile-core | alta | Opus 5.5 | 3 | 1 — pesagem deixava o perfil incoerente e travava todo PATCH (achado do próprio executor; regra "erro novo ou em campo enviado") |
| T-030 goals-core sugestão | média | Sonnet 5.5 | 2 | 0 — 4 testes extras pedidos (idade > 100, schema estrito, origem default, ritmo) |
| T-031 rotas /profile | média | Sonnet 5.5 | 1 | 0 — 3 sugestões (schema do 400 de coerência no shared, data local no app) |
| T-032 rota sugestão | média | Sonnet 5.5 | 2 | 1 — data de nascimento fixa no teste (envelhece em 2028) e 29/02 |
| T-033 gate do onboarding | média→alta | Opus 5.5 | 2 | 0 — setProfile de sessão antiga travava o gate (corrigido antes do merge) |
| T-034 a T-036 telas | média (3 juntas) | Opus 5.5 | 3 | 1 — origem "sugerida" por igualdade de números, não por "não editou"; teste de data local sem relógio fixo |
| T-037 perfil | média | Sonnet 5.5 | 2 | 1 — erro de coerência em campo oculto descartado em silêncio |
| T-038 card de peso (+ gate, passo 2, pular) | baixa→alta (com gate) | Opus 5.5 | 2 | 0 — 5 sugestões; 2 aplicadas (rótulo "Pular este passo", rodapé bloqueado ao pular) |

## Onde as reprovações caem

> **Dado real (2026-11-13, 22 tarefas, 22 ciclos, 0 reprovações).** Nenhuma reprovação; o custo foi
> conflito trivial de merge entre executores paralelos e dois achados de contrato entre packages
> (T-013 → T-017), que o revisor de uma tarefa isolada não vê. Hipótese original abaixo ainda não
> testada: as telas de gravação/revisão só foram verificadas com mocks (nível 4 pendente, H-010).
>
> Preencher a partir das reprovações reais. No vetor-wallet, depois de 20 ciclos, **nenhuma**
> reprovação caiu em cálculo — todas caíram em **estado assíncrono, gates de render e consistência
> entre N arquivos**, onde lint, build e suíte passam verdes com o código errado. A hipótese para
> este repo: o equivalente aqui é o **fluxo de gravação/upload no app Expo** e a **tela de
> revisão** (estado assíncrono). Confirmar ou derrubar com dados.

> **Onda 1b (2026-11-29).** As duas reprovações caíram em **estado entre funções** (pesagem × PATCH
> do perfil) e **teste dependente do relógio**, não em cálculo. Sonnet segurou bem as rotas.

> **Onda 2 (2026-11-30).** As três reprovações caíram em **estado entre telas/campos** (erro em campo
> oculto, origem da meta, gate com sessão trocada). Os prints acharam o que a suíte não acha: rótulo
> truncado em `SegmentedRow` de 4 opções longas e título cortado na `TopBar`.

## Versões dos prompts

Toda alteração em `.claude/agents/executor.md` ou `revisor.md` ganha uma linha aqui.

| Data | Arquivo | O que mudou | Por quê |
|---|---|---|---|
| 2026-11-08 | `executor.md`, `revisor.md` | Versão inicial, adaptada do vetor-wallet | Fase 0 |
| 2026-11-08 | `revisor.md` | Checa chave/segredo no bundle do app Expo | Mobile decidido como Expo (H-001): tudo no app é público |
