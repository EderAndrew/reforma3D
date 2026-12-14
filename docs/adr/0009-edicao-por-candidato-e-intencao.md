# ADR-0009: Edição por candidato, com validação e intenção

- **Identificador**: ADR-0009
- **Status**: Aceito
- **Data**: 2026-12-13

## Contexto

A [SPEC-004](../../specs/004-interactive-residential-editor/spec.md) é a primeira em que a pessoa altera a casa. O Geometry Core valida e mede, mas não edita, e aceita plantas válidas que ninguém pediu: na casa de referência, mover uma parede pode fazer a porta
do banheiro abrir para a lavanderia.

## Problema

Onde ficam as alterações, como impedir um resultado indesejado e como desfazer, sem repetir regra geométrica nem criar um solucionador de restrições?

## Alternativas consideradas

- **Editar e só validar**: aceita as trocas de ligação.
- **Solucionador de restrições**: proibido pela spec, e imprevisível para leigos.
- **Tudo em `apps/web`**: a fronteira só seria conferida na revisão.
- **Comandos com operação inversa**: uma inversa por operação, e o deslocamento muda muitas medidas e confirmações.

## Decisão

- Toda alteração gera um candidato inteiro. Ele passa pela validação do Geometry Core **e** pela comparação com o que a operação declarou. Uma falha rejeita tudo.
- O Geometry Core ganha, só por acréscimo, o deslocamento por regra fechada, a comparação das ligações das aberturas, as distâncias livres, as posições pendentes e a posição pelo canto.
- O deslocamento confere o retângulo que a parede varre. Um obstáculo nele recusa, e nada é ajustado para caber.
- `packages/editor` reúne casa, alterações e histórico, sem interface, cena ou navegador.
- O histórico guarda cópias do estado: até 100 passos e 16.777.216 caracteres.

## Justificativa

- Em 17.760 deslocamentos de prova, nenhuma troca de ligação passou pelas regras.
- Copiar 100 vezes o projeto no limite ocupa cerca de 20 MB, e restaura origem e confirmação sem código próprio.
- As próximas specs usam o mesmo caminho de alteração.

## Consequências

- O monorepo passa a ter três pacotes de produto.
- Configurações fora das regras são recusadas, mesmo quando haveria um resultado possível.
- Cada alteração geométrica refaz validação, análise e cena.
- A prévia do deslocamento usa o mesmo candidato, sem registrá-lo, e por isso não pode divergir do que aplicar faz.
- Em aparelhos sem WebGL, o módulo que gera a cena é baixado na primeira alteração geométrica. É uma exceção à [ADR-0002](0002-integracao-da-stack-3d.md), que continua valendo para o desenho.

## Riscos

- As regras podem recusar casos que a pessoa considera simples. O motivo é sempre dito.
- O projeto com 1.000 junções leva cerca de 0,5 s por alteração.
