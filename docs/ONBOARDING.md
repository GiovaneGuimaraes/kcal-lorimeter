# Onboarding — desenho (objetivo + dados → meta sugerida → consumo)

> Fonte do desenho das tarefas T-026 a T-038 (`multi-agent/TODO-AI.md`). Vem do spike de
> 2026-11-29; o dono aprovou todas as recomendações (H-015 a H-021, em `multi-agent/TODO-HUMAN.md`
> § Resolvidos). O que o produto passa a ser está em [`PRODUTO.md`](PRODUTO.md) (F2, F9).
> Legenda: **[FATO]** = estava no código quando o spike foi feito · **[PROPOSTA]** = desenho aprovado.
>
> **Correção do orquestrador (2026-11-29)**: no caso "Perder padrão" da tabela do § 2.2 o spike
> listava P 126 · G 52 · C 224, o que ignora o teto de IMC 25 do `pesoReferencia` (70 kg em 165 cm
> é IMC 25,7 → peso de referência 68,0625 kg). Pela fórmula aprovada: **P 123 · G 52 · C 228**
> (carbo 227,5 com `roundHalfUp`). Vale a fórmula.

---

## 0. Pontos de partida (fatos que mudam o desenho)

- **[FATO] Conflito com o produto.** `docs/PRODUTO.md` § "Fora do escopo": *"Recomendação nutricional,
  dieta ou meta 'ideal' calculada pelo app — o app registra e soma, não prescreve. Meta é a pessoa que
  define."* Uma meta calculada a partir do objetivo **contradiz isso**. Nada deste spike entra na fila
  antes de o dono responder H-015 (§ 6). A proposta toda trata a meta calculada como **sugestão que a
  pessoa confirma ou edita**, o que mantém "a meta é a pessoa que define".
- **[FATO] Meta hoje** (`goals-core`): `daily_goals(user_id, kcal int, proteina_g, carbo_g, gordura_g,
  vigente_desde)`, sempre insere (histórico preservado), `getGoalForDate` pega a vigente ≤ data.
  `SetGoalSchema` (shared) exige **inteiros**: kcal 0–20000, macros 0–2000 g. `PUT /goals` e `GET /goals?data=`
  (404 sem meta). Não tem coluna de origem.
- **[FATO] Painel** (PR #3, `day/day-panel.tsx`): herói "AINDA CABEM" com `restante.kcal`; "PASSOU DE
  HOJE" em `danger`; sem meta → "SEM META" + botão "DEFINIR META". `DaySummaryDto` = `{data, consumido,
  meta|null, restante|null, refeicoes}`.
- **[FATO] Sessão no app** (`auth/session.tsx`): guarda `{token, user}` no SecureStore e valida com
  `AuthResponseSchema` no boot. **Não** chama `GET /me` no boot. Acrescentar campo obrigatório em
  `PublicUserSchema` faria sessões já salvas falharem o parse (a pessoa cai no login) → o flag de
  onboarding **não** deve ir no `user` da sessão.
- **[FATO] Gate de rotas** (`_layout.tsx`, PR #3): `Stack.Protected guard={signedIn}` / `guard={!signedIn}`.
- **[FATO] Migrações**: `createDb` roda o migrator do Drizzle a cada abertura (`__drizzle_migrations`
  garante idempotência); hoje só existe `0000_init.sql`.
- **[FATO] Log**: `app.onError` (PR #3) loga só nome do erro + id; nenhuma rota loga body.
- **[FATO] UI disponível**: `theme`, `textStyles`, `Button` (primário/secundário/perigo, `disabledReason`),
  `Field`, `ErrorMessage`, `TopBar`, `SegmentedRow` (escolha única em faixa, poucas opções curtas),
  `parseNumber` (vírgula decimal), `todayLocal()`. Menu de iniciais com "Sair" no cabeçalho do painel.
  Não há tela de perfil.
- **[FATO] "Hoje"**: a API usa data UTC como default; o app já manda `data` local (`todayLocal`).
  Item de fuso está no BACKLOG. **[PROPOSTA]** Toda rota nova que dependa de "hoje" (idade, pesagem)
  recebe `data` do app, como `/days`.

---

## 1. Dados a coletar [PROPOSTA]

### Obrigatórios (sem eles não há sugestão de meta)

| Dado | Por quê | Unidade / entrada | Validação (Zod, mensagem pt-BR) |
|---|---|---|---|
| **Objetivo** | escolhe o ajuste de kcal e a proteína | 1 de 4 (§ 2.1) | enum |
| **Peso atual** | Mifflin-St Jeor; proteína g/kg | kg, 1 casa, aceita vírgula | 30–300 kg |
| **Altura** | Mifflin-St Jeor; IMC de referência | cm, inteiro | 120–230 cm |
| **Data de nascimento** | idade muda todo ano; guardar idade envelhece | DD / MM / AAAA (3 campos numéricos, sem date picker → sem dependência nova) | data válida (reusa `IsoDateSchema`); idade 13–110 para guardar; **sugestão só 18–100** (H-019) |
| **Sexo para o cálculo** | constante da fórmula (+5 / −161) | Feminino · Masculino · Prefiro não dizer | enum `feminino` / `masculino` / `nao_informado` (este usa −78, a média) |
| **Nível de atividade** | fator do gasto diário | 1 de 5 com descrição concreta | enum (§ 2.2) |

Rótulo do sexo: **"SEXO PARA O CÁLCULO"**, com hint "A fórmula de gasto energético usa sexo biológico.
Se preferir não dizer, usamos a média." (decisão H-017).

### Opcionais (melhoram a sugestão, podem ser pulados)

| Dado | Por quê | Validação |
|---|---|---|
| **Peso-alvo** | referência de progresso no painel/perfil | 30–300 kg; coerente com o objetivo (perder → menor que o atual; ganhar → maior); **IMC do alvo ≥ 18,5** quando o objetivo é perder (H-018). Mensagem neutra: "Esse peso fica abaixo da faixa saudável para a sua altura." |
| **Ritmo** | tamanho do ajuste | `lento` / `padrao` (default) / `rapido` só para perder; `lento` / `padrao` para ganhar; ausente em manter/acompanhar |

**Composição corporal (decisão do dono, 2026-12-06 — antes estava fora da v1)**: tipo de corpo (silhueta 1–6) e/ou % de gordura, ambos opcionais (§ 2.4).

**Fora da v1**: circunferências, condição médica, gestação/lactação
(tratadas só como aviso no texto, § 6), passos/wearable.

Nome já existe em `users.nome` — não pergunta de novo.

---

## 2. Como o objetivo vira META (F2) [PROPOSTA]

Tudo em funções **puras** num package novo `@kcal/energy-core` (sem banco, uma função por arquivo,
igual ao `nutrition-core`). "IA interpreta, código calcula": nenhum LLM participa do onboarding.

### 2.1 Objetivos

| Valor | Rótulo na tela | Ajuste sobre o gasto | Proteína (g/kg de peso de referência) |
|---|---|---|---|
| `perder` | PERDER PESO | lento −10% · padrão −15% · rápido −20% | 1,8 |
| `manter` | MANTER O PESO | 0 | 1,6 |
| `ganhar` | GANHAR MASSA | lento +5% · padrão +10% | 1,8 |
| `acompanhar` | SÓ ACOMPANHAR | 0 (manutenção como referência) | 1,6 |

"Perder gordura" e "perder peso" viram uma opção só (para a conta, é o mesmo déficit). "Saúde/
acompanhar" = registrar sem empurrar para lado nenhum.

### 2.2 Funções e fórmulas

```
idadeEm(nascimento, hoje) → anos inteiros                      // hoje = data local do app
tmbMifflin({pesoKg, alturaCm, idade, sexo}) → kcal
   = 10·peso + 6,25·altura − 5·idade + s     s = +5 (masc) | −161 (fem) | −78 (nao_informado)
gastoDiario(tmb, atividade) → tmb × fator
   sedentario 1,2 · leve 1,375 · moderado 1,55 · alto 1,725 · muito_alto 1,9
kcalAlvo({gasto, tmb, objetivo, ritmo, sexo}) → {kcal, ajustePct, pisoAplicado, semDeficitSeguro}
   bruto = gasto × (1 + ajuste)
   piso  = max(tmb, pisoAbsoluto)   pisoAbsoluto = 1200 fem | 1500 masc | 1350 nao_informado
   se objetivo = perder e piso ≥ gasto → kcal = gasto, semDeficitSeguro = true
   senão kcal = max(bruto, piso), pisoAplicado = bruto < piso
   kcal arredondado para múltiplo de 10 (roundHalfUp do nutrition-core)
pesoReferencia(pesoKg, alturaCm) → min(peso, 25 × (altura/100)²)   // evita proteína exagerada com IMC alto
dividirMacros({kcal, pesoRef, objetivo}) → {proteinaG, gorduraG, carboG} inteiros
   proteína = round(gkg × pesoRef)
   gordura  = round(maior entre (0,25 × kcal / 9) e (0,6 × pesoRef))
   carbo    = round((kcal − 4·proteína − 9·gordura) / 4), mínimo 0 (flag carboBaixo se < 100 g)
sugerirMeta(perfil, pesoKg, hoje) → SugestaoMeta | {faltando: Campo[]} | {indisponivel: 'idade'}
   compõe tudo acima e devolve também tmb, gasto, fator, ajuste e as flags (para "COMO CALCULAMOS")
```

Casos de teste obrigatórios (valores conferidos à mão):

| Caso | Entrada | Esperado |
|---|---|---|
| Perder padrão | fem, 30 a, 165 cm, 70 kg, moderado | TMB 1420,25 · gasto 2201,39 · **1870 kcal** · pesoRef 68,0625 · P 123 g · G 52 g · C 228 g |
| Ganhar padrão | masc, 25 a, 180 cm, 80 kg, leve | TMB 1805 · gasto 2481,9 · **2730 kcal** · P 144 · G 76 · C 368 |
| Piso / sem déficit seguro | fem, 60 a, 150 cm, 45 kg, sedentária, perder rápido | TMB 926,5 · gasto 1111,8 · piso 1200 ≥ gasto → **1110 kcal (manutenção)**, `semDeficitSeguro` |
| IMC alto | 120 kg, 170 cm, perder | pesoRef = 72,25 → P 130 g (não 216 g) |
| Bordas | idade 17 → indisponível; aniversário hoje/amanhã; 29/02; peso 30/300; arredondamento .5 | — |

### 2.4 Composição corporal (decisão do dono, 2026-12-06)

Motivo: peso e altura não dizem a composição (a pessoa pode pesar mais por ser forte). A pessoa pode **escolher** a silhueta que mais se parece com a dela e/ou **informar o % de gordura**.

- **Dados** (opcionais, `user_profiles.tipo_corpo` 1–6 e `gordura_pct` 3–60, migração `0002_composicao` idempotente com ADD COLUMN): quem já fez o onboarding não é obrigado a responder; aparece como campo opcional em `/perfil`. Dado de saúde: fora dos logs.
- **Tela**: no passo 3, só **depois** de o sexo estar escolhido (as faixas dependem dele). 6 silhuetas estilo Cartaz (SVG, traço preto, sem rosto, sem gênero na legenda), cada uma com a faixa de gordura em número ("6–10%"), sem rótulos como magro/gordo/ideal, sem cor de alerta; a silhueta 2 é claramente musculosa/atlética. "Prefiro não dizer" usa figuras neutras e faixas médias. Sempre com saída: **"NÃO SEI / PULAR"** (marcado por padrão; segue o cálculo por peso e altura) e o campo **"SEI MEU PERCENTUAL DE GORDURA (%)"** (3 a 60), que **vale mais que a figura**. Linha de porquê: "Ajuda a estimar melhor o seu gasto: músculo e gordura pesam diferente. É opcional, e é uma estimativa."
- **Faixas por silhueta** (`FAIXAS_GORDURA_PCT`; % de gordura): fonte: categorias de composição corporal do **American Council on Exercise (ACE)** — masculino: atleta 6–13, fitness 14–17, médio 18–24, acima 25+; feminino: atleta 14–20, fitness 21–24, médio 25–31, acima 32+ — subdivididas em 6 degraus e estendidas até 36% (M) / 44% (F). É uma estimativa visual, não uma medida.

  | Silhueta | Masculino | Feminino | Prefiro não dizer (média) |
  |---|---|---|---|
  | 1 | 6–10 | 14–18 | 10–14 |
  | 2 (atlética) | 10–14 | 18–22 | 14–18 |
  | 3 | 14–18 | 22–26 | 18–22 |
  | 4 | 18–24 | 26–32 | 22–28 |
  | 5 | 24–30 | 32–38 | 28–34 |
  | 6 | 30–36 | 38–44 | 34–40 |

- **Uso no cálculo** (`energy-core`, funções puras): `gorduraEstimada` → % informado (3–60), senão o **ponto médio** da faixa da silhueta para o sexo, senão nada. Com % de gordura: `massaMagra = peso × (1 − %/100)` e **TMB Katch-McArdle = 370 + 21,6 × massa magra (kg)**; sem composição, **Mifflin-St Jeor** como antes. Fator de atividade, ajuste por objetivo/ritmo, **pisos de kcal (max(TMB, 1200/1500/1350)) e déficit máximo de 20% não mudam**.
- **Proteína com massa magra conhecida**: o peso de referência (`min(peso, peso no IMC 25)`) penaliza quem é musculoso (95 kg a 12% daria o peso de IMC 25, 81 kg). Com composição, a proteína passa a ser **g/kg de massa magra** — 2,2 (perder/ganhar) e 2,0 (manter/acompanhar), equivalentes aos 1,8/1,6 g/kg para uma fração magra típica de ~0,8 — **limitada a 2,0 g/kg do peso total** (teto de segurança). A gordura segue 25% das kcal com mínimo 0,6 g/kg do peso de referência; o carboidrato completa.
- **Caso conferido à mão** (masc, 30 a, 180 cm, 95 kg, moderado, manter): sem composição TMB 1930 → 2990 kcal, P 130 g; com 12%: massa magra 83,6 kg, TMB 2175,76 → gasto 3372,43 → **3370 kcal**, P 167 · G 94 · C 464.
- **"COMO CALCULAMOS"** diz qual fórmula foi usada (Katch-McArdle com o % e a origem — informado ou estimado pela silhueta — e a massa magra; ou Mifflin-St Jeor) e que a silhueta é uma estimativa.

### 2.3 Convivência com a meta editável que já existe

- **A sugestão não grava nada.** `GET /goals/suggestion` só calcula. A pessoa vê, edita se quiser, e
  confirma; aí o app chama o **mesmo `PUT /goals`** de hoje (vigente desde hoje, histórico preservado).
- **[PROPOSTA]** `daily_goals.origem` (`manual` | `sugerida`, default `manual`): registra se a pessoa
  aceitou a sugestão sem mexer. Serve para o perfil dizer "meta sugerida em 12/12" e, no futuro,
  oferecer recalcular. Editou qualquer número → `manual`.
- **Nunca reescreve a meta sozinho.** Mudou peso/atividade/objetivo no perfil → o app *oferece*
  "RECALCULAR SUGESTÃO"; a meta só muda se a pessoa confirmar.
- Meta manual abaixo do piso: **permitida** (a meta é da pessoa), com aviso neutro uma vez na tela de
  meta (H-018).

---

## 3. "Ligar ao consumo" [PROPOSTA]

### v1 mínima (entra agora)

1. **Painel contra a meta derivada** — já funciona: o painel compara com a meta vigente; o onboarding
   só garante que ela existe desde o primeiro dia (some o "SEM META" para quem conclui).
2. **Pesagens**: tabela `weight_logs` (uma por dia, sobrescreve). Registro no onboarding (peso atual
   vira a pesagem de hoje) e no perfil ("REGISTRAR PESO").
3. **Card de peso no painel** (só no dia de hoje, abaixo da grade de macros): "PESO · 71,2 KG · −1,8
   desde 12/12" e, se houver peso-alvo, "faltam 4,2 kg". Sem gráfico, sem previsão de data, sem cor de
   alerta.
4. **Objetivo visível**: linha mono discreta no herói ou no card ("OBJETIVO: PERDER PESO"). Mensagens
   do herói **continuam as atuais** ("AINDA CABEM" / "PASSOU DE HOJE"); nada de "parabéns por comer
   pouco".

### Depois (BACKLOG)

- Média semanal de kcal × meta (precisa de `GET /days?de&ate` agregado).
- Tendência de peso com média móvel de 7 dias + gráfico (junto com "gráficos semanais" do BACKLOG).
- **Recalibração adaptativa**: com ≥ 14 dias de lançamentos + pesagens, estimar o gasto real
  (consumo médio − Δpeso × 7700/dias) e **sugerir** ajuste. É a ligação "de verdade" entre objetivo e
  consumo, mas exige dado consistente e cuidado com quem lança pouco.
- Lembrete de pesagem semanal (notificação).
- Aviso quando a média semanal fica abaixo do piso (cuidado com tom; ver riscos).

---

## 4. Fluxo e telas no mobile (visual "Cartaz") [PROPOSTA]

### Rotas (Expo Router)

`src/app/onboarding/_layout.tsx` (Stack) + `objetivo.tsx`, `corpo.tsx`, `voce.tsx`, `rotina.tsx`,
`alvo.tsx`, `meta.tsx`; e `src/app/perfil.tsx`.

### Etapas (uma pergunta por tela; título display gigante como "FALA / QUE A / GENTE / CONTA.")

`TopBar` com "←" e rótulo mono "PASSO 02 / 06". Rodapé fixo: botão primário "CONTINUAR" (desabilitado
com motivo, ex. "INFORME A ALTURA" — usa o `disabledReason` que já existe).

| # | Tela | Conteúdo |
|---|---|---|
| 1 | **O QUE VOCÊ QUER?** | `OptionList` (componente novo: lista vertical de rádios de largura total, borda 3, marcada em `accent`, rótulo display + linha mono de explicação) com os 4 objetivos. Link secundário "PULAR POR AGORA". |
| 2 | **SEU CORPO.** | `Field` "PESO (KG)" (decimal) e "ALTURA (CM)" (inteiro). |
| 3 | **SOBRE VOCÊ.** | Nascimento em 3 `Field` (DIA · MÊS · ANO) + `SegmentedRow` "SEXO PARA O CÁLCULO" (3 opções) + hint; **depois do sexo**, "COMPOSIÇÃO CORPORAL (OPCIONAL)" (§ 2.4). |
| 4 | **SUA ROTINA.** | `OptionList` com 5 níveis e descrição concreta ("Sentado quase o dia todo, sem treino" … "Treino pesado quase todo dia ou trabalho braçal"). |
| 5 | **ONDE QUER CHEGAR?** *(só perder/ganhar; opcional)* | `Field` "PESO-ALVO (KG)" (com a faixa de referência da altura) + `OptionList` "RITMO" com selo, efeito e contrapartida de cada opção (§ 4.1). Botão "PULAR". |
| 6 | **SUA META.** | Bloco herói amarelo com kcal sugeridas (número display 108), grade de macros igual à do painel, link "COMO CALCULAMOS" (expande TMB, fator, ajuste, piso), aviso fixo (§ 6). Botões: "USAR ESTA META" (primário) · "AJUSTAR" (abre os 4 `Field` preenchidos). Se `semDeficitSeguro`/`pisoAplicado`: linha mono neutra explicando. Se idade < 18: sem sugestão, só os 4 campos manuais. |

### 4.1 Ritmo e peso-alvo no passo 5 (ajuste pós-validação)

- Os ritmos viram `OptionList`. O **padrão** é o recomendado nos dois objetivos: leva o selo
  "RECOMENDADO" e vem pré-selecionado quando não há ritmo salvo (um ritmo salvo continua marcado).
- Cada opção mostra duas linhas, **calculadas pelo código** (`onboarding/ritmos.ts`: `infoRitmos` roda
  `sugerirMeta` do energy-core com o ritmo trocado): (1) o ajuste efetivo em % sobre o gasto e a ordem
  de grandeza em kg/semana (`Δkcal/dia × 7 ÷ 7700`, "cerca de 0,3 kg por semana"); (2) a contrapartida,
  em linguagem neutra:

  | Objetivo | Ritmo | Contrapartida |
  |---|---|---|
  | perder | lento | mais fácil de manter; o resultado demora mais |
  | perder | padrão | equilíbrio entre resultado e conforto no dia a dia |
  | perder | rápido | mais fome e cansaço, maior chance de perder massa magra e de desistir; não é indicado por muito tempo |
  | ganhar | lento | menos gordura junto com o ganho; o peso sobe mais devagar |
  | ganhar | padrão | ganho mais rápido, com mais gordura junto |

- **Piso de segurança**: se o piso elevou as kcal (`pisoAplicado`), a linha diz "O piso de segurança
  (N kcal) limita este ritmo: na prática fica em −X%…" com o ajuste real; se `semDeficitSeguro`, todas
  as opções dizem que não há déficit seguro e que a meta fica na manutenção. A tela nunca promete o
  que o cálculo não cumpre.
- Sem dados para o gasto (perfil incompleto, idade fora de 18–100): só o ajuste nominal (`AJUSTE_PCT`)
  e a contrapartida, **sem kg**.
- Imagens decorativas (ícones do painel) ficam escondidas dos leitores de tela por `ui/decorative.tsx`:
  `aria-hidden` no web; `accessibilityElementsHidden` + `importantForAccessibility` no nativo
  (`accessibilityElementsHidden` direto no `<Svg>` gera aviso no web).
- **Peso-alvo**: texto de apoio neutro com a faixa de referência para a altura (IMC 18,5 a 24,9, em kg
  com 1 casa; `faixaPesoReferencia` em `@kcal/shared`: o mínimo sobe e o máximo desce, então o mínimo
  mostrado sempre passa na validação). Alvo abaixo da faixa (perder) mostra, já ao digitar, a mensagem
  de sempre: "Esse peso fica abaixo da faixa saudável para a sua altura." Os avisos de "não é
  orientação médica" do passo 6 não mudam.

- **Voltar**: "←" e o voltar do Android vão para o passo anterior, valores preservados (vêm do servidor).
- **Salvar a cada passo**: "CONTINUAR" faz `PATCH /profile` parcial. Nada de dado de saúde em
  AsyncStorage/SecureStore.
- **Retomar se fechar o app**: ao entrar no gate, o app abre o **primeiro passo com campo faltando**
  (função pura `proximoPasso(perfil)`, testável).
- **Pular**: no passo 1 grava `onboarding_pulado_em` e vai para o painel (fica o "SEM META" com
  "DEFINIR META" como hoje). O perfil mostra "COMPLETAR PERFIL". Não pergunta de novo.
- **Concluir** (passo 6): `PUT /goals` (com `origem`) e depois `POST /profile/onboarding {acao:"concluir"}`.
  As duas chamadas são idempotentes; se a segunda falhar, o "USAR ESTA META" tenta de novo.

### Como o app sabe se já fez

- **Backend é a fonte**: `user_profiles.onboarding_concluido_em` / `onboarding_pulado_em`.
- **App**: `ProfileProvider` (dentro do `SessionProvider`) chama `GET /profile` quando a sessão fica
  `signedIn`. Estado `loading` segura o mesmo `ActivityIndicator` do layout. No `RootNavigator`:
  - `Stack.Protected guard={signedIn && pendente}` → rotas `onboarding/*`;
  - `Stack.Protected guard={signedIn && !pendente}` → `index`, `revisao`, `meta`, `lancamento`, `perfil`.
  - `pendente` = nenhum dos dois timestamps preenchido.
  - **Falha de rede no `GET /profile`** → trata como não pendente (não trava o app; tenta de novo no
    próximo boot).
- O flag **não** entra no `PublicUser`/sessão salva (evita o problema de parse do § 0).

### Editar depois — tela `/perfil`

O botão de iniciais do cabeçalho abre `/perfil` (hoje abre o menu com "Sair"): objetivo, dados
(editar reaproveita os campos do onboarding), peso atual + "REGISTRAR PESO", lista curta das últimas
pesagens, meta atual com origem e "RECALCULAR SUGESTÃO" (mesma tela 6), e "SAIR" no fim (mantém a
limpeza da revisão do F-2).

### Usuários que já têm conta

A migração não preenche nada → eles têm `pendente = true` e veem o onboarding **uma vez** no próximo
boot. Diferenças: o passo 1 mostra "PULAR POR AGORA" com destaque, e o passo 6 compara "SUA META
ATUAL 2.000" × "SUGERIDA 1.870" com **"MANTER MINHA META"** como botão primário (não cria meta nova).
Alternativa (H-020): marcar como pulado na migração quem já tem meta. Recomendação: mostrar uma vez,
porque hoje a base de usuários reais é o próprio dono.

---

## 5. Backend [PROPOSTA]

### Schema (migração `0001_profile.sql` gerada pelo `drizzle-kit generate`)

```ts
user_profiles (
  user_id        text PK → users.id ON DELETE CASCADE,
  objetivo       text null  check in ('perder','manter','ganhar','acompanhar'),
  altura_cm      integer null,
  nascimento     text null,            -- yyyy-mm-dd
  sexo_calculo   text null  check in ('feminino','masculino','nao_informado'),
  atividade      text null  check in ('sedentario','leve','moderado','alto','muito_alto'),
  peso_alvo_kg   real null,
  ritmo          text null  check in ('lento','padrao','rapido'),
  onboarding_concluido_em text null,   -- ISO
  onboarding_pulado_em    text null,
  atualizado_em  text not null
)
weight_logs (
  id text PK, user_id text not null → users.id CASCADE,
  data text not null, peso_kg real not null, criado_em text not null,
  unique(user_id, data)                 -- uma pesagem por dia; registrar de novo sobrescreve (upsert)
)
daily_goals + origem text not null default 'manual' check in ('manual','sugerida')
```

- Colunas do perfil **anuláveis** de propósito (salvar parcial a cada passo).
- Peso atual **não** fica no perfil: é a última linha de `weight_logs` (uma fonte só).
- **Idempotência**: o migrator do Drizzle já não reaplica (`__drizzle_migrations`). Teste exigido:
  abrir um arquivo SQLite criado só com a `0000` (com uma meta e um usuário), rodar `createDb` com a
  `0001` → meta antiga com `origem='manual'`; abrir de novo → sem erro. `ALTER TABLE ADD COLUMN` com
  default constante é suportado pelo SQLite.

### Cores

- `@kcal/energy-core` (puro): § 2.2.
- `@kcal/profile-core` (db injetado): `getProfile`, `updateProfile` (upsert parcial), `setOnboardingState`
  (`concluir` | `pular`; concluir exige perfil completo), `logWeight` (upsert por dia), `listWeights`
  (intervalo, máx. 366), `latestWeight`, `proximoPasso`? (não — essa é do app). Tudo filtrado por
  `userId` recebido do token.
- `goals-core`: `setGoal` aceita `origem`; `toGoal` devolve; novo `suggestGoalForUser(db, userId, data)`
  = profile-core + energy-core.

### Rotas (todas com `requireUser`; `userId` só do token, nunca do body/param)

| Rota | Faz | Respostas |
|---|---|---|
| `GET /profile` | perfil + `pesoAtualKg` + timestamps | 200 sempre (campos nulos se não há perfil; evita o 404-que-é-normal do `GET /goals`) |
| `PATCH /profile` | parcial, `.strict()` | 200 perfil · 400 validação |
| `POST /profile/onboarding` | `{acao: "concluir" \| "pular"}` | 200 · 409 `{erro, faltando}` se concluir com perfil incompleto |
| `POST /profile/weights` | `{pesoKg, data?}` upsert | 200 |
| `GET /profile/weights?de&ate` | lista | 200 |
| `GET /goals/suggestion?data=` | sugestão (não grava) | 200 `SugestaoMetaDto` · 409 `{erro, faltando}` · 422 `{erro}` se idade fora da faixa |
| `PUT /goals` | igual a hoje + `origem?` | — |

### Contratos em `@kcal/shared` (`src/profile.ts`)

`ObjetivoSchema`, `SexoCalculoSchema`, `AtividadeSchema`, `RitmoSchema`, `ProfileDtoSchema`,
`UpdateProfileSchema` (partial strict, faixas do § 1; null só em `pesoAlvoKg`/`ritmo`),
`validarCoerenciaPerfil` (função pura sobre o perfil **mesclado** + peso atual: alvo × objetivo, IMC do
alvo ≥ 18,5, ritmo rápido só para perder — fica fora do schema porque o peso atual não vem no PATCH),
`OnboardingActionSchema`, `LogWeightSchema`, `WeightDtoSchema`, `ListWeightsQuerySchema`,
`SugestaoMetaDtoSchema` (`kcal, proteinaG, carboG, gorduraG, idade, tmb, gastoDiario, fatorAtividade,
ajustePct, pisoKcal, pisoAplicado, semDeficitSeguro, carboBaixo, pesoReferenciaKg`),
`SetGoalSchema.origem` / `GoalDtoSchema.origem` opcionais. Peso aceita qualquer decimal no contrato;
o app exibe com 1 casa.

### Cuidados com dado de saúde

- Peso, altura, nascimento, sexo e objetivo são **dado sensível de saúde** (LGPD art. 5º II / art. 11).
- Nada em log: nenhuma rota nova loga body ou query; teste em `rest-api` que captura `console.*` num
  `PATCH /profile` com erro forçado e afirma que o peso não aparece (mesmo padrão do `error-log.test.ts`
  da PR #3).
- Nada no JWT nem na sessão salva no aparelho; o app não grava perfil em AsyncStorage.
- `ON DELETE CASCADE` em tudo (apagar conta apaga perfil e pesagens).
- Testes com dados inventados; nunca valores reais do dono em fixture, PR ou commit.
- Isolamento: teste com duas pessoas em toda rota nova (B não lê nem escreve perfil/pesagem de A).

---

### Riscos

- **Transtorno alimentar**: público de app de calorias tem prevalência maior. Mitigações no desenho:
  piso de kcal; déficit máximo 20%; peso-alvo com IMC < 18,5 recusado; nenhuma mensagem que premie
  comer menos; "PASSOU DE HOJE" já existe e não deve ganhar tom de bronca; nada de streak/punição;
  aviso fixo com "Se a relação com a comida estiver difícil, procure ajuda profissional". Opção "SÓ
  ACOMPANHAR" para quem não quer meta de mudança.
- **Não é orientação médica**: texto fixo na tela 6 e no perfil: "Esta é uma estimativa a partir de
  fórmulas usadas por nutricionistas. Não substitui orientação de um profissional de saúde."
- **Precisão**: Mifflin erra ±10% individualmente; "COMO CALCULAMOS" deixa isso claro e a meta é
  editável. A recalibração adaptativa (depois) corrige com dado real.
- **Menores, gestantes, lactantes, condições clínicas** (diabetes, doença renal → proteína): sem
  sugestão para menor; aviso para o resto.
- **LGPD**: dado de saúde exige finalidade clara e consentimento (H-021); apagar conta/dados vira
  requisito quando houver usuário além do dono (BACKLOG: "exportar/apagar dados").
- **Técnico**: sessão salva sem o flag (resolvido não colocando o flag na sessão); data UTC × local
  (rotas novas recebem `data` do app); vírgula decimal (reusa `parseNumber`); `SetGoalSchema` exige
  inteiros (energy-core já arredonda).

