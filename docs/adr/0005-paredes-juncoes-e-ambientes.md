# ADR-0005: Paredes pelo eixo, junções derivadas e ambientes por faces

- **Identificador**: ADR-0005
- **Status**: Aceito
- **Data**: 2026-12-12

## Contexto

Na [SPEC-002](../../specs/002-geometry-core/spec.md), uma parede pode servir a vários ambientes, ter espessura diferente
das vizinhas, terminar dentro de um ambiente ou encontrar um limite virtual. As medidas internas precisam ser exatas.

## Problema

Como ligar paredes, junções e ambientes sem guardar a mesma informação duas vezes?

## Alternativas consideradas

- **Segmento na face interna ou externa**: ambíguo em paredes compartilhadas.
- **Dividir paredes nas junções**: muda a identidade e duplica aberturas.
- **Polígono próprio no ambiente**: pode divergir das paredes em silêncio.
- **Ponto interno que escolhe o contorno**: aceita em silêncio um contorno diferente do pretendido.
- **União de polígonos**: exige biblioteca e perde a ligação entre superfície e parede.

## Decisão

- O segmento é o **eixo central**. As faces `left` e `right` ficam a meia espessura.
- Junções são derivadas das posições. Paredes nunca são divididas. Ângulo mínimo de 15°.
- O ambiente declara um conjunto de faces. O núcleo percorre as faces de todas as paredes e confirma que existe
  exatamente um contorno com esse conjunto.
- O limite virtual tem dois pontos, no eixo das paredes, e cita os dois ambientes. Participa do percurso com espessura
  zero, cortado onde sai do contorno das paredes.
- Vazios internos são identificados e rejeitados.

## Justificativa

- Um só percurso atende paredes compartilhadas, divisórias e limites virtuais.
- Ambientes válidos são contornos distintos e não se sobrepõem.
- Um protótipo descartável reproduziu os valores feitos à mão de seis fixtures, inclusive com outra ordem e sentido das
  paredes.

## Consequências

- Mover uma parede atualiza as medidas ou produz erro.
- Quem cria dados precisa posicionar pontos no eixo. O editor futuro fará essa conversão.
- Inverter uma parede exige trocar lados e posições, o que a operação `reverseWall` faz.

## Riscos

- O percurso é a parte mais complexa do pacote. É testado também com plantas geradas.
- Paredes seguidas de espessuras diferentes, alinhadas por uma só face, não são suportadas.
