/**
 * Os rótulos do histórico e os anúncios de cada operação sobre objetos (SPEC-005, FR-164, contracts/ui-furniture.md
 * § Anúncios e rótulos do histórico). Funções puras, e um só lugar: o rótulo é o texto que o botão "Desfazer: …" diz, e
 * o anúncio é o que se diz ao aplicar. Os dois citam o nome do objeto, que é da pessoa e de gêneros diferentes, e por
 * isso o nome vem antes da medida ("Sofá, largura") e não depois de "do" ou "da".
 */
import { formatLength } from "../../format";

import { DIRECTION_TEXTS, STEP_TEXTS } from "./move-texts";
import type { RotateTurn } from "./rotate-texts";
import type { MoveDirection, MoveDistance } from "./move-texts";
import type { ObjectMeasure } from "./size-texts";

const MEASURE_LABELS: Readonly<Record<ObjectMeasure, string>> = {
  width: "Largura",
  depth: "Profundidade",
  height: "Altura",
  elevation: "Altura do chão",
};

/** O nome da medida em minúsculas, para o rótulo do passo: "Sofá, largura". */
const measureWord = (measure: ObjectMeasure): string =>
  MEASURE_LABELS[measure].toLowerCase();

const TURN_WORDS: Readonly<Record<RotateTurn, string>> = {
  left: "para a esquerda",
  right: "para a direita",
};

/** Inserir e duplicar nomeiam o objeto novo, que já tem o nome com número ("Sofá 2"). */
export const insertedLabel = (name: string): string => `inserir ${name}`;
export const insertedAnnouncement = (name: string, roomName: string): string =>
  `${name} inserido na ${roomName}`;

export const removedLabel = (name: string): string => `remover ${name}`;
export const removedAnnouncement = (name: string): string =>
  `${name} removido. Use Desfazer para trazer de volta`;

export const duplicatedLabel = (name: string): string => `duplicar ${name}`;
export const duplicatedAnnouncement = (copyName: string): string =>
  `Cópia criada: ${copyName}`;

export const movedStepLabel = (
  name: string,
  distance: MoveDistance,
  direction: MoveDirection,
): string =>
  `mover ${name} ${STEP_TEXTS[distance]} ${DIRECTION_TEXTS[direction]}`;
export const movedStepAnnouncement = (
  name: string,
  distance: MoveDistance,
  direction: MoveDirection,
): string =>
  `${name} movido ${STEP_TEXTS[distance]} ${DIRECTION_TEXTS[direction]}`;

/** Soltar um arraste: uma só alteração, com a posição absoluta (FR-082). */
export const draggedLabel = (name: string): string => `mover ${name}`;
export const draggedAnnouncement = (name: string): string => `${name} movido`;

export const takenToRoomLabel = (name: string, roomName: string): string =>
  `levar ${name} para ${roomName}`;
export const takenToRoomAnnouncement = (
  name: string,
  roomName: string,
): string => `${name} levado para ${roomName}`;

export const turnedLabel = (name: string, turn: RotateTurn): string =>
  `girar ${name} 90° ${TURN_WORDS[turn]}`;
export const rotatedLabel = (name: string): string => `${name}, giro`;
/** Depois de girar, pelos botões ou pelo campo: "Sofá girado para 90°". */
export const rotatedAnnouncement = (name: string, deg: number): string =>
  `${name} girado para ${String(deg)}°`;

export const resizedLabel = (name: string, measure: ObjectMeasure): string =>
  `${name}, ${measureWord(measure)}`;
/** "Sofá, largura: 2,40 m". */
export const resizedAnnouncement = (
  name: string,
  measure: ObjectMeasure,
  valueMm: number,
): string => `${name}, ${measureWord(measure)}: ${formatLength(valueMm)}`;

export const restoredLabel = (name: string): string =>
  `medidas padrão de ${name}`;
export const restoredAnnouncement = (name: string): string =>
  `Medidas padrão de ${name} restauradas`;

export const elevatedLabel = (name: string): string =>
  resizedLabel(name, "elevation");

export const paintedLabel = (name: string): string => `cor de ${name}`;
export const paintedAnnouncement = (name: string, color: string): string =>
  `${name}, cor: ${color}`;

export const renamedLabel = (previousName: string): string =>
  `nome de ${previousName}`;
export const renamedAnnouncement = (name: string): string =>
  `Nome alterado para ${name}`;
