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
