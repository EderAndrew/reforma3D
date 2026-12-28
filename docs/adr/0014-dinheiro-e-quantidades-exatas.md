# ADR-0014: Dinheiro e quantidades em inteiros, com conta exata

- **Identificador**: ADR-0014
- **Status**: Aceito (pelo responsável em 2026-12-26, com o plano da SPEC-007)
- **Data**: 2026-12-26

## Contexto

A [SPEC-007](../../specs/007-materials-budget-engine/spec.md) calcula quantas embalagens comprar e quanto custam. A Constitution (Princípio III) proíbe dinheiro em ponto flutuante e pede a escolha em ADR. As medidas da casa vêm do Geometry Core em milímetros fracionários ([ADR-0004](0004-coordenadas-unidade-e-precisao.md)), e uma parede diagonal dá área que não é inteira.

## Problema

Como guardar o que a pessoa digita, e como converter área medida em embalagens e centavos sem comprar a mais por causa de resíduo de conta?

## Alternativas consideradas

- **Ponto flutuante**: em 24.276 combinações, a conta comum errou 236, sempre com uma embalagem a mais.
- **Biblioteca decimal**: resolve o mesmo com dependência nova, texto decimal no arquivo e regra de forma canônica.
- **Arredondar o quociente a N casas**: conforme N, esconde diferenças reais ou não esconde o ruído.
- **Frações de ponta a ponta**: as áreas diagonais são irracionais, e o ruído já vem do Geometry Core.

## Decisão

1. **O que se digita é inteiro**: centavos, mm², mililitros, gramas, milímetros e milésimos.
2. **O que se mede não é gravado nem arredondado**: áreas e comprimentos vêm da análise e só são somados.
3. A **base total** de um material, em ordem fixa, vai para uma grade de 0,001 mm² (ou 0,000001 mm), ao mais próximo, com a metade para cima.
4. O resíduo aceito (1 mm², ou 0,001 mm em rodapé) é subtraído, e as embalagens saem de **uma só divisão para cima em `BigInt`**.
5. **Consumo positivo pede ao menos 1 embalagem**; zero, medido depois da grade, pede nenhuma. O resíduo só evita uma embalagem a mais.
6. O custo é embalagens × centavos. A divisão por lugar é pelo **maior resto**, com empate pela menor identidade do ambiente e o lado de fora por último.
7. Preço informado por m² vira preço da caixa com um só arredondamento, ao centavo, metade para cima. Só o preço da caixa é guardado.
8. Totais cabem em inteiro seguro: os limites do formato os deixam ao menos 9 vezes abaixo de 2⁵³.

Detalhes e limites numéricos em [precision.md](../../specs/007-materials-budget-engine/contracts/precision.md).

## Justificativa

Os dois pontos onde o erro aparece são a divisão para cima e a divisão dos centavos. Fazê-los em inteiro resolve sem dependência e sem mudar o que o Geometry Core entrega.

## Consequências

- Um excesso real de até 1 mm² é desprezado quando já há embalagem.
- A conversão de preço por m² pode diferir da conta da loja em até meio centavo por caixa.
- O arquivo guarda só inteiros, e a mesma casa dá o mesmo texto.
- Moeda única (BRL). Outra moeda pediria outra decisão.

## Condições de revisão

Outra moeda, preço com mais de duas casas, ou uma necessidade medida que `BigInt` não atenda.
