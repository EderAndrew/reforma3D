# Evidência — US3: Validar a renderização tridimensional

Data: 2026-12-11 · Branch: `001-project-foundation` · macOS (Darwin 27.2.0, arm64, Apple M4) · build de
produção (`next build && next start`)

## T040–T041: testes escritos primeiro (vermelho)

`pnpm exec playwright test` antes da implementação: **8 falharam** (os 2 do bloco "controles" e os 6
de `scene.spec.ts`), por falta do `radiogroup` e do `canvas`. As 3 verificações de US2 continuaram
verdes.

## T042–T047: implementação (verde)

`pnpm exec playwright test`: **11 passed**, em duas execuções seguidas, sem instabilidade.
`pnpm lint`, `pnpm check-types`, `pnpm test` (69) e `pnpm build`: código de saída **0**.

| Teste                                                  | Cobre                                            |
| ------------------------------------------------------ | ------------------------------------------------ |
| controles › cor, visibilidade e restauração pelo mouse | Contrato § Controles, SC-006, FR-062/063/065     |
| controles › tudo operável só pelo teclado              | Tab, setas, Espaço, Enter e foco visível (EC-17) |
| cena 3D › o canvas aparece                             | Estado "Pronta", `aria-describedby` da região    |
| cena 3D › 5 s estática sem quadros novos               | SC-010 (contagem de `draw*` inalterada)          |
| cena 3D › arrastar e roda geram quadros                | FR-061                                           |
| cena 3D › troca de cor gera quadro                     | SC-005                                           |
| cena 3D › redimensionar mantém a proporção             | EC-07 (buffer = caixa CSS = contêiner)           |
| cena 3D › 10 ciclos de navegação                       | SC-011, EC-08/09 (≤ 1 contexto vivo)             |

## T048: evidência visual (quickstart V4)

Gravações feitas com o Playwright em navegador **visível** (não headless), executando os passos 1–6
da V4 com capturas por etapa:

| Arquivo              | Navegador     | Renderer WebGL 2                                                             |
| -------------------- | ------------- | ---------------------------------------------------------------------------- |
| `scene-chrome.webm`  | Chrome 157.0  | `ANGLE (Apple, ANGLE Metal Renderer: Apple M4)`, aceleração por hardware     |
| `scene-firefox.webm` | Firefox 162.0 | `ANGLE (Apple, ANGLE Metal Renderer: Apple M1), or similar` (nome mascarado) |

Conferido nas capturas das duas gravações:

1. Chão, objeto de cantos arredondados em cor sólida, fundo neutro e volume perceptível.
2. A órbita para no limite polar (a câmera não passa por baixo do chão). A aproximação para em
   `minDistance` (não atravessa o objeto) e o afastamento para em `maxDistance`.
3. "Madeira" muda a cor de imediato.
4. "Mostrar objeto" desligado oculta o objeto, e religado o mostra.
5. "Restaurar configuração inicial" volta a Sálvia e a visibilidade. Status final: "Cor atual: Sálvia ·
   Objeto visível · Câmera parada". **Correção de 2026-12-12**: este item dizia que o enquadramento também
   voltava, e não era verdade. As gravações mostram o comportamento com defeito, corrigido na T083. A medição
   está em [convergence.md](convergence.md#fase-12-restauração-da-câmera-t083-e-t084).
6. Depois de redimensionar (1280 → 900 → 1280 px), a proporção do buffer é igual à da caixa CSS
   (1,5407 = 1,5407) nos dois navegadores.

Capturas estáticas: `us3-desktop.png` (1440 px) e `us3-mobile.png` (390 × 844, sem overflow
horizontal), feitas antes do ícone da linha de status (ver "Design"). Em `us3-creme.png`, a cor Creme,
que o data-model deixou sob observação, é perceptível graças ao sombreamento. Fica mantida.

### Renderização sob demanda (SC-010)

Trace do DevTools (Chrome com GPU) por 6,1 s com a cena parada, em `us3-idle-trace.json.gz`:
**0** `FireAnimationFrame`, **0** `RequestAnimationFrame`, **0** `FunctionCall`, **0** `Paint` e
**0** `Layout`. Os 14 `GPUTask` são do compositor do navegador. Sem JavaScript em execução não há
chamada de desenho WebGL. Isso complementa o teste automatizado, que conta as chamadas `draw*`.

### Memória após 10 navegações (SC-011)

Chrome 157 com GPU, via CDP (`Performance.getMetrics`), depois de `HeapProfiler.collectGarbage` em
cada chegada a `/`:

| Ciclo | Heap JS (MB) | Documentos | Nós | Listeners | Contextos WebGL vivos |
| ----- | ------------ | ---------- | --- | --------- | --------------------- |
| 0     | 6,95         | 1          | 166 | 373       | 1                     |
| 1     | 7,14         | 1          | 166 | 373       | 1                     |
| 2–9   | 7,13–7,14    | 1          | 166 | 373       | 1                     |
| 10    | 7,13         | 1          | 166 | 373       | 1                     |

Não há crescimento contínuo. O contexto da detecção de WebGL 2 é liberado em todas as chegadas.

## Design (CLAUDE.md: as três verificações)

**Chrome DevTools MCP** (produção, Chrome 157 com GPU):

- Console: zero erros. Um único `warn` de terceiros: `THREE.Clock: This module has been deprecated`,
  emitido pelo próprio `@react-three/fiber` 9.8.2 com o three 0.187. Não é código nosso e não há como
  evitá-lo sem atualizar o R3F.
- Rede: 18 requisições, todas de `localhost:3000`, incluindo a fonte woff2 e o favicon. O chunk 3D
  só é pedido depois da detecção (FR-082).
- Lighthouse desktop e mobile: Acessibilidade, Boas práticas, SEO e Agentic Browsing **100**
  (47/47 auditorias).
- Trace de carga: LCP 69 ms, **CLS 0,00**. A troca do placeholder pelo canvas não desloca o layout.

**`modern-web-guidance`** (guias `switch` e `expose-canvas-content-to-browser-features`, mais a busca
por radio group e live region):

- Switch: o guia recomenda `<input type="checkbox" switch>`, que tem disponibilidade limitada (só
  Safari 17.4). Fica o Switch do shadcn/Radix (`role="switch"`, `aria-checked`), exigido pela
  constituição, com o foco global de 2 px em `--ring` (contraste ≥ 3:1).
- Canvas: o conteúdo da cena é exposto pelo texto do `aria-describedby` e pelo painel convencional
  (FR-065). Não usamos APIs experimentais de HTML-em-canvas.

**`gemini-frontend-design`** (revisão contra `docs/design/README.md`):

- Corrigido: a regra 4 ("status sempre combina ícone e texto") não era atendida. A linha de status
  ganhou o ícone `Eye`/`EyeOff`.
- Corrigido durante a verificação visual, antes da revisão:
  - Cores escuras: o tone mapping ACES do R3F e as unidades físicas de luz do three r155+ deixavam
    o piso #dde3dd cinza médio. Passou a usar `flat` (sem tone mapping), e as intensidades do
    protótipo foram mantidas na proporção (0,6 : 1,2) com escala 2.
  - A borda do plano do piso parecia o canto de uma parede. Agora há neblina na cor do fundo.
  - O cartão da cena tinha uma sobra branca. Agora a cena ocupa a altura da linha do grid
    (mínimo de 26rem).
- Conforme: no máximo 3 tamanhos de corpo (`text-base`, `text-sm` e o `h2`), rótulos em sentence
  case, um único botão (contorno) no painel, escolha de cor por radio e não por botões,
  transições com propriedades explícitas, texto sálvia só via `--primary-text`, nenhum texto
  colorido sobre `--secondary` e amostras de cor em SVG `fill` (sem `style` inline, compatível com a
  CSP de US7).

## Desvios em relação ao plano

- **SC-011, ciclo de navegação.** No Next 16.5, o link "Voltar ao início" da página 404 e o
  histórico de volta para a 404 fazem **navegação de documento inteiro** (confirmado com um marcador
  por documento). Assim, o ciclo `/` → `/nao-existe` → "Voltar ao início" nunca desmonta a cena
  dentro do mesmo documento. O teste foi ajustado para verificar o que é observável: em cada uma das
  10 chegadas, a cena volta a desenhar, há no máximo 1 contexto vivo e no máximo 2 criados (detecção
  - cena). A liberação pelo R3F na desmontagem (`forceContextLoss`) continua sendo o caminho do
    código e foi conferida na fonte do R3F 9.8.2.
- **Intensidade das luzes ×2 e `flat`**: ver "Design". As constantes de cena do data-model são
  valores de protótipo, e a cena as mantém na mesma proporção.
- **Câmera**: alvo em `[0, 0.5, 0]` (centro visual do objeto) e `enablePan={false}`, para que o
  objeto não saia de vista (FR-061). A distância inicial ao alvo (≈ 6,7) fica dentro de
  [`minDistance`, `maxDistance`].
- **Sombras**: `shadows="percentage"` (PCF). O `PCFSoftShadowMap` foi removido no three r187 e só
  emitiria aviso.
- **Gravações**: feitas com o Playwright em modo visível, e não com o gravador do sistema. O
  conteúdo é o mesmo da V4, com o renderer de hardware registrado acima.
