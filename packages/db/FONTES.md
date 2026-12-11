# Fontes e licenças da base de alimentos padrão

Base atual: **268 alimentos padrão** (`src/seed/`). Regra do produto: **nenhum número sem origem**.
Cada alimento carrega a origem no campo `fonte`; este arquivo diz de onde vem cada tabela, o que o
termo de uso permite e quais riscos ficam. Datas de acesso: 2026-12-10.

| Origem | Itens | Arquivo | Uso |
|---|---|---|---|
| TACO 4ª ed. revisada e ampliada (NEPA/UNICAMP, 2011) | 195 novos + os 46 iniciais conferidos | `foods-taco.ts`, `foods-iniciais.ts` | valores copiados sem alteração |
| Rótulos de produtos vendidos no Brasil (Open Food Facts) | 26 novos + 4 que substituem valores sem origem (30 no arquivo) | `foods-rotulos.ts` | média de amostras registradas |
| USDA FoodData Central (SR Legacy) | 1 (macarrão cozido) | `foods-usda.ts` | copiado, domínio público |
| Alimentos iniciais (T-0xx) | 46 | `foods-iniciais.ts` | ver "Correções nos 46" |

## O que cada termo permite

**TACO (NEPA/UNICAMP)** — PDF oficial da 4ª ed.
(<https://www.cfn.org.br/wp-content/uploads/2017/03/taco_4_edicao_ampliada_e_revisada.pdf>, o mesmo
arquivo que o NEPA publica em `unicamp.br/nepa/taco`). A ficha catalográfica diz, literalmente:
"É permitida a reprodução total ou parcial do material, desde que seja citada a fonte." →
**uso permitido com citação.** A citação está em `fonte` (`TACO 4ª ed. nº <item> — <descrição>`),
e o app deve mostrar a fonte. Sem cláusula de uso comercial, nem restrição de app. Risco baixo.

**TBCA (USP/FoRC)** — **NÃO USADA.** O Jornal da USP
(<https://jornal.usp.br/?p=268561>) informa: "o acesso para consulta é gratuito e livre, mas é
necessário adquirir licença paga para o uso de sua base de dados em outra ferramenta de trabalho".
Embutir a TBCA num app é exatamente isso. Não achei termo público de uso em `tbca.net.br`; sem
licença, fica de fora. É por isso que não há "pizza baiana" nem outras pizzas/pratos que só a TBCA
traz. Se o dono quiser a TBCA, o caminho é pedir a licença ao FoRC (item H-026).

**USDA FoodData Central** — domínio público, CC0 1.0 (<https://fdc.nal.usda.gov/>, seção
Licensing: "no permission is needed for their use, but we request that users list FoodData
Central as the source"). Uso permitido; citamos o número do FDC. Usada só onde a TACO não tem a
preparação (macarrão cozido: FDC 169737, 158 kcal / 5,8 P / 30,9 C / 0,93 G por 100 g).

**Open Food Facts** (<https://world.openfoodfacts.org/terms-of-use>) — banco sob **ODbL**; conteúdo
individual sob Database Contents License; imagens CC BY-SA (não usamos imagens). A ODbL exige
**atribuição** e **compartilhamento pela mesma licença de bases derivadas**. Aqui extraímos
poucas dezenas de linhas (uma amostra por marca, 3 a 25 por alimento) e calculamos médias: tratamos
como extração insubstancial e valor numérico de rótulo (fato), não como base derivada redistribuída.
**Isso é interpretação nossa, não parecer jurídico → risco ambíguo, registrado no H-026 para o dono
decidir antes de publicar na loja.** Mitigação já feita: cada alimento guarda as amostras (marca,
EAN, valores) e a fonte cita "Open Food Facts BR"; a atribuição deve entrar na tela "Sobre/Fontes"
do app.

Outras fontes avaliadas e não usadas: Anvisa RDC 359/2003 e IN 75/2020 (tabela de porções — não
consegui baixar o texto com a tabela; por isso as porções vêm só dos rótulos), cardápios de redes de
fast food (termos do site proíbem cópia; sem tabela aberta).

## Como cada tipo de dado foi obtido

### TACO
Texto extraído do PDF (`pdftotext -raw`), tabela 1, colunas energia (kcal), proteína, lipídeos e
carboidrato, por 100 g de parte comestível. `Tr` (traço) e `NA` viram 0. O parser leu os 597 itens;
conferi que cada item escolhido bate com a energia pela fórmula 4P+4C+9G (±10 %); os 4 que não
batem são da própria tabela (carboidrato inclui fibra; cerveja tem álcool) e estão numa lista de
exceções no teste. A cerveja (nº 474) tem nota de rodapé no PDF e foi conferida à mão.
`*` na tabela = valor não determinado: esses itens (leite integral e desnatado UHT, iogurte sabor
abacaxi, coco verde) **não foram usados**.

### "Rótulo médio" (Open Food Facts BR)
Para industrializados que não estão na TACO (pizza congelada, iogurte grego, leite
desnatado/semidesnatado/zero lactose, batata palha, bebidas lácteas, pães industrializados etc.).
Método (reproduzível; as amostras estão em `foods-rotulos.ts`):
1. Busca por nome no índice do Open Food Facts; só **EAN brasileiro (789…)**.
2. Só rótulo **coerente**: kcal ≈ 4P+4C+9G (±12 % + 10 kcal) — descarta valor por porção e digitação.
3. **Uma amostra por marca**.
4. Descarta amostras a mais de 20 % da **mediana** de kcal (ex.: leite "por 200 ml" digitado como 100 ml).
5. Valor = **média** das amostras que sobraram (kcal inteiro, macros com 1 casa).
O teste `foods-data.test.ts` confere que cada valor é a média das amostras guardadas.
Leites e bebidas: valor por 100 mL usado como por 100 g (o app converte ml 1:1; erro ≤ 3 %).

Amostras por alimento: 3 a 27, **exceto** Pizza de frango com catupiry (1 rótulo: Seara),
Pizza quatro queijos (2: Sadia, Seara) — baixa confiança, avisado no `fonte` ("de 1 marca").

### Porções (fatia, pote, copo…)
Só onde o **rótulo** informa e as marcas concordam: pizza congelada de 460 g = **fatia de 77 g**
(Sadia e Perdigão informam 77 g; pizza de delivery costuma ser maior — a pessoa pode informar gramas),
iogurte grego **pote 90 g** (Nestlé, Vigor, Danone), leite **copo 200 g** (porção de rótulo de
todas as marcas), batata palha **porção 25 g**, pão de hambúrguer **unidade 50 g**, queijo cottage
50 g, requeijão 30 g, sorvete **bola 60 g**, creme de avelã **colher de sopa 20 g**, água e sal
30 g, salgadinho 25 g. Os demais (coxinha, pão caseiro, hambúrguer…) ficam **sem porção**: o app
pede o peso em vez de chutar.

## Correções nos 46 iniciais (conferidos contra a TACO)
- **Leite integral**: a fonte dizia "TACO — Leite, de vaca, integral" (61 kcal), mas a TACO 4ª ed. traz
  `*` (não determinado) nessa linha — o valor não vinha dessa edição. Agora: **média de 22 rótulos
  UHT** (59 kcal / 3,1 P / 4,6 C / 3,0 G).
- **Maçã**: gordura 0,4 g → 0 g (TACO nº 222: lipídeos = traço).
- **Biscoito cream cracker, chocolate ao leite, requeijão cremoso**: eram "rótulo médio" sem origem;
  passam para TACO nº 13, 495 e 468.
- **Pão de forma, granola, pasta de amendoim**: eram "rótulo médio" sem origem; passam a médias de
  rótulos documentadas (7, 10 e 17 marcas).
- **Whey protein**: valor mantido (400 kcal / 80 P / 10 C / 5 G), mas a fonte agora diz que o rótulo de
  origem não foi registrado (2 dos 3 rótulos de whey concentrado achados dão 67–74 % de proteína, não 80 %).
  Pendência no H-026.
- Os outros 37 itens que citam a TACO **batem exatamente** com a tabela.

**Bancos já em uso**: o seed é idempotente por nome e **não atualiza** linhas existentes; quem já tem
"Leite integral"/"Maçã"/… no banco continua com o valor antigo (lançamentos antigos têm snapshot, então
nada muda no histórico). Itens novos entram no próximo start. Corrigir linhas existentes exigiria
uma migração de dados — não feita (decisão do dono, H-026).

## Busca (decisões)
- Nome curto continua no item mais comum: "pão" → Pão francês, "leite" → Leite integral, "iogurte" →
  Iogurte natural, "batata" → Batata inglesa cozida, "queijo" → mussarela, "bife" → patinho grelhado.
  Nenhum nome/apelido se repete entre dois alimentos (teste em `foods-core`).
- "pizza" sozinha devolve candidatos (a pessoa escolhe o sabor). "pizza baiana": **não existe** na
  base (nenhum rótulo/tabela livre achado) → `none`, nunca outro sabor.
- O extrator por regras agora protege o "com" quando o trecho forma um nome conhecido ("pizza de
  frango com catupiry") e não trata "zero" como número no meio do nome ("leite zero lactose").
- Desempenho (`matchFood`, 268 itens, banco em memória, carga + casamento): ≈ 2,4 ms por chamada (limite do teste: 50 ms).
- Tamanho: o seed acrescenta ≈ 72 KB ao arquivo SQLite (100 KB vazio → 172 KB com os 268 padrões); código-fonte dos dados ≈ 134 KB (≈ 25 KB comprimido no bundle).

## Como regenerar / ampliar
Não há script no repo: `foods-taco.ts` e `foods-rotulos.ts` foram gerados a partir do PDF da TACO e
da coleta no Open Food Facts conforme o método acima, e podem ser editados à mão. Ao acrescentar
item novo: cite a fonte e o item (TACO nº / EAN das amostras) e rode `pnpm --filter @kcal/db test`.
