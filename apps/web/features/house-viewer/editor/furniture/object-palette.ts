/**
 * A paleta de cores principais dos objetos (SPEC-005, FR-110, R-14): as cores iniciais distintas do catálogo e seis
 * neutras, cada uma com nome, para a cor nunca ser a única informação. A ordem é a da tela. Quem muda uma cor inicial do
 * catálogo sem nomeá-la aqui quebra `object-palette.test.ts`.
 */
export interface ObjectSwatch {
  readonly name: string;
  /** `#rrggbb` minúsculo. */
  readonly color: string;
}

export const OBJECT_SWATCHES: readonly ObjectSwatch[] = Object.freeze([
  { name: "Branco", color: "#ffffff" },
  { name: "Gelo", color: "#eef0ec" },
  { name: "Cinza claro", color: "#cfd3d0" },
  { name: "Grafite", color: "#3a3d40" },
  { name: "Preto", color: "#1c1c1c" },
  { name: "Madeira escura", color: "#4a3b30" },
  { name: "Cinza", color: "#6b6f72" },
  { name: "Cinza médio", color: "#c9ccce" },
  { name: "Mostarda", color: "#c49a45" },
  { name: "Madeira", color: "#a0785a" },
  { name: "Carvão", color: "#2b2b2b" },
  { name: "Creme", color: "#e8dfd0" },
  { name: "Madeira clara", color: "#dcbf9c" },
  { name: "Porcelana", color: "#f4f4f2" },
  { name: "Terracota", color: "#b86b4b" },
  { name: "Verde folha", color: "#5f8a4e" },
  { name: "Azul petróleo", color: "#3f6e7a" },
]);

/** O nome da cor, ou o próprio código quando não está na paleta. */
export const swatchNameOf = (color: string): string =>
  OBJECT_SWATCHES.find((swatch) => swatch.color === color)?.name ?? color;

/** A luminância relativa do WCAG de um `#rrggbb`. */
export function luminanceOf(color: string): number {
  const channel = (start: number): number => {
    const value = parseInt(color.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** A marca da amostra em uso é branca sobre cor escura, e escura sobre cor clara. */
export const needsLightMark = (color: string): boolean =>
  luminanceOf(color) < 0.18;
