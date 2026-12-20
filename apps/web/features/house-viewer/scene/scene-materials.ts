"use client";

import { useEffect, useState } from "react";
import { DoubleSide, MeshBasicMaterial, MeshLambertMaterial } from "three";

import { GLASS_OPACITY } from "./palette";

export interface SceneMaterials {
  /** Fosco, para tudo o que é opaco. A cor vem de cada vértice (FR-081). */
  readonly opaque: MeshLambertMaterial;
  readonly glass: MeshBasicMaterial;
  /**
   * O fosco dos objetos rentes ao piso, com `polygonOffset` para a face de cima não tremular sobre ele (SPEC-005, R-08).
   * É um dos dois materiais de todo o mobiliário: nenhum é criado por objeto.
   */
  readonly flush: MeshLambertMaterial;
}

function createSceneMaterials(): SceneMaterials {
  return {
    opaque: new MeshLambertMaterial({
      vertexColors: true,
      // Os contatos entre paredes não são desenhados: só com as costas no mapa de sombra, a luz vazaria nos cantos.
      shadowSide: DoubleSide,
    }),
    flush: new MeshLambertMaterial({
      vertexColors: true,
      shadowSide: DoubleSide,
      polygonOffset: true,
      // Negativo, para o objeto vir na frente do piso que ele cobre.
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    glass: new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: GLASS_OPACITY,
      // Cada vidro é um só plano, visto dos dois lados.
      side: DoubleSide,
      forceSinglePass: true,
      // Um vidro não esconde outro nem o que está atrás, qualquer que seja a ordem do desenho (EC-47).
      depthWrite: false,
    }),
  };
}

/**
 * Os dois materiais da cena, qualquer que seja a quantidade de paredes (FR-083). Chegam aos objetos por propriedade, e
 * o R3F não descarta o que chega assim (R-10): trocar de projeto os mantém, e só a saída da cena os libera (EC-43).
 */
export function useSceneMaterials(): SceneMaterials {
  const [materials] = useState(createSceneMaterials);
  useEffect(
    () => () => {
      materials.opaque.dispose();
      materials.glass.dispose();
      materials.flush.dispose();
    },
    [materials],
  );
  return materials;
}
