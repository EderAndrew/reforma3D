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
