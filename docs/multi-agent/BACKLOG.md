# BACKLOG — ideias e trabalho ainda sem brief pronto

> Escrito pelo orquestrador (executores e revisores reportam achados no relatório, e ele registra).
> Um item sai daqui quando ganha brief completo e vai para o [`TODO-AI.md`](./TODO-AI.md), ou
> quando é descartado. Cada item diz **o que falta** para ficar pronto.
>
> Higiene: ~1–3 linhas por item. Detalhe de execução não mora aqui. Regras em [`README.md`](./README.md).

---

## Roadmap do MVP (ordem sugerida)

Funcionalidades F1–F8 de [`docs/PRODUTO.md`](../PRODUTO.md). MVP e visual D na `main`. Onda atual: onboarding (T-026 a T-038) no `TODO-AI.md`.

| Id | Item | Complexidade | Falta para ficar pronto |
|---|---|---|---|
| T-015 | **Deploy da API** | alta | decisão de hospedagem (fora do escopo agora) |
| T-016 | **Distribuição do app**: `eas.json` com perfis, build interno | média | H-007 |

## Achados da voz nativa (2026-12-08)

- **Remover `packages/stt` e `packages/llm`** (e `POST /voice`, `processVoice`, `ENABLE_AI_VOICE`): ficam desligados por padrão; candidatos a limpeza quando o dono confirmar que não vai voltar à IA (depois de H-023). A interface `ItemExtractor` teria de migrar para `@kcal/shared` ou `voice-core`. Média.
- **`contextualStrings` com os alimentos da própria pessoa** (`GET /foods`) além da lista fixa em `src/voice/contextual-strings.ts`; só vale no Android 13+. Baixa.
- **Vocabulário do separador de nomes colados com os alimentos da pessoa** ("arroz meu-prato"): hoje só os padrão. Baixa.
- **Ceia** como refeição (o contrato do `MealKind` só tem 4) e colher de sopa × chá com porções diferentes. Baixa; depende de decisão de produto.
- **Modo reconhecimento offline** (`requiresOnDeviceRecognition`) como opção no perfil (privacidade, H-024). Baixa.

## Achados do onboarding (onda 2, 2026-11-30)

- **Voltar do Android durante gravação** no passo 6 e em `/sugestao`: o "←" é bloqueado, o voltar do sistema não (`BackHandler`). Baixa.
- **`PUT /goals` idêntico no mesmo `vigenteDesde`** ainda insere outra linha; dedup no servidor tiraria a dependência do cliente. Média.
- **Contas antigas**: "PULAR POR AGORA" com destaque no passo 1 (§ 4) não foi feito; o passo 1 não sabe se há meta. Baixa.
- **`NascimentoSchema` usa data UTC** para a idade mínima; perto da meia-noite pode divergir do app em um dia. Baixa.
- **Aviso no web**: `accessibilityElementsHidden` nos `Svg` de `src/app/index.tsx` (PR #3) gera warning do React no web. Só se H-014 aprovar web.
- **`/perfil`**: zerar `erroCarga` quando a releitura no foco dá certo. Baixa.

## Achados da onda 3 (2026-11-30)

- **Painel em dia passado** mostra "CONSUMIDO HOJE: …" no herói (texto da PR #3). Trocar por "CONSUMIDO NO DIA". Baixa.
- **`GET /profile` que falhou no login** não é tentado de novo na sessão; o gate só se refaz no próximo boot/login. Avaliar retry. Baixa.
- **Card de peso**: se o recarregamento no foco falha depois de um sucesso, troca a lista boa pelo peso do perfil (some a variação); manter a última lista. Baixa.
- **Virada da meia-noite com o app aberto**: o painel guarda a data em estado e o card some até navegar. Baixa.

## Decisões de produto pendentes de brief

- **Quantidade não dita na fala** ("comi frango"): hoje o prompt da extração devolve `quantidade: 1, unidade: "unidade"` como sentinela, indistinguível de "1 ovo". Falta: decidir se o contrato ganha `quantidade` opcional para a tela de revisão pedir o peso (sugestão do revisor da T-010).

- **Fuso horário de "hoje"**: a API usa a data UTC do servidor como default; no Brasil (UTC-3), entre 21h e 24h o servidor já está no dia seguinte. Falta: decidir se o app sempre manda `data` local (recomendado) ou se existe fuso por usuário. Afeta T-008 (entries) e T-014 (painel).

- **Calibrar o casamento por similaridade** com frases reais: "macarrão" sugere "Maçã" (Dice 0,57 no apelido "maca"). O match carrega toda a base em memória; ok no MVP.

- **Limpeza de `voice_logs` pendentes** que nunca foram confirmados nem descartados (acumulam).
- **README da rest-api** não lista /foods, /goals, /entries, /days: atualizar quando a API estabilizar.

- **Flake no jest do mobile**: `login.test.tsx` falhou 1× em 4 execuções da suíte completa do workspace (passa isolado e em 3 execuções seguidas). Se repetir, investigar timers/`act` em `home.test.tsx`.
- **Unificar `src/api/review-entries.ts` com `src/api/entries.ts`** no mobile (criados em paralelo por T-013 e T-014).
- **Meta retroativa**: definir meta olhando um dia passado não cobre aquele dia (`vigenteDesde` = hoje). Decisão de produto.

- **T-025 — F-3**: apagar transcrição/extração ao descartar (e ao confirmar?). Falta: H-011.
- **F-7 web + F-8**: CORS em dev, `react-native-web`, `react-dom` alinhado; `GET /goals` 200 null. Falta: H-014.
- **Guardar quantidade e unidade originais do lançamento** (hoje só gramas): a linha do painel mostraria "1 scoop". Falta: migração em `meal_entries`.
- **Alimento líquido** (`ml` só quando fizer sentido): campo `liquido` em `foods` + seed; hoje `ml` saiu dos seletores (T-018) e um item extraído em `ml` fica sem chip marcado na revisão. Falta: decisão de produto.

## Candidatas (fora do MVP — o orquestrador puxa daqui depois)

- **`backlog:check` no CI**: falhar se `TODO-AI.md` + `BACKLOG.md` passarem de ~8 KB. Só vale virar trava se a regra de higiene for violada (README § Higiene).
- **Porções caseiras** ("colher de sopa", "concha", "unidade média") por alimento. Falta: decisão de produto sobre quais porções e de onde vêm os pesos.
- **Refeições favoritas** ("meu café de sempre" lança vários itens de uma vez).
- **Sugestão de macros para alimento desconhecido** a partir da tabela oficial, com confirmação — nunca gerada por LLM.
- **Gráficos semanais/mensais** de kcal e macros, com tendência de peso (média móvel 7 dias).
- **Depois do onboarding**: média semanal de kcal × meta; recalibração adaptativa do gasto (≥ 14 dias, só sugestão); lembrete de pesagem; exportar/apagar dados (LGPD) antes de abrir para outras pessoas. Desenho em `docs/ONBOARDING.md` § 3.
- **Código de barras / foto do prato.** Falta: decisão de produto e de custo.
- **Trocar SQLite por Postgres** quando houver mais de um usuário real (Drizzle facilita).
