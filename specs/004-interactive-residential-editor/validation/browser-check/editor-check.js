/**
 * Conferência do editor (T098), em um navegador comum e sem automação. Roda dentro de `/visualizacao?check=nome`, pelo
 * `serve.mjs`, com a CSP de produção. Aciona a tela por eventos do DOM: os gestos são simulados, e o mouse, o toque e o
 * teclado reais não são conferidos. O resultado vai para a pasta de saída do `serve.mjs`, em `nome.json`.
 */
(async () => {
  const check = new URLSearchParams(location.search).get("check");
  if (!check) return;

  const results = [];
  const problems = { consoleErrors: [], pageErrors: [], csp: [] };
  const originalError = console.error.bind(console);
  console.error = (...args) => {
    problems.consoleErrors.push(args.map(String).join(" ").slice(0, 200));
    originalError(...args);
  };
  window.addEventListener("error", (event) =>
    problems.pageErrors.push(String(event.message).slice(0, 200)),
  );
  document.addEventListener("securitypolicyviolation", (event) =>
    problems.csp.push(`${event.violatedDirective} ${event.blockedURI}`),
  );

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const until = async (test, ms = 8000) => {
    const end = performance.now() + ms;
    for (;;) {
      const value = test();
      if (value) return value;
      if (performance.now() > end) throw new Error("tempo esgotado");
      await sleep(50);
    }
  };
  const step = async (name, run) => {
    try {
      const detail = await run();
      results.push({ name, ok: true, detail: detail ?? "" });
    } catch (error) {
      results.push({ name, ok: false, detail: String(error.message ?? error) });
    }
  };

  const textOf = (element) =>
    (element.textContent ?? "").replace(/\s+/g, " ").trim();
  const nameOf = (element) => {
    const label = element.getAttribute("aria-label");
    if (label) return label;
    const by = element.getAttribute("aria-labelledby");
    if (by)
      return by
        .split(" ")
        .map((id) => textOf(document.getElementById(id) ?? document.body))
        .join(" ");
    if (element.labels?.[0]) return textOf(element.labels[0]);
    return textOf(element);
  };
  const find = (selector, matcher, root = document) =>
    [...root.querySelectorAll(selector)].find((element) => {
      const name = nameOf(element);
      return matcher instanceof RegExp ? matcher.test(name) : name === matcher;
    });
  const region = (name) => find('section,[role="region"]', name);
  const button = (name, root = document) =>
    find('button,[role="button"],[role="menuitem"]', name, root);
  const type = (input, value) => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const key = (element, name) => {
    for (const kind of ["keydown", "keyup"])
      element.dispatchEvent(
        new KeyboardEvent(kind, { key: name, bubbles: true, cancelable: true }),
      );
  };
  const off = (element) =>
    element.disabled || element.getAttribute("aria-disabled") === "true";
  const openMenu = async (item) => {
    const summary = [...document.querySelectorAll("summary")].find((e) =>
      /^Arquivo/.test(textOf(e)),
    );
    if (!button(item)) summary.click();
    await until(() => button(item));
  };
  const status = () =>
    [...document.querySelectorAll('[role="status"]')].map(textOf).join(" | ");

  // O que sai do aplicativo: o blob do arquivo exportado e o seletor de arquivo, sem salvar nada no disco da pessoa.
  const blobs = [];
  const createObjectURL = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (blob) => {
    blobs.push(blob);
    return createObjectURL(blob);
  };
  const downloads = [];
  HTMLAnchorElement.prototype.click = function () {
    downloads.push({ download: this.download, href: this.href.slice(0, 5) });
  };
  let chooser = null;
  const originalClick = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (this.type === "file") chooser = this;
    else originalClick.call(this);
  };

  const phase = sessionStorage.getItem("editor-check-phase");
  const nameField = () => find("input", "Nome do projeto");
  await step("a página abre com o campo do nome e a cena", async () => {
    await until(() => nameField() && document.querySelector("canvas"), 20000);
    const gl = document.createElement("canvas").getContext("webgl2");
    return `WebGL 2: ${gl ? "sim" : "não"}; ${navigator.userAgent}`;
  });
  await sleep(1500);

  if (phase !== "2") {
    await step("os três modos mudam o modo atual", async () => {
      for (const name of [/superior/i, /interna/i, /3D/]) {
        const radio = find('[role="radio"],input[type="radio"]', name);
        radio.click();
        await until(
          () => radio.checked || radio.getAttribute("aria-checked") === "true",
        );
        await sleep(300);
      }
    });
    await step(
      "selecionar uma parede pela lista abre o painel dela",
      async () => {
        const wall = button(
          "Parede externa (Sala de estar, Quarto)",
          region("Elementos da casa"),
        );
        wall.click();
        await until(() => region("Elemento selecionado")?.querySelector("h3"));
        return textOf(region("Elemento selecionado").querySelector("h3"));
      },
    );
    await step(
      "altura 2,80: aplicar com Enter, anunciar e habilitar Desfazer",
      async () => {
        const field = find("input", /^Altura,/, region("Elemento selecionado"));
        type(field, "2,80");
        key(field, "Enter");
        await until(() => /Mudança aplicada/.test(status()));
        await until(() => !off(button(/^Desfazer/)));
        return status();
      },
    );
    await step("desfazer e refazer", async () => {
      button(/^Desfazer/).click();
      await until(() => off(button(/^Desfazer/)));
      button(/^Refazer/).click();
      await until(() => !off(button(/^Desfazer/)));
    });
    await step("pintar um lado da parede é um passo", async () => {
      button(
        /^Parede externa \(Sala de estar, Quarto\), lado:/,
        region("Elementos da casa"),
      ).click();
      await until(() =>
        find("button", /^Azul claro,/, region("Elemento selecionado")),
      );
      const swatch = find(
        "button",
        /^Azul claro,/,
        region("Elemento selecionado"),
      );
      swatch.click();
      await sleep(600);
      return swatch ? nameOf(swatch) : "sem cor";
    });
    await step("renomear o projeto grava neste navegador", async () => {
      const field = nameField();
      type(field, `Casa ${check}`);
      key(field, "Enter");
      await until(
        () => /Salvo neste navegador/.test(textOf(document.body)),
        8000,
      );
    });
    let exported = "";
    await step(
      "exportar monta o arquivo e um link blob:, sem violar a CSP",
      async () => {
        await openMenu("Exportar para arquivo");
        button("Exportar para arquivo").click();
        await until(() => blobs.length && downloads.length);
        exported = await blobs.at(-1).text();
        const file = JSON.parse(exported);
        return `${downloads.at(-1).href} ${downloads.at(-1).download}; ${exported.length} caracteres; nome ${file.project?.name}`;
      },
    );
    await step(
      "importar o mesmo arquivo pede confirmação e troca a casa",
      async () => {
        await openMenu("Abrir projeto salvo em arquivo");
        button("Abrir projeto salvo em arquivo").click();
        await until(
          () => chooser ?? document.querySelector('input[type="file"]'),
        );
        chooser ??= document.querySelector('input[type="file"]');
        const changed = JSON.parse(exported);
        changed.project.name = `Importada ${check}`;
        const transfer = new DataTransfer();
        transfer.items.add(
          new File([JSON.stringify(changed)], "casa.json", {
            type: "application/octet-stream",
          }),
        );
        chooser.files = transfer.files;
        chooser.dispatchEvent(new Event("change", { bubbles: true }));
        await until(() => document.querySelector("dialog[open]"));
        button("Substituir", document.querySelector("dialog[open]")).click();
        await until(() => nameField().value === `Importada ${check}`);
      },
    );
    await step(
      "arquivo hostil (JSON inválido) é recusado e a casa fica",
      async () => {
        await openMenu("Abrir projeto salvo em arquivo");
        chooser = null;
        button("Abrir projeto salvo em arquivo").click();
        await until(
          () => chooser ?? document.querySelector('input[type="file"]'),
        );
        chooser ??= document.querySelector('input[type="file"]');
        const transfer = new DataTransfer();
        transfer.items.add(
          new File(['{"__proto__": {"x": 1}'], "ruim.json", {
            type: "text/plain",
          }),
        );
        chooser.files = transfer.files;
        chooser.dispatchEvent(new Event("change", { bubbles: true }));
        await until(() => document.querySelector("dialog[open]"));
        const text = textOf(document.querySelector("dialog[open]"));
        button("Fechar", document.querySelector("dialog[open]"))?.click();
        await sleep(300);
        if (nameField().value !== `Importada ${check}`)
          throw new Error("a casa mudou");
        return text.slice(0, 120);
      },
    );
    sessionStorage.setItem("editor-check-phase", "2");
    await sleep(500);
    await report();
    location.reload();
    return;
  }

  await step(
    "depois de recarregar, a casa gravada volta com o nome",
    async () => {
      await until(() => nameField().value === `Importada ${check}`, 10000);
      return nameField().value;
    },
  );
  sessionStorage.removeItem("editor-check-phase");
  indexedDB.deleteDatabase("reforma3d");
  await report("2");

  async function report(part = "1") {
    const body = JSON.stringify(
      { check, part, userAgent: navigator.userAgent, results, problems },
      null,
      2,
    );
    await fetch(
      `/__report?name=${encodeURIComponent(`${check}-${part}.json`)}`,
      { method: "POST", body },
    );
    const banner = document.createElement("pre");
    banner.style.cssText =
      "position:fixed;right:8px;bottom:8px;z-index:99999;background:#fff;border:2px solid #000;padding:8px;font:12px monospace;max-width:480px;white-space:pre-wrap";
    banner.textContent = `${check} parte ${part}: ${results.filter((r) => r.ok).length}/${results.length} ok`;
    document.body.append(banner);
  }
})();
