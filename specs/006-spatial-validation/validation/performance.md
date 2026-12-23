# Desempenho — SPEC-006

Método e metas: "Como medir" em [delivery-stages.md](../delivery-stages.md). Três execuções, com todas publicadas e a mediana das três como referência. Os percentis são calculados dentro de cada execução.

**Ambiente**: Apple M4, 10 núcleos, macOS 27.2.1, Node 26.15.0, Google Chrome 159.0.8154.113. Medido em 2026-12-22.

## Análise: K1 e K2 (T024, SC-014)

Medem **só a análise**, da chamada ao retorno de `analyzeSpace`, sem desenho nem tela. Na etapa 006.0 ela confere só relações entre objetos: paredes, vãos e limites da casa entram na 006.2, e a medição se repete lá.

- **K1**: Casa F com 200 objetos em grade de 20 × 10, dos vinte tipos, com giros variados. 697 resultados. 200 amostras depois de 20 de aquecimento.
- **K2**: 200 sofás no mesmo ponto, sobre a parede do meio. 19.900 resultados. 100 amostras depois de 10 de aquecimento.
- Cada amostra usa casa e objetos novos, criados fora do tempo medido: nada está guardado (G-12).
- Comando: `pnpm --filter @repo/spatial-validation bench --reporter=default --silent=false`.

| Caso               | Execução | Carga (1 min) | Mediana      | p95          | Máximo       |
| ------------------ | -------- | ------------- | ------------ | ------------ | ------------ |
| K1                 | 1        | 2,45          | 2,67 ms      | 3,11 ms      | 6,07 ms      |
| K1                 | 2        | 2,33          | 2,71 ms      | 3,41 ms      | 6,73 ms      |
| K1                 | 3        | 2,30          | 2,70 ms      | 3,20 ms      | 6,03 ms      |
| **K1, referência** |          |               | **2,70 ms**  | **3,20 ms**  | **6,07 ms**  |
| K2                 | 1        | 2,45          | 20,11 ms     | 24,93 ms     | 33,72 ms     |
| K2                 | 2        | 2,33          | 20,23 ms     | 24,29 ms     | 26,24 ms     |
| K2                 | 3        | 2,30          | 20,31 ms     | 24,17 ms     | 28,46 ms     |
| **K2, referência** |          |               | **20,23 ms** | **24,29 ms** | **28,46 ms** |

| Meta (p95)     | Medido   | Resultado            |
| -------------- | -------- | -------------------- |
| K1: até 16 ms  | 3,20 ms  | atingida nesta etapa |
| K2: até 100 ms | 24,29 ms | atingida nesta etapa |

Informativo, com as peças já guardadas de uma análise anterior: p95 de 2,28, 2,32 e 2,37 ms em K1, e de 23,35, 23,42 e 23,14 ms em K2.

**Execuções anteriores, com a máquina menos calma** (carga entre 3,6 e 3,8), do mesmo código: K1 com p95 de 3,72, 3,24 e 3,25 ms, e K2 com 25,67, 25,02 e 24,55 ms. Não servem de referência porque a carga estava mais alta. A conclusão é a mesma.

## Abertura de `/visualizacao`: base (T005, SC-016)

Tempo até o fim do primeiro quadro desenhado, pelo método da SPEC-005: build de produção, janela de 1440 × 900, densidade 2, sete navegadores novos por execução, com [run-open.mjs](../../004-interactive-residential-editor/validation/measurement-page/run-open.mjs) reduzido a uma versão.

O build medido é o da branch `006-spatial-validation`. Nesta etapa ele equivale ao da `main` (`e127f92`): `git diff origin/main` não tem nenhuma linha em `apps/` nem nos quatro pacotes que o app usa.

| Execução | Carga (1 min) | Aberturas (ms)                    | Mediana      | Com cache    |
| -------- | ------------- | --------------------------------- | ------------ | ------------ |
| 1        | 2,21          | 664, 535, 529, 540, 532, 533, 524 | 532,6 ms     | 486,9 ms     |
| 2        | 2,47          | 532, 568, 532, 533, 547, 533, 552 | 532,8 ms     | 493,3 ms     |
| 3        | 4,09          | 557, 587, 542, 546, 533, 531, 532 | 541,9 ms     | 498,1 ms     |
| **Base** |               |                                   | **532,8 ms** | **493,3 ms** |

A carga sobe na terceira execução por causa das próprias aberturas.

**Série anterior, logo depois do build** (carga entre 7,2 e 7,8): 543,6, 551,6 e 564,8 ms. Não serve de base porque a máquina não estava ociosa.

Esta base é uma referência. Na T048, a comparação que decide a meta de 15 ms é feita com a `main` e a versão final intercaladas, na mesma sessão.

## Operação com 200 móveis e a análise ligada (T048, SC-013)

Medição de 2026-12-22, com [spatial-performance.spec.ts](../../../apps/web/perf/spatial-performance.spec.ts): `pnpm --filter web exec playwright test -c playwright.perf.config.ts spatial-performance`, e `PLAYWRIGHT_CPU_RATE=4` na frente para limitar o processador.

- **Ambiente**: Apple M4, Chrome 159.0.8154.113 com janela e placa de vídeo real, 1280 × 900, build de produção. Carga de 1 min antes das execuções entre 1,2 e 3,1; a das duas primeiras não foi anotada no começo.
- **Casas**: a comum é a do K1 (200 móveis em grade na Casa F), com uma vaga aberta para duplicar e inserir, e por isso as operações correm com 199 ou 200. A hostil é a do K2 (200 sofás no mesmo ponto).
- **Método (G-11)**: do clique ou Enter até o quadro em que a cena foi redesenhada **e** o resumo já é o do estado novo. 20 amostras por operação, sem aquecimento, três execuções. Escolher e pintar não refazem a análise. A referência é a mediana dos três maiores valores.

| Casa   | Operação   | Medianas (ms) | Maiores valores (ms) | Referência |
| ------ | ---------- | ------------- | -------------------- | ---------- |
| comum  | selecionar | 47, 46, 46    | 49, 49, 48           | 49         |
| comum  | mover      | 59, 61, 62    | 62, 62, 63           | 62         |
| comum  | desfazer   | 47, 47, 47    | 63, 61, 64           | 63         |
| comum  | refazer    | 47, 47, 47    | 63, 63, 48           | 63         |
| comum  | girar      | 60, 61, 62    | 62, 62, 63           | 62         |
| comum  | medida     | 50, 52, 54    | 67, 55, 67           | 67         |
| comum  | pintar     | 43, 43, 45    | 46, 47, 47           | 47         |
| comum  | duplicar   | 61, 61, 62    | 63, 77, 64           | 64         |
| comum  | remover    | 60, 61, 62    | 62, 62, 63           | 62         |
| comum  | inserir    | 60, 60, 62    | 63, 77, 78           | 77         |
| hostil | selecionar | 47, 45, 46    | 50, 48, 48           | 48         |
| hostil | mover      | 78, 78, 79    | 93, 95, 96           | 95         |

**SC-013 atingido**: o maior valor de todas as amostras da casa comum foi 78 ms, contra a meta de 100 ms. A hostil não tem meta, e o maior valor foi 96 ms: a página não trava.

**Com CPU 4× (G-06)**, informativo, sem meta, e não equivale a um aparelho real:

| Casa   | Operação   | Medianas (ms) | Maiores valores (ms) | Referência |
| ------ | ---------- | ------------- | -------------------- | ---------- |
| comum  | selecionar | 46, 46, 47    | 48, 48, 48           | 48         |
| comum  | mover      | 95, 95, 80    | 110, 113, 110        | 110        |
| comum  | desfazer   | 79, 80, 79    | 110, 97, 96          | 97         |
| comum  | refazer    | 79, 80, 79    | 128, 97, 95          | 97         |
| comum  | girar      | 80, 80, 79    | 95, 97, 95           | 95         |
| comum  | medida     | 75, 76, 76    | 92, 91, 91           | 91         |
| comum  | pintar     | 61, 62, 62    | 77, 63, 64           | 64         |
| comum  | duplicar   | 97, 96, 96    | 112, 127, 116        | 116        |
| comum  | remover    | 95, 95, 95    | 113, 112, 126        | 113        |
| comum  | inserir    | 111, 111, 111 | 126, 128, 113        | 126        |
| hostil | selecionar | 47, 46, 47    | 48, 48, 49           | 48         |
| hostil | mover      | 162, 162, 146 | 195, 194, 194        | 194        |

O Playwright travou ao fechar o Chrome no fim de execuções já medidas. Os processos foram encerrados à parte, e nenhum número depende disso.

## Abertura de `/visualizacao` com a análise ligada (T048, SC-016)

Medição de 2026-12-22 pelo método da SPEC-005, com o Chrome 159.0.8154.113: `e127f92` (a `main` de antes da SPEC-006, montada de novo num `git worktree` no mesmo disco) e a versão final, as duas compiladas na hora, intercaladas em duas séries com a ordem invertida, 28 aberturas de cada uma. Carga entre 1,7 e 2,3, e entre 2,9 e 3,5 com CPU 4×.

| Medida            | Base (medianas das rodadas)    | Final (medianas das rodadas)   | Diferença das medianas | Meta   |
| ----------------- | ------------------------------ | ------------------------------ | ---------------------- | ------ |
| Sem cache         | 533,5, 534,7, 535,2 e 532,6 ms | 246,2, 245,8, 246,1 e 246,4 ms | **-288,5 ms**          | +15 ms |
| Com cache         | 487,3, 487,7, 485,8 e 484,8 ms | 183,1, 182,9, 182,8 e 182,8 ms | **-303,0 ms**          | +15 ms |
| CPU 4×, sem cache | 904,7 ms                       | 686,9 ms                       | -217,8 ms              | —      |
| CPU 4×, com cache | 703,1 ms                       | 454,1 ms                       | -248,9 ms              | —      |

**SC-016 atingido.** O ganho não vem de menos trabalho, e não deve ser tratado como garantido:

- As duas versões desenham o mesmo no primeiro quadro: 35 chamadas e 2.058 vértices, num único quadro.
- Na base, há uns 300 ms parados antes de a cena ser montada. Com o arquivo da análise atrasado em 1,5 s, a versão final volta a 501 a 534 ms (três aberturas), contra 244 a 315 ms sem atraso.
- Ou seja, a atualização de estado que recebe a análise antecipa a montagem da cena. A explicação provável é o tempo mínimo que o React segura um aviso de carregamento, mas isso não foi conferido no código dele.
- No pior caso, com a análise chegando tarde, a abertura fica igual à da base, dentro da meta.
