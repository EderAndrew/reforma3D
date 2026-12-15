# Evidência: etapa 004.5 — Guardar e reabrir a casa (PR 4, parte 1)

**Status**: **em andamento**. T080 a T086 feitas e verificadas. T087: verificação de design, medidas, V1, V12, V13 e V17 feitas. **Falta** a conferência em Firefox, Safari e navegação privada, e o PR. Nenhum commit, push nem PR foi feito (depende de autorização do responsável).

**Ambiente**: MacBook Air, Apple M4, macOS (Darwin 27.2.0), Node.js 26.15.0, pnpm 11.29.1. Testes de interface em Chromium headless (Playwright, SwiftShader).

## O que foi feito

| Tarefa | Resultado                                                                                                                                                                                                                                                                                                                                                       |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T080   | `@repo/editor/house-file`: `readHouse`, `writeHouse`, `isFileTooLarge`. `house-file.test.ts`, 43 testes: cada passo da leitura (0 a 8), limite de caracteres no máximo e um além, limite de bytes, ida e volta idêntica, mesmo texto para a mesma casa e independente da ordem dos objetos, nome com marcação preservado como texto                             |
| T081   | `tests/hostile-house.test.ts`, 15 testes: `__proto__` (e o protótipo de `{}` continua intacto), aninhamento de 200.000 níveis, campo a mais em cada nível, versão desconhecida, cor inválida (8 formas), referência inexistente, itens demais (inclusive somando paredes e pisos), envelope e aparência nulos. Nenhum lança, nenhum dado é aproveitado em parte |
| T082   | `storage/save-queue.ts`, 23 testes com armazenamento falso: cada transição de `SaveStatus`, uma gravação por vez, só o estado mais novo espera, falha com nova tentativa, conflito que para tudo, "Manter esta" e gravação desligada que nenhuma alteração religa                                                                                               |
| T083   | `storage/house-storage.ts` sobre o IndexedDB nativo: ler, gravar com a revisão conferida na mesma transação, e apagar. Sucesso só em `complete`. Não há teste unitário (sem dependência nova, e o Node não tem IndexedDB): é provado pelo e2e                                                                                                                   |
| T084   | `open-saved-house.tsx` (as quatro linhas da abertura, leitura em paralelo ao carregamento do código 3D), `save-status.tsx` e `storage/save-texts.ts`. Aviso provisório da barra retirado                                                                                                                                                                        |
| T085   | "Apagar dados salvos" em `file-menu.tsx`, com `confirm-dialog.tsx` (foco em "Cancelar"), exemplo original, histórico limpo e nenhuma gravação até a próxima alteração                                                                                                                                                                                           |
| T086   | `editor-storage.spec.ts`, 15 testes (dois acrescentados na verificação de design: axe e tela estreita)                                                                                                                                                                                                                                                          |

### Decisões e desvios

- **`writeHouse` devolve resultado**, `{ ok: true, text }` ou `{ ok: false, reason: "too-large" }`, e não texto solto. O texto passa por uma ordenação própria das chaves (`canonicalJson`), e não por `JSON.stringify` direto: a ordem das chaves de um projeto depende de como o objeto foi montado, e "a mesma casa dá o mesmo texto" não podia depender disso. A recusa por tamanho não tem teste: nenhuma casa válida chega perto do limite, e criar uma só para isso não prova nada além da comparação.
- **Passo 0 da leitura (4.194.304 bytes do arquivo)** é `isFileTooLarge(size)`, fora de `readHouse`, porque o pacote não conhece arquivos. Quem lê o arquivo (etapa 004.6) o chama antes de ler.
- **Armazenamento indisponível** não é uma situação de `SaveStatus`: a página passa `queue: null` e mostra um aviso fixo. O contrato da tela tem texto só para as sete situações, então o texto do aviso fixo (`UNAVAILABLE_TEXT`) é novo e **precisa de revisão do responsável**. Sem fila, o menu "Arquivo" não aparece.
- **"Exportar antes" e "Exportar"** (confirmação de apagar, "Falhou", "Outra aba", "Desligada") **não existem ainda**: exportar é a etapa 004.6 (Phase 13). Os botões entram lá. Hoje a única saída para os dados é "Baixar os dados guardados", só com a gravação desligada.
- **Menu "Arquivo"** é um `<details>`, e não um `popover`: o posicionamento por âncora do `popover` ainda não é igual nos três navegadores. As outras três ações do menu entram na 004.6.
- **Um defeito achado no e2e**: `store.put` lançando (cota, dado que não se copia) saía como `pageerror` por uma promessa rejeitada sem tratamento. Agora a transação é abortada e a gravação falha de forma normal ("Não foi possível salvar"). O teste "IndexedDB que falha ao gravar" cobre.
- **Casa vazia ou incompleta gravada**: não existe. Só casas válidas e editáveis chegam à fila.

## Verificações

| V   | Resultado                                                                                                                                                                                                                                                                                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1  | `format:check`, `lint` (`--max-warnings 0`), `check-types`: aprovados. `test`: geometry 1160, renderer 688, editor 335, web 481, todos aprovados. `build`: aprovado                                                                                                                                                                      |
| V12 | **Com recarga**: a casa gravada volta idêntica e com o histórico vazio (e2e "reabre a casa idêntica"), e o texto gravado só tem envelope, projeto e cores. A lista de confirmação de posição (E9) depois de recarregar **não foi conferida na tela**                                                                                     |
| V13 | e2e: reabrir idêntica e com histórico vazio; registro danificado e de outra versão com as três escolhas e nada apagado; gravação desligada intacta depois de várias alterações (EC-73); IndexedDB ausente; IndexedDB que falha e "Tentar de novo"; duas abas com "Abrir a outra" e "Manter esta"; apagar e apagar logo depois de alterar |
| V17 | `pnpm run audit`: nenhuma vulnerabilidade. `licenses:check`: aprovado. `test:e2e`: **226 aprovados** (15 em `editor-storage.spec.ts`), sem erro de console, `pageerror`, requisição a outra origem nem violação de CSP                                                                                                                   |

### Firefox, Safari e navegação privada (automatizado)

`e2e/editor-storage.spec.ts` inteiro (15 testes) rodou com o Playwright 1.66 em três projetos de uma configuração temporária, fora do repositório, que herda a `playwright.config.ts` e troca só os navegadores: `firefox` (Firefox, build 1586), `firefox-private` (o mesmo, com `browser.privatebrowsing.autostart`, ou seja, tudo em navegação privada) e `webkit` (WebKit 27.2, o motor do Safari). Depois da correção abaixo: **45 de 45 aprovados**.

- **Firefox em navegação privada**: o IndexedDB funciona, só que na memória. A casa grava, reabre na recarga e passa nas mesmas verificações de V13.
- **Chrome e Safari em navegação privada**: o Playwright abre cada teste num contexto sem dado gravado em disco (perfil "off-the-record" no Chromium, armazenamento efêmero no WebKit), que é o mecanismo da janela anônima e da janela privada. Os 226 testes de Chromium e os 15 de WebKit já rodam assim. Não é a janela privada aberta por uma pessoa: essa foi conferida à mão (abaixo).

### Janela privada, à mão (2026-12-15)

Build de produção (`pnpm build && pnpm start`, com a correção do Safari), em `http://localhost:3000/visualizacao`, numa janela privada do Chrome, do Firefox e do Safari instalados no macOS. Em cada um: abrir a casa de exemplo, alterar e ver a gravação concluir, recarregar e ver a casa alterada com o histórico vazio, abrir "Apagar dados salvos" e cancelar, e fechar a janela e abrir outra privada, que volta ao exemplo original sem erro. **Tudo certo nos três**, segundo a pessoa que conferiu.

Medidas de abertura e gravação: [performance.md § Etapa 004.5](./performance.md#etapa-0045-t087-r-11-nfr-005).

## Verificação de design

- **`modern-web-guidance`** (buscas `confirmation modal dialog`, `dropdown menu disclosure`, `status message live region`; guias `dialog`, `menu`, `viewport-aware-dropdowns`): a confirmação usa `<dialog>` nativo com o foco no botão seguro ("Cancelar"), como o guia pede para ação destrutiva, e `Esc` cancela. O menu "Arquivo" é um grupo de botões revelado por um `<details>`, sem `role="menu"`, como o guia pede quando não há navegação por setas. `closedby` não foi usado (disponibilidade limitada). Só falha, conflito e gravação desligada são anunciados, pelo anunciador que a página já tem.
- **`gemini-frontend-design`** (lista final do skill): sem rótulos decorativos, chips ou numeração. Textos da escala existente (`text-sm`, `text-lg`, o título da página). Sem travessão nos textos novos. `transition-colors`, nunca `transition-all`. Os três botões da tela de dado com problema têm o mesmo peso de propósito: nenhum é a ação principal, e a que apaga não recebe o foco.
- **Chrome DevTools MCP**, build de produção:
  - Capturas em 1440 px, em janela de 500 px e emulando 390×844 (celular, toque): barra, menu aberto, confirmação e tela de dado com problema.
  - Console: só o aviso `THREE.Clock` deprecated, da biblioteca 3D, que já existia antes desta etapa. Nenhum erro.
  - Rede: 24 requisições, todas da própria origem; fonte Inter em `woff2`, servida pelo Next.
  - Lighthouse (navegação), desktop e celular: Acessibilidade, Boas práticas, SEO e Navegação por agentes **100**, nenhuma auditoria reprovada. Lighthouse (instantâneo) na tela de dado com problema: 100 nas quatro.
- **Axe** no e2e: barra salva, menu aberto, confirmação, tela de dado com problema e gravação desligada, sem violação e sem palavra proibida.

### Defeitos achados e corrigidos na verificação

- **Menu "Arquivo" em tela estreita** fazia a página rolar para o lado (587 px de conteúdo numa janela de 500 px): o painel flutuava à esquerda do botão e passava da borda. Agora, em tela estreita, ele entra no fluxo abaixo do botão, e em tela larga flutua alinhado à direita do botão. Teste novo: "em tela estreita, o menu aberto não faz a página rolar para o lado".
- **Tela de dado com problema e estado "Abrindo a casa…"** não tinham o título "Casa de exemplo", que o contrato pede sempre visível, e começavam por um `h2`. Agora têm o mesmo título da barra. O teste de acessibilidade confere o `h1`.
- **"Apagar dados salvos" não funcionava no Safari** (achado no WebKit, 2 testes reprovados e 2 por tempo esgotado). No Safari, clicar num botão não lhe dá o foco: o foco saía do `summary` do menu com `relatedTarget` nulo, o `onBlur` fechava o menu e o clique se perdia, sem abrir a confirmação. Agora apertar dentro do painel não move o foco (`preventDefault` no `mousedown`), e o teclado segue igual. Depois disso: 45 de 45 nos três projetos e 226 de 226 em Chromium.

## Não executado

| Item de T087      | Situação                       |
| ----------------- | ------------------------------ |
| Pull request e CI | **Não feito**, sem autorização |

`SECURITY.md` foi atualizado com a nova fronteira (seção "Gravação local" e a linha "IndexedDB → editor").
