# ADR-0004: Coordenadas, unidade canônica e precisão

- **Identificador**: ADR-0004
- **Status**: Aceito
- **Data**: 2026-12-12

## Contexto

A [SPEC-002](../../specs/002-geometry-core/spec.md) cria as primeiras medidas de domínio. A Constitution (Princípio
III) exige uma unidade canônica documentada antes disso. 2D, 3D, orçamento e validações futuras dependerão dela.

## Problema

Quais eixos, qual unidade e quais tolerâncias usar, sem depender da engine gráfica nem perder precisão?

## Alternativas consideradas

- **Metros**: iguais aos do Three.js, mas 0,10 m não tem representação binária exata.
- **Milímetros inteiros**: igualdade exata, mas paredes diagonais seriam alteradas. Um teste levou 24,00 m² a
  24,000998 m².
- **Eixos do Three.js ou da tela**: prendem o domínio à apresentação.
- **Uma só tolerância**: mistura comprimento, ângulo e área.

## Decisão

- X para a direita e Y para cima na planta, Z como elevação. Sistema destro, ângulos em radianos e sentido anti-horário
  positivo.
- **Milímetros, em números fracionários**, sem arredondar resultados intermediários. Áreas em mm², convertidas para m².
- Three.js: `(x, y, z) → (x, z, −y) ÷ 1000`.
- Tolerâncias separadas: cálculo (10⁻⁶ mm), coincidência (1 mm), paralelismo (0,001 rad), área e divergência de cotas
  (10 mm).

## Justificativa

- Medidas comuns são milímetros inteiros, representados sem erro. As frações ficam disponíveis para diagonais.
- A conversão para o Three.js é uma rotação e não espelha a planta.
- Arredondar um ponto a 1 mm desloca até 0,71 mm. A coincidência de 1 mm absorve isso sem unir pontos distintos.

## Consequências

- O schema declara a unidade, e os nomes das consultas a repetem.
- A renderização converte na fronteira.
- Mudar a unidade ou uma tolerância exige nova ADR e pode exigir nova versão do schema.

## Riscos

- O valor de 1 cm das cotas não tem medição de campo. Deve ser revisto com uso real.
- A tolerância das cotas não vale para colisão nem encaixe de móveis. Cada uso futuro precisa da própria análise.
