# @repo/renderer

Transforma um projeto do [Geometry Core](../geometry/README.md) em dados de cena: posições, normais e a origem de cada trecho. Funções puras, sem
React, navegador ou GPU ([SPEC-003](../../specs/003-procedural-3d-rendering/spec.md)).

**Estado atual**: gera a casa inteira, com as câmeras, o ponto de vista de cada ambiente e a escolha das paredes ocultas. `apps/web` o usa em `/verificacao` e em
`/visualizacao`. O renderer não seleciona, não realça nem edita: a seleção e a edição ficam no app e em `@repo/editor`
([SPEC-004](../../specs/004-interactive-residential-editor/spec.md), S1 a S3).

## Responsabilidades e fronteiras

| Quem                             | Faz                                                                                           | Não faz                                         |
| -------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `@repo/geometry`                 | Valida, mede, acha junções, corpos das paredes e superfícies                                  | Nada gráfico. Não pode importar este pacote     |
| `@repo/renderer`                 | Classifica o projeto, gera triângulos, calcula enquadramentos e decide que paredes se ocultam | Medidas, cores, mensagens, desenho, gravação    |
| `apps/web/features/house-viewer` | Desenha, escolhe cores e luz, move a câmera, traduz situações em texto                        | Medidas, regras geométricas e forma das paredes |

- A dependência tem um só sentido: `apps/web → renderer → geometry`. O lint só aceita aqui `@repo/geometry/*`, `@repo/furniture/*`, `three` e módulos próprios, e
  `tests/boundaries.test.ts` prova que as barreiras funcionam ([ADR-0007](../../docs/adr/0007-renderer-separado-do-desenho.md)).
- `three` só triangula polígonos. Nenhum objeto dele sai do pacote.
- **Falta uma medida ou uma relação entre paredes? Ela é pedida ao Geometry Core**, e não calculada aqui
  ([ADR-0008](../../docs/adr/0008-corpos-das-paredes-e-vaos.md)).

## Uso

Importe do subcaminho que define o símbolo. Não há importação da raiz do pacote.

O exemplo é um teste completo, com a sala de 4,00 × 5,00 m da Fixture A. Ele está em `tests/readme-example.test.ts` e roda com
`pnpm --filter @repo/renderer test`:

```ts
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { buildHouseScene } from "@repo/renderer/house-scene";
import { openProject } from "@repo/renderer/open-project";
import { expect, it } from "vitest";

it("gera a sala de 4,00 × 5,00 m, sem navegador nem GPU", () => {
  // 1. Aceita qualquer valor. Só `ready` pode ser desenhado.
  const opened = openProject(rectangularRoom.project);
  if (opened.kind !== "ready") throw new Error(opened.kind);

  // 2. Gera a casa inteira, ou diz por que não.
  const result = buildHouseScene(opened.project, opened.analysis);
  if (!result.ok) throw new Error(result.reason);
  const { bounds, floors, origin, walls } = result.scene;

  // 3. Metros, com a casa centrada: 4,30 × 5,30 m por fora e 2,70 m de altura.
  expect(origin).toEqual({ xMm: 2000, yMm: 2500 });
  expect(bounds).toEqual({ min: [-2.15, 0, -2.65], max: [2.15, 2.7, 2.65] });

  // 4. Uma malha por parede. Cada trecho diz de onde veio.
  expect(walls.map(({ wallId }) => wallId)).toEqual([
    "east",
    "north",
    "south",
    "west",
  ]);
  const [floor] = floors.parts;
  expect(floor).toMatchObject({ role: "floor", origin: { roomId: "room" } });

  // 5. Três vértices por triângulo, três números por vértice, sem índice.
  let areaM2 = 0;
  for (let i = 0; i < floors.positions.length; i += 9) {
    const [ax = 0, , az = 0, bx = 0, , bz = 0, cx = 0, , cz = 0] =
      floors.positions.subarray(i, i + 9);
    areaM2 += Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2;
  }
  expect(areaM2).toBeCloseTo(20, 4);
});
```

Para desenhar no Three.js, cada malha vira uma `BufferGeometry` com `positions` e `normals` como atributos de três números. Leia antes
[Ciclo de vida e recursos](#ciclo-de-vida-e-recursos).

### Interface pública

| Subcaminho        | Símbolos                                                                                                                                                     | Para quê                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `/open-project`   | `openProject(input)`, `describeProject(project, analysis)`. Tipo `OpenedProject`                                                                             | Única entrada de dados não confiáveis                        |
| `/house-scene`    | `buildHouseScene(project, analysis, origin?)`. Tipos `HouseScene`, `HouseSceneResult`                                                                        | A casa inteira, ou o motivo da falha                         |
| `/coordinates`    | `sceneOriginOf(bounds)`, `toScene(point, origin)`, `toProject(point, origin)`. Tipos `SceneOrigin`, `ProjectPoint`, `ScenePoint`                             | Passar do projeto para a cena e voltar                       |
| `/framing`        | `frameOverview(bounds, viewport)`, `frameTop(bounds, viewport)`. Tipos `Viewport`, `OverviewFraming`, `TopFraming`                                           | Câmera inicial, limites e planos de alcance                  |
| `/furniture-mesh` | `buildFurnitureMesh(object)`, `placementOf(object, origin)`. Tipos `FurnitureMesh`, `FurniturePart`, `FurniturePlacement`                                    | A malha local de um objeto de mobília e o lugar dele na cena |
| `/viewpoint`      | `viewpointOf(room, origin)`, `keepsViewpoint(position, room, origin)`. Tipo `Viewpoint`                                                                      | De onde ver um ambiente por dentro, ou `too-narrow`          |
| `/wall-hiding`    | `hiddenWalls(walls, camera, previous)`                                                                                                                       | Paredes externas entre a câmera e a casa                     |
| `/limits`         | `MAX_SCENE_TRIANGLES`, `EYE_HEIGHT_MM`, `MIN_VIEWPOINT_CLEARANCE_MM`, `HIDE_WALL_SINE`, `SHOW_WALL_SINE`, `FRAME_WIDTH_MM`, `FRAME_DEPTH_MM`, `MIN_FRAME_MM` | Limites e medidas de apresentação                            |
| `/fixtures`       | `crossingWalls`, `lowHostTallBranch`, `tallHostLowBranch`, `raisedWall`, `unconfirmedRoom`, `stackedOpenings`. Tipos `GraphicFixture`, `HeightsExpected`     | Plantas de teste, com valores feitos à mão                   |

`tests/public-contract.test.ts` falha se um símbolo entrar ou sair. O tipo de uma malha é `HouseScene["floors"]`, e o de uma parede,
`HouseScene["walls"][number]`.

Todas as funções são síncronas, não alteram a entrada e não guardam estado. O mesmo projeto dá a mesma cena, qualquer que seja a ordem das listas.

## Entradas aceitas

`openProject` recebe `unknown` e sempre valida. O tipo ou a marca dos dados nunca são prova. Texto JSON precisa passar antes por
`deserializeProject`, do Geometry Core.

| `kind`        | Quando                                             | Traz                                                                    |
| ------------- | -------------------------------------------------- | ----------------------------------------------------------------------- |
| `ready`       | Projeto válido. **O único que pode ser desenhado** | `project`, `analysis`, `isEmpty`, `hasInconsistency` e `hasUnconfirmed` |
| `incomplete`  | Só faltam medidas                                  | `issues`                                                                |
| `unsupported` | Todos os erros são de recurso ainda não suportado  | `issues`                                                                |
| `draft`       | Rascunho bem formado, com ou sem problemas         | Nada. Vira projeto só por `validateProject`                             |
| `invalid`     | Qualquer outro caso                                | `issues` e `truncated`, se a lista foi cortada                          |

Em `ready`, `isEmpty`, `hasInconsistency` (cotas confirmadas que divergem ou se contradizem) e `hasUnconfirmed` são independentes. Uma casa só pode ser
apresentada como confirmada quando os três são falsos.

`buildHouseScene` espera o que `openProject` devolveu em `ready`, e responde `{ ok: true, scene }` ou `{ ok: false, reason }`:

- `too-complex`: passa de 100.000 triângulos. Tentar de novo não adianta.
- `generation-failed`: um número não finito, um triângulo sem área ou um piso que não confere com o polígono.

**Nunca há cena parcial**: uma casa sem uma parede pareceria certa.

## Transformação

| Projeto                                                 | Cena                                            |
| ------------------------------------------------------- | ----------------------------------------------- |
| Milímetros. X à direita e Y para cima na planta. Z sobe | Metros. X à direita, Y sobe, −Z é o Y da planta |

`(x, y, z) → (x − cx, z, −(y − cy)) ÷ 1000`, em que `(cx, cy)` é `scene.origin`, o centro da casa em planta. A elevação não muda. Nada é espelhado: a
esquerda de uma parede continua à esquerda.

O centro é subtraído ainda em milímetros e precisão dupla. Por isso a precisão simples da GPU erra no máximo 0,1 mm em toda a faixa aceita. Use sempre
`toScene` e `toProject`, e nunca leia medidas da cena: elas vêm de `analysis`.

## O que é gerado

```text
HouseScene
├── origin, bounds, triangleCount
├── walls[]            uma por parede, em ordem de identificador
│   ├── solid          faces, pontas livres, topo, superfícies dos vãos e o que sobra de uma vizinha mais baixa
│   ├── contacts[]     contato coberto por cada vizinha
│   ├── footprint      marca no chão
│   └── frames, glass  molduras e vidros, ou `null`
├── floors             um trecho por ambiente
└── thresholds         um trecho por porta ou passagem
```

- **Paredes**: cada uma sobe da sua base até a sua altura, sobre os `wallBodies` da análise. A área de cada face é a líquida do Geometry Core.
- **Junções**: os corpos cobrem a região das paredes sem sobreposição. Duas que terminam juntas dividem o canto, e a que passa fica com o miolo. Onde
  duas alturas se encontram, aparece só a parte que a vizinha não cobre. O que ela cobre fica em `contacts`.
- **Pisos**: o polígono interno do ambiente, sem espessura. A soma dos triângulos é conferida com a área, com tolerância de 1 mm². Um limite virtual não gera malha.
- **Vãos**: cada face é cortada em faixas nas bordas dos vãos, sem operação booleana. Laterais, verga e peitoril fecham a espessura, e não existem onde o
  vão chega ao topo, à base ou a outro vão.
- **Esquadrias**: porta tem moldura em três lados, sem folha. Janela, em quatro, com vidro. Passagem não tem. Ficam dentro do vão, são só apresentação e somem
  quando a moldura teria menos de 5 mm.
- **Soleiras**: o retângulo entre as duas faces, sob portas e passagens de paredes com base zero.
- **Emendas**: superfícies vizinhas têm vértices coincidentes. Sem isso, a GPU abre pontos claros entre elas.

## Identificação

Cada malha traz `parts`: trechos contíguos, sem sobra, com `start` e `count` em vértices, um `role` e a `origin` no projeto.

| `role`                                   | `origin`                                              |
| ---------------------------------------- | ----------------------------------------------------- |
| `face`                                   | `wallId`, `side`, `space` e o trecho, `start` a `end` |
| `free-end`                               | `wallId`, `space`                                     |
| `top`, `bottom`, `footprint`             | `wallId`                                              |
| `contact`                                | `wallId`, `neighborId`                                |
| `jamb`, `head`, `sill`, `frame`, `glass` | `wallId`, `openingId`, `openingType`                  |
| `threshold`                              | `wallId`, `openingId`, `openingType`                  |
| `floor`                                  | `roomId`                                              |

A origem é a mesma ao refazer a cena do mesmo projeto. **O pacote não cria identificadores**: o trecho de uma face não tem um no domínio, e é indicado por
parede, lado, espaço e posição. Se a parede mudar de lugar, a posição muda junto.

Para achar a origem de um triângulo, procure a parte em que `start ≤ 3 × triângulo < start + count`.

## Materiais e aparência

A cena não traz cor. O app a aplica por `role` e `origin`, com uma cor por vértice (`scene/palette.ts`), e usa só dois materiais, qualquer que seja a casa:
um fosco, para o que é opaco, e um translúcido, para os vidros. Trocar a cor de uma face ou de um piso muda só as cores daquele trecho, sem refazer posições
nem tocar nos outros. As cores são de apresentação para o renderer, que não as conhece. Na SPEC-004, o app as guarda na casa (`House.appearance`, em `@repo/editor`), e nunca no projeto.

## Modos, câmera e ocultação

| Modo           | De onde vem                 | Câmera                                                                                                     |
| -------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Visão 3D       | `frameOverview`             | Perspectiva de 35°, a 55° de inclinação, com a casa inteira na tela. Gira, inclina de 15° a 85° e aproxima |
| Vista superior | `frameTop`                  | Sem perspectiva. Desloca e aproxima até 10 vezes                                                           |
| Visão interna  | `viewpointOf`, por ambiente | Parada a 1,60 m do piso, no ponto mais longe das paredes. Só o olhar gira                                  |

- `viewpointOf` responde `{ available: false, reason: "too-narrow" }` quando não há ponto a 300 mm ou mais das bordas. É um limite da câmera, e não um erro da planta
  nem uma medida de circulação.
- **Ocultação**, só na visão 3D: `hiddenWalls` devolve as paredes externas que têm a câmera do lado de fora. Externa (`isExternal`) é a que tem um lado só voltado
  para o exterior e nenhum trecho exterior no outro.
- Passe em `previous` o resultado anterior, para a parede não piscar. Passe `null` ao abrir, restaurar a câmera ou religar a ocultação. Se nada mudou, volta o mesmo
  conjunto, e basta comparar a referência.
- Ao ocultar uma parede, esconda `solid`, `frames`, `glass` e `contacts` dela, mostre `footprint` e, em cada vizinha visível, o `contacts` dela com esse
  `neighborId`. Sem isso, a vizinha fica aberta.

## Estado

O pacote não guarda nenhum. No app, há três separados:

| Estado                               | Onde fica                    | Observação                                  |
| ------------------------------------ | ---------------------------- | ------------------------------------------- |
| Projeto e análise                    | Propriedade de `HouseViewer` | Só leitura. A cena é derivada e descartável |
| Modo, ambiente, ocultação e sombras  | `view-state.ts`              | Volta ao início ao abrir outro projeto      |
| Câmera e conjunto de paredes ocultas | Na cena                      | Muda sem renderizar a interface de novo     |

Nada disso é gravado.

## Ciclo de vida e recursos

O pacote não cria nenhum recurso gráfico, ouvinte ou tarefa. `buildHouseScene` devolve listas de números, e quem as desenha responde pelo que criar com
elas. Hoje é `apps/web/features/house-viewer/scene/`:

| Recurso                                      | Quem cria                            | Vive enquanto         | Quem libera                                                      |
| -------------------------------------------- | ------------------------------------ | --------------------- | ---------------------------------------------------------------- |
| Dados da cena                                | `drawingOf`, em `house-canvas.tsx`   | A casa está aberta    | O coletor de lixo                                                |
| Geometrias e seus buffers                    | `Part`, em `house-model.tsx`         | A casa está aberta    | O R3F, quando a chave da casa muda ou a cena sai                 |
| Os dois materiais e seus programas           | `useSceneMaterials`                  | A cena está na página | `useSceneMaterials`, ao desmontar. São de todas as casas da cena |
| Luz e mapa de sombras                        | `SceneLights`                        | A luz está na cena    | O R3F                                                            |
| Contexto gráfico e o que sobrar nele         | `<Canvas>`                           | A cena está na página | O R3F, ao desmontar                                              |
| Ouvintes de ponteiro da visão interna        | `InteriorCamera`                     | O modo está ativo     | O próprio efeito                                                 |
| Ouvintes dos controles de câmera             | `OrbitControls`, do Drei             | O modo está ativo     | O Drei                                                           |
| Ouvintes de perda de contexto e prazo de 5 s | `ContextLossWatcher`, `StillShadows` | A cena está na página | O próprio efeito                                                 |

Regras para quem mudar a cena:

- **Geometria é filha declarada do objeto.** O R3F descarta o objeto e os filhos declarados, e nunca o que chega por propriedade.
- **Atributos chegam à geometria por propriedade**, e não como `<bufferAttribute>`. Ao desmontar, o R3F solta os filhos antes de descartar a geometria,
  e o Three.js só apaga os buffers dos atributos que ainda encontra nela.
- **Recurso compartilhado é criado e liberado por quem está acima de todos os que o usam** (EC-43). Trocar de casa não pode descartar os materiais.
- O Three.js envia uma geometria à GPU só quando ela aparece pela primeira vez. A contagem de buffers cresce na primeira volta pelos modos e depois para.

`apps/web/e2e/visualization-lifecycle.spec.ts` confere tudo isso, contando o que é criado e apagado no WebGL.

## Segurança

- Todo projeto é validado de novo, e os limites do Geometry Core valem antes de qualquer cálculo.
- Cada malha é contada antes de ser alocada, e a soma não passa de 100.000 triângulos. Nenhum número não finito chega à saída.
- Sem rede, console, relógio, aleatoriedade, navegador ou Node, por lint e por tipos. Uma planta é dado privado: não a registre em log.
- Nomes vêm do projeto e são texto não confiável. Mostre-os só como texto.

Os controles e os riscos que sobram estão em [`SECURITY.md`](../../SECURITY.md#renderer), e a análise de ameaças, na
[R-14](../../specs/003-procedural-3d-rendering/research.md#r-14--análise-de-ameaças-sec-009).

## Acessibilidade

Uma imagem 3D não é lida por leitor de tela, e por isso nada pode existir só nela. Quem usar o pacote precisa mostrar fora da cena, em texto, os nomes e as áreas
dos ambientes, a situação do projeto e os avisos de medidas, e dar um botão a cada gesto da câmera. O app faz isso, respeita a preferência por menos movimento e tem
alternativa em texto quando o 3D não funciona. `apps/web/e2e/visualization-a11y.spec.ts` confere. Um leitor de tela real ainda não foi usado.

## Compatibilidade

O pacote é consumido em TypeScript, sem etapa de build: quem importa precisa aceitar arquivos `.ts`. A geração não depende de navegador. O desenho, em
`apps/web`, exige WebGL 2. Os navegadores previstos estão no [README da raiz](../../README.md#navegadores-suportados), com o que já foi conferido em cada um.

## Medições

Em um MacBook Air com Apple M4, no Chrome, com build de produção:

| Medida                                    | Casa de referência | Projeto no limite (200 paredes, 50 ambientes, 200 vãos) |
| ----------------------------------------- | ------------------ | ------------------------------------------------------- |
| Triângulos                                | 720                | 13.645                                                  |
| Validar, analisar e gerar, ao abrir       | 30,6 ms            | 124,3 ms                                                |
| Validar, analisar e gerar, ao trocar      | 5,6 ms             | 86,7 ms                                                 |
| Quadro ao girar, com sombra, percentil 95 | 16,7 ms            | 16,7 ms                                                 |

São medidas dessa máquina, e não promessas. O método, os piores casos e o que não foi medido estão em
[`performance.md`](../../specs/003-procedural-3d-rendering/validation/performance.md). Para repetir a parte sem navegador:
`pnpm --filter @repo/renderer bench --reporter=default`.

## Limitações

- Só o que o Geometry Core suporta: um pavimento, com paredes retas. Sem forro, telhado, escada, móvel, textura ou folha de porta.
- A geração é síncrona e bloqueia a thread. Uma grade válida de 1.000 junções leva cerca de 0,5 s, quase tudo na análise. É uma limitação aceita.
- Qualquer mudança no projeto refaz a cena inteira. Não há atualização parcial.
- A parede vizinha de uma oculta termina em corte diagonal no canto.
- Na visão 3D inicial da casa de referência, aparecem cerca de 15% do piso da lavanderia e 48% do banheiro. A câmera não se ajusta a cada projeto.
- Uma captura só da cena perde os avisos sobre as medidas.

## Testes

```sh
pnpm --filter @repo/renderer test         # sem navegador nem GPU
pnpm --filter @repo/renderer exec vitest run tests/readme-example.test.ts
```

Os valores esperados são feitos à mão, em [`fixtures.md`](../../specs/003-procedural-3d-rendering/contracts/fixtures.md): nunca os ajuste para igualar a saída.
`tests/mesh-checks.ts` tem as provas de volume, área, sobreposição e emenda, para usar em qualquer geometria nova. A aparência exige conferência em navegador com GPU.

## Acréscimos da SPEC-004 (S1 a S3)

- `describeProject(project, analysis)` classifica um projeto que o Geometry Core já validou, sem validar de novo. `openProject` passa a usá-la. Confia em quem chama.
- `buildHouseScene(project, analysis, origin?)`: com `origin`, a cena não se desloca quando a casa muda de tamanho, e uma parede que não mudou mantém os mesmos vértices. Sem o argumento, nada muda.
- `keepsViewpoint(position, room, origin)` diz se a câmera interna ainda está dentro do ambiente, com 300 mm de folga até cada borda. Posição não finita é recusada.

## Acréscimos da SPEC-005: mobília

Contrato: [`renderer-furniture.md`](../../specs/005-parametric-furniture-decoration/contracts/renderer-furniture.md).

- `buildFurnitureMesh(object)` lê a forma de `@repo/furniture/shapes` e devolve triângulos sem índice, em metros, no espaço **local** do objeto e nos eixos da cena: `(x, y, z)` em mm vira `(x/1000, z/1000, −y/1000)`, a mesma troca de `toScene`. A frente (`y = −P/2`) fica para `+Z`. Um trecho por primitiva, com `role: "object"` e `origin: { objectId, paint }`, para o app colorir por vértice e o clique achar o objeto.
- Caixa: 12 triângulos, as seis faces com a normal para fora (inclusive a de baixo do tapete). Cilindro elíptico: prisma de 16 lados, 60 triângulos, tocando as quatro faces da caixa em que está inscrito.
- A contagem é feita antes de alocar. Acima de `MAX_OBJECT_TRIANGLES`, `too-complex`. `tests/furniture-triangles.test.ts` prova, em todos os casos de `dimensionCases`, que isso não acontece com o catálogo e que 200 vezes o pior caso cabe em `MAX_ALL_OBJECT_TRIANGLES`.
- `placementOf(object, origin)`: `position` é `toScene` do centro da base com a elevação, e `rotationY` é o giro em radianos, sem troca de sinal (o anti-horário da vista superior é o giro positivo em torno do `Y` da cena). Mover e girar mudam só isso; a malha depende só do tipo e das medidas.
- O renderer não importa `@repo/editor`, e o editor não importa o renderer.
