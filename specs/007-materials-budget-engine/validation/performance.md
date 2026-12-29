# Desempenho — SPEC-007

Método e metas: [delivery-stages.md](../delivery-stages.md). Três execuções, todas publicadas, com a mediana das três como referência.

**Ambiente**: Apple M4, macOS 27.2, Node 26.15.0, Google Chrome 159.0.8154.113, na tomada. Medido em 2026-12-26.

## Base, antes do orçamento (T005, SC-017)

O build medido é o da branch `007-materials-budget-engine`, na Phase 1. Ele equivale ao da `main` (`470dbdf`): não há diferença em `apps/` nem nos cinco pacotes que o app usa, e o pacote novo ainda não é importado por ninguém.

### Abertura de `/visualizacao`

Tempo até o fim do primeiro quadro desenhado: build de produção, janela de 1440 × 900, densidade 2, sete navegadores novos por execução, com [run-open.mjs](../../004-interactive-residential-editor/validation/measurement-page/run-open.mjs) reduzido a uma versão.

| Execução | Carga (1 min) | Sem cache (ms)                    | Mediana      | Com cache    |
| -------- | ------------- | --------------------------------- | ------------ | ------------ |
| 1        | 2,37          | 320, 264, 244, 246, 248, 264, 260 | 259,8 ms     | 183,0 ms     |
| 2        | 2,55          | 248, 265, 260, 259, 262, 262, 262 | 261,7 ms     | 183,7 ms     |
| 3        | 3,07          | 270, 258, 258, 254, 262, 264, 248 | 258,5 ms     | 183,0 ms     |
| **Base** |               |                                   | **259,8 ms** | **183,0 ms** |

### Operações com 200 móveis

`pnpm --filter web exec playwright test -c playwright.perf.config.ts spatial-performance`, CPU 1×, 20 amostras por operação. Carga no início: 4,29; 1,65; 3,66. Cada célula traz mediana / máximo, em ms.

**Casa comum (K1)**

| Operação   | 1       | 2       | 3       | Referência |
| ---------- | ------- | ------- | ------- | ---------- |
| selecionar | 46 / 48 | 46 / 48 | 46 / 48 | **46 ms**  |
| mover      | 63 / 77 | 62 / 77 | 62 / 80 | **62 ms**  |
| desfazer   | 64 / 64 | 64 / 77 | 64 / 65 | **64 ms**  |
| refazer    | 64 / 64 | 63 / 64 | 64 / 65 | **64 ms**  |
| girar      | 76 / 77 | 62 / 78 | 62 / 77 | **62 ms**  |
| medida     | 53 / 68 | 55 / 69 | 54 / 68 | **54 ms**  |
| pintar     | 43 / 47 | 44 / 47 | 44 / 46 | **44 ms**  |
| duplicar   | 77 / 80 | 77 / 78 | 78 / 79 | **77 ms**  |
| remover    | 61 / 78 | 61 / 77 | 62 / 77 | **61 ms**  |
| inserir    | 76 / 78 | 76 / 79 | 77 / 80 | **76 ms**  |

**Casa hostil (K2)**

| Operação   | 1        | 2        | 3       | Referência |
| ---------- | -------- | -------- | ------- | ---------- |
| selecionar | 45 / 48  | 46 / 49  | 46 / 48 | **46 ms**  |
| mover      | 94 / 111 | 94 / 111 | 93 / 96 | **94 ms**  |

### Arraste com 200 móveis

Tempo de quadro, mediana / p95.

| Execução | Sem o traço | Com o traço | Chamadas de desenho (sem / com) |
| -------- | ----------- | ----------- | ------------------------------- |
| 1        | 17 / 17 ms  | 17 / 17 ms  | 220 / 222                       |
| 2        | 17 / 18 ms  | 17 / 18 ms  | 220 / 222                       |
| 3        | 17 / 17 ms  | 17 / 18 ms  | 220 / 222                       |

### Tarefas longas (acima de 50 ms)

Nenhuma na abertura com 200 móveis nem nas operações. No arraste, **uma de 247 ms na execução 1** e nenhuma nas execuções 2 e 3. A causa não foi investigada.

### Ressalvas

- Nas três execuções, o Chrome não fechou depois do último teste, como na SPEC-006. Os três testes já tinham passado e publicado os números, e os processos foram encerrados à parte. Por isso o comando terminou com erro.
- A execução 1 ficou parada nesse ponto por cerca de 1h30, e as execuções 2 e 3 vieram depois dessa pausa.
- Esta base é uma referência. A comparação que decide a meta intercala a `main` e a versão final na mesma sessão.

## Cálculo, K1 a K3 (T024, SC-016)

Medido em 2026-12-29, PR 1 (etapa 007.0): Apple M4, macOS 27.3.1, Node 26.15.0, na tomada. Sem navegador. Comando: `pnpm --filter @repo/materials-budget bench --disableConsoleIntercept`.

Só `calculateBudget`, da chamada ao retorno, com a análise da casa já pronta. Casa e análise novas em cada amostra.

- **K1**: Casa F com 200 objetos com preço, tinta em todo trecho (24 aplicações) e piso em todo ambiente. 200 amostras depois de 20 de aquecimento.
- **K2**: malha de 200 paredes com 200 vãos e 50 ambientes, 100 materiais (50 tintas e 50 revestimentos), uma tinta e um revestimento em cada trecho (376 aplicações). 100 amostras depois de 10.
- **K3**: grade de 992 encontros, com os mesmos materiais. Não declara ambientes, e só as faces de fora viram trechos (8 aplicações). 100 amostras depois de 10.

Cada célula traz mediana / p95 / máximo, em ms. Carga de 1 min no início de cada execução: 2,58; 2,49; 2,45.

| Caso | 1                  | 2                  | 3                  | Referência (p95) | Meta (p95) |
| ---- | ------------------ | ------------------ | ------------------ | ---------------- | ---------- |
| K1   | 0,04 / 0,06 / 0,15 | 0,04 / 0,07 / 0,18 | 0,04 / 0,07 / 0,22 | **0,07 ms**      | 16 ms      |
| K2   | 2,59 / 3,12 / 3,92 | 2,48 / 2,87 / 3,35 | 2,54 / 2,95 / 8,50 | **2,95 ms**      | 50 ms      |
| K3   | 1,53 / 2,57 / 5,08 | 1,51 / 2,31 / 3,49 | 1,50 / 2,32 / 3,96 | **2,32 ms**      | 50 ms      |

### Ressalvas

- Só a tinta é calculada nesta etapa. Pisos, revestimentos e objetos entram na casa medida, mas saem como `not-yet` ou não são somados. K1 volta a ser medido nos PRs 4, 5, 6 e 7, e K2 e K3 nos PRs 6 e 7.
- K3 exercita pouco o cálculo, por ter poucos trechos aplicáveis. O pior caso aqui é o K2.
- K2 não chega às 3.000 aplicações do limite: a malha só tem 376 combinações de trecho com tinta ou revestimento.
