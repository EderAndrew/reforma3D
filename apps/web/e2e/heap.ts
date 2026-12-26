import type { CDPSession } from "@playwright/test";

interface Snapshot {
  readonly snapshot: {
    readonly meta: {
      readonly node_fields: readonly string[];
      readonly node_types: readonly [readonly string[], ...unknown[]];
    };
  };
  readonly nodes: readonly number[];
}

const APP_TYPES = new Set([
  "object",
  "closure",
  "array",
  "string",
  "concatenated string",
  "sliced string",
  "number",
  "regexp",
]);

/** A memória viva depois da coleta de lixo, em KB, e quantos objetos e funções existem. */
export async function memoryOf(cdp: CDPSession) {
  await cdp.send("HeapProfiler.collectGarbage");
  await cdp.send("HeapProfiler.collectGarbage");
  const { usedSize } = await cdp.send("Runtime.getHeapUsage");
  const chunks: string[] = [];
  const collect = ({ chunk }: { chunk: string }) => {
    chunks.push(chunk);
  };
  cdp.on("HeapProfiler.addHeapSnapshotChunk", collect);
  await cdp.send("HeapProfiler.takeHeapSnapshot", { reportProgress: false });
  cdp.off("HeapProfiler.addHeapSnapshotChunk", collect);
  const { snapshot, nodes } = JSON.parse(chunks.join("")) as Snapshot;
  const { node_fields: fields, node_types: types } = snapshot.meta;
  const typeAt = fields.indexOf("type");
  const sizeAt = fields.indexOf("self_size");
  const bytes = { app: 0, code: 0, other: 0 };
  const count = { objects: 0, closures: 0 };
  for (let at = 0; at < nodes.length; at += fields.length) {
    const type = types[0][nodes[at + typeAt] ?? 0] ?? "";
    const size = nodes[at + sizeAt] ?? 0;
    if (APP_TYPES.has(type)) bytes.app += size;
    else if (type === "code") bytes.code += size;
    else bytes.other += size;
    if (type === "object") count.objects += 1;
    if (type === "closure") count.closures += 1;
  }
  return {
    usedKb: Math.round(usedSize / 1024),
    appKb: Math.round(bytes.app / 1024),
    codeKb: Math.round(bytes.code / 1024),
    otherKb: Math.round(bytes.other / 1024),
    ...count,
  };
}
