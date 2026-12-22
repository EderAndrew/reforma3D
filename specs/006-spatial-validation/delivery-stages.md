# Etapas técnicas da SPEC-006

**Data**: 2026-12-22 · **Status**: aprovado com o plano em 2026-12-22 (A-07). Substitui a divisão preliminar 006.0 a 006.9, com os ajustes A1 a A6 da spec.

## Regras comuns

- **Toda etapa** entrega testes próprios, testes anteriores sem mudar valor esperado, segurança, teclado, textos, documentação e evidência em `validation/stage-N.md`.
- **Mudança visual**: as três verificações de design do projeto.
- **Em cada PR**: CI verde e merge só com autorização. O produto funciona, e a tela só diz que confere o que aquele PR confere.
- **Sem PR 0**: nenhum contrato existente é estendido (A4, R-02).

```text
006.0 ─► 006.1 ─► [PR 1] ─► 006.2 ─► 006.3 ─► [PR 2] ─► 006.4 ─► [PR 3] ─► 006.5 ─► [PR 4]
```

## Etapas

| Etapa                          | Escopo                                                                                                                                                                  | Requisitos principais                                                                                                  | Encerra quando                                                                                 |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **006.0** Domínio e móveis     | Pacote, barreiras, ADR-0013, relatório, identidade, ordem, tolerância, volumes e partes, K-01, K-02 e K-03, `sameSpatialInput`, fixtures A a D e I, benchmark           | FR-001 a FR-006, FR-010 a FR-012, FR-015 a FR-022, FR-030 a FR-037, FR-040, FR-100 a FR-103, FR-110 a FR-114           | Fixtures e propriedades passam; K1 e K2 medidos                                                |
| **006.1** Fluxo na tela        | Hook, resumo, lista, detalhe, seleção pelo resultado, 50 por vez, situações e falhas, anúncio, edição em andamento, aviso do P-19 na forma curta, o que não é conferido | FR-090, FR-091, FR-120 a FR-126, FR-130 a FR-133, FR-136 a FR-138, FR-160 a FR-164, FR-170 a FR-184, NFR-010 a NFR-015 | US-001, US-005 (entre móveis), US-007, US-009, US-010 e US-011 na tela; abertura medida (V-04) |
| **006.2** Casa                 | Peças de parede, vão e área da casa; K-04, K-05, K-06, K-08 a K-12; fixtures E a H, J e L                                                                               | FR-013, FR-014, FR-023, FR-024, FR-042, FR-043, FR-050 a FR-064, FR-070 a FR-077                                       | Fixtures passam, inclusive com corpo não convexo; K3 a K5 medidos                              |
| **006.3** Painel e destaque    | Resultados, encostados e ambientes ocupados no painel; traço tracejado; textos das categorias novas                                                                     | FR-032, FR-041, FR-073, FR-083, FR-104, FR-134, FR-150 a FR-153, NFR-016                                               | US-002, US-003 (vão), US-004, US-005 e US-008 na tela                                          |
| **006.4** Distâncias e filtros | Espaço em volta, frente de portas, distância pedida e K-07, filtros, "Próximo" e "Anterior", aviso do P-19 completo                                                     | FR-065 a FR-069, FR-080 a FR-085, FR-135                                                                               | US-006 e o resto da US-003 e da US-008                                                         |
| **006.5** Convergência         | Medição na tela com 200 objetos, memória, `SECURITY.md`, arquitetura, design system, READMEs, sessão com pessoa de fora, `/speckit-converge`                            | NFR-005, NFR-006, SEC-011, SEC-013, SC-013 a SC-016, SC-020, SC-024, SC-025                                            | Definition of Done da spec                                                                     |

SEC-001 a SEC-010, SEC-012, NFR-001 a NFR-004, NFR-007, NFR-008, FR-190 a FR-192 valem em todas.

## Pull requests

| PR   | Etapas        | O que a pessoa ganha                                                                             |
| ---- | ------------- | ------------------------------------------------------------------------------------------------ |
| PR 1 | 006.0 e 006.1 | Saber quais móveis ocupam o mesmo espaço. A tela diz que paredes e vãos ainda não são conferidos |
| PR 2 | 006.2 e 006.3 | Paredes, portas, janelas e limites, com destaque na cena                                         |
| PR 3 | 006.4         | Quanto sobra em volta dos móveis e em frente às portas                                           |
| PR 4 | 006.5         | Nada novo: medições, documentação e fechamento                                                   |

O PR 2 é o maior. Se passar do tamanho revisável, a 006.2 pode sair antes sem mudança visível.
