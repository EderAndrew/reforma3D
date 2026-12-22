# Research: SPEC-006 — Spatial Validation

**Data**: 2026-12-22 · Resolve D-01 a D-10 e V-02 da [spec](spec.md). Não restou item "NEEDS CLARIFICATION".

> **Sobre os números.** Vêm de um protótipo descartável, fora do repositório, em Node 26 num Apple M4. Não são benchmark: não incluem contatos, K-10, K-11, distâncias, montagem dos resultados nem tela. Servem para escolher o método. O que vale é a V-01, medida na implementação.

## R-01 — Pacote próprio `@repo/spatial-validation` (D-01, P-22)

- **Decisão**: pacote novo, só com funções puras. Importa apenas `@repo/geometry` (tipos e limites públicos), `@repo/furniture` (`frame`, `shapes`, `object`, `catalog`) e ele mesmo. Recebe `{ project, analysis, objects }`, que a `House` do editor já satisfaz, sem importar o editor.
- **Motivo**: a Constitution cita a detecção de colisões como domínio próprio. O pacote isola regras, testes e barreiras de importação, e não muda nenhum contrato existente.
- **Alternativas**: dentro de `@repo/editor` (duas responsabilidades); dentro de `apps/web/features` (sem a barreira que impede React e navegador); em `@repo/geometry` (passaria a conhecer móveis).
- **SEC-001**: a função não valida a casa. O único chamador é a tela, com a casa que saiu de `openHouse` ou `proposeEdit`. Um teste confere que não há outro caminho.

## R-02 — Nenhuma extensão de contrato (E-01 a E-07, FR-191)

- **Decisão**: E-01 (relação entre polígonos), E-02 (retângulo do vão) e E-03 (partes na posição da casa) ficam no pacote novo, derivados do que já é público. E-05 é só da tela. E-04, E-06 e E-07 não são usadas.
- **Consequência**: Geometry Core, mobília, editor e renderer **não mudam**.
- **Duplicação avaliada**: o renderer já divide polígonos em triângulos, mas com `three`, que o domínio não pode importar. O pacote terá um divisor próprio, pequeno, conferido pela área (R-03). Mover o do renderer para o Geometry Core exigiria trocar o algoritmo de um pacote estável.

## R-03 — Os corpos das paredes não são convexos (V-02)

- **Resultado**: a condição **não se confirma**. Em 6.000 plantas geradas (paredes de 80 a 600 mm, encontros de até 6 paredes), **1.261 de 21.513 corpos (5,9%) não são convexos**, com até 16 vértices e reentrância de até 606 mm. As fixtures atuais (49 de 49 convexos) escondiam o caso.
- **Decisão**: cada corpo e cada polígono de ambiente é dividido em peças convexas. Um corpo já convexo é uma peça só. Os demais são divididos em triângulos, e a soma das áreas tem de conferir com a do contorno. Se não conferir, o elemento não pôde ser analisado, e o estado é "incompleta" (FR-181).
- **Emendas**: a divisão cria lados que não existem. Por isso "encostado" (R-07) usa só os lados do contorno original. E uma sobreposição entre peças vizinhas em que nenhuma passa de τ sozinha é decidida pelo deslocamento para fora da união delas (R-05).
- **Alternativa**: um método direto para polígonos não convexos. Mais complexo, e a união continuaria necessária por causa dos vãos.

## R-04 — Sobreposição entre peças convexas (D-02, FR-016, FR-020)

- **Decisão**: `v` é a altura em comum. `h` é o menor deslocamento entre dois polígonos convexos, achado comparando as projeções nas normais de todos os lados. Separados, `h` é a distância real entre os contornos, com sinal negativo. A caixa alinhada aos eixos só descarta candidatos (FR-010).
- **Ordem**: volumes; se `h > τ` e `v > τ`, partes contra partes, parando na primeira que cruza.
- **Custo**: 19.900 pares coincidentes em cerca de 9 ms no protótipo.

## R-05 — Parede sólida e "quanto afastar" (D-03, FR-013, FR-050)

- **Decisão**: cada peça do corpo é cortada, no sentido do eixo da parede, nas bordas de cada vão. Sobram as colunas entre vãos, o peitoril e a verga, cada um com base e topo. O vão é o que foi tirado.
- **"Quanto afastar"** é o menor deslocamento horizontal que tira o **volume** do objeto da união das peças daquela parede que têm mais que τ de altura em comum com ele. Assim, um móvel que morde 15 cm do batente mostra 0,15 m, e não os 0,55 m de atravessar a parede toda.
- **Como**: para cada peça, o conjunto dos deslocamentos que ainda a tocam é um polígono convexo. O valor é a distância até o ponto mais próximo fora de todos eles, procurado nos lados, do mais perto para o mais longe.
- **Trechos vizinhos sem folga são juntados antes.** Sem isso, um muro com 200 vãos e 200 objetos levou até 744 ms. Com isso, 73 ms.
- **Alternativa**: usar a parede inteira, sem vãos. Mais simples, mas o número seria errado junto a portas.

## R-06 — Área da casa (D-02, FR-070 a FR-077)

- **Decisão**: a área é a lista de peças convexas dos ambientes e dos corpos das paredes, cada uma aumentada em τ, com cantos em passos de até 15° (erro de até 0,009 mm, dentro do NFR-003). Da projeção do objeto se tira uma peça por vez. Se sobra algo, há um ponto a mais de τ da casa.
  - Primeiro a projeção do volume. Só se ela sai da casa, a de cada parte.
  - A busca para no primeiro pedaço que passou por todas as peças. Isso levou a malha de 200 paredes de 112 para 19 ms. Os dois métodos concordaram em 8.000 posições geradas.
- **K-09**: nada da projeção entra na casa em mais que τ, isto é, nenhuma parte, **recuada** em τ, toca a área. Recuar o objeto, e não a casa, evita que as emendas entre peças mudem a resposta.
- **Ambientes ocupados** (FR-073): a mesma pergunta, ambiente por ambiente.
- **Sem ambiente declarado** (EC-36): não há K-08 nem K-09, e o relatório diz que os limites não se aplicam.

## R-07 — Encostado (FR-023, FR-083)

- **Decisão**: vertical, `|v| ≤ τ` e projeções com `h > τ`. Lateral, `v > τ` e dois lados voltados um para o outro cujo trecho comum passa de τ, com distância de até τ **nas duas pontas** dele. Como os lados são retos, as pontas bastam para todo o trecho.
- **Efeito a conhecer**: peças redondas têm 16 lados e tocam uma parede por um vértice. Uma planta redonda junto à parede não é dita "encostada", e a distância mostrada é zero. É o que o FR-023 pede.
- Só é calculado para o objeto selecionado e para os candidatos a K-11.

## R-08 — Largura livre do vão (FR-061)

- **Decisão**: cada parte dentro do vão é recortada nele e projetada na largura. Os trechos são unidos, e a largura livre é o maior intervalo que sobra. As larguras e alturas ocupadas do K-06 são as somas dos trechos unidos.
- **Efeito a conhecer**: móveis com portas ou gavetas têm até 16 mm de relevo na frente. Um que preenche a porta de lado a lado pode dar "em parte, 0,016 m livres". O número é verdadeiro para o desenho. `formatLength`, da SPEC-004, já mostra os milímetros quando existem, e por isso nenhuma precisão nova é necessária (G-04).

## R-09 — Distâncias (FR-065 a FR-067, FR-080 a FR-085)

- **Decisão**: a faixa é o retângulo da face, estendido no sentido pedido. Cada obstáculo é recortado nela e conta se sobra mais que τ de largura e de altura. A distância é a menor até a face. Só é calculada para o elemento selecionado, e para o K-07 quando há valor pedido.
- **Fim da casa**: nas distâncias de um **objeto**, só contam obstáculos até o ponto mais distante da área da casa dentro da faixa. Em frente a **portas**, não há esse corte: o EC-79 manda contar o que existir do lado de fora, e só na falta de tudo o texto é "nada encontrado". É a leitura que concilia o FR-067 com o EC-79 (A-05).

## R-10 — Análise sempre completa (D-04, FR-124)

- **Decisão**: refazer tudo a cada alteração confirmada, sem atualização parcial. Só os derivados são reaproveitados: os da casa, enquanto `project` e `analysis` forem os mesmos, e os de cada objeto, enquanto ele for a mesma referência. Os dois ficam em `WeakMap`, sem limpeza manual.
- **Motivo**: o FR-124 fica verdadeiro por construção, e o custo cabe nas metas.

| Caso (protótipo, mediana e máximo)                                          | Tempo        | Meta da spec |
| --------------------------------------------------------------------------- | ------------ | ------------ |
| Casa F mobiliada, 20 objetos                                                | 0,3 e 0,6 ms | —            |
| 200 objetos dentro da Casa F                                                | 5,1 e 5,9 ms | 16 ms (p95)  |
| 200 coincidentes na Casa F                                                  | 9 a 19 ms    | —            |
| 200 coincidentes, 200 paredes em malha, 200 vãos                            | 15 a 21 ms   | 100 ms       |
| 200 coincidentes sobre um muro com 200 vãos                                 | 34 a 73 ms   | 100 ms       |
| 200 coincidentes na grade de 1.000 junções (a casa sozinha custa 187 a 210) | 43 a 91 ms   | só registrar |

- **Folga**: no muro e na grade, o que falta medir (contatos, resultados, tela) pode passar da meta. Se passar, vale a V-01: medir, otimizar e levar ao responsável, sem reduzir `MAX_OBJECTS`.
- **Alternativas**: atualização seletiva, índice espacial e Web Worker. Nenhuma é necessária com esses números (NFR-007).

## R-11 — Quando a análise roda e onde fica (D-05, FR-120 a FR-126)

- **Decisão**: um hook da tela, fora da store do editor e do histórico, guarda o relatório **junto com a entrada que o gerou**. O relatório só é mostrado se a entrada ainda é a da casa atual. Caso contrário, a situação é "em andamento". Um resultado antigo não tem como aparecer como atual.
- **O que dispara**: `sameSpatialInput(a, b)` compara só o que muda a geometria. Cor, nome, cota, origem e confirmação não disparam. Vale também para desfazer e refazer, que não informam efeito (C-07).
- **Nomes e origem das medidas** são lidos da casa atual na hora de mostrar (FR-104, FR-121).
- **Abertura**: o pacote é carregado sob demanda, depois da primeira pintura (FR-125, V-04). Nas alterações seguintes, a análise roda numa tarefa própria logo após a confirmação.
- **Edição em andamento**: o arraste de objeto e as prévias já têm estado na tela. Enquanto um está ativo, o resumo avisa e nada é analisado. Cancelar só tira o aviso.
- **Falhas**: uma exceção vira "indisponível", com "Tentar de novo". Nada vai para o console (SEC-008).

## R-12 — Lugar na tela (P-14, FR-130, FR-131)

- **Decisão**: o resumo fica fora do painel que rola. Em três colunas, no topo da coluna da direita, com o painel rolando embaixo. Em duas e em uma, logo abaixo da cena. A lista é uma seção do painel, e o resumo tem o botão que leva a ela.
- **Alternativas**: barra do título (longe do painel, e já cheia em 1280 px); dentro da cena (reduz a área útil, que o FR-130 proíbe).
- **A conferir em tela**: a ordem de foco com a coluna da direita dividida e a altura da cena em 1024 × 768.

## R-13 — Agrupamento e quantidade (D-06, FR-136)

- **Decisão**: uma lista só, na ordem do FR-112, com um título por categoria e a quantidade real dela. Mostra 50 itens e "Mostrar mais 50". Não há agrupamento por objeto: quem quer ver tudo de um móvel usa o painel dele, com o mesmo limite de 50.
- **Motivo**: o agrupamento por objeto obrigaria a escolher um dono para cada par.

## R-14 — Campo da distância pedida (D-07, FR-066 a FR-069)

- **Decisão**: no fim da seção "Conferência do espaço", com o rótulo "Espaço livre que você quer em frente a portas e passagens (m)", vazio e opcional. A entrada usa `parseMeters` do editor. O valor é estado da tela e some ao trocar de casa. Mudá-lo recalcula só os K-07.

## R-15 — Segundo traço (D-08, FR-150 a FR-153)

- **Decisão**: linha **tracejada** dupla, escura e clara, com as cores do destaque atual. As arestas de todos os elementos do resultado vão para **uma** geometria, então o custo é de 2 chamadas de desenho, com 1 ou 200 elementos. A seleção continua contínua, e um elemento que é os dois mostra os dois.
- **Motivo**: o destaque atual custa 4 chamadas por objeto. Uma porta ocupada por 200 móveis custaria 800.

## R-16 — Anúncio (D-09, NFR-014)

- **Decisão**: uma segunda região `role="status"`, só para a conferência. Recebe texto 1 s depois da última alteração, e só se a quantidade de conflitos ou de atenções mudou. A região da operação fica como está, e por isso não é interrompida.
- **Alternativa**: juntar os dois textos numa região. Atrasaria o anúncio da operação até a análise acabar.

## R-17 — ADR-0013 (D-10)

- **Decisão**: escrever na etapa 006.0 a ADR "Análise espacial derivada, com certeza separada de gravidade". Conteúdo: pacote próprio, tolerância de 1 mm própria, duas etapas, resultado nunca gravado, resultado nunca recusa.

## R-18 — Segurança (SEC-001 a SEC-013, V-05)

| Ameaça                                      | Controle                                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Arquivo válido que multiplica pares ou vãos | Tetos existentes, trechos juntados, parada antecipada, benchmark dos quatro casos hostis    |
| Milhares de resultados na tela              | 50 itens por vez, na lista e no painel. Destaque em uma geometria                           |
| Resultado antigo como atual                 | Relatório preso à entrada que o gerou                                                       |
| Nome que imita aviso do sistema             | Nome entre aspas, com o tipo do elemento, também no anúncio                                 |
| Vazamento da disposição da casa             | Nada em console, endereço, rede ou armazenamento, com teste E2E                             |
| Número não finito ou laço sem fim           | Laços limitados pelas listas de entrada; medida não finita torna o elemento "não analisado" |

As ameaças entram na tabela do `SECURITY.md` com a numeração seguinte à atual.
