# Research — SPEC-002 Geometry Core

**Data**: 2026-12-12 · **Plano**: [plan.md](./plan.md) · **Spec**: [spec.md](./spec.md)

Cada item segue o formato _Decisão / Justificativa / Alternativas_. Todas as decisões D-01 a D-12 foram tomadas
aqui, como pede o ajuste A8 das [etapas](delivery-stages.md). As estruturais estão em três ADRs, aceitas pelo
responsável em 2026-12-12.

| Decisão                    | Item             | ADR                                                           |
| -------------------------- | ---------------- | ------------------------------------------------------------- |
| D-01, D-02, D-03           | R-01 a R-03      | [0004](../../docs/adr/0004-coordenadas-unidade-e-precisao.md) |
| D-04, D-05, D-06           | R-04 a R-06      | [0005](../../docs/adr/0005-paredes-juncoes-e-ambientes.md)    |
| D-07                       | R-07             | Não exigida                                                   |
| D-08, D-12 e versionamento | R-08, R-12, R-13 | [0006](../../docs/adr/0006-schema-rascunho-e-cotas.md)        |
| D-09, D-10, D-11           | R-09 a R-11      | Não exigida                                                   |

## Protótipo descartável

Antes de decidir D-04 a D-06, um protótipo fora do repositório testou a abordagem. Ele não é código do produto e
não será reaproveitado. Serve só para mostrar que a abordagem funciona. **Não substitui os testes** e não é
evidência de critério de sucesso.

| Caso                                 | Calculado à mão                                            | Protótipo                                                                                |
| ------------------------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| A                                    | 20,00 m², 18,00 m                                          | Igual                                                                                    |
| B                                    | 12,00 e 10,00 m², 14,00 e 13,00 m                          | Igual                                                                                    |
| D                                    | 24,00 m², 20,00 m                                          | Igual com coordenadas fracionárias. **24,000998 m²** com coordenadas arredondadas a 1 mm |
| H                                    | 14,00 e 10,00 m², 15,00 e 13,00 m, 4,00 m virtuais         | Igual                                                                                    |
| J                                    | 19,80 m², 22,00 m                                          | Igual                                                                                    |
| F                                    | Áreas e perímetros de [fixtures.md](contracts/fixtures.md) | Iguais, também com as paredes em outra ordem e em sentido invertido                      |
| EC-50, virtual alinhado à divisória  | 9,90 m², 13,00 m, 2,00 m virtuais, de cada lado            | Igual                                                                                    |
| EC-50, virtual perpendicular à ponta | 4,90 e 14,90 m², 8,90 e 18,00 m, 2,45 m virtuais           | Igual                                                                                    |

O caso C não foi executado no protótipo. Os tempos medidos estão em R-09.

## R-01 — Sistema de coordenadas (D-01)

**Decisão**: plano XY com X para a direita e Y para cima **na planta**, e Z como elevação a partir do piso. O
sistema é destro. A origem é um ponto qualquer escolhido por quem cria o projeto, sem significado especial.
Ângulos em radianos, a partir de +X, positivos no sentido anti-horário, no intervalo (−π, π]. Polígonos
anti-horários têm área com sinal positiva. O limite interno é sempre devolvido nesse sentido.

Conversão para o Three.js, que usa Y para cima e metros: `(x, y, z) → (x, z, −y) ÷ 1000`.

**Justificativa**: é a convenção da matemática usual, e as fórmulas não precisam de sinais trocados. A conversão é
uma rotação de −90° em torno de X, com determinante +1. Por isso a planta não fica espelhada. A tela 2D cresce para
baixo, mas isso é só apresentação.

**Alternativas**: _Y para baixo, como em SVG_ inverte o sentido dos ângulos e contamina o domínio com a tela.
_XZ no piso, como no Three.js_ prende o domínio à engine e inverte a orientação dos polígonos.

## R-02 — Unidade interna (D-02)

**Decisão**: **milímetros, em números fracionários** (`number`). Áreas internas em mm², convertidas explicitamente
para m². Nenhum resultado intermediário é arredondado. O schema declara `"unit": "mm"`. Nas consultas, o nome do
campo traz a unidade: `lengthMm`, `areaMm2`.

**Justificativa**:

- Medidas residenciais são quase sempre um número inteiro de milímetros, representado sem erro. Em metros, 0,10 já
  é uma fração binária inexata.
- A geometria **não** pode ser arredondada a inteiros. Na Fixture D, isso levou a área a 24,000998 m², no limite do
  NFR-001, com uma só parede diagonal.
- A conversão multiplica ou divide por 10, 1.000 ou 1.000.000, sempre inteiros, em uma só operação.
- A 100 m da origem, o espaçamento entre números é cerca de 1,5 × 10⁻¹¹ mm, muito abaixo de qualquer tolerância.

**Alternativas**: _Metros_ combina com o Three.js, mas a conversão é uma só divisão na fronteira, e os dados ficariam
com frações inexatas. _Milímetros inteiros_ dá igualdade exata, mas altera diagonais. _Tipos marcados por unidade_
exigem conversão em cada operação, e o nome do campo já resolve o problema com menos código.

## R-03 — Precisão e tolerâncias (D-03)

**Decisão**: constantes nomeadas, cada uma com a própria finalidade.

| Constante                           | Valor      | Usada em                                                                                                               | Por que este valor                                                                                                                                                                    |
| ----------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `COMPUTATION_EPSILON_MM`            | 10⁻⁶ mm    | Comparar valores informados diretamente: topo e base da parede, toque entre aberturas, elevação zero, limite das cotas | Muito acima do erro binário na faixa aceita e muito abaixo de qualquer medida real                                                                                                    |
| `COINCIDENCE_TOLERANCE_MM`          | 1 mm       | Coincidência de pontos, fechamento, ponto sobre segmento, toque × cruzamento, encontro da abertura com a junção        | Arredondar um ponto a 1 mm desloca até 0,71 mm (√2 ÷ 2). Abaixo disso, dados em milímetros inteiros abririam ambientes com diagonais                                                  |
| `PARALLEL_TOLERANCE_RAD`            | 0,001 rad  | Paralelismo e colinearidade, sempre junto com a distância de 1 mm                                                      | Equivale a 1 mm de desvio em 1 m. Um valor maior trataria diagonais reais como paralelas                                                                                              |
| `MIN_SHARED_STRETCH_MM`             | 10 mm      | Separar sobreposição de canto quando os segmentos não são paralelos                                                    | Arredondar uma parede curta a 1 mm a inclina mais que 0,001 rad, e a sobreposição pareceria um toque. Em um canto de 15° ou mais, pontas que passam 1 mm geram menos de 8 mm em comum |
| `MIN_ROOM_AREA_MM2`                 | 10.000 mm² | Área nula de ambiente                                                                                                  | Um quadrado de 10 cm. Nenhum ambiente residencial chega perto disso                                                                                                                   |
| `AREA_EPSILON_MM2`                  | 1 mm²      | Comparar áreas, como a soma das partes                                                                                 | 0,000001 m², mil vezes menor que o teto do NFR-001                                                                                                                                    |
| `DIMENSION_DIVERGENCE_TOLERANCE_MM` | 10 mm      | **Somente** classificar cotas                                                                                          | Veja abaixo                                                                                                                                                                           |

**Cotas, 1 cm**: valor mantido. Duas faces com erro de leitura de poucos milímetros cada, mais a irregularidade do
revestimento, explicam diferenças dessa ordem. Um erro de digitação ou de parede costuma passar muito disso. É uma
justificativa de engenharia, sem medição de campo, e pode ser revista quando houver uso real. A comparação é
`|diferença| ≤ 10 + COMPUTATION_EPSILON_MM`: 5,01 × 5,00 m não diverge, e 5,011 × 5,00 m diverge (EC-60, EC-61).

**Pontos próximos em cadeia**: se A está a 1 mm de B, e B a 1 mm de C, A e C podem não coincidir. O agrupamento só é
aceito quando **todos** os pontos estão a até 1 mm entre si. Caso contrário, há o erro `junction.ambiguous`. Assim o
resultado não depende da ordem (EC-06, FR-120). O ponto que representa o grupo é o menor em (x, y). As coordenadas
originais não mudam.

**Alternativas**: _Uma só tolerância_ é proibida pelo FR-021. _Usar 0,001 m por vir do NFR-001_: a tolerância de
coincidência tem o mesmo número por outro motivo, o arredondamento do ponto. _Predicados exatos_ resolvem erros de
10⁻¹¹ mm, irrelevantes para dados com 1 mm de precisão.

## R-04 — Segmento de referência (D-04)

**Decisão**: o segmento representa o **eixo central** da parede. As faces ficam a meia espessura de cada lado:
`left` e `right`, olhando do início para o fim. As faces são derivadas.

**Justificativa**: é a única convenção simétrica. A parede compartilhada não pertence a um dos ambientes, e inverter
o sentido não desloca o corpo. Encontros de espessuras diferentes usam a mesma regra. A Fixture A mantém 4,00 × 5,00 m
com os eixos a meia espessura para fora.

**Consequência a comunicar**: quem mede o ambiente por dentro precisa deslocar meia espessura para criar a parede.
Esse cálculo é de quem cria os dados, como o futuro editor. A cota existe para conferir o resultado.

**Alternativas**: _Face interna_ é ambígua em paredes compartilhadas. _Face externa_ não existe em paredes internas.
_Eixo com deslocamento configurável_ dá dois significados ao segmento, o que o FR-051 proíbe.

**Limitação**: duas paredes seguidas, de espessuras diferentes, só são contínuas se os eixos coincidirem. O degrau
aparece dos dois lados. Alinhá-las por uma só face não é suportado como continuação direta.

## R-05 — Junções (D-05)

**Decisão**: as junções são **derivadas**, nunca gravadas, e as paredes não são divididas. Uma junção existe quando
extremidades coincidem, quando uma extremidade toca o eixo de outra parede ou quando dois eixos se cruzam. Em cada
junção, as paredes são ordenadas por ângulo, e o canto entre duas vizinhas é o encontro das retas de suas faces.

| Situação                                                                                         | Tratamento                                                                             |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| L, T e cruz, com qualquer espessura                                                              | Um canto por setor. O encontro é contado uma vez                                       |
| Continuação com a mesma espessura                                                                | Sem canto                                                                              |
| Continuação com espessuras diferentes                                                            | Degrau, classificado como extremidade livre parcial da parede mais grossa              |
| Ponta sem encontro                                                                               | Extremidade livre com a espessura inteira                                              |
| Ângulo menor que **15°**                                                                         | `junction.angle_unsupported`                                                           |
| Canto a mais de 4 × a maior espessura do encontro                                                | `junction.angle_unsupported`. Alcança paredes quase alinhadas de espessuras diferentes |
| Ponta dentro do corpo de outra parede sem alcançar o eixo, ou que o ultrapassa sem sair do corpo | `junction.misaligned`, com a distância                                                 |
| Corpos que se invadem fora de um encontro                                                        | `wall.body_overlap`                                                                    |

**Como a invasão é detectada**: os contornos derivados não podem se cruzar, e nenhum trecho de face pode ter
comprimento negativo. Isso alcança recuos menores que a espessura e paredes paralelas próximas demais, sem união de
polígonos.

**Qual erro prevalece**: um contorno só se cruza quando corpos de paredes se invadem. Por isso, o erro é sempre
`wall.body_overlap`, e não existe um código próprio para o ambiente. O polígono autointersectante informado diretamente
às primitivas gera `polygon.self_intersecting`. Se as paredes eliminam todo o espaço do ambiente, o erro é
`room.degenerate` (EC-22).

**Constantes**: `MIN_JUNCTION_ANGLE_RAD` e `MAX_CORNER_DISTANCE_RATIO`, em `limits.ts`.

**Continuação quase reta**: com pontas a até 1 mm uma da outra, o encontro das retas das faces pode ficar a centenas de
milímetros da junção, só por causa do arredondamento. Nesse caso, a passagem é tratada como um degrau de até 2 mm, e cada
face mantém o próprio comprimento.

**Um erro por par**: duas paredes têm só um erro entre si, porque os seguintes seriam consequência do primeiro. A ordem é
`wall.duplicate` ou `wall.overlap`, `junction.misaligned`, `junction.ambiguous`, `junction.angle_unsupported` e
`wall.body_overlap`. Todo contorno que passa por uma parede com erro deixa de ser confiável.

**Por que 15°**: nesse ângulo o canto já fica a 3,83 espessuras do encontro. Abaixo disso, um erro pequeno no ângulo
move muito o canto.

**Alternativas**: _Dividir paredes nas junções_ muda a identidade e duplica aberturas e cotas. _Gravar junções_ cria
uma segunda fonte de verdade. _União de polígonos_ exige biblioteca, perde a ligação entre superfície e parede, e foi
vetada para antecipar cálculos (FR-085).

## R-06 — Ambientes, limites virtuais e divisórias (D-06)

**Decisão**:

1. O ambiente guarda um **conjunto** de referências `{ wallId, side }`, sem polígono e sem ordem.
2. O limite virtual guarda dois pontos e os dois ambientes. O ambiente **não** repete essa referência.
3. O núcleo percorre as faces de todas as paredes e obtém os contornos fechados. O ambiente é válido quando existe
   exatamente um contorno interno formado pelo conjunto declarado: suas faces mais os limites virtuais que o citam.
4. O polígono, a área e o perímetro vêm desse contorno.

| Resultado                                                                  | Erro                                                                                      |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| As faces não formam contorno fechado                                       | `room.boundary_open`, com a distância até a parede mais próxima quando houver ponta solta |
| Existe contorno, mas faltam ou sobram referências                          | `room.boundary_mismatch`, com as duas listas                                              |
| Mais de um contorno com o mesmo conjunto                                   | `room.boundary_ambiguous`                                                                 |
| Dois ambientes no mesmo contorno                                           | `room.overlap`                                                                            |
| Parede ou grupo isolado dentro do contorno                                 | `room.hole_unsupported`, com a parede e o ambiente                                        |
| Todas as faces do contorno consumidas pela espessura, ou área até o mínimo | `room.degenerate`, sem repetir `wall.body_overlap` para as mesmas paredes                 |
| Contorno que se cruza                                                      | `wall.body_overlap`, e o ambiente fica sem medida                                         |

**Aberto ou com diferença**: nos dois casos falta ou sobra alguma face. É `room.boundary_mismatch` quando todas as paredes de
um contorno foram citadas, mesmo com lados trocados, ou quando todas as faces citadas já dão para espaços fechados. Nos
demais casos, é `room.boundary_open`. Também é aberto o ambiente em que só faltam faces que outro ambiente declara: os dois
estão ligados, sem limite entre eles.

**Erros das paredes**: um ambiente que cita uma parede com erro fica sem medida e aponta a causa, sem erro próprio. Por isso,
a ponta que para dentro do corpo de outra parede gera só `junction.misaligned`, que já traz a distância (EC-13). Um erro de
comprimento ou de espessura impede a planta inteira. Um erro de altura não altera áreas.

**Sem espaço**: o contorno continua reconhecido pelos eixos, mesmo quando a espessura consome as faces. Ele é
`room.degenerate` também quando só parte delas some, mas não sobra área.

**Divisória**: não precisa de regra própria. O contorno passa pelas duas faces e pela ponta. O ambiente declara
`left` e `right` da mesma parede.

**Extremidades do limite virtual**: seguem a regra das paredes. O ponto fica no **eixo** de uma parede, em uma ponta
livre ou na ponta de outro limite virtual. O trecho dentro da parede não conta: a medida começa onde a linha sai do
contorno das paredes. É por isso que, na Fixture H, um segmento de 4,15 m entre eixos tem 4,00 m de limite.

**Justificativa**: um único percurso resolve paredes compartilhadas, faces com vários ambientes, divisórias e limites
virtuais. Ambientes válidos são contornos distintos e, por isso, não podem se sobrepor parcialmente. Mover uma parede
atualiza o ambiente ou gera erro. Não há divergência silenciosa.

**Alternativas**: _Polígono próprio_ é proibido pelo FR-060. _Ponto interno que escolhe o contorno_ é mais simples,
mas aceitaria em silêncio um contorno diferente do pretendido. _Lista ordenada_ exige que o consumidor conheça o
percurso e cria erros de ordem sem ganho. _Ambiente e limite virtual citando um ao outro_ guarda a mesma relação duas
vezes.

## R-07 — Posição das aberturas (D-07)

**Decisão**: `offset` é a distância, ao longo do eixo, do **ponto inicial da parede até a borda mais próxima** da
abertura. Ao inverter a parede, o valor vira `comprimento − offset − largura`. A abertura atravessa as duas faces.

- **Horizontal**: precisa caber em um trecho livre **das duas faces**, entre junções. Tocar a junção ou a ponta livre
  é válido. Invadir a junção é `opening.junction_conflict` (EC-25, EC-26, EC-53).
- **Vertical**: `elevation ≥ 0` e `elevation + height ≤` altura da parede. Tocar é válido.
- **Porta e passagem**: elevação zero, ou `opening.elevation_not_zero`.
- **Limite virtual que encosta no vão**: válido. Cada trecho desconta a própria parte (EC-41).

**Alternativas**: _Centro_ muda a posição da borda quando a largura muda. _Distância a partir da face interna_ depende
do ambiente, e a mesma parede pode ter dois.

## R-08 — Confirmação e rascunho (D-08)

**Decisão**: toda medida de entrada usa uma só forma, com três estados:

```text
{ value, source, status: "confirmed" | "unconfirmed" }
{ value: null, source: null, status: "unknown" }      ← só em rascunho
```

- O valor é um número ou um ponto. **Cada ponto** da parede e do limite virtual tem a própria origem e confirmação.
- O rascunho tem as **mesmas coleções e campos** do projeto. Mudam só `kind: "draft"` e a permissão do estado
  `unknown` e de valores finitos inválidos.
- Uma medida derivada é confirmada quando todas as entradas que a formam estão confirmadas. A exceção é a distância
  ligada a uma cota (FR-092).

**Justificativa**: por ponto é a menor granularidade que faz sentido. Por coordenada, seria possível confirmar só o X,
sem uso prático. Por parede, um ponto inferido contaminaria o outro, ou seria dado como confirmado sem ser.

**Alternativas**: _Dois schemas independentes_ duplicam campos que podem divergir. _Campo opcional no lugar de
`unknown`_ confunde esquecimento com desconhecimento. _Rascunho como texto livre_ não garante ida e volta.

## R-09 — Limites (D-09)

**Decisão**: valores em [data-model.md](data-model.md#limites). Principais: 200 paredes, 50 ambientes, 200 aberturas,
50 limites virtuais, 300 cotas, 1.000 junções, ±100 m de coordenada e 1.048.576 caracteres de JSON.

**Justificativa**: a Fixture F, de 60 m², usa 8 paredes, 5 ambientes e 9 aberturas. O limite é 25 vezes maior em
paredes. O de **junções** é necessário porque poucas paredes podem gerar muitos cruzamentos:

| Caso do protótipo                        | Paredes | Junções | Mediana   |
| ---------------------------------------- | ------- | ------- | --------- |
| Distribuição residencial sintética       | 60      | 67      | 0,62 ms   |
| Distribuição residencial sintética       | 200     | 206     | 4,04 ms   |
| Grade adversa                            | 60      | 900     | 9,5 ms    |
| Grade adversa, outra versão do protótipo | 100     | 2.500   | 58 ms     |
| Grade adversa, outra versão do protótipo | 250     | 15.625  | 2.084 ms  |
| Grade adversa, outra versão do protótipo | 500     | 62.500  | 39.024 ms |

São medidas exploratórias em uma só máquina. Mostram como o custo cresce, e **não prometem desempenho** (SEC-008). As
medições válidas são as do NFR-004, nas etapas 002.5 e 002.9.

**Ordem das verificações**: tamanho do texto, leitura do JSON, profundidade e total de valores, quantidades por
coleção, schema, e só então os cálculos. As junções são contadas enquanto são encontradas, e a operação para no limite.
Essa é a única exceção à regra de verificar antes de calcular, e está registrada na US-007.

**Complexidade**: pares de paredes, O(n²), até 19.900. Cruzamento entre arestas dos contornos, O(a²). Ordenação por
junção, O(k log k). Nenhuma estrutura espacial é necessária.

## R-10 — Dependências (D-10)

**Decisão**: matemática própria e pequena. Uma dependência de execução, já usada no monorepo, e duas de
desenvolvimento.

| Dependência                                       | Uso                                         | Avaliação                                                                                                                                                      |
| ------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `zod` 4.6.7                                       | Schema, só em `project/` e `serialization/` | Já adotada. Mesma versão do app                                                                                                                                |
| `fast-check` 4.11.0 (dev)                         | Propriedades do FR-142                      | MIT, uma dependência (`pure-rand`), publicada em 2026-11-21. Reduz sozinha o caso que falhou. A semente fica fixa para reproduzir                              |
| `eslint-plugin-import-x` (dev, em `@repo/config`) | Detectar ciclos                             | MIT, aceita ESLint 10. Usa um binário nativo. A versão mais nova saiu no dia desta pesquisa: **fixar uma com ao menos 7 dias** e conferir auditoria e licenças |

**Rejeitadas**: `polygon-clipping`, porque união de polígonos está fora do escopo e não há versão nova desde 2023.
`robust-predicates`, porque a precisão extra não muda nada com tolerância de 1 mm. Bibliotecas gerais de geometria,
porque as fórmulas necessárias têm poucas linhas. O percurso de contornos depende do modelo de paredes, e nenhuma
biblioteca avaliada o entrega pronto.

## R-11 — Pacote, interface pública e build (D-11)

**Decisão**:

- `packages/geometry`, com nome `@repo/geometry`. Sem build: o pacote expõe o TypeScript, com imports relativos `.ts`.
- **`exports` com um subcaminho por módulo**, apontando para o arquivo que define os símbolos. Não há `index.ts`, e a
  convenção atual é mantida sem exceção (resolve C-3). O que não está em `exports` não pode ser importado.
- Fixtures em um subcaminho por arquivo, como `@repo/geometry/fixtures/reference-house`.
- **Barreira contra tecnologias proibidas**, em três níveis: `tsconfig` só com a biblioteca da linguagem, sem DOM nem
  Node (`console`, `fetch`, `window` e `process` não compilam). Lint que só permite `zod` e caminhos relativos.
  `package.json` sem outras dependências.
- **Ciclos**: `import-x/no-cycle`. O lint também impõe a ordem das camadas.
- **Determinismo**: lint proíbe `Date` e `Math.random`.
- **Exceções do lint**: Vitest e fast-check em todos os testes. ESLint e `node:*` só em `tests/boundaries.test.ts`.
- Um teste da etapa 002.1 comprova que um import proibido e um ciclo reprovam o lint.

**A verificar na 002.8**: o consumo a partir de um app Next.js. O `tsconfig` do consumidor precisará de
`allowImportingTsExtensions`, e o Next, de `transpilePackages`. Essa mudança em `apps/web` fica para a SPEC-003, pois
o app não muda nesta spec (FR-153). O contrato é provado por um teste que só usa os subcaminhos públicos.

**Navegador (NFR-002)**: na 002.8, a Fixture F é empacotada com o Vite que já acompanha o Vitest, em uma pasta temporária
fora do repositório, servida com a CSP de produção e conferida em um navegador. O app não muda.

**Zod sem geração de código (C-5)**: o teste no pacote instalado mostrou que a opção `jitless` por chamada **não**
evita a tentativa de usar `Function`. Só `z.config({ jitless: true })` evita. O módulo do schema fará essa
configuração. Ela é global no Zod e alcança quem usa a mesma cópia. O efeito é só desligar a otimização, o que o app já
faz. É uma exceção consciente e documentada ao estado global.

**Alternativas**: _Compilar para `dist`_ acrescenta etapa e artefato sem consumidor que precise. _`index.ts` único_
exigiria exceção à convenção.

## R-12 — Cotas (D-12)

**Decisão**: um só tipo, a distância entre duas faces: `from` e `to`, cada uma `{ wallId, side }`. As faces precisam
ser paralelas, estar voltadas uma para a outra e limitar um mesmo ambiente.

- **Medida calculada**: média das distâncias do ponto médio de cada face à reta da outra. É simétrica, e faces
  perfeitamente paralelas dão o valor exato.
- **Inversão da parede**: a operação `reverseWall` troca o lado em ambientes e cotas e recalcula a posição das
  aberturas, tudo junto. É a única alteração do modelo oferecida, porque fazê-la à mão quebraria referências.
- **Conflito**: cotas com o mesmo par de faces, em qualquer ordem, que diferem entre si em mais de 1 cm.

**Justificativa**: cobre largura e comprimento internos, o mínimo do FR-096. Espessura, altura e dimensões de aberturas
já são entradas com origem e confirmação próprias. Uma cota para elas criaria duas fontes de verdade.

**Alternativas**: _Cota entre pontos quaisquer_ não identifica a superfície medida. _Cota de ambiente por "largura"_ é
ambígua em ambientes em L.

**Limitação**: o comprimento de uma divisória, da ponta até a parede, não pode ser declarado como cota nesta versão.

## R-13 — Versionamento do schema

**Decisão**: `schemaVersion: 1`, número inteiro, lido antes do restante. Qualquer outro valor é rejeitado com
`schema.unsupported_version`. Toda mudança que altere a leitura ou o significado de um campo cria uma versão nova.
Migrações só serão escritas quando existir a versão 2.

**Alternativas**: _Versão semântica_ sugere compatibilidade parcial, que não existe com campos inesperados rejeitados.

## R-14 — Análise de ameaças (SEC-009)

**Referências**: OWASP Top 10:2025, ASVS 5.0.0 e Cheat Sheet Series (_Input Validation_, _Deserialization_ e
_Prototype Pollution Prevention_). As versões do Top 10 e do ASVS foram conferidas em 2026-12-12. Servem de guia. Não há declaração de conformidade. As listas
de API e de LLM não se aplicam, porque não há API nem IA nesta spec.

**Ativos**:

- **Planta da residência**: informação privada sobre a disposição física de uma casa.
- **Integridade das medidas**: a base de orçamentos e decisões de compra.
- **Disponibilidade**: a aba do navegador ou o processo que usa o pacote.
- **Cadeia de dependências** do monorepo.

**Fronteira**: texto JSON ou objeto vindo de fora do pacote. O pacote não lê arquivos, rede nem armazenamento.

| Ameaça                                             | Impacto                                           | Referência | Controle                                                              | Etapa         |
| -------------------------------------------------- | ------------------------------------------------- | ---------- | --------------------------------------------------------------------- | ------------- |
| Texto muito grande                                 | Travamento por memória                            | A10:2025   | Tamanho verificado antes de `JSON.parse`                              | 002.7         |
| Estrutura profunda, circular ou com valores demais | Estouro de pilha ou travamento                    | A10:2025   | Varredura iterativa com limites, antes do schema                      | 002.7         |
| Muitos elementos, com custo quadrático             | Travamento por CPU                                | A06:2025   | Limite por coleção e de junções                                       | 002.2 e 002.3 |
| `__proto__`, `constructor`, campos inesperados     | Alteração de objetos do sistema que usa o pacote  | A08:2025   | Objetos estritos. Índices por identificador em `Map`, nunca em objeto | 002.2         |
| Objeto com _getter_ ou classe própria              | Execução de código alheio durante a leitura       | A08:2025   | Só objetos e listas simples são aceitos                               | 002.7         |
| `NaN`, infinito, `1e999`                           | Medidas erradas em silêncio                       | A10:2025   | Rejeição no schema e nas primitivas                                   | 002.1         |
| Marca falsa de projeto válido                      | Medidas não confiáveis apresentadas como válidas  | A08:2025   | A leitura e a gravação sempre validam de novo                         | 002.7         |
| Entrada copiada em mensagens de erro               | Exposição de dados da planta                      | A10:2025   | Trechos limitados a 64 caracteres, sem stack                          | 002.1         |
| Execução de dados                                  | Controle da página ou do processo                 | A05:2025   | Sem `eval`. Zod sem geração de código                                 | 002.1 e 002.7 |
| Dependência comprometida                           | Código malicioso no desenvolvimento ou no produto | A03:2025   | Versões exatas, auditoria, licenças e prazo mínimo após publicação    | 002.1         |

**Riscos residuais**:

- **Chave repetida no JSON**: `JSON.parse` mantém só a última e não avisa. Detectar exigiria um leitor próprio. Aceito
  e documentado. Os arquivos gravados pelo pacote nunca têm chaves repetidas.
- **Tempo de execução**: os limites reduzem o pior caso, mas a chamada é síncrona. Quem a usar no navegador com
  projetos no limite deve medir antes.
- **Privacidade**: nomes de ambientes e identificadores podem aparecer nos erros. Quem os exibir ou registrar é
  responsável por isso.
