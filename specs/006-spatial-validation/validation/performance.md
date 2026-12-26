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

## Etapa 006.2: K1 a K5 com paredes, vãos, limites e altura (T072, SC-014)

Medição de 2026-12-25, com o mesmo comando e o mesmo método da T024. Apple M4, Node 26.15.0, **na bateria**, carga de 1 min entre 2,6 e 2,8. K1 com 200 amostras depois de 20 de aquecimento; as outras, 100 depois de 10.

| Caso                                  | Medianas (ms)       | p95 (ms)            | Maiores (ms)         | p95, referência | Meta (p95) |
| ------------------------------------- | ------------------- | ------------------- | -------------------- | --------------- | ---------- |
| K1, Casa F em grade                   | 6,45, 6,27, 6,27    | 7,61, 7,58, 7,21    | 18,34, 14,33, 14,66  | **7,58**        | 16         |
| K2, coincidentes sobre a parede       | 25,42, 25,10, 25,15 | 34,75, 34,86, 34,18 | 36,92, 43,28, 38,00  | **34,75**       | 100        |
| K3, malha de 200 paredes com 200 vãos | 38,85, 38,52, 38,70 | 54,44, 60,64, 58,79 | 101,49, 62,61, 61,33 | **58,79**       | 100        |
| K4, muro com 200 vãos                 | 46,27, 46,48, 46,24 | 58,87, 60,79, 59,64 | 60,88, 62,82, 64,00  | **59,64**       | 100        |
| K5, grade de 992 junções              | 33,03, 32,65, 32,67 | 44,92, 43,97, 43,15 | 55,39, 46,67, 56,43  | **43,97**       | 100        |

**SC-014 atingido.** Resultados: 828 no K1, 20.100 no K2, 20.300 no K3, 20.102 no K4 e 20.100 no K5.

**V-01 no K4**: a primeira medição, de 30 amostras, deu p95 de 109,69 ms, acima da meta. A causa era o "quanto afastar", que montava o conjunto de deslocamentos de todos os trechos do muro para cada móvel. Agora entram primeiro só os trechos próximos, e o raio cresce até o menor deslocamento achado caber nele: o resultado é o mesmo, porque um trecho mais distante que o deslocamento não pode mudá-lo.

## Etapa 006.2: operação com 200 móveis (T072, SC-013)

Medição de 2026-12-25, com o método da T048, três execuções de 20 amostras, **na bateria**. Carga antes das execuções entre 1,0 e 1,6, salvo a primeira, com 10,0 logo depois dos portões. Ela deu o mesmo que as outras, e foi mantida.

| Casa   | Operação   | Medianas (ms) | Maiores valores (ms) | Referência |
| ------ | ---------- | ------------- | -------------------- | ---------- |
| comum  | selecionar | 47, 48, 47    | 48, 50, 48           | 48         |
| comum  | mover      | 62, 62, 62    | 79, 78, 79           | 79         |
| comum  | desfazer   | 64, 48, 48    | 64, 64, 64           | 64         |
| comum  | refazer    | 63, 63, 48    | 64, 64, 64           | 64         |
| comum  | girar      | 62, 61, 62    | 64, 64, 63           | 64         |
| comum  | medida     | 55, 53, 54    | 63, 55, 65           | 63         |
| comum  | pintar     | 45, 45, 44    | 46, 48, 48           | 48         |
| comum  | duplicar   | 63, 62, 62    | 79, 79, 79           | 79         |
| comum  | remover    | 63, 62, 62    | 64, 64, 64           | 64         |
| comum  | inserir    | 76, 63, 78    | 79, 79, 79           | 79         |
| hostil | selecionar | 46, 47, 46    | 50, 48, 49           | 49         |
| hostil | mover      | 80, 80, 94    | 96, 96, 96           | 96         |

**SC-013 atingido**: o maior valor da casa comum foi 79 ms, contra a meta de 100 ms (78 ms na T048).

**Com CPU 4×**, informativo e sem meta:

| Casa   | Operação   | Medianas (ms) | Maiores valores (ms) | Referência |
| ------ | ---------- | ------------- | -------------------- | ---------- |
| comum  | selecionar | 46, 47, 47    | 51, 49, 48           | 49         |
| comum  | mover      | 95, 96, 96    | 128, 129, 128        | 128        |
| comum  | desfazer   | 94, 96, 96    | 111, 111, 112        | 111        |
| comum  | refazer    | 95, 95, 96    | 112, 111, 113        | 112        |
| comum  | girar      | 95, 95, 96    | 111, 113, 113        | 113        |
| comum  | medida     | 81, 81, 83    | 98, 95, 108          | 98         |
| comum  | pintar     | 60, 61, 62    | 63, 63, 63           | 63         |
| comum  | duplicar   | 111, 112, 112 | 127, 129, 127        | 127        |
| comum  | remover    | 110, 112, 112 | 113, 128, 113        | 113        |
| comum  | inserir    | 113, 112, 114 | 128, 130, 129        | 129        |
| hostil | selecionar | 47, 46, 47    | 51, 47, 63           | 51         |
| hostil | mover      | 162, 163, 163 | 227, 213, 230        | 227        |

O Playwright travou ao fechar o Chrome em parte das execuções, depois de os números saírem, e os processos foram encerrados à parte. Uma série anterior foi perdida quando o disco do projeto se desconectou, e outra, quando a máquina entrou em suspensão: nenhum número delas está aqui.

## Traço do resultado aberto no arraste (T082, 2026-12-25)

Casa comum K1 (200 móveis), vista superior, 60 passos de arraste, com um aquecimento descartado. `apps/web/perf/spatial-performance.spec.ts`.

| CPU | Sem o traço: mediana / p95 | Com o traço: mediana / p95 | Chamadas de desenho por quadro |
| --- | -------------------------- | -------------------------- | ------------------------------ |
| 1×  | 17 / 18 ms                 | 17 / 18 ms                 | 220 → 222                      |
| 4×  | 17 / 18 ms                 | 17 / 18 ms                 | 220 → 222                      |

O traço custa 2 chamadas de desenho, como o R-15 previu, e não muda o tempo de quadro nesta máquina.

Uma rodada anterior, sem o aquecimento, foi descartada: o primeiro arraste só teve 2 quadros, e o segundo, com o traço, deu
33 ms de mediana. Na rodada com CPU 4×, os números saíram, mas o Playwright não fechou o Chrome sozinho e foi encerrado.

## Etapa 006.4: operação com as distâncias ligadas (T098, SC-013)

Medição de 2026-12-25, com o método da T072, na tomada, com a carga da máquina entre 1,7 e 2,3. "Ligadas" quer dizer: distância pedida de 0,60 m em frente às portas e, com um móvel escolhido, "Espaço em volta" aberto (`PLAYWRIGHT_DISTANCES=1`). Por CPU, uma execução de 20 amostras por operação e duas de 5 (`PLAYWRIGHT_SAMPLES=5`), só para ver a variação entre execuções. São menos amostras do que na T072, que teve três execuções de 20.

| Casa   | Operação   | 1×: medianas (ms) | 1×: maiores (ms) | 4×: medianas (ms) | 4×: maiores (ms) |
| ------ | ---------- | ----------------- | ---------------- | ----------------- | ---------------- |
| comum  | selecionar | 46, 46, 45        | 48, 49, 46       | 46, 46, 46        | 62, 64, 63       |
| comum  | mover      | 76, 76, 76        | 79, 77, 77       | 128, 128, 128     | 145, 146, 145    |
| comum  | desfazer   | 64, 64, 64        | 64, 64, 64       | 128, 128, 128     | 130, 129, 131    |
| comum  | refazer    | 64, 64, 64        | 64, 64, 64       | 129, 128, 129     | 146, 145, 145    |
| comum  | girar      | 76, 76, 77        | 79, 77, 78       | 129, 128, 130     | 146, 129, 146    |
| comum  | medida     | 67, 67, 68        | 71, 68, 69       | 111, 110, 113     | 127, 115, 118    |
| comum  | pintar     | 44, 42, 42        | 45, 43, 43       | 78, 78, 93        | 110, 94, 95      |
| comum  | duplicar   | 77, 78, 77        | 79, 94, 78       | 146, 147, 156     | 157, 156, 167    |
| comum  | remover    | 63, 77, 61        | 79, 77, 77       | 128, 127, 128     | 130, 131, 129    |
| comum  | inserir    | 77, 76, 75        | 78, 80, 76       | 146, 146, 146     | 159, 147, 147    |
| hostil | selecionar | 46, 46, 46        | 48, 48, 48       | 62, 63, 63        | 82, 81, 83       |
| hostil | mover      | 94, 94, 94        | 110, 111, 111    | 208, 207, 215     | 279, 262, 264    |

**SC-013 atingido** com as distâncias ligadas: o maior valor da casa comum foi 94 ms, uma vez, contra a meta de 100 ms (79 ms na T072, sem as distâncias). Várias medianas subiram perto de um quadro. A folga diminuiu. Com CPU 4×, que é informativo e sem meta, mover foi de 96 para 128 ms de mediana.

"Selecionar" não inclui abrir "Espaço em volta", que vem fechado: o teste o abre fora do tempo medido.

Uma tentativa anterior ficou cerca de duas horas parada no fechamento do Chrome, sem número nenhum, e foi encerrada.

## Etapa 006.5: medição final na tela (T100, SC-013, SC-015, SC-016, NFR-005)

Medição de 2026-12-26, na tomada, no Apple M4, com Chrome com janela e placa de vídeo real, contra o build de produção do código final (o de `038c116`; depois dele só mudaram testes e documentos). O servidor correu no Node 24.23.0, o padrão do terminal, e não no 26.15.0 das medições anteriores: nas duas versões da abertura, igual.

### Operação com 200 móveis

Com as distâncias ligadas (`PLAYWRIGHT_DISTANCES=1`), que é o caso mais caro da tela. 20 amostras por operação, três execuções em 1× e uma em 4×, que é informativa. Carga de 1 min antes de cada execução: 2,95, 1,43, 1,76 e 1,46.

| Casa   | Operação   | 1×: medianas (ms) | 1×: maiores (ms) | Referência | 4×: mediana (ms) | 4×: maior (ms) |
| ------ | ---------- | ----------------- | ---------------- | ---------- | ---------------- | -------------- |
| comum  | selecionar | 47, 47, 46        | 48, 48, 48       | 48         | 47               | 61             |
| comum  | mover      | 76, 78, 77        | 79, 79, 80       | 79         | 127              | 130            |
| comum  | desfazer   | 64, 64, 64        | 65, 65, 65       | 65         | 112              | 128            |
| comum  | refazer    | 64, 64, 64        | 65, 64, 65       | 65         | 112              | 130            |
| comum  | girar      | 79, 78, 77        | 84, 79, 79       | 79         | 127              | 130            |
| comum  | medida     | 56, 55, 56        | 71, 70, 70       | 70         | 107              | 128            |
| comum  | pintar     | 45, 45, 44        | 48, 47, 47       | 47         | 77               | 95             |
| comum  | duplicar   | 79, 79, 79        | 81, 80, 81       | 81         | 145              | 154            |
| comum  | remover    | 63, 64, 64        | 79, 79, 79       | 79         | 112              | 129            |
| comum  | inserir    | 78, 78, 78        | 80, 80, 81       | 80         | 143              | 148            |
| hostil | selecionar | 47, 46, 48        | 49, 63, 62       | 62         | 62               | 78             |
| hostil | mover      | 94, 95, 94        | 111, 111, 111    | 111        | 196              | 262            |

**SC-013 atingido**: o maior valor de todas as amostras da casa comum foi 84 ms, contra a meta de 100 ms. A hostil não tem meta, e o maior valor foi 111 ms.

### Arraste com 200 móveis

Vista superior, 240 passos e 239 quadros desenhados por execução, depois de um arraste de aquecimento descartado.

| CPU | p95 sem o traço (ms) | p95 com o traço (ms) | Mediana (ms) | Chamadas de desenho |
| --- | -------------------- | -------------------- | ------------ | ------------------- |
| 1×  | 17, 18, 18           | 17, 18, 18           | 17           | 220 → 222           |
| 4×  | 19                   | 19                   | 17           | 220 → 222           |

**SC-015 atingido**: p95 de 18 ms, contra 33 ms.

### Tarefas longas (acima de 50 ms)

| Trecho                           | 1× (três execuções)       | 4×                     |
| -------------------------------- | ------------------------- | ---------------------- |
| Operações da casa comum          | nenhuma                   | 201, a maior de 104 ms |
| Operações da casa hostil         | 1 de 50 ms, 0, 1 de 53 ms | 41, a maior de 123 ms  |
| Arraste                          | nenhuma                   | nenhuma                |
| Trocar para a casa de 200 móveis | nenhuma                   | não medido             |

O último trecho vai do "Substituir" até a cena parar. A leitura do arquivo vem antes e fica fora, e a limitação de CPU só é ligada depois dele.

### Abertura de `/visualizacao`

Método da T048: `e127f92` (a `main` de antes da SPEC-006) e a versão final, intercaladas em duas séries com a ordem invertida. 28 aberturas de cada uma em 1× e 14 em 4×. Carga entre 2,9 e 3,3 em 1× e entre 3,0 e 4,6 em 4×.

| Medida            | Base     | Final    | Diferença das medianas | Meta   |
| ----------------- | -------- | -------- | ---------------------- | ------ |
| Sem cache         | 531,2 ms | 245,9 ms | **-285,3 ms**          | +15 ms |
| Com cache         | 488,6 ms | 182,3 ms | **-306,3 ms**          | +15 ms |
| CPU 4×, sem cache | 905,2 ms | 696,4 ms | -208,8 ms              | —      |
| CPU 4×, com cache | 699,8 ms | 463,6 ms | -236,2 ms              | —      |

**SC-016 atingido.** A ressalva da T048 continua: o ganho vem de a cena ser montada antes, e não de menos trabalho.

O Chrome travou ao fechar depois de a primeira execução já ter publicado todos os números. O grupo de processos dela foi encerrado à parte, e nenhum número depende disso.

### Repetição depois da T109 e da T110

Uma rodada em 2026-12-26, CPU 1×, distâncias ligadas, depois das mudanças do `/speckit-converge`. As metas continuam cumpridas:

- Casa comum: maior tempo de 81 ms (duplicar), com meta de 100 ms.
- Casa hostil: maior tempo de 97 ms, sem meta.
- Arraste: p95 de 18 ms com e sem o traço, com meta de 33 ms.
- Nenhuma tarefa longa. A abertura não foi comparada de novo com a base.

## Memória e recursos gráficos (T101, NFR-006, SC-025)

`apps/web/e2e/spatial-memory.spec.ts`: 100 alterações com um resultado aberto, no Chromium por software. Nove repetições, todas aprovadas.

- **Recursos gráficos**: 93 buffers e 6 texturas no início e em cada conferência, a cada 20 alterações.
- **Programas**: 5 no início, e às vezes 4. O `Line` da drei descarta o material do traço quando ele muda, e, se isso ocorre logo depois do desenho, o programa só é refeito no quadro seguinte. O traço continua na tela (imagens comparadas). O teste aceita a menos e reprova a mais. As primeiras versões dele exigiam igualdade e falharam em parte das execuções por isso.
- **Dados da aplicação**: de 4.099 a 4.108 KB antes, e de 4.095 a 4.104 KB depois, com a casa reaberta nos dois momentos. Vale a regra da SPEC-005: a meta de ± 5% é dos dados, e não do código compilado.

**SC-025 atingido.**
