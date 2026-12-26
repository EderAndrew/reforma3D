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
