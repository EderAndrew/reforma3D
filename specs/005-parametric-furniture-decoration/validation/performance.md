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

| Medida (meta)                                                      | Resultado                                                                                               | Situação                       |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Operação até o resultado na tela, com o desenho (≤ 100 ms, SC-014) | selecionar 46, mover 10 cm 45, desfazer 47, remover 31, inserir 31 ms                                   | Atende                         |
| Quadro durante o arraste, p95 (≤ 33 ms, SC-015)                    | p50 16,7, p95 18,3, máximo 39,9 ms (184 quadros, um acima de 33)                                        | Atende                         |
| Gravação completa, tarefas acima de 50 ms (nenhuma, SC-016)        | nenhuma                                                                                                 | Atende                         |
| Abrir o arquivo com 200 objetos até o desenho                      | 65 ms                                                                                                   | —                              |
| Chamadas de desenho do passe principal (casa + até 1 por objeto)   | 220 (casa 20 + 200 objetos)                                                                             | Atende                         |
| Destaque do objeto selecionado                                     | +4 (as quatro linhas do contorno e da seta)                                                             | —                              |
| Quadro de uma alteração, com o mapa de sombras refeito             | 439 (220 do passe principal + 219 do mapa de sombras)                                                   | —                              |
| Materiais do mobiliário (no máximo 2)                              | 2, compartilhados, pelo código (`FurnitureLayer`); programas de shader: 3 com e sem objetos, pela sonda | Atende                         |
| Buffers na GPU                                                     | 60 sem objetos, 300 com 200 objetos                                                                     | —                              |
| Buffers depois de 3 × 100 inserções e remoções (volta ao início)   | iguais a cada volta (320 antes; 299 depois de reabrir)                                                  | Atende                         |
| Memória do JavaScript depois das inserções e remoções (± 5%)       | dados da aplicação +1,3%; total +23%, do código compilado, e estabiliza (ver abaixo)                    | Atende, nos dados da aplicação |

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

Abrir a casa de novo zera o histórico, e mesmo assim a memória subiu cerca de 0,45 MB a cada 100 inserções e remoções.
A causa está na seção seguinte.

### Causa do crescimento

Medido em 2026-12-21 com `apps/web/perf/heap-growth.spec.ts` (cerca de 30 s), nas mesmas condições. O teste separa a
memória, por instantâneos (heap snapshot), em dados da aplicação (objetos, funções, vetores e textos), código compilado
e o resto (do navegador e do motor). O primeiro e o último momento têm o mesmo estado: 199 objetos e um passo no
histórico. Duas rodadas deram diferença de até 0,5%.

| Momento       | Total usado (KB) | Dados da aplicação (KB) | Código (KB) | Objetos | Funções |
| ------------- | ---------------- | ----------------------- | ----------- | ------- | ------- |
| Início        | 14.616           | 5.578                   | 7.058       | 77.609  | 23.724  |
| 100 ciclos    | 17.231           | 5.780                   | 9.303       | 79.288  | 24.137  |
| 200 ciclos    | 17.676           | 5.804                   | 9.674       | 79.288  | 24.137  |
| 300 ciclos    | 18.205           | 5.806                   | 10.163      | 79.288  | 24.137  |
| 400 ciclos    | 18.260           | 5.791                   | 10.211      | 79.289  | 24.137  |
| Casa reaberta | 17.959           | 5.651                   | 10.047      | 78.990  | 23.999  |

As colunas não somam o total usado: o instantâneo também conta memória do navegador, fora do JavaScript.

- **A aplicação não retém dados a cada ciclo.** De 100 a 400 ciclos, os objetos passam de 79.288 para 79.289, e as
  funções ficam iguais. Com a casa reaberta, os dados da aplicação ficam 1,3% acima do início.
- **O que cresce é o código compilado** pelo motor JavaScript, que otimiza o que se repete: 7.058 → 10.047 KB.
- **O crescimento para.** Numa rodada de 1.000 ciclos, a memória total depois de cada 100 foi: 14,19 (início); 16,98;
  17,67; 17,93; 18,02; 18,06; 18,14; 18,16; 18,18; 18,19; 18,20 MB. O último aumento foi de 0,012 MB. Entre as voltas 3 e
  10, os instantâneos diferem em um objeto, nenhuma função e nenhum texto. As três voltas da medição anterior paravam
  antes de a curva se estabilizar.
- **Não é o Playwright**: os mesmos 1.000 ciclos com os cliques dele dão a mesma curva, até 18,33 MB.

**Contra a meta** ("volta ao início ± 5%"): os dados da aplicação atendem (+1,3%), e os buffers também. A memória
**total** não atende contra uma página recém-aberta (+23%), por causa do código compilado. O critério do R-16 não separava os dois. **Decisão do responsável em 2026-12-21**: a meta de ± 5% vale só para os dados da aplicação, que são os que mostrariam um vazamento. Com ela, a meta está cumprida. O `MAX_OBJECTS` não muda.

## Vazamento encontrado e corrigido nesta medição

A primeira rodada mostrou os buffers da GPU subindo 6 a cada inserção e remoção (326 → 926 em 100 ciclos), só na vista
superior. A causa: `HouseCanvas` recalculava o desenho da casa (rótulos e marcas das aberturas) a cada mudança de
`edited`, que muda a cada alteração de objeto e de cor. As marcas das aberturas eram refeitas, e as geometrias antigas
ficavam presas na GPU. Isso vem da 005.2 e também valia para as cores da SPEC-004. Agora o cálculo depende só das chaves
da casa aberta e da cena (`house-canvas.tsx`). O teste de 100 ciclos (`visualization-lifecycle.spec.ts`) passou a rodar
também na vista superior, e pega esse caso.

## Repetição no fim da spec (T092)

Medição de 2026-12-21, na mesma máquina e nas mesmas condições da V-01, com o código de `740596c` (fim da Phase 17). Depois
dela, a única mudança na aplicação foi o `aria-describedby` das janelas de confirmação.

| Medida (meta)                                               | Na V-01                               | Agora                                                              | Situação |
| ----------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------ | -------- |
| Abrir `/visualizacao` sem objetos, contra a base (≤ +15 ms) | +3,1 ms (493,1 contra 490,0, T001)    | **+6,7 ms** (494,3 contra 487,6)                                   | Atende   |
| Operação até o desenho, 200 objetos (≤ 100 ms)              | 31 a 47 ms                            | selecionar 44, mover 46, desfazer 47, remover 31, inserir 31 ms    | Atende   |
| As outras operações do SC-014, 200 objetos (≤ 100 ms)       | não medido                            | aplicar medida 40, girar 44, pintar 46, refazer 44, duplicar 48 ms | Atende   |
| Quadro durante o arraste, p95 (≤ 33 ms)                     | 18,3 ms (máximo 39,9)                 | 18,3 ms (p50 16,9; máximo 44,5; 185 quadros)                       | Atende   |
| Gravação completa, tarefas acima de 50 ms (nenhuma)         | nenhuma                               | nenhuma                                                            | Atende   |
| Abrir o arquivo com 200 objetos até o desenho               | 65 ms                                 | 78 ms                                                              | sem meta |
| `proposeEdit` de objeto, p99 (≤ 5 ms)                       | até 0,248 ms (T038)                   | até 0,235 ms, nas 12 operações medidas                             | Atende   |
| `writeHouse`, 200 objetos (p95 ≤ 16 ms)                     | p99 0,442 ms                          | p99 0,427 ms                                                       | Atende   |
| `readHouse`, o que 200 objetos acrescentam (≤ 20 ms)        | +0,53 ms de mediana                   | +0,52 ms (0,890 contra 0,372)                                      | Atende   |
| `buildFurnitureMesh`, medidas máximas, p99 (≤ 2 ms)         | não medido                            | pior tipo: fogão, 0,122 ms                                         | Atende   |
| Malhas do mobiliário (uma por objeto)                       | 200                                   | 200, pelas chamadas do passe principal                             | Atende   |
| Materiais do mobiliário (no máximo 2)                       | 2, pelo código; 3 programas de shader | sem mudança no código; 3 programas                                 | Atende   |
| Chamadas de desenho, passe principal                        | 220 (casa 20 + 200)                   | 220                                                                | Atende   |
| Destaque do objeto escolhido                                | +4                                    | +4                                                                 | sem meta |
| Passe do mapa de sombras, no quadro de uma alteração        | 219 (439 no total)                    | 219 (439 no total)                                                 | sem meta |
| Buffers depois de 3 × 100 inserções e remoções              | 320 antes; 299 depois                 | 320 antes; 299 depois                                              | Atende   |
| Dados da aplicação depois de 400 ciclos (± 5%)              | +1,3%                                 | +1,2% (5.586 → 5.653 KB)                                           | Atende   |
| Memória total do JavaScript                                 | +23%                                  | +24% (14.588 → 18.065 KB), código compilado                        | sem meta |
| Primeira abertura do catálogo                               | mediana 46 ms (T054)                  | mediana 54 ms (49 a 56)                                            | sem meta |

- **Abertura**: o mesmo método da T001, com a base `eb22c1a` montada de novo num `git worktree` no mesmo disco. Foram 28
  aberturas de cada versão, intercaladas, em duas séries com a ordem invertida, e não 56. Medianas das rodadas: base
  487,5, 486,3, 502,4 e 485,7; atual 491,3, 491,0, 497,5 e 499,7 ms. Sem cache: 534,2 contra 536,5 ms. A carga da máquina
  ficou entre 3,8 e 5,3, um pouco acima da carga da T001. A diferença para os +3,1 ms de antes é menor que a variação
  entre rodadas da mesma versão (até 16,7 ms), e por isso não prova uma piora.
- **SC-014 completo**: a V-01 media cinco das dez operações do critério. O segundo teste de
  `apps/web/perf/furniture-performance.spec.ts` mede as que faltavam.
- **`buildFurnitureMesh`**: a meta do R-16 não tinha `bench`. Agora ele existe
  (`packages/renderer/bench/furniture-mesh.bench.ts`) e mede os 20 tipos nas medidas máximas.
- **Os `bench` não mostram os números** quando o Vitest usa o relatório resumido. Rodar com
  `--reporter=default --silent=false`.
- **Uma rodada travou**: na primeira execução dos dois testes de `perf/` em sequência, `heap-growth.spec.ts` parou sem
  usar CPU, e o Chrome dele já não existia. A causa não foi investigada. Rodado sozinho, passou em 28 s.
- Tudo foi medido só na máquina de referência (Apple M4), no Chrome.
