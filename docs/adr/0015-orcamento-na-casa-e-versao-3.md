# ADR-0015: Orçamento como quarta parte da casa, e arquivo na versão 3

- **Identificador**: ADR-0015
- **Status**: Aceito (pelo responsável em 2026-12-26, com o plano da SPEC-007)
- **Data**: 2026-12-26

## Contexto

A [SPEC-007](../../specs/007-materials-budget-engine/spec.md) pede que materiais, aplicações, ligações e preços sejam guardados com a casa, entrem no histórico e viajem no arquivo. A casa tinha três partes (projeto, aparência e objetos), e o arquivo estava na versão 2 ([ADR-0012](0012-arquivo-da-casa-versao-2-com-objetos.md)).

## Problema

Onde guardar o que a pessoa informa sobre o orçamento, sem perder histórico nem gravação, sem refazer a análise da casa a cada preço e sem deixar que o tamanho novo do arquivo impeça a gravação?

## Alternativas consideradas

- **Estado só da tela**: perde histórico e gravação.
- **Registro à parte no navegador**: pode divergir da casa, e o arquivo exportado não o levaria.
- **Preço dentro de cada objeto**: cada preço refaria a análise espacial e mudaria um formato fechado.
- **Baixar os limites até todo arquivo caber**: não resolve. O tamanho vem das identidades, que são da SPEC-002, e só as cores já podiam passar do máximo.

## Decisão

1. `House` ganha `budget`, ao lado do projeto, da aparência e dos objetos. Preços de objetos ficam em `budget.objectPrices`, pela identidade do objeto.
2. Só o que a pessoa informa é guardado. Quantidades, custos e pendências são derivados.
3. O histórico ganha mais uma parte na cópia de estado, sem mecanismo novo.
4. As operações do orçamento não validam, não analisam nem refazem as outras partes: são a mesma referência antes e depois.
5. O arquivo passa à **versão 3**, com `budget` obrigatório. As versões 1 e 2 são lidas com orçamento vazio, em memória: abrir ou consultar não grava nada.
6. **A-10**: uma operação do orçamento é aceita se o texto novo cabe no máximo, ou se é menor que o atual. Senão, é recusada inteira. Desfazer e refazer nunca são recusados.

## Justificativa

A casa continua sendo a única fonte, e o que já existe (histórico, gravação, exportação) passa a valer para o orçamento sem caminho próprio. A A-10 impede que o orçamento leve a casa a um tamanho que não se grava, sem travar quem já passou do máximo e está reduzindo.

## Consequências

- Um app anterior responde `unsupported-version` à versão 3 e oferece baixar e apagar: nada some sem escolha.
- A primeira alteração confirmada numa casa antiga a grava inteira na versão 3.
- O editor importa `@repo/materials-budget/budget` e `/limits`. O cálculo continua proibido para ele.
- A limitação herdada continua: edições da casa, dos móveis e das cores não são recusadas por tamanho.

## Condições de revisão

Casas reais que se aproximem do máximo de texto, ou uma parte nova que precise ser gravada fora do registro único.
