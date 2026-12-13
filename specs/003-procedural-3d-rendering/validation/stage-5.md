# Evidência: etapa 003.5 — Openings & reference house (PR 2)

**Status**: T041 a T045 concluídas em 2026-12-13. Faltam T046 a T053: casa completa, medição e encerramento. A etapa **não** está encerrada.

**Ambiente**: MacBook Air, Apple M4, macOS 27.2.1, Node.js 26.15.0, pnpm 11.29.1. Sem navegador nem GPU.

## O que foi feito na Phase 6

- `src/mesh/opening.ts` (T041, T042): laterais, verga, peitoril, topo e baixo interrompidos, e soleiras. A posição do vão em cada face vem de `deductions[].start` e `end`.
- `src/mesh/joinery.ts` (T043, T044): molduras de porta e janela e vidro de janela. A passagem não tem nada.
- `src/mesh/wall-solid.ts` (T045): vãos ligados às faces, às pontas, aos contatos, ao topo e à marca no chão. `WallMesh` ganhou `frames` e `glass`, que entram na contagem de triângulos antes de montar qualquer malha.

## Valores por fixture

Volumes esperados feitos à mão. Medidos nas malhas, em precisão simples.

| Fixture | Volume esperado (m³)         | Volume medido (m³) | Laterais (m²) | Vergas (m²) | Peitoris (m²) | Topo (m²) | Soleiras        | Molduras | Vidros | Triângulos |
| ------- | ---------------------------- | ------------------ | ------------- | ----------- | ------------- | --------- | --------------- | -------- | ------ | ---------- |
| E       | 7,533 − 2,88 × 0,15 = 7,101  | 7,10100            | 0,9300        | 0,3000      | 0,1800        | 2,7900    | 1, com 0,120 m² | 2        | 1      | 146        |
| F       | 15,1065                      | 15,10651           | 3,7200        | 1,2900      | 0,7950        | 6,3000    | 5, com 0,495 m² | 8        | 4      | 568        |
| K       | 7,533 − 1,89 × 0,15 = 7,2495 | 7,24950            | 0,6300        | 0,1350      | 0             | 2,7900    | 1, com 0,135 m² | 0        | 0      | 64         |
| O       | 0,414                        | 0,41400            | 0,1200        | 0,0900      | 0,0900        | 0,4500    | 0               | 1        | 1      | 68         |
| Q       | 1,086                        | 1,08600            | 1,2300        | 0,3000      | 0,3000        | 0,4800    | 1, com 0,120 m² | 2        | 2      | 124        |

Em todas, cada face tem a área líquida do Geometry Core, e nenhum triângulo se sobrepõe a outro no mesmo plano.

**Raios (SC-009)**: em cada um dos 16 vãos de E, F, K, O e Q, 169 raios atravessam o vão sem tocar a parede. A 1 mm de cada borda, todos batem nas duas faces. As posições vêm das entradas do projeto, e as esquadrias não contam.

## Vãos que tocam algo (EC-27 a EC-30)

| Caso                             | Resultado                                                        |
| -------------------------------- | ---------------------------------------------------------------- |
| Lado a lado ou um sobre o outro  | Só há superfície onde um passa do outro                          |
| Na extremidade livre             | A ponta perde a altura do vão                                    |
| Na junção                        | O contato some, e a face da vizinha aparece no vão               |
| Até 1 mm dentro da junção        | O vão é cortado na face dela, como na análise                    |
| Parede inteira ocupada           | Nada desenhado, nem o topo                                       |
| Diante de um limite virtual      | Um só vão, com duas laterais                                     |
| Porta em parede com base elevada | Sem peitoril e sem soleira. A superfície de baixo é interrompida |

## Plantas geradas

`tests/openings.properties.test.ts`, com semente fixa e 400 casos por propriedade: área líquida, volume, ausência de lâminas, cada parede e cada moldura fechadas, cena igual em outra ordem, e vão encostado na junção em qualquer ângulo.

Fora da suíte, as quatro propriedades de plantas rodaram com 10.000 plantas em cada uma de duas sementes, tudo aprovado. Na segunda, 1.692 tinham vãos lado a lado, 1.383 empilhados, 6.016 na ponta livre, 4.657 até o topo e 3.366 em base elevada.

Quatro defeitos plantados de propósito foram todos acusados: lateral sobre a ponta, vão da vizinha ignorado no contato, topo não interrompido e lateral dupla entre vãos encostados.

## Decisão a conferir

O `data-model.md` pedia peitoril também quando a base da parede está acima do piso. Numa porta dessa parede, isso criaria uma lâmina sem espessura onde não há parede, contra o EC-27 da spec. Foi seguida a spec, e o `data-model.md` foi corrigido. Janelas não mudam: continuam com peitoril sempre que há parede embaixo.

## Limitações conhecidas

- **Paredes que se invadem em até 1 mm**: o Geometry Core aceita isso como toque. As marcas no chão das duas, e os topos se tiverem a mesma altura, ficam com menos de 1 mm em comum. Apareceu em 2 de 10.000 plantas geradas, não depende dos vãos e não foi corrigido.
- **Vão de até 1 mm de largura dentro de uma junção**: o Geometry Core aceita, mas ele não corta as duas faces. A geração falha por inteiro, sem cena parcial.
- **Janela que começa no piso**: não tem soleira nem peitoril, como no `data-model.md`. O chão sob ela fica sem superfície.

## Verificações da Phase 6

| Verificação                                               | Resultado                                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| V1: `pnpm format:check`                                   | Aprovado                                                                             |
| V1: `turbo lint lint:root check-types test build --force` | 13 tarefas aprovadas. Testes: `@repo/geometry` 1.060, `@repo/renderer` 306, `web` 69 |
| V4                                                        | Incluída acima                                                                       |
| V13: `pnpm run audit` e `pnpm licenses:check`             | Aprovados                                                                            |
| V5: `pnpm test:e2e`                                       | Não executado: nada mudou em `apps/web`. Será executado na T052                      |
| Verificação de design e pontos claros entre faixas        | Não executadas: nada visual mudou. A captura em GPU é da T050                        |
