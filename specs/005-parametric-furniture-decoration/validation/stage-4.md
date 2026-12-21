# Validação da etapa 005.4 (arrastar)

Itens do `quickstart.md` § 005.4. As medições de desempenho estão em [performance.md](performance.md), e o arraste está descrito em [stage-3.md](stage-3.md), Phase 10.

| Item                                                                                                                                 | O que confere                                                                                            | Situação                                  |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 1. Arrastar o selecionado move só ele, e arrastar fora move só a câmera (SC-003), com mouse, toque emulado de um e dois dedos e roda | `furniture-drag.spec.ts` (9 testes, 18/18 com `--repeat-each 2`), nas vistas superior e 3D               | Atende, só com mouse e toque **emulados** |
| 2. Esc durante o arraste volta a posição, sem nada no histórico                                                                      | `furniture-drag.spec.ts`: Esc, perda de foco, `pointercancel`, ponteiro fora da cena e perda de contexto | Atende                                    |
| 3. Soltar no mesmo lugar não faz nada (EC-23)                                                                                        | `furniture-drag.spec.ts` e `object-drag.test.ts`                                                         | Atende                                    |
| 4. Arrastar além de 100 m para no envelope                                                                                           | `object-drag.test.ts`. A tela não chega a 100 m de arraste                                               | Atende só no teste de unidade             |
| 5. Quadro durante o arraste com 200 objetos, p95 até 33 ms (SC-015)                                                                  | p50 16,7, p95 18,3, máximo 39,9 ms (184 quadros, um acima de 33)                                         | Atende                                    |
| 6. V-01 com 200 objetos                                                                                                              | [performance.md](performance.md)                                                                         | **Aguarda decisão** em um item, abaixo    |

## V-01: o que está e o que falta

- **Atendem**: tempo das operações, quadro do arraste, gravação sem tarefa acima de 50 ms (SC-016), uma malha por objeto, dois materiais compartilhados, chamadas de desenho do passe principal, buffers da GPU depois de 300 inserções e remoções, e as metas de `bench` do editor.
- **Memória do JavaScript**: causa identificada. O que cresce é o código compilado pelo motor, e o crescimento para (0,012 MB na décima volta de 100 ciclos). Os dados da aplicação voltam ao início (+1,3%, com a meta de ± 5%), e nenhum objeto fica retido por ciclo. A memória total fica 23% acima de uma página recém-aberta.
- **R-16**: os passos 1 (registro reproduzível, `playwright.perf.config.ts`) e 2 (causa) estão feitos. O 3 não pede otimização, porque não há retenção a corrigir, e o 4 não propõe outro limite: `MAX_OBJECTS` continua 200.
- **Checkpoint do PR 2**: falta o passo 5, a **decisão do responsável** de medir a meta de ± 5% nos dados da aplicação, e não na memória total. A T072 fica aberta até ela. O responsável pediu o merge do PR #57 em 2026-12-21, depois de achada a causa; o pedido não trata da meta.

## Não conferido

- Mouse, trackpad e toque reais, só por emulação (CDP).
- Uma só máquina e uma só placa de vídeo (Apple M4, Chrome 159).
