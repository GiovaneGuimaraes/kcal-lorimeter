# TODO-HUMAN — o que só o humano resolve

> Agentes registram aqui tudo que **só o humano pode decidir ou fazer**: produto/UX, stack, gasto
> (API paga, hospedagem), credenciais e segredos, aprovação de merge, mudança de prioridade, e toda
> tarefa que bateu 3 reprovações.
>
> **Como responder**: preencha "Resposta do humano" (ou responda na conversa da sessão). Se a
> recomendação servir, basta escrever **ok**. No início de toda sessão o orquestrador lê este
> arquivo, aplica as respostas e move o item para "Resolvidos" — a resposta vira registro de
> decisão. Regra que vale para as próximas tarefas também vai para `CLAUDE.md` ou `docs/PRODUTO.md`.
>
> Item novo entra **no topo** de "Abertos". Nunca apague item sem resposta.

## Modelo de item

```markdown
### [AAAA-MM-DD] H-000 — Título da pendência
- **Origem**: orquestrador | executor (T-xxx) | revisor (T-xxx)
- **Bloqueia**: T-xxx (ou "nada — informativo")
- **Pergunta**: o que decidir, com opções e trade-offs
- **Recomendação**: a opção sugerida e por quê
- **Resposta do humano**: _(preencher)_
```

---

## Abertos

### [2026-12-10] H-026 — Base de alimentos ampliada: licenças, nutricionista e o que ficou de fora
- **Origem**: executor (pedido do dono de 2026-12-10; detalhes em `packages/db/FONTES.md`)
- **Bloqueia**: nada no código — mas **decidir antes de publicar na loja**.
- **Pergunta**: (1) **Open Food Facts (ODbL)**: usamos médias de rótulos de 26 alimentos novos (pizzas, leites, iogurte grego, batata palha, pães industrializados…). A ODbL pede atribuição e, para base *derivada redistribuída*, a mesma licença; entendemos que médias de poucas amostras por item não são isso, mas é interpretação nossa. Aceita o risco (e põe a atribuição na tela "Sobre")? Ou prefere tirar esses itens/consultar um advogado? (2) **TBCA (USP)**: exige licença paga para uso em outro produto — **não foi usada**; por isso não há pizza baiana/portuguesa/marguerita nem pratos de fast food. Quer pedir licença ao FoRC/USP? (3) **Pizza baiana**: sem tabela ou rótulo livre. Opções: deixar de fora (padrão, a pessoa cadastra a dela), ou aproximar pela calabresa (decisão sua, sem fonte). (4) **Revisão por nutricionista (como o H-022)**: peço a mesma revisão para os itens novos — em especial os de **1 a 2 marcas** (Pizza de frango com catupiry, Pizza quatro queijos), o **Pão caseiro** (aproximação: TACO nº 54 "pão sovado"), a **porção de 77 g da fatia de pizza** (do rótulo de pizza congelada; a de delivery é maior), o leite/bebidas (ml tratado como g) e o **Whey** (80 g de proteína/100 g não tem rótulo registrado). (5) Os itens já existentes no seu banco (ex.: Leite integral, com fonte antiga errada) **não são atualizados** pelo seed; quer uma migração de dados para corrigi-los?
- **Recomendação**: (1) aceitar com atribuição, revisar com advogado só se for monetizar; (2) não pedir TBCA agora; (3) deixar de fora; (4) sim, junto com o H-022; (5) não — o histórico usa snapshot e a diferença é pequena.
- **Resposta do humano**: _(preencher)_

### [2026-12-09] H-025 — Gerar o APK com o banco local e abrir a tela de diagnóstico (T1 do local-first)
- **Origem**: executor (spike T1 do local-first, decisão do dono de 2026-12-09)
- **Bloqueia**: LF-2 a LF-10 do `BACKLOG.md` (só JavaScript, mas só dá para confiar nelas depois que a prova rodar no aparelho)
- **Pergunta**: (1) **depois do merge desta PR**, gere o development build (`packages/mobile/README.md` § "Rodar no celular", passo 3; este é o **mesmo** APK do H-023: um build só serve aos dois) — ele já traz TODOS os módulos nativos do local-first (`expo-sqlite`, `expo-crypto`, `expo-sharing`, `expo-document-picker`, `expo-file-system`); (2) instale, suba o Metro (`pnpm --filter @kcal/mobile start`) e abra o app; (3) na tela de **login** (ou em **Perfil**, se já tiver conta), toque no link pequeno "banco local (diagnóstico)" — ou abra `kcal-lorimeter://diagnostico-db`; (4) toque em "Rodar verificações" e **me mande um print** (ou cole o texto: ele é selecionável) com os OK/FALHOU.
- **Esperado**: "TUDO OK (15/15)". Qualquer FALHOU traz a mensagem de erro. Os dois que **só o aparelho** responde: "localeCompare('pt-BR')" (depende do ICU do Hermes) e "uuid (expo-crypto)"; se falhar o Drizzle síncrono, o plano B (cores assíncronos) muda o tamanho do LF-3.
- **Recomendação**: gerar o build assim que a PR for mergeada, antes de qualquer outra tarefa do local-first.
- **Resposta do humano**: _(preencher)_

### [2026-12-08] H-023 — Gerar o development build com voz nativa e testar a fala no aparelho
- **Origem**: executor (voz nativa sem OpenAI/Anthropic)
- **Bloqueia**: nada no código (testes e `expo export` verdes) — mas **ninguém testou a fala num aparelho**: o reconhecimento é nativo do Android e não roda em CI, emulador sem Google nem no web.
- **Pergunta**: (1) `expo-speech-recognition` é módulo **nativo**: gere o development build **depois** desta PR (passo 3 de `packages/mobile/README.md` § "Rodar no celular"; você ainda não gerou nenhum, então é o primeiro) e instale o APK; (2) suba a API (`HOST=0.0.0.0`, só `JWT_SECRET` no `.env`, **sem** chaves de IA) e o Metro; (3) no celular, permita o microfone e confirme que o app **Google** está instalado/atualizado; (4) teste, tocando em "TOQUE E FALE" e depois em "TOQUE PARA PARAR":
  1. Diga **"200 gramas de arroz, 150 de frango grelhado e um scoop de whey"** → o texto aparece ao vivo; na revisão: *Arroz branco cozido 200 g*, *Peito de frango grelhado 150 g*, *Whey protein 1 scoop = 30 g* (macros calculados).
  2. Diga **"no almoço comi duas fatias de pão com ovo"** → refeição *Almoço* já selecionada; *Pão francês* 2 fatias (o app usa a porção padrão do pão, 50 g por fatia/unidade: confira o peso na revisão; pode vir como candidatos para você escolher) e *Ovo cozido* 1 unidade.
  3. Diga **"arroz feijão e bife"** (sem quantidades) → 3 itens (*arroz*, *feijão*, *bife*), cada um pedindo o peso na revisão; nada é salvo sem você confirmar.
  Também vale: tocar e ficar em silêncio (esperado: "Não ouvi nada…"), negar a permissão (esperado: orientação + "Abrir configurações") e ligar o modo avião (esperado: aviso de que precisa de internet).
- **Recomendação**: anotar aqui (ou na PR) o que o Google escreveu de errado (ex.: "escopo", "duzentas"): cada frase vira caso de teste em `packages/voice-core/test/rules.test.ts`.
- **Resposta do humano**: _(preencher)_

### [2026-12-08] H-024 — Política de privacidade: o áudio pode ir ao Google
- **Origem**: executor (voz nativa)
- **Bloqueia**: publicar o app para outras pessoas (não bloqueia uso pessoal).
- **Pergunta**: o reconhecimento padrão do Android (serviço do app Google) pode enviar o áudio aos servidores do Google; nós só recebemos o texto. Para uso só seu isso é aceitável? Para distribuir a outras pessoas, a política de privacidade (e o formulário de segurança de dados da Play Store) precisa dizer isso. A tela de voz já mostra um aviso curto. Opção mais privada: forçar reconhecimento **no aparelho** (`requiresOnDeviceRecognition`), que exige o pacote de voz offline do pt-BR baixado e Android 13+ para as dicas de vocabulário — qualidade e disponibilidade variam.
- **Recomendação**: manter o padrão (rede do Google, melhor qualidade) por enquanto, redigir a política antes de abrir para terceiros e reavaliar o modo offline depois do teste da H-023.
- **Resposta do humano**: _(preencher)_

### [2026-12-08] H-015 — Rodar o app no celular Android (development build): ações do dono
- **Origem**: orquestrador (preparação do EAS)
- **Bloqueia**: nada — o repo já está pronto; só o dono tem login/conta/rede.
- **Pergunta**: executar, na ordem (comandos exatos em `packages/mobile/README.md` § "Rodar no celular"):
  1. `npx eas-cli login` (conta Expo — credencial só sua);
  2. `npx eas-cli init` dentro de `packages/mobile` e commitar o `extra.eas.projectId`/`owner` que ele grava no `app.json`;
  3. `npx eas-cli build --profile development --platform android` (ou painel do Expo com base directory `packages/mobile`), instalar o APK;
  4. liberar no firewall do Windows as portas 3000 (API) e 8081 (Metro), com rede Wi-Fi "Privada" e PC e celular na mesma rede;
  5. colocar no `.env` da raiz só `JWT_SECRET` (a voz **não** precisa mais de `OPENAI_API_KEY` nem `ANTHROPIC_API_KEY`, ver H-023); subir a API com `HOST=0.0.0.0`.
- **Recomendação**: seguir a ordem; nunca colocar chave em `EXPO_PUBLIC_*`.
- **Resposta do humano**: _(preencher)_

### [2026-11-13] H-014 — Versão web entra no escopo? (F-7 e F-8 do handoff)
- **Origem**: orquestrador (handoff design D)
- **Bloqueia**: F-7 (CORS, react-native-web, react-dom) e F-8 (GET /goals 200 null).
- **Pergunta**: o MVP é nativo. A web só importa para testar no navegador (como a sessão de review
  fez) ou para um dia ter versão web. Fazer agora?
- **Recomendação**: sim, só o F-7 (é pequeno e destrava teste automatizado com Playwright no CI);
  F-8 fica como está.
- **Resposta do humano**: _(preencher)_

### [2026-11-13] H-013 — Logo: a "logo 5" provisória serve?
- **Origem**: orquestrador (handoff § 2.5)
- **Bloqueia**: nada — T-021 usa a logo 5 como provisória.
- **Pergunta**: há 6 opções no canvas. Qual fica? Pode responder depois; trocar é só o SVG e os PNGs.
- **Recomendação**: seguir com a 5 e decidir quando ver no aparelho.
- **Resposta do humano**: _(preencher)_

### [2026-11-13] H-012 — Gravar: "segure e fale" ou "toque para começar / toque para parar"?
- **Origem**: orquestrador (handoff § 2.4.3 item 6)
- **Bloqueia**: nada — T-023 implementa **tocar/tocar** com o rótulo "TOQUE E FALE" (fallback do
  handoff). Se você preferir segurar, vira tarefa pequena depois.
- **Recomendação**: tocar/tocar (melhor acessibilidade; não exige manter o dedo).
- **Resposta do humano**: _(preencher)_

### [2026-11-13] H-011 — Apagar a transcrição ao descartar? Por quanto tempo guardar as confirmadas?
- **Origem**: orquestrador (handoff F-3)
- **Bloqueia**: T-025 (apagar texto e extração no UPDATE de descarte).
- **Pergunta**: hoje a transcrição fica gravada mesmo depois de "descartado". É dado de saúde e a
  pessoa desistiu dela. Apagar ao descartar? E as confirmadas: guardar para sempre, 30 dias, ou
  apagar ao confirmar (o lançamento já tem o snapshot)?
- **Recomendação**: apagar ao descartar **e** apagar a transcrição ao confirmar (manter só status e
  datas). Menos dado sensível parado no banco.
- **Resposta do humano**: _(preencher)_

### [2026-11-12] H-010 — Testar a primeira versão no aparelho (verificação nível 4)
- **Origem**: orquestrador (T-012, T-013, T-014)
- **Bloqueia**: nada no código. É o que falta para o MVP ser "visto funcionando".
- **Pergunta**: rodar o fluxo completo no Expo Go e dizer o que quebrou. Passos:
  1. Raiz: `cp .env.example .env`, preencher `JWT_SECRET` (≥ 32 chars), `OPENAI_API_KEY` e
     `ANTHROPIC_API_KEY` (H-008). `pnpm install && pnpm dev:api`.
  2. `ipconfig` → IP da máquina. `packages/mobile/.env` com `EXPO_PUBLIC_API_URL=http://<IP>:3000`.
     Liberar a porta 3000 no firewall. Celular e PC na mesma rede. Teste no navegador do celular:
     `http://<IP>:3000/health`.
  3. `pnpm --filter @kcal/mobile start` e abrir no Expo Go.
  4. Criar conta → definir meta → gravar "duzentos gramas de arroz e um scoop de whey" → revisar
     (o whey do seed tem porção de 30 g; um alimento sem porção pede o peso) → confirmar → ver o
     painel. Depois: lançar manualmente, editar gramas, apagar, navegar para ontem, sair e entrar.
- **Recomendação**: anotar cada tela que não bater com o esperado; vira tarefa com brief.
- **Resposta do humano**: _(preencher)_


### [2026-11-12] H-009 — Conferir os valores do seed de alimentos contra a TACO
- **Origem**: orquestrador (T-002)
- **Bloqueia**: nada no código. Bloqueia a confiança nos números que o app mostra.
- **Pergunta**: o executor escreveu os 46 alimentos de `packages/db/src/seed/default-foods.ts`
  citando "TACO 4ª ed." mas **de memória**, sem consultar a tabela. O revisor confere uma amostra
  pela web. Mesmo assim, os números precisam de conferência humana contra a TACO (NEPA/Unicamp,
  tabela pública) antes de o app ser usado de verdade. Itens que o executor marcou como mais
  incertos: abóbora cabotian, chuchu, uva Itália, manga Tommy, amendoim torrado, queijo minas.
- **Recomendação**: abrir a TACO e conferir item a item (30–40 min); corrigir no arquivo e abrir
  PR, ou me passar as correções que eu aplico. Alternativa: reduzir o seed aos ~15 itens que você
  conferiu e deixar o resto para cadastro da pessoa.
- **Resposta do humano**: _(preencher)_

### [2026-11-12] H-008 — Chaves de API para testar voz de verdade
- **Origem**: orquestrador
- **Bloqueia**: nada. **Obsoleta desde 2026-12-08**: a voz não usa mais OpenAI nem Anthropic (veja
  H-023); as chaves só importam se você ligar `ENABLE_AI_VOICE=1`. Pode ser respondida com "ok" e movida.
- **Pergunta**: crie um `.env` na raiz (a partir do `.env.example`) com `OPENAI_API_KEY`
  (transcrição Whisper) e `ANTHROPIC_API_KEY` (extração com Claude Haiku 5.5). Ambas as contas
  são pagas por uso; áudios de 10–30 s e prompts curtos custam centavos por mês.
- **Recomendação**: criar as duas chaves com limite de gasto baixo no painel de cada provedor.
- **Resposta do humano**: _(preencher)_

### [2026-11-08] H-007 — Contas para distribuir o app (Expo, Apple, Google)
- **Origem**: orquestrador (consequência da H-001)
- **Bloqueia**: T-016 (build para instalar no aparelho). **Não** bloqueia o desenvolvimento: dá
  para programar e testar com Expo Go e simulador sem nenhuma dessas contas.
- **Pergunta**: (1) criar uma conta Expo (grátis) para o EAS Build; (2) **Apple Developer
  Program** (pago, anual) — necessário para instalar build no iPhone fora do Expo Go e para
  publicar na App Store; (3) **Google Play Console** (taxa única) — só para publicar na Play Store;
  build Android interno (`.apk`) não precisa. Qual plataforma vem primeiro: iOS, Android ou as duas?
- **Recomendação**: começar pela plataforma do seu celular, só com a conta Expo e build interno;
  pagar loja só quando for abrir para outras pessoas. Confira os valores atuais nos sites.
- **Resposta do humano**: _(preencher)_

## Resolvidos

### [2026-12-06] H-022 — Composição corporal no onboarding (tipo de corpo + % de gordura)
- **Origem**: dono, ao validar os prints do onboarding. O spike (H-018) tinha deixado % de gordura fora da v1.
- **Decisão do humano (2026-12-06)**: **incluir**. A silhueta que estica com peso e altura foi descartada (peso e altura não dizem a composição). No lugar: 6 silhuetas por faixa de gordura (por sexo; ao menos uma musculosa), "não sei / pular" e campo opcional de % de gordura (3–60%, vale mais que a silhueta). Com composição: TMB Katch-McArdle e proteína por massa magra; sem: como antes. Pisos e déficit máximo não mudam. Aplicado em `docs/ONBOARDING.md` § 2.4 e `docs/PRODUTO.md` (F9).
- **Pendente para o humano (opcional)**: revisar as faixas por silhueta e os g/kg de massa magra (2,2/2,0) com um nutricionista; estão documentadas em § 2.4 como estimativa.

### [2026-11-29] H-015 a H-021 — Onboarding (spike `docs/ONBOARDING.md`)
- **Origem**: orquestrador (spike de onboarding). **Bloqueavam**: T-026 a T-038.
- **Resposta do humano (2026-11-29)**: aprovou todas as recomendações do spike:
  - **H-015 (a)**: o app **sugere** meta calculada; a pessoa confirma ou edita; aviso de que não é
    orientação médica. Aplicado em `docs/PRODUTO.md` (F2 "meta sugerida ou manual", F9 "Onboarding").
  - **H-016**: objetivos PERDER PESO · MANTER O PESO · GANHAR MASSA · SÓ ACOMPANHAR.
  - **H-017 (b)**: Feminino / Masculino / Prefiro não dizer (usa a média), rótulo "SEXO PARA O
    CÁLCULO" com uma linha explicando por que perguntamos.
  - **H-018**: parâmetros como propostos (déficit máx. 20%, piso max(TMB, 1200/1500/1350),
    proteína 1,8/1,6 g/kg com teto IMC 25, gordura 25% com mínimo 0,6 g/kg, alvo de perda com
    IMC ≥ 18,5). Meta **manual** abaixo do piso é permitida, com aviso neutro.
  - **H-019 (a)**: menor de 18 usa o app com meta manual, sem sugestão; aviso para menores,
    gestantes e lactantes.
  - **H-020 (a)+(1)**: pulável no passo 1; contas existentes veem o onboarding uma vez, com
    "MANTER MINHA META".
  - **H-021**: sim para pesagem (uma por dia) e card de peso no painel (sem gráfico nem previsão),
    e linha de consentimento no passo dos dados.

### [2026-11-08] H-006 — Quem faz o merge das PRs?
- **Resposta do humano (2026-11-12)**: pediu que o fluxo agêntico construísse a primeira versão.
  Aplicado como: o orquestrador integra as branches aprovadas pelo revisor na branch de trabalho
  `GiovaneGuimaraes/kcal-lorimeter`; a PR dessa branch para a `main` é mergeada **pelo humano**.
  **Atualização (2026-11-13)**: o humano autorizou o merge da PR #2 na `main` "se o CI ficar
  verde". Vale como opção (b): revisor `APROVADA` + CI verde → o orquestrador abre a PR e
  mergeia; o humano revisa depois. Proteção de branch na `main` ainda não está configurada.

### [2026-11-08] H-005 — De onde vêm os macros dos alimentos padrão?
- **Resposta do humano (2026-11-12)**: ok — **TACO** para in natura/preparados; industrializado
  genérico com fonte "rótulo médio". Aplicado em `CLAUDE.md` § Stack.

### [2026-11-08] H-004 — Banco, hospedagem e autenticação
- **Resposta do humano (2026-11-12)**: API **rodando localmente**; banco **SQLite local** enquanto
  o app não cresce. Aplicado: `better-sqlite3` + Drizzle ORM (migrações versionadas), auth
  **própria** (e-mail + senha com `scrypt`, JWT com `jose`), multiusuário desde o schema. Sem
  hospedagem por ora. Ver `CLAUDE.md` § Stack.

### [2026-11-08] H-003 — Qual LLM extrai os itens da transcrição?
- **Resposta do humano (2026-11-12)**: ok — **Claude Haiku 5.5** (`claude-haiku-5-5`) com saída
  estruturada validada por Zod. Chave em `.env` (H-008).

### [2026-11-08] H-002 — Qual serviço transcreve o áudio (STT)?
- **Resposta do humano (2026-11-12)**: ok — API hospedada (OpenAI Whisper) atrás de
  `transcribe()`; áudio bruto apagado após a transcrição. Chave em `.env` (H-008).

### [2026-11-08] H-001b — Back-end: monorepo pnpm + TypeScript igual ao vetor-wallet?
- **Resposta do humano (2026-11-12)**: ok — monorepo pnpm + TS strict, `rest-api` fina (Hono),
  `*-core` de domínio, integrações separadas. **Testes com Jest**, validação com Zod, lint com
  Biome. Aplicado em `CLAUDE.md` § Stack.

### [2026-11-08] H-001 — Plataforma do app
- **Resposta do humano (2026-11-08)**: usar **[Expo](https://expo.dev/)** para a estrutura mobile.
  Aplicado em `CLAUDE.md` § Stack (`packages/mobile`, Expo Router, `expo-audio`, EAS).
