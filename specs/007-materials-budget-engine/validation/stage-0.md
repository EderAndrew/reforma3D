# Evidência da etapa 007.0 — domínio (PR 1)

**Data**: 2026-12-29 · **Branch**: `007-materials-budget-engine` · **Tarefas**: T001 a T025

## O que a etapa entrega

`@repo/materials-budget`: formato do orçamento e conferência, números digitados, conta exata, área dos trechos, tinta, consolidação por material, categoria e lugar, pendências. Barreiras de importação, ADR-0014 e README. Nada visível: nenhuma tela ou outro pacote usa o pacote ainda.

O código das Phases 1 a 4 chegou a `main` pelas PRs #90, #91 e #92. Este fechamento (T023 a T025) traz o contrato público, o exemplo do README, o README, os benchmarks e a documentação.

## Portões

Na raiz, com Node 26.15.0, em 2026-12-29. Parte das tarefas veio do cache do Turborepo (entrada igual).

| Comando               | Resultado                                                     |
| --------------------- | ------------------------------------------------------------- |
| `pnpm format:check`   | passou                                                        |
| `pnpm lint`           | passou                                                        |
| `pnpm check-types`    | passou                                                        |
| `pnpm test`           | passou; 225 testes em `@repo/materials-budget`                |
| `pnpm build`          | passou                                                        |
| `pnpm run audit`      | passou: 2 vulnerabilidades moderadas, abaixo do limite `high` |
| `pnpm licenses:check` | passou                                                        |

## Critérios do PR 1

| Critério ([delivery-stages.md](../delivery-stages.md)) | Onde                                                                       |
| ------------------------------------------------------ | -------------------------------------------------------------------------- |
| Fixtures e propriedades passam                         | `src/*.test.ts` e `tests/properties.test.ts`                               |
| 10.000 combinações iguais à conta exata (SC-003)       | `tests/properties.test.ts`                                                 |
| Barreiras reprovam as amostras                         | `tests/boundaries.test.ts`, 24 testes                                      |
| K1 e K2 medidos com tinta                              | [performance.md](performance.md): p95 de 0,07 ms e 2,95 ms; K3, de 2,32 ms |

Nenhum valor esperado das fixtures foi mudado para acompanhar o código.

## O que difere do contrato e do plano

- O status `not-yet` e o motivo de pendência de mesmo nome não estão no [data-model.md](../data-model.md). Marcam um tipo ainda não calculado, para não passar por custo zero.
- O resultado ainda não tem `objects`, `withoutMaterial` nem `notBuyingCount` do [contrato](../contracts/materials-budget-api.md). Chegam com as fases seguintes.
- O teste da soma máxima exata (SEC-006) ficou em `src/consolidate.test.ts`, e não em `tests/properties.test.ts`, como a T021 dizia.
- `tests/readme.test.ts` foi criado além do que a T023 pedia: confere que o código do README é o arquivo testado.
- As casas K2 e K3 do benchmark são cópia das da SPEC-006, porque o pacote não pode importar `@repo/spatial-validation`.

## O que não foi conferido

- E2E não rodou localmente: o app não usa o pacote. A CI roda o E2E na PR.
- Sem mudança visual, as três verificações de design não se aplicam.
- K3 aplica só 8 trechos, porque a grade não declara ambientes. K2 não chega às 3.000 aplicações do limite.
- Pisos e objetos do K1 ainda não são calculados.
