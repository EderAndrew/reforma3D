# Quickstart: como validar a SPEC-002

Roteiro executado por inteiro em 2026-12-13, com o resultado na [etapa 9](validation/stage-9.md). Formas e valores estão nos
[contratos](contracts/) e no [modelo de dados](data-model.md).

## Pré-requisitos

Node.js 26 (`.nvmrc`), pnpm 11.29.1 e `pnpm install` na raiz. Não é preciso navegador, exceto em V8 e V11.

## Roteiro

| #   | O que prova          | Como                                                                                                              | Esperado                                                                                                                                        | PR       |
| --- | -------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| V1  | Pacote integrado     | `pnpm format:check && pnpm lint && pnpm check-types && pnpm test && pnpm build`                                   | Tudo aprovado. `@repo/geometry` aparece em `lint`, `check-types` e `test`. O `build` só precisa continuar aprovado, pois o pacote não tem build | 1        |
| V2  | Matemática correta   | `pnpm --filter @repo/geometry test`                                                                               | Conversões, primitivas, relações e propriedades aprovadas                                                                                       | 1        |
| V3  | Domínio isolado      | Acrescentar, sem commit, um import de `react` e um ciclo entre dois arquivos. Rodar o lint e desfazer             | O lint reprova os dois                                                                                                                          | 1        |
| V4  | Residência calculada | Testes das fixtures A a E, H, J e K                                                                               | Valores da spec, até 0,001 m e 0,001 m²                                                                                                         | 2        |
| V5  | Cotas e confirmação  | Testes da fixture I e dos limites de 1 cm                                                                         | +0,05 m divergente. 0,010 m aceito. 0,011 m divergente                                                                                          | 3        |
| V6  | Dados não confiáveis | Testes das fixtures G e L e de entrada hostil                                                                     | Códigos de [fixtures.md](contracts/fixtures.md). Rascunho sem perda                                                                             | 3        |
| V7  | Casa de referência   | Teste da fixture F, só com os subcaminhos públicos                                                                | Tabela de [fixtures.md](contracts/fixtures.md). Ida e volta equivalente                                                                         | 3        |
| V8  | Nada quebrou         | `pnpm test:e2e`, com a porta 3000 livre                                                                           | Testes da SPEC-001 aprovados, sem alteração                                                                                                     | 1, 2 e 3 |
| V9  | Dependências         | `pnpm run audit && pnpm licenses:check`                                                                           | Sem vulnerabilidade alta ou crítica e sem licença proibida                                                                                      | 1 e 3    |
| V10 | Desempenho           | `pnpm --filter @repo/geometry bench`                                                                              | Medianas da Fixture F e do projeto no limite, com máquina e método. Sem meta prometida                                                          | 2 e 3    |
| V11 | Igual no navegador   | Empacotar a Fixture F em pasta temporária, fora do repositório, servir com a CSP de produção e abrir no navegador | Mesmos resultados do V7, sem erro de CSP no console                                                                                             | 3        |

## Conferência manual

1. Refazer a conta de dois ambientes da [Fixture F](contracts/fixtures.md), sem usar o código.
2. Conferir que nenhum valor esperado foi alterado depois da implementação: `git log -p` em `contracts/fixtures.md`.
3. Ler a documentação do pacote e criar a Fixture A só com ela.

## Evidência

Cada etapa registra comandos, saídas e casos em `validation/stage-N.md`. Um item não executado fica marcado como não
executado.
