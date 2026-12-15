# Evidência: etapa 004.6 — Exportar, importar e restaurar (PR 4, parte 2)

**Status**: **concluída**. T088 a T092 feitas e verificadas: verificação de design, V1, V14 e V17, motores conferidos
pelo Playwright, baixar e importar conferidos à mão no Chrome, no Firefox e no Safari, e a CI do PR #28 aprovada.

**Ambiente**: MacBook Air, Apple M4, macOS (Darwin 27.2.0), Node.js 26.15.0, pnpm 11.29.1. Testes de interface em
Chromium headless (Playwright, SwiftShader), e Firefox e WebKit do Playwright 1.66.

## O que foi feito

| Tarefa | Resultado                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T088   | `storage/house-download.ts`: `downloadHouse(house, now, deliver)`. Conteúdo de `writeHouse`, nome de `houseFileName` com o relógio recebido, e uma casa que a leitura recusaria por tamanho não vira arquivo. `house-download.test.ts`, 8 testes: nome do relógio recebido e não do da máquina, nenhum dado do projeto no nome, mesmo nome no mesmo minuto (EC-83), ida e volta pela leitura, `blob:` em UTF-8 e endereço liberado só depois do download |
| T089   | `replace-house.ts`: `prepareReplacement` e `prepareFromFile` (validar e gerar a cena, sem mudar nada), `replaceHouse` (gravar e só então trocar) e `continueWithoutSaving` (a segunda confirmação). `replace-house.test.ts`, 26 testes, com a loja e a fila reais e armazenamento falso. Uma mutação (abrir a casa antes de gravar) derrubou 5 deles                                                                                                     |
| T090   | `file-menu.tsx` com "Exportar para arquivo", "Abrir projeto salvo em arquivo", "Voltar ao exemplo original" e "Apagar dados salvos", e os avisos do contrato. `replace-house-dialog.tsx` com as janelas de confirmar, recusar, falha de gravação e segunda confirmação. "Exportar" na barra quando a gravação falhou, tem conflito ou está desligada. Os textos estão em `storage/save-texts.ts`, com teste                                              |
| T091   | `e2e/editor-files.spec.ts`, 26 testes. Detalhe em V14, abaixo                                                                                                                                                                                                                                                                                                                                                                                            |

### Decisões e desvios

- **A fila ganhou duas operações** (`save-queue.ts`, 7 testes novos): `whenIdle()`, para a troca conferir a revisão que
  a própria fila deixou, e não perder uma gravação em andamento para um falso conflito. E `restart` com uma casa ainda
  não gravada (`failed` e `other-tab`), para "Tentar de novo" e "Manter esta" depois de uma troca.
- **Recusas**: `not-a-house`, `unsupported-version` e `too-large` têm texto próprio. Envelope danificado, aparência
  inválida, projeto inválido e cena recusada viram "Este arquivo tem problemas.", com as mensagens do Geometry Core
  quando há, até 10. Toda recusa termina com "Nada foi alterado."
- **Outra aba gravou antes**: a troca para, e a fila fica em "Este projeto mudou em outra aba" com a casa atual à
  espera de "Manter esta". "Continuar sem salvar" não é oferecido.
- **Gravação desligada** (EC-73): a confirmação diz que os dados guardados com problema serão substituídos, e a troca
  grava por cima. Seguir sem salvar nesse caso mantém a gravação desligada e o dado intacto.
- **"Exportar antes"** não fecha a janela: `ConfirmDialog` ganhou ações `stays`.
- **Sem IndexedDB**, o menu "Arquivo" continua escondido, como já exigia um teste da etapa 004.5. Exportar sem
  armazenamento fica para uma decisão futura.
- **Tipo do arquivo**: o campo não tem `accept`. O contrato diz que o tipo não é conferido, e um arquivo de outro tipo
  precisa poder ser escolhido para ser recusado pelo conteúdo.
- `Problems` (de `project-status.tsx`) passou a ser exportado, com `className`, para a lista de recusa.

## Verificações

| V   | Resultado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1  | `format:check`, `lint` (`--max-warnings 0`), `check-types`: aprovados. `test`: geometry 1160, renderer 688, editor 335, web 524 (43 novos), todos aprovados. `build`: aprovado                                                                                                                                                                                                                                                                                                                          |
| V14 | `editor-files.spec.ts`: ida e volta idêntica com nome, cores e confirmações, e recarga; confirmação com projeto atual, projeto do arquivo e nome do arquivo; nomes iguais; nome com marcação e longo; cancelar e `Esc`; "Exportar antes"; histórico limpo; oito recusas e a lista de problemas; o mesmo arquivo duas vezes; voltar ao exemplo; outra aba gravou antes; falha de gravação com cancelar, "Tentar de novo" e a segunda confirmação, com o registro anterior intacto até a próxima gravação |
| V17 | `pnpm run audit`: nenhuma vulnerabilidade (a primeira execução falhou por rede, e a repetição passou). `licenses:check`: aprovado. `test:e2e`: **252 aprovados**, sem erro de console, `pageerror`, requisição a outra origem nem violação de CSP                                                                                                                                                                                                                                                       |

### Firefox, Safari e navegação privada (automatizado)

`editor-files.spec.ts` e `editor-storage.spec.ts` (41 testes) rodaram com uma configuração temporária, fora do
repositório, que herda a `playwright.config.ts` e troca só os navegadores: `firefox`, `firefox-private` (tudo em
navegação privada) e `webkit` (o motor do Safari). **123 de 123 aprovados**: o seletor de arquivo e o download funcionam
nos três motores. Depois disso só mudaram o `aria-label` do campo escondido e a frase do projeto do arquivo num nó de
texto só (ver abaixo), e esses 41 testes foram repetidos em Chromium, aprovados.

### Chrome, Firefox e Safari instalados, à mão (2026-12-15)

Build de produção (`pnpm start`) em `http://localhost:3000/visualizacao`, numa janela normal de cada navegador
instalado no macOS. Em cada um: renomear e exportar (arquivo `casa-reforma3d-AAAA-MM-DD-HHmm.json`, sem o nome do
projeto), abrir o arquivo com outro nome na tela (confirmação com projeto atual, projeto do arquivo e nome do arquivo,
foco em "Cancelar"), "Exportar antes" com a janela continuando aberta, substituir (nome do arquivo, "Desfazer"
desativado, "Salvo neste navegador"), recarregar, recusar um arquivo que não é projeto ("Nada foi alterado.") e voltar
ao exemplo original. **Tudo certo nos três**, inclusive o seletor de arquivo e o download no Safari, segundo a pessoa
que conferiu.

## Verificação de design

- **`modern-web-guidance`**: as buscas `file upload input` e `download file link` não acharam guia específica.
  Retomada a guia `forms`: o campo de arquivo é acionado por um botão com nome visível e fica escondido com `hidden`,
  o que é certo para um campo que a pessoa não usa diretamente (a receita `visually-hidden` da guia vale para
  checkbox e rádio estilizados). O `aria-label` do campo escondido era redundante e foi retirado.
- **`gemini-frontend-design`** (lista final do skill): sem rótulos decorativos, chips ou numeração. Só `text-sm` e
  `text-lg`, da escala existente. Sem travessão nos textos novos (um teste confere). `transition-colors`, nunca
  `transition-all`.
- **Chrome DevTools MCP**, build de produção, contexto isolado:
  - Capturas em 1440 px: menu aberto e "Voltar ao exemplo original?". Em 390×844 (celular, toque): menu aberto,
    "Voltar ao exemplo original?" e "Substituir o projeto?" com um nome de arquivo de 118 caracteres e marcação.
  - Nome com marcação: nenhum `<img>` criado, nenhum estouro da janela nem da página (390 de 390 px), título intacto.
  - Foco inicial em "Cancelar" nas confirmações.
  - Console: só os avisos `THREE.Clock` deprecated, da biblioteca 3D, e `browsing-topics` na `Permissions-Policy`,
    que já existiam (SPEC-001, `us7-security.md`). Nenhum erro.
  - Rede: 24 requisições, todas da própria origem. Fonte Inter em `woff2`, servida pelo Next.
  - Lighthouse (instantâneo) com "Voltar ao exemplo original?" aberto, desktop: Acessibilidade, Boas práticas, SEO e
    Navegação por agentes **100**, nenhuma auditoria reprovada. Lighthouse (navegação), celular: **100** nas quatro,
    52 auditorias aprovadas e nenhuma reprovada.
- **Axe** no e2e: menu com as quatro ações, confirmação de importar, de voltar ao exemplo, lista de problemas, falha de
  gravação e segunda confirmação, sem violação e sem palavra proibida.

### Defeitos achados e corrigidos na verificação

- **A segunda confirmação nunca abria** (achado pelo e2e). Da janela "Não foi possível salvar o outro projeto" para
  "Continuar sem salvar?", o React reaproveitava o mesmo `<dialog>`, já fechado pela escolha anterior. Cada etapa tem
  agora a sua `key`.
- **A frase do arquivo saía em cinco pedaços** na árvore de acessibilidade ("Projeto do arquivo: …", ", em", o nome,
  "."), e um leitor de tela a leria aos trancos. Agora é um texto só, com quebra em qualquer ponto para nomes longos.

### Observação

Em 390 px, os três botões das confirmações não cabem numa linha, e "Cancelar" vai sozinho para a linha de baixo, à
direita. É o mesmo `flex-wrap` das confirmações da etapa 004.5. Legível e com o foco certo, mas pode ganhar botões
empilhados em tela estreita numa etapa de acabamento.

## Pull request e CI

[PR #28](https://github.com/EderAndrew/reforma3D/pull/28), da branch `004-pr4b-file-exchange` para `main`. CI no
commit `2a244a3` ([execução 49575021823](https://github.com/EderAndrew/reforma3D/actions/runs/49575021823)):
`quality` aprovado em 2m43s, `e2e` em 10m17s e `security` em 32s.

`SECURITY.md` foi atualizado com a nova fronteira (linha "Arquivo escolhido → editor" e seção "Exportar e abrir
arquivo").
