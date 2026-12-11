"use client";

import { createContext, use, useState, type ReactNode } from "react";
import { useStore } from "zustand";

import {
  createDiagnosticStore,
  type DiagnosticStore,
} from "./diagnostic-store";

type DiagnosticStoreApi = ReturnType<typeof createDiagnosticStore>;

const DiagnosticStoreContext = createContext<DiagnosticStoreApi | null>(null);

/** Uma store por instância do Provider: nada é compartilhado entre requisições no SSR (R-17). */
export function DiagnosticStoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createDiagnosticStore);
  return (
    <DiagnosticStoreContext value={store}>{children}</DiagnosticStoreContext>
  );
}

/** Leitura com seletor granular: o componente só re-renderiza quando a fatia muda. */
export function useDiagnosticStore<T>(
  selector: (state: DiagnosticStore) => T,
): T {
  const store = use(DiagnosticStoreContext);
  if (!store) {
    throw new Error(
      "useDiagnosticStore precisa de um DiagnosticStoreProvider.",
    );
  }
  return useStore(store, selector);
}
