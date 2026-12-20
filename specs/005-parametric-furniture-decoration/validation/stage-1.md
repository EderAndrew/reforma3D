# Evidência da etapa 005.1 — extensões de `@repo/editor` e `@repo/renderer`

Estado: **feita**. As tarefas T024 a T041, T088, T098 e T099 estão feitas e verdes. Em 2026-12-20 o responsável aceitou
a ADR-0012 e os dois desvios da Definition of Done descritos no fim (as mudanças mínimas em `apps/web` e os testes
antigos ajustados pela versão 2).

Máquina: Apple M4 (arm64), Node 26.15.0, pnpm 11.29.1, branch `005-parametric-furniture-decoration` sobre `30a7b20`
(merge do PR #43, etapa 005.0).

## Testes

| Pacote               | Antes (005.0) | Depois | Diferença                                                     |
| -------------------- | ------------- | ------ | ------------------------------------------------------------- |
| `@repo/geometry`     | 1.160         | 1.160  | Nenhuma mudança                                               |
| `@repo/furniture`    | 876           | 876    | Só a posição da grade de `atLimit` (ver desvios)              |
| `@repo/editor`       | 355           | 533    | +178: casa com objetos, 11 operações, formato 2, propriedades |
| `@repo/renderer`     | 688           | 721    | +33: malha da mobília e teto de triângulos                    |
| `apps/web` (unidade) | 539           | 539    | Um valor de teste trocado (versão desconhecida 2 → 3)         |
| E2E (Playwright)     | —             | 264    | Duas listas de chaves e duas "versões desconhecidas"          |

`pnpm format:check`, `pnpm lint`, `pnpm check-types`, `pnpm test` e `pnpm licenses:check` verdes na raiz.

### Por tarefa

- **T024, T031** (`house.test.ts`, `assemble.ts`, `house.ts`): `openHouse(project, appearance?, objects?)` confere os
  objetos depois da aparência: quantidade, estrutura (`structure`), significado (`checkObject`), identidades únicas. Ordem
  pelo número de `objeto-N` e depois pelo texto. `EMPTY_OBJECTS` é a referência de toda casa sem objetos.
- **T025, T032** (`objects.ts`): tabela O2 inteira, ponto de inserção igual a `innermostPoint` e dentro do ambiente com
  as distâncias do O2, inclusive `living` fora da ponta da divisória; `objectsByRoom(furnishedHouse)` = Banheiro (2),
  Cozinha (5), Lavanderia (1), Quarto (4), Sala de estar (8); O4.
- **T026, T033, T034** (`object-edits.ts`, `edits.ts`): as 11 operações com O1, O3 e O4, cada recusa com `reason`, `by`
  e `limits`, `unchanged` e a exceção do EC-56; o desvio para objetos vem antes de `draftOf`; as operações da SPEC-004
  passam `objects` como a mesma referência.
- **T027** (`house-with-objects.properties.test.ts`): 120 sequências de até 12 operações da SPEC-004 sobre seis casas
  mobiliadas (inclusive com objetos atravessando parede e fora dos ambientes): mesmo resultado que a casa sem objetos e
  `objects` sempre a mesma referência (SC-009).
- **T028, T035** (`history.ts`): `Snapshot.objects`, `cost.objects` com o custo de cada objeto medido uma vez e
  compartilhado por referência; sequências de até 100 operações misturando casa e objetos (SC-007).
- **T029, T036** (`house-file.ts`): versão 2 gravada, versão 1 lida como `objects: []` e igual à casa da SPEC-004
  (SC-027), ida e volta byte a byte da Casa F mobiliada, duas ordens de montagem com o mesmo texto, e um arquivo hostil
  por linha da tabela de leitura e por código de `ObjectIssue`, mais `__proto__`, `1e999`, 201 objetos, identidade
  repetida e canto a 100.001 mm. Tipo desconhecido citado só com 40 caracteres (EC-42).
- **T030, T037** (`furniture-mesh.ts`, `mesh/furniture-shape.ts`): caixa com 12 triângulos e seis faces com a normal para
  fora (a de baixo do tapete para −Y da cena), cilindro elíptico como prisma de 16 lados (60 triângulos) tocando a caixa,
  `too-complex` antes de alocar, e os cantos da malha posta por `placementOf` e convertida por `toProject` iguais aos de
  `frameOf` com até 1 mm em 0°, 90°, 45° e 359° (SC-004).
- **T098** (`tests/furniture-triangles.test.ts`): nenhum dos 712 casos de `dimensionCases` passa de 1.000 triângulos, e
  200 × o pior caso cabe em 100.000.
- **T088** (`tests/spatial-foundation.test.ts`): `referenceRoomOf` de todos os objetos das fixtures igual ao esperado,
  cantos do O1 exatos, e as fixtures de conflito para a SPEC-006 continuam casas válidas (SC-021).
- **T099** (`tests/id-isolation.test.ts`): parede e objeto com a mesma identidade `objeto-1` convivem; cada operação mexe
  só no seu, desfazer e refazer restauram cada um, gravar e ler preserva os dois, e toda recusa cita o tipo.
- **T039**: contratos públicos dos dois pacotes (subcaminhos `/objects` e `/furniture-mesh`), exemplo executado do README
  do editor com um objeto, README do renderer com o subcaminho novo.
- **T040**: [ADR-0012](../../../docs/adr/0012-arquivo-da-casa-versao-2-com-objetos.md) e `docs/architecture.md`.

## Triângulos reais (T023, T098)

Pior caso de cada tipo nos casos de `dimensionCases`, medido por `buildFurnitureMesh`. Registro, e não valor esperado.

| Tipo            | Pior caso | Tipo     | Pior caso |
| --------------- | --------- | -------- | --------- |
| fogão           | 360       | cômoda   | 168       |
| guarda-roupa    | 216       | armário  | 168       |
| rack            | 192       | sofá     | 96        |
| gabinete c/ pia | 192       | poltrona | 96        |
| vaso de planta  | 180       | demais   | ≤ 72      |

Pior caso geral: **360** (fogão de cinco bocas), contra o teto de 500 por objeto que mantém 200 objetos em 100.000. A
T023 da etapa 005.0 fica respondida por esta medição.

## `bench` (T038, R-16)

`vitest bench`, cada arquivo sozinho, máquina parada. Mediana / p99, em ms.

### SPEC-004 antes e depois

A linha de base é a `main` (`30a7b20`), medida na mesma sessão. Isso também cobre a parte do editor da T001.

| Operação              | Casa F (main → ramo) | Projeto no limite | Grade de 1.000 junções |
| --------------------- | -------------------- | ----------------- | ---------------------- |
| `proposeEdit`, altura | 0,50 → 0,51          | 39,9 → 40,4       | 387 → 393 (+1,5%)      |
| `undo` + `redo`       | 0,27 → 0,27          | 36,7 → 36,5       | 394 → 463 (+17%)¹      |
| `writeHouse`          | 0,05 → 0,05          | 0,95 → 0,95       | 0,17 → 0,17            |
| `readHouse`           | 0,34 → 0,34          | 37,5 → 37,3       | 386 → 391              |

¹ Dentro dos 25%, mas instável: rodando só a grade, deu 395. Depende da ordem em que os casos rodam.

**Regressão encontrada e corrigida**: a primeira versão remontava a casa em `proposeEdit` (`openHouse` e depois
`assembleHouse` com os objetos). Na grade, `proposeEdit` foi a 634 ms (+63%), de forma reproduzível, embora a remontagem
em si seja barata (efeito do motor JavaScript, confirmado trocando só esse trecho). Agora `proposeEdit` usa
`openParts` (interno, `src/open.ts`) e monta a casa uma vez.

### Objetos, Casa F com `atLimit` (200 objetos)

| Operação                         | Mediana | p99     |
| -------------------------------- | ------- | ------- |
| `object-insert` (199 objetos)    | 0,117   | 0,204   |
| `object-to-room`                 | 0,165   | 0,248   |
| `object-duplicate` (199 objetos) | 0,042   | 0,053   |
| As outras oito                   | ≤ 0,032 | ≤ 0,080 |
| `writeHouse`, com 200 objetos    | 0,374   | 0,442   |
| `writeHouse`, sem objetos        | 0,050   | 0,091   |
| `readHouse`, com 200 objetos     | 0,896   | 1,360   |
| `readHouse`, sem objetos         | 0,367   | 0,511   |

- `writeHouse` com 200 objetos: p99 0,44 ms, abaixo da meta de p95 ≤ 16 ms (o p99 não é menor que o p95).
- `readHouse` com 200 objetos: +0,53 ms de mediana em relação à casa sem objetos, abaixo da meta de +20 ms.
- Tamanho do texto de `atLimit`: **56.776 caracteres** (Casa F sem objetos: 7.075), abaixo da meta de 1.048.576.

## T001 — o que ainda falta

Ficam pendentes o `bench` do renderer e a abertura de `/visualizacao` pelo método da T112 da SPEC-004 (base do SC-012),
que precisam do navegador.

## Desvios e decisões (aceitos pelo responsável em 2026-12-20)

1. **`apps/web` mudou**, contra "Nada muda em `apps/web`" da Definition of Done. São as mudanças mínimas para o app
   continuar compilando com os tipos novos que o contrato pede, sem comportamento novo na tela:
   - `replace-house.ts`: `invalid-objects` de `readHouse` vira a mesma recusa "dado com problema" de `damaged`.
   - `rejection-texts.ts`: os três motivos novos de recusa (`outside-envelope`, `too-many-objects`,
     `no-insertion-point`) dão o texto genérico; só operações de objeto os produzem, e a tela ainda não as oferece. O
     `by` de `move-refused` filtra parede, abertura e limite virtual, porque `by` agora também pode ser objeto ou
     ambiente.
2. **Testes existentes com valor mudado**, contra "sem mudar valor esperado". Todos decorrem da gravação na versão 2:
   - testes que usavam a versão 2 como "versão desconhecida" passaram a usar a 3 (`house-file.test.ts`,
     `hostile-house.test.ts`, `replace-house.test.ts`, `editor-files.spec.ts`, `editor-storage.spec.ts`);
   - as listas de chaves do envelope gravado ganharam `objects` (`house-file.test.ts`, `editor-files.spec.ts`,
     `editor-storage.spec.ts`);
   - o auxiliar `envelope` de `house-file.test.ts` passou a montar explicitamente a versão 1 (antes usava
     `FILE_FORMAT_VERSION`), para os testes da versão 1 ficarem como estão;
   - os `effects` esperados de seis casos de `edits.test.ts` ganharam `object: null`, o campo novo do contrato.
     Nenhuma medida, área, posição ou motivo esperado mudou.
3. **Fixture `atLimit` corrigida** (`@repo/furniture`, etapa 005.0): a grade de 200 objetos começava em y −40.000 e
   alguns centros caíam dentro da Casa F, embora o ambiente esperado declarado fosse "fora dos ambientes". A T088 achou o
   erro. A grade passou a começar em y 10.000, ao norte da casa. O ambiente esperado (`null`) não mudou: a posição é que
   estava errada.
4. **`z.config({ jitless: true })` em `@repo/furniture/object`** (etapa 005.0): sem isso, o editor carregado no navegador
   criava o esquema do objeto antes da configuração do Geometry Core, e a CSP acusava `script-src eval` nos E2E.
5. **`by` da recusa de uma cópia**: quando a cópia sairia do envelope, `by` é o objeto original, porque o novo
   ainda não existe para a pessoa.
6. **`nextObjectId`** devolve sempre uma identidade: com no máximo 200 objetos, sempre há um `N` livre, e o caso
   "nenhum número livre até 999.999" não é alcançável.
7. **Limites da recusa por topo**: em `object-elevation`, `limits` é 0 até `10.000 − altura`; numa mudança de altura, a
   faixa do tipo cortada em `10.000 − elevação`.
