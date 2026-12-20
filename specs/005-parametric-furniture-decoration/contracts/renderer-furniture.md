# Contrato: `@repo/renderer/furniture-mesh` e camada de objetos

## `@repo/renderer/furniture-mesh` (novo subcaminho)

O renderer passa a importar `@repo/furniture/*`, além de `@repo/geometry/*` e `three`. Ele continua sem importar `@repo/editor`, e o editor continua sem importar o renderer.

```ts
type FurniturePart = {
  readonly role: "object";
  readonly origin: { readonly objectId: string; readonly paint: Paint };
  readonly start: number;
  readonly count: number;
};

interface FurnitureMesh {
  readonly positions: Float32Array; // metros, espaço local, eixos da cena
  readonly normals: Float32Array;
  readonly parts: readonly FurniturePart[];
}

function buildFurnitureMesh(
  object: FurnitureObject,
): { ok: true; mesh: FurnitureMesh } | { ok: false; reason: "too-complex" };

function placementOf(
  object: FurnitureObject,
  origin: SceneOrigin,
): {
  readonly position: ScenePoint; // toScene({ x, y, z: elevationMm }, origin)
  readonly rotationY: number; // rotationDeg em radianos
};
```

- **Espaço local para a cena**: `(x, y, z)` em mm vira `(x/1000, z/1000, −y/1000)`, a mesma troca de eixos de `toScene`. No giro 0°, a frente (`y = −P/2`) fica para o lado de `+Z` da cena, que é o `−Y` da planta.
- **Giro**: o anti-horário da vista superior é o giro positivo em torno do `Y` da cena, por isso `rotationY = rotationDeg · π / 180`, sem troca de sinal. Um teste confere que os cantos da malha posta na cena, convertidos de volta por `toProject`, são os `corners` de `frameOf`, com até 1 mm de diferença em 0°, 90°, 45° e 359° (SC-004).
- Sem índice, como as malhas da casa. Um trecho por primitiva, com a pintura dela, para o app colorir por vértice e para o clique saber de qual objeto é.
- O número de triângulos é contado antes de alocar. Acima de `MAX_OBJECT_TRIANGLES`, `too-complex`. Com o catálogo aprovado isso não acontece, e a T098 prova isso em todos os casos de `dimensionCases`.
- Toda caixa gera as seis faces, inclusive a de baixo do tapete (Q13), com a normal para fora.
- A soma da cena (`MAX_ALL_OBJECT_TRIANGLES`, 100.000) é uma propriedade do catálogo, e não uma conferência em tempo de execução: a T098 prova que `MAX_OBJECTS` vezes o maior número de triângulos encontrado em `dimensionCases` (combinações extremas e pontos de corte de todos os tipos) cabe no teto, o que exige pior caso ≤ 500. Assim nenhuma casa válida passa dele, e nenhum objeto precisa ser cortado. Um tipo novo que quebre essa conta quebra o teste.
- Nada é guardado: a malha é derivada a cada vez.

O teste de contrato público do renderer ganha `./furniture-mesh` e os três símbolos.

## Camada de objetos (`apps/web/features/house-viewer/scene/`)

| Arquivo                 | Responsabilidade                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `furniture-layer.tsx`   | Um `<group>` por objeto, com `placementOf`. Filho: `<mesh>` com a geometria do objeto e um dos dois materiais compartilhados (R-08), passado por referência |
| `furniture-geometry.ts` | `BufferGeometry` a partir de `FurnitureMesh`. Memorizada por `type`, `typeVersion`, `widthMm`, `depthMm`, `heightMm` do objeto: mover e girar não a refazem |
| `furniture-paint.ts`    | Atributo de cor por vértice: `main` pela cor do objeto ou do tipo, `fixed` pelo tom. Trocar a cor reescreve só esse atributo (FR-036)                       |
| `object-highlight.tsx`  | Arestas do volume envolvente e seta da frente no chão, de `frameOf`                                                                                         |
| `object-drag.ts`        | O gesto do R-10, com estado em referência                                                                                                                   |

Regras:

- A camada fica fora de `HouseModel`. Uma operação de objeto não muda `scene` nem `sceneVersion` da store, e por isso a casa não é desenhada de novo (SC-013). Um contador de reconstruções da casa, só em teste, prova isso.
- Cada `<mesh>` tem `userData.parts` com os trechos da malha, no mesmo formato que `ElementPicker` já lê. `elementAt` ganha o caso `role: "object"` → `{ kind: "object", objectId }`.
- A visibilidade segue o modo, como a casa: o esconder paredes da visão 3D não esconde objetos. Na visão interna, os objetos aparecem.
- Materiais: no máximo dois para todo o mobiliário, criados uma vez com os da cena: o fosco opaco e a variante com `polygonOffset` para objetos rentes ao piso. Mudar a elevação pode trocar o material usado, sem nova instância e sem refazer a geometria. Nenhum material é criado nem descartado por objeto.
- Remover um objeto desmonta o `<group>`, e o R3F descarta só a geometria filha, nunca os materiais compartilhados. A sonda de buffers da SPEC-003 conta geometrias e texturas depois de 100 inserções e remoções (SC-017).
- Sombras: o mapa é refeito depois de cada alteração confirmada de objeto e ao terminar um arraste. Durante o arraste, o objeto arrastado não projeta sombra (R-08).
- Perda de contexto: o fluxo da SPEC-003 refaz a cena inteira, objetos incluídos, a partir da casa. Um arraste em andamento é cancelado (EC-26).
