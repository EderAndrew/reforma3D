# Evidência: etapa 002.9

**Status**: concluída (T103 a T114), com a SPEC-002 formalmente aprovada. Executado em
2026-12-13, com Node.js 26.15.0 e pnpm 11.29.1, em macOS.

## Limites (T103)

`tests/limits.test.ts` tem 45 testes, todos pela interface pública. Cada limite é conferido no valor máximo, ou mínimo, e logo além, em
projetos completos e válidos: 50 ambientes em fila, 50 limites virtuais em uma linha, 200 aberturas em uma parede de 200 m. Um último teste
compara a lista com as constantes de `/limits`, para um limite novo não ficar sem teste.

- **Alterações de propósito**: 25, trocando comparações e valores. Os testes perceberam todas.
- **Contorno de ambiente**: o teste usa 1.000 vértices e 1.008, porque cada barra acrescenta oito. Nas primitivas, 1.000 e 1.001.
- **Profundidade**: o formato nunca chega a 10 níveis. Com 10, quem recusa é o schema, e com 11, a barreira.

## Desempenho (T104)

Fixture F: cerca de 0,1 ms para analisar e 0,2 ms para validar, gravar ou ler. Projeto no limite: cerca de 20 e 26 ms. Ambiente, método e
todas as medianas em [performance.md](performance.md). São registros de uma máquina, e não promessa.

## Rastreabilidade (T105)

[traceability.md](traceability.md) cobre os 201 itens: 102 FR, 10 SEC, 5 NFR, 22 SC e 62 casos de borda. Duas lacunas foram completadas:

- Faltava um teste de que **nenhuma** operação pública altera a entrada (FR-121). Agora há um, com dados congelados.
- O EC-07 tinha teste, mas sem o código no título.

## Revisão de segurança (T106)

Cada ameaça da [R-14](../research.md), conferida no código e nos testes:

| Ameaça                         | Controle conferido                                                 | Resultado |
| ------------------------------ | ------------------------------------------------------------------ | --------- |
| Texto muito grande             | `parseJson` mede antes de `JSON.parse`                             | Existe    |
| Estrutura profunda ou circular | `checkStructure`, sem recursão, antes do schema                    | Existe    |
| Muitos elementos               | `checkCollections` antes do schema. Junções contadas na busca      | Existe    |
| `__proto__` e campos a mais    | Objetos estritos. Nenhum índice por identificador em objeto comum  | Existe    |
| _Getter_ ou classe própria     | Só descritores são lidos, e nada é executado                       | Existe    |
| `NaN`, infinito, `1e999`       | Recusados no schema e nas primitivas                               | Existe    |
| Marca falsa de projeto         | Gravar e ler sempre validam                                        | Existe    |
| Entrada copiada em erros       | Corte em 64 caracteres, texto fixo, sem stack                      | Existe    |
| Execução de dados              | Nenhum `eval`, `Function` ou `import()`. Zod sem geração de código | Existe    |
| Dependência comprometida       | Nenhuma dependência nova na etapa. Auditoria e licenças aprovadas  | Existe    |

**Entrada hostil**, em conferência avulsa com semente fixa: 40.000 documentos estragados ao acaso, em memória e em texto. Nenhuma exceção,
nenhum número não finito, nenhum texto acima de 64 caracteres nos erros e nenhum protótipo alterado. Casos feitos para ser lentos:

| Caso                                 | Tempo  | Resultado                           |
| ------------------------------------ | ------ | ----------------------------------- |
| 1 MB de números em uma lista         | 3 ms   | `limit.exceeded`                    |
| 49 mil campos inesperados            | 60 ms  | `schema.unexpected_field`, truncado |
| 200 paredes iguais                   | 34 ms  | `wall.duplicate`, truncado          |
| 200 paredes em leque, no mesmo ponto | 161 ms | `wall.body_overlap`, truncado       |
| 100 × 100 paredes em grade           | 12 ms  | `limit.exceeded`, pelas junções     |
| 50 ambientes com 400 faces cada      | 7 ms   | `limit.exceeded`                    |

**Encontrado e corrigido**: `rejectProject`, de uso interno, podia ser importado de `/validation`, fora do contrato. O teste de contrato só
procurava os símbolos previstos. Agora ele exige a lista exata.

**Riscos residuais**: em [SECURITY.md](../../../SECURITY.md#geometry-core), atualizado.

## Documentação (T107)

| Item do FR-160                                | Onde no README                        | Situação         |
| --------------------------------------------- | ------------------------------------- | ---------------- |
| Propósito, responsabilidades                  | Abertura, Responsabilidades           | Já existia       |
| Limitações                                    | Limitações                            | Já existia       |
| Interface pública                             | Interface pública                     | Já existia       |
| Coordenadas, ângulos, unidade, conversões     | Convenções, Uso                       | Já existia       |
| Tolerâncias                                   | Tolerâncias                           | Já existia       |
| Parede, ambiente, limite, abertura, cota      | Uma seção para cada                   | Já existia       |
| Rascunho, validação, schema                   | Validação, gravação e leitura         | Já existia       |
| Semântica das áreas                           | Áreas                                 | Já existia       |
| Exemplos de uso                               | Criar um projeto                      | **Acrescentado** |
| Fixtures                                      | Interface pública, Casa de referência | Já existia       |
| Limites de segurança                          | Limites de segurança                  | **Acrescentado** |
| Estratégia de testes, evidência de desempenho | Organização e testes, Custo           | Completado       |

**Fixture A só com o README**: antes, não era possível, porque nenhum trecho mostrava os campos de uma parede. Com o exemplo novo, de outro
ambiente, a Fixture A foi montada e deu 20,00 m² e 18,00 m. O exemplo também foi executado e conferido pelos tipos. Quem fez a conferência
conhecia o código: uma pessoa de fora ainda não tentou.

**ADRs (SC-014)**: 0004 (D-01 a D-03), 0005 (D-04 a D-06) e 0006 (D-08, D-12 e versão do schema), aceitas. Entraram no commit `e5ed340`, antes
de qualquer código do pacote. `docs/architecture.md` e `CLAUDE.md` atualizados.

## Escopo e simplicidade (T108)

- **Fora do Escopo (SC-016)**: nada da lista está no pacote. Nenhuma curva, pavimento, união de polígonos, contorno externo, material, preço,
  renderização, rede ou persistência. Área ocupada por paredes e área externa só são definidas no README (FR-085, FR-086).
- **Modelo (FR-043)**: o schema só tem os campos do contrato e recusa os demais.
- **Requisito estrutural (FR-075)**: nenhum código, mensagem ou documento sugere verga, carga ou largura mínima. "Estrutural" nos erros é o
  nível do schema.
- **Aplicação (FR-153)**: `apps/`, `turbo.json`, a CI, o lockfile e `packages/config` não mudaram em relação à `main`.
- **Abstrações (NFR-005)**: todo símbolo exportado em `src` é usado em outro módulo, faz parte da interface pública ou é um tipo do retorno dela,
  com a exceção já corrigida. Há duas classes pequenas, sem herança: `Confirmation` e `WallConflicts`.
- **Primitivas sem uso interno**: `midpoint`, `normalize`, `angleBetween`, `areCollinear`, `boundsOf` e outras só existem para quem consome o
  pacote. Os FR-030 a FR-033 as exigem.

## Roteiro completo (T109)

| #   | Resultado                                                                                                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------- |
| V1  | `format:check`, `lint`, `check-types`, `test` (1.011 no pacote e 69 em `web`) e `build` aprovados, sem avisos               |
| V2  | 1.011 de 1.011                                                                                                              |
| V3  | Com um import de `react` e um ciclo temporários, o lint reprovou os dois. Arquivos removidos                                |
| V4  | Fixtures A a E, H, J e K com os valores da spec                                                                             |
| V5  | +0,05 m divergente. 0,010 m aceito. 0,011 m divergente                                                                      |
| V6  | G com 21 de 21 recusados, L sem perda e entrada hostil acima                                                                |
| V7  | Tabela da F reproduzida, com ida e volta                                                                                    |
| V8  | `pnpm test:e2e`: 38 de 38, sem alteração nos testes                                                                         |
| V9  | Nenhuma vulnerabilidade conhecida. Licenças aprovadas                                                                       |
| V10 | Em [performance.md](performance.md)                                                                                         |
| V11 | Chrome 157, com a CSP de produção vinda de `apps/web/proxy.ts`: F, G e L com saída idêntica à do Node, em 83.172 caracteres |

No V11, o console ficou vazio, e a rede só teve os arquivos da página. Como controle, `new Function` em outra página com a mesma CSP foi
bloqueado.

**Conferência manual**: a conta de dois ambientes da F está na [etapa 8](stage-8.md). `contracts/fixtures.md` só tem o commit `e5ed340`,
anterior ao código: nenhum valor esperado mudou.

**Não verificado**: outros navegadores, o consumo por um app Next.js (fica para a SPEC-003) e a CI, que só roda com o PR.

## Convergência (T110)

`/speckit-converge` comparou a spec, o plano, as tarefas e a Constitution com o código. Os 55 códigos de erro são emitidos, testados e estão no
contrato. Houve dois achados, nenhum crítico ou alto, e os dois foram concluídos na Phase 14:

| Tarefa | Achado                                                                                                      | Correção          |
| ------ | ----------------------------------------------------------------------------------------------------------- | ----------------- |
| T113   | O README da raiz negava a existência do pacote, e o quickstart dizia que nada tinha sido executado          | Textos corrigidos |
| T114   | Parede curva e segundo pavimento já eram recusados, por campo inesperado, mas sem teste (US-001, cenário 4) | Dois testes novos |

Depois deles, os comandos da raiz foram repetidos e aprovados. Na nova conferência, só restam a T111 e a T112.

## PR 3 (T111)

[PR #8](https://github.com/EderAndrew/reforma3D/pull/8), aberto em 2026-12-13 com autorização do responsável, a partir do commit `1a7f93a`. O
merge só é proposto com `quality`, `e2e` e `security` verdes.

No commit `e1f7fd8`, os três passaram ([execução](https://github.com/EderAndrew/reforma3D/actions/runs/49061381264)). O merge foi feito em
2026-12-13, a pedido do responsável, no commit `25ba046`, e a CI passou de novo na `main`
([execução](https://github.com/EderAndrew/reforma3D/actions/runs/49061611426)).

## Aprovação formal (T112)

**SPEC-002 aprovada pelo responsável pelo produto em 2026-12-13**, depois do merge dos três PRs. A SPEC-003 está liberada (FR-172).

Foi aprovada com estes pontos informados e em aberto:

- O pacote só foi conferido no Chrome, e ainda não foi usado dentro do Next.js. A configuração fica para a SPEC-003.
- Ninguém de fora tentou criar um projeto só com o README.
- A tolerância de 1 cm das cotas não tem medição de campo (ADR-0004).
