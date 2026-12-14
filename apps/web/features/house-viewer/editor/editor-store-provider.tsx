"use client";

import type { House } from "@repo/editor/house";
import { createContext, use, useState, type ReactNode } from "react";
import { useStore } from "zustand";

import {
  createEditorStore,
  type EditorStore,
  type EditorStoreApi,
} from "./editor-store";

const EditorStoreContext = createContext<EditorStoreApi | null>(null);

/** Uma store por instância do Provider: nada é compartilhado entre requisições no SSR (R-17). */
export function EditorStoreProvider({
  house,
  children,
}: {
  house: House;
  children: ReactNode;
}) {
  const [store] = useState(() => createEditorStore(house));
  return <EditorStoreContext value={store}>{children}</EditorStoreContext>;
}

/** Leitura com seletor granular: o componente só renderiza de novo quando a fatia muda (FR-122). */
export function useEditorStore<T>(selector: (state: EditorStore) => T): T {
  return useStore(useEditorStoreApi(), selector);
}

/** A store em si, para quem age sem observar, como o caminho único de confirmação. */
export function useEditorStoreApi(): EditorStoreApi {
  const store = use(EditorStoreContext);
  if (!store)
    throw new Error("useEditorStore precisa de um EditorStoreProvider.");
  return store;
}
