# Medições de desempenho da etapa 004.1 (T038, NFR-005, V15, R-06)

**Status**: medido em 2026-12-14. Abrir `/visualizacao` levou **502,8 ms** pela mediana na primeira rodada e 497,7 ms na segunda, contra a meta de 500 ms (SPEC-003: 495 ms, pior 500,1). Levado ao responsável, que **aceitou 510 ms por enquanto**, com revisão se a abertura parecer lenta.

## Método

O da SPEC-003 ([performance.md](../../003-procedural-3d-rendering/validation/performance.md)): Chrome instalado, com GPU, aberto pelo Playwright, tela de 1440 × 900 a 2 pixels por ponto, build de produção, Node.js 26.15.0, sete navegadores novos por rodada. O tempo vai da navegação ao fim do primeiro quadro desenhado (`readPixels` espera a GPU). "Com o código baixado" é o da segunda abertura, depois de `reload`. A seleção vai do clique no item da lista ao fim do primeiro quadro seguinte, em "Quarto", "Divisória em Sala de estar" e "Passagem entre Cozinha e Lavanderia".

## Resultados, Fixture F

| Medida                                      | Rodada 1              | Rodada 2             | Meta   |
| ------------------------------------------- | --------------------- | -------------------- | ------ |
| Abrir `/visualizacao`, sem cache            | 530,2 ms, pior 610,9  | 530,2 ms, pior 538,7 | —      |
| Abrir `/visualizacao`, com o código baixado | **502,8**, pior 510,2 | 497,7, pior 502,9    | 500 ms |
| Maior bloqueio da thread na abertura        | 0 ms                  | 0 ms                 | —      |
| Selecionar, do clique ao quadro desenhado   | 24,3 ms, pior 361,5   | 21,0 ms, pior 34,8   | —      |
| Maior bloqueio da thread na seleção         | 0 ms, pior 350        | 0 ms, pior 0         | —      |

O pior de 361,5 ms da seleção na rodada 1 foi um único quadro, com bloqueio de 350 ms, e não voltou na rodada 2.

## Módulo de geração da cena, baixado sem WebGL (R-06)

O chunk que traz `buildHouseScene` (o único com `triangleCount`) tem **58.087 B**, ou 19.976 B com gzip e 17.698 B com brotli. Tamanho total dos chunks do build: 1,99 MB, sem compressão.

## Leitura

- A mediana ficou de 3 a 8 ms acima da SPEC-003. Duas rodadas não bastam para separar o custo do editor da variação entre medições, e a causa não foi investigada.
- O limite de 510 ms vale para a mediana. A pior abertura com o código baixado foi de 510,2 ms.
- O bloqueio só registra tarefas de 50 ms ou mais: 0 quer dizer "nenhuma desse tamanho".
- O bloqueio de 350 ms em uma seleção da rodada 1 não se repetiu, e a causa não foi encontrada.
- A medição é anterior aos ajustes finais do painel (grupos, posição pelo canto), que só aparece com uma seleção.
- A próxima medição é na 004.2. Passar de 510 ms volta ao responsável.
