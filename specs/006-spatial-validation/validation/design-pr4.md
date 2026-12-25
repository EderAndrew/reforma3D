# Design do PR 4: resultado na cena e no painel (T082)

Conferido em 2026-12-25, no build de produção, em Chrome com GPU, sobre a casa de referência com um sofá atravessando a parede do meio.

## gemini-frontend-design (verificação, sem redesenho)

- Nenhuma fonte, cor de interface, imagem ou componente novo. A seção "Conferência deste elemento" usa os tokens e os itens da lista que já existiam.
- Um só tamanho de texto na seção (14 px); hierarquia por peso e cor. Sem selos, sobretítulos ou cartões dentro de cartões.
- Títulos em ordem: "Elemento selecionado" (h2), nome do elemento (h3), "Conferência deste elemento" (h4), categoria (h5).

## modern-web-guidance

- Uma busca nova (hierarquia de títulos em painel) só apontou o guia geral `accessibility`, já lido no PR 3 e não relido aqui. Conferido contra ele: resultado aberto por botão com `aria-expanded`, foco mantido, texto completo sem a cena.
- O traço é reforçado por forma (tracejado), e não só por cor (FR-151). Nada pisca nem anima (NFR-016).

## Chrome DevTools

| Verificação                                         | Resultado                                                                                                   |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Lighthouse (snapshot, computador, resultado aberto) | 100 em acessibilidade, boas práticas, SEO e navegação por agente; 35 de 35                                  |
| Console                                             | Só o aviso `THREE.Clock`, que vem da biblioteca e já existia                                                |
| Rede                                                | Nenhum pedido fora da própria origem                                                                        |
| Rolagem lateral                                     | Nenhuma em 1440 px nem na menor janela que o Chrome com janela aceitou (500 px); 360 px é coberto pelos E2E |
| Alvos da seção                                      | 56 px (item) e 38 px (botão)                                                                                |

## Contraste da linha (NFR-016)

O traço é duplo: `#262626` por fora e `#ffffff` por dentro. Entre as duas, a razão é de 15,1:1; para qualquer cor de fundo, ao menos uma delas tem 3,8:1 ou mais (a raiz de 15,1), acima dos 3:1 pedidos.

Estes valores são **calculados** a partir das cores. No navegador com GPU, o traço foi só olhado, nas vistas 3D e superior; nenhum pixel foi medido.

## Achado corrigido

A primeira versão (10 px e 7 px, traços de 20 cm) virava um "zíper" nas paredes, cujas duas faces ficam a poucos pixels. Passou a 7 px e 4 px, com traços de 45 cm e vãos de 30 cm. Uma parede com várias aberturas continua sendo o caso mais carregado, por ter muitas arestas próximas.

Com o móvel selecionado, o contorno contínuo (4,5 px) cobre o meio do tracejado, que sobra cerca de 1 px de cada lado: os dois se distinguem, mas de forma discreta.
