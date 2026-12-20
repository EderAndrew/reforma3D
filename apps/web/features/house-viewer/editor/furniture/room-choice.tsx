"use client";

import { useId } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import type { InsertionRoom, RoomOption } from "./insertion-room";

export const NO_ROOMS_TEXT =
  "Esta casa ainda não tem ambientes com medidas para receber objetos.";

/**
 * O ambiente da inserção (SPEC-005, FR-051, P-05, EC-03, EC-04, contracts/ui-furniture.md § Catálogo). Com um ambiente
 * proposto, uma linha diz qual é e oferece "Trocar ambiente". Sem ele, ou ao trocar, a linha vira um grupo de opções.
 * Uma casa sem ambientes com medidas só recebe a explicação.
 */
export function RoomChoice({
  current,
  options,
  isChanging,
  onChange,
  onChoose,
}: {
  current: InsertionRoom;
  options: readonly RoomOption[];
  /** A pessoa pediu "Trocar ambiente". */
  isChanging: boolean;
  onChange: () => void;
  onChoose: (roomId: string) => void;
}) {
  const id = useId();
  if (current.kind === "none")
    return <p className="text-sm text-muted-foreground">{NO_ROOMS_TEXT}</p>;
  if (current.kind === "room" && !isChanging)
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-sm">
          Os objetos entram em:{" "}
          <strong className="font-semibold">{current.room.name}</strong>
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onChange}>
          Trocar ambiente
        </Button>
      </div>
    );
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">
        Escolha o ambiente onde o objeto vai entrar
      </legend>
      <RadioGroup
        value={current.kind === "room" ? current.room.roomId : ""}
        onValueChange={onChoose}
      >
        {options.map(({ roomId, name }) => (
          <div key={roomId} className="flex items-center gap-2">
            <RadioGroupItem value={roomId} id={`${id}-${roomId}`} />
            <Label htmlFor={`${id}-${roomId}`}>{name}</Label>
          </div>
        ))}
      </RadioGroup>
    </fieldset>
  );
}
