# ADR-0013: Análise espacial derivada, com certeza separada de gravidade

- **Identificador**: ADR-0013
- **Status**: Aceito (pelo responsável em 2026-12-22, com o plano da SPEC-006)
- **Data**: 2026-12-22

## Contexto

A SPEC-005 deixou a pessoa pôr qualquer objeto em qualquer lugar, dentro dos limites técnicos. A [SPEC-006](../../specs/006-spatial-validation/spec.md) passa a dizer quais objetos ocupam o mesmo espaço, atravessam paredes, ocupam vãos ou saem da casa. O desenho dos objetos é simplificado, e parte das medidas pode ser padrão do catálogo ou não revisada.

## Problema

Onde ficam essas regras, com que precisão elas concluem e o que um resultado pode fazer com a casa, sem apresentar como certo o que é só possível e sem tirar a liberdade de posicionamento?

## Alternativas consideradas

- **Dentro de `@repo/editor`**: dá ao editor uma segunda responsabilidade.
- **Dentro de `apps/web`**: perde a barreira que impede React e navegador nas regras.
- **No Geometry Core**: ele passaria a conhecer móveis.
- **Só os volumes externos**: acusaria toda cadeira sob uma mesa.
- **Reusar a tolerância de coincidência do Geometry Core**: ela responde a outra pergunta, sobre pontos de uma planta.
- **Gravar os resultados com a casa**: eles poderiam divergir dela, e consultar passaria a gravar.

## Decisão

1. **Pacote próprio**, `@repo/spatial-validation`, só com funções puras. Lê os contratos públicos do Geometry Core e da mobília, e nenhum dos dois muda.
2. **Duas etapas**: primeiro os volumes girados, depois as mesmas partes que geram o desenho. Uma caixa alinhada aos eixos só descarta candidatos.
3. **Uma tolerância própria de 1 mm** (`SPATIAL_TOLERANCE_MM`), única para objetos, paredes, vãos e limites. Uma sobreposição de até 1 mm é contato.
4. **Certeza e gravidade são campos separados.** O que não pôde ser concluído é `possible`, e nunca tem gravidade de conflito.
5. **O resultado é derivado.** Não recusa operação, não muda a casa, não entra no histórico e não é gravado nem exportado. A análise é sempre refeita por inteiro.

## Justificativa

O isolamento permite testar as regras sem tela e por propriedades. As partes do desenho já existem em `shapeOf`, e usá-las evita uma segunda descrição da forma. Separar certeza de gravidade impede que uma dúvida pareça um erro da pessoa.

## Consequências

- Uma falha num elemento deixa a análise "incompleta", e a tela não pode dizer que não há conflitos.
- A conclusão vale para o desenho e para as medidas da casa, e não para o produto real.
- Uma forma nova no catálogo passa a ser analisada sem mudança aqui, desde que use caixas e prismas elípticos.
- O custo cresce com o quadrado da quantidade de objetos, com o teto de 200 da SPEC-005. As metas e as medições ficam na SPEC-006.

## Impactos

`packages/spatial-validation`, `packages/config/eslint/spatial-validation.js` e, a partir da etapa 006.1, `apps/web/features/house-viewer`.
