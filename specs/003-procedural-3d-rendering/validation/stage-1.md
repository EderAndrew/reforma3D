# Evidência: etapa 003.1 — Renderer Foundation (PR 1)

**Status**: em andamento. Phase 2 (parte 1a, T012 a T015) concluída em 2026-12-13. Phase 3 não iniciada.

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

Pendências da etapa 003.1: Phase 3, parte 1c (T016 a T022).
