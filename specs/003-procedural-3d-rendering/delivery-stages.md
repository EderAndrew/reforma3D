# Etapas técnicas da SPEC-003

**Data**: 2026-12-13 · **Status**: aprovado com o plano em 2026-12-13, sobre as etapas 003.0 a 003.9 e os cinco pull requests aprovados.

## Regras comuns

- **Toda etapa** entrega testes próprios, testes anteriores intactos, controles de segurança do que criou, documentação e evidência em `validation/stage-N.md`.
- **Encerramento**: critérios atendidos, V1 e V13 aprovados e revisão limitada ao escopo da etapa. Uma falha relevante impede a seguinte.
- **Requisitos que valem em todas**: FR-073 (sem seleção nem edição), FR-154, FR-170 a FR-173, FR-176, FR-177 e FR-190 a FR-194.
- **Em cada PR**: CI verde e merge só com autorização.

## Dependências

```text
003.0 ─► [PR 0, integrado] ─► 003.1 ─► 003.2 ─► [PR 1] ─┬─► 003.3 ─┬─► 003.5 ─► [PR 2] ─► 003.6 ─► 003.7 ─► [PR 3] ─► 003.8 ─► 003.9 ─► [PR 4]
                                                        └─► 003.4 ─┘
```

003.3 e 003.4 podem ocorrer em paralelo. Nenhum trabalho dos PRs 1 a 4 começa antes da integração do PR 0.

## Etapas

| Etapa                             | Objetivo e escopo                                                                                                                                                                   | Requisitos                                               | Critérios de aceitação                                                                                                                               | Controles e testes                                         |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **003.0** Geometry Core Extension | E1 a E3 de [geometry-extension.md](contracts/geometry-extension.md), e nada mais em `packages/geometry`                                                                             | FR-003                                                   | Regressão obrigatória do contrato, com os testes da SPEC-002 intactos e o `bench` repetido                                                           | Barreiras do pacote. V2                                    |
| **003.1** Foundation              | **1a**: app consumindo `@repo/geometry` em produção, sob a CSP. Extração das falhas gráficas. **1c**: `packages/renderer`, barreiras e `openProject`                                | FR-001 a FR-005, FR-010 a FR-014, FR-141, FR-163         | Diagnóstico sem mudança nos testes. Todas as situações do FR-010                                                                                     | SEC-001, SEC-005, SEC-006. Fixtures G e L. V3              |
| **003.2** Coordinates             | Transformação, inversa, centralização e limites de precisão. Cena mínima provisória em `/visualizacao`, com o piso da Fixture A                                                     | FR-020 a FR-023, NFR-001, NFR-002                        | Ida e volta em toda a faixa. Sem espelhar                                                                                                            | SEC-004. Propriedades com pontos extremos                  |
| **003.3** Walls & junctions       | Faces, extremidades, topos, contatos e partes expostas. A função de face **já recebe a lista de vãos**, e é testada com vãos desde aqui                                             | FR-030 a FR-036, FR-065, FR-070 a FR-072                 | Fixtures A a D, J, M e N. Volume e ausência de duplicação                                                                                            | SEC-002, SEC-003, SEC-004. Plantas geradas                 |
| **003.4** Floors & rooms          | Triangulação, pisos e limites virtuais                                                                                                                                              | FR-040 a FR-043, FR-050                                  | Fixtures A, C, D, H e J. Zero sobreposição                                                                                                           | SEC-004. Polígonos gerados                                 |
| **003.5** Openings                | Ligação dos vãos da análise, superfícies internas, interrupção do topo, soleiras, molduras e vidros. Fixture F inteira. **Ponto de verificação obrigatório de desempenho** (FR-155) | FR-044, FR-060 a FR-067, FR-151 a FR-153                 | Fixtures E, F, K, O e Q. 15,1065 m³. Raios livres nos vãos. Metas da R-08 conferidas. Meta não atingida para o trabalho até a decisão do responsável | SEC-002 e SEC-003 com o projeto no limite. Captura com GPU |
| **003.6** Visual identity         | Cores, luz, sombra, resolução, nomes dos ambientes                                                                                                                                  | FR-080 a FR-091, FR-043                                  | Contrastes da R-07. Verificação de design com as três ferramentas do projeto                                                                         | SEC-010. Captura por modo                                  |
| **003.7** Cameras & hiding        | Três modos, enquadramento, restauração, ocultação e controles                                                                                                                       | FR-100 a FR-125, FR-130, FR-131, FR-134                  | US-005 a US-007. SC-011, SC-028 e SC-029. **Restaurar conferido no Safari**                                                                          | NFR-003. Volta completa sem GPU e teclado em E2E           |
| **003.8** Integration             | Página completa, situações, avisos, fixtures de verificação, ciclo de vida                                                                                                          | FR-132 a FR-136, FR-150, FR-160 a FR-165, FR-174, FR-175 | [Contrato da página](contracts/ui-visualization.md). Zero quadros parado. Recursos estáveis                                                          | SEC-005 a SEC-008. axe, falhas, 10 ciclos                  |
| **003.9** Convergence             | Medição final, navegadores, revisões, documentação, `/speckit-converge` e aprovação                                                                                                 | FR-140, FR-152, FR-180 a FR-182                          | SC-001 a SC-030 com evidência ou pendência declarada                                                                                                 | Revisão da R-14. V1 a V14                                  |

## Pull requests

| PR  | Etapas        | Só propõe o merge quando                                                                         |
| --- | ------------- | ------------------------------------------------------------------------------------------------ |
| 0   | 003.0         | Cumpre a Definition of Done do PR 0, abaixo                                                      |
| 1   | 003.1, 003.2  | O PR 0 está integrado, o diagnóstico está igual e a cena mínima roda em produção sob a CSP       |
| 2   | 003.3 a 003.5 | Todas as fixtures são geradas e conferidas sem GPU, e há captura da Fixture F e primeira medição |
| 3   | 003.6, 003.7  | Os três modos, a restauração e a ocultação funcionam por ponteiro e teclado                      |
| 4   | 003.8, 003.9  | A página cumpre o contrato e todos os critérios têm evidência ou pendência registrada            |

**Definition of Done do PR 0**:

- Só E1, E2 e E3 mudam em `packages/geometry`, junto com a documentação delas.
- Todos os testes da SPEC-002 passam sem alteração, exceto a lista exata de símbolos públicos, que ganha os nomes novos.
- Propriedades novas com plantas geradas, conforme o contrato.
- O pacote continua sem dependência gráfica, de navegador ou de Node, conferido pelo teste de barreiras.
- `bench` repetido. Aumento acima de 25% na análise do projeto no limite volta ao responsável.
- `fixtures.md`, `errors.md` e `project-schema.md` da SPEC-002 sem mudança.
- V1 e V13 aprovados, CI verde, aprovação do responsável e merge antes de qualquer outro PR.

**Tamanho**: o PR 2 é o de maior risco. Se passar de um tamanho revisável ao fim da 003.4, a divisão é levada ao responsável antes de seguir.
