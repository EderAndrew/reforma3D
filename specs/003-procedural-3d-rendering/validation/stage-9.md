# Etapa 003.9 — Convergência

**Status**: concluída em 2026-12-13, com a SPEC-003 formalmente aprovada. O SC-026 ficou pendente na aprovação e foi atendido depois, em 2026-12-14, na [sessão da SPEC-004](../../004-interactive-residential-editor/validation/stage-2.md). O texto abaixo é o da época.

## Phase 15 — Consumo extensível (US-012)

- `packages/renderer/tests/public-contract.test.ts` (T094): 64 testes, que só importam os pacotes pelo nome.
- `packages/renderer/README.md` (T095): todos os itens do FR-180. O exemplo é o arquivo `tests/readme-example.test.ts`, executado pelo Vitest e conferido pelos tipos e pelo lint.
  `tests/readme.test.ts` falha se o texto e o arquivo ficarem diferentes. Para ler o README, só esse teste pode usar `node:fs`, por regra em `packages/config/eslint/renderer.js`.

| Cenário da US-012                   | Resultado                                                                                                                                     |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Origem de cada trecho (SC-013)   | Em 15 plantas (A a F, H, J, K e M a Q), todo trecho aponta para parede, ambiente ou abertura que existe. Nenhuma face ou piso repete a origem |
| 2. Cena refeita (FR-072)            | Trechos iguais depois de ler o projeto de novo, a partir de uma cópia em JSON                                                                 |
| 3. Geometry Core sem dependência 3D | Já conferido em `tests/boundaries.test.ts`                                                                                                    |
| 4. Troca de cor (FR-081)            | Mudar a face do quarto em `middle`, ou o piso do banheiro, altera só os vértices daquele trecho. Posições e normais não mudam                 |
| Interface pública                   | Os 8 subcaminhos e seus símbolos, sem nenhum a mais. A raiz e os módulos internos não podem ser importados                                    |
| Teste independente: Fixture A       | O exemplo do README gera a sala, com 4,30 × 5,30 × 2,70 m por fora e 20 m² de piso, sem navegador nem GPU                                     |

Os testes passaram logo na primeira execução, porque o comportamento já existia. Para provar que detectam falhas, o código foi alterado de propósito e restaurado: um símbolo a
mais, um identificador aleatório na origem, trechos deslocados e a origem de outra parede. Os quatro foram reprovados.

**Não verificado**: uma pessoa de fora não seguiu o README. O E2E não foi repetido, porque nenhum arquivo do app nem código de produção do pacote mudou.

## Phase 16 — Convergência

| Tarefa | Resultado                                                                                                                                                                                                                                                                                 |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T096   | [Medição final](performance.md) na página completa. Metas atingidas pela mediana. Abrir `/visualizacao` está no limite: 495 ms, e 500,1 na pior, contra 500                                                                                                                               |
| T097   | [Navegadores](browsers.md): Chrome 157, Firefox 162 e Safari 27.2 verificados. **Edge não verificado**, por falta de acesso                                                                                                                                                               |
| T098   | Revisão abaixo. Um defeito corrigido. `SECURITY.md` atualizado                                                                                                                                                                                                                            |
| T099   | `docs/architecture.md`, `README.md` e `CLAUDE.md` no estado final                                                                                                                                                                                                                         |
| T100   | [Rastreabilidade](traceability.md): 202 identificadores, com cada teste citado procurado entre os aprovados                                                                                                                                                                               |
| T101   | Revisão de escopo abaixo                                                                                                                                                                                                                                                                  |
| T102   | Pedido feito ao responsável, que autorizou encerrar a tarefa em 2026-12-13. Sem registro de uma pessoa de fora, o **SC-026 continua pendente**                                                                                                                                            |
| T103   | Roteiro abaixo                                                                                                                                                                                                                                                                            |
| T104   | `/speckit-converge`: três achados, todos concluídos na Phase 17                                                                                                                                                                                                                           |
| T105   | [PR 4](https://github.com/EderAndrew/reforma3D/pull/14) aberto com autorização. `quality`, `e2e` e `security` aprovados no commit `c68711b` ([execução 49156256541](https://github.com/EderAndrew/reforma3D/actions/runs/49156256541)). Integrado no merge `97a80c1`, e SPEC-003 aprovada |

### Revisão de segurança (T098)

Cada ameaça da [R-14](../research.md#r-14--análise-de-ameaças-sec-009), conferida no código e nos testes:

| Ameaça                           | Conferência                                                                                                                                                                                                                                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dado malformado ou marca falsa   | `tests/hostile-input.test.ts`, novo: _getter_ e `toJSON` não são executados. `__proto__`, ciclo, 100.000 níveis, classe própria e lista com buracos são recusados                                                                                                                           |
| CPU                              | Leque de 200 paredes recusado em 169 ms. Pior caso aceito: grade de 1.000 junções, cerca de 0,5 s. Risco residual aceito                                                                                                                                                                    |
| GPU e memória                    | Teto de 100.000 triângulos conferido antes de alocar. Recursos iguais depois de 20 trocas com o projeto no limite                                                                                                                                                                           |
| Números não finitos              | Cada número do projeto e da análise da Fixture F foi trocado por `NaN`, ±infinito e 1e300, e entregue direto a `buildHouseScene`. **Achado**: a elevação máxima da análise passava para `scene.bounds`, que posiciona a câmera. Agora a geração falha. Não era alcançável por `openProject` |
| Injeção por nomes                | Um nome com marcação continua texto e não chega à cena. Nenhum uso de HTML montado, `eval` ou endereço em `house-viewer`, `components/scene` e `packages/renderer`                                                                                                                          |
| Vazamento da planta              | Nenhum uso de rede, armazenamento, console ou captura nessas pastas. Zero origem externa no E2E                                                                                                                                                                                             |
| Recurso de CDN                   | Nenhum uso de `Environment` nem de `Text` do Drei. CSP e `proxy.ts` iguais aos da SPEC-001                                                                                                                                                                                                  |
| Confiar em medida não confirmada | Avisos em texto fora da cena, sempre visíveis                                                                                                                                                                                                                                               |

Dependências: o lockfile só ganhou os dois pacotes do workspace e versões que o repositório já usava (SEC-010).

### Revisão de escopo (T101)

| Item                                  | Conferência                                                                                                                                                                                                              |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Seleção, realce e edição (FR-073)     | A cena não tem nenhum tratador de clique nem busca por raio. Só a câmera responde ao ponteiro                                                                                                                            |
| Histórico e gravação (FR-130, FR-136) | Nenhum. O estado é um `useReducer` com quatro campos                                                                                                                                                                     |
| Fora do Escopo (FR-164, SC-023)       | Nenhum item da lista está presente                                                                                                                                                                                       |
| Independência das fixtures (FR-165)   | Só `verification/` importa fixtures, e só a página importa `verification/`                                                                                                                                               |
| Símbolos sem uso (NFR-007)            | Nenhuma função sem uso. `toProject` só é usada em testes, mas o FR-021 a exige. Os demais são tipos de retorno                                                                                                           |
| Linguagem (NFR-008)                   | Textos lidos por inteiro: português, sem nome de biblioteca nem termo de computação gráfica. "3D" é o único termo técnico                                                                                                |
| Testes anteriores (FR-177, SC-020)    | Comparados com o fim da SPEC-002 (`f69ca33`). Em `geometry`, só há linhas novas nos testes da SPEC-002. Em `apps/web/e2e`, a sonda de WebGL saiu de `scene.spec.ts` para um arquivo comum, sem mudar nenhuma verificação |
| Valores feitos à mão (FR-170)         | `fixtures.md` da SPEC-002 sem mudança. Só o contrato da interface pública dela mudou, com a extensão aprovada                                                                                                            |
| ADRs antes do código (SC-022)         | ADR-0007 e ADR-0008 entraram em `4c099d6`, antes do primeiro código                                                                                                                                                      |

### Roteiro V1 a V14 (T103)

| #   | Resultado                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| V1  | Formatação, lint, tipos, testes e build aprovados, sem avisos: 1.060 testes em `geometry`, 681 em `renderer` e 147 em `web`                   |
| V2  | Testes aprovados. O código de produção de `packages/geometry` não mudou desde o PR 0, e por isso vale o `bench` da [etapa 003.0](stage-0.md)  |
| V3  | Os dois imports são reprovados, por `tests/boundaries.test.ts`                                                                                |
| V4  | Aprovado, inclusive os 15,1065 m³ da Fixture F                                                                                                |
| V5  | 137 testes E2E aprovados                                                                                                                      |
| V6  | Casa inteira, com `south` e `east` ocultas, em três navegadores com GPU ([captura](captures/stage-9-browsers.webp))                           |
| V7  | Volta completa medida em GPU, e cada parede some e volta uma vez, por teste. Restaurar e religar devolvem a mesma imagem nos três navegadores |
| V8  | Todas as ações só com o teclado, por E2E no Chromium                                                                                          |
| V9  | As 40 casas abertas em cada navegador: 17 aparecem e 23 são explicadas. Os textos exatos são conferidos por teste                             |
| V10 | 10 trocas e 10 remontagens sem crescimento                                                                                                    |
| V11 | [Medições](performance.md)                                                                                                                    |
| V12 | [Navegadores](browsers.md). Edge não verificado                                                                                               |
| V13 | Auditoria e licenças aprovadas                                                                                                                |
| V14 | **Pendente** (SC-026)                                                                                                                         |

**Etapas e CI**: as etapas 003.0 a 003.8 estão encerradas nos seus arquivos. Os PRs [#10](https://github.com/EderAndrew/reforma3D/pull/10), [#11](https://github.com/EderAndrew/reforma3D/pull/11), [#12](https://github.com/EderAndrew/reforma3D/pull/12) e [#13](https://github.com/EderAndrew/reforma3D/pull/13) estão integrados, com `quality`, `e2e` e `security` aprovados no último commit de cada um.

**Falha de tempo na CI do PR 4**: no commit `e2e2aa2`, só de documentação, o `quality` falhou porque um teste de `wall-bodies.properties.test.ts`, do PR 0, levou 5,2 s e o limite era de 5 s. Ele já levava 3,6 a 4,1 s na CI, contra 0,4 s localmente. O limite dos três testes do arquivo passou a 30 s, com as mesmas 1.500 plantas e as mesmas conferências.

A aparência da página não mudou nesta etapa, e por isso a verificação de design com as três ferramentas, feita na [Phase 14](stage-8.md), não foi repetida.

## Phase 17 — Achados do `/speckit-converge`

| Tarefa | Achado                                                        | Conclusão                                                                                                                                                                                                                                               |
| ------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T106   | As explicações da visão interna indisponível não tinham teste | `mode-controls.test.ts`: os três textos, associados ao item desabilitado, com o resto disponível. O código já estava certo                                                                                                                              |
| T107   | O EC-47 não tinha evidência                                   | `visualization-glass.spec.ts`: de quatro lados, a cor sob o vidro é a do fundo com 35% da do vidro. Em GPU, numa sala provisória com quatro janelas, dois vidros seguidos dão a cor exata em oito direções ([captura](captures/stage-9-two-panes.webp)) |
| T108   | O toque nunca tinha sido exercitado                           | `visualization-touch.spec.ts`: arrastar e abrir dois dedos, nos três modos, sem rolar a página. É toque emulado no Chromium                                                                                                                             |

## Pendências e limites

- **SC-026**: uma pessoa de fora precisa descrever a casa vendo só a visualização.
- **Edge**: não verificado.
- **Não conferidos**: leitor de tela real, aparelho de toque real, máquina mais lenta e a versão anterior de cada navegador.
- **Grade de 1.000 junções**: cerca de 0,5 s de bloqueio, já aceito, para uma correção separada no Geometry Core.

## Merge e aprovação formal (T105, FR-193)

No commit `d53d802`, os três jobs passaram ([execução](https://github.com/EderAndrew/reforma3D/actions/runs/49157615736)). O merge foi feito em 2026-12-13, a pedido do responsável, no commit `97a80c1`, e a CI passou de novo na `main` ([execução](https://github.com/EderAndrew/reforma3D/actions/runs/49158485874)).

**SPEC-003 aprovada pelo responsável pelo produto em 2026-12-13**, depois do merge dos cinco PRs. A SPEC-004 está liberada.

Foi aprovada com estes pontos informados e em aberto:

- **SC-026**: ninguém de fora descreveu a casa vendo só a visualização.
- **Não conferidos**: Edge, leitor de tela real, toque em aparelho real, máquina mais lenta e a versão anterior de cada navegador. No Firefox e no Safari, arraste e roda foram só simulados.
- **Desempenho no limite**: abrir `/visualizacao` levou 495 ms, e 500,1 na pior das sete vezes, para uma meta de 500 ms.
- **Grade de 1.000 junções**: cerca de 0,5 s de bloqueio, para uma correção separada no Geometry Core.
