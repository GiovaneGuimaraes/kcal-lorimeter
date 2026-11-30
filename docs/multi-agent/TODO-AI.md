# TODO-AI — fila pronta para executores

> **Só o orquestrador escreve aqui.** Cada item tem brief completo e nenhuma dependência aberta no
> `TODO-HUMAN.md`. Modelo de tarefa, níveis de verificação e roteamento: [`README.md`](./README.md).
>
> Estados: `PENDENTE` → `EM_ANDAMENTO` → (`BLOQUEADA`) → `EM_REVISAO` → sai daqui no merge | `CANCELADA`
>
> Tarefa concluída **sai deste arquivo**: o registro é a PR e o git.

---

## Fila — Onboarding (desenho: [`docs/ONBOARDING.md`](../ONBOARDING.md), "§" = seção dele)

Decisões H-015 a H-021 respondidas. PRs por onda: (1) T-026 a T-032 · (2) T-033 a T-037 · (3) T-038.
Regras de todas: dado de saúde nunca em log; `userId` só do token; nenhum LLM; dado inventado em teste.

### T-026 — `@kcal/energy-core`: cálculo da meta sugerida
- **Status**: PENDENTE · **Complexidade**: alta · **Depende de**: —
- **Objetivo**: package puro (molde `nutrition-core`) com as funções do § 2.2, uma por arquivo.
- **Propósito**: a meta sugerida sai de código determinístico e testado.
- **Fora de escopo**: banco, rotas, Zod, recalibração.
- **Arquivos-alvo**: `packages/energy-core/**`, `pnpm-lock.yaml`.
- **Critério de aceite**: casos do § 2.2 com valores exatos (caso 1 corrigido no topo do doc), piso, `semDeficitSeguro`, idade < 18, aniversário, 29/02. `pnpm --filter @kcal/energy-core test`.
- **Verificação**: 1.

### T-027 — Contratos de perfil, pesagem e sugestão no `@kcal/shared`
- **Status**: PENDENTE · **Complexidade**: média · **Depende de**: —
- **Objetivo**: `src/profile.ts` com os schemas do § 5 "Contratos"; `origem` opcional em `SetGoalSchema`/`GoalDtoSchema`.
- **Propósito**: API, cores e app no mesmo contrato, mensagens pt-BR.
- **Fora de escopo**: rotas, banco, telas.
- **Arquivos-alvo**: `packages/shared/src/{profile,goals,index}.ts`, `test/profile.test.ts`.
- **Critério de aceite**: faixas do § 1, `.strict()`, coerência alvo × objetivo, testes de goals intactos. `pnpm --filter @kcal/shared test`.
- **Verificação**: 1.

### T-028 — Migração 0001: `user_profiles`, `weight_logs`, `daily_goals.origem`
- **Status**: PENDENTE · **Complexidade**: alta · **Depende de**: —
- **Objetivo**: schema do § 5 + `db:generate`.
- **Propósito**: guardar perfil parcial, pesagens e origem da meta sem perder dado de quem já usa.
- **Fora de escopo**: cores, rotas, backfill.
- **Arquivos-alvo**: `packages/db/src/schema.ts`, `packages/db/migrations/**`, `packages/db/test/**`.
- **Critério de aceite**: banco só com a `0000` (usuário + meta) → `0001` → `origem='manual'`; reabrir não falha; checks, `unique(user_id,data)`, cascade. `pnpm --filter @kcal/db test`.
- **Verificação**: 1.

### T-029 — `@kcal/profile-core`: perfil, estado do onboarding, pesagens
- **Status**: PENDENTE · **Complexidade**: alta · **Depende de**: T-027, T-028
- **Objetivo**: funções do § 5 "Cores" (upsert parcial, concluir/pular, pesagem por dia).
- **Propósito**: uma fonte de verdade por pessoa, isolada por `user_id`.
- **Fora de escopo**: cálculo de meta, rotas.
- **Arquivos-alvo**: `packages/profile-core/**`.
- **Critério de aceite**: duas pessoas isoladas; parcial não apaga campo; pesagem do dia sobrescreve; concluir incompleto lista `faltando`.
- **Verificação**: 1.

### T-030 — `goals-core`: `origem` e `suggestGoalForUser`
- **Status**: PENDENTE · **Complexidade**: média · **Depende de**: T-026, T-029
- **Objetivo**: `setGoal`/`toGoal` com `origem`; sugestão = perfil + última pesagem + `sugerirMeta`.
- **Propósito**: sugestão calculada no servidor a partir do que está salvo, sem gravar meta.
- **Fora de escopo**: rotas.
- **Arquivos-alvo**: `packages/goals-core/**`.
- **Critério de aceite**: origem default `manual`; sugestão = energy-core; incompleto → `faltando`; nada inserido.
- **Verificação**: 1.

### T-031 — Rotas `/profile`, `/profile/onboarding`, `/profile/weights`
- **Status**: PENDENTE · **Complexidade**: média · **Depende de**: T-029
- **Objetivo**: rotas do § 5 espelhando `goals.ts`.
- **Propósito**: o app salva cada passo e as pesagens.
- **Fora de escopo**: sugestão, telas.
- **Arquivos-alvo**: `packages/rest-api/src/{app.ts,routes/profile.ts}`, `test/profile.test.ts`, `README.md`.
- **Critério de aceite**: GET 200 com nulos; PATCH parcial; 409 `faltando`; isolamento; 401; peso não aparece no `console` num erro forçado.
- **Verificação**: 1 e 2 (curl PATCH + GET).

### T-032 — `GET /goals/suggestion` e `origem` no `PUT /goals`
- **Status**: PENDENTE · **Complexidade**: média · **Depende de**: T-030
- **Objetivo**: sugestão 200 / 409 `faltando` / 422 idade; PUT aceita `origem`.
- **Propósito**: o app mostra a sugestão e grava pelo caminho de hoje.
- **Fora de escopo**: `GET /goals` (404 sem meta continua).
- **Arquivos-alvo**: `packages/rest-api/src/routes/goals.ts`, `test/goals.test.ts`.
- **Critério de aceite**: três status; `data` da query na idade; PUT sem `origem` → `manual`; sugestão não grava.
- **Verificação**: 1.

### T-033 — App: cliente de perfil e gate do onboarding
- **Status**: PENDENTE · **Complexidade**: média · **Depende de**: T-031
- **Objetivo**: `api/profile.ts`, `ProfileProvider`, `proximoPasso()` puro, `_layout` com os dois `Stack.Protected` (§ 4).
- **Propósito**: quem não concluiu nem pulou cai no passo certo; quem concluiu nunca vê.
- **Fora de escopo**: conteúdo das telas.
- **Critério de aceite**: gate pendente/concluído/pulado/erro de rede; `proximoPasso` por campo; sessão salva antiga válida.
- **Verificação**: 1.

### T-034 — App: `OptionList` e passos 1–2 (objetivo, corpo)
- **Status**: PENDENTE · **Complexidade**: média · **Depende de**: T-033
- **Objetivo**: § 4 passos 1–2, PATCH a cada passo, "PULAR POR AGORA", consentimento (H-021).
- **Propósito**: começar o onboarding no visual Cartaz salvando no servidor.
- **Fora de escopo**: passos 3–6.
- **Critério de aceite**: RNTL: PATCH com enum; vírgula decimal; erro de faixa; voltar preserva; pular.
- **Verificação**: 1.

### T-035 — App: passos 3–5 (nascimento/sexo, rotina, alvo/ritmo)
- **Status**: PENDENTE · **Complexidade**: média · **Depende de**: T-034
- **Objetivo**: § 4 passos 3–5; data em 3 campos.
- **Propósito**: completar os dados do cálculo com pouca digitação.
- **Fora de escopo**: passo 6, perfil.
- **Critério de aceite**: 31/02 recusado; "Prefiro não dizer" → `nao_informado`; manter/acompanhar pula o 5; alvo incoerente → mensagem neutra.
- **Verificação**: 1.

### T-036 — App: passo 6 "SUA META" e conclusão
- **Status**: PENDENTE · **Complexidade**: média · **Depende de**: T-032, T-035
- **Objetivo**: § 4 passo 6: sugestão, "COMO CALCULAMOS", aviso, ajustar, "MANTER MINHA META", menor → manual; PUT + concluir.
- **Propósito**: sair do onboarding com uma meta confirmada pela pessoa.
- **Fora de escopo**: card de peso.
- **Critério de aceite**: sem editar → `sugerida`; editado → `manual`; manter não chama PUT; repetir não duplica.
- **Verificação**: 1 e 4 (onboarding no Expo Go).

### T-037 — App: tela `/perfil`
- **Status**: PENDENTE · **Complexidade**: média · **Depende de**: T-033
- **Objetivo**: § 4 "Editar depois"; iniciais abrem `/perfil`.
- **Propósito**: editar depois sem refazer o onboarding.
- **Fora de escopo**: gráfico, apagar conta.
- **Critério de aceite**: editar atividade não muda a meta; pesar → POST com `todayLocal()`; sair zera a revisão.
- **Verificação**: 1.

### T-038 — App: card de peso e objetivo no painel
- **Status**: PENDENTE · **Complexidade**: baixa · **Depende de**: T-033
- **Objetivo**: § 3 v1 itens 3–4, só no dia de hoje; sem pesagem → "REGISTRAR PESO".
- **Propósito**: ligar o consumo ao objetivo sem mudar herói nem tom.
- **Fora de escopo**: gráfico, média, previsão, cor de alerta.
- **Critério de aceite**: RNTL com pesagens inventadas; dia passado sem card; sem perfil não quebra.
- **Verificação**: 1.
