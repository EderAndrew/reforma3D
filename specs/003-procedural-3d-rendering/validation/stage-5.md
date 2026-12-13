# Evidência: etapa 003.5 — Openings & reference house (PR 2)

**Status**: **encerrada** em 2026-12-13 (T041 a T053). Na T051, a primeira abertura da Fixture F passou da meta original, e o responsável aceitou uma meta revista: veja [performance.md](performance.md). PR 2 aberto com autorização: [#12](https://github.com/EderAndrew/reforma3D/pull/12). O merge espera a aprovação do responsável.

**Ambiente**: MacBook Air, Apple M4, macOS 27.2.1, Node.js 26.15.0, pnpm 11.29.1. Phase 6 sem navegador nem GPU. Phase 7 com Chrome 157 e GPU real.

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

Os triângulos são os da Phase 6, só das paredes. A correção das emendas, abaixo, acrescentou alguns.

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
- **Grade de 1.000 junções**: projeto válido que ocupa a página por cerca de 0,5 s. Aceita pelo responsável, para uma correção separada no Geometry Core.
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

# Phase 7: residência de referência

## O que foi feito

- `src/house-scene.ts` (T046, T047): reúne paredes, pisos e soleiras, com origem, limites e contagem. Cada malha só recebe o que resta do teto de triângulos e é contada antes de ser alocada. Exportado em `/house-scene`.
- `src/mesh/outward.ts` (T047): parede externa e para que lado é fora, pela regra da P-13, com os espaços que a análise já informa.
- `tests/plan-at-limit.ts` e `tests/limits.test.ts` (T048): projeto com 200 paredes, 200 vãos e 50 ambientes, e os extremos de 1.000 junções e de 1.000 vértices. O maior tem 28.780 triângulos, abaixo dos 100.000. Com um teto menor, a cena é recusada, e a memória alocada nunca passa dele.
- `bench/house-scene.bench.ts` (T049): validação, análise e geração separadas.
- `house-canvas.tsx` (T050): a Fixture F inteira, com luz e câmera fixas. A câmera sai dos limites da casa, e nenhuma medida está escrita no código.

## Fixture F, contra a tabela feita à mão

| O que                         | Esperado                            | Resultado |
| ----------------------------- | ----------------------------------- | --------- |
| Paredes, pisos, vãos          | 8, 5 e 9                            | Igual     |
| Molduras, vidros, soleiras    | 8, 4 e 5, com 0,495 m²              | Igual     |
| Pisos                         | 59,62 m², e cada ambiente           | Igual     |
| Volume das paredes            | 15,1065 m³                          | Igual     |
| Caixa                         | 10,30 × 6,40 × 2,70 m               | Igual     |
| Líquida por superfície        | A da análise, e a soma por ambiente | Igual     |
| Externas                      | `south`, `east`, `north` e `west`   | Igual     |
| Objetos para o limite virtual | Nenhum                              | Nenhum    |

As fixtures A a F, H, J, K e M a Q passam pelas mesmas provas: volume, pisos, líquida, sobreposição entre paredes, pisos e soleiras, limites, ordem das listas e entrada congelada.

## Pontos claros entre superfícies (R-03)

O risco previsto na R-03 **apareceu em GPU real**: pixels isolados que deixavam ver o fundo através da parede, em geral com uma de quatro amostras do pixel. A causa é um vértice no meio da borda de um triângulo vizinho. A correção é a prevista, sem mudar a estratégia: os vértices vizinhos são repetidos na borda (`wall-face.ts` e `seams.ts`), também entre face e topo, piso e soleira, e paredes de alturas diferentes.

**Como foi conferido**: cada parede sozinha e a casa montada, brancas sobre fundo preto, em 144 vistas por parede. Um ponto só conta se raios em volta dele batem todos na casa, a até 4 cm um do outro.

| Casa montada                               | Vistas | Antes | Depois |
| ------------------------------------------ | ------ | ----- | ------ |
| Fixture F                                  | 1.152  | 438   | 0      |
| Fixture D, com paredes diagonais           | 720    | 0     | 0      |
| Fixture E girada 30°, com vãos na diagonal | 576    | 87    | 0      |

- "Antes" é a casa já com as faixas corrigidas, mas não as emendas com topo e piso. A busca na casa montada ainda não existia antes disso.
- **Controle**: uma fresta plantada de 0,5 mm foi acusada nas três casas, em centenas de vistas.
- Com uma parede sozinha, restam 66 pontos na Fixture F. Nesse modo os contatos não são desenhados, e a parede tem buracos que a cena não mostra. A atribuição a eles não foi conferida um a um. Deve ser revista na T076, quando uma parede oculta deixar o contato da vizinha à mostra.
- **Teste permanente, sem GPU**: em todas as fixtures, nenhum vértice fica no meio da borda de outro triângulo.

**Cintilação (EC-32)**: nenhuma superfície se sobrepõe a outra no mesmo plano, por teste, em todas as fixtures. Nas capturas, soleira, piso e parede estão estáveis. A conferência em movimento, em todas as distâncias, fica para as câmeras da 003.7.

O tracejado fino no alto das portas, visto de longe, é a moldura quase de perfil, com menos de um pixel de altura. Não é fresta.

## Capturas em GPU

- [Fixture F em `/visualizacao`](captures/stage-5-reference-house.webp)
- [Fixture E girada, com porta, soleira e janela em parede diagonal](captures/stage-5-diagonal-openings.webp), na página de medição

## Verificação de design

| Ferramenta               | Achados                                                                                                                                                                                                                                                                                       |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gemini-frontend-design` | Conferência pela lista da skill: abre direto no conteúdo, uma família de fonte, sem enfeite, cores da R-07. No computador, a casa ocupa pouco da região, porque a folga serve também a telas estreitas. O enquadramento calculado é da T054                                                   |
| `modern-web-guidance`    | Busca sobre descrição de canvas. O guia de acessibilidade já atendido na 003.2 continua valendo: região nomeada e descrição associada, agora com o texto da casa                                                                                                                              |
| Chrome DevTools          | 1440, 1280 e 390 px, sem corte nem rolagem lateral. Corrigido: a 390 px a casa encostava na borda, e a câmera foi afastada. Só requisições a `localhost:3000`. Nenhum erro no console, só o aviso conhecido de `THREE.Clock`. Lighthouse, celular: 100 em acessibilidade, boas práticas e SEO |

## Verificações da Phase 7

Rodadas de novo no encerramento (T052), com o código final da etapa.

| Verificação                                               | Resultado                                                                                                                         |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| V1: `pnpm format:check`                                   | Aprovado                                                                                                                          |
| V1: `turbo lint lint:root check-types test build --force` | 13 tarefas aprovadas. Testes: `@repo/geometry` 1.060, `@repo/renderer` 443, `web` 69                                              |
| V4                                                        | Incluída acima                                                                                                                    |
| V5: `pnpm test:e2e`                                       | 42 aprovados. Diagnóstico sem mudança nos testes                                                                                  |
| V13: `pnpm run audit` e `pnpm licenses:check`             | Aprovados                                                                                                                         |
| V11                                                       | Medida. Todas as metas atingidas, com a da primeira abertura revista pelo responsável: [performance.md](performance.md)           |
| CI do PR 2, no commit `ea0e70f`                           | `quality`, `e2e` e `security` aprovados: [execução 49120097560](https://github.com/EderAndrew/reforma3D/actions/runs/49120097560) |
