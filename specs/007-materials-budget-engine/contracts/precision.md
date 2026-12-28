# Contract: precisão e arredondamento

Base da ADR-0014. Detalha R-02 a R-04 e as regras UN-01 a UN-06 da [spec](../spec.md).

## Dois tipos de número

| Tipo                                               | Representação                                 | Quem produz        |
| -------------------------------------------------- | --------------------------------------------- | ------------------ |
| **Informado**: preço, rendimento, conteúdo, margem | Inteiro (centavos, mm², mL, g, mm, milésimos) | A pessoa           |
| **Medido**: áreas e comprimentos da casa           | Número com fração, em mm² ou mm               | Só o Geometry Core |

Uma parede diagonal ou uma medida quebrada dá uma área que **não é um número inteiro de mm²**. Ela é usada como veio: não é arredondada, gravada, corrigida nem recalculada. O orçamento só soma e converte. Não existe segunda fonte de medida: a base some quando a conta termina.

## Caminho de uma quantidade

| Passo | O que acontece                                                                                                                                                       | Arredonda?                                |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 1     | As bases do material são postas em ordem fixa (parede, lado, ambiente) e somadas                                                                                     | Não                                       |
| 2     | A base **total** é levada à grade de 0,001 mm² (ou 0,000001 mm), só para entrar na conta inteira: `Math.round(base × 1000)`, ao mais próximo, com a metade para cima | Sim, até 0,0005 mm², abaixo do resíduo    |
| 3     | O resíduo aceito é subtraído: 1 mm², ou 0,001 mm em rodapé (FR-062)                                                                                                  | Não                                       |
| 4     | Demãos, margem, rendimento e conteúdo entram como uma só fração, em `BigInt`                                                                                         | Não                                       |
| 5     | Uma única divisão para cima dá as embalagens, no mínimo 1 se a base é positiva                                                                                       | Sim, para cima: a regra do produto        |
| 6     | Custo = embalagens × centavos                                                                                                                                        | Não                                       |
| 7     | Divisão por ambiente: para baixo, e os centavos que faltam pelo maior resto, com o desempate abaixo                                                                  | Sim, e a soma é sempre o custo            |
| 8     | Consumo, necessário e sobra são calculados à parte, só para mostrar                                                                                                  | Só no texto (UN-04). Nunca voltam à conta |

Margem, consumo e litros **não** são arredondados no caminho. As embalagens nunca saem do valor mostrado.

**Por que existe o resíduo.** 14 m² podem chegar como 14.000.000,0000002 mm² depois de somados. Sem ele, 7 caixas exatas virariam 8. Um excesso real de até 1 mm², um quadrado de 1 mm, também é desprezado. Acima disso, conta.

## Antes do `BigInt`

A soma das bases é o único passo em número comum. No pior caso medido, o erro dela foi de 0,024 mm², e o da multiplicação por 1.000, no maior valor possível, é menor que 0,0001 mm². Juntos, ficam cerca de 40 vezes abaixo do resíduo de 1 mm². Nada mais é multiplicado ou dividido antes do `BigInt`.

## Divisão dos centavos e desempate

1. Peso de cada lugar: a base dele no material, na grade do passo 2, em `BigInt`.
2. Parte = `custo × peso ÷ soma dos pesos`, para baixo. O resto da divisão é guardado inteiro.
3. Cada centavo que falta vai para o maior resto. Restos são comparados como inteiros: iguais são iguais de fato.
4. **Empate**: a menor identidade do ambiente, comparada caractere a caractere pelo código (`<`), sem regra de idioma. O lado de fora vem por último.
5. Peso zero recebe zero e nunca ganha centavo.
6. A lista sai sempre nessa ordem de identidade, **também quando todo consumo é zero**.

Nome do ambiente, ordem de cadastro e ordem na tela não entram na conta. Categoria e total são somas de centavos já inteiros.

**Sondagem**: 20.000 divisões com muitos empates, embaralhadas. Nenhum centavo mudou. Em 59, todas com consumo zero, a lista saiu em outra ordem: por isso a regra 6. Com ela, zero diferenças.

## Consumo positivo e zero embalagens (A-11, aprovada em 2026-12-26)

- Base zero, depois da grade do passo 2: 0 embalagens. Base positiva: **ao menos 1**. O resíduo só evita uma embalagem **a mais**.
- **Por que "depois da grade"**: tirar o revestimento de um trecho pode deixar 0,000000002 mm² de ruído. Sem a grade, isso compraria uma lata para nada.
- As 298.455 combinações da sondagem, refeitas com a regra, não mudaram.

## Preço por m² (FR-076)

`centavos por m² × mm² da caixa ÷ 1.000.000`, em `BigInt`, com um só arredondamento: ao centavo mais próximo, meio centavo para cima. Os dois fatores já são inteiros, e nada é arredondado antes. O custo usa o preço da caixa já guardado, sem voltar ao preço por m². Por isso, o total pode diferir da conta da loja em até meio centavo por caixa.

## Limites da representação

| Valor                                               | Máximo                         | Folga até 2⁵³ (9,0 × 10¹⁵) |
| --------------------------------------------------- | ------------------------------ | -------------------------- |
| Base total: 200 paredes de 283 m × 10 m, dois lados | 1,13 × 10¹² mm²                | —                          |
| Base na grade do passo 2                            | 1,13 × 10¹⁵                    | 7 vezes                    |
| Custo de um material                                | 9.999.999.900.000 centavos     | 900 vezes                  |
| Total do orçamento                                  | 1.000.019.989.999.800 centavos | 9 vezes                    |

- Produtos intermediários passam de 2⁵³. Por isso `BigInt` nos passos 3 a 5 e 7.
- Base não finita, negativa ou fora do inteiro seguro: "não calculado", nunca um número truncado.
- Acima de 100.000 embalagens: "grande demais". O valor é comparado ainda em `BigInt`.

## Garantias, cada uma com teste

1. Embalagens iguais às da conta em frações exatas.
2. Da segunda embalagem em diante, uma a menos nunca cobre o necessário menos o resíduo. Consumo positivo nunca dá zero.
3. Mesma casa e mesma aplicação, em qualquer ordem: mesmo resultado, até o último dígito.
4. Categorias = lugares = total, em centavos. Se falhar, nenhum total aparece (EC-57).
5. Mais base, mais demãos ou mais margem nunca dão menos embalagens.

## Evidência da sondagem

Scripts descartáveis, fora do repositório. **Não são os testes da entrega**, que refazem estas contas.

| Sondagem                 | Método                                                                                                                                                                                                          | Resultado                                   |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Conta comum              | 24.276 combinações de área, margem e cobertura contra a fração exata                                                                                                                                            | 236 erradas, todas com uma embalagem a mais |
| Conta proposta, comuns   | **298.455** = 591 áreas (1 a 60 m², de 0,1 em 0,1) × 5 margens (0; 5; 10; 12,5; 15%) × 101 coberturas (0,5 a 3 m², de 0,025 em 0,025), com ruído de até ± 0,0008 mm² na base, contra a fração exata em `BigInt` | 0 erradas                                   |
| Conta proposta, extremos | 40.000 casos: tinta e piso, bases até 1,2 × 10¹² mm², somadas em até 900 pedaços, metade deles a até 10 mm² de um múltiplo exato, conferidos em Python com `Fraction`                                           | 0 erradas. Maior erro da soma: 0,024 mm²    |

**Limites da evidência**: a segunda sondagem só cobre a fórmula de piso e valores comuns, e o esperado foi calculado na mesma linguagem. A terceira cobre tinta, extremos e fronteiras, com outra linguagem. Rodapé e auxiliar não foram sondados: ficam para os testes do PR 6.
