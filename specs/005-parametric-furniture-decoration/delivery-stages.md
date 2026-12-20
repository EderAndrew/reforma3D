# Etapas técnicas da SPEC-005

**Data**: 2026-12-19 · **Status**: aprovado com o plano pelo responsável em 2026-12-19. Substitui a divisão preliminar da solicitação (005.1 a 005.10, PRs 1 a 5), com os ajustes A1 a A6 da spec e o FR-191.

## Regras comuns

- **Toda etapa** entrega testes próprios, testes anteriores intactos (exceto as listas exatas de símbolos públicos, que crescem), controles de segurança do que criou, teclado e textos, documentação e evidência em `validation/stage-N.md`.
- **Encerramento**: critérios atendidos e revisão limitada ao escopo. Uma falha relevante impede a seguinte.
- **Mudança visual**: as três verificações de design do projeto, registradas em `validation/`.
- **Requisitos que valem em todas**: FR-001 a FR-007, FR-150 a FR-153, FR-160, FR-190, SEC-001 a SEC-010, SEC-014, NFR-001 a NFR-003, NFR-007 e NFR-008.
- **Em cada PR**: CI verde e merge só com autorização. Cada PR deixa o produto funcionando, e as casas gravadas continuam abrindo.

## Por que há PR 0 (FR-191, A1)

O FR-191 pede PR 0 isolado para qualquer extensão do renderer ou de contratos existentes. O plano estende:

- **o renderer**, com o subcaminho `furniture-mesh`, porque nenhuma função atual gera malha fora da casa (necessidade demonstrada, A1);
- **contratos do `@repo/editor`**: `House`, `openHouse`, a união `Edit`, `EditEffects`, `Rejection`, o `Snapshot` do histórico e o arquivo da casa (formato 2, ADR-0012).

O Geometry Core **não** muda: polígonos internos, `innermostPoint`, `locatePoint` e os limites já são públicos.

O PR 0 traz essas extensões junto com o pacote novo de que elas dependem (`@repo/furniture`), sem nenhuma mudança visível, e com a prova de regressão: todos os testes das SPECs 002 a 004 passam sem mudar valor esperado. Assim os PRs seguintes só ligam a interface, e não há forma provisória na cena.

## Dependências

```text
005.0 ─► 005.1 ─► [PR 0] ─► 005.2 ─► [PR 1] ─► 005.3 ─► 005.4 ─► [PR 2] ─► 005.5 ─► [PR 3] ─► 005.6 ─► [PR 4]
```

## Etapas

| Etapa                           | Objetivo e escopo                                                                                                                                                                                                                                                               | Requisitos principais                                                                                                                                                                                                       | Encerra quando                                                                                                                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **005.0** Furniture Domain      | `packages/furniture`: catálogo, objeto, orientação, limites, formas dos 20 tipos, fixtures, barreiras, contrato público e README executado                                                                                                                                      | FR-010 a FR-012, FR-015, FR-016, FR-020 a FR-024, FR-030 a FR-038, FR-090, FR-094, FR-155, FR-180 a FR-182, SC-004, SC-021, SC-029                                                                                          | Fixtures O1, O3 (parte do objeto) e O5 passam; fidelidade sem nenhuma exceção (V-03); rotações exatas (V-10)                                                                                 |
| **005.1** Contract Extensions   | `@repo/editor`: `House.objects`, `openHouse`, `/objects`, as 11 operações, efeito `objects`, intenção, histórico, formato 2 e leitura da 1. `@repo/renderer/furniture-mesh`. ADR-0012. Medição de abertura da `main` (base do SC-012)                                           | FR-005, FR-006, FR-025 a FR-028, FR-051, FR-071, FR-080, FR-088, FR-092, FR-120, FR-123, FR-124, FR-130 a FR-132, FR-154, FR-156, FR-161 a FR-165, FR-170 a FR-175, FR-191, SC-007 a SC-011, SC-024, SC-021, SC-025, SC-027 | Fixtures O1 a O4 passam no editor; as edições da SPEC-004 provam que não tocam `objects` (SC-009); a versão 1 abre igual (SC-027); a ADR-0012 foi aceita (V-06)                              |
| **005.2** Insertion & Selection | Store e seleção `object`, camada de objetos com formas, destaque, catálogo com busca, categorias e prévias, escolha do ambiente, lista por ambiente, painel com nome, tipo e ambiente, "Remover" e Delete, anúncios, aviso do P-19, gravação na versão 2 e migração na abertura | FR-013, FR-014, FR-040 a FR-046, FR-050 a FR-054, FR-060 a FR-065, FR-086, FR-087, FR-122, FR-157, FR-170, SC-001, SC-002, SC-013, SC-017, SC-019, SC-026, SC-028                                                           | Inserir, selecionar, remover, desfazer, recarregar e encontrar o objeto funcionam por teclado; SC-028 conferido byte a byte; abertura medida (A5); os 20 tipos conferidos em GPU real (V-08) |
| **005.3** Panel Editing         | Medidas com origem, restaurar, elevação, giro por botões e graus, mover por painel e teclado, "Levar para o ambiente…", recusas com faixa e envelope                                                                                                                            | FR-029, FR-070 a FR-073, FR-080, FR-083, FR-085, FR-088, FR-089, FR-091 a FR-093, FR-100 a FR-104, SC-005, SC-006, SC-014                                                                                                   | O1 e O3 passam na tela; toda recusa deixa casa, histórico, gravação e cena iguais                                                                                                            |
| **005.4** Drag                  | Arraste do objeto selecionado nas vistas superior e 3D (R-10), cancelamentos, sombras, medição de quadro, benchmark de 200 objetos (V-01)                                                                                                                                       | FR-081, FR-082, FR-084, SC-003, SC-015                                                                                                                                                                                      | SC-003 sem nenhuma exceção em mouse, toque emulado e roda; V-01 registrado e, se não sustentar 200, levado ao responsável antes do merge                                                     |
| **005.5** Customization & Files | Cor (paleta, código, padrão), nome, duplicar, limite atingido. Exportar, importar e restaurar com objetos, "Voltar ao exemplo original" sem objetos, arquivos hostis na tela                                                                                                    | FR-110 a FR-112, FR-120, FR-121, FR-133, SC-008, SC-010, SC-011, SC-016, SC-020                                                                                                                                             | Nenhum caminho perde objetos sem confirmação; ida e volta byte a byte                                                                                                                        |
| **005.6** Convergence           | Medição final, memória, segurança e análise de ameaças em `SECURITY.md`, 360 px, navegadores, sessão com pessoa de fora (P-21), rastreabilidade, `/speckit-converge` e aprovação                                                                                                | NFR-004 a NFR-006, SEC-011 a SEC-013, FR-192, SC-012, SC-018, SC-022, SC-023, V-07, V-09, V-11                                                                                                                              | Todos os critérios têm evidência ou pendência registrada                                                                                                                                     |

## Pull requests

| PR  | Etapas       | O que a pessoa ganha                                     | Só propõe o merge quando                                                                                                                                       |
| --- | ------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | 005.0, 005.1 | Nada visível                                             | Cumpre a Definition of Done abaixo                                                                                                                             |
| 1   | 005.2        | Pôr objetos reconhecíveis na casa, achá-los e removê-los | O PR 0 está integrado, a migração não grava nada ao abrir (SC-028) e a abertura foi medida                                                                     |
| 2   | 005.3, 005.4 | Ajustar medidas, girar, posicionar e arrastar            | SC-003 e SC-015 conferidos, e a V-01 cumprida ou, se falhou, os cinco passos do R-16 feitos e decididos pelo responsável. `MAX_OBJECTS` não muda sem aprovação |
| 3   | 005.5        | Cor, nome, cópia e arquivos mobiliados                   | Ida e volta byte a byte e arquivos hostis recusados na tela                                                                                                    |
| 4   | 005.6        | —                                                        | Todos os critérios têm evidência ou pendência registrada                                                                                                       |

**Definition of Done do PR 0**:

- Nada muda em `packages/geometry`. Em `packages/renderer`, só o subcaminho novo, a lista de símbolos públicos, a dependência de `@repo/furniture` e a lista de importações permitidas no lint. Nada muda em `apps/web`.
- SC-021 provado no próprio PR 0 (T088), os tetos de triângulos nas combinações extremas e nos pontos de corte (T010, T098) e o isolamento de identidades entre coleções (T099).
- Todos os testes das SPECs 002 a 004 passam sem mudar valor esperado, inclusive os de `@repo/editor` com casas sem objetos.
- `@repo/furniture` sem dependência gráfica, de navegador ou de Node, provado pelos testes de barreira.
- `bench` do editor repetido: `proposeEdit` das operações da SPEC-004 sem piora acima de 25%; operações de objeto dentro do R-16.
- ADR-0012 aceita.
- CI verde, aprovação explícita do responsável e merge antes de qualquer outro PR (FR-191).

**Tamanho**: se o PR 0 passar de um tamanho revisável, vira PR 0a (005.0, só o pacote novo) e PR 0b (005.1). O PR 2 é o de maior risco de interação: se o arraste atrasar, 005.3 entra sozinha como PR 2 e 005.4 vira PR 2b (A6).

**Sessão com pessoa de fora** (P-21): depois do PR 2, quando inserir, ajustar, posicionar e girar já existem. Sem participante, segue com a pendência registrada (V-11).

**Até o PR 3**, duplicar e mudar cor e nome ainda não existem na tela. O formato 2 já grava e exporta tudo o que existe desde o PR 1 (A2), e o histórico cobre a primeira inserção (A3).
