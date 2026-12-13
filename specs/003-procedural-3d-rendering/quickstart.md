# Quickstart: validação da SPEC-003

Roteiro para comprovar a entrega. Detalhes nos [contratos](contracts/) e no [modelo de dados](data-model.md). O resultado de cada item está em [`validation/stage-9.md`](validation/stage-9.md).

**Pré-requisitos**: Node 26 (`nvm use`), `pnpm install`, porta 3000 livre e um navegador com GPU para V6 a V9.

| #   | O que fazer                                                                       | Resultado esperado                                                                                                                        | Etapa         |
| --- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| V1  | `pnpm format:check`, `lint`, `check-types`, `test`, `build`                       | Tudo aprovado, sem avisos. Testes anteriores preservados                                                                                  | Todas         |
| V2  | `pnpm --filter @repo/geometry test` e `bench`                                     | Testes anteriores e os da extensão aprovados. Análise no limite até 25% mais lenta                                                        | 003.0 (PR 0)  |
| V3  | Importar `react` em `packages/renderer` e `@repo/renderer` em `packages/geometry` | O lint reprova os dois. Desfazer                                                                                                          | 003.1         |
| V4  | `pnpm --filter @repo/renderer test`                                               | Valores de [fixtures.md](contracts/fixtures.md), entre eles 15,1065 m³ na Fixture F, sem navegador nem GPU                                | 003.2 a 003.5 |
| V5  | `pnpm test:e2e`                                                                   | Diagnóstico sem alteração e página de visualização aprovada, com zero violação de CSP e zero origem externa                               | 003.1, 003.8  |
| V6  | Abrir `/visualizacao`                                                             | A casa aparece inteira, com a paleta da R-07. A partir da 003.7, com `south` e `east` ocultas e parte do piso dos cinco ambientes visível | 003.6 a 003.8 |
| V7  | Dar uma volta completa, desligar a ocultação, trocar de modo e restaurar          | Nenhuma parede pisca. Desligada, nenhuma some. Restaurar volta ao início de cada modo                                                     | 003.7         |
| V8  | Repetir V6 e V7 só com o teclado                                                  | Todas as ações possíveis, com foco visível                                                                                                | 003.7, 003.8  |
| V9  | Em "Verificação", abrir I, P, as 20 entradas de projeto da G, L e o projeto vazio | Textos do [contrato da página](contracts/ui-visualization.md). Nas que falham, nenhuma casa na tela                                       | 003.8         |
| V10 | Trocar de projeto 10 vezes e sair e voltar 10 vezes                               | Mesma quantidade de geometrias, materiais e contextos do primeiro ciclo                                                                   | 003.8, 003.9  |
| V11 | Medir a Fixture F, o projeto no limite e entradas hostis                          | Análise, geração, bloqueio da thread, primeiro desenho, reconstrução e memória, com os dados do FR-152, comparados com as metas da R-08   | 003.5, 003.9  |
| V12 | Conferir em Chrome, Edge, Firefox e Safari                                        | Uma evidência por navegador. Sem acesso a um deles, consta como não verificado                                                            | 003.9         |
| V13 | `pnpm run audit` e `pnpm licenses:check`                                          | Aprovados                                                                                                                                 | Todas         |
| V14 | Pedir a uma pessoa de fora que descreva a casa vendo só a visualização            | Identifica os cinco ambientes, a integração e a entrada (SC-026). Sem pessoa disponível, fica pendente                                    | 003.9         |
