# ADR-0006: Schema versionado, rascunhos e cotas

- **Identificador**: ADR-0006
- **Status**: Aceito
- **Data**: 2026-12-12

## Contexto

A [SPEC-002](../../specs/002-geometry-core/spec.md) precisa gravar projetos válidos e também trabalhos incompletos, sem
que um seja confundido com o outro. Medidas lidas na planta podem divergir do desenho e precisam ser preservadas.

## Problema

Como versionar os dados, representar o que falta e guardar medidas declaradas sem criar uma segunda geometria?

## Alternativas consideradas

- **Schemas separados para projeto e rascunho**: campos duplicados, que podem divergir.
- **Campos ausentes para o desconhecido**: confunde esquecimento com desconhecimento.
- **Versão semântica**: sugere compatibilidade parcial, que não existe.
- **Cota entre pontos quaisquer**: não identifica a superfície medida.

## Decisão

- `schemaVersion: 1`, inteiro, conferido primeiro. Sem migrações enquanto houver uma versão.
- Uma só forma, com `kind: "project"` ou `"draft"`. A marca não prova validade: leitura e gravação sempre validam.
- Cada medida de entrada, e cada ponto, tem valor, origem e confirmação. Desconhecido é `null` e só existe no rascunho.
- Identificador repetido ou campo inesperado reprova a operação inteira, também no rascunho.
- A cota liga **duas faces paralelas do mesmo ambiente**. Divergência e conflito começam acima de 1 cm e não invalidam a
  geometria.

## Justificativa

- Projeto e rascunho evoluem juntos, sem duplicação.
- Validar de novo custa pouco e elimina a confiança em uma marca falsificável.
- A cota registra o que foi medido, sem alimentar cálculos.

## Consequências

- O JSON é mais longo, porque cada medida traz origem e confirmação.
- Mudanças de leitura ou significado criam uma versão nova.
- A persistência local e a IA futuras usam o rascunho para dados incompletos.

## Riscos

- `JSON.parse` descarta chaves repetidas sem avisar. Aceito e documentado.
- Só há um tipo de cota. O comprimento de uma divisória ainda não pode ser declarado.
