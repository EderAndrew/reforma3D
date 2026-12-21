# Navegadores: Firefox, WebKit e o teclado (T087, V-11)

Data: 2026-12-21. Os E2E do projeto sempre rodaram só no Chromium (`playwright.config.ts` tem um único projeto). Aqui os
E2E de objetos (`e2e/furniture-*.spec.ts`) foram rodados também no Firefox e no WebKit do Playwright, com uma
configuração temporária fora do repositório (o CI continua só com o Chromium, e nada disso mudou). Isto **não** é
conferência em navegador real de uma pessoa.

## Como foi rodado

Configuração temporária `apps/web/playwright.browsers.config.ts` (apagada depois), com dois projetos, `Desktop Firefox` e
`Desktop Safari`, apontando para o build de produção na porta 3000:

```sh
pnpm --filter web exec playwright install firefox webkit
pnpm --filter web build && pnpm --filter web start &
pnpm --filter web exec playwright test -c playwright.browsers.config.ts e2e/furniture-*.spec.ts
```

## Resultado

| Conjunto                                                                                               | Firefox       | WebKit         |
| ------------------------------------------------------------------------------------------------------ | ------------- | -------------- |
| `furniture-keyboard.spec.ts` (T086, 3 testes)                                                          | 3 passaram    | 3 passaram     |
| todos os `furniture-*.spec.ts` (76 testes)                                                             | 72 / 4 falhas | 66 / 10 falhas |
| `editor-selection`, `editor-history`, `visualization`, `scene` (SPEC-003 e SPEC-004, só para comparar) | 30 / 3 falhas | 24 / 9 falhas  |

O teclado de todos os fluxos das US-001 a US-009 passa nos dois navegadores. No WebKit, `Tab` só alcança campos de texto,
e botões e links entram na ordem de tabulação com `Option+Tab` (`Alt+Tab` no Playwright). É o padrão do Safari no macOS,
a não ser que a pessoa ligue "Pressionar Tab para destacar cada item" nos ajustes. O teste usa `Option+Tab` no WebKit, e
isso vale também para o Safari real: **quem não ligou a opção precisa de `Option+Tab`**, e a tela não avisa isso. Fica
como ponto de atenção do dono.

### Falhas, por causa

Nenhuma foi corrigida aqui, e nenhuma foi declarada como aceita. Só duas causas foram vistas também nos testes antigos
da SPEC-003 e da SPEC-004: a recusa de estilo pela CSP no WebKit e a comparação de imagens da cena no Firefox. As outras
apareceram só nos testes de objetos, e um defeito dos objetos nesses navegadores não está descartado. Nos testes
antigos, "todo elemento é selecionado pela lista, só com o teclado" (`editor-selection`) também falhou nos dois
navegadores, e a causa não foi investigada.

| Causa                                                                                                                                      | Navegador | Testes de objetos                            | Situação                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------ | --------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `console.error` "Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' does not appear in the style-src directive" | WebKit    | 7                                            | Não investigada. Também ocorre nos testes da SPEC-003 e da SPEC-004. A CSP é a da `proxy.ts`, e vale olhar se algum estilo vindo de uma biblioteca é aplicado de um jeito que o WebKit trata como atributo `style` |
| Comparação de pixels da cena (`isSameScene`) diferente da esperada                                                                         | Firefox   | 2 (`furniture-appearance`, `furniture-size`) | Não investigada: a imagem depois de voltar ao estado inicial não é igual à de antes, no mesmo navegador. Também ocorre em testes antigos                                                                           |
| Toque por protocolo do Chromium (`newCDPSession`)                                                                                          | os dois   | 1 (`furniture-drag`, dois dedos)             | Só existe no Chromium: esse teste não tem como rodar nesses navegadores                                                                                                                                            |
| `pageerror` "Element.releasePointerCapture: Invalid pointer id"                                                                            | Firefox   | 1 (`furniture-drag`, `pointercancel`)        | O teste cria um `pointercancel` sintético com `pointerId: 1`, e o código já só solta a captura se `hasPointerCapture` for verdadeiro. Não investigado mais                                                         |
| `toBeFocused` falhou depois de "Levar para o ambiente…" e no campo "Giro em graus"                                                         | WebKit    | 2 (`furniture-move`, `furniture-rotate`)     | Não investigada                                                                                                                                                                                                    |

## O que continua pendente (sem declarar sucesso)

- **Teclado no Firefox e no Safari reais** (T108 da SPEC-004): precisa de uma pessoa nos navegadores reais. O que foi feito
  aqui é o Playwright dirigindo o Firefox e o WebKit dele.
- **Edge** (T113 da SPEC-004): não verificado, nem pelo Playwright.
- **Sessão com uma pessoa de fora** (T107 da SPEC-004 e a do P-21): não feita, e por isso SC-014 e SC-031 não estão medidos.
- **Aparelho real por toque a 360 px**: o toque é o do Chromium emulado. O arraste por toque (NFR-004 "DEVERIA") segue
  coberto só pelo teste de dois dedos, que roda só no Chromium.
- **Os E2E de objetos nos dois navegadores**: as falhas acima precisam de uma decisão (consertar os testes e a CSP, ou
  manter a regra de que só o Chromium roda no CI).
