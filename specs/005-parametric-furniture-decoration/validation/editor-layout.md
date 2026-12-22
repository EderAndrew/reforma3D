# Layout do editor (`/visualizacao`)

Data: 2026-12-21. Pedido do dono: deixar a tela de visualização parecida, de longe, com a captura `18.14.13` de
`docs/design/references`. Fora do escopo da SPEC-005 (só leiaute, sem regra de domínio). As regras estão em
`docs/design-system.md`, seção "Layout do editor".

## O que mudou

- Barra do topo fina (`h-14`) só com o logo, e faixa de título com `h1`, nome e situação da gravação à esquerda, e nome
  do projeto, histórico, "Arquivo" e "Adicionar objeto" (agora o único botão primário) à direita.
- Em telas largas, três colunas da altura da janela: controles de visualização (16rem), cena e painel (24rem). Só as
  colunas laterais rolam. A ordem do código continua cena, controles e painel, e é a que as telas estreitas mostram.
- A descrição da cena chegou a ficar sobre o canvas, como a etiqueta da captura, mas cobria a casa e entrava nas
  comparações de imagem dos testes. Voltou para a faixa embaixo da cena.
- Itens da captura que o produto não tem não entraram: orçamento, ferramentas de medir e pisos, bússola, ajuda.

## Verificação

| Verificação                                                                                     | Resultado                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Suíte E2E (Chromium, build de produção)                                                         | 341 de 342 na rodada completa. A falha (`editor-history.spec.ts:162`) passou 10 de 10 sozinha                                                                  |
| `editor-selection.spec.ts:185` (varredura de cliques)                                           | Passou 2 de 2 com janela de 1496 × 720, que devolve o canvas de 856 × 529 para o qual a grade foi feita                                                        |
| Altura da página                                                                                | Igual à da janela em 1440 × 900 e 1280 × 720, com e sem seleção. Em 390 px, empilhada, sem rolagem lateral                                                     |
| Lighthouse (desktop e celular)                                                                  | Acessibilidade, boas práticas, SEO e navegação por agentes: 100. Nenhuma auditoria reprovada                                                                   |
| Console                                                                                         | Só o aviso de `THREE.Clock` obsoleto, que já existia                                                                                                           |
| Rede                                                                                            | Fonte Inter (`woff2`) e CSS servidos da própria origem                                                                                                         |
| `gemini-frontend-design`                                                                        | Sem banner de abertura, três tamanhos de texto (18, 16 e 14 px), um botão primário, sem sobretítulos nem enfeites                                              |
| `modern-web-guidance` (`css-layout`, `form-factor-adaptation`, `content-first-noise-reduction`) | `dvh` na altura, `min-h-0` nas colunas da grade, `overflow-y: auto`, ordem do código igual à do foco (a cena não tem parada de tabulação), barra fixa compacta |

A ordem de leitura do leitor de tela começa pela cena, que é uma região com nome, e só então os controles à esquerda.
Escolha registrada: manter a ordem do código das telas estreitas, exigida pelo teste de telas estreitas.

## Correção de 2026-12-22: janelas baixas e perto de 1024 px

A investigação do PR #68 achou dois problemas que os testes não cobriam:

- **Cena cortada**: com três colunas da altura da janela, a cena tem mínimo de `26rem`, e nem ela nem a página rolavam. Em
  1024 × 500, 110 px da cena e toda a descrição ficavam fora do alcance. Em 1280 × 600, 27 px da descrição.
- **Cena estreita**: em 1024 px, ela ficava com 384 px de largura.

As três colunas passaram a pedir 1280 × 704 px (`wide`). Abaixo disso, a partir de 1024 px, são duas colunas: a página rola,
e o painel a acompanha com a própria rolagem. Decisão do responsável em 2026-12-22.

| Verificação                                      | Resultado                                                                                                                                           |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `editor-layout.spec.ts` (novo)                   | 9 de 9: sete tamanhos de janela sem corte, três colunas a partir de 1280 × 704, e a cena parada enquanto o painel rola                              |
| Suíte E2E completa (Chromium, build de produção) | 351 de 351                                                                                                                                          |
| Cena em 1024 × 768                               | 598 × 416 px (antes, 384 × 489)                                                                                                                     |
| Lighthouse em 1024 × 768                         | Acessibilidade, boas práticas, SEO e navegação por agentes: 100                                                                                     |
| Console                                          | Só o aviso de `THREE.Clock` obsoleto, que já existia                                                                                                |
| `gemini-frontend-design`                         | Sem mudança de cores, tipografia ou componentes. Em duas colunas, os cartões e espaços são os das telas estreitas                                   |
| `modern-web-guidance` (`css-layout`)             | Sem `order` nem inversão: a ordem visual em duas colunas é a do código e a do foco. `overflow-y: auto` e `min-width: 0` onde o conteúdo pode passar |

Não conferido: Firefox, Safari e Edge reais, leitor de tela e toque em aparelho.
