# ADR-0011: Gravação local em IndexedDB

- **Identificador**: ADR-0011
- **Status**: Aceito
- **Data**: 2026-12-13

## Contexto

A [SPEC-004](../../specs/004-interactive-residential-editor/spec.md) grava a casa a cada alteração, sem backend nem conta. A Constitution indica IndexedDB e exige versão, validação na leitura, exclusão, exportação e importação.

## Problema

Como gravar sem perder dados em falhas, duas abas ou formatos danificados, e sem prometer o que o navegador não garante?

## Alternativas consideradas

- **`localStorage`**: bloqueia a página, é pequeno e não tem transação.
- **Biblioteca para IndexedDB**: dependência para três operações.
- **Só arquivo**: perde o trabalho de quem esquece de exportar.

## Decisão

- API nativa, um banco, um registro com número de revisão e o texto da ADR-0010.
- Cada gravação é uma transação que confere a revisão. Se outra aba gravou, nada é sobrescrito sem escolha.
- Uma gravação por vez, e só o estado mais novo espera.
- Todo dado lido é tratado como não confiável. Dado danificado nunca é apagado sozinho.
- Importar e restaurar gravam **antes** de trocar a casa. Se só a gravação falhar, a pessoa pode seguir sem salvar com uma segunda confirmação.

## Justificativa

- A transação dá tudo ou nada, inclusive ao fechar a página.
- O número de revisão não depende de relógio nem de aviso entre abas.

## Consequências

- O histórico não é gravado.
- Uma só casa por navegador.
- O dado não é cifrado, e a interface diz onde ele fica e como apagá-lo.

## Riscos

- O navegador pode apagar os dados. Exportar é a única cópia independente.
- O comportamento em navegação privada varia e precisa ser conferido em cada navegador.
