# @kcal/mobile

App Expo (SDK 58, Expo Router) do kcal-lorimeter. Fala só com a nossa API (`packages/rest-api`):
quem chama STT e LLM é o servidor. Leia também o [`AGENTS.md`](AGENTS.md).

## Configuração

Copie `.env.example` para `packages/mobile/.env` (fora do git).

| Variável | Padrão | Observação |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `http://localhost:3000` | URL da API. **Pública**: vai no bundle. |

**Toda variável `EXPO_PUBLIC_*` é embutida no app e qualquer pessoa pode ler.** Nunca coloque
segredo nela (chave de STT/LLM, `JWT_SECRET`...).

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
# 5a. API escutando na rede (na raiz; o .env da raiz precisa de JWT_SECRET)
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
```

Notas:

- **HTTP em texto claro**: a API local não tem HTTPS. O APK de `development` é *debug*, e o
  manifest de debug do Android já libera HTTP (confirmado com `expo prebuild`: `usesCleartextTraffic="true"`
  em `src/debug/AndroidManifest.xml`). O perfil `preview` é *release* (bloquearia HTTP), então o
  `app.config.js` liga `usesCleartextTraffic` via `expo-build-properties` **só** em `development` e
  `preview`; `production` nunca libera (exigirá HTTPS).
- **Voz**: gravar e transcrever exige, no `.env` da **API** (não do app), `OPENAI_API_KEY`
  (transcrição) e `ANTHROPIC_API_KEY` (extração dos itens). Sem elas `POST /voice` responde 503;
  login, meta e lançamento manual funcionam sem. Chaves **nunca** vão em `EXPO_PUBLIC_*`.
- `HOST=0.0.0.0` expõe a API a toda a rede local, sem HTTPS: use só em rede confiável. O padrão
  é `127.0.0.1`.
- Build no EAS em monorepo pnpm: o EAS envia o repositório inteiro e roda `pnpm install` na raiz
  (lockfile `pnpm-lock.yaml`, `node-linker=hoisted` do `.npmrc`). O Metro resolve os `@kcal/*`
  pela condição `source`, sem `pnpm build` prévio.

## Comandos

```sh
pnpm --filter @kcal/mobile test    # jest-expo + React Native Testing Library
pnpm --filter @kcal/mobile build   # tsc --noEmit
npx expo-doctor                    # (dentro de packages/mobile)
```

## Estrutura

| Caminho | O quê |
|---|---|
| `src/app/_layout.tsx` | Providers + gate de autenticação (`Stack.Protected`): sem sessão → `/login` |
| `src/app/login.tsx`, `cadastro.tsx` | Entrar / criar conta (validação com os schemas do `@kcal/shared`) |
| `src/app/index.tsx` | Tela inicial: gravar (até 60 s) ou digitar → `POST /voice` / `POST /voice/text`; abaixo, o painel do dia |
| `src/app/revisao.tsx` | Revisão: troca/busca/cadastra alimento, quantidade, refeição → `POST /entries` por item; ou descarta |
| `src/app/meta.tsx` | Meta diária: `GET /goals?data=` + `PUT /goals` (vale a partir de hoje) |
| `src/app/lancamento.tsx` | Lançamento manual: `GET /foods?q=` → `POST /entries` (origem `manual`) |
| `src/api/` | Cliente HTTP (`Authorization: Bearer`, erros `{ erro }` → `ApiError`) |
| `src/auth/session.tsx` | Sessão (`token` + `user`) no `expo-secure-store` |
| `src/day/` | Painel do dia (`GET /days/:data`, setas de dia, editar/apagar lançamento) e datas locais |
| `src/ui/format.ts` | Números na tela: kcal inteiro, gramas com 1 casa (arredondamento do `@kcal/nutrition-core`) |
| `src/voice/` | Gravador (`expo-audio`) e a revisão em memória entre telas |

O `@kcal/shared` e o `@kcal/nutrition-core` são resolvidos pelo código-fonte (`src`), sem
`pnpm build`: condição `source` no
`metro.config.js`, `moduleNameMapper` no `jest.config.js` e `customConditions` no `tsconfig.json`.
