# Contrato: página do editor

Endereço `/visualizacao`. Título "Casa de exemplo · Reforma3D". Estende o [contrato da SPEC-003](../../003-procedural-3d-rendering/contracts/ui-visualization.md), que continua valendo no que não é citado aqui. Textos em português, sem coordenadas, "eixo", "topologia", "offset" ou nome de biblioteca.

`/verificacao` recebe a região "Verificação", com `HouseViewer` sem edição e sem gravação. Não é indexada nem tem link no produto. `/` continua sendo o diagnóstico.

## Regiões

| Região              | Conteúdo                                                                                                                                                                                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Barra               | "Casa de exemplo", sempre visível, nome do projeto, editável, situação da gravação em texto, Desfazer, Refazer e menu "Arquivo": Exportar para arquivo, Abrir projeto salvo em arquivo, Voltar ao exemplo original, Apagar dados salvos |
| "Casa em 3D"        | A maior região em desktop, com os controles atuais de modo e câmera                                                                                                                                                                     |
| "Elementos da casa" | Lista por ambiente: lados de parede, aberturas, e as paredes inteiras. Sempre disponível, pode ser recolhida                                                                                                                            |
| Painel              | O elemento selecionado. Sem seleção: "Sobre a casa" e "Medidas", como hoje, e o texto "Este projeto tem uma só versão. O editor não compara a casa de hoje com a mudança que você está testando."                                       |

**Desktop**: cena à esquerda, lista e painel à direita, usando a largura da tela. **Estreito, a partir de 360 px**: uma coluna, com barra, cena, painel e lista. O campo em uso fica visível com o teclado aberto, e a página não rola para o lado.

## Vocabulário da tela

| Ideia           | Na tela                                               | Nunca                                       |
| --------------- | ----------------------------------------------------- | ------------------------------------------- |
| Aplicar         | "Aplicar", "Mudança aplicada"                         | "Confirmar a mudança"                       |
| `confirmed`     | "revisada", "Marcar como revisada", "Revisar posição" | "confirmada", "por você", "medida no local" |
| Cota divergente | "difere do desenho"                                   | "errada", "inválida"                        |
| O que se edita  | "este projeto", "Casa de exemplo"                     | "sua casa", "minha casa"                    |

| Origem nos dados | Na tela                   |
| ---------------- | ------------------------- |
| `user`           | "Informada no projeto"    |
| `derived`        | "Recalculada pelo editor" |
| `plan`           | "Lida da planta"          |
| `inferred`       | "Estimada"                |

Vale também para nomes acessíveis, anúncios e os textos herdados da SPEC-003, que `/verificacao` compartilha.

## Seleção

| Ação          | Ponteiro            | Teclado e lista                 |
| ------------- | ------------------- | ------------------------------- |
| Selecionar    | Clique ou toque     | Item da lista                   |
| Lado ↔ parede | Botão no painel     | O mesmo botão                   |
| Cancelar      | Clique fora da casa | `Esc` ou botão "Limpar seleção" |

Um anúncio diz o elemento selecionado, uma vez. O foco não sai da lista. Parede oculta: "Esta parede está oculta nesta visão. A marca no chão mostra onde ela fica."

## Campos

- Rótulo, unidade "m", valor atual com vírgula, origem e situação, como "Informada no projeto · não revisada".
- Aplicar: `Enter` ou o botão do campo. `Esc` no campo descarta o valor digitado.
- O erro fica ligado ao campo, é anunciado uma vez, e o foco continua nele.
- Só leitura é texto, e não campo desabilitado.

| Campo               | Ajuda mostrada                                                                                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Espessura           | "A parede cresce metade para cada lado."                                                                                                                          |
| Largura da abertura | "Cresce para o lado do canto com [parede]. A outra ponta fica parada." Ponta e sentido na cena                                                                    |
| Altura da abertura  | "A parte de baixo fica parada."                                                                                                                                   |
| Posição da abertura | "Distância até o canto com [parede]."                                                                                                                             |
| Mover parede        | Escolha do lado, distância, seta na cena, prévia e o aviso fixo "O editor não verifica se a parede pode ser movida na obra. Consulte um profissional habilitado." |

Uma parede que não pode ser movida mostra o motivo no lugar do campo.

### Altura em todas as paredes

Botão "Aplicar esta altura a todas as paredes", abaixo do campo de altura. `Enter` no campo continua valendo só para a parede selecionada.

| Situação                | Resumo                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Todas iguais            | "Muda 8 de 8 paredes para 3,00 m. Hoje todas têm 2,70 m."                                                        |
| Alturas diferentes      | Com destaque: "Muda 7 de 8 paredes para 3,00 m. Hoje elas vão de 1,00 a 3,00 m. Confira se alguma é uma mureta." |
| Nenhuma muda            | Botão desabilitado: "Todas as paredes já têm 3,00 m."                                                            |
| Campo vazio ou inválido | Botão desabilitado: "Digite uma altura válida."                                                                  |

Sem janela de confirmação. A recusa cita a parede e a abertura que impedem.

### Prévia do deslocamento

"Como ficaria", abaixo do campo, só em texto:

- "Quarto: 4,00 → 3,90 m". Se a parede oposta não for a mesma antes e depois, ou se houver dois trechos, o texto cita a parede: "Sala de estar, até Divisória: …".
- Enquanto calcula: "Calculando…". Com valor ou lado incompleto, nada. Recusado: o motivo, no lugar das distâncias.
- É anunciada uma vez por resultado, sem tirar o foco. Nunca diz "aplicada".

## Valor pendente

Título "Aplicar a mudança?". Texto: "Você digitou [valor] em [campo] e ainda não aplicou." Com mais de um: "Você tem [n] mudanças digitadas e não aplicadas", com a lista. Botões "Aplicar", "Descartar" e "Continuar editando", que recebe o foco e é o `Esc`.

## Revisar

- **Uma medida**: botão "Marcar como revisada" ao lado do valor não revisado. "Este valor já está aplicado na casa. O botão só registra que ele foi revisado. Não substitui medir no local."
- **Posição**: "Revisar posição" abre a lista, com caixa por item e "Marcar todos".

| Parte do item          | Texto                                                                                        |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| Ponta compartilhada    | "Encontro com [parede B]. [Parede A]: 3,90 m até [parede]. [Parede B]: 3,50 m até [parede]." |
| Outra ponta pendente   | "[Parede B] também tem outra ponta por revisar."                                             |
| Espessura não revisada | "Esta distância depende de uma espessura não revisada."                                      |
| Origem                 | Os rótulos do vocabulário                                                                    |

Pontas compartilhadas começam **sempre** desmarcadas, e as demais, marcadas. O botão diz quantas: "Marcar 2 medidas como revisadas". Nada na lista sugere que mudança causou a pendência. Lista desatualizada: "As medidas mudaram desde que a lista foi aberta. Confira de novo."

## Cotas

Em "Medidas", a lista "Medidas informadas" mostra **todas**, com valor informado, no desenho, diferença e situação. Só o valor informado é editável. "Mudar este valor não muda o desenho." Cada uma pode ser marcada como revisada, o que não muda a diferença.

## Avisos de medidas

| Situação      | Título                            | Texto                                                                                                                                                                   |
| ------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Divergente    | Há medidas que diferem do desenho | "[Trecho]: a medida informada (4,00 m) difere do desenho (3,90 m) em 0,10 m. Pode ser uma mudança em teste ou uma medida a corrigir. [Revisada \| Ainda não revisada]." |
| Não revisada  | Há medidas não revisadas          | "O desenho usa medidas que ainda não foram revisadas. Você pode continuar e salvar assim. Confira no local antes de comprar ou contratar."                              |
| Tudo revisado | Medidas do modelo revisadas       | "Os valores do modelo foram revisados. Isso não substitui medir no local."                                                                                              |

O aviso de divergência tem o mesmo tom com a cota revisada ou não, e a situação é dita em palavras. Com mais de três cotas, mostra três e a quantidade restante. Os avisos aplicáveis aparecem juntos. Ao aplicar uma mudança: "Mudança aplicada." E, quando for o caso: "Esta medida ainda não foi revisada." e "[Trecho] agora difere do desenho em 0,10 m."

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
| `support-lost`                                 | "Não dá para mover até aí: [parede] termina antes."                                                  |
| `not-orthogonal`                               | "Paredes inclinadas ainda não podem ser movidas."                                                    |
| `free-end`                                     | "Divisórias e paredes com uma ponta solta ainda não podem ser movidas."                              |
| `not-perpendicular`                            | "Esta parede encontra [parede] em um ângulo que o editor ainda não aceita mover."                    |
| `boundary-not-perpendicular`                   | "A divisão entre [ambientes] encontra esta parede em um ângulo que o editor ainda não aceita mover." |
| `invalid-distance`                             | "Digite uma distância maior que zero."                                                               |
| `unintended-change`                            | "Esta mudança alteraria outras partes da casa."                                                      |
| Nome                                           | "Digite um nome de 1 a 100 caracteres."                                                              |
| Cor                                            | "Use um código como #c3d9e8."                                                                        |
| Lista de revisão desatualizada                 | O texto de "Revisar"                                                                                 |
| Ligação trocada                                | "[Porta] passaria a ligar outros ambientes."                                                         |
| `opening.out_of_bounds`                        | "[Porta] não cabe: a parede tem [limite]." Uma linha por abertura, até 3                             |
| Altura em todas as paredes                     | "[Porta], em [parede], não cabe em [altura]." Uma linha por abertura, até 3, e a quantidade restante |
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
| Salva        | "Salvo neste navegador"                                      | —                                                           |
| Falhou       | "Não foi possível salvar"                                    | "Tentar de novo", "Exportar"                                |
| Outra aba    | "Este projeto mudou em outra aba"                            | "Abrir a outra", "Manter esta", "Exportar"                  |
| Desligada    | "Mudanças não serão salvas: os dados guardados têm problema" | "Baixar os dados guardados", "Apagar e começar", "Exportar" |

Só falha, conflito e gravação desligada são anunciados. Com a gravação desligada, a confirmação de importar ou restaurar acrescenta: "Os dados guardados com problema serão substituídos." Nela e na confirmação de apagar, quando o dado guardado com problema é conhecido, "Baixar os dados guardados" vem antes das outras ações e não fecha a janela (M04). Uma troca que encontra o registro guardado danificado não troca nada, desliga a gravação e anuncia: "Os dados guardados neste navegador têm problema. Nada foi trocado." (H08, M03) O menu "Arquivo" diz: "Este projeto fica salvo só neste navegador. Se os dados dele forem limpos, ele se perde. Exporte para um arquivo para guardar uma cópia." Em "Abrir projeto salvo em arquivo": "Abre projetos exportados por este editor. Não lê plantas, imagens nem PDF."

## Trocar de casa

| Momento                    | Texto e ações                                                                                                                                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Abrir arquivo              | "Substituir o projeto?" "Projeto atual: [nome]." "Projeto do arquivo: [nome], em [nome do arquivo]." "O projeto atual será substituído, e o histórico, limpo." "Exportar antes", "Substituir" e "Cancelar", com o foco. O mesmo texto com nomes iguais |
| Voltar ao exemplo original | "Voltar ao exemplo original? Suas mudanças em [nome] serão substituídas, e o histórico, limpo." As mesmas ações                                                                                                                                        |
| Só a gravação falhou       | "Não foi possível salvar o outro projeto. Nada foi trocado." "Cancelar", com o foco, "Tentar de novo" e "Continuar sem salvar"                                                                                                                         |
| Outra aba gravou antes     | O aviso e as ações de "Outra aba". Nada é trocado, e "Continuar sem salvar" não é oferecido                                                                                                                                                            |
| Segunda confirmação        | "Continuar sem salvar? O histórico será perdido, e o projeto aberto se perde ao fechar a página. O anterior continua salvo até a próxima gravação dar certo."                                                                                          |
| Arquivo recusado           | "Este arquivo não é um projeto salvo pelo Reforma3D.", "…é de uma versão que ainda não abrimos.", "…é grande demais." ou "…tem problemas.", com até 10 mensagens                                                                                       |
| Apagar                     | "Apagar o projeto salvo neste navegador? Isso não pode ser desfeito." "Exportar antes", "Apagar" e "Cancelar", com o foco                                                                                                                              |
| Exportar                   | "O arquivo contém a planta deste projeto e não tem senha."                                                                                                                                                                                             |
| Dado guardado com problema | "Não conseguimos abrir o projeto salvo neste navegador. Nada foi apagado." "Baixar os dados guardados", "Apagar e começar" e "Continuar com a gravação desligada"                                                                                      |

Ações que apagam ou trocam nunca são o botão com o foco inicial.

## Visão interna

Se uma edição deixar uma parede a menos de 30 cm da câmera: "A câmera mudou de lugar, porque uma parede chegou perto dela." (EC-72)

## Sem 3D

Lista, painel, campos, cores em texto, histórico e gravação funcionam. A região da cena mostra a alternativa da SPEC-003.

## Nunca

"Área total", promessa de segurança de obra, "confirmada", "por você" e "sua casa" em qualquer texto, identificador interno, código de erro, tinta ou produto, e nome de ambiente como marcação.
