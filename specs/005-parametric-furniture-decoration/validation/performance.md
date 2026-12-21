# Desempenho com 200 objetos (V-01, T072)

Medição de 2026-12-21, na máquina de referência (Apple M4), com o Chrome do computador e a placa de vídeo real, contra o
build de produção. Reproduzível com `pnpm --filter web exec playwright test -c playwright.perf.config.ts`
(`apps/web/perf/furniture-performance.spec.ts`). Esse arquivo fica fora da suíte comum e da CI, porque os números só
valem nesta máquina. Os resultados abaixo são da última rodada. As anteriores, depois da correção do vazamento, deram tempos com
diferença de até 3 ms.

**Casa medida**: a Casa F com 200 objetos **dentro da casa**: os 20 da `furnishedHouse`, dez vezes, cada vez deslocados
até 20 cm, nos vinte tipos. O `atLimit` dos pacotes põe os 200 objetos a mais de 10 m da casa e fora do enquadramento.
Eles não seriam desenhados, e por isso não servem para medir a cena.

## Resultados

| Medida (meta)                                                      | Resultado                                                                                               | Situação   |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ---------- |
| Operação até o resultado na tela, com o desenho (≤ 100 ms, SC-014) | selecionar 46, mover 10 cm 45, desfazer 47, remover 31, inserir 31 ms                                   | Atende     |
| Quadro durante o arraste, p95 (≤ 33 ms, SC-015)                    | p50 16,7, p95 18,3, máximo 39,9 ms (184 quadros, um acima de 33)                                        | Atende     |
| Gravação completa, tarefas acima de 50 ms (nenhuma, SC-016)        | nenhuma                                                                                                 | Atende     |
| Abrir o arquivo com 200 objetos até o desenho                      | 65 ms                                                                                                   | —          |
| Chamadas de desenho do passe principal (casa + até 1 por objeto)   | 220 (casa 20 + 200 objetos)                                                                             | Atende     |
| Destaque do objeto selecionado                                     | +4 (as quatro linhas do contorno e da seta)                                                             | —          |
| Quadro de uma alteração, com o mapa de sombras refeito             | 439 (220 do passe principal + 219 do mapa de sombras)                                                   | —          |
| Materiais do mobiliário (no máximo 2)                              | 2, compartilhados, pelo código (`FurnitureLayer`); programas de shader: 3 com e sem objetos, pela sonda | Atende     |
| Buffers na GPU                                                     | 60 sem objetos, 300 com 200 objetos                                                                     | —          |
| Buffers depois de 3 × 100 inserções e remoções (volta ao início)   | iguais a cada volta (320 antes; 299 depois de reabrir)                                                  | Atende     |
| Memória do JavaScript depois das inserções e remoções (± 5%)       | ver abaixo                                                                                              | **Aberto** |

Os 200 objetos usam uma malha cada, e as formas de mesmo tipo e medidas dividem posição e normal (R-08). Por isso os 200
objetos acrescentam 240 buffers, e não 600.

As metas de `bench` (`proposeEdit`, `writeHouse`, `readHouse` com 200 objetos) foram medidas na T038 e estão em
`stage-1.md`: todas atendem. O `bench` do renderer continua pendente da T001.

## Memória do JavaScript

Medida com `HeapProfiler.collectGarbage` e depois `JSHeapUsedSize`, em MB:

| Momento                                            | Memória    |
| -------------------------------------------------- | ---------- |
| `/visualizacao` aberta, sem objetos                | 10,2       |
| Casa com 200 objetos aberta                        | 13,2       |
| Depois das medições acima, antes dos ciclos        | 16,5       |
| 100 ciclos; casa aberta de novo (zera o histórico) | 18,4; 18,1 |
| Mais 100 ciclos; aberta de novo                    | 18,7; 18,6 |
| Mais 100 ciclos; aberta de novo                    | 19,0; 19,0 |

Abrir a casa de novo zera o histórico, e mesmo assim a memória sobe cerca de 0,45 MB a cada 100 inserções e remoções,
uns 4,5 KB por ciclo. Isso não é o histórico, e não são recursos da GPU, que voltam ao início. A causa **não foi
identificada**. Pode ser código compilado pelo motor JavaScript, que tende a se estabilizar, ou algo retido de fato. A
meta de ± 5% não está atendida (16,5 → 19,0 MB em 300 ciclos, +15%).

Pelo R-16, o passo seguinte é achar a causa: comparar dois instantâneos da memória (heap snapshot) entre voltas e repetir
a medição com mais voltas, para ver se o crescimento para. O `MAX_OBJECTS` não muda. Esse item fica aberto até a
decisão do responsável, antes do merge do PR 2.

## Vazamento encontrado e corrigido nesta medição

A primeira rodada mostrou os buffers da GPU subindo 6 a cada inserção e remoção (326 → 926 em 100 ciclos), só na vista
superior. A causa: `HouseCanvas` recalculava o desenho da casa (rótulos e marcas das aberturas) a cada mudança de
`edited`, que muda a cada alteração de objeto e de cor. As marcas das aberturas eram refeitas, e as geometrias antigas
ficavam presas na GPU. Isso vem da 005.2 e também valia para as cores da SPEC-004. Agora o cálculo depende só das chaves
da casa aberta e da cena (`house-canvas.tsx`). O teste de 100 ciclos (`visualization-lifecycle.spec.ts`) passou a rodar
também na vista superior, e pega esse caso.
