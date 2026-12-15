/** Entrega um texto como arquivo, só no navegador. Nada sai da máquina: o arquivo é montado e baixado localmente. */
export function downloadText(fileName: string, text: string): void {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/json;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // O download já começou: a URL temporária pode ser liberada logo depois.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}
