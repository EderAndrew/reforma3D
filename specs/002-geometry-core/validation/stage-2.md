# Evidência: etapa 002.2

**Status**: T023 a T034 concluídas, sem commit. Executado em 2026-12-12, com Node.js 26.15.0 e pnpm 11.29.1, em macOS.

Os testes foram escritos antes e falharam por falta dos módulos. Ao final, o pacote tem **227 de 227** aprovados, 99 a mais
que na etapa 002.1.

## Comprimentos conferidos por tipo de junção (FR-171)

Contas feitas à mão, em milímetros. `a` tem 200 de espessura e `b` tem 100, salvo indicação.

| Encontro                                | Conta                                                 | Esperado e obtido                         |
| --------------------------------------- | ----------------------------------------------------- | ----------------------------------------- |
| L, eixos de 1.000                       | Cada face perde ou ganha metade da espessura da outra | `a`: 950 e 1.050. `b`: 900 e 1.100        |
| T no meio de `a`, de 2.000              | 1.000 − 50 de cada lado do encontro                   | `a`: 950 + 950 de um lado, 2.000 do outro |
| Cruz                                    | Como no T, dos dois lados                             | `a`: 950 + 950. `b`: 900 + 900            |
| Cruz feita com quatro paredes           | A mesma geometria                                     | Iguais aos da cruz                        |
| Continuação, as duas com 150            | Sem canto                                             | 1.000 e 2.000                             |
| Degrau, de 200 para 100                 | (200 − 100) ÷ 2 de cada lado                          | Sobras de 50 e 50 na parede mais grossa   |
| Parede isolada                          | Duas faces e duas pontas                              | 1.000, 1.000, 100 e 100                   |
| Ângulo de 90°, 45°, 15° e 135°, com 100 | Recuo de 50 ÷ tan(ângulo ÷ 2)                         | 50, 120,71, 379,79 e 20,71                |
| Fixture A, 4,00 × 5,00 m, com 150       | Por dentro, a medida interna. Por fora, 300 a mais    | 4.000 e 5.000. 4.300 e 5.300              |

As Fixtures A a D têm as áreas e os perímetros da spec, pelo contorno das faces. Uma conferência avulsa com as paredes da
Fixture F deu os valores do contrato: quarto 14,00 m² e 15,00 m, banheiro 5,00 e 9,00, lavanderia 4,75 e 8,80, e sala com
cozinha 35,87 m².

## Verificação independente

Um programa avulso sorteou 60.000 plantas de 2 a 6 paredes. Em cada planta aceita, pontos sorteados precisavam estar livres
ou em um só corpo, comparados com retângulos calculados sem usar os contornos.

- **22.243 aceitas**: nenhum ponto em dois corpos.
- Duas tiveram um ponto que o retângulo considera parede, e o contorno, não. São cantos agudos entre espessuras muito
  diferentes, em que a esquadria corta a quina da parede grossa dentro do limite de 4 espessuras da R-05.
- Em outra amostra, de 6.000, todas as recusas sem sobreposição visível vinham de face consumida, que a R-05 manda recusar.

Uma versão menor está em `contours.properties.test.ts`, com semente fixa.

## Erros encontrados e corrigidos durante a etapa

| Erro                                                                           | Como apareceu               |
| ------------------------------------------------------------------------------ | --------------------------- |
| 200 paredes quase no mesmo ponto ocupavam o processador por minutos (SEC-003)  | Medição de pior caso        |
| Inverter uma parede horizontal mudava o erro informado, por causa de −0        | Teste por propriedades      |
| Pontas a até 1 mm do eixo, em lados opostos, não geravam `junction.ambiguous`  | Regra quebrada de propósito |
| Uma continuação quase reta, com 1 mm de diferença, deslocava o canto em 364 mm | Regra quebrada de propósito |

## Regras quebradas de propósito

Foram 18 na rodada final, e os testes perceberam 17. A que escapa troca `Object.hasOwn` por `in` na montagem de um erro. É só
defesa: nenhum campo do schema tem nome herdado. Na primeira rodada, sete haviam escapado. Os testes foram reforçados, e uma
regra redundante foi retirada.

## Medição exploratória

Uma execução por caso, em uma só máquina. Não é promessa de desempenho (SEC-008).

| Caso                                        | Tempo  |
| ------------------------------------------- | ------ |
| 65 paredes com 1.000 junções, o máximo      | 32 ms  |
| 200 paredes com cruzamentos acima do limite | 18 ms  |
| 200 paredes a até 0,4 mm do mesmo ponto     | 282 ms |

## Decisões tomadas na implementação

- `MIN_JUNCTION_ANGLE_RAD` e `MAX_CORNER_DISTANCE_RATIO` viraram constantes, com os valores que já estavam na R-05.
- Cada par de paredes tem só um erro, e a continuação quase reta tem regra própria. As duas estão na R-05.
- `geometry/conflicts.ts` não estava no plano. Reúne os erros entre paredes, usados por `junctions.ts` e `contours.ts`.
- O cálculo das paredes ainda não é público. O contrato o prevê em `/analysis`, a partir da etapa 002.3.

## Comandos da raiz

`format:check`, `lint`, `check-types`, `test` (227 no pacote e 69 em `web`), `build`, `licenses:check` e `run audit` aprovados, sem
vulnerabilidades conhecidas. `test:e2e`: 38 de 38, sem alteração nos testes. `apps/`, `turbo.json`, a CI e as dependências
não mudaram.

**Não executado**: a CI, porque ainda não há commit.
