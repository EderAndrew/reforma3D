/**
 * Conferência da T098 em qualquer navegador, sem automação. Com `pnpm start` no ar, rode
 * `node specs/004-interactive-residential-editor/validation/browser-check/serve.mjs <pasta de saída>` e abra
 * http://localhost:3100/visualizacao?check=nome no navegador. O resultado e as imagens saem na pasta.
 *
 * Só repassa a página de produção, com a CSP dela, e acrescenta `check.js` com o nonce da própria resposta.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";

const APP = "http://localhost:3000";
const output = process.argv[2];
if (!output) throw new Error("Informe a pasta de saída.");
mkdirSync(output, { recursive: true });
const script = new URL("./editor-check.js", import.meta.url);

const bodyOf = async (request) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks);
};

createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost:3100");
  if (url.pathname === "/__editor-check.js") {
    response.writeHead(200, { "content-type": "text/javascript" });
    response.end(readFileSync(script));
    return;
  }
  if (url.pathname === "/__report") {
    const name = (url.searchParams.get("name") ?? "").replace(/[^\w.-]/g, "");
    writeFileSync(join(output, name), await bodyOf(request));
    console.log(name);
    response.writeHead(204).end();
    return;
  }
  const answer = await fetch(APP + url.pathname + url.search, {
    headers: { accept: request.headers.accept ?? "*/*" },
  });
  const headers = Object.fromEntries(answer.headers);
  delete headers["content-encoding"];
  delete headers["content-length"];
  delete headers["transfer-encoding"];
  let body = Buffer.from(await answer.arrayBuffer());
  if (headers["content-type"]?.startsWith("text/html")) {
    const nonce = /'nonce-([^']+)'/.exec(
      headers["content-security-policy"] ?? "",
    )?.[1];
    body = Buffer.from(
      body
        .toString()
        .replace(
          /<head[^>]*>/,
          (head) =>
            `${head}<script nonce="${nonce}" src="/__editor-check.js"></script>`,
        ),
    );
  }
  response.writeHead(answer.status, headers);
  response.end(body);
}).listen(3100, "127.0.0.1", () => {
  console.log("http://localhost:3100/visualizacao?check=nome");
});
