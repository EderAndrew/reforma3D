// @ts-check
import { execSync } from "node:child_process";

/**
 * Confere as licenças de todas as dependências do monorepo (SEC-031, research R-11).
 * Falha em licença fora da allowlist. As sinalizadas não falham, mas exigem revisão registrada em
 * SECURITY.md § Licenças.
 */

/** Compatíveis com uso comercial. */
const ALLOWED = new Set([
  "MIT",
  "ISC",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "0BSD",
  "BlueOak-1.0.0",
  "CC0-1.0",
  "CC-BY-4.0",
  "Python-2.0",
  "Unlicense",
]);

const FLAGGED = new Set(["MPL-2.0", "Unknown"]);

/** LGPL só é aceita nos binários do sharp, dependência opcional do Next. Qualquer outra reprova. */
const FLAGGED_LGPL_PREFIX = "@img/sharp-";

/** @typedef {{ name: string, versions: string[] }} LicensedPackage */

/**
 * @param {string} license
 * @param {LicensedPackage} pkg
 * @returns {"allowed" | "flagged" | "rejected"}
 */
function classify(license, pkg) {
  if (ALLOWED.has(license)) return "allowed";
  if (FLAGGED.has(license)) return "flagged";
  if (
    license.includes("LGPL-3.0-or-later") &&
    pkg.name.startsWith(FLAGGED_LGPL_PREFIX)
  )
    return "flagged";
  return "rejected";
}

// `-r` é essencial: sem ele o pnpm lista só as dependências da raiz.
const output = execSync("pnpm -r licenses list --json", {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
/** @type {Record<string, LicensedPackage[]>} */
const report = JSON.parse(output);

/** @type {{ allowed: string[], flagged: string[], rejected: string[] }} */
const result = { allowed: [], flagged: [], rejected: [] };
for (const [license, packages] of Object.entries(report)) {
  for (const pkg of packages) {
    const line = `  ${license}  ${pkg.name}@${pkg.versions.join(", ")}`;
    result[classify(license, pkg)].push(line);
  }
}

if (result.allowed.length === 0) {
  console.error("Nenhuma dependência listada. Rode `pnpm install` antes.");
  process.exit(1);
}

console.log(`Licenças permitidas: ${result.allowed.length} pacotes.`);
if (result.flagged.length > 0) {
  console.log("\nSinalizadas para revisão (SECURITY.md § Licenças):");
  console.log(result.flagged.join("\n"));
}
if (result.rejected.length > 0) {
  console.error("\nFora da allowlist:");
  console.error(result.rejected.join("\n"));
  process.exit(1);
}
