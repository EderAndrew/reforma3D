# @repo/spatial-validation

O que o sistema confere numa casa mobiliada: quais objetos ocupam o mesmo espaço, quais atravessam paredes, ocupam vãos ou saem da casa e, nas próximas etapas da [SPEC-006](../../specs/006-spatial-validation/spec.md), altura e distâncias.

**O usuário posiciona. O sistema analisa. A interface informa. O usuário decide.** Um resultado nunca recusa uma operação, não muda a casa e não é gravado ([ADR-0013](../../docs/adr/0013-analise-espacial-derivada.md)).

## O que já é conferido

| Categoria | O que é                                                     | Gravidade  | Certeza      |
| --------- | ----------------------------------------------------------- | ---------- | ------------ |
| K-01      | Dois objetos ocupam o mesmo espaço                          | conflito   | identificado |
| K-02      | Um volume cruza outro, uma parede ou um vão, sem forma lida | atenção    | possível     |
| K-03      | Tapete no chão sob um objeto                                | informação | identificado |
| K-04      | Um objeto atravessa uma ou mais paredes                     | conflito   | identificado |
| K-05      | Uma porta ou passagem está ocupada, em parte ou por inteiro | conflito   | identificado |
| K-06      | Uma janela está ocupada                                     | atenção    | identificado |
| K-08      | Parte de um objeto está fora dos ambientes e das paredes    | atenção    | identificado |
| K-09      | Um objeto está todo fora                                    | atenção    | identificado |
| K-10      | O topo de um objeto fica acima das paredes do ambiente      | atenção    | possível     |
| K-11      | Um objeto elevado sem nada encostado                        | informação | identificado |
| K-12      | Tapete no chão numa porta ou passagem                       | informação | identificado |

**Ainda não**: o espaço em frente a portas e passagens e a distância pedida. A distância em volta de um móvel é uma consulta (`./distances`), e não um resultado. Quem mostra o relatório precisa dizer isso (G-02). Sem ambiente declarado, o relatório traz `limits: "no-rooms"`, e os limites não são conferidos.

## Subcaminhos

| Subcaminho    | Exporta                                                                              |
| ------------- | ------------------------------------------------------------------------------------ |
| `./analyze`   | `analyzeSpace`, `sameSpatialInput` e os tipos do relatório                           |
| `./limits`    | `SPATIAL_TOLERANCE_MM`, de 1 mm                                                      |
| `./fixtures`  | Casos com valores feitos à mão, só para testes                                       |
| `./relations` | `relationsOf`: encostados, volumes que só se cruzam e ambientes ocupados de um móvel |
| `./distances` | `distancesAround`: o que sobra em volta de um móvel, pelos lados dele                |

## Exemplo

```ts
import { analyzeProject } from "@repo/geometry/analysis";
import { referenceHouse } from "@repo/geometry/fixtures/reference-house";
import {
  analyzeSpace,
  sameSpatialInput,
} from "@repo/spatial-validation/analyze";
import { objectAt } from "@repo/spatial-validation/fixtures";
import { expect, it } from "vitest";

it("acha dois sofás no mesmo lugar e vê o conflito sumir", () => {
  // 1. A casa que saiu do editor tem estes três campos. Aqui, a de referência com dois sofás.
  const { project } = referenceHouse;
  const analysis = analyzeProject(project);
  const first = objectAt({ id: "sofa-1", type: "sofa", at: [3000, 1900] });
  const second = objectAt({ id: "sofa-2", type: "sofa", at: [3000, 1900] });
  const house = { project, analysis, objects: [first, second] };

  // 2. Cada par dá no máximo um resultado, com medidas em milímetros e sem texto pronto.
  const report = analyzeSpace(house);
  expect(report.status).toBe("complete");
  expect(report.counts.conflict).toBe(1);
  expect(report.findings[0]).toMatchObject({
    category: "K-01",
    certainty: "identified",
    measures: [
      { name: "separation", valueMm: 900 },
      { name: "sharedHeight", valueMm: 850 },
    ],
  });

  // 3. Mudar a cor não pede outra análise. Mover, sim.
  const painted = { ...second, color: "#112233" };
  const moved = { ...second, position: { xMm: 3000, yMm: 2800 } };
  expect(sameSpatialInput(house, { ...house, objects: [first, painted] })).toBe(
    true,
  );
  const after = { ...house, objects: [first, moved] };
  expect(sameSpatialInput(house, after)).toBe(false);

  // 4. Afastados 900 mm, os dois se tocam, e contato não é conflito.
  expect(analyzeSpace(after).findings).toEqual([]);
});
```

## Regras

- **Entrada**: uma casa que já passou por `openHouse` ou `proposeEdit`. A função não valida de novo, e o tipo não prova nada (SEC-001).
- **Duas etapas**: volumes girados e, quando eles se sobrepõem, as partes de `shapeOf`. A caixa alinhada aos eixos só descarta candidatos.
- **Tolerância**: sobreposição só com mais de 1 mm na horizontal **e** na vertical. 1 mm exato é contato, e contato não é resultado.
- **Tapete**: a exceção vale só para tapete no chão, com um objeto que não é tapete e passa do topo dele.
- **Altura**: o K-10 compara com o topo mais alto das paredes dos ambientes ocupados, porque a casa não tem teto. O K-11 só vale sem contato com área e sem sobreposição com objeto ou parede. "Encostado" não é apoio nem estabilidade. Com um elemento que não pôde ser representado, o K-11 não é afirmado.
- **Falhas**: um objeto que não pode ser representado vai para `unanalyzed`, o relatório fica `incomplete`, e os outros são analisados. Um relatório incompleto não permite dizer que não há conflitos.
- **Medidas**: em milímetros, sem arredondar. `separation` é o menor deslocamento horizontal que separa os volumes.
- **Identidade**: `key` tem a categoria e os elementos, com tipo, e não muda com a ordem das listas.

## Distâncias

`distancesAround(input, objectId)` olha à frente de cada face do móvel, na largura (ou profundidade) e na altura dele, e devolve, por lado, `free` (a distância até a primeira parte de outro móvel ou parede, zero a até τ), `inside` (o obstáculo cruza o plano da face) ou `none` (nada até o limite da casa). Tapete no chão, limite virtual e vão não contam. `null` para o que não é um móvel da casa ou está todo fora dela. Nenhum valor é arredondado.

## Quem usa

`apps/web/features/house-viewer/editor/spatial` chama `sameSpatialInput` para decidir se refaz a análise, e `analyzeSpace` para refazê-la. O painel de um móvel chama `relationsOf` e, com "Espaço em volta" aberto, `distancesAround`. Os textos ficam na aplicação: o relatório não traz nomes nem frases.

## Limites conhecidos

- A conclusão vale para o desenho simplificado e as medidas da casa, e não para o produto real.
- O custo cresce com o quadrado da quantidade de objetos. As medições estão em [performance.md](../../specs/006-spatial-validation/validation/performance.md), e se repetem com `pnpm --filter @repo/spatial-validation bench --reporter=default --silent=false`.
- As peças ficam guardadas enquanto o objeto e a análise da casa forem a mesma referência. Alterar um objeto no lugar, em vez de trocá-lo, daria um resultado antigo.
