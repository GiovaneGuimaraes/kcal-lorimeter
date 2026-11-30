# TODO-AI — fila pronta para executores

> **Só o orquestrador escreve aqui.** Cada item tem brief completo e nenhuma dependência aberta no
> `TODO-HUMAN.md`. Modelo de tarefa, níveis de verificação e roteamento: [`README.md`](./README.md).
>
> Estados: `PENDENTE` → `EM_ANDAMENTO` → (`BLOQUEADA`) → `EM_REVISAO` → sai daqui no merge | `CANCELADA`
>
> Tarefa concluída **sai deste arquivo**: o registro é a PR e o git.

---

## Fila — Onboarding (desenho: [`docs/ONBOARDING.md`](../ONBOARDING.md), "§" = seção dele)

Decisões H-015 a H-021 respondidas. T-026 a T-028 na PR 1a (#4), T-029 a T-032 na PR 1b (#5). T-033 a T-037b na PR 2 (#6). PR 3 = T-038 + gate decidido só no boot/login + passo 2 sem regravar peso + "PULAR POR AGORA" nos passos 2–5. PRs: (1b) T-029 a T-032 · (2) T-033 a T-037 · (3) T-038.
Regras de todas: dado de saúde nunca em log; `userId` só do token; nenhum LLM; dado inventado em teste.

**Contratos da 1b que o app (T-033+) precisa respeitar** (vêm das revisões):
- `PATCH /profile` manda **só os campos alterados**: um erro de coerência bloqueia se for novo ou se
  o campo dele foi enviado. Reenviar um `pesoAlvoKg` que ficou incoerente depois de uma pesagem é
  recusado (400 `{erro, erros:[{campo, mensagem}]}`); o perfil deve oferecer mudar ou limpar o alvo.
- Toda chamada que depende de "hoje" (`POST /profile/weights`, `GET /goals/suggestion`) manda
  `data` local (`todayLocal()`); o default da API é UTC.
- O tipo do 400 de coerência está declarado só na rota; se o app precisar, mova para `@kcal/shared`.

### T-038 — App: card de peso e objetivo no painel
- **Status**: EM_REVISAO (PR 3) · **Complexidade**: baixa · **Depende de**: T-033
- **Objetivo**: § 3 v1 itens 3–4, só no dia de hoje; sem pesagem → "REGISTRAR PESO".
- **Propósito**: ligar o consumo ao objetivo sem mudar herói nem tom.
- **Fora de escopo**: gráfico, média, previsão, cor de alerta.
- **Critério de aceite**: RNTL com pesagens inventadas; dia passado sem card; sem perfil não quebra.
- **Verificação**: 1.
