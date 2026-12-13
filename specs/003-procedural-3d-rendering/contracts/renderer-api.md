# Contrato: `@repo/renderer`

Só os subcaminhos abaixo são públicos, um arquivo por subcaminho e sem `index.ts`, como em `@repo/geometry`. Os tipos estão em [data-model.md](../data-model.md).

| Subcaminho      | Símbolos                                                                                                      | Responsabilidade                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `/open-project` | `openProject(input: unknown): OpenedProject`                                                                  | Única entrada de dados não confiáveis. Classifica a situação                         |
| `/house-scene`  | `buildHouseScene(project, analysis): HouseSceneResult`                                                        | Gera a cena inteira, ou falha com motivo                                             |
| `/coordinates`  | `sceneOriginOf`, `toScene`, `toProject`                                                                       | Transformação e a inversa                                                            |
| `/framing`      | `frameOverview`, `frameTop`                                                                                   | Câmera inicial, limites e planos de alcance, por limites da casa e proporção da tela |
| `/wall-hiding`  | `hiddenWalls(walls, camera, previous)`                                                                        | Conjunto de paredes ocultas. `previous` é `null` ao abrir, restaurar ou reativar     |
| `/viewpoint`    | `viewpointOf(room, origin)`                                                                                   | Ponto, direção inicial ou `{ available: false, reason: "too-narrow" }`               |
| `/limits`       | Constantes                                                                                                    | Limites e medidas de apresentação                                                    |
| `/fixtures`     | `crossingWalls`, `lowHostTallBranch`, `tallHostLowBranch`, `raisedWall`, `unconfirmedRoom`, `stackedOpenings` | [Fixtures gráficas](fixtures.md)                                                     |

## Garantias

- Funções síncronas e puras. Não alteram a entrada, não guardam estado e não leem relógio, rede ou navegador.
- `HouseSceneResult` é `{ ok: true, scene }` ou `{ ok: false, reason }`, com `reason` igual a `too-complex` ou `generation-failed`. Nunca uma cena parcial (EC-26).
- `buildHouseScene` espera o que `openProject` devolveu em `ready`. O tipo não prova validade.
- Nenhuma mensagem para pessoas: quem traduz as situações é a interface. As `issues` são as do Geometry Core.

## Barreiras

O lint do pacote, em `packages/config/eslint/renderer.js`, só permite `@repo/geometry/*`, `three` e módulos próprios. Reprova React, R3F, Drei, APIs do navegador e do Node, `Date`, `Math.random` e
ciclos. `@repo/geometry` continua sem poder importar `@repo/renderer`. Testes provam as duas direções.
