# Contract: limites e pior projeto

Aprovados em 2026-12-26: 3.000 aplicações (antes 5.000, P-21) e 200 ligações. Os limites anteriores não mudam.

## Justificativa

- **200 ligações**: com o máximo de 100 materiais, 2 auxiliares (argamassa e rejunte) ligados aos outros 98 dão 196.
- **3.000 aplicações**: cada lado de parede voltado para um lugar aceita 2 (tinta e revestimento), e cada ambiente, 2 (piso e rodapé). Uma casa com 200 paredes e 50 ambientes, montada para a medição, tem 400 lados e chega a **900**. Os 3.000 dão mais de 3 vezes isso.
- **Não é prova de máximo**: uma parede longa pode dar para vários ambientes. Se uma casa real passar de 3.000, a aplicação é recusada com explicação.

> **Correção.** O plano dizia "cerca de 1.000" para a malha de 200 paredes do benchmark, contando 450 lados. Desses, só 188 dão para um ambiente ou para fora. O número certo é **476**.

## Memória de cálculo do arquivo

Máximo do texto: 2.097.152 caracteres.

**Casa real no limite**, montada e aceita por `openHouse`: 200 paredes, 200 portas, 50 ambientes, 300 cotas, 200 móveis, nomes de 100 caracteres, medidas com muitas casas, 450 cores. O orçamento tem o formato proposto: 100 materiais, 900 aplicações, 200 ligações, 200 preços.

| Identidades das paredes e ambientes   | Casa hoje | Orçamento | Total     | Do máximo |
| ------------------------------------- | --------- | --------- | --------- | --------- |
| Curtas, como as do app                | 336.383   | 166.770   | 503.163   | 24%       |
| 64 letras                             | 493.809   | 260.542   | 754.361   | 36%       |
| 64 aspas (2 caracteres cada, no JSON) | 683.966   | 387.964   | 1.071.940 | 51%       |
| 64 caracteres de controle (6 cada)    | 1.319.094 | 747.652   | 2.066.756 | 99%       |

**Todos os limites cheios ao mesmo tempo, só pela contagem** (5.000 cores e 3.000 aplicações, mesmo sem uma casa que os alcance). Conta feita sobre a malha do benchmark, **sem** as 300 cotas:

| Identidades    | Só as 5.000 cores, sem orçamento | Com 3.000 aplicações | Do máximo                       |
| -------------- | -------------------------------- | -------------------- | ------------------------------- |
| Curtas         | 573.027                          | 966.961              | 46%                             |
| 64 letras      | 1.209.592                        | 1.959.434            | 93%; com as cotas, cerca de 98% |
| 64 aspas       | 1.908.248                        | 3.060.090            | 146%                            |
| 64 de controle | 4.577.372                        | 7.187.214            | 343%                            |

**Conclusão**

- Com identidades curtas, como as do app, cabe com folga: 24% na casa montada e 46%, sem as cotas, com todas as contagens cheias.
- **Os limites de contagem, sozinhos, não garantem a gravação** de um arquivo feito à mão com identidades de aspas ou controle. Isso já era verdade antes desta spec: só as 5.000 cores com controle passam do dobro do máximo.
- Baixar os limites não resolve: a causa é o tamanho das identidades, que são da SPEC-002. Daí a **A-10**.

## A-10 — Proteção da gravação (aprovada em 2026-12-26, com refinamento)

Uma só regra, depois das outras conferências de uma operação `budget-*`:

> **Aceita se o texto novo cabe no máximo, ou se é menor que o atual. Senão, recusa inteira** (`house-too-large`).

**Tamanho**: `text.length` do texto que seria gravado, já com os escapes do JSON, na mesma unidade de `MAX_HOUSE_CHARACTERS`. Quem monta o texto é a mesma função de `writeHouse`, interna ao editor. O texto atual só é montado quando o novo não cabe.

| Casa antes         | Operação de orçamento            | Resultado                                                    |
| ------------------ | -------------------------------- | ------------------------------------------------------------ |
| Cabe               | O resultado cabe                 | Aceita                                                       |
| Cabe               | O resultado não cabe             | Recusada                                                     |
| Já acima do máximo | Diminui, mas ainda não cabe      | Aceita, com um passo no histórico. A gravação segue suspensa |
| Já acima do máximo | Diminui e passa a caber          | Aceita, e a casa é gravada sozinha                           |
| Já acima do máximo | Aumenta ou fica do mesmo tamanho | Recusada                                                     |

**Recusa**: mesma casa, mesmo histórico, inclusive o que havia para refazer, e nenhuma tentativa de gravação. Textos:

- Cabia: "O projeto ficaria grande demais para ser salvo. Nada foi alterado."
- Já não cabia: "O projeto está grande demais para ser salvo. Nada foi alterado. Desfaça mudanças ou remova itens."

**Enquanto estiver acima do máximo**

- A situação é "Não foi possível salvar", que já existe, já é anunciada e nunca vira "Salvo". Junto dela, a causa: "O projeto está grande demais. Desfaça mudanças ou remova itens para voltar a salvar."
- A última versão gravada fica intacta: a fila nem chega a escrever. A casa atual fica inteira na memória.
- Exportar é recusado, como hoje. **Fechar a página perde o que não foi gravado**, e o texto acima é o aviso.

**Desfazer e refazer nunca são recusados**: só voltam a estados que já existiram. Se o estado cabe, é gravado. Se não cabe, a situação volta a ser a de cima. Desfazer uma redução pode, então, voltar a um estado acima do máximo, sem perda.

**Limitação herdada (SPECs 004 e 005)**: edições da casa, dos móveis e das cores não são recusadas por tamanho e podem passar do máximo. Isso inclui duplicar um móvel com preço e a marca "a conferir", que são operações do móvel. A A-10 não muda isso.

**Custo**: escrever a casa no limite, ainda sem orçamento, levou até 3 ms na sondagem. Com orçamento, e com os dois textos no pior caso, é medido no PR 2 e, na tela, nos PRs 3 e 7.

## Impactos

| Onde                | Impacto                                                                                                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Armazenamento local | Um só registro, com o mesmo máximo de texto. Uma casa no limite passa de cerca de 336 mil para 503 mil caracteres. Sem espaço, vale o aviso que já existe                                         |
| Exportação          | Mesmo texto. Recusa `too-large` como hoje                                                                                                                                                         |
| Importação          | Contagens conferidas antes do resto. Ler a casa no limite leva hoje cerca de 59 ms, quase tudo na validação da geometria; o acréscimo é medido no PR 2                                            |
| Tamanho em bytes    | O arquivo aceita 4.194.304 bytes. A casa no limite com ideogramas tem 1.389.509. Um texto no máximo só com ideogramas passaria disso e não seria reimportado: já é assim hoje, e não muda aqui    |
| Histórico           | Cada passo de orçamento guarda uma cópia dele. No limite de 16.777.216 caracteres cabem os 100 passos com identidades curtas, 64 com 64 letras e 22 com controle. Saem os mais antigos, como hoje |

## Ao atingir um limite

| Situação                                        | Resultado                                                                              |
| ----------------------------------------------- | -------------------------------------------------------------------------------------- |
| Operação passaria de 3.000 ou de 200            | Recusada inteira (`too-many-applications`, `too-many-links`). Nenhuma parte é aplicada |
| Aplicar a várias paredes, e só algumas caberiam | Recusada inteira                                                                       |
| Trocar uma aplicação no limite                  | Aceita: a quantidade não cresce                                                        |
| Arquivo acima do limite                         | Recusado inteiro. A casa atual não muda                                                |

Nada é descartado em silêncio.

## Testes

| Quantidade                      | Onde                                                                                                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2.999, 3.000 e 3.001 aplicações | `checkBudget`, com referências de teste: não conheço casa válida que chegue a tantos lados                                                                                                |
| Recusa inteira na operação      | Editor, com uma casa real e um limite reduzido. É a mesma função da produção, que recebe os limites como parâmetro interno, com os reais por padrão. Não há segunda conferência           |
| 199, 200 e 201 ligações         | `checkBudget` e a operação real, com 100 materiais                                                                                                                                        |
| As quatro casas no limite       | Ida e volta pela versão 3 e tamanho conferido                                                                                                                                             |
| A-10, linha a linha             | As cinco situações da tabela, com escapes (aspas, controle e ideogramas), recusa sem passo nem gravação, desfazer e refazer nos dois sentidos, e recuperação em vários passos até "Salvo" |
