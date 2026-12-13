# Evidência: etapa 002.7

**Status**: parte 7a (T080 a T087) concluída, ainda sem commit. A parte 7b (T088 a T095) não começou. Executado em 2026-12-12, com Node.js
26.15.0 e pnpm 11.29.1, em macOS.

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
- **Medida desconhecida**: as regras passaram a reconhecê-la, com `measurement.unknown` no lugar de um cálculo. `analyzeProject` continua só
  para projetos. Aceitar rascunhos é da parte 7b (T094).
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
