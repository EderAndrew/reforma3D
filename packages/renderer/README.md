# @repo/renderer

Transforma um projeto do [Geometry Core](../geometry/README.md) em dados de cena: posições, normais e a origem de cada trecho. Funções puras, sem
React, navegador ou GPU ([ADR-0007](../../docs/adr/0007-renderer-separado-do-desenho.md), [contrato](../../specs/003-procedural-3d-rendering/contracts/renderer-api.md)).

**Estado atual**: este arquivo cobre só o ciclo de vida dos recursos. O restante da documentação (FR-180) vem na tarefa T095 da SPEC-003.

## Recursos e quem os libera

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
