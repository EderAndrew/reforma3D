# Data Model — SPEC-002 Geometry Core

Dados **gravados** e dados **derivados** são separados. O formato JSON está em
[project-schema.md](contracts/project-schema.md). Comprimentos em milímetros.

## Entidades gravadas

### Medida

| Campo    | Tipo                                            | Regra                                     |
| -------- | ----------------------------------------------- | ----------------------------------------- |
| `value`  | número, ponto ou `null`                         | Finito. `null` só com `status: "unknown"` |
| `source` | `plan`, `user`, `inferred`, `derived` ou `null` | `null` só com `unknown`                   |
| `status` | `confirmed`, `unconfirmed`, `unknown`           | `unknown` só em rascunho                  |

```text
unknown ──informar valor──► unconfirmed ──ação explícita──► confirmed
                                 ▲                              │
                                 └───────── alterar valor ──────┘
```

As transições são do consumidor. O pacote não confirma nada sozinho. Para confirmar, o consumidor
cria uma cópia da medida com `status: "confirmed"`, mantendo `value` e `source`.

### Projeto e rascunho

`schemaVersion`, `kind`, `id`, `name`, `unit` e as coleções `walls`, `rooms`, `openings`, `virtualBoundaries` e
`dimensions`. O rascunho tem a mesma forma.

```text
dados externos ──validateDraft──► Draft ──troca de kind + validateProject──► Project
       └──────────────validateProject──────────────────────────────────────────┘
```

### Parede

| Campo           | Tipo            | Regra                                   |
| --------------- | --------------- | --------------------------------------- |
| `id`            | texto           | Único entre as paredes                  |
| `start`, `end`  | medida de ponto | Eixo central. Distância mínima de 10 mm |
| `thickness`     | medida          | 10 a 1.000                              |
| `height`        | medida          | 100 a 10.000                            |
| `baseElevation` | medida          | 0 a 10.000                              |

### Ambiente

| Campo        | Tipo                           | Regra                                                                     |
| ------------ | ------------------------------ | ------------------------------------------------------------------------- |
| `id`, `name` | texto                          | `id` único entre os ambientes                                             |
| `walls`      | conjunto de `{ wallId, side }` | Sem repetição. `left` e `right` da mesma parede é válido: é uma divisória |

Os limites virtuais do ambiente são os que o citam em `roomIds`.

### Abertura

| Campo             | Tipo                        | Regra                                                                  |
| ----------------- | --------------------------- | ---------------------------------------------------------------------- |
| `id`              | texto                       | Único entre as aberturas                                               |
| `type`            | `door`, `window`, `passage` | Outro valor é rejeitado                                                |
| `wallId`          | referência                  | Parede existente. Um identificador de limite virtual gera erro próprio |
| `offset`          | medida                      | Do início da parede à borda mais próxima, no eixo                      |
| `width`, `height` | medida                      | Maior que zero                                                         |
| `elevation`       | medida                      | Zero em porta e passagem. Zero ou mais em janela                       |

### Limite virtual

| Campo          | Tipo                 | Regra                                                                                                |
| -------------- | -------------------- | ---------------------------------------------------------------------------------------------------- |
| `id`           | texto                | Único entre os limites virtuais                                                                      |
| `start`, `end` | medida de ponto      | No eixo de uma parede, em ponta livre ou na ponta de outro limite virtual. Distância mínima de 10 mm |
| `roomIds`      | dois identificadores | Distintos e existentes                                                                               |

### Cota

| Campo        | Tipo                       | Regra                                                       |
| ------------ | -------------------------- | ----------------------------------------------------------- |
| `id`         | texto                      | Único entre as cotas                                        |
| `from`, `to` | `{ wallId, side }`         | Paralelas, frente a frente e no limite de um mesmo ambiente |
| `value`      | número                     | Maior que zero                                              |
| `source`     | `plan`, `user`, `inferred` | Sem `derived`                                               |
| `status`     | `confirmed`, `unconfirmed` | Sem `unknown`                                               |

## Dados derivados, nunca gravados

| Dado                                               | Origem                                                                                            |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Junção                                             | Extremidades coincidentes, toque no eixo ou cruzamento                                            |
| Trecho de face                                     | Face de uma parede, entre junções e limites virtuais, voltada para um ambiente ou para o exterior |
| Extremidade livre                                  | Ponta sem encontro, ou degrau entre espessuras diferentes                                         |
| Limite interno                                     | Contorno que corresponde às referências do ambiente                                               |
| Áreas, perímetros, divergências, limites espaciais | Cálculo sobre os anteriores                                                                       |

**Identidade dos trechos**: parede + lado + ambiente + posição ao longo da parede. Não há identificador gravado, porque
o trecho muda com a geometria.

## Confirmação das medidas derivadas

| Medida                                | É confirmada quando estão confirmados                                                                                                                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Comprimento de referência             | Os dois pontos da parede                                                                                                                                |
| Área, perímetro e comprimento efetivo | Os pontos e as espessuras das paredes que formam o contorno, e os pontos dos limites virtuais                                                           |
| Área bruta                            | O item anterior e a altura da parede                                                                                                                    |
| Área líquida                          | O item anterior e as medidas das aberturas                                                                                                              |
| Distância entre faces                 | As entradas das duas paredes, **ou** uma cota confirmada e até 1 cm da geometria. Em qualquer caso, **nunca** com cotas confirmadas em conflito (EC-59) |

## Limites

Limites de segurança, e não capacidade comprovada (SEC-008).

| Item                                                 | Limite               |
| ---------------------------------------------------- | -------------------- |
| Coordenada                                           | −100.000 a 100.000   |
| Comprimento de parede                                | Mínimo 10            |
| Comprimento de limite virtual                        | Mínimo 10            |
| Dimensão de abertura                                 | Até 20.000           |
| Valor de cota                                        | Até 300.000          |
| Paredes                                              | 200                  |
| Ambientes                                            | 50                   |
| Aberturas                                            | 200                  |
| Limites virtuais                                     | 50                   |
| Cotas                                                | 300                  |
| Faces por ambiente                                   | 400                  |
| Junções derivadas                                    | 1.000                |
| Vértices de polígono, nas primitivas e nos contornos | 1.000                |
| Identificador                                        | 1 a 64 caracteres    |
| Nome                                                 | 1 a 100 caracteres   |
| Profundidade da estrutura                            | 10                   |
| Valores na estrutura                                 | 50.000               |
| Texto JSON                                           | 1.048.576 caracteres |
| Erros devolvidos                                     | 100                  |

Coordenadas, quantidades, textos, profundidade e tamanho valem também para rascunhos. As faixas de espessura, altura e
demais dimensões são regras semânticas: no rascunho, o valor é preservado e o erro aparece na análise.

## Ordem da validação

| Nível          | Verifica                                                                                                    | Rascunho      |
| -------------- | ----------------------------------------------------------------------------------------------------------- | ------------- |
| 1. Sintático   | Tamanho do texto e JSON bem formado                                                                         | Sim           |
| 2. Estrutural  | Profundidade, total de valores, versão, quantidades, campos, tipos, valores finitos, identificadores únicos | Sim           |
| 3. Semântico   | Faixas, medidas desconhecidas, elevação de portas                                                           | Só na análise |
| 4. Referencial | Paredes e ambientes citados existem                                                                         | Só na análise |
| 5. Geométrico  | Junções, contornos, ambientes, aberturas e referências das cotas                                            | Só na análise |
| — Dimensional  | Cotas × geometria. Não é nível de validade                                                                  | Só na análise |

O limite de **junções** é o único verificado dentro do nível 5, durante a busca. Ao ser ultrapassado, o cálculo para com
`limit.exceeded`. Um projeto é rejeitado. Um rascunho ainda pode ser gravado e lido, mas a análise traz esse erro e todas
as medidas ficam indisponíveis. Só o comprimento de referência das paredes continua, porque não depende das junções.

## Incompleto ou inválido

| Situação                                 | `outcome`    |
| ---------------------------------------- | ------------ |
| Todos os erros são `measurement.unknown` | `incomplete` |
| Há qualquer outro erro                   | `invalid`    |

A classificação usa todos os erros encontrados, e não só os devolvidos quando a lista é truncada.
