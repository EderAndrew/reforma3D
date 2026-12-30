# @repo/editor

Alterações, desfazer e refazer, e o formato gravado da casa que se edita, com os objetos de mobília (SPEC-005) e o orçamento de materiais (SPEC-007). **Funções puras**, em milímetros, sem React, `three`, navegador, Node, relógio ou acaso. Só importa `@repo/geometry/*`, `@repo/furniture/*`, `@repo/materials-budget/{budget,limits}`, `zod` e módulos próprios, e isso é conferido por teste (`tests/boundaries.test.ts`) e por lint. Contratos: [`specs/004-interactive-residential-editor/contracts/editor-api.md`](../../specs/004-interactive-residential-editor/contracts/editor-api.md) e, para os objetos, [`specs/005-parametric-furniture-decoration/contracts/editor-api.md`](../../specs/005-parametric-furniture-decoration/contracts/editor-api.md); para o orçamento, [`editor-budget.md`](../../specs/007-materials-budget-engine/contracts/editor-budget.md).

## Responsabilidades e fronteiras

| O pacote faz                                                                                           | O pacote não faz                                             |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Junta projeto, análise, aparência, objetos e orçamento em uma **casa** válida                          | Desenhar, gerar a cena ou escolher câmera (`@repo/renderer`) |
| Propõe uma alteração e a confere duas vezes: o Geometry Core e a **intenção**                          | Calcular geometria: a conta é do `@repo/geometry`            |
| Guarda o orçamento na casa e o mantém coerente com superfícies e objetos                               | Calcular quantidade ou custo (`@repo/materials-budget`)      |
| Guarda o histórico de desfazer e refazer, com limite de passos e de tamanho                            | Guardar seleção, câmera, foco ou texto digitado              |
| Lê e grava o [formato da casa](../../specs/004-interactive-residential-editor/contracts/house-file.md) | Ler arquivo, usar IndexedDB ou `localStorage` (`apps/web`)   |
| Converte o texto digitado em metros para milímetros inteiros                                           | Mostrar mensagens: devolve motivos, e a tela os escreve      |

A direção das importações é `apps/web → @repo/editor → @repo/geometry` (e `@repo/furniture` e `@repo/materials-budget`). O que vem de fora (arquivo, armazenamento, digitação) entra **só** por `openHouse`, `readHouse` e `parseMeters`.

## Uso

Só os subcaminhos abaixo existem. Qualquer outro caminho do pacote não pode ser importado, e `tests/public-contract.test.ts` confere a lista exata de símbolos.

| Subcaminho      | Símbolos                                                                                                                                                                                |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/house`        | `openHouse`, `EMPTY_OBJECTS`, `House`, `OpenHouseResult`, `ObjectsProblem`                                                                                                              |
| `/appearance`   | `EMPTY_APPEARANCE`, `parseColor`, `isColor`, `checkAppearance`, `paintWalls`, `paintFloor`, `reverseWallIn`, e os tipos `Appearance`, `WallColor`, `FloorColor`, `Color`, `WallStretch` |
| `/edits`        | `proposeEdit`, `measureOf`, `Edit`, `EditResult`, `ObjectEdit`, `ObjectChange`, `BudgetEdit`, `BudgetEffects`, `MaterialDraft`, `Rejection`                                             |
| `/history`      | `startHistory`, `record`, `undo`, `redo`, `charactersIn`, `History`, `HistoryStep`                                                                                                      |
| `/house-file`   | `readHouse`, `writeHouse`, `isFileTooLarge`, `FILE_FORMAT`, `FILE_FORMAT_VERSION`                                                                                                       |
| `/objects`      | `referenceRoomOf`, `insertionPointOf`, `objectsByRoom`, `nextObjectId`, `nextObjectName`, `ObjectRef`, `ObjectGroup`                                                                    |
| `/length-input` | `parseMeters`                                                                                                                                                                           |
| `/limits`       | `MAX_HISTORY_STEPS`, `MAX_HISTORY_CHARACTERS`, `MAX_HOUSE_CHARACTERS`, `MAX_HOUSE_FILE_BYTES`, `MAX_COLORS`                                                                             |

O exemplo abaixo é o arquivo `tests/readme-example.test.ts`, executado a cada `pnpm test`:

```ts
import { rectangularRoom } from "@repo/geometry/fixtures/rooms";
import { proposeEdit } from "@repo/editor/edits";
import { record, startHistory, undo } from "@repo/editor/history";
import { openHouse } from "@repo/editor/house";
import { readHouse, writeHouse } from "@repo/editor/house-file";
import { expect, it } from "vitest";

it("altera, recusa, desfaz e grava a sala de 4,00 × 5,00 m, sem navegador", () => {
  // 1. Única entrada de dados: valida o projeto e a aparência juntos.
  const opened = openHouse(rectangularRoom.project);
  if (!opened.ok) throw new Error(opened.reason);
  let history = startHistory(opened.house);

  // 2. Uma alteração aceita devolve a casa nova. A recebida não muda, e nada é registrado por aqui.
  const raised = proposeEdit(history.present, {
    type: "wall-size",
    wallId: "south",
    field: "height",
    valueMm: 2900,
  });
  if (!raised.ok || raised.unchanged) throw new Error("não foi aplicada");
  expect(raised.effects.kind).toBe("geometry");
  history = record(history, raised.house, "Altura da parede south");

  // 3. Uma recusa diz o motivo e deixa tudo como estava.
  const refused = proposeEdit(history.present, {
    type: "wall-size",
    wallId: "south",
    field: "height",
    valueMm: 99_999,
  });
  expect(refused).toMatchObject({
    ok: false,
    rejection: { reason: "out-of-range" },
  });

  // 4. Quem chama registra; desfazer devolve `null` quando não há passo.
  const before = undo(history);
  if (!before) throw new Error("havia um passo");
  expect(before.present.project).toEqual(opened.house.project);
  expect(undo(before)).toBeNull();

  // 5. A casa vira texto, e o texto volta a ser a mesma casa. O mesmo texto serve ao arquivo e ao navegador.
  const written = writeHouse(history.present);
  if (!written.ok) throw new Error(written.reason);
  const reread = readHouse(written.text);
  if (!reread.ok) throw new Error(reread.reason);
  expect(reread.house.project).toEqual(history.present.project);
  expect(reread.house.appearance).toEqual(history.present.appearance);

  // 6. Um objeto de mobília é dado da casa, e não passa pelo Geometry Core: o projeto e a análise seguem os mesmos.
  const inserted = proposeEdit(history.present, {
    type: "object-insert",
    objectType: "sofa",
    roomId: "room",
  });
  if (!inserted.ok || inserted.unchanged) throw new Error("não foi posto");
  expect(inserted.effects).toMatchObject({
    kind: "objects",
    object: { id: "objeto-1", change: "inserted" },
  });
  expect(inserted.house.project).toBe(history.present.project);
  expect(inserted.house.analysis).toBe(history.present.analysis);
  expect(inserted.house.objects.map(({ name }) => name)).toEqual(["Sofá"]);
  const furnished = writeHouse(inserted.house);
  if (!furnished.ok) throw new Error(furnished.reason);
  const furnishedAgain = readHouse(furnished.text);
  if (!furnishedAgain.ok) throw new Error(furnishedAgain.reason);
  expect(furnishedAgain.house.objects).toEqual(inserted.house.objects);
});
```

## Entradas aceitas

- `openHouse(project, appearance?, objects?, budget?)`: qualquer valor. Valida o projeto com `validateProject`, analisa, confere a aparência contra ele e, por último, os objetos (até 200, cada um por estrutura e significado, identidades únicas, em ordem de identidade). O orçamento é conferido depois de tudo, por `checkBudget`, contra os trechos, ambientes e objetos já aceitos; sem ele, a casa tem o orçamento vazio. Devolve `{ ok: true, house }` ou o motivo (`invalid-project` com as `issues` completas, `invalid-appearance`, `invalid-objects` com o índice e sem o nome, ou `invalid-budget` com o `BudgetProblem`, sem nome nem preço). Guarda uma cópia e não altera o que recebe.
- `readHouse(text)`: texto de qualquer origem. A primeira falha para tudo, sem corrigir nem aproveitar em parte: `too-large`, `not-a-house`, `unsupported-version`, `damaged`, `invalid-project`, `invalid-appearance`, `invalid-objects` ou `invalid-budget`. Nenhuma entrada lança.
- `parseMeters(text)`: espaços nas pontas, dígitos e **um** separador decimal, vírgula ou ponto, com até três casas. Recusa sinal, expoente, milhar, texto e vazio. O valor é montado pelos dígitos, sem conta binária: `"2,75"` dá `2750`.
- `isFileTooLarge(bytes)`: o passo 0 de um arquivo, antes de ler o conteúdo.

O tipo `House` tem uma marca que não pode ser montada fora do pacote. Ela evita engano e **não** prova dado vindo de fora: só `openHouse`, `proposeEdit` e `readHouse` criam uma, sempre depois de validar.

## Alterações

`proposeEdit(house, edit)` **não tem efeito**: devolve uma casa nova, ou a recusa, e a recebida continua igual. Por isso a prévia de um deslocamento é a mesma chamada, sem registrar o resultado.

| `type`                      | Muda                                                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `wall-size`                 | A altura ou a espessura de uma parede                                                                                 |
| `all-walls-height`          | A altura das paredes que diferem, em um só passo                                                                      |
| `opening-size`              | Largura, altura ou elevação de uma abertura                                                                           |
| `opening-gap`               | A distância da abertura até o canto, medida na face                                                                   |
| `move-wall`                 | Desloca a parede em paralelo, pela conta do Geometry Core                                                             |
| `room-name`, `project-name` | O nome, de 1 a 100 caracteres, com ao menos um que não seja espaço                                                    |
| `dimension-value`           | O valor de uma cota, com origem `user` e não confirmada                                                               |
| `confirm`                   | Só o `status`. Recusa tudo se um valor mostrado diferir da lista                                                      |
| `wall-color`, `floor-color` | Só a aparência. `null` restaura o padrão                                                                              |
| `object-*` (11 operações)   | Só os objetos: inserir, remover, mover, levar ao ambiente, girar, medir, restaurar, elevar, pintar, nomear e duplicar |
| `budget-*` (11 operações)   | Só o orçamento: ver [Orçamento](#orçamento)                                                                           |

O resultado é uma de três formas:

- `{ ok: true, unchanged: true }`: o valor já era esse. Nada entra no histórico.
- `{ ok: true, unchanged: false, house, effects }`: `effects.kind` diz se pede outra cena (`geometry`), só mudou dado (`data`), aparência (`appearance`) objetos (`objects`, com `effects.object`) ou o orçamento (`budget`, com `effects.budget`). Traz também os ambientes com outra área, as aberturas recalculadas, o que perdeu a confirmação e as cotas que passaram a divergir.
- `{ ok: false, rejection }`: `reason`, o elemento em conflito (`by`), os `limits` quando houver e as `issues` do Geometry Core.

## Orçamento

`house.budget` guarda materiais, aplicações em trechos e ambientes, ligações e preços de objetos (SPEC-007, [ADR-0015](../../docs/adr/0015-orcamento-na-casa-e-versao-3.md)). O tipo e a conferência são de `@repo/materials-budget/budget`. O editor **não calcula** quantidade nem custo.

| `type`                   | Faz                                                                 |
| ------------------------ | ------------------------------------------------------------------- |
| `budget-material-add`    | Cria um material com a menor identidade livre                       |
| `budget-material-edit`   | Troca os dados de um material. Mudar o tipo é recusado              |
| `budget-material-remove` | Remove o material, as aplicações e as ligações dele                 |
| `budget-apply-walls`     | Aplica a trechos, trocando o do mesmo tipo. Área só no revestimento |
| `budget-apply-room`      | Aplica piso ou rodapé a um ambiente, trocando o do mesmo tipo       |
| `budget-clear-walls`     | Retira de trechos o material de um tipo                             |
| `budget-clear-room`      | Retira de um ambiente o material de um tipo                         |
| `budget-link`            | Liga ou desliga um auxiliar de um piso ou revestimento              |
| `budget-object-price`    | Informa ou retira o preço de um objeto e encerra "a conferir"       |
| `budget-object-reviewed` | Mantém o preço e encerra "a conferir"                               |
| `budget-object-buying`   | Liga ou desliga "Não vou comprar"                                   |

Cada uma confere o orçamento candidato inteiro, depois a intenção (projeto, análise, aparência e objetos são as mesmas referências) e, por último, o tamanho. **A-10**: a operação é aceita se o texto gravado cabe em `MAX_HOUSE_CHARACTERS` ou se fica menor que o atual; senão, `house-too-large`, com `alreadyTooLarge`. Os motivos novos de recusa são `invalid-material`, `too-many-materials`, `too-many-applications`, `too-many-links`, `house-too-large` e `wrong-material-type`.

O preço acompanha o objeto no mesmo passo: remover tira o preço, duplicar copia preço e marcas, e mudar largura, profundidade ou altura de um objeto com preço marca "a conferir". Inserir nunca herda. Uma alteração da geometria que fizer um trecho deixar de existir retira a aplicação dele e diz quantas em `effects.budget`.

## Intenção

Depois da validação e da análise, o pacote compara o projeto antes e depois, entidade por entidade, com o que a operação declara que muda. Uma diferença a mais é `unintended-change`, e a casa recebida fica como estava. Cor e objetos não passam pelo Geometry Core: o projeto e a análise continuam os mesmos objetos. Uma operação de objeto confere, depois de montar a casa, que o projeto, a análise e a aparência são as mesmas referências, que os outros objetos também, e que no objeto citado só mudaram os campos que ela declara (`checkObjectIntent`). As 11 operações da casa passam `objects` adiante como a mesma referência.

## Histórico

`startHistory(house)`, `record(history, house, label)`, `undo(history)` e `redo(history)` devolvem um histórico **novo**, com a casa atual em `present`. `undo` e `redo` devolvem `null` quando não há passo. Quem chama decide quando registrar: uma alteração só entra depois de aplicada com sucesso, e o rótulo é a frase que a tela anuncia.

- O histórico guarda **cópias** do estado (ADR-0009), e não operações inversas. Valor, origem e confirmação voltam juntos.
- Conteúdo que é o mesmo objeto em estados vizinhos conta uma vez. A análise não é guardada: é refeita.
- Registrar uma alteração descarta o que havia para refazer.
- Saem os passos mais antigos, e o mais recente sempre fica.

## Formato

`writeHouse(house)` e `readHouse(text)` usam o **mesmo texto** para o navegador e para o arquivo exportado (versão `FILE_FORMAT_VERSION`, 3, formato `FILE_FORMAT`). A versão 2 trouxe `objects`, e a 3, `budget`, obrigatório mesmo vazio. A leitura aceita também a 1, lida como casa sem objetos nem orçamento, e a 2, sem orçamento (ADR-0012, ADR-0015, [`house-file-v3.md`](../../specs/007-materials-budget-engine/contracts/house-file-v3.md)). As chaves saem em ordem fixa e as listas já ordenadas: a mesma casa dá o mesmo texto, qualquer que tenha sido a ordem em que os objetos foram montados. Ler o que foi gravado devolve uma casa equivalente, e gravá-la de novo dá o mesmo texto. Campos que o contrato não lista são recusados.

## Limites

| Constante                | Valor      | Para quê                                           |
| ------------------------ | ---------- | -------------------------------------------------- |
| `MAX_HISTORY_STEPS`      | 100        | Passos que podem ser desfeitos                     |
| `MAX_HISTORY_CHARACTERS` | 16.777.216 | Texto JSON somado de tudo o que o histórico guarda |
| `MAX_HOUSE_FILE_BYTES`   | 4.194.304  | Tamanho do arquivo, conferido antes de ler         |
| `MAX_HOUSE_CHARACTERS`   | 2.097.152  | Tamanho do texto, conferido antes de interpretar   |
| `MAX_COLORS`             | 5.000      | Cores de paredes e pisos                           |

São limites de segurança e de uso, e não capacidade comprovada. Os da geometria continuam em `@repo/geometry/limits`.

## Custo

Medido por `bench/edits.bench.ts` em 2026-12-15, num Apple M4 com Node 26.15.0, sem navegador. Mediana e p99, em ms. Os números valem só para essa máquina. O registro está em [`validation/performance.md`](../../specs/004-interactive-residential-editor/validation/performance.md).

| Operação              | Casa de referência (F) | Projeto no limite¹ | Grade de 1.000 junções |
| --------------------- | ---------------------- | ------------------ | ---------------------- |
| `proposeEdit`, altura | 0,51 / 0,68            | 41,7 / 52,4        | 388 / 413              |
| `undo` + `redo`       | 0,27 / 0,43            | 37,3 / 50,6        | 479 / 737              |
| `writeHouse`          | 0,05 / 0,11            | 0,95 / 1,07        | 0,22 / 0,33            |
| `readHouse`           | 0,42 / 0,88            | 36,7 / 41,4        | 449 / 977              |

¹ 199 paredes com um vão cada e 50 ambientes. O texto gravado tem 138 mil caracteres, abaixo de `MAX_HOUSE_CHARACTERS`.

Quase todo o custo é `validateProject` e `analyzeProject`, do Geometry Core. Desfazer e refazer refazem a análise, que o histórico não guarda. `writeHouse` não valida de novo. Na grade, uma alteração passa dos 100 ms, e a tela calcula a prévia só ao sair do campo (FR-107, EC-79).

## Para a validação espacial

Para a SPEC-006, o que a base de objetos entrega sem cena nem navegador (FR-180):

- Os cantos da projeção no chão, a base, o topo, a frente e a caixa envolvente de cada objeto: `frameOf` em
  `@repo/furniture/frame`. Veja "Para a validação espacial" no README desse pacote.
- O ambiente do ponto de referência: `referenceRoomOf(house, ponto)` em `/objects`. Devolve a identidade do primeiro
  ambiente com medidas, em ordem de identidade, que contém o ponto ou o tem na borda, ou `null` para "Fora dos ambientes".
  Só lê `house.analysis`: não valida nem analisa a casa (SC-013).
- A lista de objetos por ambiente: `objectsByRoom(house)`.

Os objetos são dados da casa, em `house.objects`, e a cena nunca é fonte deles (FR-004). Os valores derivados não são
gravados nem editados (FR-024).

**O que esta versão não verifica** (FR-152): colisão, sobreposição, encaixe, circulação, distância mínima nem se o objeto
cabe ou passa. `openHouse` aceita objetos sobrepostos e atravessando paredes, e `tests/spatial-foundation.test.ts` confere
isso nas fixtures de conflito. Quem precisar dessas regras as escreve em cima destes valores, sem criar outra abstração
(FR-181, NFR-007).

## Segurança

Tudo o que vem de fora é não confiável e passa por `openHouse`, `readHouse` ou `parseMeters`. Texto acima do limite não é interpretado, `__proto__` e chaves a mais não mudam nenhum objeto fora da casa, cores só aceitam `#rrggbb` minúsculo, e nenhuma entrada hostil lança (`tests/hostile-house.test.ts`). O pacote não usa `eval`, relógio, acaso nem armazenamento.

## Testes

- `tests/public-contract.test.ts`: a lista exata de símbolos e a mesma sequência com o mesmo resultado.
- `tests/readme-example.test.ts` e `tests/readme.test.ts`: o exemplo acima.
- `tests/boundaries.test.ts`: o que o pacote pode importar.
- `tests/history.properties.test.ts` e `tests/hostile-house.test.ts`: propriedades do histórico e casas hostis.
- `tests/house-with-budget.properties.test.ts`: as edições da casa dão o mesmo com o orçamento vazio e cheio (usa `tests/budget-house.ts`).
- `tests/house-with-objects.properties.test.ts`, `tests/spatial-foundation.test.ts` e `tests/id-isolation.test.ts`: a casa com objetos, a base espacial das fixtures e as identidades repetidas entre entidades.
- `src/*.test.ts`: cada módulo, com os valores à mão, sem copiar o que o código devolve.

`pnpm --filter @repo/editor test` roda tudo. `pnpm --filter @repo/editor bench -- --reporter=verbose` roda `bench/edits.bench.ts` e mostra as medianas.
