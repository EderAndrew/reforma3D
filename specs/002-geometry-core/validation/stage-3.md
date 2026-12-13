# Evidência: etapa 002.3

**Status**: partes 3a (T035 a T044, commit `0c69ddd`) e 3b (T045 a T053, commit `8d0b0c7`) concluídas. Executado em 2026-12-12, com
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

## Comandos da raiz (parte 3a)

`format:check`, `lint`, `check-types`, `test` (322 no pacote e 69 em `web`), `build`, `licenses:check` e `run audit` aprovados, sem
vulnerabilidades conhecidas. `test:e2e`: 38 de 38, sem alteração nos testes. `apps/`, `turbo.json`, a CI e as dependências não
mudaram.

**Não executado**: a CI, porque a branch ainda não foi enviada.

## Parte 3b: limites virtuais e divisórias

Executada em 2026-12-12, com Node.js 26.15.0 e pnpm 11.29.1. Os testes de T047 a T049 foram escritos antes do código e falharam
por falta dos módulos (63 falhas). Ao final, o pacote tem **408 de 408** aprovados, 86 a mais que na parte 3a.

### Checkpoint 3b: Fixtures H e J

Valores do FR-130 da spec, feitos à mão antes do código. Nenhum foi alterado.

| Fixture | Ambiente  | Área     | Perímetro | Com parede | Virtual | Resultado |
| ------- | --------- | -------- | --------- | ---------- | ------- | --------- |
| H       | `living`  | 14,00 m² | 15,00 m   | 11,00 m    | 4,00 m  | Igual     |
| H       | `kitchen` | 10,00 m² | 13,00 m   | 9,00 m     | 4,00 m  | Igual     |
| J       | `room`    | 19,80 m² | 22,00 m   | 22,00 m    | 0       | Igual     |

- H: o limite mede 4,00 m e não gera trecho de parede. A soma dos trechos de cada ambiente é o perímetro com parede. O lado de dentro
  da parede sul tem 3.500 mm na sala e 2.500 mm na cozinha. Os mesmos valores com paredes, ambientes e limites em outra ordem e
  sentido, e com cada parede invertida.
- J: as duas faces da divisória têm 2.000 mm cada, e a ponta livre, 100 mm, todas ligadas ao ambiente.
- Tabela do protótipo em `research.md`: EC-50 alinhado (9,90 m², 13,00 m, 2,00 m virtuais de cada lado) e perpendicular (4,90 e
  14,90 m², 8,90 e 18,00 m, 2,45 m virtuais) iguais. O perpendicular também com a ponta deslocada 0,5 mm para cada lado.
- Os casos novos têm as contas nos comentários dos testes: divisória em L (EC-49), quase encostando (EC-51), encostando nas duas
  paredes (EC-52), limites encadeados, em T, paralelos, em diagonal e saindo do mesmo ponto da ponta.

### Verificação além dos testes

- **Propriedades**: um retângulo de tamanho, espessura, giro e deslocamento sorteados, dividido por até quatro limites. Cada parte
  tem a área e os perímetros do seu retângulo, e a soma é o todo (FR-142). Inverter paredes e limites e mudar a ordem não muda
  nada. 500 casos por propriedade no teste e mais 18.000 com três outras sementes, fora do teste, todos aprovados.
- **Regras quebradas de propósito**: 17, uma de cada vez. Três escaparam na primeira rodada. Dois testes foram acrescentados (limite
  que não separa nada com o lado desconhecido, e dois limites saindo do mesmo ponto), e as duas quebras passaram a ser percebidas. A
  terceira, tirar a guarda dos trechos virtuais em `linkFaces`, é percebida pelo `check-types`, e não pelos testes. Depois disso,
  o vazio com parede errada ganhou teste próprio, também conferido quebrando a regra.
- **Tempo, exploratório** (não é promessa, SEC-008): 50 ambientes separados por 49 limites em cerca de 4 ms.

### Decisões tomadas na implementação

- **Lado de um limite**: é o ambiente do contorno, o exterior ou desconhecido. Desconhecido quando nenhum ou mais de um ambiente
  corresponde a ele. Nesse caso, o erro já está no ambiente, e o limite não é culpado, para não gerar dois erros pela mesma causa.
- **Quem fica sem medida**: um limite com erro tira as medidas dos ambientes que cita e dos que ficam dos lados dele. Um erro de
  `same_room` ou de referência não impede o corte, para os vizinhos ainda serem conhecidos.
- **Correspondência só pelas paredes**: quando as faces coincidem e os limites não, o contorno serve para achar o limite errado e
  para apontar sobreposição, e nunca para medir.
- **Sobra de arredondamento**: um trecho de face de até 1 mm, criado pelo corte, não conta como face do espaço (R-03). Sem isso, um
  ponto arredondado ao lado da ponta da divisória exigiria citar a outra face dela.
- **Vazio com parede errada**: o erro da parede basta, sem `room.hole_unsupported`.
- **Vazio só de limites virtuais**: um ambiente fechado só por limites, no meio de outro, também é vazio deste.
- **`roomIds` com outra quantidade** é `schema.invalid_value`, e não `limit.exceeded`: é forma errada, e não limite de segurança.

### Interface

`/analysis` e `/fixtures/integrated` entraram em `exports`. `analyzeProject` devolve também `virtualBoundaries`, e cada ambiente
traz `wallPerimeterMm` e `virtualPerimeterMm`. O contrato em `contracts/public-api.md` foi atualizado.

### Comandos da raiz (parte 3b)

`format:check`, `lint`, `check-types`, `test` (408 no pacote e 69 em `web`), `build`, `licenses:check` e `run audit` aprovados, sem
vulnerabilidades conhecidas. `test:e2e`: 38 de 38. `apps/`, `turbo.json`, a CI e as dependências não mudaram.

**Não executado**: a CI, porque a branch ainda não foi enviada.

### PR 2

O PR 2 já tem as etapas 002.2 e 002.3, e ainda terá 002.4 e 002.5. A revisão continua viável por commits separados por parte, mas a
decisão de dividir ou não cabe ao responsável (delivery-stages.md), e está pendente.
