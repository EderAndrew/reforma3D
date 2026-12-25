"use client";

import { useEffect, useState } from "react";

type Distances = typeof import("@repo/spatial-validation/distances");

/**
 * O pacote das distâncias, carregado só quando alguém precisa dele, para a abertura não esperar (FR-125). `null` enquanto
 * não chegou: sem ele, o resumo já diz que a conferência está indisponível.
 */
export function useDistancesModule(isNeeded: boolean): Distances | null {
  const [loaded, setLoaded] = useState<Distances | null>(null);
  useEffect(() => {
    if (!isNeeded) return;
    let isCurrent = true;
    import("@repo/spatial-validation/distances").then(
      (module) => {
        if (isCurrent) setLoaded(module);
      },
      () => undefined,
    );
    return () => {
      isCurrent = false;
    };
  }, [isNeeded]);
  return loaded;
}
