# Contrato: arquivo da casa, versão 2

Estende o [house-file.md](../../004-interactive-residential-editor/contracts/house-file.md) da SPEC-004, que continua valendo para a versão 1. Decisão registrada na ADR-0012 (V-06), que a ADR-0010 já previa: "Futuras camadas, como móveis, exigirão a versão 2 e a leitura da 1".

## Envelope

```json
{
  "appearance": { "floors": [], "walls": [] },
  "format": "reforma3d-house",
  "formatVersion": 2,
  "objects": [
    {
      "depthMm": 900,
      "elevationMm": 0,
      "heightMm": 850,
      "id": "objeto-1",
      "name": "Sofá",
      "position": { "xMm": 3000, "yMm": 3300 },
      "rotationDeg": 0,
      "sizeOrigin": {
        "depth": "catalog",
        "height": "catalog",
        "width": "user"
      },
      "type": "sofa",
      "typeVersion": 1,
      "widthMm": 2200
    }
  ],
  "project": {}
}
```

O texto acima está indentado só para leitura. O gravado é compacto, como na versão 1.

- Chaves do envelope, exatamente: `format`, `formatVersion`, `project`, `appearance`, `objects`.
- `objects` é uma lista, em ordem de identidade (data-model.md § House), de 0 a 200 itens. Na versão 2 ela é obrigatória, mesmo vazia.
- `color` só aparece quando a pessoa escolheu uma cor. Ausente = cor principal do tipo.
- Nada de malha, vértice, material, URL, código ou forma (FR-172, SEC-003).

## Leitura

Ordem, parando na primeira falha, sem corrigir nem aproveitar parte (FR-173):

| Passo | Confere                                                                                    | Falha                 |
| ----- | ------------------------------------------------------------------------------------------ | --------------------- |
| 0     | Tamanho do arquivo, antes de ler (`MAX_HOUSE_FILE_BYTES`)                                  | `too-large`           |
| 1     | Tamanho do texto (`MAX_HOUSE_CHARACTERS`)                                                  | `too-large`           |
| 2     | JSON                                                                                       | `not-a-house`         |
| 3     | `format`                                                                                   | `not-a-house`         |
| 4     | `formatVersion` é 1 ou 2                                                                   | `unsupported-version` |
| 5     | Chaves do envelope da versão lida, e `appearance` objeto; na 2, `objects` lista            | `damaged`             |
| 6     | Projeto (`validateProject`)                                                                | `invalid-project`     |
| 7     | Aparência                                                                                  | `invalid-appearance`  |
| 8     | Objetos: quantidade, depois cada um por estrutura e significado, depois identidades únicas | `invalid-objects`     |

Na versão 1, o passo 8 recebe `[]`. Uma casa lida da versão 1 é igual, campo a campo, à casa aberta com o mesmo projeto e aparência pela SPEC-004, mais `objects: []` (SC-027).

`invalid-objects` traz `problem`: `{ kind: "too-many" }`, `{ kind: "duplicate-id"; index }` ou `{ kind: "object"; index; issue: ObjectIssue \| "structure" }`. O índice é a posição na lista lida. O nome do objeto nunca está no motivo. Um tipo desconhecido é citado só como texto, cortado em 40 caracteres (EC-42, SEC-006). A interface diz em texto qual é o problema e o número do objeto ("O objeto 12 do arquivo tem um tipo que esta versão não conhece").

**Números hostis**: `1e999` vira `Infinity` no `JSON.parse`, e é recusado pelo schema (finito). `-0` é lido como `0`.

## Escrita

`writeHouse` monta o texto em ordem fixa, como hoje, com `"formatVersion":2` e `"objects":[…]` em JSON canônico (chaves em ordem). A mesma casa dá o mesmo texto, qualquer que seja a ordem das operações (FR-174); ler e gravar de novo dá o mesmo texto. Recusa `too-large` como hoje.

## Migração da versão 1 (P-17, P-29)

| Situação                                                           | O que acontece                                                                                                                       |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Abrir uma gravação da versão 1                                     | Lida como casa sem objetos. **Nada é gravado**: a fila começa como `saved`, com a revisão lida                                       |
| Selecionar, mover a câmera, arrastar e cancelar, operação recusada | Nada é gravado (SC-028)                                                                                                              |
| Primeira alteração confirmada                                      | A fila grava a casa inteira na versão 2, no mesmo registro, pela transação que confere a revisão (ADR-0011)                          |
| Falha nessa gravação                                               | O registro da versão 1 fica intacto. A falha aparece como na SPEC-004 (EC-62)                                                        |
| Importar ou restaurar um arquivo da versão 1                       | Lido sem objetos e gravado na versão 2 **antes** de trocar a casa, como toda importação                                              |
| Versão anterior do app lê a versão 2                               | `unsupported-version`: a tela de dado com problema oferece baixar e apagar, e nada é apagado sem a escolha da pessoa (EC-49, FR-175) |

Sem migração reversa, sem exportar na versão 1 e sem cópia permanente da 1.

## Tamanho

Um objeto ocupa cerca de 300 caracteres, e 200 somam cerca de 60 mil. A meta é o texto inteiro, com o projeto de teste no limite e os 200 objetos, ficar abaixo de 1.048.576, metade de `MAX_HOUSE_CHARACTERS` (SC-016). O tamanho do projeto no limite e o total são medidos na V-01, e não estimados aqui.

Metas de tempo (R-16, SC-016), que somam-se às da SPEC-004:

- `writeHouse` da Casa F com 200 objetos (`atLimit`): p95 até 16 ms.
- `readHouse` de `atLimit`: até 20 ms a mais que a mesma casa sem objetos, pela mediana.
- Gravação completa no navegador com `atLimit`: nenhuma tarefa acima de 50 ms.

## Testes obrigatórios

- Os arquivos da versão 1 que os testes da SPEC-004 já montam (`house-file.test.ts`, `hostile-house.test.ts`, `editor-files.spec.ts`, `editor-storage.spec.ts`) continuam lidos, agora sem objetos, com o mesmo projeto e a mesma aparência. Os testes da versão 1 ficam como estão, e os da 2 são acrescentados.
- Ida e volta da versão 2 com a Casa F mobiliada, texto igual byte a byte.
- Um arquivo hostil por linha da tabela de leitura e por código de `ObjectIssue`, mais: `objects` ausente na 2, `objects` presente na 1, objeto com campo a mais, `__proto__`, 201 objetos, identidade repetida, `1e999`, canto a 100.001 mm.
- Mesma casa montada em duas ordens diferentes dá o mesmo texto.
