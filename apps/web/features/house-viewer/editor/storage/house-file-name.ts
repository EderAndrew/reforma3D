/**
 * Nome do arquivo baixado: `casa-reforma3d-AAAA-MM-DD-HHmm.json`, em horário local de 24 horas, sem o nome nem outro dado
 * do projeto (contracts/house-file.md § Arquivo). Não é único no mesmo minuto.
 */
export function houseFileName(date: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  const day = `${String(date.getFullYear()).padStart(4, "0")}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  return `casa-reforma3d-${day}-${two(date.getHours())}${two(date.getMinutes())}.json`;
}
