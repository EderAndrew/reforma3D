# Evidência: etapa 002.7

**Status**: concluída. Parte 7a (T080 a T087) no commit `ecc0401`. Parte 7b (T088 a T095) no commit `ffdde65`. Executado em 2026-12-12, com
Node.js 26.15.0 e pnpm 11.29.1, em macOS.

## Parte 7a: validar, gravar e ler projetos

Os testes foram escritos antes e falharam por falta dos módulos. Ao final, o pacote tem **788 de 788** aprovados, 157 a mais que no fim da
etapa 002.6. Nenhum teste anterior e nenhum valor esperado das fixtures mudou.

| Arquivo                                 | Testes | Cobre                                                                        |
| --------------------------------------- | ------ | ---------------------------------------------------------------------------- |
| `src/serialization/input-guard.test.ts` | 54     | EC-32 a EC-34, texto, profundidade, total de valores, _getter_ e quantidades |
| `src/serialization/validate.test.ts`    | 55     | Níveis, versão, erros independentes, sem cascata, `outcome` e lista truncada |
| `src/serialization/serialize.test.ts`   | 22     | Ida e volta, EC-01, EC-09, nenhum dado derivado e marca falsa de projeto     |
| `src/serialization/equivalence.test.ts` | 24     | Ordem de campos e listas, e 12 diferenças reais                              |
| `src/measurement/check.test.ts`         | 2      | Causas de um limite virtual com ponto desconhecido                           |

| Caso                                                   | Resultado                                               |
| ------------------------------------------------------ | ------------------------------------------------------- |
| Fixtures A a E e H a K, gravadas e lidas               | Dados e análise iguais. Gravar de novo dá o mesmo texto |
| Fixture H girada e deslocada, 200 vezes, semente 7     | Equivalente e ainda válida                              |
| Fixture I, com cota divergente                         | Aceita. O JSON não tem medida calculada nem divergência |
| Três problemas em entidades diferentes                 | Informados na mesma execução                            |
| 101 medidas desconhecidas e uma referência inexistente | `invalid` e `truncated`, mesmo com o erro fora da lista |
| `schemaVersion: 2`, com 201 paredes e campo novo       | Só `schema.unsupported_version`                         |
| `NaN` em memória e `1e999` no texto                    | `number.not_finite`                                     |
| Parede `south` encurtada, com `kind: "project"`        | Não é gravada nem lida                                  |

### Verificação além dos testes

- **Regras quebradas de propósito**: 45. Na primeira rodada válida, quatro escaparam e viraram testes novos. Na última, todas são percebidas.
- **Entrada hostil**, em um Apple M4, em conferência avulsa: 49 mil campos inesperados levam cerca de 40 ms, 200 paredes com 240 campos
  errados, 30 ms, e 500 mil níveis de listas, 25 ms. Não é promessa de desempenho (SEC-008).

### Decisões tomadas na implementação

- **Regras em um só lugar**: `measurement/check.ts` reúne o que a análise já fazia. A validação parte do mesmo resultado, sem reescrever
  nenhuma regra do PR 2.
- **Medida desconhecida**: as regras passaram a reconhecê-la, com `measurement.unknown` no lugar de um cálculo. Aceitar rascunhos em
  `analyzeProject` ficou para a parte 7b (T094).
- **Incompleto não esconde outro erro**: os erros próprios dos limites virtuais passaram a ser informados mesmo quando uma parede impede a
  planta. Se só falta a altura de uma parede, o limite horizontal das aberturas ainda é conferido. Uma altura **errada** mantém a regra
  anterior, de não conferir as aberturas dela.
- **Sem cascata**: se falta um ponto de um limite virtual, outro limite com a ponta solta herda a causa, em vez de ser recusado.
- **Versão antes das quantidades**: outra versão pode ter outros limites (EC-31). A ordem em `data-model.md` foi ajustada.
- **Dois ambientes de um limite virtual**: a ordem deles não conta na comparação, como em `from` e `to`. O contrato foi completado.
- **Texto grande demais**: também não é gravado, para nunca existir um arquivo que a leitura recuse.

### Segurança

- Nenhuma dependência nova. `apps/`, `turbo.json`, a CI e o lockfile não mudaram. `SECURITY.md` atualizado.
- Risco residual: um `Proxy` passado a `validateProject` executa código de quem o criou. Não há como detectá-lo, e um texto JSON nunca o gera.

### Comandos da raiz

`pnpm format:check`, `pnpm lint`, `pnpm check-types`, `pnpm test` (geometry 788 de 788, web 69 de 69), `pnpm build`,
`pnpm licenses:check`, `pnpm run audit` e `pnpm test:e2e` (38 de 38) aprovados, sem vulnerabilidades conhecidas.

## Parte 7b: rascunhos

Os testes foram escritos antes e falharam pela falta de cada função. Ao final, o pacote tem **853 de 853** aprovados, 65 a mais que na parte
7a. Nenhum teste anterior e nenhum valor esperado das fixtures mudou.

| Arquivo                                 | Testes novos | Cobre                                                                          |
| --------------------------------------- | ------------ | ------------------------------------------------------------------------------ |
| `src/project/schema.test.ts`            | 9            | Marca, mesma forma do projeto, cotas não positivas e medidas desconhecidas     |
| `src/serialization/draft.test.ts`       | 31           | Fixture L, EC-28, EC-29, EC-56 a EC-58, estrutura mínima, marcas e ida e volta |
| `src/measurement/analyze-draft.test.ts` | 25           | Inconsistências, medidas só onde valem, total parcial, 1.600 junções e acaso   |

### Fixture L

Três blocos fictícios separados, cada um com 4,00 × 5,00 m por dentro. Conta à mão: só `living` não tem problema, com 4,00 × 5,00 =
20,00 m² e 2 × (4,00 + 5,00) = 18,00 m.

| Problema                                      | Erro                    | Efeito                                            |
| --------------------------------------------- | ----------------------- | ------------------------------------------------- |
| `porch` sem a parede norte                    | `room.boundary_open`    | Sem área. A cota dele é preservada, sem distância |
| Pilar isolado em `studio`                     | `room.hole_unsupported` | Sem área                                          |
| Janela até 4.700 mm em uma parede de 4.150 mm | `opening.out_of_bounds` | A abertura fica sem medida                        |
| Porta em `demolished`, que não existe         | `reference.not_found`   | Só a abertura fica sem medida                     |
| Altura desconhecida em `porch-east`           | `measurement.unknown`   | As superfícies da parede ficam sem medida         |

| Caso                                                     | Resultado                                                              |
| -------------------------------------------------------- | ---------------------------------------------------------------------- |
| L gravada e lida                                         | Todas as entidades e valores iguais, e continua rascunho (SC-019)      |
| L com a marca trocada para projeto                       | `invalid`, com os cinco erros da tabela                                |
| Área útil total da L                                     | Parcial: 20,00 m², com `studio` e `porch` de fora                      |
| 500 rascunhos gerados, semente 11                        | Voltam iguais, e nenhum é aceito como projeto                          |
| 1.000 fixtures estragadas ao acaso, semente 13           | Nenhuma exceção nem número não finito. Toda medida que falta tem causa |
| Rascunho completo com a marca trocada e validação pedida | Vira projeto                                                           |

### Verificação além dos testes

- **Regras quebradas de propósito**: 22. Os testes percebem 21. A outra retira um filtro que só estreita o tipo e não muda o comportamento.
- **Falha encontrada pelo teste ao acaso**: uma abertura em parede inexistente escondia as medidas erradas ou desconhecidas dela. Os dois
  problemas agora são informados, em projetos e rascunhos (FR-134).

### Decisões tomadas na implementação

- **Uma só forma**: o schema do rascunho é o do projeto com outra marca, para os dois não divergirem (ADR-0006).
- **Sem um ponto ou a espessura de uma parede, nenhum ambiente é medido**: não há como saber onde ela interfere. É a mesma regra de uma
  espessura errada. Sem a altura ou a base, as áreas úteis continuam.
- **`walls[].referenceLengthMm`** pode ser `null` quando `available` é `false`, e um ponto é desconhecido. Nunca é zero.
- **`analyzeProject` manteve o nome** e aceita `Project` ou `Draft`, como já previa o contrato.

### Segurança

- Nenhuma dependência nova. `apps/`, `turbo.json`, a CI e o lockfile não mudaram. `SECURITY.md` atualizado.
- O rascunho passa pelas mesmas barreiras do projeto, na mesma ordem, e nunca é gravado se a leitura fosse recusá-lo.

### Comandos da raiz

`pnpm format:check`, `pnpm lint`, `pnpm check-types`, `pnpm test` (geometry 853 de 853, web 69 de 69), `pnpm build`,
`pnpm licenses:check`, `pnpm run audit` e `pnpm test:e2e` (38 de 38) aprovados, sem vulnerabilidades conhecidas. O benchmark não foi refeito.
