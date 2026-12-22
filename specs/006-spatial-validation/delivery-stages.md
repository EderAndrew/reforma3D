# Etapas técnicas da SPEC-006

**Data**: 2026-12-22 · **Status**: divisão em seis PRs aprovada na rodada 1 da revisão do plano (A-07 revista, G-01). Substitui a divisão em quatro PRs e a preliminar 006.0 a 006.9.

## Regras comuns

- **Toda etapa** entrega testes próprios, testes anteriores sem mudar valor esperado, segurança, teclado, textos, documentação e evidência em `validation/stage-N.md`.
- **Mudança visual**: as três verificações de design do projeto.
- **Em cada PR**: CI verde e merge só com autorização. O produto funciona, e a tela só diz que confere o que aquele PR confere.
- **Sem PR 0**: nenhum contrato existente é estendido (A4, R-02).

```text
PR 1 (006.0) ─► PR 2 (006.1) ─► PR 3 (006.2) ─► PR 4 (006.3) ─► sessão ─► PR 5 (006.4) ─► PR 6 (006.5)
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

| PR                         | Etapa | Tarefas                             | Qtd. | O que a pessoa ganha                                      |
| -------------------------- | ----- | ----------------------------------- | ---- | --------------------------------------------------------- |
| 1. Regras entre móveis     | 006.0 | T001 a T025                         | 25   | Nada visível                                              |
| 2. Resumo e lista          | 006.1 | T026 a T049                         | 24   | Saber quais móveis ocupam o mesmo espaço                  |
| 3. Paredes, vãos e limites | 006.2 | T050 a T073, T078, T081             | 26   | Paredes, portas, janelas, limites e altura na mesma lista |
| 4. Painel e destaque       | 006.3 | T074 a T077, T079, T080, T082, T083 | 8    | Ver no painel e na cena o que está envolvido              |
| Entre o 4 e o 5            | —     | T104                                | 1    | Sessão com pessoa de fora                                 |
| 5. Distâncias e filtros    | 006.4 | T084 a T099                         | 16   | Quanto sobra em volta dos móveis e em frente às portas    |
| 6. Fechamento              | 006.5 | T100 a T103, T105 a T108            | 8    | Nada novo                                                 |

As tarefas mantêm os números. T078, T081 e T104 mudaram de lugar: as duas primeiras porque a tela já mostra paredes no PR 3.

### Critérios de conclusão

| PR  | Conclui quando                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Tabelas A a D e I e propriedades passam; barreiras reprovam as amostras; 19.900 pares sem falha; K1 até 16 ms e K2 medido; o app não muda                                                |
| 2   | US-001, US-005 entre móveis, US-007, US-009, US-010 e US-011 na tela; ressalva do G-02 em todo resumo; armazenamento igual byte a byte; abertura e operação dentro do SC-013 e do SC-016 |
| 3   | Tabelas E a H, J e L passam, com corpo não convexo; casa mobiliada sem conflito nem atenção; ressalva do G-02 retirada; K1 até 16 ms e K3 a K5 medidos                                   |
| 4   | US-002, US-003 (vão), US-004, US-005 e US-008 (P1) completas; traço em até 2 chamadas de desenho; arraste dentro do SC-015                                                               |
| 5   | US-006 e o resto da US-003 e da US-008; nada gravado; operação ainda dentro do SC-013                                                                                                    |
| 6   | Definition of Done da spec; todas as metas cumpridas ou revistas com aprovação; pendências declaradas                                                                                    |

Em todos: portões e E2E completos, CI verde, `SECURITY.md` e documentação do que o PR criou, evidência em `validation/stage-N.md`.

### Checkpoints de desempenho

| PR  | O que se mede                                       | Regra                                       |
| --- | --------------------------------------------------- | ------------------------------------------- |
| 1   | Só a análise: K1 e K2                               | K1 acima de 16 ms para a entrega            |
| 2   | Operação até desenho e resultados; abertura         | Acima da meta para a entrega                |
| 3   | Só a análise: K1 a K5. Operação de novo             | K1 para a entrega; só o hostil segue o G-05 |
| 4   | Quadro do arraste e chamadas de desenho com o traço | Acima da meta para a entrega                |
| 5   | Operação com distâncias e distância pedida          | Acima da meta para a entrega                |
| 6   | Tudo de novo, e memória                             | Nenhuma revisão de meta pendente            |

As medições na tela dos PRs 2 a 6 são repetidas com CPU 4× e registradas à parte (G-06).

### Como medir (G-11, G-12)

| Medida                                  | Começa                                 | Termina                                                                   | Amostras por execução            | Número da execução                                 | Meta     |
| --------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------- | -------- |
| Análise, casa comum (K1)                | Chamada de `analyzeSpace`              | Retorno dela                                                              | 200, depois de 20 de aquecimento | Percentil 95                                       | 16 ms    |
| Análise, hostil (K2 a K5)               | Igual                                  | Igual                                                                     | 100, depois de 10 de aquecimento | Percentil 95                                       | 100 ms   |
| Operação completa, 200 móveis na Casa F | Evento de clique ou tecla que confirma | Quadro em que a cena foi redesenhada **e** o resumo já é o do estado novo | 20 por operação                  | O maior valor, porque o SC-013 diz "toda operação" | 100 ms   |
| Operação completa, hostil               | Igual                                  | Igual                                                                     | 20                               | Mediana e maior valor                              | Sem meta |
| Arraste, 200 móveis                     | Primeiro movimento                     | Soltar                                                                    | Ao menos 180 quadros             | Percentil 95                                       | 33 ms    |
| Abertura do editor                      | Método da SPEC-005                     | Método da SPEC-005                                                        | 28 de cada versão, intercaladas  | Diferença das medianas                             | 15 ms    |

- **Análise sem nada guardado**: cada amostra usa objetos e casa novos, porque as peças ficam em `WeakMap` (R-10). O tempo com as peças guardadas é registrado à parte.
- **Referência**: a mediana dos números das três execuções. As três ficam no registro.
- **Registro**: ambiente, navegador, configuração, cenário, amostras, aquecimento, cada execução, mediana e meta, em `validation/performance.md`.
- **CPU 4×**: mesmas medidas de tela, em tabela separada e sem meta. A análise é medida também dentro do navegador, porque o Vitest não aplica essa limitação.

### Fechamento

**Impedem a aprovação**: tarefa obrigatória aberta; achado do `/speckit-converge` sem solução ou avaliação formal; meta descumprida ou em revisão; CI vermelha; regressão; falha de segurança; violação da Constitution; divergência de valor esperado sem solução; requisito obrigatório sem evidência.

**Podem ficar pendentes, se declaradas**: sessão sem participante, teclado em Firefox real, teclado em Safari real, Edge, toque em aparelho real. Uma falha encontrada em qualquer uma delas é uma falha, e não uma pendência.

O fechamento registra em separado: implementação concluída, verificações executadas, verificações pendentes, limitações conhecidas e riscos remanescentes.

### Tamanho

O PR 3 continua sendo o maior: quatro grupos de regras sobre a mesma divisão da casa em peças. O PR 2 vem a seguir, com cinco arquivos de teste de tela. O PR 3 fica inteiro, com commits por grupo de regras (G-14).
