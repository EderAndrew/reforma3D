# Evidência: etapa 002.1

**Status**: T001 a T022 concluídas. O merge do PR 1 depende do responsável. Tudo foi executado em 2026-12-12, com Node.js 26.15.0 e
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

## T011 a T017 — Conversões, primitivas e relações

Os testes foram escritos antes e falharam por falta dos módulos. Ao final, o pacote tem **128 de 128** aprovados, 95 a
mais que na Phase 2.

| Caso                                                                      | Onde                 | Resultado                                            |
| ------------------------------------------------------------------------- | -------------------- | ---------------------------------------------------- |
| 2,70 m = 270 cm = 2700 mm, ida e volta até 300 m (SC-004)                 | `units.test.ts`      | Erro menor que 10⁻⁶ mm                               |
| EC-01 a EC-05, EC-17 e EC-18                                              | `primitives.test.ts` | Aprovados                                            |
| Polígonos das Fixtures C e D, com 16 e 24 m², 18 e 20 m                   | `primitives.test.ts` | Exatos                                               |
| EC-06 a EC-08, e o erro binário em exatos 1 mm (EC-09, só nas relações)   | `relations.test.ts`  | Aprovados                                            |
| Sete relações entre segmentos, em seis ordens e sentidos                  | `relations.test.ts`  | Idênticas                                            |
| Propriedades com semente fixa: 500 casos cada, e 5.000 pares de segmentos | `properties.test.ts` | Aprovadas, com as sete relações presentes na amostra |

**Regras quebradas de propósito**: nove. Sete foram percebidas de início. Duas escaparam, a precisão da área longe da
origem e a folga de cálculo em 1 mm. Os testes foram reforçados e passaram a reprovar as duas. Os arquivos foram
restaurados.

**Decisões tomadas na implementação**, registradas nos contratos e na R-03:

- **Tolerância nova, `MIN_SHARED_STRETCH_MM` (10 mm)**. Só com 0,001 rad, a sobreposição de paredes curtas com pontas
  arredondadas pareceria um toque. Em 200.000 cantos aleatórios de 15° a 165°, com pontas passando até 1 mm, nenhum foi
  lido como sobreposição.
- **Subcaminho `/shapes`**, só com tipos, para as primitivas e as relações não importarem uma à outra.
- **`boundsOf`**, para os limites espaciais da FR-030.

**Medição exploratória** da área com 1.000 vértices, o máximo: mediana de 15 ms em um círculo e de 46 ms em uma estrela,
em uma só máquina. Não é promessa de desempenho (SEC-008).

## T018 a T020 — Documentação

README do pacote, `docs/architecture.md` e `SECURITY.md` atualizados. O exemplo do README foi executado pelos subcaminhos
públicos e devolveu 20 m². O `CLAUDE.md` também deixou de dizer que não há código.

## T021 — Roteiro da etapa 002.1

| #   | Resultado                                                                                       |
| --- | ----------------------------------------------------------------------------------------------- |
| V1  | `format:check`, `lint`, `check-types`, `test` (128 no pacote e 69 em `web`) e `build` aprovados |
| V2  | 128 de 128                                                                                      |
| V3  | Com um import de `react` e um ciclo temporários, o lint reprovou os dois. Arquivos removidos    |
| V8  | `pnpm test:e2e`: 38 de 38, sem alteração nos testes                                             |
| V9  | Nenhuma vulnerabilidade conhecida. Licenças aprovadas                                           |

**Revisão de segurança do PR**: nenhum uso de `console`, `eval`, `Function`, rede ou `process` em `src`. Entradas são
conferidas antes dos cálculos, e a quantidade de vértices, antes das comparações. Os erros não trazem stack. `apps/`,
`turbo.json` e a CI não mudaram.

**Não executado**: a execução em navegador (NFR-002), prevista para a T101.

## T022 — PR 1

[PR #6](https://github.com/EderAndrew/reforma3D/pull/6), aberto em 2026-12-12 com autorização do responsável, que também
aprovou a tolerância `MIN_SHARED_STRETCH_MM`. No commit `18b247b`, `quality`, `e2e` e `security` passaram
([execução](https://github.com/EderAndrew/reforma3D/actions/runs/49040208252)).
