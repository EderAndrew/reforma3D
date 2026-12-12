# Evidência — US5: Tratar incompatibilidade gráfica

Data: 2026-12-12 · Branch: `001-project-foundation` · macOS (Darwin 27.2.0, arm64) · build de produção
(`next build && next start`)

## T049–T050: testes escritos primeiro (vermelho)

Antes da implementação, **4 falharam**: os 2 de "erro na cena" e os 2 de "perda de contexto". Os 2
de "sem suporte gráfico" já passavam, porque o texto provisório de US3 (T046) era o texto do contrato.

## T051–T054: implementação (verde)

`pnpm test:e2e`: **17 passed**. `pnpm format:check`, `lint`, `check-types`, `test` (69) e `build`:
código de saída **0**.

| Teste                                             | Cobre                                                |
| ------------------------------------------------- | ---------------------------------------------------- |
| sem suporte › `getContext` retorna `null` / lança | EC-04, SC-007, US-005 cenários 1, 2 e 4              |
| erro na cena › falha ao inicializar               | EC-05, FR-071: contenção, nova falha e recuperação   |
| erro na cena › falha ao baixar o código da cena   | FR-071: queda de rede no chunk 3D e recuperação      |
| perda de contexto › restaurado                    | EC-06, FR-072: aviso, novo desenho e prazo cancelado |
| perda de contexto › sem recuperação em 5 s        | EC-06: ainda sem alternativa aos 3 s, depois a exibe |

Os dois testes de "erro na cena" vão além do que T049 pede: sem eles o `SceneErrorBoundary` ficaria
sem cobertura.

**Defeito encontrado pelos testes**: o `next/dynamic` memoriza a falha de download, então "Tentar
novamente" nunca recuperava a cena depois de uma queda de rede. O componente dinâmico passou a ser
criado a cada tentativa.

## T055: validação em navegadores reais (quickstart V5)

Navegadores visíveis, conduzidos pelo Playwright com perfis temporários:

| Navegador     | Configuração                                                    | WebGL 2 | Resultado                                 |
| ------------- | --------------------------------------------------------------- | ------- | ----------------------------------------- |
| Chrome 157.0  | Preferência "usar aceleração gráfica" desligada (`Local State`) | `null`  | Alternativa visual, sem canvas, painel ok |
| Firefox 162.0 | `webgl.disabled = true`                                         | `null`  | Alternativa visual, sem canvas, painel ok |

Capturas: `us5-chrome-no-gpu.png` e `us5-firefox-webgl-disabled.png`. "Painel ok": a cor Madeira e o
objeto oculto apareceram no status. No Chrome foi preciso remover o `--enable-unsafe-swiftshader` que
o Playwright acrescenta, pois com ele há WebGL por software e a cena aparece normalmente.

## Design (CLAUDE.md: as três verificações)

**Chrome DevTools MCP** (falha e perda de contexto simuladas por APIs do navegador):

- `us5-scene-error.png`, `us5-interrupted.png` e `us5-recovered.png`. Depois da restauração, a cena
  volta com objeto, piso e sombra iguais aos de `us3-desktop.png`.
- A caixa da cena tem 492 px de altura no erro e depois da recuperação: o layout não se desloca.
- Com 500 px de largura não há overflow horizontal.
- Rede: só `localhost:3000`. Console no estado de erro: duas mensagens do three/React sobre a falha
  simulada, além do aviso já conhecido de `THREE.Clock`. Nada disso aparece na interface.
- Lighthouse (snapshot do estado de erro), desktop e mobile: **100** em todas as categorias.

**`modern-web-guidance`** (guia `accessibility`, seção Live Regions): `alert` para a falha e `status`
(polite) para a interrupção. O contêiner do `status` existe antes da mensagem, para que a mudança seja
anunciada. Nenhuma API fora do Baseline.

**`gemini-frontend-design`** (contra `docs/design/README.md`): ícone e texto juntos (regra 4), texto em
`--foreground` sobre `--secondary` (regra 2), `--warning-decorative` só no ícone (regra 3), um único
botão na região, sem animação e sem novos tamanhos de fonte.

## Desvios em relação às tarefas

- **T052**: sem `key` explícita. O boundary desmonta os filhos enquanto mostra a alternativa, então
  limpar o erro já remonta a cena.
- **T053**: os listeners ficam num efeito dentro do `Canvas`, não em `onCreated`, que não tem limpeza.
  Assim são removidos na desmontagem (EC-09).

## Observação

O resumo textual abaixo da cena ("Arraste para girar a câmera…") continua visível quando a cena não
está disponível. O contrato não trata esse caso; fica como possível ajuste de texto.
