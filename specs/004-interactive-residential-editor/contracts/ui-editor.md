# Contrato: página do editor

Endereço `/visualizacao`. Título "Sua casa · Reforma3D". Estende o [contrato da SPEC-003](../../003-procedural-3d-rendering/contracts/ui-visualization.md), que continua valendo no que não é citado aqui. Textos em português, sem coordenadas, "eixo", "topologia", "offset" ou nome de biblioteca.

`/verificacao` recebe a região "Verificação", com `HouseViewer` sem edição e sem gravação. Não é indexada nem tem link no produto. `/` continua sendo o diagnóstico.

## Regiões

| Região              | Conteúdo                                                                                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Barra               | Nome da casa, situação da gravação em texto, Desfazer, Refazer e menu "Arquivo": Exportar, Importar, Restaurar a casa original, Apagar dados salvos |
| "Casa em 3D"        | A maior região em desktop, com os controles atuais de modo e câmera                                                                                 |
| "Elementos da casa" | Lista por ambiente: lados de parede, aberturas, e as paredes inteiras. Sempre disponível, pode ser recolhida                                        |
| Painel              | O elemento selecionado. Sem seleção: "Sobre a casa" e "Medidas", como hoje                                                                          |

**Desktop**: cena à esquerda, lista e painel à direita, usando a largura da tela. **Estreito, a partir de 360 px**: uma coluna, com barra, cena, painel e lista. O campo em uso fica visível com o teclado aberto, e a página não rola para o lado.

## Seleção

| Ação          | Ponteiro            | Teclado e lista                 |
| ------------- | ------------------- | ------------------------------- |
| Selecionar    | Clique ou toque     | Item da lista                   |
| Lado ↔ parede | Botão no painel     | O mesmo botão                   |
| Cancelar      | Clique fora da casa | `Esc` ou botão "Limpar seleção" |

Um anúncio diz o elemento selecionado, uma vez. O foco não sai da lista. Parede oculta: "Esta parede está oculta nesta visão. A marca no chão mostra onde ela fica."

## Campos

- Rótulo, unidade "m", valor atual com vírgula, origem e situação, como "Informada por você · não confirmada".
- Aplicar: `Enter` ou o botão do campo. `Esc` no campo descarta o valor digitado.
- O erro fica ligado ao campo, é anunciado uma vez, e o foco continua nele.
- Só leitura é texto, e não campo desabilitado.

| Campo               | Ajuda mostrada                                                                                 |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| Espessura           | "A parede cresce metade para cada lado."                                                       |
| Largura da abertura | "Cresce para o lado do canto com [parede]. A outra ponta fica parada." Ponta e sentido na cena |
| Altura da abertura  | "A parte de baixo fica parada."                                                                |
| Posição da abertura | "Distância até o canto com [parede]."                                                          |
| Mover parede        | Escolha do lado, distância e "Mudam de tamanho: Sala de estar, Quarto". Seta na cena           |

Uma parede que não pode ser movida mostra o motivo no lugar do campo.

## Valor pendente

Título "Aplicar a mudança?". Texto: "Você digitou [valor] em [campo] e ainda não aplicou." Com mais de um: "Você tem [n] mudanças digitadas e não aplicadas", com a lista. Botões "Aplicar", "Descartar" e "Continuar editando", que recebe o foco e é o `Esc`.

## Confirmar

- **Uma medida**: botão "Confirmar medida" ao lado do valor não confirmado. "Confirme só se você mediu ou conferiu."
- **Posição**: "Confirmar posição" abre a lista, com caixa por item e "Marcar todos".

| Parte do item            | Texto                                                                                        |
| ------------------------ | -------------------------------------------------------------------------------------------- |
| Ponta compartilhada      | "Encontro com [parede B]. [Parede A]: 3,90 m até [parede]. [Parede B]: 3,50 m até [parede]." |
| Outra ponta pendente     | "[Parede B] também tem outra ponta por confirmar."                                           |
| Espessura não confirmada | "Esta distância depende de uma espessura não confirmada."                                    |
| Origem                   | "Informada por você", "Recalculada pelo editor", "Da planta" ou "Estimada"                   |

Pontas compartilhadas começam **sempre** desmarcadas, e as demais, marcadas. O botão diz quantas: "Confirmar 2 medidas". Nada na lista sugere que mudança causou a pendência. Lista desatualizada: "As medidas mudaram desde que a lista foi aberta. Confira de novo."

## Cotas

Em "Medidas", a lista "Medidas informadas" mostra **todas**, com valor informado, no desenho, diferença e situação. Só o valor informado é editável. "Mudar este valor não muda o desenho."

## Avisos de medidas

| Situação                       | Título                      | Texto                                                                       |
| ------------------------------ | --------------------------- | --------------------------------------------------------------------------- |
| Divergente, confirmada         | Há medidas que não combinam | O texto atual                                                               |
| Divergente, **não** confirmada | Há medidas a conferir       | "Uma medida que você ainda não confirmou é diferente da medida no desenho." |
| Não confirmada                 | Há medidas não confirmadas  | O texto atual                                                               |

Os avisos aplicáveis aparecem juntos. Ao aplicar uma mudança: "Mudança aplicada." E, quando for o caso: "Esta medida ainda não foi confirmada." e "[Cota] agora difere do desenho em 0,10 m."

## Cores

Doze amostras com nome, campo de cor própria, código em texto, "Restaurar a cor padrão" e, no ambiente, "Pintar todas as paredes". A amostra em uso tem marca além da cor. Nunca se fala em tinta, marca ou quantidade.

## Histórico

Botões e `Ctrl`/`⌘`+`Z`, e `Ctrl`/`⌘`+`Shift`+`Z`. Dentro de um campo de texto, os atalhos são do texto. O nome acessível diz o passo: "Desfazer: largura da porta entre Sala de estar e Quarto". Sem passos, o botão fica desabilitado.

## Motivos de recusa

| Motivo                                         | Texto                                                                                                |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `blocked`, por abertura                        | "Não dá para mover até aí: [porta] está no caminho."                                                 |
| `blocked`, por parede ou limite                | "Não dá para mover até aí: há outra parede no caminho." ou "…a divisão entre [ambientes]…"           |
| `linked-wall-consumed`                         | "Não dá para mover até aí: [parede] ficaria sem comprimento."                                        |
| `not-orthogonal`                               | "Paredes inclinadas ainda não podem ser movidas."                                                    |
| `free-end`                                     | "Divisórias e paredes com uma ponta solta ainda não podem ser movidas."                              |
| `not-perpendicular`                            | "Esta parede encontra [parede] em um ângulo que o editor ainda não aceita mover."                    |
| `boundary-not-perpendicular`                   | "A divisão entre [ambientes] encontra esta parede em um ângulo que o editor ainda não aceita mover." |
| `invalid-distance`                             | "Digite uma distância maior que zero."                                                               |
| `unintended-change`                            | "Esta mudança alteraria outras partes da casa."                                                      |
| Nome                                           | "Digite um nome de 1 a 100 caracteres."                                                              |
| Cor                                            | "Use um código como #c3d9e8."                                                                        |
| Lista de confirmação desatualizada             | O texto de "Confirmar"                                                                               |
| Ligação trocada                                | "[Porta] passaria a ligar outros ambientes."                                                         |
| `opening.out_of_bounds`                        | "[Porta] não cabe: a parede tem [limite]." Uma linha por abertura, até 3                             |
| `opening.junction_conflict`, `opening.overlap` | "[Porta] invadiria o encontro com [parede]." e "[Porta] ficaria sobre [janela]."                     |
| Faixa                                          | "Use um valor entre [mínimo] e [máximo]."                                                            |
| Número                                         | "Digite só números, como 2,75, com até 3 casas."                                                     |
| `room.*` e demais                              | "A casa ficaria com um ambiente impossível." ou a mensagem do Geometry Core                          |
| Cena não gerada                                | "Esta mudança passa do que a visualização aceita."                                                   |

Toda recusa termina com "Nada foi alterado."

## Gravação

| Situação     | Texto na barra                                               | Ações                                                       |
| ------------ | ------------------------------------------------------------ | ----------------------------------------------------------- |
| Sem mudanças | "Nenhuma mudança para salvar"                                | —                                                           |
| Não salva    | "Mudanças ainda não salvas"                                  | —                                                           |
| Salvando     | "Salvando…"                                                  | —                                                           |
| Salva        | "Salva neste navegador"                                      | —                                                           |
| Falhou       | "Não foi possível salvar"                                    | "Tentar de novo", "Exportar"                                |
| Outra aba    | "Esta casa mudou em outra aba"                               | "Abrir a outra", "Manter esta", "Exportar"                  |
| Desligada    | "Mudanças não serão salvas: os dados guardados têm problema" | "Baixar os dados guardados", "Apagar e começar", "Exportar" |

Só falha, conflito e gravação desligada são anunciados. Com a gravação desligada, a confirmação de importar ou restaurar acrescenta: "Os dados guardados com problema serão substituídos." O menu "Arquivo" diz: "Sua casa fica só neste navegador. Se os dados dele forem limpos, ela se perde. Exporte para guardar uma cópia."

## Trocar de casa

| Momento                    | Texto e ações                                                                                                                                                  |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Importar ou restaurar      | "Trocar [casa atual] por [casa nova]? O histórico de mudanças será limpo." "Exportar antes", "Trocar" e "Cancelar", com o foco                                 |
| Só a gravação falhou       | "Não foi possível salvar a casa nova. Nada foi trocado." "Cancelar", com o foco, "Tentar de novo" e "Continuar sem salvar"                                     |
| Outra aba gravou antes     | O aviso e as ações de "Outra aba". Nada é trocado, e "Continuar sem salvar" não é oferecido                                                                    |
| Segunda confirmação        | "Continuar sem salvar? O histórico será perdido, e a casa nova se perde ao fechar a página. A anterior continua salva até a próxima gravação dar certo."       |
| Arquivo recusado           | "Este arquivo não é uma casa do Reforma3D.", "…é de uma versão que ainda não abrimos.", "…é grande demais." ou "…tem problemas.", com até 10 mensagens         |
| Apagar                     | "Apagar a casa salva neste navegador? Isso não pode ser desfeito." "Exportar antes", "Apagar" e "Cancelar", com o foco                                         |
| Exportar                   | "O arquivo contém a planta da sua casa e não tem senha."                                                                                                       |
| Dado guardado com problema | "Não conseguimos abrir a casa salva neste navegador. Nada foi apagado." "Baixar os dados guardados", "Apagar e começar" e "Continuar com a gravação desligada" |

Ações que apagam ou trocam nunca são o botão com o foco inicial.

## Visão interna

Se uma edição deixar uma parede a menos de 30 cm da câmera: "A câmera mudou de lugar, porque uma parede chegou perto dela." (EC-72)

## Sem 3D

Lista, painel, campos, cores em texto, histórico e gravação funcionam. A região da cena mostra a alternativa da SPEC-003.

## Nunca

"Área total", promessa de segurança de obra, "confirmada" para uma mudança só aplicada, identificador interno, código de erro, tinta ou produto, e nome de ambiente como marcação.
