# Evidência: etapa 002.5

**Status**: T062 a T069 concluídas, no commit `f7fe76a`, e PR 2 integrado à `main` (T070). Executado em
2026-12-12, com Node.js 26.15.0 e pnpm 11.29.1, em macOS.

Os testes foram escritos antes e falharam por falta das superfícies: 42 falhas. Ao final, o pacote tem **531 de 531** aprovados, 47 a
mais que no fim da etapa 002.4. Nenhum valor esperado das fixtures mudou. O único teste anterior alterado foi o do projeto vazio, em
`analyze.test.ts`, que compara o resultado inteiro e ganhou os três campos novos.

| Arquivo                              | Testes | Cobre                                                                         |
| ------------------------------------ | ------ | ----------------------------------------------------------------------------- |
| `src/measurement/surfaces.test.ts`   | 32     | Fixtures E, H, J e K, EC-16, EC-41, face toda ocupada e medidas indisponíveis |
| `src/measurement/totals.test.ts`     | 8      | Total completo e parcial, projeto vazio e nomes das áreas                     |
| `src/measurement/properties.test.ts` | 7      | Propriedades do FR-142, em 500 plantas cada (100 na de repetição), semente 5  |

## V4: residência calculada

Valores esperados: FR-130, feitos à mão. Todos os calculados são iguais a eles, sem diferença visível (NFR-001).

| Fixture | Ambiente | Área (m²) | Perímetro (m) | Virtual (m) | Bruta (m²) | Resultado |
| ------- | -------- | --------- | ------------- | ----------- | ---------- | --------- |
| A       | Único    | 20,00     | 18,00         | 0           | —          | Igual     |
| B       | Maior    | 12,00     | 14,00         | 0           | —          | Igual     |
| B       | Menor    | 10,00     | 13,00         | 0           | —          | Igual     |
| C       | Único    | 16,00     | 18,00         | 0           | —          | Igual     |
| D       | Único    | 24,00     | 20,00         | 0           | —          | Igual     |
| H       | Sala     | 14,00     | 15,00         | 4,00        | 29,70      | Igual     |
| H       | Cozinha  | 10,00     | 13,00         | 4,00        | 24,30      | Igual     |
| J       | Único    | 19,80     | 22,00         | 0           | 59,40      | Igual     |

| Face interna de `south` | Bruta    | Aberturas                  | Líquida | Resultado |
| ----------------------- | -------- | -------------------------- | ------- | --------- |
| E                       | 10,80 m² | Porta 1,68 e janela 1,20   | 7,92 m² | Igual     |
| K                       | 10,80 m² | Passagem 1,89, zero portas | 8,91 m² | Igual     |

Na Fixture J, cada face da divisória tem 5,40 m² e a ponta livre, 0,27 m². Totais úteis: B 22,00, H 24,00 e J 19,80 m².

## Casos conferidos

| Caso                                                 | Esperado, feito à mão                            | Resultado |
| ---------------------------------------------------- | ------------------------------------------------ | --------- |
| Face de fora da Fixture E                            | 4,30 × 2,70 − 2,88 = 8,73 m²                     | Igual     |
| EC-41: vão de 0,80 m sobre o ponto do limite virtual | 0,63 m² na sala, 1,05 na cozinha e 1,68 por fora | Igual     |
| EC-16: parede leste com 1,00 m de altura             | 5,00 m² nela, e 2,70 m nas demais                | Igual     |
| Junção em T da Fixture J                             | Face sul com 4,90 m, em dois trechos de 2,45     | Igual     |
| Face interna toda ocupada por passagem               | Líquida 0 por dentro e 0,81 m² por fora          | Igual     |
| Aberturas no limite das folgas aceitas               | Líquida zero, nunca negativa                     | Igual     |
| Degrau entre 200 e 100 mm, parede grossa com 3,00 m  | 0,15 m² em cada sobra                            | Igual     |
| Limite virtual (SC-017)                              | Zero superfícies                                 | Igual     |
| Projeto vazio (EC-35)                                | Total zero e completo                            | Igual     |
| Ambiente inválido entre os declarados                | Total com outro nome e o ambiente indicado       | Igual     |
| Nenhum ambiente medido                               | Total `null`, e não zero                         | Igual     |

## Verificação além dos testes

- **Erros achados pelos testes durante a etapa**: uma abertura que terminava no ponto do limite virtual, com a planta girada, ganhava
  um desconto de área quase nula no ambiente vizinho, por erro binário. E uma abertura em parede com altura inválida podia aparecer
  como medida. Os dois foram corrigidos.
- **Regras quebradas de propósito**: 23 na primeira rodada, e sete escaparam. Duas mostraram código redundante, que foi retirado, e
  três viraram testes novos. Uma segunda rodada, com dez quebras nas regras mudadas, encontrou outra redundância, também retirada, e um
  teste fraco de ordem, reforçado. As oito quebras que ainda se aplicam são percebidas.
- **Quebras que escapam**: duas. Retirar de `openings` e `surfaces` os erros da própria parede, quando ela está em conflito, porque o
  contorno já traz a mesma causa: fica como defesa. E deixar aberturas com erro chegarem à comparação, que só muda o custo (SEC-003).

## Decisões tomadas na implementação

- **Total parcial com outro nome**: `usableAreaMm2` só existe com `complete: true`. Um total parcial é `partialUsableAreaMm2`, com
  `excludedRoomIds`. Assim, ele não pode ser lido por engano como completo (FR-083). Registrado no contrato.
- **Abertura com erro**: deixa sem medida as duas faces da parede, inclusive a área bruta. Não dá para saber quanto ela descontaria, e
  mostrar só a bruta convidaria a usá-la como líquida.
- **Altura ou base inválida**: as superfícies da parede ficam sem medida. A base não entra na conta, mas, com ela errada, as aberturas
  não são conferidas.
- **Superfície voltada para ambiente com erro**: sem medida, com as causas do ambiente (FR-064). Um ambiente sem contorno reconhecido
  não tem superfícies ligadas a ele: elas aparecem como `unassigned`.
- **Ordem dos trechos**: fixa em cada parede, pela face e pela posição no eixo. Não depende da ordem dos limites virtuais.
- **Alturas diferentes**: a parte da parede mais alta que sobra acima de uma junção não é contada. A spec define a bruta como
  comprimento efetivo × altura. Está nas limitações do README.

## V8 e primeira parte de V10

- **V8**: `pnpm test:e2e`, 38 de 38, sem alteração nos testes.
- **V10**: medianas de cerca de 19 ms com a planta no limite e de 21 ms com 992 junções, em uma só máquina. Método e ambiente em
  [performance.md](performance.md). Não é promessa de desempenho.

## Revisão de segurança do PR 2

- Nenhum uso de `eval`, `Function`, rede, `process`, `Date`, `Math.random` ou `console` em `src`. O `console` do benchmark fica fora de
  `exports`.
- Quantidades de paredes, ambientes, aberturas e limites virtuais conferidas antes das comparações entre pares, e junções, durante a
  busca. Os índices por identificador usam `Map`.
- Nenhuma medida que dependa de dado com erro aparece como número, e os erros continuam sem stack e com textos limitados.
- A entrada não é alterada, conferido como propriedade.
- `apps/`, `turbo.json`, a CI e o lockfile não mudaram em relação à `main`. Nenhuma dependência nova.
- `SECURITY.md` atualizado. A leitura de dados externos continua inexistente e é da etapa 002.7.

## Comandos da raiz

`pnpm format:check`, `pnpm lint`, `pnpm check-types`, `pnpm test` (geometry 531 de 531, web 69 de 69), `pnpm build`,
`pnpm licenses:check` e `pnpm run audit` aprovados, sem vulnerabilidades conhecidas.

**Não executado**: a execução do pacote no navegador (NFR-002), prevista para a T101.

## T070: PR 2

[PR #7](https://github.com/EderAndrew/reforma3D/pull/7), aberto em 2026-12-12 com autorização do responsável. No commit `f7fe76a`,
`quality`, `e2e` e `security` passaram ([execução](https://github.com/EderAndrew/reforma3D/actions/runs/49053479826)). O merge, autorizado
pelo responsável, é o commit `037bdbc`, e a CI passou de novo na `main`
([execução](https://github.com/EderAndrew/reforma3D/actions/runs/49053903130)).
