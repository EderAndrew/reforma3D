# Contrato: extensão do Geometry Core para edição

**Status**: G1 a G5 **aprovadas** pelo responsável em 2026-12-13 (FR-002, FR-161). Qualquer outra mudança em `packages/geometry` exige nova aprovação. São entregues sozinhas, no PR 0 (etapa 004.0). Motivos em [research.md](../research.md), R-02, R-03 e R-09.

Só acrescenta. Nenhum campo, código de erro, limite, tolerância, schema ou valor de fixture existente muda. Todas as funções são puras, esperam um projeto já validado e não alteram a entrada.

| #   | Subcaminho           | O que                           | Sem ela                                                          |
| --- | -------------------- | ------------------------------- | ---------------------------------------------------------------- |
| G1  | `/move-wall`         | `wallMoveOf` e `moveWall`       | Encontros e regras seriam repetidos no editor. **Indispensável** |
| G2  | `/opening-links`     | `changedOpeningLinks`           | Sem segunda conferência da intenção. **Indispensável**           |
| G3  | `/clearances`        | `clearancesOf`                  | A pessoa veria coordenadas ao confirmar. **Indispensável**       |
| G4  | `/pending-positions` | `pendingPositionsOf`            | Repetiria a busca do que está apoiado na parede                  |
| G5  | `/opening-position`  | `openingGapOf` e `offsetForGap` | A interface faria a conta do canto ao eixo                       |

G1 e G4 usam o mesmo módulo interno, que acha o que está ligado a uma parede.

## G1 — Deslocar uma parede

```ts
type WallMove =
  | { readonly available: true; readonly sides: readonly MoveSide[] }
  | { readonly available: false; readonly reason: FixedReason; readonly by: EntityRef | null };
/** O lado para onde a parede vai, e os ambientes que encolhem. Vazio quando é para fora. */
interface MoveSide { readonly side: WallSide; readonly roomIds: readonly string[] }

type FixedReason = "wall-not-found" | "not-orthogonal" | "free-end" | "not-perpendicular" | "boundary-not-perpendicular";

wallMoveOf(project: Project, wallId: string): WallMove

moveWall(project: Project, move: { wallId: string; side: WallSide; distanceMm: number }):
  | { ok: true; project: Project; changed: readonly MeasurementRef[] }
  | { ok: false; reason: FixedReason | "invalid-distance" | "blocked" | "linked-wall-consumed" | "support-lost"; by: EntityRef | null }
```

| Regra da spec | Conta                                                                                                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-01          | Os dois pontos têm o mesmo X ou o mesmo Y, dentro de `COMPUTATION_EPSILON_MM`. As duas pontas se apoiam em outra parede                                                                        |
| R-02, R-05    | Uma ponta está apoiada quando dista até `COINCIDENCE_TOLERANCE_MM` do eixo. O desvio que houver é mantido                                                                                      |
| R-03          | Toda parede ligada, e todo limite virtual ligado, está alinhado ao outro eixo                                                                                                                  |
| R-04          | Depois do deslocamento, a ponta continua sobre a parede em que se apoia                                                                                                                        |
| R-06          | Se o início da parede ligada anda, a posição de cada abertura dela é compensada. Se só o fim anda, nada muda                                                                                   |
| R-07          | O retângulo entre a posição atual e a nova não toca parede não ligada, não contém limite virtual não ligado e, com a meia espessura, não invade vão de parede ligada. Encostar no vão é aceito |
| R-07          | Nenhuma parede ligada fica com menos de `MIN_WALL_LENGTH_MM` nem se inverte                                                                                                                    |
| R-09          | Só o que está em `changed` muda: pontas da parede com origem `user`, e o resto, `derived`. Tudo em `changed` fica `unconfirmed`                                                                |

- `blocked` traz o **primeiro** obstáculo no caminho e, em empate, o de menor identificador.
- `distanceMm` precisa ser finita e maior que zero.
- O resultado é um **candidato**: quem chama ainda passa por `validateProject` e por G2. R-08 é garantida pelas duas.
- Recusas não são `Issue`: a lista de códigos da SPEC-002 não muda.
- `EntityRef` e `MeasurementRef` ficam em `/project`, porque G1 e G4 usam os dois.

**Completado na implementação e confirmado pelo responsável em 2026-12-13**: o contrato aprovado não tinha motivo para dois casos.

- `wall-not-found`: o contrato pedia o teste de parede inexistente, sem dizer a resposta.
- `support-lost`: a regra R-04 da spec recusa quando a ponta sairia da parede que a sustenta. Acontece quando essa parede termina em ponta solta. `linked-wall-consumed` diria que ela some, o que é falso.

## G2 — `changedOpeningLinks(before: Analysis, after: Analysis): readonly string[]`

Identificadores das aberturas que deixaram de dar, em cada lado, para o mesmo espaço. Uma abertura entre ambientes integrados compara o conjunto de espaços de cada lado. Vazio quando nada mudou.

## G3 — `clearancesOf(project: Project, analysis: Analysis, wallId: string): readonly Clearance[]`

```ts
interface Clearance {
  readonly side: WallSide;
  readonly roomId: string;
  /** Face a face. `null` quando não há face paralela à vista. */
  readonly opposite: {
    readonly wallId: string;
    readonly distanceMm: number;
  } | null;
  readonly stretchLengthMm: number;
}
```

- Um item por lado e ambiente. Ambientes ligados por limite virtual são um só espaço, e o item diz o ambiente da face.
- Escolhe a face vista pelo maior trecho e, em empate, a mais próxima e a de menor identificador. Pedaços do mesmo lado no mesmo ambiente são somados.
- Serve à lista de revisão e à prévia do deslocamento, chamada com o projeto atual e com o proposto. Quem compara casa os itens por lado e ambiente e, se a parede oposta mudar, mostra as duas.
- É medida derivada. Não é cota, não confirma nada e não serve para encaixe de móveis.

## G4 — `pendingPositionsOf(project: Project, wallId: string): readonly PendingPosition[]`

```ts
interface PendingPosition {
  readonly ref: MeasurementRef;
  readonly value: Point | number;
  readonly source: Measurement["source"];
  /** A outra parede, quando é a ponta de uma parede em um encontro. */
  readonly sharedWith: readonly string[];
  /** Se a outra parede tem outra ponta pendente. */
  readonly othersPending: boolean;
}
type MeasurementRef = {
  readonly entity: "wall" | "opening" | "virtualBoundary";
  readonly id: string;
  readonly field: string;
};
```

Inclui só o que não está confirmado: as pontas da parede, as pontas de paredes e limites virtuais apoiadas nela, e a posição das aberturas das paredes cujo **início** se apoia na parede ou é ponta dela, **mesmo que essa ponta já esteja confirmada**. Ordem fixa: parede, outras paredes, limites, aberturas, por identificador.

## G5 — Posição pelo canto

- `openingGapOf(analysis, openingId): { side; roomId: string | null; gapMm; cornerWallId: string | null } | null`: distância, na face, do canto do trecho até a borda de **início** da abertura. Usa uma face voltada para um ambiente e cujo canto seja de parede, e não de limite virtual. Se as duas servirem, a esquerda. Se nenhuma servir, `cornerWallId` é `null`, e o texto diz "início do trecho".
- `offsetForGap(project, analysis, openingId, gapMm): number | null`: a posição no eixo que dá essa distância.

Ida e volta preservam a posição dentro de `COMPUTATION_EPSILON_MM`.

## Regressão obrigatória

- Os testes atuais passam sem alteração, exceto a lista exata de símbolos de `tests/public-contract.test.ts`.
- Nenhuma mudança em `fixtures.md`, `errors.md` e `project-schema.md` da SPEC-002. `public-api.md` e o README ganham os subcaminhos.
- Propriedades com plantas geradas: mesmas identidades e ligações, ida e volta devolve as coordenadas, resultado igual com a parede invertida e com as listas em outra ordem.
- Entrada hostil: distância não finita, zero, negativa e enorme. Parede inexistente.
- `bench` repetido. A análise existente não deve mudar, e um aumento acima de 25% volta ao responsável.
