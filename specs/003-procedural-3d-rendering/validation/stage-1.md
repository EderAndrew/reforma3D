# Evidência: etapa 003.1 — Renderer Foundation (PR 1)

**Status**: **encerrada** em 2026-12-13. Parte 1a (T012 a T015) e parte 1c (T016 a T022) concluídas. A etapa 003.2 segue em [stage-2.md](stage-2.md).

**Ambiente**: MacBook Air, Apple M4, macOS 27.2.1, Node.js 26.15.0, pnpm 11.29.1, Chrome 157 (Chrome DevTools MCP, contexto isolado).

## Prova do consumo do Geometry Core pelo Next.js (T012, D-11, R-11, SEC-006)

**Mudanças que ficam**:

- `apps/web/package.json`: `@repo/geometry` (`workspace:*`) nas dependências. É um pacote do próprio repositório: nenhuma dependência externa nova. O `pnpm-lock.yaml` só ganhou o vínculo do workspace.
- `apps/web/tsconfig.json`: `allowImportingTsExtensions: true`, porque o Geometry Core importa com extensão `.ts`.
- `next.config.ts` **não** mudou: sem `transpilePackages`.

**Método**: uma página temporária `/prova-geometria`, com um componente de cliente que, depois da montagem, passava a casa de referência por `JSON.parse(JSON.stringify(...))`, chamava `validateProject` e
`analyzeProject` e escrevia o resultado na tela. Em seguida: `turbo build --filter=web`, `pnpm start` e abertura da página no Chrome por DevTools.

**Resultado** (2026-12-13):

| Verificação                                | Resultado                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Build de produção (Turbopack, Next 16.5.1) | Aprovado, com TypeScript, sem configuração extra                                                 |
| Execução no navegador                      | `ok rooms=5 bodies=8 issues=0 usable=59620000 expected=59620000`                                 |
| Área útil contra o valor feito à mão       | Igual: 59.620.000 mm² (59,62 m²)                                                                 |
| Exceções e mensagens no console            | Nenhuma                                                                                          |
| CSP da resposta                            | A de produção, com nonce e `strict-dynamic`, **sem** `unsafe-eval`                               |
| Violações de CSP                           | Nenhuma: o Zod do Geometry Core já roda sem geração de código                                    |
| Requisições                                | 15, todas para `localhost:3000` (documento, CSS, fonte, scripts e ícone). Nenhuma origem externa |

A página temporária foi removida depois da prova. O servidor foi encerrado, e a porta 3000 ficou livre.

## Tratamento de falhas reutilizável (T013 a T015, D-12, R-12)

| Antes (`apps/web/features/diagnostic/scene/`)      | Depois                                                         | Mudança                                                                  |
| -------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `webgl-support.ts`                                 | `apps/web/lib/webgl-support.ts`                                | Só o lugar                                                               |
| `scene-fallback.tsx`                               | `apps/web/components/scene/scene-fallback.tsx`                 | O texto virou a propriedade `message`                                    |
| `scene-error-boundary.tsx`                         | `apps/web/components/scene/scene-error-boundary.tsx`           | Recebe `fallbackMessage`                                                 |
| `ContextLossWatcher`, dentro de `diagnostic-scene` | `apps/web/components/scene/context-loss-watcher.tsx`           | Arquivo próprio, com o tipo `ContextLossHandlers`                        |
| `scene-slot.tsx`                                   | `apps/web/components/scene/scene-slot.tsx`                     | Recebe `loadScene` e `unsupportedMessage`                                |
| —                                                  | `apps/web/features/diagnostic/scene/diagnostic-scene-slot.tsx` | Novo: passa a cena de diagnóstico e o texto atual ao lugar compartilhado |

- `app/page.tsx` continua Server Component e usa `DiagnosticSceneSlot`, porque uma função (`loadScene`) não pode passar do servidor para o cliente.
- O código 3D continua num chunk à parte: o `import()` fica no carregador da feature, e `dynamic(..., { ssr: false })` só roda depois da detecção de WebGL 2.
- A importação segue `app → features → components → lib`: `components/scene/` não importa nenhuma feature.
- Os textos de carregamento, interrupção e "Tentar novamente" continuam fixos no lugar compartilhado. Só o texto da alternativa visual muda por página.
- `docs/architecture.md`: a linha da tabela de fronteiras cliente/servidor passou a citar os novos caminhos. A atualização completa é da T029.

## Verificações (2026-12-13)

| Comando                                          | Resultado                                                    |
| ------------------------------------------------ | ------------------------------------------------------------ |
| `pnpm format:check`                              | Aprovado                                                     |
| `turbo lint check-types test build --filter=web` | 8 tarefas aprovadas, sem aviso. 69 testes unitários do `web` |
| `pnpm test:e2e`                                  | **38 aprovados**, com `apps/web/e2e/` sem nenhuma mudança    |

## Pacote `@repo/renderer` (T016 a T021, parte 1c)

**Estrutura** (D-01, R-01, ADR-0007):

- `packages/renderer/package.json`: privado, `exports` por subcaminho, sem `index.ts`: `/coordinates`, `/fixtures`, `/limits` e `/open-project`. Os demais entram com as etapas seguintes.
- Dependências: `@repo/geometry` (workspace), `three` 0.187.0 e, para tipos, `@types/three` 0.187.0, as mesmas versões do app. O `pnpm-lock.yaml` só ganhou o bloco do novo pacote, **sem nenhum pacote novo** no repositório (R-15, SEC-010).
- `tsconfig.json` como o do Geometry Core: o código em `src` é conferido sem tipos do navegador nem do Node (`tsc -p src`).
- `vitest.config.ts` no ambiente `node`, sem navegador nem GPU (FR-005).

**Barreiras** (T017, FR-001, SC-001): `packages/config/eslint/renderer.js`, exposto como `@repo/config/eslint/renderer`. A lista é de permissão: em `src`, só módulos da própria pasta, `./mesh/`, `@repo/geometry/<subcaminho>` e `three`.
Reprova também import dinâmico, `Date`, `Math.random`, ciclos e as globais do navegador, do Node e o `console` (SEC-008). `packages/renderer/tests/boundaries.test.ts` prova com amostras:

| Prova                                                                                                       | Resultado |
| ----------------------------------------------------------------------------------------------------------- | --------- |
| Lint reprova React, R3F, Drei, Zustand, `node:fs`, caminho interno do Geometry Core e arquivo fora de `src` | Aprovado  |
| Lint reprova pasta desconhecida, import dinâmico, ciclo, `Math.random`, `Date`, `window`, `console`, `eval` | Aprovado  |
| Lint aceita módulo próprio, `@repo/geometry/primitives`, `three` e `./mesh/`                                | Aprovado  |
| Tipos não conhecem `console`, `window`, `document`, `process` nem `fetch`                                   | Aprovado  |
| O lint do Geometry Core reprova importar `@repo/renderer`                                                   | Aprovado  |
| `packages/geometry` não declara nem cita `@repo/renderer` em `src`, `tests` e `bench`                       | Aprovado  |

**V3** (manual, 2026-12-13): `import { useState } from "react"` em `packages/renderer/src/v3-probe.ts` e `import … from "@repo/renderer/limits"` em `packages/geometry/src/math/v3-probe.ts`. Os dois reprovados por
`no-restricted-imports`. Os dois arquivos foram apagados em seguida, e `git status` confirmou `packages/geometry` sem mudança.

**Limites** (T018, SEC-002): `src/limits.ts` com as oito constantes de `data-model.md § Constantes`, cada uma com unidade e motivo. O teste confere os valores, a histerese da ocultação (0,10 > 0, cerca de 5,74°)
e que os limites do Geometry Core usados na estimativa da R-08 continuam 200 paredes, 200 aberturas e 50 ambientes.

**Fixtures gráficas** (T019, FR-171): `src/fixtures.ts` com `crossingWalls` (M), `lowHostTallBranch` e `tallHostLowBranch` (N), `raisedWall` (O), `unconfirmedRoom` (P) e `stackedOpenings` (Q). Os valores
esperados foram copiados de `contracts/fixtures.md`, sem nenhuma conta nova. As seis são aceitas por `validateProject` depois de passar por JSON, e P difere da Fixture A só na confirmação da espessura leste.

**`openProject`** (T020 e T021, FR-010 a FR-014, SEC-001): os testes foram escritos antes e falharam por falta do módulo. A situação vem só de `validateProject` e `validateDraft`:

| Situação      | Regra                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `ready`       | `validateProject` aceitou. Traz a cópia validada, a análise e os três campos independentes                                           |
| `draft`       | `validateProject` recusou e `validateDraft` aceitou                                                                                  |
| `incomplete`  | `validateProject` devolveu `incomplete`                                                                                              |
| `unsupported` | Todos os erros são da categoria `unsupported` e a lista **não** foi cortada. Com a lista cortada não há como saber, e fica `invalid` |
| `invalid`     | Qualquer outro caso, com `issues` e `truncated`                                                                                      |

`hasUnconfirmed` lê o `status` declarado em cada medida de parede, abertura e limite virtual e em cada cota. `hasInconsistency` procura `dimension.divergent` ou `dimension.conflict` nas `issues` da análise. Nenhuma
conta geométrica no renderer.

Casos cobertos (57 testes): A e F prontas. Medida desconhecida: `incomplete`. As 20 entradas da Fixture G que são projetos, inclusive o `NaN` em memória e o texto com `1e999`, com a situação tirada da categoria do
erro esperado no contrato: 2 `unsupported` e 18 `invalid`. Não suportado misturado com outro erro: `invalid`. Lista cortada em 100 com `truncated`. Referência inexistente. Nulo, texto, número, lista e objeto vazio.
L e rascunho sem problemas: `draft`. Rascunho malformado. Marca falsa: parede impossível, objeto que imita a situação `ready` e campo a mais. Projeto vazio (EC-01) e só com paredes (EC-02). P, I, conflito de
cotas, os dois avisos juntos, cota divergente não confirmada (só `hasUnconfirmed`), cada medida não confirmada. Sem inconsistência, `hasUnconfirmed` é o contrário de `dimensionallyConfirmed` em A, F, P e numa
cota não confirmada. Entrada congelada não muda, a cópia devolvida é outra, e o resultado é determinístico.

## Encerramento da etapa 003.1 (T022)

| Verificação                                               | Resultado                                                                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| V1: `pnpm format:check`                                   | Aprovado                                                                                                      |
| V1: `turbo lint lint:root check-types test build --force` | 13 tarefas aprovadas, sem aviso. Testes: `@repo/geometry` 1.060, `@repo/renderer` 91, `web` 69                |
| V3                                                        | Aprovado, como descrito acima                                                                                 |
| V5: `pnpm test:e2e`                                       | **38 aprovados**. `apps/web/e2e/` sem mudança nesta etapa                                                     |
| V13: `pnpm run audit`                                     | "No known vulnerabilities found"                                                                              |
| V13: `pnpm licenses:check`                                | Aprovado: 355 pacotes permitidos e 5 sinalizados para revisão (MPL-2.0 e LGPL, já previstos no `SECURITY.md`) |
| Testes da SPEC-001 e da SPEC-002                          | Nenhum arquivo alterado. 1.060 testes do Geometry Core aprovados                                              |

**Critérios da 003.1** em `delivery-stages.md`: diagnóstico sem mudança nos testes (V5) e todas as situações do FR-010 (tabela acima). Controles: SEC-001 (`openProject` aceita `unknown` e sempre valida), SEC-005
(nenhum texto do projeto é interpretado: o pacote não monta código nem endereço), SEC-006 (sem mudança de CSP), Fixtures G e L, V3.

**Não executado nesta etapa**: verificação de design, porque nada visual mudou.
