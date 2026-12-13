# Evidência: etapa 002.6

**Status**: T071 a T079 concluídas, no commit `6fde408`. Primeira etapa do PR 3, que só é aberto no fim da 002.9. Executado em 2026-12-12,
com Node.js 26.15.0 e pnpm 11.29.1, em macOS.

Os testes foram escritos antes e falharam por falta das cotas: 105 falhas nos do schema e 71 nos demais. Ao final, o pacote tem
**631 de 631** aprovados, 100 a mais que no fim da etapa 002.5. Nenhum valor esperado das fixtures mudou. Dois testes anteriores que
comparam o resultado inteiro ganharam os campos novos: o do projeto vazio, em `analyze.test.ts`, e o do comprimento do limite virtual,
em `virtual-boundaries.test.ts`.

| Arquivo                                | Testes | Cobre                                                                         |
| -------------------------------------- | ------ | ----------------------------------------------------------------------------- |
| `src/measurement/dimensions.test.ts`   | 50     | Fixture I, limite de 1 cm, EC-43 a EC-48, EC-58, EC-60, EC-61, limite e ordem |
| `src/measurement/confirmation.test.ts` | 24     | Tabela de confirmação do `data-model.md`, EC-59 e ausência de propagação      |
| `src/project/schema.test.ts`           | +23    | Campos, origem, estado, quantidade e identificadores das cotas                |
| `src/project/reverse-wall.test.ts`     | +2     | Troca dos lados das cotas (EC-14, EC-47)                                      |
| `src/measurement/properties.test.ts`   | +1     | Quatro cotas em 500 plantas giradas e deslocadas, semente 5                   |

## V5: cotas e confirmação

| Caso                                                    | Esperado, feito à mão                             | Resultado |
| ------------------------------------------------------- | ------------------------------------------------- | --------- |
| Fixture I, largura declarada de 4,00 m                  | Calculada 4,00 m, divergência 0, confirmada       | Igual     |
| Fixture I, comprimento declarado de 5,05 m              | Calculado 5,00 m, +0,05 m, divergente             | Igual     |
| Fixture I, geometria                                    | Área 20,00 m² e uma inconsistência, a dimensional | Igual     |
| Diferenças de 0,003 e 0,010 m, com os dois sinais       | Dentro da tolerância                              | Igual     |
| Diferença de 0,011 m, com os dois sinais                | Divergente, com a diferença informada             | Igual     |
| 0,010 m com eixos sem valor binário exato               | Dentro da tolerância                              | Igual     |
| Fixtures B, C e J, seis pares de faces, nas duas ordens | 3,00, 2,50, 4,00, 2,00, 3,00 e 2,45 m             | Igual     |
| Parede `shared` movida 40 mm                            | −0,04 e +0,04 m, com as declaradas iguais         | Igual     |
| 3.992 e 4.008 mm confirmadas, sobre 4.000 (EC-59)       | Nenhuma diverge, há conflito, e nada confirmado   | Igual     |
| Cota confirmada sobre paredes não confirmadas           | Só a distância dela é confirmada                  | Igual     |

## Verificação além dos testes

- **Regras quebradas de propósito**: 32. Na primeira rodada, oito escaparam e viraram testes novos ou mais fortes. Na última, todas são
  percebidas.
- **Custo**: 300 cotas sobre as mesmas faces, o pior caso das comparações entre elas, acrescentam cerca de 2 ms à Fixture A em um Apple M4.
  É uma conferência avulsa. A medição do projeto no limite com cotas é da etapa 002.9.

## Decisões tomadas na implementação

- **Voltadas uma para a outra**: as faces têm normais opostas, e a distância entre elas fica do lado livre. Não é exigido que uma esteja
  exatamente diante da outra: em um ambiente recortado, a distância entre as duas retas continua única.
- **Mesmo ambiente**: vale o ambiente declarado, e não o espaço físico. Cota entre sala e cozinha separadas por limite virtual é recusada,
  com `no-shared-room`.
- **Conflito**: `conflictingIds` informa qualquer diferença acima de 1 cm, e só cotas confirmadas geram `dimension.conflict`. Segue a mesma
  lógica do EC-44. Uma não confirmada também não tira a confirmação da distância (FR-092).
- **Parede ou ambiente com erro**: a cota herda as causas, sem erro novo. Um erro próprio dela, como valor negativo, é informado junto.
- **Abertura não confirmada**: tira a confirmação da área líquida de todas as faces da parede. A posição dela poderia mudar de trecho.
- **Total e limites espaciais**: sem campo de confirmação. O total é confirmado quando todos os ambientes são.
- **Projeto vazio**: `dimensionallyConfirmed` é `true`, porque não há entrada por confirmar.

## Segurança

- Limite de 300 cotas no schema e na análise, conferido antes das comparações.
- Nenhuma correção automática: um teste compara a análise com e sem cotas, e outro confere que a entrada não muda (FR-099).
- Nenhuma dependência nova. `apps/`, `turbo.json`, a CI e o lockfile não mudaram. `SECURITY.md` atualizado.

## Comandos da raiz

`pnpm format:check`, `pnpm lint`, `pnpm check-types`, `pnpm test` (geometry 631 de 631, web 69 de 69), `pnpm build`,
`pnpm licenses:check`, `pnpm run audit` e `pnpm test:e2e` (38 de 38) aprovados, sem vulnerabilidades conhecidas.
