# Contract: "Conferência do espaço" em `/visualizacao`

Textos em português comum, sem os termos do NFR-008. Nomes escolhidos pela pessoa vêm entre aspas e com o tipo do elemento (SEC-012). Componentes, tokens e estados do [design system](../../../docs/design-system.md), sem cor nova sem registro nele.

## Resumo

| Janela                | Lugar                                                         |
| --------------------- | ------------------------------------------------------------- |
| Três colunas (`wide`) | Topo da coluna da direita, fixo, com o painel rolando embaixo |
| Duas colunas e uma    | Logo abaixo da cena                                           |

| Situação                                             | Texto                                                                                           |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Em andamento                                         | "Conferindo o espaço…"                                                                          |
| Com resultados                                       | "2 conflitos e 1 ponto de atenção" · "4 informações"                                            |
| Só conflitos ou só atenções                          | "2 conflitos" ou "1 ponto de atenção": a quantidade zero não é escrita                          |
| Zero conflitos **e** zero atenções, análise completa | "Nenhum conflito encontrado no que o sistema confere", com as informações à parte               |
| **Só no PR 2**, zero conflitos e zero atenções       | "Nenhum conflito entre móveis. Paredes e portas ainda não são conferidas."                      |
| **Só no PR 2**, com resultados                       | "2 conflitos entre móveis. Paredes e portas ainda não são conferidas."                          |
| **No PR 3, até a T081**, zero conflitos e atenções   | A frase final e "Portas, janelas e limites da casa ainda não são conferidos."                   |
| **No PR 3, até a T081**, com resultados              | "2 conflitos. Portas, janelas e limites da casa ainda não são conferidos."                      |
| Incompleta                                           | "Conferência incompleta: ao menos 2 conflitos. Não foi possível conferir: Sofá "Sofá 2""        |
| Incompleta, zero                                     | "Conferência incompleta" e os elementos. **Nunca** "nenhum conflito" (SC-023)                   |
| Edição em andamento                                  | "Você está mudando a posição de um objeto. Estes números são de antes da mudança."              |
| Indisponível                                         | "Não foi possível conferir o espaço. A casa e a gravação continuam normais." e "Tentar de novo" |
| Sem objetos                                          | "Nada a conferir: a casa ainda não tem móveis"                                                  |
| Sem ambientes                                        | Acrescenta "Não há ambientes para comparar com os limites da casa"                              |

Botão "Ver a conferência": leva o foco ao título da lista.

## Lista e detalhe

- Seção "Resultados da conferência" no painel: o nome "Conferência do espaço" fica só com a região do resumo, para não haver duas regiões iguais. Ordem do FR-112, um título por categoria com a quantidade real.
- 50 itens e "Mostrar mais 50", com "Mostrando 50 de 19.900. Todos foram conferidos."
- Cada item é um botão que abre o detalhe no lugar (`aria-expanded`). Um aberto por vez.
- O detalhe traz: o que foi encontrado, elementos, ambiente, medida, "Identificado" ou "Possível", o que limita a conclusão e um botão "Selecionar Sofá "Sofá 2"" por elemento.
- "Informações" vem recolhida, com a quantidade.
- "O que não é conferido" fica sempre visível no fim: circulação, abertura de portas e janelas, espaço de instalação, teto, apoio e peso, normas. É um cartão próprio, logo abaixo da lista, e aparece também sem lista (casa sem móveis ou falha). No PR 2, traz também paredes, vãos e limites da casa; as paredes saem na T058, os vãos, na T062, e os limites, na T066. Sem ambiente declarado, o resumo diz que não há ambientes para comparar (EC-36).
- Gravidade com ícone **e** palavra (NFR-012).
- Filtros "Gravidade" e "Ambiente", em `<select>`. Um resultado em dois ambientes aparece nos dois; sem ambiente, em "Fora dos ambientes". Com filtro, a lista diz "Com o filtro: 2 de 7." e volta a 50 itens; o resumo não muda (FR-137). O resultado aberto que o filtro esconde é fechado.
- "Anterior" e "Próximo" ficam no fim do resultado aberto, com "2 de 7", na ordem da tela. O foco vai para o resultado que abre, e a lista mostra mais itens ou abre "Informações" quando preciso.

| Categoria | Frase                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------------------- |
| K-01      | "Sofá "A" e Mesa "B" ocupam o mesmo espaço." Medida: "Para separar, afaste 0,30 m."                                         |
| K-02      | "Pode haver um conflito entre … e …. Não foi possível comparar o desenho dos dois."                                         |
| K-03      | "Sofá "A" está sobre o Tapete "B"."                                                                                         |
| K-04      | "Sofá "A" atravessa a parede …." Uma medida por parede                                                                      |
| K-05      | "A porta … está ocupada por inteiro." ou "… em parte. Largura livre: 0,30 m."                                               |
| K-06      | "Armário "A" ocupa parte da janela …."                                                                                      |
| K-07      | "Há 0,05 m livres em frente à porta …, do lado do ambiente Quarto. Você pediu 0,60 m." Sem concordar com o nome do ambiente |
| K-08      | "Sofá "A" está em parte fora dos ambientes e das paredes da casa."                                                          |
| K-09      | "Sofá "A" está fora dos ambientes e das paredes da casa."                                                                   |
| K-10      | "O topo de Guarda-roupa "A" fica acima das paredes do ambiente: 2,75 m e 2,70 m. O sistema não conhece o teto."             |
| K-11      | "Quadro "A" está a 1,20 m do chão, sem nada encostado." Não fala em apoio, sustentação nem risco de cair                    |
| K-12      | "Tapete "A" está na passagem …."                                                                                            |

Toda frase de resultado identificado vale "no desenho e nas medidas da casa", dito no detalhe (FR-017).

## Painel do elemento selecionado

- **Objeto**: resultados que o envolvem, ambientes que ocupa, em que está encostado, relação "em parte no espaço de …, sem partes que se cruzam" e, com a US-006, "Espaço em volta".
- **Porta ou passagem**: resultados, distância em frente a cada lado e "A abertura da folha não é conferida".
- **Janela e parede**: resultados.

## Cena

Só o resultado aberto, em traço **tracejado** duplo. A seleção continua contínua. Abrir não muda seleção nem câmera. Em edição, o elemento em movimento perde o tracejado. Parede oculta usa a marca no piso, como hoje.

## Foco, teclado e anúncios

| Situação                                 | Comportamento                                                             |
| ---------------------------------------- | ------------------------------------------------------------------------- |
| O resultado aberto deixa de existir      | Fecha. Se o foco estava nele, vai para o título da lista                  |
| A lista muda e o foco está em outro item | O foco fica                                                               |
| Alteração confirmada                     | Até um anúncio, 1 s depois da última, só se conflitos ou atenções mudaram |
| Arraste, cancelamento, recusa            | Nenhum anúncio da conferência                                             |

## Aviso da SPEC-005 (C-01, FR-160, FR-164)

Muda no PR que mostra os primeiros resultados, nos dois lugares. Até a US-006, dizia só "identifica conflitos"; desde a T097, usa o texto completo do FR-160. O teste que procura afirmações de encaixe passa a cobrir os textos novos.

## Atributos para teste

A região expõe a situação e as quantidades em atributos `data-`, para os testes esperarem o fim da análise sem tempo fixo.
