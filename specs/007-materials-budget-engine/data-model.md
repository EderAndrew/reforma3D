# Data Model: SPEC-007

Tipos em [materials-budget-api.md](contracts/materials-budget-api.md), arquivo em [house-file-v3.md](contracts/house-file-v3.md). Todo número gravado é inteiro (R-02). "Ausente" é o campo que não existe: nunca `null`, zero ou texto vazio.

## House (editor)

| Parte        | Origem              | Gravada |
| ------------ | ------------------- | ------- |
| `project`    | SPEC-002            | Sim     |
| `appearance` | SPEC-004            | Sim     |
| `objects`    | SPEC-005            | Sim     |
| `budget`     | **Nova**            | Sim     |
| `analysis`   | Derivada do projeto | Não     |

Orçamento calculado, pendências e totais são derivados e nunca entram na casa.

## Budget

| Campo          | Conteúdo                       | Ordem                     | Único por                   |
| -------------- | ------------------------------ | ------------------------- | --------------------------- |
| `materials`    | Até 100 materiais              | Número da identidade      | `id`                        |
| `walls`        | Aplicações em trechos          | Trecho, depois tipo       | Trecho e tipo do material   |
| `rooms`        | Aplicações em ambientes        | Ambiente, depois tipo     | Ambiente e tipo do material |
| `links`        | Até 200 ligações de auxiliares | Auxiliar, depois material | O par                       |
| `objectPrices` | Até 200 preços de objetos      | Identidade do objeto      | `objectId`                  |

`walls` e `rooms` somam no máximo 3.000 (A-03).

### Material

| Campo            | Tipos              | Faixa guardada                                         | Na tela                                     |
| ---------------- | ------------------ | ------------------------------------------------------ | ------------------------------------------- |
| `id`             | Todos              | `material-N`, N de 1 a 9999                            | Só para separar homônimos                   |
| `type`           | Todos              | `paint`, `floor`, `covering`, `baseboard`, `auxiliary` | Tinta, Piso, Revestimento, Rodapé, Auxiliar |
| `name`           | Todos              | 1 a 100 caracteres                                     | Texto                                       |
| `note`           | Todos, opcional    | 1 a 200 caracteres                                     | Texto                                       |
| `marginPerMille` | Todos              | 0 a 1.000                                              | 0 a 100%, 1 casa                            |
| `priceCents`     | Todos              | 0 a 99.999.999                                         | R$ 0 a 999.999,99                           |
| `yieldMm2`       | Tinta              | 10.000 a 1.000.000.000                                 | 0,01 a 1.000 m²                             |
| `yieldPer`       | Tinta              | `liter`, `package`                                     | Por litro, por embalagem                    |
| `yieldBasis`     | Tinta              | `coat`, `finished`                                     | Por demão, acabada                          |
| `coats`          | Tinta              | 1 a 10                                                 | Demãos                                      |
| `contentMl`      | Tinta              | 10 a 1.000.000                                         | 0,01 a 1.000 L                              |
| `coverageMm2`    | Piso, revestimento | 10.000 a 1.000.000.000                                 | 0,01 a 1.000 m² por caixa                   |
| `pieceMm`        | Rodapé             | 10 a 100.000                                           | 0,01 a 100 m                                |
| `gramsPerM2`     | Auxiliar           | 1 a 1.000.000                                          | 0,001 a 1.000 kg/m²                         |
| `contentG`       | Auxiliar           | 10 a 1.000.000                                         | 0,01 a 1.000 kg                             |

Só `id`, `type` e `name` são obrigatórios. `yieldMm2` e `coverageMm2` são múltiplos de 1.000 (3 casas de m²).

**Falta para a quantidade**: tinta: `yieldMm2`, `yieldPer`, `yieldBasis`, `marginPerMille`; mais `coats` se por demão e `contentMl` se por litro. Piso e revestimento: `coverageMm2`, `marginPerMille`. Rodapé: `pieceMm`, `marginPerMille`. Auxiliar: `gramsPerM2`, `contentG`, `marginPerMille`. **Falta para o custo**: `priceCents`.

Trocar "por demão" por "acabada" mantém `coats` guardado, sem uso nem pergunta, para voltar atrás não perder o que foi digitado.

### WallApplication

`wallId`, `side`, `roomId` (`null` é o lado de fora), `materialId` e, só em revestimento, `areaMm2` opcional: 10.000 a 10.000.000.000, múltiplo de 10.000 (2 casas de m²). Ausente é o trecho inteiro. O material é tinta ou revestimento.

### RoomApplication

`roomId`, `materialId`. O material é piso ou rodapé.

### AuxiliaryLink

`auxiliaryId` (auxiliar), `materialId` (piso ou revestimento). Por isso não há ciclo.

### ObjectPrice

`objectId`, `priceCents` opcional, `needsReview: true` opcional, `notBuying: true` opcional. Ao menos `priceCents` ou `notBuying`. `needsReview` exige `priceCents`. Um objeto sem item não tem preço informado.

## Ciclo do preço de um objeto

| De         | Ação                                                                             | Para                                                   |
| ---------- | -------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Sem preço  | Informar                                                                         | Com preço                                              |
| Com preço  | Medida **realmente** diferente, ou medidas do catálogo restauradas com diferença | Com preço, a conferir                                  |
| A conferir | Confirmar o preço ou informar outro                                              | Com preço                                              |
| Com preço  | Retirar o preço                                                                  | Sem preço (sem item, se não há marca)                  |
| Qualquer   | "Não vou comprar", ligar e desligar                                              | O preço é guardado e fica fora da soma enquanto ligado |
| Qualquer   | Duplicar                                                                         | A cópia recebe tudo igual                              |
| Qualquer   | Remover o objeto                                                                 | O item sai no mesmo passo                              |

## Resultado (derivado)

| Situação do material | Quando                             | Quantidade                     | Custo no total |
| -------------------- | ---------------------------------- | ------------------------------ | -------------- |
| `unused`             | Sem aplicação nem ligação          | Não                            | Não            |
| `missing`            | Falta parâmetro da quantidade      | Não                            | Não            |
| `partial`            | Alguma base não pôde ser calculada | Só o que há, dito como parcial | Não            |
| `too-many`           | Mais de 100.000 embalagens         | Não                            | Não            |
| `calculated`         | O resto                            | Sim                            | Se há preço    |

**Situação do orçamento**: `empty` (nenhum material aplicado e nenhum objeto), `pending` (há pendências), `priced` (todos os itens listados têm preço).
