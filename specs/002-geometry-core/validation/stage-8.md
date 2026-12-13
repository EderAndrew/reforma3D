# Evidência: etapa 002.8

**Status**: concluída (T096 a T102), ainda sem commit. Executado em 2026-12-13, com Node.js 26.15.0 e pnpm 11.29.1, em macOS.

## Testes

Os dados e os testes foram escritos a partir de [fixtures.md](../contracts/fixtures.md) e passaram na primeira execução, sem mudar nenhuma
regra do pacote. O contrato não muda desde o commit `e5ed340`, anterior à implementação.

| Arquivo                          | Cobre                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------- |
| `tests/reference-house.test.ts`  | Tabela da F, divisória, aberturas por tipo, cota, ida e volta, paredes invertidas e outra ordem |
| `tests/invalid-projects.test.ts` | G completa: código, categoria e entidade, sem nenhum outro erro                                 |
| `tests/public-contract.test.ts`  | Subcaminhos, caminhos internos recusados, A a F e H a K em conjunto e dados da SPEC-003         |

Os três arquivos somam 109 testes e só importam `@repo/geometry/*`. A comparação aceita até 0,005 mm ou mm², mais rígida que o NFR-001.

- **Todas as fixtures (T102)**: A a F e H a K aceitas, com áreas e perímetros certos e as mesmas medidas depois de gravar e ler. A G tem 21
  de 21 casos recusados: são 20 linhas no contrato, e a de número não finito tem dois. A L continua coberta pela etapa 002.7.
- **Paredes (SC-005)**: as 8 da F aparecem uma vez cada. `middle` serve a quatro ambientes.
- **Alterações de propósito**: 16, nas fixtures, em `exports` e em um limite. Os testes perceberam todas.

## Conta refeita à mão (T102)

A partir só das tabelas de paredes e aberturas, sem usar o código.

**Sala**

- Faces internas: x de −75 + 75 = 0 a 5950 − 50 = 5900. y de −75 + 75 = 0 até o limite virtual, em 3800.
- Divisória: 100 mm de espessura, da face sul até y = 1200.
- Área: 5,90 × 3,80 = 22,42. Menos 0,10 × 1,20 = 0,12. **22,30 m²**.
- Perímetro: sul 5,90 − 0,10 = 5,80, leste 3,80, oeste 3,80, divisória 1,20 + 0,10 + 1,20 = 2,50. Paredes: 15,90. Com 5,90 de limite
  virtual, **21,80 m**.
- Superfícies: 15,90 × 2,70 = 42,93. Aberturas: 0,90 × 2,10 + 2,00 × 1,20 + 0,80 × 2,10 = 5,97. Líquida: **36,96 m²**.

**Lavanderia**

- Faces internas: x de 5950 + 50 = 6000 a 7950 − 50 = 7900. y de 3550 + 50 = 3600 a 6175 − 75 = 6100.
- Área: 1,90 × 2,50 = **4,75 m²**. Perímetro: 2 × (1,90 + 2,50) = **8,80 m**.
- Superfícies: 8,80 × 2,70 = 23,76. Aberturas: 0,90 × 2,10 + 0,80 × 2,10 = 3,57. Líquida: **20,19 m²**.

As duas conferem com o contrato e com o código.

## Navegador, com a CSP de produção (V11, T101)

A casa foi empacotada com o Vite do Vitest em uma pasta temporária fora do repositório e servida em `127.0.0.1`. A CSP veio da própria função
`proxy` de `apps/web/proxy.ts`, em modo de produção, com um nonce por resposta. Aberta no Chrome 157.

| Verificação                                         | Resultado                                                |
| --------------------------------------------------- | -------------------------------------------------------- |
| Saída completa, comparada com a do Node             | Texto idêntico, com 62.536 caracteres                    |
| Área útil total                                     | 59,62 m², sem erros na análise                           |
| Fixture G                                           | 21 de 21 recusados                                       |
| Console                                             | Nenhuma mensagem, inclusive de CSP                       |
| Rede                                                | Só a página, o script e o resultado esperado, sem falhas |
| Controle: `new Function` em outra página, mesma CSP | Bloqueado, com aviso no console. A política estava ativa |

Depois de gravar e ler, a análise tem os mesmos dados. Só a ordem dos campos `wallId` e `side` de uma cota muda no texto.

**Não verificado**: outros navegadores, e o consumo do pacote por um app Next.js. O app não muda nesta spec (FR-153), e a configuração fica
para a SPEC-003.

## Segurança

- A casa é fictícia (FR-133). Nenhuma dependência nova. `apps/`, `turbo.json`, a CI e o lockfile não mudaram.
- O pacote roda sob a CSP atual, sem nova exceção (SEC-005).

## Comandos da raiz

`pnpm format:check`, `pnpm lint`, `pnpm check-types`, `pnpm test` (geometry 962 de 962, web 69 de 69), `pnpm build`,
`pnpm licenses:check`, `pnpm run audit` e `pnpm test:e2e` (38 de 38) aprovados, sem vulnerabilidades conhecidas. O benchmark não foi refeito:
a Fixture F entra nele na etapa 002.9 (T104).
