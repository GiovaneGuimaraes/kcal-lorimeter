# @kcal/mobile

App Expo (SDK 58, Expo Router) do kcal-lorimeter. Fala só com a nossa API (`packages/rest-api`).
A voz é o **reconhecimento de fala nativo do Android (Google)**, feito no aparelho
(`expo-speech-recognition`): o app só envia o **texto** reconhecido, nunca áudio, e não há chave de
IA em lugar nenhum. Leia também o [`AGENTS.md`](AGENTS.md).

## Configuração

Copie `.env.example` para `packages/mobile/.env` (fora do git).

| Variável | Padrão | Observação |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `http://localhost:3000` | URL da API. **Pública**: vai no bundle. |

**Toda variável `EXPO_PUBLIC_*` é embutida no app e qualquer pessoa pode ler.** Nunca coloque
segredo nela (`JWT_SECRET`, qualquer chave...).

Onde a API está, visto pelo app:

- simulador iOS / web: `http://localhost:3000`;
- emulador Android: `http://10.0.2.2:3000`;
- **aparelho físico**: o IP da máquina na rede local, ex.: `http://192.168.0.10:3000`
  (`ipconfig` no Windows, `ipconfig getifaddr en0` no macOS). Celular e computador na mesma rede,
  e o firewall precisa liberar a porta 3000.

Depois de mudar o `.env`, reinicie o Metro com cache limpo: `npx expo start -c`.

## Rodar

```sh
pnpm dev:api                       # na raiz: sobe a API (precisa do .env da raiz)
pnpm --filter @kcal/mobile start   # Metro; abra pelo development build (veja abaixo)
```

## Rodar no celular (Android, development build)

O caminho para rodar no aparelho (em vez do Expo Go) é um **development
build**: um APK com o *dev client*, gerado na nuvem do EAS (`packages/mobile/eas.json`, perfil
`development`). Ele conecta no Metro do seu PC, então **trocar o endereço da API não exige novo
build**: basta mudar `EXPO_PUBLIC_API_URL` e reiniciar o Metro. Só gere outro APK se mudar
dependência nativa, plugin ou `app.json`.

> **Novo development build necessário (módulo nativo de voz).** A voz usa `expo-speech-recognition`,
> que é código nativo (e traz a permissão `RECORD_AUDIO` e o `<queries>` do serviço de voz do
> Google no manifest). Um APK gerado antes desta mudança **não tem** o módulo: gere o development
> build (passo 3 abaixo) antes de testar a voz. Se você ainda não gerou nenhum, é o primeiro.

Pré-requisito: conta no Expo (já criada). Comandos executados **pelo dono**, nesta ordem:

```sh
# 1. Login no EAS (abre o navegador; ninguém além de você vê a senha)
npx eas-cli login

# 2. Vincular o projeto à sua conta (grava extra.eas.projectId e owner no app.json; commite)
cd packages/mobile
npx eas-cli init

# 3. Gerar o APK de desenvolvimento na nuvem (~10-20 min)
npx eas-cli build --profile development --platform android
#    Alternativa: painel do Expo → projeto → Build, com "Base directory" = packages/mobile.

# 4. No celular: abra o link/QR que o EAS imprime no fim do build, baixe o APK e instale
#    (o Android pede para permitir "instalar apps desconhecidos" para o navegador).
```

Depois, a cada sessão de desenvolvimento, **com o PC e o celular no mesmo Wi-Fi**:

```sh
# 5a. API escutando na rede (volte à RAIZ do repo antes: cd ../.. se estiver em packages/mobile;
#     o .env da raiz precisa de JWT_SECRET — NÃO precisa de OPENAI_API_KEY nem ANTHROPIC_API_KEY)
#     PowerShell:
$env:HOST = "0.0.0.0"; pnpm dev:api
#     (ou ponha HOST=0.0.0.0 no .env da raiz)

# 5b. IP do PC na rede local (campo "Endereço IPv4" do adaptador Wi-Fi)
ipconfig

# 5c. Firewall do Windows: liberar a API (3000) e o Metro (8081). PowerShell como administrador:
New-NetFirewallRule -DisplayName "kcal API" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
New-NetFirewallRule -DisplayName "kcal Metro" -Direction Inbound -Protocol TCP -LocalPort 8081 -Action Allow -Profile Private
#     (a rede Wi-Fi precisa estar como "Privada" no Windows)

# 6. Metro apontando para a API (troque <IP> pelo IP do passo 5b)
$env:EXPO_PUBLIC_API_URL = "http://<IP>:3000"; pnpm --filter @kcal/mobile start
#     Se a rede bloquear a conexão entre aparelhos (Wi-Fi de empresa/visitante), use o túnel:
#     pnpm --filter @kcal/mobile start --tunnel   (a API continua precisando do IP da rede)

# 7. No celular, abra o app instalado ("kcal-lorimeter"): ele lista o servidor Metro da rede
#    (ou escaneie o QR do terminal). Depois de mudar a URL, reinicie com cache limpo: start -c

# 8. Voz (primeira vez): toque em "TOQUE E FALE" e, no aviso do Android, PERMITA o microfone.
#    O aparelho precisa do app "Google" (serviço de voz) instalado e atualizado, idioma de voz
#    Português (Brasil) disponível e internet (o reconhecimento padrão do Google usa a rede).
```

Notas:

- **HTTP em texto claro**: a API local não tem HTTPS. O APK de `development` é *debug*, e o
  manifest de debug do Android já libera HTTP (confirmado com `expo prebuild`: `usesCleartextTraffic="true"`
  em `src/debug/AndroidManifest.xml`). O perfil `preview` é *release* (bloquearia HTTP), então o
  `app.config.js` liga `usesCleartextTraffic` via `expo-build-properties` **só** em `development` e
  `preview`; `production` nunca libera (exigirá HTTPS).
- **Voz**: **sem chaves de IA.** O Android (Google) reconhece a fala em pt-BR no aparelho, o app
  mostra o texto parcial ao vivo e, ao parar, manda só o texto para `POST /voice/text` (origem
  `voz`); a API extrai os itens por regras (`packages/voice-core/CLAUDE.md`) e a tela de revisão
  continua antes de salvar. O áudio pode ir ao Google (serviço do Android), não a nós. Erros tratados:
  permissão negada (com atalho para as configurações), serviço de voz indisponível, sem internet,
  silêncio, nada reconhecido e limite de 60 s. **Não dá para testar a fala no emulador/CI**: o
  roteiro de teste no aparelho está em `docs/multi-agent/TODO-HUMAN.md` (H-023).
- **Cleartext HTTP**: o liga/desliga é a variável `KCAL_ALLOW_CLEARTEXT`, definida no `env` dos
  perfis `development` e `preview` do `eas.json` (`EAS_BUILD_PROFILE` fica só de plano B no
  `app.config.js`). `production` não define: sem HTTP. Conferir:
  `KCAL_ALLOW_CLEARTEXT=1 npx expo prebuild --platform android --no-install` → manifest com
  `usesCleartextTraffic="true"`; sem a variável → sem ele (apague `android/` depois; é ignorado pelo git).
- `HOST=0.0.0.0` expõe a API a toda a rede local, sem HTTPS: use só em rede confiável. O padrão
  é `127.0.0.1`.
- Build no EAS em monorepo pnpm: o EAS envia o repositório inteiro e roda `pnpm install` na raiz
  (lockfile `pnpm-lock.yaml`, `node-linker=hoisted` do `.npmrc`). O Metro resolve os `@kcal/*`
  pela condição `source`, sem `pnpm build` prévio.

## Banco local (spike do local-first, T1)

O app vai passar a guardar tudo num SQLite dentro do aparelho (`expo-sqlite` + Drizzle síncrono),
sem login e sem API. Este spike só **prova** a base, sem trocar nenhuma tela: `src/local-db/`
(`setupLocalDb`, migrações do `@kcal/db` empacotadas em `migrations.generated.ts`, seed de amostra,
`runChecks`) e a tela `src/app/diagnostico-db.tsx`, **só em development** (`__DEV__`).

Módulos nativos que o primeiro APK já precisa trazer: `expo-sqlite` (banco), `expo-crypto` (uuid),
`expo-sharing` + `expo-document-picker` + `expo-file-system` (backup em arquivo, T9). Mudar qualquer
um depois exige novo build.

Para rodar a prova no aparelho (development build, passo 3 de "Rodar no celular"):

1. com o Metro de pé, abra o app; na tela de **login** (ou em **Perfil**) toque em
   "banco local (diagnóstico)", ou abra o deep link `kcal-lorimeter://diagnostico-db`;
2. toque em **Rodar verificações**: cada linha mostra OK/FALHOU e, se falhar, a mensagem de erro
   (o texto é selecionável). Esperado: **TUDO OK**. O teste usa o banco `diagnostico-t1.db`, apagado
   no começo e no fim: não toca em dado real.

Se mexer em `packages/db/migrations`, regenere o bundle: `pnpm --filter @kcal/mobile gen:local-migrations`
(o teste `local-db-migrations` falha se ficar defasado). Os testes Jest rodam as mesmas verificações
sobre um SQLite real (better-sqlite3) atrás de um dublê da API do `expo-sqlite`
(`test/expo-sqlite-shim.ts`): provam SQL, migrações e transações; **só o aparelho prova** o módulo
nativo, o Hermes (`localeCompare("pt-BR")`, `normalize`) e o `expo-crypto`.

## Comandos

```sh
pnpm --filter @kcal/mobile test    # jest-expo + React Native Testing Library
pnpm --filter @kcal/mobile build   # tsc --noEmit
npx expo-doctor                    # (dentro de packages/mobile)
```

## Estrutura

| Caminho | O quê |
|---|---|
| `src/local-db/`, `src/app/diagnostico-db.tsx` | Spike do banco local (T1): ver "Banco local" |
| `src/app/_layout.tsx` | Providers + gate de autenticação (`Stack.Protected`): sem sessão → `/login` |
| `src/app/login.tsx`, `cadastro.tsx` | Entrar / criar conta (validação com os schemas do `@kcal/shared`) |
| `src/app/index.tsx` | Tela inicial: falar (reconhecimento do aparelho, até 60 s, texto parcial ao vivo) ou digitar → `POST /voice/text` (origem `voz`/`texto`); abaixo, o painel do dia |
| `src/app/revisao.tsx` | Revisão: troca/busca/cadastra alimento, quantidade, refeição → `POST /entries` por item; ou descarta |
| `src/app/meta.tsx` | Meta diária: `GET /goals?data=` + `PUT /goals` (vale a partir de hoje) |
| `src/app/lancamento.tsx` | Lançamento manual: `GET /foods?q=` → `POST /entries` (origem `manual`) |
| `src/api/` | Cliente HTTP (`Authorization: Bearer`, erros `{ erro }` → `ApiError`) |
| `src/auth/session.tsx` | Sessão (`token` + `user`) no `expo-secure-store` |
| `src/day/` | Painel do dia (`GET /days/:data`, setas de dia, editar/apagar lançamento) e datas locais |
| `src/ui/format.ts` | Números na tela: kcal inteiro, gramas com 1 casa (arredondamento do `@kcal/nutrition-core`) |
| `src/voice/` | `use-speech-recognizer.ts` (`expo-speech-recognition`, pt-BR), dicas `contextual-strings.ts` e a revisão em memória entre telas |

O `@kcal/shared` e o `@kcal/nutrition-core` são resolvidos pelo código-fonte (`src`), sem
`pnpm build`: condição `source` no
`metro.config.js`, `moduleNameMapper` no `jest.config.js` e `customConditions` no `tsconfig.json`.
