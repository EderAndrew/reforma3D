# Navegadores (T098, V18, FR-155)

Conferido em 2026-12-17, em um MacBook Air com Apple M4 e macOS 27.2.1, no build de produção e com GPU. Só a versão indicada de cada navegador foi usada, e não as duas últimas. A conferência da cena em si (câmera, ocultação, sombras, perda do contexto, 40 casas) é a da SPEC-003, em [browsers.md da SPEC-003](../../003-procedural-3d-rendering/validation/browsers.md), e não foi repetida aqui.

| Navegador | Versão        | Editor, em um navegador comum (V18)                | Suíte E2E do Playwright (262 testes)               | Resultado                                                                                                                                                             |
| --------- | ------------- | -------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chrome    | 159.0.8154.59 | **12 de 12** passos, sem erro, sem violação de CSP | Chromium 160 (headless shell, SwiftShader): 262    | **Verificado**, com as ressalvas dos limites abaixo                                                                                                                   |
| Firefox   | 162.0.1       | **12 de 12** passos, sem erro, sem violação de CSP | Firefox 162.0 do Playwright: 241 de 262            | **Verificado no fluxo do editor.** O teclado e 6 comparações de imagem **não** foram verificados                                                                      |
| Safari    | 27.2          | **12 de 12** passos, sem erro, sem violação de CSP | WebKit 27.2 do Playwright: 239 de 262 (com filtro) | **Verificado no fluxo do editor.** O teclado, 3 comparações de imagem e os contextos WebGL **não** foram verificados                                                  |
| Edge      | —             | —                                                  | —                                                  | **Não verificado** (T113, registro mantido por decisão do responsável em 2026-12-17): não está instalado nesta máquina. Usa o motor do Chrome, e isso não é evidência |

## Método 1: o fluxo do editor em um navegador comum, sem automação

[browser-check/](browser-check/) abre a própria `/visualizacao`, com a CSP de produção, em um navegador comum aberto por `open -a`. Um servidor local (`serve.mjs`) repassa a página e acrescenta `editor-check.js` com o nonce da resposta, como na SPEC-003. O roteiro aciona a tela por eventos do DOM, e o resultado de cada navegador está em [browser-check/results/](browser-check/results/) (`nome-1.json` e `nome-2.json`, antes e depois de recarregar a página).

| #   | Conferência                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------ |
| 1   | A página abre com o campo do nome e a cena, e há WebGL 2                                                     |
| 2   | Os três modos mudam o modo atual                                                                             |
| 3   | Selecionar `Parede externa (Sala de estar, Quarto)` pela lista abre o painel dela                            |
| 4   | Altura 2,80 aplicada com Enter: o anúncio diz "Mudança aplicada" e Desfazer habilita (E6)                    |
| 5   | Desfazer e refazer                                                                                           |
| 6   | Pintar um lado da parede (`Azul claro, #c3d9e8`)                                                             |
| 7   | Renomear o projeto: "Salvo neste navegador"                                                                  |
| 8   | Exportar: o arquivo é montado (7.123 a 7.125 caracteres) e o link é `blob:`, sem violar a CSP (T-15)         |
| 9   | Importar o mesmo arquivo, com outro nome: pede a confirmação, e a casa é trocada                             |
| 10  | Importar um arquivo hostil (JSON inválido, com `__proto__`): recusado com "Nada foi alterado", e a casa fica |
| 11  | Depois de recarregar, a casa gravada volta com o nome da importação (IndexedDB)                              |
| —   | Em toda a visita (não é um passo): nenhum `console.error`, nenhum erro de página e nenhuma violação de CSP   |

O roteiro tem 12 passos: os de 1 a 10 antes de recarregar e, depois, a abertura (1) e a volta da casa (11). Os 12 passaram em Chrome, Firefox e Safari, sem nenhum problema registrado. O mesmo roteiro também passou nos três motores do Playwright (Chromium, Firefox e WebKit), que serviram para depurá-lo.

### Limites desta conferência

- **Gestos simulados**: a página recebeu eventos de teclado, de entrada e de clique criados pelo roteiro. O mouse, o trackpad, o toque e o teclado reais **não** foram conferidos no Firefox nem no Safari, e a navegação por Tab também não (ver abaixo).
- **O download não foi gravado**: o roteiro troca o `click` do link para não deixar arquivo no disco da pessoa. Foram conferidos o link `blob:`, o nome do arquivo e o conteúdo do blob. **A caixa de salvar do navegador não foi exercitada.**
- **O seletor de arquivo não foi aberto**: o roteiro entrega o arquivo ao campo e dispara o evento `change`.
- **A imagem da cena não foi comparada** neste fluxo. As capturas abaixo são do Playwright, e mostram só que a casa desenha igual nos dois motores ([Firefox 162](captures/stage-7/editor-firefox-162.webp) e [WebKit 27.2](captures/stage-7/editor-webkit-27.2.webp)). Todos usam a mesma GPU por baixo, e por isso isso não se estende a outras máquinas.
- A gravação da casa fica na origem `localhost:3100` do navegador, separada da `localhost:3000`. O roteiro apaga o banco `reforma3d` ao terminar.
- Nenhum leitor de tela foi usado.

## Método 2: a suíte E2E do Playwright nos outros motores

A suíte inteira (`pnpm test:e2e`, 262 testes) foi repetida em `firefox` e `webkit` com uma configuração temporária que só trocava o projeto. Os dois são as versões do Playwright (Firefox 162.0, WebKit 27.2), **não** os aplicativos instalados, e as suítes foram escritas para o Chromium. As falhas abaixo são o que a suíte diz, e a causa de cada grupo é a que foi achada, com a ressalva escrita onde é só hipótese.

### Chromium

**262 de 262** aprovados, com o build de produção, em 5 minutos.

### Firefox: 241 de 262

| Grupo                                                                                                                                         | Testes | Causa                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -----: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `newCDPSession` (toque, `visualization-touch.spec.ts`)                                                                                        |      3 | Só o Chromium tem o protocolo CDP. **Limite do teste**, e o toque real não foi conferido                                                                                                             |
| 404 esperado (`errors.spec.ts`)                                                                                                               |      2 | O teste procura o texto do erro de console do Chromium, que o Firefox não escreve. **Limite do teste**                                                                                               |
| Erro injetado na cena (`scene-fallback`, `visualization-failures`)                                                                            |      3 | O Firefox escreve entradas "Error" a mais no console durante o erro provocado pelo teste. **Não investigado a fundo**                                                                                |
| Foco por Tab ou por seta no teclado (`editor-a11y` ×4, `editor-selection`)                                                                    |      5 | O foco não chegou ao controle em 120 passos de Tab. **Hipótese não verificada**: o macOS não leva o Tab a botões sem "Acesso total ao teclado". **O teclado não foi verificado no Firefox**          |
| Imagem igual depois de mudar e desfazer (`editor-colors`, `editor-history`, `editor-move-wall` ×2, `editor-selection`, `visualization-modes`) |      6 | `isSameScene` aceita um nível de cor em até 64 valores, e o Firefox passou disso. **Não investigado**: pode ser a renderização do Firefox ou um defeito, e o roteiro do método 1 não compara imagens |
| Foco inteiro na tela (`visualization-a11y.spec.ts:184`)                                                                                       |      2 | "Aproximar" e "Afastar" saem com o foco fora da área esperada em 1280 e 320 px. **Não investigado**                                                                                                  |

### Safari (WebKit): 239 de 262, com um filtro

Sem filtro, o WebKit reprova **85** testes. **62 reprovam por "violações de CSP" e 1 por `console.error`, todas da mesma mensagem**: `Refused to apply a stylesheet ... style-src`. A causa achada: a captura de tela do Playwright (`screenshot()`) injeta uma folha de estilo na página, e a CSP de produção a recusa. Sem nenhuma captura, `/visualizacao`, `/verificacao` e `/` abrem sem erro, e depois de uma captura o erro aparece sem nenhum `<style>` no DOM. Para ver o resto, a suíte foi repetida com um **filtro temporário**, desfeito depois, que ignorava só `style-src-elem inline` no WebKit e o `console.error` com esse texto. **O filtro esconderia uma violação real do mesmo tipo.** O que cobre isso é o método 1 no Safari de verdade: nenhuma violação de CSP em toda a visita, sem nenhuma captura.

| Grupo                                                                                                                                                  | Testes | Causa                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | -----: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Teclado: Tab e foco (`editor-a11y` ×7, `editor-selection`, `visualization-a11y` ×3, `visualization-camera`, `visualization-hiding`, `diagnostic-page`) |     14 | O foco não chegou ao controle. **Hipótese não verificada**: o Safari só leva o Tab a campos de texto, a menos que "Acesso total ao teclado" esteja ligado. **O teclado não foi verificado no Safari**                                                                                                                                                |
| `newCDPSession` (toque)                                                                                                                                |      3 | Limite do teste, como no Firefox                                                                                                                                                                                                                                                                                                                     |
| 404 esperado (`errors.spec.ts`)                                                                                                                        |      2 | Limite do teste, como no Firefox                                                                                                                                                                                                                                                                                                                     |
| Imagem (`visualization.spec.ts:42` e `:72`, `visualization-modes.spec.ts:133`)                                                                         |      3 | A cor do canto da cena e o enquadramento diferem do esperado para o Chromium (35 pixels fora da margem, onde o esperado é 0). **Não investigado**: a captura do Safari mostra a casa inteira e correta                                                                                                                                               |
| 10 remontagens (`visualization-lifecycle.spec.ts:194`)                                                                                                 |      1 | O WebKit escreve "There are too many active WebGL contexts on this page, the oldest context will be lost" e "loseContext: context already lost" como `console.error`. **Investigado na T109** (abaixo): o código libera cada contexto, e o aviso é do WebKit, que conta contextos já perdidos até a coleta de lixo. **Limite do teste**, sem defeito |

### Contextos WebGL no WebKit (T109, SC-016, EC-41)

Investigado em 2026-12-17 no WebKit do Playwright 1.66.0, contra o build de produção, com [browser-check/webgl-contexts.mjs](browser-check/webgl-contexts.mjs). O programa repete as duas remontagens do teste (abrir uma casa sem cena e voltar, e sair da página e voltar) e conta o aviso. Ele roda sem sonda nenhuma, com uma sonda que guarda cada contexto (como a de `webgl-probe.ts`) e com uma que guarda só uma referência fraca (`WeakRef`), que não impede a coleta.

| Situação                                                     | Avisos em 10 ciclos | Avisos em 20 ciclos | Contextos criados / ainda alcançáveis / não perdidos, depois de 20 ciclos |
| ------------------------------------------------------------ | ------------------: | ------------------: | ------------------------------------------------------------------------- |
| Sem sonda: casa sem cena / saindo da página                  |               0 / 0 |               0 / 6 | não contados                                                              |
| Sonda que guarda os contextos                                |               0 / 0 |               6 / 7 | 22 / 22 / 1 e 23 / 23 / 1                                                 |
| Referência fraca, sem forçar a coleta                        |               0 / 0 |               5 / 6 | 22 / 21 / 1 e 23 / 22 / 1                                                 |
| Referência fraca, com a coleta forçada por memória, WebKit   |                   — |               5 / 6 | 22 / **1** / 1 e 23 / **1** / 1                                           |
| Referência fraca, com a coleta forçada por memória, Chromium |                   — |               0 / 0 | 22 / **1** / 1 e 23 / **1** / 1                                           |

- **O código libera cada contexto.** Depois de cada remontagem só um contexto não está perdido, o da cena atual. Quando a coleta de lixo roda, o WebKit apaga todos os outros, como o Chromium: nada da aplicação os mantém vivos.
- **O aviso vem da contagem do WebKit**, que inclui contextos já perdidos e ainda não coletados. O limite parece ser 16, porque o número de avisos é o de contextos acima de 16 (22 ou 23 criados, 5 a 7 avisos), mas isso não foi conferido no código do WebKit. Ele aparece mesmo sem sonda nenhuma, depois de 20 voltas pela página, porque a coleta não roda a tempo. A mensagem seguinte, "loseContext: context already lost", mostra que o contexto que o WebKit escolhe derrubar já estava perdido: **a cena em uso não é perdida**.
- **No teste**, a sonda de `webgl-probe.ts` guarda todos os contextos, o que antecipa o aviso. Rodado de novo no WebKit, os dois testes de 10 remontagens reprovam **só** pela fixture de `console.error` e de CSP (o aviso e a folha de estilo da captura), e **todas as contagens de recursos passam**. A CI roda só o Chromium, onde o aviso não existe.
- **Sem mudança de código.** Uma página que troca de casa muitas vezes no Safari pode mostrar o aviso no console, sem efeito na cena.

## Resumo do que não foi verificado

- **Edge**, e qualquer versão que não seja a indicada, e qualquer sistema além do macOS.
- **O teclado (Tab, setas e atalhos) no Firefox e no Safari**, deixado para verificação posterior (T108, decisão do responsável em 2026-12-17): os testes que o conferem não passam nesses motores, e o roteiro do método 1 não usa o teclado real. A causa provável é uma configuração do macOS, mas isso não foi conferido, e a acessibilidade pelo teclado (SC-013) está provada só no Chromium.
- **A liberação dos contextos WebGL no Safari real**: a T109 provou a liberação no WebKit do Playwright, sem GPU real, e não no Safari 27.2 instalado.
- **Toque, trackpad e mouse reais** em qualquer navegador além do Chrome, e leitor de tela em todos.
- **A caixa de salvar do download** e o seletor de arquivo reais.
- **Desempenho** no Firefox, no Safari e no Edge (ver [performance.md](performance.md)).
