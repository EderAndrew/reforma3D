# Data Model: SPEC-003 — Procedural 3D Rendering

Nada aqui é gravado. Tudo é derivado do projeto e descartável (FR-004). Unidades: medidas em milímetros têm o sufixo `Mm`. Posições de cena são em **metros**.

## Situação do projeto (`OpenedProject`)

Resultado de `openProject(input)`:

| `kind`        | Quando                                             | Traz                                                                    |
| ------------- | -------------------------------------------------- | ----------------------------------------------------------------------- |
| `ready`       | `validateProject` aceitou                          | `project`, `analysis`, `isEmpty`, `hasInconsistency` e `hasUnconfirmed` |
| `incomplete`  | Só faltam medidas                                  | `issues`                                                                |
| `unsupported` | Todos os erros são da categoria `unsupported`      | `issues`                                                                |
| `draft`       | `validateDraft` aceitou, com ou sem problemas      | Só a situação. Os problemas não são analisados                          |
| `invalid`     | Qualquer outro caso, inclusive rascunho malformado | `issues`, `truncated`                                                   |

Só em `ready`, três informações **independentes**:

| Campo              | Regra                                                                             |
| ------------------ | --------------------------------------------------------------------------------- |
| `isEmpty`          | Sem paredes nem ambientes (EC-01)                                                 |
| `hasInconsistency` | Há `dimension.divergent` ou `dimension.conflict` na análise                       |
| `hasUnconfirmed`   | Alguma medida de entrada ou cota do projeto tem `status` diferente de `confirmed` |

Os dois avisos podem aparecer juntos. A casa só é apresentada como confirmada quando os três campos são falsos. Sem inconsistência, `hasUnconfirmed` é sempre o contrário de `dimensionallyConfirmed`. As cotas divergentes não confirmadas aparecem no detalhe dos avisos, sem ligar `hasInconsistency`.

## Transformação de cena

`SceneOrigin { xMm, yMm }`: centro dos limites do projeto. Projeto → cena: `(x − cx, z, −(y − cy)) ÷ 1000`. A volta é a inversa. Regra única (R-04).

## Cena da casa

```text
HouseScene
├── origin: SceneOrigin
├── bounds: caixa da casa, em metros
├── walls: WallMesh[]          um por parede
├── floors: PartMesh           papel "floor", um trecho por ambiente
├── thresholds: PartMesh       papel "threshold", um trecho por porta ou passagem
└── triangleCount
```

| Campo de `WallMesh` | Conteúdo                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------- |
| `wallId`            | Parede de origem                                                                                              |
| `isExternal`        | Pode ser ocultada (R-06)                                                                                      |
| `outward`           | Só nas externas: ponto e direção para fora, em planta                                                         |
| `solid`             | Faces, extremidades livres, topo, superfícies dos vãos, partes expostas e, com base acima de zero, a de baixo |
| `contacts`          | Uma `PartMesh` por parede vizinha, com o contato coberto por ela. Só aparece quando a vizinha está oculta     |
| `footprint`         | Marca no chão, sem as soleiras. Só aparece quando a própria parede está oculta                                |
| `frames`, `glass`   | Molduras e vidros, ou `null`                                                                                  |

**`PartMesh`**: `positions` e `normals` (`Float32Array`, sem índice) e `parts`. Cada parte tem `start` e `count` de vértices, `role` e `origin`.

| `role`                                   | `origin`                                      |
| ---------------------------------------- | --------------------------------------------- |
| `face`                                   | `wallId`, `side`, `space` e posição em planta |
| `free-end`                               | `wallId`, `space`                             |
| `top`, `bottom`, `footprint`             | `wallId`                                      |
| `contact`                                | `wallId`, `neighborId`                        |
| `jamb`, `head`, `sill`, `frame`, `glass` | `wallId`, `openingId`, `openingType`          |
| `floor`                                  | `roomId`                                      |
| `threshold`                              | `wallId`, `openingId`, `openingType`          |

**Invariantes**: partes contíguas e sem sobra. Todos os números finitos. A cor não faz parte da cena: o app a aplica por `role` e `origin`. Mesmo projeto, mesma cena, qualquer que
seja a ordem das listas.

## Regras de geração

| Elemento           | Regra                                                                                                                                                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Face               | Da base ao topo da parede, menos os vãos. Área = `netAreaMm2`                                                                                                                                                  |
| Contato            | O intervalo vertical que a vizinha **não** cobre, inclusive diante de um vão dela, vai para `solid`. O que ela cobre vai para `contacts`                                                                       |
| Topo e baixo       | Polígono do corpo, interrompido nos vãos que chegam ao topo ou à base                                                                                                                                          |
| Superfícies do vão | Duas laterais. Verga, se não chegar ao topo. Peitoril, se o vão não começar na base da parede. Onde o vão toca a ponta, a junção, a base, o topo ou outro vão, não há superfície, porque não há parede (EC-27) |
| Moldura            | Porta: duas laterais e a de cima. Janela: quatro lados. Passagem: nenhuma. Sempre dentro do vão                                                                                                                |
| Vidro              | Um plano no meio da espessura, dentro da moldura. Só em janela                                                                                                                                                 |
| Soleira            | Sob porta ou passagem de parede com base zero                                                                                                                                                                  |

## Estado de visualização (`ViewState`)

| Campo       | Valores                              | Início                                                                                                     |
| ----------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `mode`      | `overview`, `top`, `interior`        | `overview`                                                                                                 |
| `roomId`    | Ambiente da visão interna, ou `null` | Primeiro da lista com ponto válido. `null` se não houver nenhum, e então `interior` não pode ser escolhido |
| `hideWalls` | Ligado ou desligado                  | Ligado                                                                                                     |
| `shadows`   | Ligado ou desligado                  | Ligado                                                                                                     |

| Ação                | Efeito                                                                         |
| ------------------- | ------------------------------------------------------------------------------ |
| Trocar de modo      | Muda `mode`. A câmera vai ao início do modo. `hideWalls` e `shadows` ficam     |
| Escolher ambiente   | Muda `roomId`. Sem ponto válido, a escolha não é aceita, e o motivo é mostrado |
| Restaurar câmera    | Só a câmera do modo atual. As paredes ocultas são recalculadas do início       |
| Abrir outro projeto | Tudo volta ao início                                                           |

A câmera e o conjunto de paredes ocultas vivem na cena e não provocam nova renderização da interface.

## Estados da região da cena

```text
verificando suporte ─► sem suporte ─► alternativa em texto
        └─► baixando ─► desenhando ─► interrompida ─► desenhando
                 └─► falha ◄──┴──────────┘ (prazo de 5 s)
                       └─► tentar novamente ─► baixando
```

A cena só existe com `ready` e projeto não vazio. Nos demais casos, a região mostra a situação em texto, sem carregar o código 3D.

## Constantes

| Constante                                          | Valor      | Uso                                            |
| -------------------------------------------------- | ---------- | ---------------------------------------------- |
| `MAX_SCENE_TRIANGLES`                              | 100.000    | Limite de segurança, conferido antes de alocar |
| `EYE_HEIGHT_MM`                                    | 1.600      | Visão interna                                  |
| `MIN_VIEWPOINT_CLEARANCE_MM`                       | 300        | Menor folga do ponto de observação             |
| `HIDE_WALL_SINE`, `SHOW_WALL_SINE`                 | 0,10 e 0   | Ocultação                                      |
| `FRAME_WIDTH_MM`, `FRAME_DEPTH_MM`, `MIN_FRAME_MM` | 50, 60 e 5 | Moldura. Só apresentação                       |
