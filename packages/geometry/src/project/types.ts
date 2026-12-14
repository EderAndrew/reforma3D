import type { DraftDocument, ProjectDocument } from "./schema.ts";

/**
 * Tipos do modelo, derivados do schema. Só leitura: nenhuma operação altera os dados (FR-121).
 * O tipo não prova que um projeto é válido. Só a validação prova.
 */

type DeepReadonly<T> = T extends object
  ? { readonly [Key in keyof T]: DeepReadonly<T[Key]> }
  : T;

/** Retira das medidas a opção "desconhecida", que só existe em rascunho (FR-091). */
type Known<T> = T extends { status: "unknown" }
  ? never
  : T extends object
    ? { [Key in keyof T]: Known<T[Key]> }
    : T;

export type Project = DeepReadonly<Known<ProjectDocument>>;

/** Pode estar incompleto ou inconsistente, e nunca vale como projeto (FR-094, FR-108). */
export type Draft = DeepReadonly<DraftDocument>;

export type Wall = Project["walls"][number];

/** O que define a parede em planta. */
export type WallPlan = Pick<Wall, "id" | "start" | "end" | "thickness">;

/** Entidades em que uma medida ainda pode ser desconhecida. As de um projeto também servem. */
export type DraftWall = Draft["walls"][number];
export type DraftOpening = Draft["openings"][number];
export type DraftVirtualBoundary = Draft["virtualBoundaries"][number];

export type Room = Project["rooms"][number];

/** Porta, janela ou passagem em uma parede. A passagem nunca é tratada como porta (FR-076). */
export type Opening = Project["openings"][number];

export type OpeningType = Opening["type"];

/** Separa dois ambientes sem parede. Não tem espessura nem altura (FR-067). */
export type VirtualBoundary = Project["virtualBoundaries"][number];

/** Distância declarada entre duas faces. É comparada com a geometria e nunca a altera (FR-099). */
export type Dimension = Project["dimensions"][number];

/** Medida de entrada com valor, origem e confirmação. Comprimentos em milímetros. */
export type Measurement = Wall["thickness"];

/** Olhando do início para o fim da parede (ADR-0005). */
export type WallSide = "left" | "right";

/** Um lado de uma parede, como o ambiente o cita. */
export type WallFace = Room["walls"][number];

/** Uma entidade do projeto, citada por tipo e identificador (SPEC-004). */
export interface EntityRef {
  readonly entity: "wall" | "opening" | "virtualBoundary";
  readonly id: string;
}

/** Uma medida de entrada, como `start` de uma parede ou `offset` de uma abertura (SPEC-004). */
export interface MeasurementRef extends EntityRef {
  readonly field: string;
}
