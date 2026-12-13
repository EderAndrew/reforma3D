# Evidência: etapa 002.3

**Status**: parte 3a (T035 a T044) concluída, sem commit. A parte 3b (T045 a T053) não foi iniciada. Executado em 2026-12-12, com
Node.js 26.15.0 e pnpm 11.29.1, em macOS.

Os testes foram escritos antes e falharam por falta do schema e dos módulos. Ao final, o pacote tem **322 de 322** aprovados, 95
a mais que na etapa 002.2.

## Checkpoint 3a: Fixtures A a D

Valores do FR-130 da spec, feitos à mão antes do código. Nenhum foi alterado.

| Fixture | Ambiente  | Área     | Perímetro | Resultado |
| ------- | --------- | -------- | --------- | --------- |
| A       | `room`    | 20,00 m² | 18,00 m   | Igual     |
| B       | `larger`  | 12,00 m² | 14,00 m   | Igual     |
| B       | `smaller` | 10,00 m² | 13,00 m   | Igual     |
| C       | `room`    | 16,00 m² | 18,00 m   | Igual     |
| D       | `room`    | 24,00 m² | 20,00 m   | Igual     |

- Os mesmos valores com paredes, ambientes e faces em outra ordem, e com cada parede invertida por `reverseWall`.
- Na B, `shared` existe uma vez. `left` dá para `larger` e `right` para `smaller`, com 4.000 mm cada. O lado interno da parede
  sul tem 3.000 mm em um ambiente e 2.500 mm no outro.
- Na B, a soma dos trechos é igual ao perímetro de cada ambiente (FR-081).

## Verificação além dos testes

- **Busca por ambiguidade**: 216.014 plantas válidas sorteadas, de 4 a 12 paredes, com 262.530 espaços fechados. Declarar todas as
  faces de cada um sempre deu um ambiente válido ou `room.degenerate`. Nenhuma planta teve dois contornos com as mesmas faces.
  Por isso, `room.boundary_ambiguous` é testado com geometria montada à mão.
- **Regras quebradas de propósito**: 26 na primeira rodada, e quatro escaparam. Uma condição redundante foi retirada, e três testes
  foram acrescentados. Depois `rooms.ts` foi reorganizado, e 19 quebras na versão final foram todas percebidas.
- **Tempo, exploratório** (não é promessa, SEC-008): 63 paredes, 992 junções e 50 ambientes em cerca de 48 ms. Com 50 ambientes de
  quase 120 faces erradas cada, 252 ms.

## Decisões tomadas na implementação

- **Aberto ou com diferença**: a R-06 não dizia como separar os dois casos. A regra está escrita nela.
- **Espaço sem ambiente**: um trecho pode dar para um ambiente, para o exterior ou para um espaço fechado não declarado. Chamar
  este último de exterior seria falso.
- **Erro de espessura ou comprimento** em uma parede deixa todos os ambientes sem medida, e não só os vizinhos. É a opção
  segura até a T094, que trata rascunhos.

## Limitação conhecida

Uma parede isolada dentro de um ambiente ainda não é recusada, e a área não a desconta. Isso é da T052. Até lá, `analyzeProject`
**não** está em `exports`, e nada no produto o usa.

## Comandos da raiz

`format:check`, `lint`, `check-types`, `test` (322 no pacote e 69 em `web`), `build`, `licenses:check` e `run audit` aprovados, sem
vulnerabilidades conhecidas. `test:e2e`: 38 de 38, sem alteração nos testes. `apps/`, `turbo.json`, a CI e as dependências não
mudaram.

**Não executado**: a CI, porque ainda não há commit.
