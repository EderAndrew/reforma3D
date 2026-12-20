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
- A revisão nunca se repete: a maior já usada fica numa chave à parte, que apagar a casa não remove (emenda de 2026-12-19, achado P01).
- Uma gravação por vez, e só o estado mais novo espera.
- Todo dado lido é tratado como não confiável. Dado danificado nunca é apagado sozinho.
- Importar e restaurar gravam **antes** de trocar a casa. Se só a gravação falhar, a pessoa pode seguir sem salvar com uma segunda confirmação.

## Justificativa

- A transação dá tudo ou nada, inclusive ao fechar a página.
- O número de revisão não depende de relógio nem de aviso entre abas.
- Se a revisão recomeçasse depois de apagar, uma aba antiga poderia reencontrar o seu número e gravar por cima de uma casa nova (P01).

## Consequências

- O histórico não é gravado.
- Uma só casa por navegador.
- O dado não é cifrado, e a interface diz onde ele fica e como apagá-lo.

## Riscos

- O navegador pode apagar os dados. Exportar é a única cópia independente.
- Se o navegador apagar tudo, contador incluído, as revisões recomeçam, e uma aba aberta desde antes pode gravar por cima de uma casa criada depois. Fica aceito: depende de a pessoa limpar os dados com abas abertas.
- Apagar não confere a revisão: uma aba antiga pode apagar uma casa criada em outra aba. Fica aceito por decisão do responsável em 2026-12-19, porque apagar é sempre uma escolha confirmada da pessoa.
- O comportamento em navegação privada varia e precisa ser conferido em cada navegador.
