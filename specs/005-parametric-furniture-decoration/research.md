# Research: SPEC-005 — Parametric Furniture & Decoration

Decisões técnicas da Phase 0. Cada uma responde a um `D-nn` da spec ou a uma condição `V-nn`, e parte do código real da `main` (`eb22c1a`), conferido em 2026-12-19. Nenhuma questão técnica ficou em aberto.

| R    | Assunto                                    | Responde a             |
| ---- | ------------------------------------------ | ---------------------- |
| R-01 | Quem faz o quê                             | D-01, D-02, C-05       |
| R-02 | Instância, unidades e eixos locais         | D-08, FR-020 a FR-029  |
| R-03 | Identidade e nome                          | D-03, D-09, EC-45      |
| R-04 | Limites e envelope técnico                 | FR-155, FR-156, V-10   |
| R-05 | Operações, efeito e intenção               | D-04, FR-005, FR-131   |
| R-06 | Ambiente de referência e ponto de inserção | P-05, P-26, P-27, V-04 |
| R-07 | Formas procedurais e fidelidade            | FR-030 a FR-038, V-03  |
| R-08 | Desenho, recursos e sombras                | D-05, FR-089, NFR-006  |
| R-09 | Seleção, lista e destaque                  | FR-060 a FR-065, P-26  |
| R-10 | Arraste                                    | D-06, P-06, C-02       |
| R-11 | Teclado e passos do histórico              | D-07, P-09             |
| R-12 | Histórico e memória                        | D-11, FR-165           |
| R-13 | Formato 2 e migração                       | D-12, P-17, P-29, C-01 |
| R-14 | Paleta e partes fixas                      | D-13, V-02             |
| R-15 | Catálogo, prévias e carga sob demanda      | D-14, D-15, V-05       |
| R-16 | Desempenho e limite de objetos             | D-10, P-15, V-01       |
| R-17 | Análise de ameaças                         | SEC-011, V-07          |
| R-18 | Como provar                                | Constitution IX        |
| R-19 | Dependências                               | SEC-013                |

## R-01 — Quem faz o quê (D-01, D-02)

**Decisão**: um pacote novo, `packages/furniture` (`@repo/furniture`), com o domínio dos objetos; acréscimos em `@repo/editor` e em `@repo/renderer`; o app só desenha e pergunta.

| Onde                     | O que faz                                                                                                                                                                            | Pode importar                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| `@repo/furniture` (novo) | Catálogo dos 20 tipos (versão, faixas, padrão, cor, frente, partes fixas), schema da instância, eixos locais, limites do objeto, envelope e **formas** como primitivas em milímetros | `@repo/geometry/limits`, `zod` e ele mesmo |
| `@repo/editor`           | A casa passa a ter `objects`. Operações de objeto em `proposeEdit`, histórico, formato 2 e migração da 1, ambiente de referência e ponto de inserção                                 | + `@repo/furniture/*`                      |
| `@repo/renderer`         | Novo subcaminho `/furniture-mesh`: primitivas → triângulos em metros, trechos por papel, e o lugar do objeto na cena                                                                 | + `@repo/furniture/*`                      |
| `apps/web`               | Catálogo, lista, painel, destaque, arraste, teclado, prévias em SVG e camada de objetos da cena                                                                                      | Todos                                      |

**Por quê**:

- A Constitution (II) lista "objetos paramétricos" como domínio próprio. Catálogo e formas são usados pelo editor (faixas, limites, intenção) **e** pelo renderer (triângulos). O editor e o renderer não se conhecem (ADR-0009, `docs/architecture.md`), e por isso o que os dois usam desce para um pacote abaixo deles.
- Formas como primitivas em milímetros, sem `three`, deixam a fidelidade (FR-032) provada sem cena nem GPU, no mesmo pacote que define as medidas.
- O Geometry Core **não muda**: o polígono de cada ambiente vem da análise, e `innermostPoint` e `locatePoint`/`classifyPointInPolygon` já são públicos (`/primitives`, `/relations`). Não há PR de Geometry Core.

**Alternativas**:

- Catálogo e formas em `@repo/editor`, triângulos no app: o app passaria a gerar geometria, contra a ADR-0007, e a fidelidade dos triângulos seria testada fora de um pacote com barreira.
- Tudo no renderer: o editor precisaria das faixas do catálogo para validar, e não pode importar o renderer.
- Lista de tipos em dois pacotes: duas fontes de verdade (DRY).

Barreiras novas: `packages/config/eslint/furniture.js` (só `@repo/geometry/limits`, `zod` e o próprio pacote; recusa `react`, `three`, `@repo/editor`, `@repo/renderer`), e as listas de permissão de `editor.js` e `renderer.js` ganham `@repo/furniture/*`. Testes de fronteira como os do editor.

## R-02 — Instância, unidades e eixos locais (D-08)

**Decisão**:

| Campo                            | Tipo e unidade                                     | Por quê                                                                                                      |
| -------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `widthMm`, `depthMm`, `heightMm` | Inteiro, mm                                        | Toda entrada chega por `parseMeters`, que já dá mm inteiros. Precisão de 1 mm (FR-029), sem fração a mostrar |
| `elevationMm`                    | Inteiro, mm, de 0 a 10.000                         | Idem                                                                                                         |
| `position: { xMm, yMm }`         | Número finito, mm, **fracionário permitido**       | Redimensionar ou duplicar um objeto girado move o centro por senos e cossenos (P-08, P-13)                   |
| `rotationDeg`                    | Inteiro de 0 a 359, sentido anti-horário na planta | O valor que a pessoa vê é o guardado (FR-092). Sem fração binária de π no arquivo                            |

- **Eixos locais**: no giro 0°, a **frente** aponta para −Y da planta (para baixo na vista superior) e a **direita de quem olha de frente** aponta para +X (P-28). Girar `θ` gira os dois vetores no sentido anti-horário. A largura fica no eixo da direita, a profundidade no eixo da frente.
- **Ponto de referência**: centro da projeção no chão (FR-020). A base fica em `elevationMm`, medida do plano dos pisos (P-23).
- **Giro em graus**: a ADR-0004 usa radianos no Geometry Core. Aqui o giro é um dado de entrada da pessoa, e graus inteiros são a forma exata dele. A conversão para radianos acontece só nas contas, e é registrada na ADR-0012.
- **Seno e cosseno exatos** em 0°, 90°, 180° e 270°, por tabela, e `Math.sin`/`Math.cos` nos demais (V-10). Assim um objeto em 90° tem cantos exatos, e `Math.cos(π/2) ≈ 6e-17` nunca chega a uma comparação.
- **Determinismo**: o resultado de giros não retos depende da biblioteca matemática do motor JavaScript, que o ECMAScript não fixa. O valor calculado é **gravado**, e não recalculado ao ler, por isso a casa não muda ao abrir em outro navegador. As conferências de limite usam o valor gravado.

**Alternativas**: medidas fracionárias (nenhuma entrada as produz, e a tela teria de arredondar); giro em radianos (370° → 10° deixaria de ser exato); posição inteira (arredondaria em silêncio a âncora do P-08).

## R-03 — Identidade e nome (D-03, D-09)

**Decisão**:

- Identidade no formato `objeto-N`, com `N` inteiro de 1 a 999.999, o **menor livre** na casa. Determinística, sem relógio nem acaso, e limitada pelo limite de objetos.
- Espaço próprio, como já acontece no Geometry Core, onde cada coleção tem o seu (uma parede e um ambiente podem ter o mesmo identificador, `findDuplicateIds` confere por coleção). Nenhum dado do projeto cita um objeto, e a seleção distingue o tipo. O EC-45 prevê os dois caminhos e fica resolvido assim: um objeto pode ter o mesmo texto que uma parede.
- **Leitura do SEC-007** ("identidade [...] que colida com outra entidade DEVE recusar o arquivo"): no espaço próprio, "outra entidade" é outro objeto. Identidade repetida entre objetos recusa o arquivo. Leitura aprovada pelo responsável em 2026-12-19 (A-03): não há código `id-collision` para coincidência entre coleções diferentes.
- **Referências sem ambiguidade** (A-03): seleção, histórico, caches da cena, partes da malha (`origin`) e operações levam sempre o tipo junto com a identidade (`{ kind: "object", objectId }`, `EntityRef` do Geometry Core). Nenhum mapa mistura identidades de coleções diferentes numa só chave de texto.
- **Coincidência possível em arquivo válido**: a identidade de objeto aceita `^[A-Za-z0-9_-]{1,64}$`, e a da geometria aceita qualquer texto de 1 a `MAX_ID_LENGTH`. Uma parede `objeto-1` e um objeto `objeto-1` passam nas duas validações sem afrouxar nenhuma. Os testes da T099 e da T045 montam esse caso nos próprios dados de teste.
- Na leitura, a identidade só é aceita se casar com `^[A-Za-z0-9_-]{1,64}$` (SEC-007). Repetida recusa o arquivo.
- Reaproveitar um número depois de remover é seguro: o histórico guarda estados inteiros (ADR-0009), e a seleção é limpa se o objeto deixar de existir.
- **Nome**: de 1 a 100 caracteres (`MAX_NAME_LENGTH`), com ao menos um que não seja espaço, como o de ambiente. São recusados caracteres de controle (U+0000 a U+001F, U+007F a U+009F) e de direção de texto (U+202A a U+202E, U+2066 a U+2069), que podem fazer um nome parecer outro. O texto é guardado como digitado.
- **Nome inicial** (P-14): o nome do tipo; a partir do segundo com o mesmo nome, "Tipo N" com o menor `N ≥ 2` livre entre os nomes da casa.

**Alternativas**: UUID (exige acaso, e o SC de determinismo cairia); contador que só cresce (sem teto numa sessão longa); espaço comum com o projeto (exigiria conferir colisão com entidades que nunca citam objetos).

## R-04 — Limites e envelope técnico (FR-155, FR-156)

**Decisão**: limites em `@repo/furniture/limits`, sem repetir os do Geometry Core (importados de `@repo/geometry/limits`):

| Constante                  | Valor    | Origem                                                                                   |
| -------------------------- | -------- | ---------------------------------------------------------------------------------------- |
| `MAX_OBJECTS`              | 200      | P-15, provisório até a V-01                                                              |
| `MIN_OBJECT_SIZE_MM`       | 5        | FR-155                                                                                   |
| `MAX_OBJECT_SIZE_MM`       | 10.000   | `MAX_WALL_HEIGHT_MM`                                                                     |
| `MAX_OBJECT_ELEVATION_MM`  | 10.000   | `MAX_BASE_ELEVATION_MM`                                                                  |
| `MAX_OBJECT_TOP_MM`        | 10.000   | FR-155                                                                                   |
| Envelope                   | ±100.000 | `MAX_COORDINATE_MM`, importado                                                           |
| `MAX_OBJECT_TRIANGLES`     | 1.000    | Por objeto. O maior tipo previsto tem cerca de 360 (R-07)                                |
| `MAX_ALL_OBJECT_TRIANGLES` | 100.000  | Só o mobiliário, separado da casa (C-06), cujos limites não mudam. Exige pior caso ≤ 500 |

- **Envelope**: os quatro cantos da projeção, já girada, de cada objeto, entre −100.000 e +100.000 mm em X e em Y. É conferido em uma só função, `checkObject`, chamada por toda operação e por toda leitura (FR-156, SEC-014). A origem é a do projeto, que não muda com edições da casa: só a cena se recentra (`sceneOriginOf`).
- **Faixas do tipo** vêm do catálogo e são conferidas antes das globais, para a mensagem citar a faixa do tipo.
- Nenhum valor é cortado para caber (EC-12, EC-39).

## R-05 — Operações, efeito e intenção (D-04)

**Decisão**: as 11 operações de objeto entram em `proposeEdit` já no PR 0 (005.1, FR-191), e a coluna diz em que etapa cada uma chega à tela. Elas devolvem o mesmo resultado de três formas da SPEC-004 (aplicada, sem efeito ou recusada), com um efeito novo, `kind: "objects"`:

| `type`                | Muda                                                                       | Na tela |
| --------------------- | -------------------------------------------------------------------------- | ------- |
| `object-insert`       | Acrescenta um objeto do tipo, no ponto do R-06                             | 005.2   |
| `object-remove`       | Retira um objeto                                                           | 005.2   |
| `object-move`         | Posição no chão: valor absoluto (arraste) ou passo local (painel, teclado) | 005.3   |
| `object-to-room`      | Posição no ponto de inserção do ambiente escolhido (P-27)                  | 005.3   |
| `object-rotate`       | Giro: valor absoluto ou ±90°                                               | 005.3   |
| `object-size`         | Uma medida, com as âncoras do P-08, e a origem passa a "informada"         | 005.3   |
| `object-restore-size` | As três medidas padrão, origem "catálogo"                                  | 005.3   |
| `object-elevation`    | Elevação                                                                   | 005.3   |
| `object-color`        | Cor principal, `null` restaura                                             | 005.5   |
| `object-name`         | Nome                                                                       | 005.5   |
| `object-duplicate`    | Cópia à direita, a 10 cm (P-13)                                            | 005.5   |

- **Sem Geometry Core**: projeto e análise continuam **os mesmos objetos** na casa nova, como numa troca de cor da SPEC-004. Por isso `descriptionFor` e a cena da casa não veem nada novo (FR-005, SC-013).
- **Intenção** (ADR-0009): depois de montar a casa nova, `checkObjectIntent` confere que projeto e aparência são os mesmos objetos e que só o objeto citado mudou (ou só um entrou, ou só um saiu). Os demais objetos têm de ser **as mesmas referências**. Diferença a mais é `unintended-change`.
- **Recusas novas**: `not-found`, `invalid-value`, `out-of-range` (com `limits`), `outside-envelope`, `too-many-objects`, `invalid-name`, `invalid-color`, `unknown-type`. `unchanged: true` quando o valor já era esse, exceto mudar a origem (EC-56), que é efeito.
- **Edições da casa** continuam como estão e devolvem a casa com **o mesmo** `objects` (FR-131). Um teste de propriedade confere, em todas as operações da SPEC-004 sobre a casa mobiliada, que `objects` é a mesma referência (SC-009).

**Alternativas**: uma função separada para objetos (dois caminhos para o mesmo histórico e a mesma gravação); revalidar a casa a cada operação de objeto (custo de até 0,5 s na grade, contra o FR-005).

## R-06 — Ambiente de referência e ponto de inserção (P-05, P-26, P-27)

**Decisão**, em `@repo/editor/objects`, a partir da análise já guardada na casa:

- **Ambiente de referência**: o primeiro ambiente, em ordem de identificador, cujo polígono interno contém o ponto de referência ou o tem na borda (`locatePoint`). Sem nenhum, "Fora dos ambientes". Ambientes adjacentes só se tocam na borda, e a ordem por identificador decide esse caso de forma estável.
- **Ponto de inserção**: `innermostPoint` do polígono interno do ambiente, o mesmo usado pela visão interna da SPEC-003 (contrato E3). É determinístico, não depende do vértice inicial nem do sentido, e fica dentro mesmo em ambiente côncavo ou em L (V-04). Precisão de 10 mm, suficiente para um ponto de partida.
- **Ordem do ambiente** (P-05): selecionado → de referência do objeto selecionado → da visão interna → escolha explícita. A ordem é decidida no app, que sabe o que está selecionado. O editor recebe só o `roomId`.
- **Limitação registrada**: um grupo isolado de paredes dentro de um ambiente (pilar) não é buraco no polígono. O ponto de inserção pode cair sobre ele, e o objeto é inserido do mesmo jeito (P-03). Nenhuma fixture atual tem esse caso; um teste o documenta.

## R-07 — Formas procedurais e fidelidade (FR-030 a FR-038, V-03)

**Decisão**: `shapeOf(object)` em `@repo/furniture/shapes` devolve uma lista de **primitivas** no espaço local do objeto, em milímetros, com origem no centro da base:

- `box`: caixa alinhada aos eixos locais, por mínimo e máximo.
- `ellipticCylinder`: prisma elíptico vertical com 16 lados, inscrito em uma caixa (planta, vaso, cuba, bocas do fogão).
- Cada primitiva tem `role: "main"` (cor principal) ou `role: "fixed"` com um `tone` da paleta fixa (R-14).

Regras:

- **Fidelidade exata** (FR-032): a união das caixas que contêm as primitivas tem exatamente `[−L/2, L/2] × [−P/2, P/2] × [0, A]`, e nenhuma passa disso. Provado por função `extentsOf(shape)` com igualdade exata em mm, e não com tolerância, nas 27 combinações de cada tipo (V-03). O prisma de 16 lados é **inscrito** na caixa e toca as quatro faces dela nos eixos, por isso a extensão também é exata.
- **Partes com medida própria** (FR-033): braços, pés, tampos, molduras e puxadores têm medida em mm fixa ou proporcional com teto, definida por tipo no catálogo ([furniture-api.md](contracts/furniture-api.md) § Formas). Nunca escala gráfica.
- **Adaptações determinísticas** (FR-038): número de portas `max(1, round(L / 500))`, gavetas `max(1, floor(A / 200))`, cinco bocas a partir de 700 mm, braços e cabeceira só acima dos limiares aprovados. Todas dependem só das medidas.
- **Simplificação** (FR-034): quando uma parte interna não cabe com o mínimo próprio (por exemplo, pés de 30 mm num rack de 200 mm), ela sai, na ordem declarada no tipo, e a forma volta a ser conferida. A caixa externa sempre fica. Como toda forma termina, no limite, em uma única caixa do tamanho do objeto, **nenhuma combinação dentro das faixas é recusada por falta de forma**. A recusa prevista no FR-034 não acontece com o catálogo aprovado, e o teste das 27 combinações prova isso.
- **Sem chanfro nem arredondamento** nesta spec: as paredes da SPEC-003 também não têm, e arredondar mudaria a fidelidade nos cantos.
- **Triângulos**: caixa 12, prisma de 16 lados 60. Estimativa dos maiores casos: fogão de cinco bocas, cerca de 360; guarda-roupa de 4 m com oito portas e puxadores, cerca de 220; cômoda de seis gavetas, cerca de 170. O teto por objeto (1.000) tem folga, e 200 objetos do pior tipo (cerca de 72.000) cabem no teto total (100.000). A V-01 registra os números reais.
- **Combinações extremas e pontos de corte** (A-08): o teto total é propriedade do catálogo, provada por teste, e não conferida em tempo de execução. Para 200 objetos de qualquer tipo caberem em 100.000, o pior caso precisa ficar em até **500 triângulos** (máximo efetivo, sem constante própria). A prova tem duas partes, sem o domínio depender do renderer:
  - **T010** (`@repo/furniture`, fase 2): os 20 tipos nas 27 combinações de mínimo, padrão e máximo (que incluem as oito extremas) e em cada ponto de corte das adaptações e simplificações (portas, gavetas, bocas, braços, cabeceira, partes que saem), 1 mm antes, no ponto e 1 mm depois, na precisão canônica de 1 mm. Confere a extensão exata, que as medidas guardadas não mudam e que nenhuma primitiva é degenerada.
  - **T098** (`@repo/renderer`, fase 3): conta os triângulos de `buildFurnitureMesh` nas mesmas combinações e pontos, lidos da tabela `dimensionCases` de `@repo/furniture/fixtures` (o renderer já depende do pacote, e o pacote não depende do renderer). Confere até 1.000 por objeto e que 200 vezes o pior caso encontrado cabem em 100.000.

**Alternativas**: modelos GLTF (proibido sem aprovação); escala de uma forma única (contra o FR-033); CSG (dependência e custo sem necessidade).

## R-08 — Desenho, recursos e sombras (D-05)

**Decisão**:

- `@repo/renderer/furniture-mesh`: `buildFurnitureMesh(object)` gera `positions`, `normals` e `parts` (trechos por `role`, com `origin: { kind: "object", objectId }`) no espaço **local** do objeto, já em metros e nos eixos do Three.js, sem índice, como as malhas da casa. `placementOf(object, origin)` dá a posição da cena e o giro em torno do eixo vertical. Teto de triângulos conferido antes de alocar.
- No app, `FurnitureLayer` desenha um `<group>` por objeto, com a posição e o giro de `placementOf`, e uma `<mesh>` filha com a geometria. A geometria é memorizada por tipo, versão e medidas: **mover e girar mudam só o grupo** (FR-089), sem gerar triângulos de novo.
- **Material**: no máximo **dois materiais compartilhados** para todo o mobiliário, criados uma vez com os da cena (`useSceneMaterials`): o fosco opaco da casa e uma variante com `polygonOffset` para objetos rentes ao piso. Os dois usam cor por vértice (`vertexColors`), já usada pela casa: a cor principal e os tons fixos ficam no atributo de cor de cada malha, e trocar a cor principal muda só esse atributo, pelo padrão de `paint.ts` (FR-036). Nenhum material é criado por objeto. Mudar a elevação de um objeto pode trocar qual dos dois materiais ele usa, sem nova instância de material e sem refazer a geometria.
- **Descarte**: a geometria é filha declarada, e o R3F a descarta com o objeto ao remover (padrão da SPEC-003). Os materiais compartilhados são passados por referência e **nunca** são descartados ao remover um objeto: só quando a cena inteira sai. A sonda de buffers de `visualization-lifecycle.spec.ts` ganha o ciclo de 100 inserções e remoções (NFR-006, SC-017).
- **Malhas e chamadas de desenho**: uma malha por objeto. No passe principal, até uma chamada a mais por objeto, além das da casa; com 200 objetos, até 200 a mais. O destaque soma duas chamadas (arestas e seta) só com objeto selecionado. O passe de sombras roda só ao confirmar uma alteração, nunca durante o arraste. As medições separam passe principal, destaque e sombras. Instancing só se a V-01 pedir (Constitution, NFR-007).
- **Sombras**: hoje o mapa de sombras é refeito só quando a casa muda (`StillShadows`). Passa a ser refeito também a cada alteração confirmada de objeto. Durante o arraste, o objeto arrastado deixa de projetar sombra e o mapa não é refeito a cada quadro; ao soltar ou cancelar, volta e o mapa é refeito uma vez.
- **Tapete** (V-08): a face de baixo **é gerada** sempre (decisão de 2026-12-19, Q13), voltada para baixo, porque a elevação vale para todos os tipos e um tapete elevado visto de baixo mostraria um buraco. Sobre o piso, essa face fica atrás do lado único (`FrontSide`) do material opaco e não briga com o piso; a de cima usa o material com `polygonOffset` dos objetos rentes ao piso, para não tremular. Mover ou elevar o tapete não refaz a geometria. Conferido em GPU real na 005.2, nas vistas superior, 3D e interna, no piso e elevado (T100).
- **Visibilidade distante** (V-09): o plano distante das câmeras é calculado pela casa (FR-157). Um objeto além dele não aparece, e isso fica registrado como limitação, com a lista e "Levar para o ambiente…" como caminho.

## R-09 — Seleção, lista e destaque (FR-060 a FR-065)

**Decisão**:

- `Selection` ganha `{ kind: "object"; objectId }`. `sameSelection` e `existsIn` cobrem o caso.
- `ElementPicker` já escolhe o trecho mais próximo entre as malhas visíveis com `userData.parts`. As malhas de objetos entram com o mesmo formato, e `elementAt` traduz `role: "object"` em seleção de objeto. Objetos e casa competem pelo mais próximo (FR-063).
- **Lista**: um grupo "Objetos" na lista de elementos, com um subgrupo por ambiente de referência, em ordem de nome do ambiente, e "Fora dos ambientes" por último (P-26). Dentro do grupo, ordem por nome e depois por identidade. O agrupamento é derivado a cada renderização da lista, sem associação gravada.
- **Destaque**: as 12 arestas do volume envolvente em linha e uma seta no chão na direção da frente, no mesmo estilo do destaque da SPEC-004, que não depende de cor (FR-064). O painel diz a frente em texto.

## R-10 — Arraste (D-06, P-06)

**Decisão**:

- Só com um objeto **já selecionado**, nas vistas superior e 3D. Na visão interna não há arraste.
- Um ouvinte de `pointerdown` em **captura**, no contêiner da cena, testa se o ponteiro principal acertou a malha do objeto selecionado. Se sim, chama `stopPropagation` antes que o `OrbitControls` (ouvinte no `canvas`) receba o evento, captura o ponteiro e começa o movimento. Se não, nada muda: a câmera e a seleção funcionam como na SPEC-004 (FR-025 dela).
- **Plano do arraste**: horizontal, na altura do ponto atingido. O objeto anda o deslocamento do ponto nesse plano, sem saltar para o ponteiro. Na vista superior ortográfica, isso é o mesmo que seguir o ponteiro.
- **Estado temporário** em uma referência da cena, e não na store: cada `pointermove` muda a posição do `<group>` e chama `invalidate()`, sem renderizar a interface nem gravar (FR-081). A posição é limitada ao envelope durante o movimento (EC-21).
- **Clique ou arraste**: os mesmos limiares de `CLICK_MOVE_PX` e `CLICK_MOVE_TOUCH_PX`. Abaixo deles, é clique.
- **Fim**: `pointerup` gera `object-move` com o valor absoluto, um passo. Esc, `pointercancel`, `lostpointercapture`, perda de foco da janela, segundo ponteiro e perda de contexto cancelam e devolvem o grupo à posição gravada (FR-082, EC-24, EC-26).
- **Prova**: E2E com mouse, toque emulado e trackpad emulado por roda, contando que a câmera não se move num arraste de objeto e que o objeto não se move num arraste de câmera (SC-003). Mouse e trackpad reais conferidos à mão.

**Alternativas**: `TransformControls` do Drei (alças em três eixos, contra P-07 e o "sem CAD"); desligar o `OrbitControls` por estado (corrida entre eventos no mesmo `pointerdown`).

## R-11 — Teclado e passos (D-07, P-09)

**Decisão**:

- O painel tem um grupo "Mover" com quatro botões (para frente, para trás, para a esquerda, para a direita) e a escolha de passo, 10 cm ou 1 cm. Com o foco **dentro desse grupo**, as setas fazem o mesmo, e Shift dá o passo fino. Fora dele, as setas não movem objetos, e não disputam a lista nem os campos.
- **Cada passo é um passo do histórico**, com rótulo "Mover Sofá 10 cm para a frente". Sem agrupar: o histórico não tem operação de emendar passo, e a SPEC-004 não a criou para nenhum campo. Cem passos seguidos esgotam o histórico, e isso fica registrado como limitação aceita.
- Giro: botões "Girar 90° à esquerda" e "à direita", e campo de graus.
- Delete (P-18): um ouvinte no editor só remove com objeto selecionado, sem diálogo aberto, sem foco em `input`, `textarea` ou elemento editável, com o catálogo fechado e sem arraste.

**Alternativa**: agrupar passos seguidos em um (exigiria `amend` no histórico, uma regra de tempo e testes próprios, sem pedido da spec).

## R-12 — Histórico e memória (D-11)

**Decisão**: o `Snapshot` passa a ter `objects` e o custo dele, com o mesmo compartilhamento por referência da ADR-0009.

- Uma operação de objeto troca só o vetor `objects`, e os objetos que não mudaram continuam as mesmas referências. Projeto e aparência não custam de novo.
- **Estimativa**: um objeto gravado tem cerca de 300 caracteres. Com 200, o vetor tem cerca de 60 mil. Cem passos de objeto somam cerca de 6 milhões, abaixo do teto de 16.777.216, mesmo sem contar o compartilhamento real dos elementos. O teto de passos e de caracteres não muda (FR-165).
- `movedTo` continua reaproveitando a análise quando o projeto é o mesmo, e por isso desfazer uma operação de objeto não refaz a análise.
- A medição real fica na V-01, com memória do processo antes e depois de 100 operações no limite. A leitura separa o que é recurso gráfico retido (buffers e geometrias contados pela sonda) do que é variação da coleta de lixo (memória medida depois de forçar a coleta, em várias amostras) e do que é retenção legítima do histórico (estados que o desfazer ainda alcança).

## R-13 — Formato 2 e migração (D-12, P-17, P-29)

**Decisão** ([house-file-v2.md](contracts/house-file-v2.md), ADR-0012):

- Envelope `reforma3d-house`, `formatVersion: 2`, com `project`, `appearance` e `objects` (lista em ordem de identidade, chaves em ordem fixa).
- `readHouse` aceita a versão **1** (sem `objects`, lida como lista vazia) e a **2**. Outra versão é `unsupported-version`. A primeira falha para tudo, como hoje.
- **Migração só em memória**: abrir uma gravação da versão 1 não grava nada. Isso já é o comportamento atual: `OpenSavedHouse` abre a fila como `saved`, e a primeira gravação acontece na próxima alteração confirmada. Importar e restaurar já gravam **antes** de trocar a casa (ADR-0011), e por isso gravam a versão 2.
- **Substituição atômica**: a gravação é a transação atual, que confere a revisão. Se falhar, o registro da versão 1 fica como estava (EC-62).
- **Versão anterior do app** lendo a versão 2: o código atual recusa com `unsupported-version`, e `OpenSavedHouse` mostra a tela de dado com problema, com baixar e apagar, **sem** apagar sozinho (EC-49). Aceito pelo P-29.
- **Números hostis**: `JSON.parse("1e999")` dá `Infinity`. O schema do Zod 4 recusa números não finitos, e um teste prova isso.
- **Tamanho**: 200 objetos somam cerca de 60 mil caracteres, pela estimativa de 300 por objeto. O total com o projeto no limite é medido na V-01 contra a metade de `MAX_HOUSE_CHARACTERS` (SC-016). Metas de gravar e ler no R-16.

## R-14 — Paleta e partes fixas (D-13, V-02)

**Decisão**:

- **Cores principais iniciais**: as aprovadas no P-24.
- **Paleta de objetos** no seletor: as 14 cores principais distintas do catálogo e mais seis neutras (branco, gelo, cinza claro, grafite, preto e madeira escura), além do código `#rrggbb`. Uma tabela em `docs/design-system.md`.
- **Tons fixos** (`tone`): `wood-dark #4a3b30` (pés, estrutura da cama), `metal-dark #3a3d40` (puxadores, tampo e bocas do fogão, painel da máquina), `screen #1c1f22` (tela), `porcelain #f4f4f2` (cuba, louça), `clay #a65a3a` (vaso), `frame #3b3b3b` (moldura), `door-line #5e6163` (divisões de porta e gaveta; era `#8c8f91`, que dava só 1,21:1 no rack, e mudou na V-02 em 2026-12-21).
- **Contraste** (V-02): não há requisito WCAG para superfícies 3D, mas o destaque e os textos sobre a cena continuam com os contrastes da SPEC-004, e as divisões de porta passam de 1,5:1 sobre a cor principal inicial do tipo, para a forma ser legível. As três verificações de design (gemini-frontend-design, modern-web-guidance e Chrome DevTools) ficam na 005.2 e na 005.5.

## R-15 — Catálogo, prévias e carga sob demanda (D-14, D-15)

**Decisão**:

- **Catálogo** como região do painel lateral, aberta pelo botão "Adicionar objeto" (`aria-expanded`), no mesmo padrão de disclosure da lista de elementos, com busca e as cinco categorias. Esc ou "Fechar" fecham e devolvem o foco ao botão. Não é diálogo modal: a cena continua visível ao escolher, e em telas estreitas a região ocupa a largura do painel, que já fica abaixo da cena. Busca por nome normalizado com `NFD` sem diacríticos e em minúsculas (FR-013).
- **Prévia** (FR-014): um SVG gerado pelo app a partir de `shapeOf` nas medidas padrão, em vista frontal com um leve recuo de profundidade, desenhado como elementos React `<path>` e `<rect>`. Sem WebGL, sem arquivo, sem `innerHTML`, sem nova exceção de CSP. O texto alternativo é "Desenho de [tipo]".
- **Carga sob demanda**: o código do catálogo e das prévias entra por `import()` dinâmico ao abrir o catálogo. As formas e as malhas entram junto com o código 3D, que já é baixado à parte. Nada novo no caminho de abertura da página (V-05).

## R-16 — Desempenho e limite de objetos (D-10, P-15, V-01)

**Decisão**: metas de trabalho, a conferir; nenhuma é promessa fora da máquina de referência (Apple M4).

| Medida                                                               | Meta                                                                               | Onde                                                                               |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Abrir `/visualizacao` sem objetos, contra a `main`                   | ≤ 15 ms acima                                                                      | Método da T112, na 005.1 (base) e na 005.2                                         |
| `proposeEdit` de objeto, casa F com 200 objetos                      | p99 ≤ 5 ms                                                                         | `bench/objects.bench.ts`                                                           |
| `buildFurnitureMesh`, maior tipo nas medidas máximas                 | p99 ≤ 2 ms                                                                         | `bench` do renderer                                                                |
| Operação de objeto até o desenho, F com 200 objetos                  | ≤ 100 ms (SC-014)                                                                  | E2E com `performance.now` e `readPixels`                                           |
| Quadro durante o arraste, 200 objetos, p95                           | ≤ 33 ms (SC-015)                                                                   | E2E, como a SPEC-003                                                               |
| `writeHouse` da Casa F com 200 objetos (`atLimit`), p95              | ≤ 16 ms (SC-016)                                                                   | `bench/objects.bench.ts`                                                           |
| `readHouse` de `atLimit` menos `readHouse` da F sem objetos, mediana | ≤ 20 ms a mais (SC-016)                                                            | `bench/objects.bench.ts`                                                           |
| Gravação completa no navegador com `atLimit`                         | nenhuma tarefa > 50 ms                                                             | E2E, como a SPEC-004                                                               |
| Malhas de mobiliário                                                 | uma por objeto                                                                     | Cena na V-01 e na T092                                                             |
| Materiais do mobiliário                                              | no máximo 2, compartilhados; zero por objeto                                       | Cena na V-01 e na T092                                                             |
| Chamadas de desenho do passe principal                               | casa + até 1 por objeto; destaque e sombras à parte                                | `renderer.info` na V-01 e na T092                                                  |
| Memória e buffers depois de 100 inserções e remoções                 | volta ao início ± 5%; na memória, só os dados da aplicação (decisão de 2026-12-21) | Sonda da SPEC-003 e instantâneos da memória no Chrome (`perf/heap-growth.spec.ts`) |

- **Casa de benchmark**: Fixture F com 200 objetos, dez de cada tipo, nas medidas máximas, e o projeto no limite com os mesmos 200. Tipos e complexidades diferentes, como pede o P-15.
- **Base das metas de gravar e ler**: na SPEC-004, a gravação não teve tarefa longa (> 50 ms) em dez gravações, e `readHouse` na grade de 1.000 junções levou 387 ms no `bench`, quase tudo na análise da casa. A meta de leitura mede só o que os objetos acrescentam.
- **Condições equivalentes**: cada medida compara casas iguais, na mesma máquina, com o mesmo navegador, a mesma janela e a mesma vista, e intercala as rodadas com a `main` quando há comparação. As metas novas somam-se às das SPECs anteriores e não as substituem.
- **Se a V-01 não sustentar 200** (decisão de 2026-12-19), cinco passos obrigatórios:
  1. registrar os resultados de forma reproduzível;
  2. identificar as causas;
  3. avaliar otimizações proporcionais à causa e, se uma resolver, **repetir o benchmark** antes de propor qualquer redução;
  4. propor, se ainda preciso, outro limite com justificativa;
  5. pedir nova aprovação do responsável.

  `MAX_OBJECTS` não muda sem essa aprovação, e o PR 2 não é mesclado enquanto a V-01 não estiver resolvida. Uma falha de desempenho não é resolvida só reduzindo o limite.

## R-17 — Análise de ameaças (SEC-011)

Ativos: a planta e agora a mobília (que revela o uso de cada cômodo), a integridade da casa gravada e a disponibilidade da página. Fronteiras de confiança: o arquivo aberto e o dado lido do navegador (as mesmas da SPEC-004), agora com objetos.

| STRIDE | Ameaça                                                             | Controle                                                                                     | Risco residual |
| ------ | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | -------------- |
| T      | Arquivo com tipo, versão de tipo, identidade ou medida manipulados | Schema estrito, catálogo interno, identidade por padrão, faixas, envelope (SEC-003, SEC-007) | Baixo          |
| T      | `__proto__`, `constructor`, campos a mais                          | `strictObject`, nada é copiado por espalhamento de dado não validado (SEC-008)               | Baixo          |
| D      | 10 mil objetos, ou objetos enormes para estourar a GPU             | Tamanho antes de ler, `MAX_OBJECTS` antes de montar, teto de triângulos (SEC-004)            | Baixo          |
| D      | `1e999`, `-0`, números gigantes                                    | Finito, inteiro onde aplicável, faixas; `-0` normalizado para 0 na leitura                   | Baixo          |
| I      | Nome com script ou marcação                                        | Só texto em React, sem `innerHTML`; controle e direção recusados (SEC-006)                   | Baixo          |
| I      | Mobília e nomes no console, na URL ou em rede                      | Nada é registrado nem enviado; teste E2E de rede e console da SPEC-001 continua (SEC-010)    | Baixo          |
| E      | Forma, shader, URL ou código vindos do arquivo                     | O arquivo só cita tipo e versão. Formas vêm do código (SEC-003)                              | Nenhum         |
| R      | Versão antiga do app apagar a gravação nova                        | Recusa sem apagar, escolha da pessoa (EC-49)                                                 | Aceito (P-29)  |

## R-18 — Como provar

- `@repo/furniture`: catálogo contra as tabelas aprovadas, schema hostil, eixos locais à mão, limites, envelope e fidelidade nas 27 combinações × 20 tipos × giros (SC-004).
- `@repo/editor`: cada operação com valores à mão ([fixtures.md](contracts/fixtures.md)), intenção, histórico por propriedades misturando casa e objetos (SC-007), formato 2, leitura da 1 com as amostras da SPEC-004 (SC-027), arquivos hostis (SC-011).
- `@repo/renderer`: triângulos, trechos, teto e colocação na cena.
- `apps/web`: unitários para textos, agrupamento e ordem da inserção; E2E para catálogo, seleção, arraste, teclado, Delete, gravação, migração byte a byte (SC-028), 360 px, rede e console.
- Contrato público dos três pacotes fixado por teste, e exemplos dos READMEs executados.

## R-19 — Dependências

Nenhuma dependência nova. O pacote `@repo/furniture` declara as mesmas que os outros pacotes de domínio, nas versões já fixadas: `zod` 4.6.7 e `@repo/geometry`, e, só para testes, `vitest`, `fast-check` 4.11.0 e `@repo/config`. O resto usa o que já está no repositório: Zod, Three.js, React Three Fiber, Drei, Zustand e os componentes do shadcn/ui já copiados. O catálogo usa o padrão de disclosure já existente e os componentes `button`, `label` e `radio-group` já copiados. Se for preciso outro componente do shadcn/ui, ele é copiado pela CLI e usa o pacote `radix-ui`, já instalado.
