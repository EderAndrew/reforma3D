"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import { useId } from "react";

import { Button } from "@/components/ui/button";

import { CAMERA, type CommandCamera } from "./scene/camera-commands";
import type { ViewMode } from "./view-state";

interface Direction {
  readonly name: string;
  readonly command: (typeof CAMERA)[keyof typeof CAMERA];
  readonly Icon: LucideIcon;
  /** Lugar na cruz de três colunas. */
  readonly place: string;
}

const PLACES = {
  up: { Icon: ArrowUp, place: "col-start-2 row-start-1" },
  left: { Icon: ArrowLeft, place: "col-start-1 row-start-2" },
  right: { Icon: ArrowRight, place: "col-start-3 row-start-2" },
  down: { Icon: ArrowDown, place: "col-start-2 row-start-3" },
};

const TURN: readonly Direction[] = [
  { name: "Inclinar para cima", command: CAMERA.tiltUp, ...PLACES.up },
  { name: "Girar para a esquerda", command: CAMERA.turnLeft, ...PLACES.left },
  { name: "Girar para a direita", command: CAMERA.turnRight, ...PLACES.right },
  { name: "Inclinar para baixo", command: CAMERA.tiltDown, ...PLACES.down },
];
const MOVE: readonly Direction[] = [
  { name: "Mover para cima", command: CAMERA.moveUp, ...PLACES.up },
  { name: "Mover para a esquerda", command: CAMERA.moveLeft, ...PLACES.left },
  { name: "Mover para a direita", command: CAMERA.moveRight, ...PLACES.right },
  { name: "Mover para baixo", command: CAMERA.moveDown, ...PLACES.down },
];

/**
 * Botões da câmera, com os movimentos que o modo permite (FR-115, NFR-003, contracts/ui-visualization.md § Controles).
 * Fazem pelo teclado o mesmo que o ponteiro faz na cena. A câmera não é estado da interface: aqui não se sabe onde ela
 * está, nem se chegou a um limite.
 */
export function CameraControls({
  mode,
  disabled,
  onCommand,
}: {
  mode: ViewMode;
  /** Sem cena, não há câmera. */
  disabled: boolean;
  onCommand: CommandCamera;
}) {
  const id = useId();
  const noZoomId = `${id}-no-zoom`;
  const canZoom = mode !== "interior";
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="mt-5 border-t border-border pt-5"
    >
      <p id={id} className="text-sm font-semibold">
        Câmera
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="grid shrink-0 grid-cols-3 gap-1">
          {(mode === "top" ? MOVE : TURN).map(
            ({ name, command, Icon, place }) => (
              <Button
                // Pelo lugar: trocar de modo muda o que o botão faz, e não o botão.
                key={place}
                type="button"
                variant="outline"
                size="icon-lg"
                aria-label={name}
                title={name}
                disabled={disabled}
                className={place}
                onClick={() => {
                  onCommand(command);
                }}
              >
                <Icon aria-hidden="true" />
              </Button>
            ),
          )}
        </div>
        {/* Em telas muito estreitas, vai para baixo da cruz. */}
        <div className="flex flex-1 basis-29 flex-col gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="justify-start"
            disabled={disabled || !canZoom}
            aria-describedby={canZoom ? undefined : noZoomId}
            onClick={() => {
              onCommand(CAMERA.zoomIn);
            }}
          >
            <ZoomIn aria-hidden="true" />
            Aproximar
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="justify-start"
            disabled={disabled || !canZoom}
            aria-describedby={canZoom ? undefined : noZoomId}
            onClick={() => {
              onCommand(CAMERA.zoomOut);
            }}
          >
            <ZoomOut aria-hidden="true" />
            Afastar
          </Button>
        </div>
      </div>
      {!canZoom && (
        <p id={noZoomId} className="mt-3 text-sm text-muted-foreground">
          A visão interna não aproxima nem afasta.
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="mt-3 w-full"
        disabled={disabled}
        onClick={() => {
          onCommand(CAMERA.restore);
        }}
      >
        <RotateCcw aria-hidden="true" />
        Restaurar câmera
      </Button>
    </div>
  );
}
