# Evidência: etapa 004.3 — Pintar paredes e pisos (PR 3a)

**Status**: código e verificações locais concluídos em 2026-12-14. O PR 3 foi dividido, como `delivery-stages.md` previa: esta etapa vai sozinha, e a 004.4 (mover parede) vai em outro.

**Ambiente**: MacBook Air, Apple M4, macOS (Darwin 27.2.0), Node.js 26.15.0, pnpm 11.29.1. Capturas no Chrome com GPU, em `captures/stage-3/`.

## O que foi feito

| Tarefa | Resultado                                                                                                                                                                                                        |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T066   | `wall-color` e `floor-color` em `@repo/editor/edits`. Não passam pelo Geometry Core: projeto e análise são os mesmos objetos. `null` restaura. Cor fora de `#rrggbb` é recusada                                  |
| T067   | `reverseWallIn`: troca o lado das cores da parede invertida, e a validação da aparência continua aprovando                                                                                                       |
| T068   | As doze cores da R-10 em `palette.ts`, a cor por trecho (`wallPaintOf`) e por piso (`floorColorsWith`). Só faces e pisos mudam de cor                                                                            |
| T069   | A malha cria os atributos uma vez e, ao pintar, reescreve no mesmo vetor só os vértices dos trechos que mudaram (`paint.ts`). A store manteve a mesma `description` numa troca de cor, e guarda a prévia à parte |
| T070   | `color-picker.tsx` e `color-sections.ts`: doze amostras, cor própria, código, "Restaurar a cor padrão" e "Pintar todas as paredes". A amostra de piso da lista segue a cor escolhida                             |
| T071   | `editor-colors.spec.ts`, 8 testes                                                                                                                                                                                |

### Decisões de tela

- **Lado de parede**: "Cor deste lado". **Ambiente**: "Cor do piso" e "Pintar todas as paredes", que é um seletor para os trechos que o ambiente cita (um só passo). Parede inteira e abertura não têm seletor: a cor é do lado.
- **Prévia**: o arraste do campo nativo mostra a cor só na cena. O fim do arraste (`change`) é uma só alteração (EC-41).
- Código inválido: "Use um código como #c3d9e8. Nada foi alterado." O código digitado aceita maiúsculas e espaços nas pontas e é guardado em minúsculas.

## Testes

| Onde                                     | O que cobre                                                                                                                                                                                                                 |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/editor/src/edits.test.ts`      | E10: dois lados de `middle`, o quarto inteiro (4 trechos, 1 passo), `south` do lado da sala (EC-38), lado de fora, `null`, mesma cor sem efeito, cor inválida, trecho inexistente, projeto e análise com a mesma referência |
| `packages/editor/src/appearance.test.ts` | `reverseWallIn` com `reverseWall` de verdade                                                                                                                                                                                |
| `scene/palette.test.ts`                  | As doze cores da R-10 e o contraste de cada uma com o topo (3:1) e com os nomes (4,5:1)                                                                                                                                     |
| `scene/paint.test.ts`                    | Prévia, e escrita só dos vértices que mudaram                                                                                                                                                                               |
| `editor/color-sections.test.ts`          | Quais seletores aparecem, a cor atual, os pedidos e os rótulos do histórico                                                                                                                                                 |
| `e2e/editor-colors.spec.ts`              | Lados diferentes, ambiente inteiro em um passo, piso, lado de fora, restaurar, desfazer, medidas iguais, prévia sem passo, e **nenhum recurso gráfico criado nem apagado** ao pintar e ao restaurar 6 vezes                 |

## Teste anterior que mudou

| Teste                                            | Arquivo                                 | Mudança                                                                                                                               |
| ------------------------------------------------ | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| "o quarto mostra 14,00 m² e 15,00 m, só leitura" | `apps/web/e2e/editor-inspector.spec.ts` | Contava um só campo de texto (o nome). Agora ignora os campos de cor (código e cor própria), que são novos. O resto da regra continua |

## Verificação de design

- **`gemini-frontend-design`**: revisão pela lista da skill, já carregada na 004.2 e não chamada de novo nesta etapa. Os dois seletores seguem o padrão dos grupos do painel (título, linha divisória, tokens existentes), sem chips, sem rótulos decorativos e com uma só ação principal por grupo. Um ajuste: o texto de exemplo do código passou de `#c3d9e8` para "Ex.: #c3d9e8", porque parecia um valor já preenchido.
- **`modern-web-guidance`** (guia `color`): contraste de 3:1 para estados e bordas conferido; modo de cores forçadas conferido em tela, com `forced-color-adjust: none` nas amostras, porque a cor é a informação (`picker-forced-colors.webp`).
- **Chrome DevTools**: Lighthouse no celular (390 px), com um ambiente selecionado: **100 em acessibilidade, boas práticas, SEO e navegação por agentes**, 35 auditorias aprovadas e nenhuma reprovada. Sem rolagem lateral. Nenhum alvo de toque abaixo de 24 px nos seletores (as amostras têm 40 px). Console: só o aviso conhecido `THREE.Clock`. Rede: 22 requisições, todas da própria origem, com a fonte local.

### Capturas em GPU (`captures/stage-3/`)

| Arquivo                     | O que mostra                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| `room-painted-desktop.webp` | Paredes do quarto em pêssego, com o ambiente selecionado                                 |
| `picker-desktop.webp`       | Os dois seletores, com a marca na amostra em uso                                         |
| `picker-mobile.webp`        | O seletor a 390 px                                                                       |
| `picker-forced-colors.webp` | Cores forçadas: as amostras mantêm a cor, e a marca de seleção continua visível          |
| `mode-3d-colors.webp`       | Visão 3D com parede escura (`#202020`), paredes claras, piso em madeira clara e destaque |
| `mode-top-colors.webp`      | Vista superior: a planta continua legível pelo topo, pelos nomes e pelo destaque         |
| `mode-interior-colors.webp` | Visão interna com parede escura e a janela sobre outra parede                            |

O destaque (contorno `#262626` e `#ffffff`) se vê sobre parede escura e sobre parede clara.

## Roteiro

| Roteiro | Como foi conferido                                                                                                                                                                                                  | Resultado |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| V1      | `format:check`, `lint`, `check-types`, `test` (geometry 1.160, renderer 688, web 391, editor 232) e `build`                                                                                                         | Aprovado  |
| V10     | `edits.test.ts` e `editor-colors.spec.ts`, e as capturas acima: os dois lados de `middle`, o quarto inteiro, o piso e a restauração. Nenhuma medida muda, um passo por ação                                         | Aprovado  |
| V17     | `pnpm run audit` e `licenses:check` aprovados. `test:e2e`: 197 aprovados. Na primeira rodada, o teste do inspetor acima reprovou e foi ajustado; a suíte inteira foi repetida depois. Zero erro de console e de CSP | Aprovado  |

## Pontos de atenção

- **Vazamento de buffer ao trocar só as cores** (a dúvida da medição da 004.2): não ocorre. Pintar e restaurar 6 vezes (24 alterações) não cria nem apaga buffer, textura ou programa (`editor-colors.spec.ts`).
- **Tempo de abertura de `/visualizacao`**: 514,8 ms pela mediana, **acima da meta de 510 ms**. A `main`, medida junto, deu 518,6 ms, e não há diferença clara entre as duas. O responsável aceitou a etapa em 2026-12-14 e trocou o critério: até 15 ms acima da `main`, medida junto. Detalhes em [performance.md](performance.md).
- A sessão com uma pessoa da SC-031 (critério 3) continua pendente, como na etapa 004.2.
