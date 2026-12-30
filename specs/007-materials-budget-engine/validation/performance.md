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

## Casa e arquivo na versão 3 (T046, PR 2)

Medido em 2026-12-29: Apple M4, macOS 27.3.1, Node 26.15.0, **na bateria** (66%), e não na tomada como nas medições anteriores. Três execuções, todas publicadas.

### Abertura de `/visualizacao` contra a `main`

Mesmo método da base, com [run-open.mjs](../../004-interactive-residential-editor/validation/measurement-page/run-open.mjs) sem mudança: as duas versões intercaladas, duas séries de 8 rodadas, a segunda com a ordem invertida, sete navegadores novos por rodada. A `main` é a de `1c9a13f`, a última antes do PR 2, para as atualizações de dependências ficarem dos dois lados. Cada valor é a mediana das medianas das rodadas, em ms.

| Série  | Sem cache, `main` | Sem cache, final | Com cache, `main` | Com cache, final |
| ------ | ----------------- | ---------------- | ----------------- | ---------------- |
| 1      | 261,2             | 262,6            | 181,8             | 182,8            |
| 2      | 298,6             | 283,4            | 201,5             | 197,0            |
| Juntas | **262,9**         | **263,9**        | **182,9**         | **183,0**        |

**+1,0 ms sem cache e +0,1 ms com cache. Meta de 15 ms: atende.** A carga da máquina subiu de 2,8 para 6,3 na série 2, e as quatro últimas rodadas, das duas versões, ficaram perto de 300 ms. A série 1, estável, dá +1,4 ms.

### Gravar, ler e A-10

`pnpm --filter @repo/editor bench budget --disableConsoleIntercept` (`bench/budget.bench.ts`). 100 amostras por medida depois de 10 de aquecimento, e 30 para gravar e ler as casas no limite. Cada célula traz mediana / p95 / máximo, em ms. Carga no início: 1,94; 2,35; 2,28.

**Casa F com 200 objetos e orçamento cheio** (100 materiais, tinta e revestimento em todo trecho, piso e rodapé em todo ambiente, 200 ligações, 200 preços; 125.742 caracteres, contra 56.853 só com os móveis e 7.152 sem eles):

| Medida                           | 1                  | 2                  | 3                  | Meta (a da versão 2)           | Situação |
| -------------------------------- | ------------------ | ------------------ | ------------------ | ------------------------------ | -------- |
| `writeHouse`, só móveis          | 0,38 / 0,49 / 0,81 | 0,38 / 0,49 / 0,94 | 0,38 / 0,45 / 0,87 | —                              | —        |
| `writeHouse`, móveis e orçamento | 0,59 / 0,65 / 0,71 | 0,59 / 0,65 / 0,68 | 0,58 / 0,63 / 0,66 | p95 até 16 ms                  | Atende   |
| `readHouse`, sem objetos         | 0,52 / 0,74 / 0,89 | 0,53 / 0,78 / 1,11 | 0,51 / 0,70 / 0,79 | —                              | —        |
| `readHouse`, só móveis           | 1,00 / 1,29 / 1,53 | 0,98 / 1,27 / 1,62 | 0,99 / 1,25 / 1,53 | —                              | —        |
| `readHouse`, móveis e orçamento  | 1,43 / 2,12 / 5,28 | 1,42 / 1,99 / 3,15 | 1,39 / 1,78 / 2,94 | até 20 ms a mais, pela mediana | +0,9 ms  |
| A-10, um texto                   | 2,78 / 2,93 / 2,99 | 2,76 / 2,90 / 3,01 | 2,76 / 2,90 / 3,02 | Sem meta                       | —        |
| A-10, dois textos                | 3,38 / 3,46 / 3,63 | 3,35 / 3,47 / 3,74 | 3,35 / 3,43 / 3,58 | Sem meta                       | —        |

A linha da A-10 é a operação inteira (remover um material), com conferência e intenção, e não só o texto. O segundo texto custa a diferença entre as duas linhas: 0,6 ms na Casa F e de 1,5 a 4 ms no limite.

### As quatro casas no limite, com o formato real (V-04)

200 paredes, 200 portas, 50 ambientes, 300 cotas, 200 móveis, 450 cores, nomes de 100 caracteres e observações de 200; 100 materiais, 900 aplicações, 200 ligações e 200 preços. Montadas em `packages/editor/tests/limit-houses.ts` e conferidas por `limit-houses.test.ts`: as quatro abrem, cabem, e ida e volta dá o mesmo texto. Com ideogramas nos nomes, o arquivo também cabe no limite de bytes.

| Identidades     | Sem orçamento | Orçamento | Total     | Do máximo |
| --------------- | ------------- | --------- | --------- | --------- |
| Curtas          | 291.270       | 127.473   | 418.743   | 20%       |
| 64 letras       | 406.510       | 206.513   | 613.023   | 29%       |
| 64 com aspas    | 521.750       | 285.553   | 807.303   | 38%       |
| 64 com controle | 982.710       | 601.713   | 1.584.423 | 76%       |

Medianas das três execuções, em ms (sem meta):

| Identidades     | `writeHouse`       | `readHouse` sem orçamento | `readHouse`           | A-10, um texto        | A-10, dois textos     |
| --------------- | ------------------ | ------------------------- | --------------------- | --------------------- | --------------------- |
| Curtas          | 2,46 / 2,43 / 2,40 | 58,67 / 58,04 / 57,65     | 58,20 / 58,84 / 57,35 | 11,29 / 9,89 / 10,10  | 12,78 / 12,30 / 12,33 |
| 64 letras       | 2,53 / 2,52 / 2,54 | 57,05 / 56,87 / 56,55     | 57,35 / 57,68 / 57,62 | 11,95 / 11,91 / 11,87 | 14,53 / 14,47 / 14,49 |
| 64 com aspas    | 3,53 / 3,54 / 3,66 | 57,80 / 57,99 / 58,06     | 60,08 / 60,26 / 60,46 | 47,18 / 46,83 / 47,12 | 51,03 / 50,54 / 50,38 |
| 64 com controle | 3,70 / 3,61 / 3,70 | 58,32 / 58,47 / 58,36     | 61,36 / 60,60 / 61,08 | 40,80 / 40,42 / 40,23 | 44,41 / 44,05 / 43,97 |

O maior valor isolado da A-10 foi 100,32 ms (dois textos, aspas, execução 1). O orçamento acrescenta até cerca de 3 ms à leitura, que é quase toda da geometria.

**V-04 confirmada**: as quatro casas cabem. Os números diferem dos de [limits.md](../contracts/limits.md), que davam 24%, 36%, 51% e 99%. A casa daquela sondagem não está no repositório. Esta tem 50 salas separadas, e metade dos 400 trechos dá para fora, com `roomId` nulo em vez de uma identidade longa. **Não é o pior caso**: por conta, e não por medição, trocar esses 600 nulos (400 aplicações e 200 cores) por identidades de controle somaria cerca de 230 mil caracteres e daria uns 86%.

### Ressalvas

- As operações no limite foram medidas sem tela nem cena. Na tela, são dos PRs 3 e 7.
- O A-10 com aspas ou controle leva cerca de 4 vezes o das identidades curtas. A causa não foi investigada; só afeta arquivo feito à mão.
