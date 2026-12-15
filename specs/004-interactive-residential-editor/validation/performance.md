# Medições de desempenho da SPEC-004

## Etapa 004.1 (T038, NFR-005, V15, R-06)

**Status**: medido em 2026-12-14. Abrir `/visualizacao` levou **502,8 ms** pela mediana na primeira rodada e 497,7 ms na segunda, contra a meta de 500 ms (SPEC-003: 495 ms, pior 500,1). Levado ao responsável, que **aceitou 510 ms por enquanto**, com revisão se a abertura parecer lenta.

### Método

O da SPEC-003 ([performance.md](../../003-procedural-3d-rendering/validation/performance.md)): Chrome instalado, com GPU, aberto pelo Playwright, tela de 1440 × 900 a 2 pixels por ponto, build de produção, Node.js 26.15.0, sete navegadores novos por rodada. O tempo vai da navegação ao fim do primeiro quadro desenhado (`readPixels` espera a GPU). "Com o código baixado" é o da segunda abertura, depois de `reload`. A seleção vai do clique no item da lista ao fim do primeiro quadro seguinte, em "Quarto", "Divisória em Sala de estar" e "Passagem entre Cozinha e Lavanderia".

### Resultados, Fixture F

| Medida                                      | Rodada 1              | Rodada 2             | Meta   |
| ------------------------------------------- | --------------------- | -------------------- | ------ |
| Abrir `/visualizacao`, sem cache            | 530,2 ms, pior 610,9  | 530,2 ms, pior 538,7 | —      |
| Abrir `/visualizacao`, com o código baixado | **502,8**, pior 510,2 | 497,7, pior 502,9    | 500 ms |
| Maior bloqueio da thread na abertura        | 0 ms                  | 0 ms                 | —      |
| Selecionar, do clique ao quadro desenhado   | 24,3 ms, pior 361,5   | 21,0 ms, pior 34,8   | —      |
| Maior bloqueio da thread na seleção         | 0 ms, pior 350        | 0 ms, pior 0         | —      |

O pior de 361,5 ms da seleção na rodada 1 foi um único quadro, com bloqueio de 350 ms, e não voltou na rodada 2.

### Módulo de geração da cena, baixado sem WebGL (R-06)

O chunk que traz `buildHouseScene` (o único com `triangleCount`) tem **58.087 B**, ou 19.976 B com gzip e 17.698 B com brotli. Tamanho total dos chunks do build: 1,99 MB, sem compressão.

### Leitura

- A mediana ficou de 3 a 8 ms acima da SPEC-003. Duas rodadas não bastam para separar o custo do editor da variação entre medições, e a causa não foi investigada.
- O limite de 510 ms vale para a mediana. A pior abertura com o código baixado foi de 510,2 ms.
- O bloqueio só registra tarefas de 50 ms ou mais: 0 quer dizer "nenhuma desse tamanho".
- O bloqueio de 350 ms em uma seleção da rodada 1 não se repetiu, e a causa não foi encontrada.
- A medição é anterior aos ajustes finais do painel (grupos, posição pelo canto), que só aparece com uma seleção.
- A próxima medição é na 004.2. Passar de 510 ms volta ao responsável.

## Etapa 004.2 (T062, R-13, NFR-005, EC-53)

**Status**: medido em 2026-12-14, com o código final da etapa. **Todas as metas da R-13 foram atingidas.** A medição encontrou um vazamento de memória gráfica, corrigido antes dos números abaixo.

### Método

O mesmo computador, navegador (Chrome 157.0.8103.51) e tela da 004.1, com build de produção e Node.js 26.15.0. A página e o programa estão em [measurement-page](measurement-page/): são copiados para `apps/web/app/medicao/` só para medir, e não fazem parte do aplicativo. Tudo é feito pelos campos e botões da tela, e o tempo vai da ação ao fim do quadro desenhado.

- **Abrir**: sete navegadores novos.
- **Selecionar**: 60 vezes por casa.
- **Aplicar**: altura de uma parede, 300 vezes na Fixture F e no limite, e 30 na grade.
- **Desfazer e refazer**: 60 vezes cada na Fixture F e no limite, e 20 na grade.

### Resultados

| Medida                                      | Meta da R-13    | Mediana      | p95      | Pior     |
| ------------------------------------------- | --------------- | ------------ | -------- | -------- |
| Abrir `/visualizacao`, com o código baixado | 510 ms, mediana | **502,6 ms** | 515,5 ms | 515,5 ms |
| Abrir `/visualizacao`, sem cache            | —               | 536,6 ms     | 539,5 ms | 539,5 ms |
| Fixture F: selecionar                       | p95 50 ms       | 16,6 ms      | 23,9 ms  | 31,8 ms  |
| Fixture F: aplicar                          | p95 100 ms      | 28,8 ms      | 42,2 ms  | 46,8 ms  |
| Fixture F: desfazer                         | p95 100 ms      | 30,5 ms      | 34,2 ms  | 35,8 ms  |
| Fixture F: refazer                          | p95 100 ms      | 30,0 ms      | 33,5 ms  | 34,0 ms  |
| Limite: abrir, da entrega ao desenho        | 1 s             | 547,7 ms     | 576,3 ms | 576,3 ms |
| Limite: selecionar                          | p95 100 ms      | 28,6 ms      | 32,5 ms  | 39,2 ms  |
| Limite: aplicar                             | p95 250 ms      | 126,2 ms     | 138,8 ms | 148,4 ms |
| Limite: desfazer                            | p95 250 ms      | 98,8 ms      | 109,9 ms | 111,5 ms |
| Limite: refazer                             | p95 250 ms      | 98,3 ms      | 108,8 ms | 115,7 ms |
| Grade: abrir, da entrega ao desenho         | só registrar    | 918,2 ms     | 926,1 ms | 926,1 ms |
| Grade: selecionar                           | só registrar    | 29,4 ms      | 34,0 ms  | 46,9 ms  |
| Grade: aplicar                              | só registrar    | 479,5 ms     | 499,1 ms | 500,5 ms |
| Grade: desfazer                             | só registrar    | 302,3 ms     | 320,5 ms | 321,2 ms |
| Grade: refazer                              | só registrar    | 302,0 ms     | 319,0 ms | 320,6 ms |

A primeira alteração da visita baixa o gerador da cena: 36,8 ms na Fixture F, 156,8 ms no limite e 521,1 ms na grade. Maior bloqueio da thread ao aplicar: 0 na Fixture F (nenhuma tarefa de 50 ms ou mais), 125 ms no limite e 467 ms na grade.

### Vazamento encontrado e corrigido

Cada alteração geométrica com um elemento selecionado, e cada troca de seleção, deixava um buffer preso na placa de vídeo: de 121 para 541 em cerca de 420 ações na Fixture F. O destaque da seleção (`scene/element-highlight.tsx`) trocava o atributo de uma geometria que continuava viva, e o Three.js só libera os buffers dos atributos que a geometria tem ao ser descartada. Agora o destaque cria uma geometria por forma e a descarta.

| Casa      | Buffers, com 1 alteração | Buffers, no fim | Memória JavaScript, depois da coleta                      |
| --------- | ------------------------ | --------------- | --------------------------------------------------------- |
| Fixture F | 71                       | 71 (300)        | 14,2 → 18,8 MB, estável desde a 2ª rodada                 |
| Limite    | 1.241                    | 1.241 (300)     | 26,8 → 41,7 MB, igual nas três rodadas depois de desfazer |
| Grade     | 206                      | 206 (30)        | 37,5 → 41,9 MB                                            |

Entre parênteses, o número de alterações. O histórico guarda até 100 passos, e é o que faz a memória subir e parar.

`apps/web/e2e/editor-lifecycle.spec.ts` guarda a regra na CI: 100 alterações, todas desfeitas e refeitas, e muitas trocas de seleção, sem aumento de buffers, texturas, programas nem contextos. Os dois testes falhavam antes da correção.

### Leitura

- A abertura ficou a 7 ms do limite, com pior caso de 515,5 ms. Outra rodada depois da correção deu 498,0 ms, e as duas anteriores a ela, 516,2 e 502,5 ms. **A primeira dessas passou de 510 ms**: a folga é menor que a variação entre rodadas, e a próxima etapa pode estourar a meta.
- Aplicar no limite é quase todo cálculo na thread principal. Está dentro da meta, mas é o primeiro lugar a olhar se algo ficar lento.
- **Risco para a 004.3**: `scene/house-model.tsx` também passa atributos a uma geometria declarada. Trocar só as cores do piso, sem trocar a cena, vazaria do mesmo jeito. A T069 precisa atualizar o atributo no lugar, e o teste de ciclo de vida deve cobrir a troca de cor.

## Etapa 004.3: abertura da página (R-13, NFR-005)

**Status**: medido em 2026-12-14. **A meta de 510 ms não foi atingida**: 514,8 ms pela mediana. A `main`, sem esta etapa, também passou dela no mesmo dia (518,6 ms). Levado ao responsável, que **aceitou a etapa** e trocou o critério: daqui em diante, a mediana da versão nova fica no máximo 15 ms acima da `main`, medida junto com este método. Por ele, a 004.3 é aprovada (3,8 ms abaixo).

### Método

O da 004.2, só com a parte da abertura. Como a variação entre rodadas é maior que a folga, a versão nova e a `main` (`7a70181`) foram medidas intercaladas, no mesmo lugar do disco, em duas séries de 8 rodadas com a ordem invertida. Cada rodada são sete navegadores novos: 56 aberturas por versão.

### Resultados, com o código baixado

| Série                            | `main`, mediana de cada rodada | 004.3, mediana de cada rodada |
| -------------------------------- | ------------------------------ | ----------------------------- |
| 1, carga da máquina de 2,9 a 4,2 | 507,1, 517,7, 507,6 e 566,8    | 514,0, 515,9, 515,6 e 522,4   |
| 2, carga da máquina de 5,1 a 8,1 | 512,2, 572,0, 561,3 e 503,1    | 513,7, 538,0, 564,5 e 505,2   |

| Todas as 56 aberturas | `main`   | 004.3    |
| --------------------- | -------- | -------- |
| Com o código baixado  | 518,6 ms | 514,8 ms |
| Pior                  | 646,4 ms | 717,7 ms |
| Sem cache             | 564,7 ms | 555,1 ms |
| Acima de 510 ms       | 39 de 56 | 43 de 56 |

O código da página e dos outros caminhos, somado e comprimido, foi de 579,5 para 589,7 kB (+1,8%).

### Leitura

- **Nenhuma diferença clara entre as versões**: no total, a 004.3 ficou 4 ms abaixo, mas na série mais calma duas rodadas da `main` ficaram dentro de 510 ms, e nenhuma da 004.3. Um custo de poucos milissegundos não pode ser descartado, porque a variação entre rodadas da mesma versão passa de 50 ms.
- Havia outros programas abertos, e a carga era maior que o ideal, sobretudo na série 2. Os números servem para comparar as versões, e menos como valor absoluto: a 004.2 tinha medido 502,6 ms para o mesmo código da `main`.
- O limite de 510 ms está dentro do ruído: o mesmo código passa ou reprova conforme a rodada.

## Etapa 004.4 (T079, R-13, R-19, NFR-005)

**Status**: medido em 2026-12-14 na Fixture F, no mesmo computador. **Medição parcial**: as plantas no limite e em grade não têm parede que se mova (toda parede continua na seguinte), então o custo de uma prévia aceita em casa pesada **não foi medido**. A recusa delas é rápida.

### Cálculo da prévia (`proposeEdit` mais `clearancesOf` antes e depois), em Node

| Casa                     | Medida                     | Mediana | p95     | Pior    |
| ------------------------ | -------------------------- | ------- | ------- | ------- |
| Fixture F (`south`, 300) | `proposeEdit`              | 0,70 ms | 1,20 ms | 9,94 ms |
| Fixture F                | `clearancesOf`, duas vezes | 0,01 ms | 0,04 ms | 0,33 ms |
| Limite, 200 paredes (40) | recusa de `moveWall`       | 0,10 ms | 0,11 ms | 0,18 ms |
| Grade, 65 paredes (10)   | recusa de `moveWall`       | 0,05 ms | 0,06 ms | 0,07 ms |

O modo lento (100 ms) fica longe na Fixture F. Em casa pesada, aplicar uma altura levou 126 ms no limite (004.2): é validação e análise, as mesmas que `move-wall` faz depois de `moveWall`, e por isso é o melhor palpite, mas **é inferência**.

### Na tela (Chrome com GPU, build de produção), do gesto ao quadro seguinte

Cada medida inclui até dois quadros de espera (cerca de 33 ms a 60 Hz): são tetos, não o custo do código.

| Medida                                               | Mediana             | p95      | Pior     |
| ---------------------------------------------------- | ------------------- | -------- | -------- |
| Primeira prévia da visita, na saída do campo         | 225,1 ms (1 medida) | —        | —        |
| Saída do campo, prévia de outra combinação (40)      | 49,3 ms             | 50,3 ms  | 81,3 ms  |
| Aplicar com a prévia da mesma combinação pronta (15) | 63,7 ms             | 100,2 ms | 100,2 ms |
| Aplicar sem prévia pronta (15)                       | 19,1 ms             | 156,1 ms | 156,1 ms |

### Leitura

- A **primeira prévia** (225 ms) inclui carregar código e aquecer a conta, e passa da meta de 100 ms da R-13. É registro, como a R-13 prevê para a primeira.
- "Aplicar com a prévia pronta" **não ficou mais rápido** que sem ela (a medida é ruidosa e o pior de "sem prévia" é a primeira repetição). O aproveitamento do resultado está provado por contagem de cálculos (`move-preview.test.ts`, `apply-edit.test.ts`), não por tempo. Uma medição melhor pede a página de `measurement-page`, que não foi usada aqui.
- A saída do campo leva uns 50 ms em tela, quase todo redesenho do painel, e não a conta (menos de 2 ms).

## Etapa 004.5 (T087, R-11, NFR-005)

### Método

Build de produção (`pnpm start`), Chrome do Chrome DevTools MCP no mesmo MacBook Air M4, contexto isolado, 2026-12-14. Medido por script na própria página: um `MutationObserver` instalado antes do carregamento marca o primeiro instante em que a situação da gravação e o `<canvas>` existem (`performance.now()`, a partir do início da navegação). O salvamento é medido do `Enter` no nome do projeto até a situação "Salvo neste navegador", dez vezes seguidas, com um `PerformanceObserver` de `longtask` ligado. Uma amostra por abertura: os números são de ordem de grandeza, e não de capacidade.

### Resultados

| Medida                                                      | Resultado              |
| ----------------------------------------------------------- | ---------------------- |
| Abertura sem casa gravada: situação na barra                | 118 ms                 |
| Abertura sem casa gravada: `<canvas>` na página             | 417 ms                 |
| Abertura com casa gravada: situação na barra                | 68 ms                  |
| Abertura com casa gravada: `<canvas>` na página             | 369 ms                 |
| Salvar (do `Enter` a "Salvo neste navegador"), dez seguidas | 6 a 22 ms (mediana 12) |
| Tarefas longas (mais de 50 ms) durante as dez gravações     | nenhuma                |

### Leitura

A leitura do IndexedDB não atrasa a cena: o código 3D começa a carregar junto com ela, e a casa gravada abriu antes do exemplo (cache quente na segunda abertura). A gravação não bloqueia a página: nenhuma tarefa longa, e o tempo inclui aplicar a alteração, gerar o texto e a transação até `complete`. Não medido: casa grande perto dos limites, navegador lento, Firefox e Safari.

## Etapa 004.7: `@repo/editor` sem navegador (T096, NFR-005, D-10)

**Status**: medido em 2026-12-15 com `bench/edits.bench.ts` (Vitest bench, 1,5 s por operação depois de 0,3 s de aquecimento), num Apple M4 com Node 26.15.0. Não há meta própria para essas funções: as metas são as da tela (R-13), já medidas no navegador nas etapas anteriores. Esta é a linha de base para o ponto de parada de 25% no `bench`.

| Operação (mediana / p99, ms)        | Fixture F   | Projeto no limite | Grade de 1.000 junções |
| ----------------------------------- | ----------- | ----------------- | ---------------------- |
| `proposeEdit`, altura de uma parede | 0,51 / 0,68 | 41,67 / 52,35     | 387,87 / 412,75        |
| `undo` + `redo`                     | 0,27 / 0,43 | 37,26 / 50,63     | 479,37 / 737,18        |
| `writeHouse`                        | 0,05 / 0,11 | 0,95 / 1,07       | 0,22 / 0,33            |
| `readHouse`                         | 0,42 / 0,88 | 36,72 / 41,39     | 448,96 / 976,88        |

- O projeto no limite do bench é uma variante compacta do da SPEC-003: 199 paredes com um vão cada e 50 ambientes inteiros, sem limites virtuais. O `@repo/editor` não pode importar os testes do `@repo/renderer`.
- Texto gravado: 7.062 caracteres na Fixture F, 137.958 no limite e 23.137 na grade.
- Na grade, desfazer e refazer custam o mesmo que aplicar, porque a análise é refeita. Fica registrado, sem mudança: guardar a análise aumentaria a memória do histórico (ADR-0009).
