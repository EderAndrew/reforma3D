/**
 * Roteiro da T097, executado dentro de `/visualizacao`. Aciona os controles da página, compara todos os pixels da cena
 * e envia o resultado a `serve.mjs`. Os gestos são eventos de ponteiro simulados: a página os trata, mas eles não
 * provam o mouse nem o toque reais.
 */
(() => {
  const label = new URLSearchParams(location.search).get("check") ?? "sem-nome";
  const results = [];
  const problems = [];
  const probe = { frames: 0, context: null, image: null, live: 0 };

  window.addEventListener("error", (event) => problems.push(event.message));
  window.addEventListener("unhandledrejection", (event) =>
    problems.push(String(event.reason)),
  );
  document.addEventListener("securitypolicyviolation", (event) =>
    problems.push(`CSP ${event.violatedDirective} ${event.blockedURI}`),
  );
  for (const level of ["error", "warn"]) {
    const original = console[level];
    console[level] = (...args) => {
      problems.push(`${level}: ${args.join(" ").slice(0, 200)}`);
      original.apply(console, args);
    };
  }

  const proto = WebGL2RenderingContext.prototype;
  let drawing = false;
  for (const name of ["drawArrays", "drawElements"]) {
    const original = proto[name];
    proto[name] = function (...args) {
      if (!drawing) {
        drawing = true;
        probe.context = this;
        // Logo depois do quadro, antes de o navegador descartar o conteúdo do canvas.
        queueMicrotask(() => {
          drawing = false;
          probe.frames += 1;
          const { drawingBufferWidth: width, drawingBufferHeight: height } =
            this;
          const pixels = new Uint8Array(width * height * 4);
          this.readPixels(
            0,
            0,
            width,
            height,
            this.RGBA,
            this.UNSIGNED_BYTE,
            pixels,
          );
          probe.image = { width, height, pixels };
        });
      }
      return original.apply(this, args);
    };
  }
  const createBuffer = proto.createBuffer;
  proto.createBuffer = function () {
    probe.live += 1;
    return createBuffer.call(this);
  };
  const deleteBuffer = proto.deleteBuffer;
  proto.deleteBuffer = function (buffer) {
    if (buffer) probe.live -= 1;
    return deleteBuffer.call(this, buffer);
  };
  // O navegador só captura ponteiros de verdade.
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const until = async (condition, what) => {
    for (let tries = 0; tries < 150; tries += 1) {
      if (condition()) return;
      await wait(100);
    }
    throw new Error(`Sem ${what}`);
  };
  const idle = async () => {
    await wait(150);
    // Um navegador ocupado ou com a janela coberta atrasa os quadros: só depois de dois deles a cena pode estar parada.
    for (let turn = 0; turn < 2; turn += 1)
      await new Promise((resolve) => requestAnimationFrame(resolve));
    for (let before = -1; before !== probe.frames; await wait(300))
      before = probe.frames;
  };
  const imageNow = async () => {
    await idle();
    return probe.image;
  };
  /** Quantos pixels mudaram, e o maior nível de cor de diferença. */
  const compare = (a, b) => {
    if (a.width !== b.width || a.height !== b.height)
      return { pixels: Infinity, level: 255 };
    let pixels = 0;
    let level = 0;
    for (let i = 0; i < a.pixels.length; i += 4) {
      let most = 0;
      for (let c = 0; c < 3; c += 1)
        most = Math.max(most, Math.abs(a.pixels[i + c] - b.pixels[i + c]));
      if (most > 0) pixels += 1;
      level = Math.max(level, most);
    }
    return { pixels, level };
  };
  const named = (selector, name) => {
    const found = [...document.querySelectorAll(selector)].find(
      (element) =>
        (
          element.getAttribute("aria-label") ??
          element.labels?.[0]?.textContent ??
          element.textContent
        )
          .trim()
          .startsWith(name) || element.textContent.trim().startsWith(name),
    );
    if (!found) throw new Error(`Sem o controle ${name}`);
    return found;
  };
  const check = (what, ok, detail = "") => {
    results.push({ what, ok: Boolean(ok), detail });
    // Se a janela ficar coberta, o navegador para de desenhar: o título mostra onde o roteiro está.
    document.title = `${results.length}: ${what}`;
    void send(
      "progress.txt",
      `${results.length} ${what} ${document.visibilityState}`,
    );
  };
  const changed = (what, a, b) => {
    const { pixels } = compare(a, b);
    check(what, pixels > 100, `${pixels} pixels`);
  };
  const same = (what, a, b) => {
    const { pixels, level } = compare(a, b);
    check(what, pixels === 0, `${pixels} pixels, diferença de até ${level}`);
  };
  const send = (name, body) =>
    fetch(`/__report?name=${label}-${name}`, { method: "POST", body });
  const savePicture = async (name, { width, height, pixels }) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    const picture = context.createImageData(width, height);
    for (let y = 0; y < height; y += 1)
      picture.data.set(
        pixels.subarray((height - 1 - y) * width * 4, (height - y) * width * 4),
        y * width * 4,
      );
    context.putImageData(picture, 0, 0);
    await send(
      `${name}.png`,
      await new Promise((resolve) => canvas.toBlob(resolve)),
    );
  };
  const sceneCanvas = () => document.querySelector("section canvas");
  const pointer = (type, x, y) =>
    sceneCanvas().dispatchEvent(
      new PointerEvent(type, {
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
        bubbles: true,
        cancelable: true,
        button: type === "pointermove" ? -1 : 0,
        buttons: type === "pointerup" ? 0 : 1,
        clientX: x,
        clientY: y,
      }),
    );
  const drag = async () => {
    const box = sceneCanvas().getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    pointer("pointerdown", x, y);
    for (let step = 1; step <= 5; step += 1) {
      pointer("pointermove", x + step * 12, y + step * 6);
      await wait(30);
    }
    pointer("pointerup", x + 60, y + 30);
    sceneCanvas().dispatchEvent(
      new PointerEvent("lostpointercapture", { pointerId: 1 }),
    );
  };
  const wheel = () => {
    const box = sceneCanvas().getBoundingClientRect();
    sceneCanvas().dispatchEvent(
      new WheelEvent("wheel", {
        deltaY: -240,
        bubbles: true,
        cancelable: true,
        clientX: box.left + box.width / 2,
        clientY: box.top + box.height / 2,
      }),
    );
  };
  const TURN = [
    "Girar para a esquerda",
    "Girar para a direita",
    "Inclinar para cima",
    "Inclinar para baixo",
  ];
  const MOVE = [
    "Mover para a esquerda",
    "Mover para a direita",
    "Mover para cima",
    "Mover para baixo",
  ];
  const ZOOM = ["Aproximar", "Afastar"];
  const MODES = {
    "Visão 3D": { slug: "overview", buttons: [...TURN, ...ZOOM], zooms: true },
    "Vista superior": { slug: "top", buttons: [...MOVE, ...ZOOM], zooms: true },
    "Visão interna": { slug: "interior", buttons: TURN, zooms: false },
  };
  const restore = async () => {
    named("button", "Restaurar câmera").click();
    return imageNow();
  };

  async function run() {
    await until(() => probe.image && sceneCanvas(), "desenho");
    // Um navegador recém-aberto ainda mostra avisos, que mudam o tamanho da página.
    await wait(5000);
    const gl = probe.context;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const environment = {
      userAgent: navigator.userAgent,
      renderer: info
        ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER),
      viewport: `${innerWidth} × ${innerHeight}, ${devicePixelRatio} pixels por ponto`,
      drawing: `${gl.drawingBufferWidth} × ${gl.drawingBufferHeight}`,
    };
    const initial = await imageNow();
    check(
      "os controles ficam habilitados com a cena",
      !named("button", "Restaurar câmera").disabled,
    );

    for (const [mode, { slug, buttons, zooms }] of Object.entries(MODES)) {
      named("[role=radio]", mode).click();
      const start = await imageNow();
      await savePicture(slug, start);
      for (const button of buttons) {
        // No limite da aproximação inicial da vista superior, só há o que mover ou afastar depois de aproximar.
        if (slug === "top" && button !== "Aproximar")
          named("button", "Aproximar").click();
        const before = await imageNow();
        named("button", button).click();
        changed(`${mode}: ${button}`, before, await imageNow());
        same(`${mode}: restaurar depois de ${button}`, start, await restore());
      }
      if (slug === "top") named("button", "Aproximar").click();
      const before = await imageNow();
      await drag();
      changed(`${mode}: arrastar (simulado)`, before, await imageNow());
      same(`${mode}: restaurar depois de arrastar`, start, await restore());
      if (zooms) {
        wheel();
        changed(`${mode}: roda (simulada)`, start, await imageNow());
        same(`${mode}: restaurar depois da roda`, start, await restore());
      }
      const frames = probe.frames;
      await wait(5000);
      check(
        `${mode}: parada por 5 s`,
        probe.frames === frames,
        `${probe.frames - frames} quadros`,
      );
    }

    named("[role=radio]", "Visão 3D").click();
    same("voltar à visão 3D", initial, await imageNow());
    for (const name of [...document.querySelectorAll("[role=switch]")].map(
      (element) => element.labels[0].textContent.trim(),
    )) {
      named("[role=switch]", name).click();
      const off = await imageNow();
      changed(`desligar: ${name}`, initial, off);
      named("[role=switch]", name).click();
      same(`religar: ${name}`, initial, await imageNow());
    }

    const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) {
      const frames = probe.frames;
      lose.loseContext();
      await until(
        () => document.body.textContent.includes("foi interrompida"),
        "aviso de interrupção",
      );
      check("perda de contexto: avisa", true);
      lose.restoreContext();
      await until(() => probe.frames > frames, "desenho depois da perda");
      same("perda de contexto: volta igual", initial, await imageNow());
    }

    const select = document.querySelector("[aria-label=Verificação] select");
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      "value",
    ).set;
    const open = async (value) => {
      setValue.call(select, value);
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await wait(200);
    };
    const shown = [...select.querySelectorAll("optgroup")].map((group) =>
      [...group.querySelectorAll("option")].map(({ value }) => value),
    );
    let last = null;
    for (const value of shown[0]) {
      const frames = probe.frames;
      await open(value);
      if (value !== "F")
        await until(() => probe.frames > frames, `desenho da casa ${value}`);
      const image = await imageNow();
      if (last) changed(`casa ${value}: aparece`, last, image);
      last = image;
    }
    for (const value of [...shown[1], ...shown[2]]) {
      await open(value);
      const status = document.querySelector("section [role=status]");
      check(
        `casa ${value}: sem cena, com explicação`,
        !sceneCanvas() && status.textContent.trim().length > 20,
        status.textContent.trim().slice(0, 60),
      );
    }
    await open("F");
    await until(() => sceneCanvas(), "cena ao voltar");
    same("voltar à casa de referência", initial, await imageNow());
    const buffers = probe.live;
    for (let cycle = 0; cycle < 10; cycle += 1) {
      await open("A");
      await idle();
      await open("F");
      await idle();
    }
    check(
      "10 trocas: mesmos buffers",
      probe.live === buffers,
      `${buffers} e ${probe.live}`,
    );
    same("10 trocas: mesma imagem", initial, await imageNow());
    check(
      "sem rolagem lateral",
      document.documentElement.scrollWidth <= innerWidth,
    );
    return environment;
  }

  window.addEventListener("load", async () => {
    let environment = { userAgent: navigator.userAgent };
    try {
      environment = await run();
    } catch (error) {
      check("roteiro completo", false, String(error));
    }
    await send(
      "result.json",
      JSON.stringify(
        {
          environment,
          passed: results.filter(({ ok }) => ok).length,
          failed: results.filter(({ ok }) => !ok),
          problems: [...new Set(problems)],
          results,
        },
        null,
        2,
      ),
    );
    document.title = "Conferência concluída";
  });
})();
