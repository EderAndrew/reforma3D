/**
 * O botão "Aplicar" some com o valor aplicado, e o foco não pode sumir com ele: ao terminar, ele volta ao campo. Mas a
 * alteração termina depois, e a pessoa pode já estar em outro lugar. Tirar o foco dela mandaria o que digita para o
 * campo errado. Chame antes de aplicar, e chame o que volta ao terminar.
 */
export function rememberFocus(): (field: HTMLElement | null) => void {
  const before = document.activeElement;
  return (field) => {
    const now = document.activeElement;
    const isLost = now === null || now === document.body;
    if (isLost || now === before) field?.focus();
  };
}
