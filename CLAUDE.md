# CLAUDE.md — kcal-lorimeter

Contador de calorias por voz. O que o produto é: [`docs/PRODUTO.md`](docs/PRODUTO.md). Como o
trabalho é feito: [`docs/multi-agent/README.md`](docs/multi-agent/README.md).

**Leitura obrigatória de todo agente (orquestrador, executor e revisor) antes de qualquer tarefa.**

## Estado

**MVP + visual D "Cartaz" integrados (T-001 a T-024); onboarding (T-026 a T-038, `docs/ONBOARDING.md`) nas PRs #4–#6 e na PR 3 do onboarding.** Tokens e componentes em
`packages/mobile/src/ui/{theme,components,choice,logo}.tsx`; telas só compõem (nada de cor solta). Monorepo pnpm (Node 22+, pnpm 10), comandos na raiz:

| Comando | O que faz |
|---|---|
| `pnpm install` | instala tudo (lockfile único; `.npmrc` com `node-linker=hoisted` por causa do Expo) |
| `pnpm build` | `tsc` para `dist/` em `shared` e `rest-api`; `tsc --noEmit` no `mobile` |
| `pnpm lint` | `biome lint .` |
| `pnpm format:check` | `biome format .` (`pnpm format` corrige) |
| `pnpm test` | Jest em todos os packages (`pnpm -r --if-present test`) |
| `pnpm dev:api` | sobe a `rest-api` em `http://localhost:${PORT:-3000}` com `tsx watch` |

CI em `.github/workflows/ci.yml` (push e PR): `install --frozen-lockfile`, `lint`, `format:check`,
`test`, `build`.

```
biome.json · tsconfig.base.json (strict) · pnpm-workspace.yaml · .env.example
packages/
  shared/    @kcal/shared    — schemas Zod/tipos; src/, test/, jest (ts-jest)
  rest-api/  @kcal/rest-api  — Hono; createApp({db,jwtSecret}); src/env.ts; routes/ + middleware/require-user.ts; README com os endpoints
  db/        @kcal/db        — Drizzle + better-sqlite3; createDb({path}); migrations/ versionado (pnpm --filter @kcal/db db:generate; confira o SQL: coluna nova com CHECK sai como recriação quebrada → use ADD COLUMN, ver 0001)
  nutrition-core/ @kcal/nutrition-core — funções puras de macros (gramsFromQuantity, macrosForGrams, sumMacros, formatMacros)
  energy-core/ @kcal/energy-core — meta sugerida, funções puras (idadeEm, tmbMifflin, gastoDiario, kcalAlvo com piso, pesoReferencia, dividirMacros, sugerirMeta) + constantes para "COMO CALCULAMOS"
  stt/       @kcal/stt       — (desligado por padrão; só com ENABLE_AI_VOICE=1) transcribe() Whisper (fetch injetado) + createFakeTranscriber
  llm/       @kcal/llm       — (desligado por padrão; só com ENABLE_AI_VOICE=1) createItemExtractor({client}) com Claude Haiku 5.5, saída estruturada Zod; define a interface `ItemExtractor`
  auth-core/ @kcal/auth-core — scrypt + JWT (jose v5); registerUser, authenticate, signSession, verifySession
  foods-core/ @kcal/foods-core — listFoods, createFood, updateFood, matchFood (exato → trecho → trigramas ≥ 0,5), normalizeFoodText
  goals-core/ @kcal/goals-core — setGoal, getGoalForDate (vigente ≤ data)
  profile-core/ @kcal/profile-core — getProfile, updateProfile (upsert parcial + coerência), setOnboardingState, logWeight/listWeights/latestWeight
  voice-core/ @kcal/voice-core — processText (origem `voz`/`texto`)/processVoice/discardVoiceLog; createRuleExtractor (extração por REGRAS, sem LLM, padrão) em src/rules/ — ver packages/voice-core/CLAUDE.md; VoiceReview com precisaPeso e macros por item (nutrition-core); áudio nunca em disco
  entries-core/ @kcal/entries-core — createEntry (com voiceLogId marca o voice_log como confirmado)/updateEntry/deleteEntry com snapshot, getDaySummary; PATCH só de refeição/data NÃO recalcula o snapshot
  mobile/    @kcal/mobile    — Expo SDK 58 + Expo Router (src/app/): login, cadastro, index (gravador + painel do dia), revisao, meta, lancamento, onboarding/*, perfil, sugestao; src/api (client com token em expo-secure-store), src/auth, src/profile (ProfileProvider), src/onboarding, src/voice, src/day, src/ui; metro.config.js resolve @kcal/* pela condição "source"; jest-expo + RNTL
```

Package novo: copie `shared` (ou `rest-api`) — `package.json` com `build`/`test`,
`tsconfig.json` (typecheck + testes), `tsconfig.build.json` (emite `dist/`), `jest.config.js`,
testes em `test/`. Dependência entre packages com `workspace:*`; os packages expõem a condição
`"source"` em `exports` para que testes e `dev:api` usem o `src/` sem build prévio.

## Stack (decidida — H-001, H-001b, H-002, H-003, H-004, H-005)

- **Monorepo pnpm**, TypeScript `strict` em tudo, lockfile único na raiz. `.npmrc` com
  `node-linker=hoisted` (exigência do Expo em monorepo). Lint e formatação com **Biome**.
  Testes com **Jest** (`ts-jest` no back-end, `jest-expo` no app). Validação de entrada e de
  contratos externos com **Zod**. CI no GitHub Actions: `build`, `lint`, `format:check`, `test`.
- `packages/mobile` — app **Expo** (React Native, iOS e Android): **Expo Router**, **`expo-speech-recognition`**
  (reconhecimento de fala nativo do Android/Google, no aparelho; módulo nativo → exige development build), testes com `jest-expo` + React Native Testing Library. Builds com EAS quando chegar
  a hora (H-007). Para desenvolver: Expo Go ou development build.
- `packages/rest-api` — HTTP fino com **Hono** sobre `@hono/node-server`. **Roda local**
  (`pnpm dev:api`); hospedagem fica para depois. Autentica, valida entrada (Zod), chama os cores e
  traduz erro em status.
- `packages/db` — **SQLite local** com `better-sqlite3` + **Drizzle ORM**; migrações geradas pelo
  `drizzle-kit` e versionadas em `packages/db/migrations`. Arquivo do banco em `data/` (fora do
  git). Testes usam `:memory:`. Troca para Postgres só quando o app crescer (o Drizzle facilita).
- `packages/*-core` — lógica de domínio, **uma função por arquivo**, banco **injetado** (`db`),
  testes fora do `src/`.
- `packages/shared` — tipos e schemas Zod compartilhados (API ↔ app ↔ cores).
- `packages/auth-core` — autenticação **própria**: e-mail + senha (hash com `scrypt` do Node),
  sessão por JWT (`jose`). Multiusuário desde o schema.
- **Voz (decisão do dono, 2026-12-08): sem OpenAI e sem Anthropic.** O app usa o reconhecimento de
  fala **nativo do Android (Google)**, no aparelho, e manda só o **texto** para `POST /voice/text`
  (origem `voz`); o servidor extrai os itens por **regras** (`createRuleExtractor`, voice-core) e cruza
  com o banco de alimentos. Os dois packages abaixo seguem no repo, **desligados por padrão**
  (`ENABLE_AI_VOICE=1` + chave os liga); candidatos a remoção no `BACKLOG.md`.
- `packages/stt` — transcrição por **API hospedada** (OpenAI Whisper, `language=pt`) atrás da
  interface `transcribe(audio) → texto`. O áudio bruto é **apagado** depois de transcrito; só o
  texto fica no `voice_logs`.
- `packages/llm` — extração de itens com **Claude Haiku 5.5** (`claude-haiku-5-5`) via
  `@anthropic-ai/sdk`, saída estruturada validada por schema Zod. O LLM devolve só
  `{alimento, quantidade, unidade, refeicao?}`.
- **Alimentos padrão** (268; origem, licenças e método em [`packages/db/FONTES.md`](packages/db/FONTES.md)): fonte **TACO** (Unicamp) para in natura e preparados; **TBCA não pode ser usada** (licença paga); industrializado
  genérico (whey, pasta de amendoim) com fonte "rótulo médio".

Módulos previstos: `auth-core`, `foods-core` (base + casamento por nome), `nutrition-core`
(cálculo de macros, funções puras), `entries-core` (lançamentos e totais do dia), `goals-core`,
`voice-core` (orquestra texto → extração por regras → casamento), `stt` e `llm` (integrações, desligadas).

## Regras que já valem

- **Quem interpreta não calcula** (ver `docs/PRODUTO.md` § Princípios). A fala vira texto no
  aparelho e o texto vira itens por regras; nenhum valor nutricional sai de IA nenhuma. Cálculo de macros é função pura, testada com casos de borda (0 g, porção, arredondamento).
- **Isolamento por `user_id`** em toda leitura e escrita de dado da pessoa. Alimento padrão tem
  `user_id` nulo; consulta de alimentos devolve padrões + os da própria pessoa.
- **Lançamento guarda snapshot dos macros**: editar um alimento não reescreve dias passados.
- **Valores nutricionais**: guarde por 100 g, com arredondamento só na exibição (1 casa decimal
  para gramas, inteiro para kcal). Alimento padrão cita a **fonte** do valor.
- **Segredos** (`JWT_SECRET`; `OPENAI_API_KEY`/`ANTHROPIC_API_KEY` só existem para o caminho de IA, desligado por padrão e **não necessário** para a voz) só em `.env` fora do git; o
  repo tem `.env.example`.
- **Dado sensível não entra em arquivo versionado, PR nem commit**: áudio, transcrição ou
  lançamento real de alguém. Teste usa dado inventado.
- Texto de interface em **pt-BR**.
- **Mobile**: segredo **nunca** vai no bundle do app — tudo que estiver no app Expo, inclusive
  variável `EXPO_PUBLIC_*`, é público. O app fala só com a nossa API e **nunca envia áudio**: só o
  texto reconhecido pelo serviço de voz do Android.
- **Integrações (`stt`, `llm`) nunca tocam o banco**: traduzem o mundo externo em tipos nossos e
  devolvem; quem persiste é o core. O cliente externo é **injetado** para o teste mockar.

## Política de testes

Toda mudança de comportamento vem com **teste automatizado**, ou com a justificativa explícita, no
relatório e na PR, de por que não tem. Cálculo, casamento de alimentos e parsing da extração são
os pontos onde teste é obrigatório. Chamadas a STT/LLM são **mockadas** nos testes unitários; o
contrato (o JSON que o LLM devolve) é validado por schema no código, não confiado.

## Documentos

| Arquivo | Conteúdo |
|---|---|
| `docs/PRODUTO.md` | Visão, funcionalidades, fluxo de voz, modelo de dados |
| `docs/ONBOARDING.md` | Desenho do onboarding: dados, fórmulas da meta sugerida, telas, schema, rotas |
| `docs/multi-agent/README.md` | Papéis, os três arquivos de estado, o loop, roteamento de modelos |
| `docs/multi-agent/ORQUESTRADOR.md` | Guia e estado atual para a sessão orquestradora |
| `docs/multi-agent/TODO-AI.md` | Fila de tarefas prontas para executores |
| `docs/multi-agent/BACKLOG.md` | Ideias e tarefas ainda sem brief pronto |
| `docs/multi-agent/TODO-HUMAN.md` | Decisões e pendências que só o humano resolve |
| `docs/multi-agent/CALIBRAGEM.md` | Placar dos modelos e versões dos prompts dos agentes |
| `.claude/agents/executor.md`, `revisor.md` | Prompts dos subagentes |
