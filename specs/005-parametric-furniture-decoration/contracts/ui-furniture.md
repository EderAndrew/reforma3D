# Contrato: interface de objetos em `/visualizacao`

Estende o [ui-editor.md](../../004-interactive-residential-editor/contracts/ui-editor.md) da SPEC-004, que continua valendo. Tudo em português, sem coordenadas, "eixo", "offset", "mesh" ou nome de biblioteca (NFR-008). Medidas em metros, com o campo de medida da SPEC-004 (`parseMeters`, até três casas, "Aplicar" e "Descartar").

## Onde fica

| Região                | O que muda                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| Painel lateral        | Botão "Adicionar objeto", acima da lista. Abre e fecha o catálogo no mesmo painel (`aria-expanded`) |
| Lista de elementos    | Grupo "Objetos", com subgrupos por ambiente e "Fora dos ambientes" por último (P-26)                |
| Painel do selecionado | Painel do objeto, quando a seleção é um objeto                                                      |
| Cena                  | Objetos, destaque, arraste do objeto selecionado nas vistas superior e 3D                           |
| Região de anúncios    | A mesma `aria-live` da SPEC-004                                                                     |

O aviso do P-19 aparece, sem bloquear nada, no topo do catálogo e no fim do painel do objeto:

> Você pode posicionar e personalizar os objetos livremente. O sistema ainda não verifica se eles cabem no ambiente, se existem colisões ou se a circulação está livre.

## Catálogo

- Campo "Buscar objeto" (`type="search"`), sem diferenciar maiúsculas, acentos e espaços nas pontas. Sem resultado: "Nenhum objeto encontrado", e as categorias continuam (EC-01).
- Cinco grupos com título, na ordem da tabela. Em cada tipo: prévia em SVG com `role="img"` e `aria-label="Desenho de Sofá"`, nome, medidas padrão ("2,00 × 0,90 × 0,85 m", na ordem largura × profundidade × altura, com a ordem dita uma vez no topo do catálogo) e botão "Inserir Sofá".
- **Ambiente da inserção** (P-05): uma linha acima da lista diz "Os objetos entram em: Sala de estar", com o ambiente escolhido pela ordem selecionado → do objeto selecionado → da visão interna. Sem nenhum deles, a linha vira a escolha: "Escolha o ambiente onde o objeto vai entrar", com um grupo de opções dos ambientes com medidas, e os botões "Inserir" ficam desativados com a explicação até a escolha. A linha tem "Trocar ambiente" para escolher outro mesmo quando há um proposto.
- Casa sem nenhum ambiente com medidas: o catálogo explica "Esta casa ainda não tem ambientes com medidas para receber objetos" e não oferece inserir.
- Inserir: cada clique é uma inserção (EC-09). Depois, o catálogo fecha, o objeto fica selecionado, o foco vai para o título do painel do objeto e o anúncio diz "Sofá inserido na Sala de estar" (FR-052).
- **Inserção recusada** (A-09, Q15): o catálogo continua aberto, o foco fica no botão "Inserir [tipo]", o motivo aparece junto a ele (ligado por `aria-describedby`) e é anunciado na região de anúncios. O texto vem do código de recusa do domínio (`too-many-objects`, `outside-envelope` e os demais do editor), sem a tela repetir a regra. Casa, seleção, histórico e gravação não mudam: nenhuma entrada no histórico e nenhuma gravação automática.
- No limite de objetos, os botões "Inserir" ficam desativados com "A casa já tem 200 objetos, o máximo desta versão. Remova um para inserir outro." (FR-154).
- Esc ou "Fechar catálogo" fecham e devolvem o foco ao botão "Adicionar objeto".
- O código do catálogo e das prévias só carrega ao abrir o catálogo pela primeira vez (R-15).

## Painel do objeto

Em ordem:

| Bloco                  | Conteúdo                                                                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Título                 | O nome do objeto, e abaixo "Tipo: Sofá" (só leitura) e "Ambiente: Sala de estar" ou "Ambiente: Fora dos ambientes" (derivado, FR-086)                                                                              |
| Nome                   | Campo de texto, até 100 caracteres, aplicado ao confirmar                                                                                                                                                          |
| Medidas                | Largura, Profundidade, Altura, cada uma com a origem ao lado: "Padrão do catálogo" ou "Informada por você" (texto, não só cor). Faixa do tipo dita no campo ("de 0,80 a 4,00 m"). Botão "Restaurar medidas padrão" |
| Altura do chão         | Campo de medida da elevação, com "de 0 a 10,00 m"                                                                                                                                                                  |
| Girar                  | "Girar 90° para a esquerda", "Girar 90° para a direita", campo "Giro em graus" (inteiro, 0 a 359) e o valor atual                                                                                                  |
| Mover                  | Grupo com "Para a frente", "Para trás", "Para a esquerda", "Para a direita", e opção de passo "10 cm" ou "1 cm". Texto: "As direções são as de quem olha o objeto de frente. A frente do sofá é o assento."        |
| Levar para o ambiente… | Botão que abre a lista de ambientes com medidas. Escolher move o objeto e fecha a lista (P-27)                                                                                                                     |
| Cor                    | A paleta de objetos, campo `#rrggbb` e "Cor padrão do tipo". A cor atual dita em texto                                                                                                                             |
| Ações                  | "Duplicar", "Remover"                                                                                                                                                                                              |
| Aviso                  | O texto do P-19                                                                                                                                                                                                    |

- Recusas aparecem junto ao campo, no padrão da SPEC-004, citando o valor entendido e a faixa em metros ("Você digitou 4,01 m. A largura do sofá vai de 0,80 a 4,00 m"). Limites técnicos: "Essa posição levaria o objeto para fora da área que esta versão aceita". Nada diz que o objeto cabe (FR-153).
- Medida pendente ao trocar de seleção: a regra da SPEC-004 (EC-18).

## Teclado

| Tecla                        | Onde                                                                                                     | Efeito                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Setas                        | Foco dentro do grupo "Mover"                                                                             | Move no passo escolhido. Com Shift, 1 cm                                   |
| Delete                       | Objeto selecionado, foco na cena, na lista ou no painel fora de campos, sem diálogo, catálogo ou arraste | Remove, sem confirmação, com anúncio (P-18)                                |
| Esc                          | Catálogo aberto / arraste em andamento / seleção                                                         | Fecha o catálogo / cancela o arraste / cancela a seleção, nessa prioridade |
| Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z | Como na SPEC-004                                                                                         | Desfazer e refazer, objetos incluídos                                      |

Fora do grupo "Mover", as setas fazem o que já fazem na SPEC-004.

## Anúncios e rótulos do histórico

Formato: verbo, objeto, resultado. Exemplos: "Sofá movido 10 cm para a frente", "Sofá girado para 90°", "Largura do Sofá: 2,20 m", "Medidas padrão do Sofá restauradas", "Cópia criada: Sofá 2", "Sofá removido. Use Desfazer para trazer de volta", "Sofá levado para a Cozinha". O mesmo texto é o rótulo do passo no histórico.

## Arraste

- Só no objeto já selecionado, nas vistas superior e 3D. O cursor sobre ele é `grab`, e durante o arraste `grabbing`.
- Começar o gesto fora do objeto selecionado é câmera ou seleção, como na SPEC-004 (EC-25).
- Soltar no mesmo lugar não faz nada (EC-23). Soltar em outro lugar é um passo, com anúncio "Sofá movido".
- O painel não muda durante o arraste. Ele mostra o resultado ao soltar.

## 360 px e toque

Catálogo, lista, painel e todas as ações acima funcionam por toque, sem rolagem lateral e sem arraste (NFR-004). Os alvos de toque seguem o tamanho mínimo do design system. Arrastar com um dedo no objeto selecionado move o objeto; dois dedos são sempre câmera (EC-24).

## Design system

`docs/design-system.md` ganha: a paleta de objetos (R-14), os tons fixos, o estilo do destaque do objeto e da seta da frente, e o rótulo de origem da medida. As três verificações de design (gemini-frontend-design, modern-web-guidance, Chrome DevTools) são registradas em `validation/` (V-02).
