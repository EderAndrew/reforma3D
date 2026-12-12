/**
 * Detecta WebGL 2 num canvas descartável e libera o contexto logo em seguida (FR-070).
 * Só roda no navegador.
 */
export function canUseWebGL2(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2");
    if (!context) return false;
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
