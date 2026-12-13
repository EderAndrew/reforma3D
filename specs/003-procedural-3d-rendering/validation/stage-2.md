# Evidência: etapa 003.2 — Coordinate & Unit Transformation (PR 1)

**Status**: T023 a T030 concluídas em 2026-12-13. PR 1 aberto e com CI verde. Falta a aprovação e o merge pelo responsável.

**Ambiente**: MacBook Air, Apple M4, macOS 27.2.1, Node.js 26.15.0, pnpm 11.29.1, Chrome por DevTools MCP, em contexto isolado.

## Transformação (T023, T024, FR-020 a FR-023, NFR-001, SC-002)

`packages/renderer/src/coordinates.ts`, com 26 testes escritos antes do código: pontos conhecidos em cada eixo, ida e volta, distâncias, ângulos, orientação sem espelhar, lado da parede, coordenadas negativas e casa a até 100 m.

Maior erro da ida e volta em precisão simples, em mm, com 200.000 pontos pseudoaleatórios de semente fixa por linha. Teto: 0,1 mm.

| Distância da origem | Sem centralizar, elevação até 20 m | Casa de 10 × 10 m centralizada, elevação até 2,7 m |
| ------------------- | ---------------------------------- | -------------------------------------------------- |
| 1 m                 | 0,00095                            | 0,00036                                            |
| 10 m                | 0,00113                            | 0,00036                                            |
| 50 m                | 0,00276                            | 0,00036                                            |
| 100 m               | 0,00543                            | 0,00036                                            |

Com a centralização, o erro não depende da distância da casa até a origem. Medição feita por um script fora do repositório. Os testes conferem o teto.

## Montador e provas de malha (T025, T026, SEC-002, SEC-004)

- `src/mesh/part-mesh.ts`: partes contíguas, normais unitárias, limite conferido antes de ler vértices ou alocar, e falha inteira com número não finito ou triângulo sem área. 16 testes.
- `tests/mesh-checks.ts`: volume, área, sobreposição no mesmo plano, cantos e raios, conferidos num bloco certo e em versões defeituosas. 13 testes.

## Cena mínima e E2E (T027, T028)

- `/visualizacao` abre a Fixture A por `openProject` e desenha o piso, com luz e câmera fixas. As situações diferentes de `ready` viram texto, sem baixar o código 3D. Nenhum teste E2E cobre esses textos ainda: a página só abre a Fixture A, e a troca de projeto chega na 003.8.
- **Provisório**: a feature triangula o piso ligando o primeiro vértice aos demais, o que só vale para ambiente convexo. A T039 o substitui. O montador de malhas ainda não é usado pela página, porque `contracts/renderer-api.md` não o expõe.
- `e2e/webgl-probe.ts`: sonda extraída de `scene.spec.ts`. As verificações do diagnóstico não mudaram.
- `e2e/visualization.spec.ts`, 4 testes: carga e nomes acessíveis, piso desenhado (cor do centro diferente do fundo), CSP sem `unsafe-eval` e cena parada sem quadros novos. Violação de CSP, outra origem e erro no console reprovam qualquer um deles.

## Verificação de design

| Ferramenta               | Achados                                                                                                                                                                                                                                                                                        |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gemini-frontend-design` | Conferência pela lista da skill: abre direto no conteúdo, uma família de fonte, sem enfeite, tokens existentes. A paleta é a da R-07                                                                                                                                                           |
| `modern-web-guidance`    | Guia de acessibilidade: um `main`, um `h1`, níveis em ordem e descrição associada por `aria-describedby`. Corrigido: o título das mensagens era um parágrafo e virou `h3`                                                                                                                      |
| Chrome DevTools          | Em 500, 390 e 1440 px, sem corte. A câmera foi afastada, porque o piso quase tocava as bordas. Só requisições a `localhost:3000`. Nenhum erro no console. Um aviso, `THREE.Clock` obsoleto, que também aparece no diagnóstico. Lighthouse, celular: 100 em acessibilidade, boas práticas e SEO |

## Encerramento (T029)

| Verificação                                               | Resultado                                                                                       |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| V1: `pnpm format:check`                                   | Aprovado, depois de formatar `stage-1.md`, que tinha sido commitado sem formatação em `6acec16` |
| V1: `turbo lint lint:root check-types test build --force` | 13 tarefas aprovadas. Testes: `@repo/geometry` 1.060, `@repo/renderer` 146, `web` 69            |
| V4                                                        | Incluída acima: 146 testes do renderer, sem navegador nem GPU                                   |
| V5: `pnpm test:e2e`                                       | **42 aprovados**: 38 anteriores e 4 novos                                                       |
| V13: `pnpm run audit` e `pnpm licenses:check`             | Sem vulnerabilidade conhecida. 355 pacotes permitidos                                           |

Documentação: `docs/architecture.md`, `SECURITY.md` e `CLAUDE.md` descrevem o pacote e a nova fronteira. O README de `packages/geometry` ainda diz que nenhuma parte do produto usa o pacote. Ele não foi alterado, porque só E1 a E3 estão aprovadas ali.

## CI (T030)

[PR #11](https://github.com/EderAndrew/reforma3D/pull/11), execução [49109273730](https://github.com/EderAndrew/reforma3D/actions/runs/49109273730) sobre `37a7faf`: `quality`, `e2e` e `security` aprovados.
