# Validação da etapa 005.4 (arrastar)

Itens do `quickstart.md` § 005.4. As medições de desempenho estão em [performance.md](performance.md), e o arraste está descrito em [stage-3.md](stage-3.md), Phase 10.

| Item                                                                                                                                 | O que confere                                                                                            | Situação                                  |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 1. Arrastar o selecionado move só ele, e arrastar fora move só a câmera (SC-003), com mouse, toque emulado de um e dois dedos e roda | `furniture-drag.spec.ts` (9 testes, 18/18 com `--repeat-each 2`), nas vistas superior e 3D               | Atende, só com mouse e toque **emulados** |
| 2. Esc durante o arraste volta a posição, sem nada no histórico                                                                      | `furniture-drag.spec.ts`: Esc, perda de foco, `pointercancel`, ponteiro fora da cena e perda de contexto | Atende                                    |
| 3. Soltar no mesmo lugar não faz nada (EC-23)                                                                                        | `furniture-drag.spec.ts` e `object-drag.test.ts`                                                         | Atende                                    |
| 4. Arrastar além de 100 m para no envelope                                                                                           | `object-drag.test.ts`. A tela não chega a 100 m de arraste                                               | Atende só no teste de unidade             |
| 5. Quadro durante o arraste com 200 objetos, p95 até 33 ms (SC-015)                                                                  | p50 16,7, p95 18,3, máximo 39,9 ms (184 quadros, um acima de 33)                                         | Atende                                    |
| 6. V-01 com 200 objetos                                                                                                              | [performance.md](performance.md)                                                                         | **Aberta em um item**, abaixo             |

## V-01: o que está e o que falta

- **Atendem**: tempo das operações, quadro do arraste, gravação sem tarefa acima de 50 ms (SC-016), uma malha por objeto, dois materiais compartilhados, chamadas de desenho do passe principal, buffers da GPU depois de 300 inserções e remoções, e as metas de `bench` do editor.
- **Aberto**: a memória do JavaScript sobe cerca de 0,45 MB a cada 100 inserções e remoções, mesmo com o histórico zerado (16,5 → 19,0 MB em 300 ciclos, +15%, contra a meta de ± 5%). A causa **não foi identificada**, e a T072 continua aberta nesse item.
- **R-16**: os passos 1 (registro reproduzível, `playwright.perf.config.ts`) e parte do 2 (descartado o histórico e a GPU como causa) estão feitos. Faltam comparar dois instantâneos da memória entre voltas e repetir com mais voltas, para ver se o crescimento para, e levar o resultado ao responsável. `MAX_OBJECTS` continua 200 e não muda sem a aprovação dele.
- **Checkpoint do PR 2**: "V-01 cumprida ou, se falhou, os cinco passos do R-16 feitos e a decisão do responsável registrada". **Isso ainda não está cumprido**, e a decisão do responsável não foi registrada.

## Não conferido

- Mouse, trackpad e toque reais, só por emulação (CDP).
- Uma só máquina e uma só placa de vídeo (Apple M4, Chrome 159).
