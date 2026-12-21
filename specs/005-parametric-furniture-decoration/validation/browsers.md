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

## Investigação das falhas (T105, 2026-12-21)

A tabela acima é a da T087 e fica como registro. Mesmo método, com Firefox e WebKit do Playwright, 3 processos por
navegador, contra o build de produção com as correções. Depois delas, **os 76 testes de objetos passam nos dois
navegadores**, menos o de dois dedos, que é pulado neles (75 passaram e 1 pulado em cada navegador). Os testes que
falharam foram repetidos, cada um, pelo menos duas vezes seguidas.

| Causa                                          | O que era                                                                                                                                                                                                                                                                             | Correção                                                                                                                                                                                                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foco em "Levar para o ambiente…" (WebKit)      | **Defeito da aplicação.** O Safari não dá o foco a um botão clicado. O foco ficava na página, o `Esc` ia para o atalho geral e **limpava a seleção**, em vez de fechar só a lista                                                                                                     | O botão pega o foco ao ser clicado (`take-to-room.tsx`)                                                                                                                                                                                           |
| `Esc` no menu "Arquivo" (todos os navegadores) | **Defeito da aplicação, da SPEC-004**, achado na mesma investigação: o `Esc` fechava o menu **e** limpava a seleção, também no Chromium. O teste do menu não tinha nada selecionado                                                                                                   | O menu marca o `Esc` como tratado (`preventDefault`), como o catálogo e a lista de ambientes. `editor-files.spec.ts` agora seleciona um ambiente antes e confere que ele continua selecionado                                                     |
| Foco em "Giro em graus" (WebKit)               | Do teste: ele ia de um botão para o campo com `Tab`, que no Safari pula botões (ver acima)                                                                                                                                                                                            | `Option+Tab` no WebKit, como em `furniture-keyboard.spec.ts`                                                                                                                                                                                      |
| Comparação de imagens (Firefox)                | Do teste. A cena era igual, e os nomes dos ambientes, que são texto sobre o canvas, desciam 1 px. Para capturar, o Playwright rola a página só o necessário, e cada captura ficava em uma altura (0, 123,5 e 714 px). O Firefox posiciona o texto pela fração de pixel em que ele cai | `imageOfScene` põe o canvas no topo da tela, em um pixel inteiro, e devolve a rolagem depois da captura                                                                                                                                           |
| Estilo recusado pela CSP (WebKit)              | Do Playwright: no WebKit, toda captura de tela insere um `<style>` na página, seja qual for a opção, e a CSP o recusa. A página recebe um `securitypolicyviolation` igual ao de um `<style>` da aplicação                                                                             | `imageOfScene` marca a página durante a captura, e `fixtures.ts` deixa de fora só as violações desse intervalo e o mesmo número de mensagens. Conferido com um teste temporário: um `<style>` inserido pela página logo depois da captura reprova |
| `releasePointerCapture` (Firefox e WebKit)     | Do teste. O `pointercancel` sintético usava `pointerId: 1`, que é o do mouse só no Chromium, e o controle da câmera do three recusa um ponteiro que não existe. A camada de arraste já confere com `hasPointerCapture`                                                                | O teste usa a identidade do ponteiro que arrasta, lida na janela                                                                                                                                                                                  |
| Toque com dois dedos                           | O teste usa o protocolo do Chromium (`newCDPSession`), que os outros navegadores não têm                                                                                                                                                                                              | Pulado fora do Chromium, com o motivo no teste                                                                                                                                                                                                    |

Nos testes da SPEC-003 e da SPEC-004 rodados só para comparar, sobraram 3 falhas no Firefox e 4 no WebKit (eram 3 e 9).

### Testes da SPEC-003 e da SPEC-004 (2026-12-21, depois da T105)

As sete falhas foram investigadas e corrigidas. Uma era defeito da aplicação, e as outras vinham dos testes.

| Teste                                                                         | Navegador | Causa                                                                                                                                                                                                                                                              | Correção                                                                                                                                                                                                         |
| ----------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `editor-selection` "todo elemento é selecionado pela lista, só com o teclado" | Firefox   | **Defeito da aplicação.** O Firefox põe na ordem de tabulação toda área com rolagem. A da lista de elementos era uma parada **sem nome** entre "Recolher" e o primeiro item. O Chromium não para nela, porque ela tem botões dentro                                | `tabIndex={-1}` na área (`element-list.tsx`). Os botões continuam rolando a lista quando recebem o foco                                                                                                          |
| o mesmo                                                                       | WebKit    | Do teste: `Tab` pula botões no Safari                                                                                                                                                                                                                              | `Option+Tab` no WebKit                                                                                                                                                                                           |
| `scene-fallback` (2) e o mesmo caso em `visualization-failures`               | Firefox   | Do teste. O Firefox entrega `console.error(erro)` ao Playwright só como "Error". O filtro das falhas simuladas procurava o texto da mensagem e não o achava                                                                                                        | `fixtures.ts` completa a mensagem com o nome e o texto do objeto de erro. `problems.settled()` espera esse complemento, e os testes que filtram o console o chamam antes. No Chromium, o texto já vinha completo |
| `scene` "restaurar devolve a imagem inicial"                                  | WebKit    | Do teste: capturava sem `imageOfScene`, e o estilo que o Playwright insere era recusado pela CSP (ver T105)                                                                                                                                                        | Usa `imageOfScene`                                                                                                                                                                                               |
| `visualization` "desenha a casa…" e "mostra a casa inteira…"                  | WebKit    | Do teste. O `Desktop Safari` captura com densidade 2, e o canto da imagem e as margens dos cantos caíam na curva da borda arredondada do cartão. A cor da cena estava certa: a mesma captura sem essa configuração dá `242,244,241` no canto, nos dois navegadores | Usa `imageOfScene`, que tira a borda arredondada                                                                                                                                                                 |
| `errors` (2), incluído nesta rodada                                           | os dois   | Do teste: exigia a mensagem do 404 no console, que só o Chrome registra                                                                                                                                                                                            | A mensagem é exigida só no Chromium. Nos outros, o teste confere que ela não aparece                                                                                                                             |

Rodados duas vezes cada, com Firefox e WebKit: `editor-selection`, `editor-history`, `scene`, `scene-fallback`,
`visualization`, `visualization-failures` e `errors`, **200 de 200**. A suíte inteira nos dois navegadores não foi
rodada: outros testes da SPEC-003 e da SPEC-004 não estão cobertos por este registro.

No Chromium, a suíte inteira passou com as correções: 342 testes em 11,4 min, nesta máquina. O CI continua rodando só o Chromium. Os dois navegadores entram nele só se o responsável decidir.

## O que continua pendente (sem declarar sucesso)

- **Teclado no Firefox e no Safari reais** (T108 da SPEC-004): precisa de uma pessoa nos navegadores reais. O que foi feito
  aqui é o Playwright dirigindo o Firefox e o WebKit dele.
- **Edge** (T113 da SPEC-004): não verificado, nem pelo Playwright.
- **Sessão com uma pessoa de fora** (T107 da SPEC-004 e a do P-21): não feita, e por isso SC-014 e SC-031 não estão medidos.
- **Aparelho real por toque a 360 px**: o toque é o do Chromium emulado. O arraste por toque (NFR-004 "DEVERIA") segue
  coberto só pelo teste de dois dedos, que roda só no Chromium.
- **Os E2E nos dois navegadores no CI**: os de objetos passam neles (T105), mas o CI roda só o Chromium. Incluí-los é
  decisão do responsável. Antes, seria preciso rodar a suíte inteira neles, que não foi rodada.
