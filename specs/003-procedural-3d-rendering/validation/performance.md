# Medições de desempenho (T051, FR-152, FR-153, R-08)

**Status**: primeira medição, em 2026-12-13. A primeira abertura da Fixture F passou da meta original de 20 ms. No mesmo dia, **o responsável aceitou** o resultado, com meta de 40 ms para a primeira abertura e 20 ms para a troca de projeto, e a grade de 1.000 junções como limitação conhecida (FR-155). Nenhum número aqui é promessa.

## Ambiente e método

| Item      | Valor                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------ |
| Máquina   | MacBook Air, Apple M4, 16 GB, GPU integrada, macOS 27.2.1, ligada na tomada                                              |
| Navegador | Chrome 157.0.8103.51, aberto pelo Playwright, com GPU (ANGLE Metal, Apple M4)                                            |
| Tela      | 1440 × 900 a 2 pixels por ponto. Cena de 1200 × 700                                                                      |
| Aplicação | Build de produção, Next.js 16.5.1, Node.js 26.15.0                                                                       |
| Cena      | Malhas e componentes reais. Uma luz, sombra de 2048 × 2048 refeita a cada quadro, o que é pior do que o previsto na R-07 |
| Fixture F | 8 paredes, 5 ambientes, 9 vãos. 720 triângulos, 618 visíveis                                                             |
| No limite | `tests/plan-at-limit.ts`: 200 paredes, 50 ambientes, 200 vãos. 13.645 triângulos                                         |

- **A frio**: a primeira abertura em um navegador novo, com o código já baixado. Sete navegadores por projeto. É o que a pessoa vive ao abrir a página.
- **Refazer**: dez trocas de projeto na mesma página, com o código já otimizado pelo navegador.
- **Quadro**: uma volta de 360 passos, um por quadro da tela, de 60 Hz. "Trabalho" inclui a espera da GPU.
- Para repetir: copiar `page.tsx` e `measure.tsx` de [measurement-page/](measurement-page/) para `apps/web/app/medicao/`, e `run.mjs` junto. Fazer o build, `pnpm start` e, em `apps/web`, `node app/medicao/run.mjs`. Apagar a pasta no fim. Sem navegador: `pnpm --filter @repo/renderer bench --reporter=default`.

## Metas da R-08

| Medida                               | Fixture F                                                         | Meta                      | Projeto no limite                     | Meta   |
| ------------------------------------ | ----------------------------------------------------------------- | ------------------------- | ------------------------------------- | ------ |
| Validar, analisar e gerar, a frio    | 31,3 ms, pior 32,4. **Acima da meta original**, dentro da revista | 20 ms, revista para 40 ms | 132,3 ms, pior 133,2. Atingida        | 150 ms |
| Validar, analisar e gerar, ao trocar | 1,8 ms, pior 4,6. Atingida                                        | 20 ms                     | 65,7 ms, pior 89,4. Atingida          | 150 ms |
| Quadro ao girar, p95, sem sombra     | 16,8 ms, com 9,7 de trabalho                                      | 16,7 ms                   | 16,7 ms, com 10,6 de trabalho         | 33 ms  |
| Quadro ao girar, p95, com sombra     | 16,8 ms, com 12,2 de trabalho                                     | 16,7 ms                   | 16,7 ms, com 13,9 de trabalho         | 33 ms  |
| Abrir até o primeiro desenho         | 460 ms em `/visualizacao`, pior 468                               | 500 ms                    | 179 ms na página de medição, pior 181 | 1 s    |

- A R-08 não diz se a primeira meta vale a frio. Contra a leitura mais exigente, ela falhou, e por isso o trabalho parou até a decisão. Dos 31,3 ms, 19,5 são de `openProject` (validação e análise do Geometry Core) e 11,8 da geração da cena.
- O quadro está preso aos 60 Hz da tela: 16,8 ms é o intervalo dela, com a variação da medida, e nenhum quadro foi perdido no p95. Por isso a meta é dada como atingida.
- Os 460 ms vão da navegação ao primeiro desenho, com o código em cache. Sem cache, 486 ms, pior 599. O projeto no limite não pode ser aberto na página real, e o tempo dele não inclui a navegação nem a criação do contexto gráfico.

## Outras medidas

| Medida                                     | Fixture F           | Projeto no limite | Grade de 1.000 junções |
| ------------------------------------------ | ------------------- | ----------------- | ---------------------- |
| Maior bloqueio da thread principal, a frio | Pior caso de 238 ms | 134 ms            | 534 ms                 |
| Até o primeiro desenho, a frio             | 65,5 ms, pior 274   | 179 ms            | 568 ms                 |
| Refazer até o desenho                      | 18,4 ms, pior 30,9  | 86,0 ms           | 488 ms                 |
| Operações de desenho, sem e com sombra     | 19 e 38             | 403 e 806         | 65 e 130               |
| Memória do JavaScript depois da coleta     | 18,0 MB             | 21,5 MB           | 17,1 MB                |

- Na Fixture F, só um ou outro navegador passou de 50 ms de bloqueio, que é o mínimo registrado. O pior caso coincide com o primeiro desenho mais lento, quando a GPU prepara os programas.
- Depois de 20 trocas de projeto: as mesmas 19 geometrias, 3 texturas e 3 programas. A memória foi de 17,0 para 18,4 MB.
- **A página responde**: um clique num botão durante o giro da grade, com sombra, foi atendido em 113 ms. Durante a geração, que é síncrona, nada responde.

## Entradas hostis e casos extremos

| Entrada                                                 | Tempo no navegador, a frio                | Resultado                  |
| ------------------------------------------------------- | ----------------------------------------- | -------------------------- |
| 200 paredes em leque, no mesmo ponto                    | 173,9 ms, pior 174,9                      | Recusada, sem gerar a cena |
| Grade de 25 × 40 paredes, com 1.000 junções, **aceita** | 533,1 ms: 475,2 de análise e 57,8 da cena | Desenhada, abaixo do teto  |

**Achado**: a grade é um projeto válido, no limite de junções, e para a página por meio segundo. É o pior caso conhecido, três vezes o que a SPEC-002 registrou (161 ms). O tempo está em `findContainers`, do Geometry Core, que percorre o contorno inteiro para cada espaço fechado quando as pontas das paredes passam da grade. **Já era assim antes da SPEC-003**: 187 ms por análise na versão anterior ao PR 0, contra 217 ms hoje na mesma execução. Não foi alterado, porque só E1 a E3 estão aprovadas naquele pacote. O responsável a aceitou como limitação conhecida, para uma correção separada no Geometry Core. Não há meta para este caso: a R-08 define o projeto no limite pelas quantidades de paredes, vãos e ambientes.

## Em Node, sem navegador

Última execução do `bench`, mediana e p99 em ms.

| Projeto                | Triângulos | Gerar a cena  | Da entrada à cena |
| ---------------------- | ---------- | ------------- | ----------------- |
| Fixture F              | 720        | 0,74 e 0,95   | 1,11 e 1,62       |
| No limite              | 13.645     | 15,56 e 19,87 | 66,41 e 84,95     |
| Grade, 1.000 junções   | 28.780     | 43,49 e 55,03 | 483,38 e 580,95   |
| Sala de 1.000 vértices | 6.026      | 8,69 e 9,99   | 31,77 e 33,64     |

## Não medido

Outras máquinas, inclusive uma mais lenta do que esta, outros navegadores e a memória da GPU. O Apple M4 é mais rápido do que muitos notebooks com GPU integrada.
