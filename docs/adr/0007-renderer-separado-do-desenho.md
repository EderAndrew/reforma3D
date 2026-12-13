# ADR-0007: Geração da cena separada do desenho

- **Identificador**: ADR-0007
- **Status**: Aceito
- **Data**: 2026-12-13

## Contexto

A [SPEC-003](../../specs/003-procedural-3d-rendering/spec.md) mostra em 3D as casas do Geometry Core. A Constitution exige que o 3D derive do modelo, que a precisão seja testável e que um pacote só
exista por necessidade concreta. A CI não tem GPU.

## Problema

Onde colocar a geração da geometria, para testá-la sem navegador e impedir que a cena vire outra fonte de medidas?

## Alternativas consideradas

- **Tudo em `apps/web`**: menos arquivos, mas nada impede medidas e regras dentro de componentes.
- **Pacote com os componentes React**: prende o pacote ao React e ao R3F sem um segundo consumidor.
- **Gerar dentro do Geometry Core**: leva normais, triângulos e molduras para o domínio.

## Decisão

- `packages/renderer` contém só funções puras. Recebe dados não confiáveis, usa a validação e a análise do Geometry Core e devolve listas de posições com a origem de cada trecho.
- `apps/web/features/house-viewer` contém React, câmeras, luzes, cores e controles, e não calcula medidas.
- O pacote usa `three` só para triangular. React, R3F, navegador e Node são reprovados pelo lint.
- A casa é centralizada antes da conversão da ADR-0004, por um único deslocamento reversível.
- Há um objeto por parede, com uma tabela que liga triângulos à origem, e a cor por vértice fica no app.

## Justificativa

- Volume, área, cantos e vãos são conferidos por contas, sem imagem.
- A dependência tem um só sentido e é verificada automaticamente.
- Poucos objetos atendem ao desempenho sem perder a identificação das faces, que a SPEC-004 usará.

## Consequências

- Trocar a cor de uma face não refaz a geometria.
- O projeto passa a ter dois pacotes de código de produto, e o app depende dos dois.
- Aparência continua exigindo conferência em navegador com GPU.

## Riscos

- O pacote pode crescer com regras que são do domínio. A regra é: se falta um dado, ele é pedido ao Geometry Core (ADR-0008).
