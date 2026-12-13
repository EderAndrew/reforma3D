# Contrato: extensão do Geometry Core

**Status**: E1, E2 e E3 **aprovadas** pelo responsável pelo produto em 2026-12-13 (FR-003). Qualquer outra mudança em
`packages/geometry` exige nova aprovação. São entregues sozinhas, no PR 0 (etapa 003.0), integrado antes dos demais. Motivos em [research.md](../research.md), R-02, R-03 e R-06.

Só acrescenta. Nenhum campo, código de erro, limite, tolerância, schema ou valor de fixture existente muda.

| #   | Onde          | O que                                             | Sem ela                                                                        |
| --- | ------------- | ------------------------------------------------- | ------------------------------------------------------------------------------ |
| E1  | `/analysis`   | `Analysis.wallBodies`                             | O renderer teria de repetir a lógica das junções. **Indispensável**            |
| E2  | `/analysis`   | `start` e `end` em cada `openings[].deductions[]` | O renderer repetiria a projeção do vão no eixo e o corte de até 1 mm na junção |
| E3  | `/primitives` | `innermostPoint(polygon)`                         | Fica em `packages/renderer`, com distância de ponto a lado repetida            |

## E1 — `wallBodies`

```ts
interface WallBody {
  readonly wallId: string;
  /** Contorno em planta, no sentido anti-horário, sem lado nulo. */
  readonly outline: readonly BodyEdge[];
}
type BodyEdge = Segment &
  (
    | { readonly kind: "surface"; readonly surface: SurfaceAnalysis }
    | { readonly kind: "contact"; readonly wallId: string }
  );
```

- Uma parede tem um corpo ou mais. Só tem mais de um quando outra, que vence pela regra da R-02, a atravessa.
- Cada item de `surfaces` aparece em exatamente um lado, inclusive os separados por limite virtual.
- Todo contato tem o seu par, no mesmo lugar e em sentido oposto, no corpo da outra parede. Um contato pode corresponder a mais de um lado da vizinha, desde que cubram o mesmo trecho.
- Os corpos não se sobrepõem, e juntos cobrem exatamente a região das paredes.
- Vazio quando a planta não foi calculada ou alguma parede tem erro. Não depende da ordem de `walls`.
- É forma em planta. Não inclui altura, e **não** é a "área ocupada por paredes", que continua não calculada (SPEC-002, FR-085).

## E2 — Trecho do vão em cada superfície

`OpeningDeduction` ganha `start` e `end`: a parte do vão dentro daquele trecho, sobre a face e no sentido dela. `areaMm2` continua igual ao comprimento desse trecho × a altura do vão.

## E3 — `innermostPoint(polygon): Result<{ point: Point; clearanceMm: number }>`

Ponto interno mais distante dos lados, com precisão de 10 mm, e a distância até o lado mais próximo. Recusa os mesmos polígonos que `polygonArea`.
Determinístico e independente do vértice inicial e do sentido: o polígono é lido sempre a partir do menor vértice em (x, y), no sentido
anti-horário.

**Teto de trabalho** (acrescentado na implementação, aprovado pelo responsável em 2026-12-13): no máximo 10.000 células examinadas por chamada. Ambientes comuns usam menos de
1.000, e os cinco da Fixture F, de 207 a 864. Um polígono feito para ser lento, como um pente de 798 vértices, pedia mais de 80.000 células e levava
7,8 s. Com o teto, leva cerca de 80 ms e devolve o melhor ponto encontrado: dentro do polígono e com a distância exata, mas que pode ficar a mais de
10 mm do ótimo. No pente, 422 mm em vez de 516 mm.

## Regressão obrigatória

- Os 1.011 testes atuais passam sem alteração, exceto a lista exata de símbolos de `tests/public-contract.test.ts`, que ganha os novos nomes.
  **Desvio registrado na 003.0**: `src/measurement/analyze.test.ts` também mudou, porque confere a análise inteira de um projeto vazio com
  igualdade exata e passou a receber `wallBodies: []`. Nenhuma expectativa foi retirada. Desvio aprovado pelo responsável em 2026-12-13.
- Nenhuma mudança em `fixtures.md`, `errors.md` e `project-schema.md` da SPEC-002. `public-api.md` e o README do pacote ganham os campos.
- Propriedades com plantas geradas: soma dos corpos = região das paredes, polígonos simples, pares de contato, ordem e sentido das paredes, rotação e translação.
- O `bench` é repetido. Um aumento acima de 25% na análise do projeto no limite é levado ao responsável.
