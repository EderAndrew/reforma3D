# Evidência: etapa 002.1

**Status**: em andamento. As Phases 1 e 2 (T001 a T010) foram executadas em 2026-12-12, com Node.js 26.15.0 e
pnpm 11.29.1, em macOS.

## T001 — Dependências novas

As duas são só de desenvolvimento e não chegam ao produto.

| Critério              | `eslint-plugin-import-x` 4.18.1                  | `fast-check` 4.11.0              |
| --------------------- | ------------------------------------------------ | -------------------------------- |
| Necessidade           | Detectar ciclos de importação                    | Testes por propriedades (FR-142) |
| Onde                  | `@repo/config`                                   | `@repo/geometry`                 |
| Licença               | MIT                                              | MIT                              |
| Publicação            | 2026-11-09, 33 dias antes                        | 2026-11-21, 21 dias antes        |
| Procedência           | Assinada (SLSA)                                  | Assinada (SLSA)                  |
| Compatibilidade       | ESLint 10 e `@typescript-eslint/utils` 8 aceitos | Sem peer dependencies            |
| Tamanho descompactado | 1,4 MB, mais o binário nativo do `unrs-resolver` | 1,5 MB, mais `pure-rand`         |

A versão 4.19.0 do plugin também passava no prazo de 7 dias, com 8, mas a 4.18.1 tem mais tempo de uso. As 4.19.1, 4.20.0
e 4.20.1 saíram nos três dias anteriores e foram descartadas.

## T002 a T004 — Pacote e barreiras

- As regras de importação são uma **lista de permissão**. O que não está nela reprova, inclusive uma pasta nova em `src`.
- `import()` dinâmico, `Date`, `globalThis` e `Math.random` também reprovam.
- `exports` está vazio: cada subcaminho entra junto com o arquivo que ele expõe.
- O `fast-check` e o `zod` já estão instalados e serão usados a partir da T014 e da T024.

**Descoberta**: importar o Vitest traz os tipos do Node para todo o projeto TypeScript. Por isso, quando houver código em
`src`, ele terá um `tsconfig` próprio, sem os testes. A T009 foi atualizada para isso.

## T005 — As barreiras funcionam

`pnpm --filter @repo/geometry test`: **19 de 19** testes aprovados. As amostras erradas ficam em
`packages/geometry/tests/samples` e usam a mesma configuração do código real.

Cada barreira foi removida por vez, para confirmar que o teste percebe. Depois, os arquivos foram restaurados.

| Barreira removida          | Resultado           |
| -------------------------- | ------------------- |
| Detecção de ciclos         | 2 testes reprovados |
| Ordem das camadas          | 1 teste reprovado   |
| Restrição do Zod           | 1 teste reprovado   |
| Proibição de `Math.random` | 1 teste reprovado   |
| Tipos sem DOM              | 1 teste reprovado   |

## T006 — Comandos da raiz

| Comando               | Resultado                                   |
| --------------------- | ------------------------------------------- |
| `pnpm format:check`   | Aprovado                                    |
| `pnpm lint`           | Aprovado, 4 tarefas, com `@repo/geometry`   |
| `pnpm check-types`    | Aprovado, 3 tarefas, com `@repo/geometry`   |
| `pnpm test`           | Aprovado: 19 testes no pacote e 69 em `web` |
| `pnpm build`          | Aprovado. O pacote não tem build            |
| `pnpm run audit`      | Nenhuma vulnerabilidade conhecida           |
| `pnpm licenses:check` | Aprovado                                    |

`turbo.json` e `.github/workflows/ci.yml` não mudaram. Alterar `@repo/config` invalida o cache de lint, tipos e testes do
pacote, conferido com `turbo run --dry`.

**Não executado nesta fase**: `pnpm test:e2e` e a CI. Estão previstos para a T021 e a T022.

## T007 a T010 — Erros, limites e tolerâncias

Os testes foram escritos antes e falharam por falta dos módulos. Depois da implementação, `pnpm --filter @repo/geometry test`
aprovou **33 de 33**: 19 das barreiras, 12 de `issues.test.ts` e 2 de `limits.test.ts`.

- Códigos, categorias e valores dos limites foram copiados à mão dos contratos para os testes.
- A ordem dos erros ganhou desempate por campo e detalhes, e a posição de `limit` e `unsupported` foi definida. As duas
  regras estão em `contracts/errors.md`.
- O código de `src` tem um `tsconfig` próprio. Um arquivo temporário que usava `process` e `console` foi reprovado pelo
  `check-types`.

Cada regra abaixo foi quebrada de propósito, e os testes reprovaram. Depois, os arquivos foram restaurados.

| Alteração                                | Testes reprovados |
| ---------------------------------------- | ----------------- |
| Corte de texto em 64 caracteres removido | 2                 |
| `truncated` verdadeiro já com 100 erros  | 1                 |
| Desempate por campo removido             | 2                 |
| Ordem de duas categorias trocada         | 2                 |
| Limite de paredes alterado para 201      | 1                 |

Os comandos da raiz foram repetidos ao fim da Phase 2: `format:check`, `lint`, `check-types`, `test` (33 no pacote e 69 em
`web`) e `build` aprovados.
