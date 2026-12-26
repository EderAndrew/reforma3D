# Contract: fixtures da SPEC-007

**Valores aprovados e congelados pelo responsável em 2026-12-26**, inclusive B10, B11, C9 e J13 a J23.

Valores **feitos à mão**, sem código do produto. **Nunca se muda um valor para combinar com o código.** Divergiu: refazer a conta à mão, registrar, corrigir o código ou pedir aprovação (regra da SPEC-006, G-09).

Salvo indicação: **Tinta A** = 10 m²/L por demão, 2 demãos, 10%, lata de 3,6 L, R$ 95,00. **Piso A** = caixa de 2,2 m², 10%, R$ 85,00. **Rodapé A** = peça de 2,40 m, 10%, R$ 20,00. **Argamassa A** = 5 kg/m², 10%, saco de 20 kg, R$ 30,00.

## Medidas da Casa F

Paredes com 2,70 m. Fonte: contrato de fixtures da SPEC-002.

| Trecho da sala              | Comprimento | Bruta     | Aberturas                                           | Líquida   |
| --------------------------- | ----------- | --------- | --------------------------------------------------- | --------- |
| `south:left`, dois pedaços  | 1,50 + 4,30 | 15,66     | porta 0,90 × 2,10 = 1,89; janela 2,00 × 1,20 = 2,40 | 11,37     |
| `west:left`                 | 3,80        | 10,26     | —                                                   | 10,26     |
| `middle:left`               | 3,80        | 10,26     | porta 0,80 × 2,10 = 1,68                            | 8,58      |
| `partition:left` e `:right` | 1,20 cada   | 3,24 cada | —                                                   | 3,24 cada |
| Ponta de `partition`        | 0,10        | 0,27      | —                                                   | 0,27      |
| **Sala**                    | **15,90**   | **42,93** | **5,97**                                            | **36,96** |

Cozinha: 10,50 m, bruta 28,35, aberturas 3,09, líquida 25,26. Pisos: 22,30 · 13,57 · 14,00 · 5,00 · 4,75 m².

## A — Pintura simples

| #   | Caso                                   | Conta                       | Esperado                              |
| --- | -------------------------------------- | --------------------------- | ------------------------------------- |
| A1  | 32 m², Tinta A                         | 6,4 L; 7,04 L; ÷ 3,6 = 1,96 | 2 latas; 7,2 L; sobra 0,16; R$ 190,00 |
| A2  | A1 com margem 0                        | 6,4 ÷ 3,6 = 1,78            | 2 latas; sobra 0,80                   |
| A3  | Cozinha, 1 demão                       | 2,526; 2,7786 ÷ 3,6 = 0,77  | 1 lata; sobra 0,8214; R$ 95,00        |
| A4  | 62,22 m², acabada, 35 m² por lata, 10% | 62,22 × 1,1 ÷ 35 = 1,96     | 2 latas; sem litros; demãos ignoradas |
| A5  | A4 por demão, 2 demãos                 | 3,91                        | 4 latas                               |
| A6  | Sem margem informada                   | —                           | Falta a margem; nada calculado        |

## B — Pintura com aberturas e lados

| #   | Caso                                                                                             | Base                                                      | Esperado                                                               |
| --- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------- | ---------------------------------------------------------------------- |
| B1  | Sala inteira                                                                                     | 36,96                                                     | 8,1312 L; 3 latas; sobra 2,6688; R$ 285,00                             |
| B2  | Só `south:left`                                                                                  | 11,37                                                     | 2,5014 L; 1 lata. Um item, com os dois pedaços                         |
| B3  | `middle:left` na sala                                                                            | 8,58                                                      | 1,8876 L; 1 lata. `middle:right` não entra                             |
| B4  | `middle:right` no quarto                                                                         | 7,77 = 9,45 − 1,68                                        | 1,7094 L; 1 lata                                                       |
| B5  | Divisória, os dois lados                                                                         | 3,24 × 2 + 0,27 = 6,75                                    | A ponta entra                                                          |
| B6  | Divisória, um lado                                                                               | 3,24                                                      | Ponta de 0,27 m² dita como não contada                                 |
| B7  | Divisória, tintas diferentes                                                                     | 3,24 e 3,24                                               | Ponta fora das duas                                                    |
| B8  | `south:right`, lado de fora                                                                      | 27,81 − 4,29 = 23,52                                      | 5,1744 L; 2 latas; no lugar "Lado de fora"                             |
| B9  | Divisória de 1,15 m seguida de limite virtual, dois ambientes, mesma tinta dos dois lados        | 3,105 + 0,135 em cada                                     | Cada metade da ponta no próprio ambiente                               |
| B10 | Sala em L (Fixture C da SPEC-002), 5,00 × 4,00 m sem um canto de 2,00 × 2,00 m, paredes a 2,70 m | perímetro 5 + 2 + 2 + 2 + 3 + 4 = 18,00 m; × 2,70 = 48,60 | 10,692 L; 3 latas; sobra 0,108; R$ 285,00                              |
| B11 | Sala de 4,00 × 5,00 m (Fixture A da SPEC-002), parede norte a 3,50 m e as outras a 2,70 m        | 4 × 2,70 + 4 × 3,50 + 2 × 5 × 2,70 = 51,80                | 11,396 L; 4 latas; sobra 3,004; R$ 380,00. Com todas a 2,70 m seriam 3 |

## C — Pisos e revestimentos

| #   | Caso                                                                                   | Conta                                        | Esperado                                                        |
| --- | -------------------------------------------------------------------------------------- | -------------------------------------------- | --------------------------------------------------------------- |
| C1  | 12 m²                                                                                  | 13,2 ÷ 2,2 = 6                               | 6 caixas; sobra 0; R$ 510,00                                    |
| C2  | Quarto                                                                                 | 15,4 ÷ 2,2 = 7                               | 7 caixas; R$ 595,00                                             |
| C3  | 3 m², caixa de 1,65                                                                    | 3,3 ÷ 1,65 = 2                               | 2 caixas                                                        |
| C4  | Sala e cozinha                                                                         | 35,87; 39,457 ÷ 2,2 = 17,94                  | 18 caixas; sobra 0,143; R$ 1.530,00                             |
| C5  | C4 com sofá e tapete                                                                   | —                                            | Igual a C4                                                      |
| C6  | `north:left` da cozinha (15,93): revestimento em 6 m², caixa de 1,5 m², 10%, e Tinta A | 6,6 ÷ 1,5 = 4,4; (15,93 − 6) × 0,22 = 2,1846 | 5 caixas; 1 lata                                                |
| C7  | C6 com o revestimento no trecho inteiro                                                | 17,523 ÷ 1,5 = 11,68; tinta 0                | 12 caixas; 0 latas                                              |
| C8  | C6 com 16 m² informados                                                                | 16 > 15,93                                   | Os dois sem cálculo naquele trecho                              |
| C9  | Piso na sala em L da B10                                                               | 5 × 4 − 2 × 2 = 16; 17,6 ÷ 2,2 = 8           | 8 caixas; sobra 0; R$ 680,00. Pelo retângulo de 20 m² seriam 10 |

## D — Rodapés e auxiliares

| #   | Caso                                        | Conta                                 | Esperado                       |
| --- | ------------------------------------------- | ------------------------------------- | ------------------------------ |
| D1  | Sala                                        | 15,90 − 0,90 − 0,80 = 14,20; 15,62    | 7 peças                        |
| D2  | Cozinha                                     | 10,50 − 0,90 = 9,60; 10,56            | 5 peças                        |
| D3  | Quarto                                      | 15,00 − 0,80 − 0,70 = 13,50; 14,85    | 7 peças; sobra 1,95; R$ 140,00 |
| D4  | Banheiro                                    | 9,00 − 0,70 = 8,30; 9,13              | 4 peças                        |
| D5  | Lavanderia                                  | 8,80 − 0,90 − 0,80 = 7,10; 7,81       | 4 peças                        |
| D6  | Os cinco juntos                             | 52,70; 57,97 ÷ 2,4 = 24,15            | 25 peças, e não 27             |
| D7  | Janela da sala com elevação 0               | 14,20 − 2,00 = 12,20                  | Desconta                       |
| D8  | `partition` com base a 0,10 m               | 14,20 − 1,20 × 2 − 0,10 = 11,70       | A parede não entra             |
| D9  | Argamassa A ligada ao piso do quarto        | 14 × 5 = 70; 77 ÷ 20 = 3,85           | 4 sacos; sobra 3; R$ 120,00    |
| D10 | Argamassa A em dois pisos, quarto e cozinha | 27,57 × 5 × 1,1 = 151,635 ÷ 20 = 7,58 | 8 sacos                        |

D8 é conferido só no cálculo do rodapé, com a parede de base elevada já aceita pelo Geometry Core.

## E — Consolidação e divisão

| #   | Caso                                                          | Esperado                                                         |
| --- | ------------------------------------------------------------- | ---------------------------------------------------------------- |
| E1  | Tinta A na sala e na cozinha                                  | 13,6884 L; 4 latas; sobra 0,7116; R$ 380,00 = 225,73 + 154,27    |
| E2  | Duas tintas iguais, cadastradas à parte, uma em cada ambiente | 3 + 2 latas, em duas linhas                                      |
| E3  | R$ 100,00 entre três ambientes com a mesma base               | 33,34 + 33,33 + 33,33, o centavo no primeiro por identidade      |
| E4  | 2 L e 1 L já com margem, lata de 3,6 L                        | 1 lata; 63,33 + 31,67                                            |
| E5  | Tinta A na sala e no lado de fora de `south`                  | 60,48 m²; 13,3056 L; 4 latas; 380 = 232,22 + 147,78              |
| E6  | C4 dividido                                                   | 1.530,00 = 951,18 + 578,82, com o centavo que faltava na cozinha |

**Memória do E6**: 153.000 centavos. Sala: 153.000 × 22,30 ÷ 35,87 = 95.118,48. Cozinha: 153.000 × 13,57 ÷ 35,87 = 57.881,52. Para baixo, somam 152.999. O centavo que falta vai para o maior resto, 0,52, da cozinha: 57.882.

## F — Objetos

| #   | Passo                                                               | Total conhecido                | Pendências     |
| --- | ------------------------------------------------------------------- | ------------------------------ | -------------- |
| F1  | Sofá na sala, sem preço                                             | Nenhum                         | 1              |
| F2  | R$ 2.500,00                                                         | 2.500,00                       | 0              |
| F3  | Duplicar                                                            | 5.000,00                       | 0              |
| F4  | Largura da cópia mudada                                             | 5.000,00, um "confira o preço" | 0              |
| F5  | Remover a cópia e inserir outro sofá, que recebe a mesma identidade | 2.500,00                       | 1              |
| F6  | "0" no novo                                                         | 2.500,00                       | 0              |
| F7  | "Não vou comprar" no primeiro                                       | 0,00                           | 0, 1 item fora |
| F8  | Levar o novo para fora da casa                                      | 0,00, em "Fora dos ambientes"  | 0              |

## G — Edição integrada

| #   | Passo sobre E1            | Esperado                                                                             |
| --- | ------------------------- | ------------------------------------------------------------------------------------ |
| G1  | Todas as paredes a 2,90 m | Sala 40,14, cozinha 27,36, soma 67,50; 14,85 L; 5 latas; R$ 475,00 = 282,47 + 192,53 |
| G2  | Desfazer, refazer         | E1, G1                                                                               |
| G3  | Preço para R$ 100,00      | R$ 400,00; projeto, análise, aparência e objetos são as mesmas referências           |
| G4  | Remover a Tinta A         | Saem o material e as 8 aplicações, em um passo                                       |

As 8 aplicações: 5 trechos na sala (`south`, `west`, `middle` e `partition` dos dois lados) e 3 na cozinha (`north`, `west` e `middle`). O quarto lado da cozinha é o limite virtual, que não é parede.

**Origem conferida**: a análise atual do Geometry Core dá sala 22,30 m² e cozinha 13,57 m² de área útil, e os mesmos 5 e 3 trechos, com as áreas líquidas da tabela do começo.

## H — Medidas

| #   | Caso                                          | Esperado                                                                     |
| --- | --------------------------------------------- | ---------------------------------------------------------------------------- |
| H1  | Fixture I (4,00 × 5,00; cota de 5,05), Piso A | 20 m²; 22 ÷ 2,2 = **10** caixas. Com a cota seriam 11. Aviso com 5,05 e 5,00 |
| H2  | Uma altura não revisada na sala               | Mesma quantidade, com aviso na tinta. O piso não ganha aviso por altura      |

## I — Persistência

Versões 1 e 2 dos testes atuais; versão 3 com E1 e F2, ida e volta igual byte a byte; inválidos do [contrato do arquivo](house-file-v3.md).

## J — Precisão

| #   | Caso                                                                   | Esperado                                                 |
| --- | ---------------------------------------------------------------------- | -------------------------------------------------------- |
| J1  | C2 com a base + 1 mm²                                                  | 7                                                        |
| J2  | C2 com a base + 2 mm²                                                  | 8                                                        |
| J3  | C2 com a base − 2 mm²                                                  | 7                                                        |
| J4  | Sala diagonal da SPEC-002, trechos em ordens diferentes                | Igual                                                    |
| J5  | 100 materiais × 100.000 × 99.999.999 + 200 × 99.999.999                | 1.000.019.989.999.800 centavos, exato                    |
| J6  | 100.001 embalagens                                                     | "Grande demais", sem número                              |
| J7  | "R$ 1.234,56" · "95,5" · "1.234" · "1,234.56" · "-1" · "1e3"           | 123456 · 9550 · ambíguo · recusado · recusado · recusado |
| J8  | Três bases de 1.333.333,333… mm², caixa de 2 m², margem 0              | 4 m² ÷ 2 = 2 caixas                                      |
| J9  | Rodapé de 4.800 mm, peça de 2,40 m, margem 0; + 0,001 mm; + 0,002 mm   | 2; 2; 3 peças                                            |
| J10 | Base de 1,2 × 10¹² mm², 1.000 m² por caixa, margem 0; + 1 mm²; + 2 mm² | 1.200; 1.200; 1.201 caixas                               |
| J11 | 100.000 m², caixa de 1 m², margem 0                                    | 100.000 caixas, ainda calculado                          |
| J12 | Base de 1 mm²; de 2 mm²                                                | 1; 1 embalagem                                           |
| J13 | E3 com a lista invertida, embaralhada e mostrada por nome              | Igual a E3                                               |
| J14 | R$ 100,01 entre um ambiente e o lado de fora, mesma base               | Ambiente 50,01; lado de fora 50,00                       |
| J15 | E1 aplicada por ambiente ou trecho a trecho, em qualquer ordem         | Igual a E1                                               |
| J16 | Dois ambientes com consumo zero, nas duas ordens                       | 0,00 e 0,00, sempre na ordem de identidade               |
| J17 | Preço por m²: R$ 39,90 × 2,2 m²                                        | 87,78 por caixa. As 7 caixas da C2 custam R$ 614,46      |
| J18 | R$ 45,55 × 1,65 m² = 75,1575                                           | 75,16                                                    |
| J19 | R$ 10,01 × 2,5 m² = 25,025, meio centavo exato                         | 25,03                                                    |
| J20 | R$ 0,00 por m²                                                         | 0,00, preço zero informado                               |
| J21 | R$ 0,01 × 0,01 m² = 0,0001; R$ 0,50 × 0,01 m² = 0,005                  | Recusado; 0,01                                           |
| J22 | R$ 454.545,45 × 2,2 m²; R$ 454.545,46 × 2,2 m²                         | 999.999,99; recusado, acima do limite                    |
| J23 | J17 salvo, e a caixa muda para 2,5 m²                                  | Continua 87,78                                           |

## M — Limites

Quantidades de fronteira e casas no limite: [limits.md](limits.md).

## K — Desempenho

| #   | Casa                                                                     | Meta, percentil 95 |
| --- | ------------------------------------------------------------------------ | ------------------ |
| K1  | Casa F com 200 objetos com preço, todos os trechos e pisos aplicados     | 16 ms              |
| K2  | Malha de 200 paredes, 100 materiais, revestimento e tinta em todo trecho | 50 ms              |
| K3  | Grade de 1.000 encontros, igual                                          | 50 ms              |

## L — Segurança

Lista de "Testes obrigatórios" do [contrato do arquivo](house-file-v3.md), nomes hostis das specs anteriores e nome "Total: R$ 0,00".

## Rastreabilidade dos grupos sem conta

| Grupo           | Requisitos                      | Critérios e casos                    | Contrato                        | PRs                 |
| --------------- | ------------------------------- | ------------------------------------ | ------------------------------- | ------------------- |
| I. Persistência | FR-150, FR-152, FR-160 a FR-165 | SC-013, SC-014; EC-48 a EC-52, EC-58 | [arquivo](house-file-v3.md)     | 2                   |
| K. Desempenho   | SEC-012                         | SC-015 a SC-018                      | [etapas](../delivery-stages.md) | 1 a 7               |
| L. Segurança    | SEC-001 a SEC-011               | SC-014; EC-55 a EC-57                | [arquivo](house-file-v3.md)     | 1 a 6, revisão no 7 |
| M. Limites      | SEC-002, SEC-006, SEC-012       | SC-014; EC-54, EC-58                 | [limites](limits.md)            | 1 e 2               |
