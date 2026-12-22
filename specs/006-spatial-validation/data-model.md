# Data Model: SPEC-006 — Spatial Validation

Tudo aqui é **derivado e temporário**. Nada é gravado, exportado nem posto no histórico (FR-170). Assinaturas em [spatial-validation-api.md](contracts/spatial-validation-api.md).

## Entrada

| Campo      | Origem           | Observação                                                         |
| ---------- | ---------------- | ------------------------------------------------------------------ |
| `project`  | `House.project`  | Paredes, aberturas, ambientes, base e altura                       |
| `analysis` | `House.analysis` | `wallBodies`, `rooms`, `openings`. Nunca recalculada aqui (FR-006) |
| `objects`  | `House.objects`  | Até 200, já conferidos                                             |

## Derivados internos

| Entidade            | Conteúdo                                                       | Regra                                                                 |
| ------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------- |
| Peça                | Polígono convexo anti-horário, base, topo, caixa e normais     | Só números finitos. A soma das áreas confere com a do contorno (R-03) |
| Objeto representado | Volume e partes, na posição da casa                            | `frameOf` e `shapeOf`. Sem partes disponíveis, só o volume (K-02)     |
| Parede sólida       | Peças por parede, sem os vãos, e os lados do contorno original | Uma vez por parede, mesmo entre dois ambientes                        |
| Vão                 | Peças, eixo e largura                                          | Altura conta da base da parede (EC-26)                                |
| Área da casa        | Peças de ambientes e de corpos, aumentadas em τ                | Vazia se não há ambiente declarado                                    |

## Relatório

| Campo        | Valores                         | Regra                                                       |
| ------------ | ------------------------------- | ----------------------------------------------------------- |
| `status`     | `complete`, `incomplete`        | `incomplete` se há item em `unanalyzed`                     |
| `findings`   | Lista de resultados             | Ordenada e sem repetição (FR-112, FR-113)                   |
| `counts`     | `conflict`, `attention`, `info` | Sempre o total real. Se `incomplete`, a tela diz "ao menos" |
| `unanalyzed` | Elementos (tipo e identidade)   | Em ordem                                                    |
| `limits`     | `checked`, `no-rooms`           | `no-rooms`: sem K-08 nem K-09 (EC-36)                       |

"Em andamento" e "indisponível" são situações da tela, e não do relatório.

## Resultado

| Campo       | Regra                                                                                   |
| ----------- | --------------------------------------------------------------------------------------- |
| `key`       | Categoria e elementos que a definem, com tipo. Não muda com a ordem das listas (FR-111) |
| `category`  | `K-01` a `K-12`                                                                         |
| `severity`  | `conflict`, `attention` ou `info`, pela tabela da spec                                  |
| `certainty` | `identified` ou `possible`. `possible` nunca é `conflict` (FR-102)                      |
| `elements`  | Tipo (`object`, `wall`, `opening`) e identidade, sem repetição                          |
| `measures`  | Em milímetros, sem arredondar, com nome e, quando for de um elemento, qual              |
| `place`     | Ponto na planta e ambientes tocados                                                     |

| Categoria  | O que define a identidade | Medidas                                  |
| ---------- | ------------------------- | ---------------------------------------- |
| K-01       | Os dois objetos, em ordem | `separation`, `sharedHeight`             |
| K-02       | O par (objeto e o outro)  | —                                        |
| K-03       | Tapete e objeto           | —                                        |
| K-04       | O objeto                  | `separation` por parede                  |
| K-05       | O vão                     | `freeWidth`, e se é `whole` ou `partial` |
| K-06       | O vão                     | `occupiedWidth`, `occupiedHeight`        |
| K-07       | O vão e o lado            | `frontDistance`, `requested`             |
| K-08, K-09 | O objeto                  | —                                        |
| K-10       | O objeto                  | `objectTop`, `wallTop`                   |
| K-11       | O objeto                  | `floorDistance`                          |
| K-12       | Tapete e vão              | —                                        |

**Ordem**: gravidade (conflito, atenção, informação), categoria, identidade por comparação simples de texto, sem idioma do navegador (NFR-002).

## Relação entre dois elementos (FR-016)

```text
volumes: h ou v < −τ ───────────────► separate
volumes: contato ───────────────────► contact
volumes: h > τ e v > τ ─► partes comparáveis? ─ não ─► possible-collision (K-02, relatório incompleto)
                                      └ sim ─► alguma parte cruza? ─ sim ─► collision (K-01, ou K-03 pela regra do tapete)
                                                                   └ não ─► parts-clear (só no painel)
```

## Situação na tela

```text
            abrir, importar, restaurar, mudar geometria ou objetos
   ┌──────────────────────────────────────────────────────────────┐
   ▼                                                              │
running ──► ready (complete | incomplete) ──► editing ──► ready (cancelou)
   │                                             └──────► running (confirmou)
   └──► unavailable ──► "Tentar de novo" ──► running
```

| Regra                                                                        | Requisito      |
| ---------------------------------------------------------------------------- | -------------- |
| `ready` só vale enquanto a entrada do relatório é a da casa atual            | FR-123, FR-183 |
| Em `editing`, o elemento em movimento fica "em espera" e perde o destaque    | FR-122         |
| Trocar de casa descarta relatório, resultado aberto e distância pedida       | FR-069, FR-183 |
| O resultado aberto é guardado pela `key`. Se ela sai do relatório, ele fecha | EC-43, NFR-015 |

## Estado temporário da tela

| Estado              | Valor                       | Vida                                   |
| ------------------- | --------------------------- | -------------------------------------- |
| Resultado aberto    | `key` ou nenhum             | Até fechar, sumir ou trocar de casa    |
| Quantidade mostrada | 50, 100, …                  | Volta a 50 ao trocar de casa ou filtro |
| Filtros (P2)        | Gravidade e ambiente        | Até trocar de casa                     |
| Distância pedida    | Vazio, ou de 10 a 10.000 mm | Até trocar de casa ou recarregar       |
