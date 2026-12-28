# Etapas da SPEC-007

**Data**: 2026-12-26 · **Status**: sete PRs aprovados pelo responsável em 2026-12-26 (A-07). Substitui a organização preliminar 007.0 a 007.9, com os ajustes A1 a A6 da spec.

```text
PR 1 ─► PR 2 ─► PR 3 (primeira tela) ─► teste curto ─► PR 4 ─► PR 5 ─► sessão ─► PR 6 ─► PR 7
```

| PR  | Etapa                        | Escopo                                                                                                                                               | O que a pessoa ganha                          |
| --- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 1   | **007.0** Domínio            | Pacote, barreiras, ADR-0014, formato completo, conferência, números digitados, conta exata, tinta (RC-01, RC-02, RC-06 a RC-10), fixtures A, B, E, J | Nada visível                                  |
| 2   | **007.1** Casa e arquivo     | ADR-0015, `House.budget`, operações, preço que acompanha o objeto, intenção, histórico, versão 3, `SECURITY.md`, fixtures I e L                      | Nada visível. A casa passa a ser gravada na 3 |
| 3   | **007.2** Tinta na tela      | Alternância, formulário de tinta, aplicação em lado e ambiente, latas, custo, explicação, avisos de medida, anúncio, estimativa                      | Saber quantas latas comprar e quanto custam   |
| 4   | **007.3** Pisos e pendências | Piso (RC-03), pendências com atalho ao campo, lista de compras, por categoria e por ambiente, fixtures C, G, H                                       | Piso, lista e divisão por ambiente            |
| 5   | **007.4** Preços de objetos  | Preço, "a conferir", "Não vou comprar", grupos, fora dos ambientes, fixture F                                                                        | Orçamento com os móveis. **P1 completa**      |
| —   | Sessão com pessoa de fora    | SC-022, junto das pendentes das SPECs 004 a 006 (P-23)                                                                                               | —                                             |
| 6   | **007.5** P2                 | Revestimento, com área informada, rodapé (RC-04), auxiliares (RC-05), fixtures C6 a C8 e D                                                           | Revestimento, rodapé, argamassa e rejunte     |
| 7   | **007.6** Convergência       | Medições finais, memória, acessibilidade, documentação, `/speckit-converge`                                                                          | Nada novo                                     |

**Regras comuns**: cada PR com testes próprios, segurança, teclado, textos, documentação e evidência em `validation/stage-N.md`; as três verificações de design nas mudanças visuais; CI verde; valores esperados anteriores sem mudança, salvo os da versão do arquivo, no PR 2; merge só com autorização.

**Por que o arquivo vem antes da tela**: um material visível que some ao recarregar seria perda de dado.

## Conclui quando

| PR  | Critério                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Fixtures e propriedades passam; 10.000 combinações iguais à conta exata (SC-003); barreiras reprovam as amostras; K1 e K2 medidos com tinta                            |
| 2   | Arquivos 1 e 2 abrem como hoje; abrir não grava; hostis recusados; V-04 confirmada; objeto inserido nunca herda preço, e duplicado copia; A-10 medida; abertura medida |
| 3   | US-001, US-002, US-009, US-010, US-011 e US-013 para tinta, por teclado e a 360 px; SC-011 conferido                                                                   |
| 4   | US-003 (piso), US-006, US-007 e US-008; somas iguais até o centavo                                                                                                     |
| 5   | US-005; operação com 200 objetos com preço dentro da meta                                                                                                              |
| 6   | US-003 (revestimento) e US-004                                                                                                                                         |
| 7   | Definition of Done da spec                                                                                                                                             |

## Desempenho

Método, amostras, três execuções e mediana iguais aos da [SPEC-006](../006-spatial-validation/delivery-stages.md#como-medir-g-11-g-12).

| Medida                                                                  | Meta                   | PRs           |
| ----------------------------------------------------------------------- | ---------------------- | ------------- |
| Cálculo, K1                                                             | 16 ms, p95             | 1, 4, 5, 6, 7 |
| Cálculo, K2 e K3                                                        | 50 ms, p95             | 1, 6, 7       |
| Alteração de preço, material ou aplicação até o total novo, 200 objetos | 100 ms, maior valor    | 3, 5, 7       |
| Operações da SPEC-006, com orçamento cheio                              | 100 ms, maior valor    | 3, 5, 7       |
| Abertura contra a `main`                                                | 15 ms                  | 2, 3, 7       |
| Alteração geométrica com orçamento cheio, até o total novo              | 100 ms, maior valor    | 3, 7          |
| Tarefas longas numa alteração só financeira                             | Nenhuma acima de 50 ms | 3, 5, 7       |
| Memória depois de 100 alterações de orçamento                           | ± 5% (SC-018)          | 7             |
| Casa no limite: operação, importação e exportação                       | Medida, sem meta       | 2, 7          |
| Gravar e ler a versão 3, 200 objetos e orçamento cheio                  | As da versão 2         | 2             |

Acima da meta: a entrega para, registra a causa e leva ao responsável. Nenhum limite existente é reduzido.

Em toda medição de tela, a "Conferência do espaço" fica ligada. Nas alterações só financeiras, o teste também confere: zero cenas novas, zero análises da casa e do espaço, mesma câmera.

## Segurança, testes e documentação por PR

| PR  | Segurança                                                    | Documentação                              |
| --- | ------------------------------------------------------------ | ----------------------------------------- |
| 1   | Faixas, contagens, entradas hostis no domínio                | ADR-0014, README do pacote, arquitetura   |
| 2   | Arquivo hostil, migração, falha na troca, limites            | ADR-0015, `SECURITY.md`, README do editor |
| 3   | Nomes que imitam aviso, nada em console ou rede              | Design system                             |
| 4   | Homônimos e textos longos na lista                           | Design system                             |
| 5   | Objeto inserido nunca herda preço de outro, valores extremos | `SECURITY.md`, roteiro da sessão          |
| 6   | Ciclo entre auxiliares, área informada                       | README do pacote                          |
| 7   | Revisão da análise de ameaças                                | Tudo conferido                            |

**Entrega parcial**: a tela só fala do que aquele PR calcula, e "O que não está incluído" cita o resto.

## Teste curto, depois do PR 3

Informal, só com tinta, e **não vale como SC-022**. Ao abrir o PR 3, o agente entrega `validation/early-test.md` com roteiro e ficha em branco. O responsável conduz, dando objetivos e não passos ("descubra quanta tinta comprar para a sala"), e anota sem o nome da pessoa.

Observar se ela: separa cor da cena e material; cadastra a tinta; acha os dados do produto; entende rendimento, demãos, margem e embalagem; aplica às paredes; lê a diferença entre necessário, compra e custo; e percebe as superfícies sem material.

- **Problema relevante**, sem ajuda: a pessoa não chega à quantidade de latas; confunde o necessário com a compra; ou acha que mudar a cor da parede já a pôs no orçamento. Qualquer um segura o formulário de piso até a decisão do responsável, com as correções propostas pelo agente.
- **Outras dificuldades** são registradas e não param o PR 4. Segurança, perda de dado, acessibilidade obrigatória e regressão seguem os bloqueios de sempre.
- **Sem participante**: a pendência é registrada, e o responsável decide se o PR 4 começa.

## Privacidade de quem participa

O repositório é público. Vale para o teste curto e para a sessão: entra nele **só um resumo anônimo**, do que a pessoa conseguiu e onde travou. Nunca nome, idade, relação pessoal, contato, foto, gravação ou fala que identifique. As anotações originais ficam com o responsável, fora do repositório.

## Sessão com pessoa de fora

Entre os PRs 5 e 6. Ao abrir o PR 5, o agente entrega `validation/session.md` com roteiro, tarefas do SC-022, critérios e ficha de observação em branco, e pergunta a data. O responsável conduz. Só se registra o que ele relatar. Sem participante até o merge do PR 5, o PR 6 segue, e o SC-022 fica pendente à vista. O que a sessão revelar vira proposta.

## Pendências que não impedem o fechamento, se declaradas

Sessão sem participante, teclado em Firefox e Safari reais, Edge, toque em aparelho real e leitor de tela. Uma falha encontrada em qualquer uma é falha, e não pendência.
