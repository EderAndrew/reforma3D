# Contract: arquivo da casa, versão 3

Estende o [house-file-v2.md](../../005-parametric-furniture-decoration/contracts/house-file-v2.md). Decisão na ADR-0015, prevista na ADR-0012.

## Envelope

```json
{
  "appearance": { "floors": [], "walls": [] },
  "budget": {
    "links": [],
    "materials": [
      {
        "coats": 2,
        "contentMl": 3600,
        "id": "material-1",
        "marginPerMille": 100,
        "name": "Tinta A",
        "priceCents": 9500,
        "type": "paint",
        "yieldBasis": "coat",
        "yieldMm2": 10000000,
        "yieldPer": "liter"
      }
    ],
    "objectPrices": [{ "objectId": "objeto-1", "priceCents": 250000 }],
    "rooms": [],
    "walls": [
      {
        "materialId": "material-1",
        "roomId": "living",
        "side": "left",
        "wallId": "west"
      }
    ]
  },
  "format": "reforma3d-house",
  "formatVersion": 3,
  "objects": [],
  "project": {}
}
```

- Chaves exatas: as da versão 2 e `budget`, obrigatório mesmo vazio, com as cinco listas.
- Nada derivado: quantidade, embalagens, custo e pendências nunca são gravados (FR-160).
- Nenhum texto é interpretado: não há fórmula, expressão, moeda ou unidade livre (SEC-007).

## Leitura

Os passos 0 a 8 da versão 2 continuam. Mudam: o passo 4 aceita 1, 2 e 3; o passo 5 confere `budget` como objeto na 3.

| Passo | Confere                                          | Falha            |
| ----- | ------------------------------------------------ | ---------------- |
| 9     | Orçamento, por `checkBudget`, contra a casa lida | `invalid-budget` |

Nas versões 1 e 2, o passo 9 recebe o orçamento vazio. `budget` numa versão 1 ou 2 é chave a mais: `damaged`. A tela diz a parte e o número do item ("O material 3 do arquivo tem um valor que não é aceito"), sem nome nem preço.

## Escrita

Sempre a versão 3, em JSON canônico. A mesma casa dá o mesmo texto. Recusa `too-large` como hoje.

## Migração

| Situação                                        | O que acontece                                                          |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| Abrir gravação 1 ou 2, consultar o orçamento    | **Nada é gravado** (FR-162)                                             |
| Primeira alteração confirmada, de qualquer tipo | Grava a casa inteira na 3, pela transação que confere a revisão         |
| Falha nessa gravação                            | O registro antigo fica intacto                                          |
| Importar arquivo 1 ou 2                         | Lido com orçamento vazio e gravado na 3 antes de trocar a casa          |
| Versão anterior do app lê a 3                   | `unsupported-version`: oferece baixar e apagar, e nada some sem escolha |

## Testes obrigatórios

- Os arquivos das versões 1 e 2 dos testes atuais continuam lidos, com o mesmo projeto, aparência e objetos.
- **Mudam oito pontos em seis arquivos de teste** que usam a 3 como versão desconhecida: passam a usar a 4. São `house-file.test.ts`, `hostile-house.test.ts`, `replace-house.test.ts`, `editor-files.spec.ts`, `furniture-storage.spec.ts` e `editor-storage.spec.ts`. Os que fixam a 2 como versão **gravada** passam a esperar a 3. Nenhum outro valor esperado muda.
- Um arquivo hostil por linha de `BudgetProblem` e por campo: zero, negativo, fração, `1e999`, texto, acima da faixa, campo a mais, `__proto__`, material repetido, aplicação repetida, auxiliar ligado a auxiliar, material inexistente, objeto inexistente, 101 materiais.
- As casas no limite e as quantidades de fronteira de [limits.md](limits.md) (V-04).
- Falha em cada ponto da troca (ler, conferir, gravar): a casa, o histórico e o registro ficam iguais.
- Versão 4 e versão não numérica: recusadas sem apagar nada.
- Nenhuma asserção sem relação com a versão muda. Cada arquivo de teste alterado é listado na evidência do PR 2.
- Tempo: `writeHouse` e `readHouse` com 200 objetos e orçamento cheio, dentro das metas do contrato da versão 2.
