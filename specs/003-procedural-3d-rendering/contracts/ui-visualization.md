# Contrato: página de visualização

Endereço **`/visualizacao`**, embrião da interface do produto. Só a região "Verificação" e a carga fixa da Fixture F são temporárias, em
`apps/web/features/house-viewer/verification/`. A página inicial continua sendo o diagnóstico, sem mudança visível. Título: "Visualização da casa · Reforma3D". Desktop: cena à esquerda e painel à direita. Telas estreitas:
empilhados, com a cena primeiro. Componentes e tokens do [design system](../../../docs/design-system.md).

## Regiões

| Região (nome acessível)     | Conteúdo                                                                                                        |
| --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| "Casa em 3D"                | Cena, ou a alternativa em texto. Descrição associada com as ações do modo atual                                 |
| "Controles de visualização" | Modo, ambiente, câmera, paredes e sombras                                                                       |
| "Sobre a casa"              | Nome, situação, quantidade de ambientes, área útil total e lista de ambientes com nome, cor do piso e área útil |
| "Medidas"                   | Situação das medidas, sempre visível. Detalhe das cotas em um elemento que abre e fecha                         |
| "Verificação"               | Fechada ao abrir. Escolhe outra fixture. Identificada como recurso de teste                                     |

## Controles

| Controle                                      | Tipo                | Disponível em       | Comportamento                                                                                                                            |
| --------------------------------------------- | ------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Modo: Visão 3D, Vista superior, Visão interna | Grupo de rádio      | Sempre              | Troca imediata. Visão interna desabilitada, com o motivo, quando nenhum ambiente tem ponto válido                                        |
| Ambiente                                      | Grupo de rádio      | Visão interna       | Todos aparecem. Os indisponíveis ficam desabilitados, com "Ambiente estreito demais para a visão interna." associado ao item. Não é erro |
| Girar para a esquerda e a direita             | Botões              | Visão 3D e interna  | 15° por acionamento                                                                                                                      |
| Inclinar para cima e para baixo               | Botões              | Visão 3D e interna  | 10° por acionamento, dentro dos limites                                                                                                  |
| Mover nos quatro sentidos                     | Botões              | Vista superior      | 10% da tela                                                                                                                              |
| Aproximar e afastar                           | Botões              | Visão 3D e superior | 20% por acionamento, dentro dos limites                                                                                                  |
| Restaurar câmera                              | Botão               | Sempre              | Início do modo atual                                                                                                                     |
| Ocultar paredes da frente                     | Interruptor, ligado | Visão 3D            | Nos outros modos fica desabilitado, com a explicação. O valor é mantido                                                                  |
| Sombras                                       | Interruptor, ligado | Sempre              | —                                                                                                                                        |

Controles do 3D ficam desabilitados quando não há cena. Um status anuncia modo, ambiente e ocultação quando a pessoa os muda. Ele **não** anuncia câmera nem cada parede ocultada.

Paredes e sombras ficam no grupo "Exibição". O estado aparece como "Ocultação ligada" ou "Ocultação desligada" e não muda ao trocar de modo. Fora da visão 3D, a explicação é "Só vale na visão 3D. Neste modo, todas as paredes aparecem."

Os botões de direção formam uma cruz só, que gira e inclina na visão 3D e na interna e move na vista superior. Aproximar e afastar ficam desabilitados na visão interna, com "A visão interna não aproxima nem afasta."

Um botão move **quem olha**: "Girar para a esquerda" leva o ponto de vista, ou o olhar, para a esquerda. Arrastar leva a casa junto com o ponteiro, e por isso tem o sentido contrário. Como a câmera não é estado da interface, um botão no limite continua habilitado e não faz nada.

No ponteiro: arrastar gira (na vista superior, move) e a roda ou a pinça aproxima. O gesto de rolar a página continua possível fora da cena.

## Textos por situação

| Situação       | Título                                  | Texto                                                                                            |
| -------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `confirmed`    | Medidas confirmadas                     | Todas as medidas desta casa foram confirmadas.                                                   |
| `unconfirmed`  | Há medidas não confirmadas              | O desenho usa medidas que ainda não foram confirmadas. Confira-as antes de comprar ou contratar. |
| `inconsistent` | Há medidas que não combinam             | Uma medida informada é diferente da medida no desenho. O desenho não foi alterado.               |
| `empty`        | Casa sem paredes                        | Este projeto ainda não tem paredes nem ambientes.                                                |
| `incomplete`   | Faltam medidas                          | Não é possível mostrar a casa sem todas as medidas das paredes e aberturas.                      |
| `unsupported`  | Ainda não conseguimos mostrar esta casa | O projeto usa um recurso que a visualização ainda não aceita.                                    |
| `draft`        | Este projeto é um rascunho              | Ele precisa ser concluído e validado antes de aparecer em 3D.                                    |
| `invalid`      | Este projeto tem problemas              | Não é possível mostrar a casa até que eles sejam corrigidos.                                     |
| `too-complex`  | Casa grande demais para a visualização  | Este projeto passa do tamanho que a visualização aceita.                                         |

`confirmed`, `unconfirmed`, `inconsistent` e `empty` são só os nomes dos textos. Eles vêm de `isEmpty`, `hasInconsistency` e `hasUnconfirmed`, e os textos de `unconfirmed` e `inconsistent` aparecem **juntos** quando a casa tem os dois problemas.

Nas situações com `issues`, a lista mostra as mensagens do Geometry Core, até 10, com a quantidade restante. A mesma mensagem aparece uma vez, com a quantidade: "(4 vezes)". Cada cota divergente mostra a medida informada, a do desenho e a diferença, em metros.

Sem 3D no navegador, a região da cena mostra "Seu navegador ou dispositivo não suporta a visualização 3D. As informações da casa continuam disponíveis." As demais regiões continuam iguais.

Quando o projeto não pode ser mostrado, a situação ocupa a largura toda da região "Casa em 3D", e "Controles de visualização", "Sobre a casa" e "Medidas" não aparecem, porque não há dados validados para elas. A casa vazia é um projeto válido e mantém todas as regiões.

## Nomes na cena

Na visão 3D e na vista superior, o nome de cada ambiente aparece sobre o piso, no ponto de observação, ou no centro do maior triângulo se não houver ponto. São ocultos de leitores de tela, porque a lista já os traz.

## Vãos na vista superior

O topo da parede cobre portas, passagens e janelas com verga. Só nesse modo, uma marca do tamanho do vão em planta aparece sobre o topo: porta e passagem com a cor da soleira, janela com a do vidro.

## Nunca

Nomes de bibliotecas, códigos de erro, stack, "área total" ou "área construída", promessa de circulação ou de acessibilidade física, e vidro ou moldura descritos como produto.
