# Implementation Plan: SPEC-006 — Spatial Validation

**Branch**: `006-spatial-validation` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Status**: **aprovado integralmente** pelo responsável em 2026-12-22, depois das rodadas 1 e 2, com os três pontos de medição. A implementação é autorizada PR a PR (G-08), e o PR 1 está autorizado

**Input**: Feature specification from `specs/006-spatial-validation/spec.md`

## Summary

Dizer, em `/visualizacao`, quais móveis se sobrepõem, atravessam paredes, ocupam vãos ou saem da casa, separando o que foi identificado do que é só possível, sem impedir nem mudar nada.

As regras ficam num pacote novo e puro, `@repo/spatial-validation`, que lê a casa pronta e devolve um relatório. A tela refaz o relatório inteiro depois de cada alteração confirmada e só o mostra enquanto ele corresponde à casa atual. Nenhum pacote existente muda, nada é gravado e não há dependência nova.

Decisões em [research.md](research.md), etapas em [delivery-stages.md](delivery-stages.md).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (`strict`) · Node.js 26.x · pnpm 11.29.1

**Primary Dependencies**: as do repositório: Next.js, React, Three.js, React Three Fiber, Drei e Zustand, só na tela. O pacote novo depende de `@repo/geometry` e `@repo/furniture`. **Nenhuma dependência nova** (NFR-007)

**Storage**: nenhum. O arquivo da casa continua na versão 2 (FR-170)

**Testing**: Vitest em `node`, com `fast-check` para propriedades. Playwright para fluxos. GPU real para aparência e medição

**Target Platform**: a das SPECs 004 e 005, a partir de 360 px de largura

**Project Type**: aplicação web e pacotes internos em monorepo

**Performance Goals**: SC-013 a SC-016. Análise em até 16 ms (p95) com 200 objetos na Casa F e em até 100 ms no pior caso. Operação e resultados em até 100 ms

**Constraints**: abertura no máximo 15 ms acima da `main`. Nenhuma análise durante o arraste. No máximo 2 chamadas de desenho para o destaque. CSP sem exceção nova. Zero rede

**Scale/Scope**: 1 pacote novo, 0 pacotes alterados, 1 página evoluída. Até 200 objetos, 200 paredes, 200 vãos e 19.900 pares

## Constitution Check

_GATE: avaliado antes da Phase 0 e reavaliado após a Phase 1._ Constitution **1.0.1**.

| Princípio                    | Verificação                                                                                | Pré-Phase 0 | Pós-Phase 1                                                |
| ---------------------------- | ------------------------------------------------------------------------------------------ | ----------- | ---------------------------------------------------------- |
| **I. Simplicidade (NN)**     | Sem física, índice espacial, Web Worker ou dependência. Um pacote novo, justificado abaixo | ✅          | ✅ Análise sempre completa, sem atualização parcial (R-10) |
| **II. Domínio independente** | Regras sem React, `three` ou navegador. Resultado derivado, fora da store e do histórico   | ✅          | ✅ (R-01, R-11)                                            |
| **III. Precisão**            | Milímetros sem arredondar, tolerância única e nomeada, certeza à parte da gravidade        | ✅          | ✅ A V-02 falhou e foi tratada, e não ignorada (R-03)      |
| **IV. IA**                   | Não se aplica                                                                              | ✅          | ✅                                                         |
| **V. Segurança (NN)**        | Custo de arquivo hostil válido, nomes que imitam avisos, resultado antigo                  | ✅          | ✅ (R-18). `SECURITY.md` atualizado na entrega             |
| **VI. Privacidade**          | Nada sai do navegador nem é gravado                                                        | ✅          | ✅                                                         |
| **VII. UX e acessibilidade** | Tudo em texto e por teclado, um anúncio, traço distinto pela forma                         | ✅          | ✅ (R-12, R-15, R-16)                                      |
| **VIII. Contratos**          | Relatório tipado, sem textos prontos                                                       | ✅          | ✅ [API](contracts/spatial-validation-api.md)              |
| **IX. Testabilidade**        | Valores à mão antes do código, propriedades, benchmark                                     | ✅          | ✅ [Fixtures](contracts/fixtures.md) já escritas           |
| **X. Spec-driven (NN)**      | Spec aprovada, ADR prevista, aprovação antes das tarefas                                   | ✅          | ✅ ADR-0013 na etapa 006.0                                 |

**Resultado**: sem violação. O pacote novo está em _Complexity Tracking_.

## Project Structure

### Documentation (this feature)

```text
specs/006-spatial-validation/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md · delivery-stages.md
├── checklists/requirements.md
├── contracts/
│   ├── spatial-validation-api.md
│   ├── fixtures.md
│   └── ui-spatial.md
├── tasks.md            # /speckit-tasks, ainda não criado
└── validation/         # evidências, na implementação
```

### Source Code (repository root)

```text
packages/spatial-validation/      # novo
├── src/
│   ├── analyze.ts                # relatório, ordem, identidade e contagem
│   ├── relations.ts · distances.ts · limits.ts · fixtures.ts
│   ├── solids/                   # objeto, parede, vão e área da casa em peças
│   ├── planar/                   # recorte, divisão em peças, sobreposição, afastamento
│   └── checks/                   # pares, paredes, vãos, limites, altura
├── tests/                        # contrato público, barreiras, README, propriedades
└── bench/                        # K1 a K5
packages/config/eslint/spatial-validation.js    # barreiras de importação

apps/web/features/house-viewer/
├── editor/spatial/               # hook da análise, resumo, lista, detalhe, textos, anúncio
├── editor/house-editor.tsx       # encaixa o resumo e a lista
├── editor/furniture/object-texts.ts    # aviso do P-19
└── scene/finding-highlight.tsx   # traço tracejado
apps/web/e2e/spatial-*.spec.ts
docs/adr/0013-*.md · docs/architecture.md · docs/design-system.md · SECURITY.md
```

**Structure Decision**: as regras viram pacote porque a barreira de importação só existe por pacote, e a Constitution trata a detecção de colisões como domínio próprio. A tela fica dentro da feature que já existe.

### Fluxo

```text
alteração confirmada / desfazer / refazer / abrir
   │  store.house (sem mudança no editor)
   ▼
hook da conferência ── sameSpatialInput? ─ sim ─► mantém o relatório; nomes vêm da casa atual
   │ não
   ▼
analyzeSpace({ project, analysis, objects }) ── derivados da casa e dos objetos, em WeakMap
   ▼
relatório + entrada que o gerou ──► resumo · lista · painel · destaque · anúncio
```

## Aprovações

Aprovados pelo responsável em 2026-12-22, com a A-07 revista na rodada 1. São o que o plano decide ou interpreta e que muda o que a pessoa vê, ou o que se mantém no repositório.

| #    | Item                                                                                                                              | Onde                                  | Se não for aprovado                                                 |
| ---- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------- |
| A-01 | Pacote novo `@repo/spatial-validation`, sem mudar os existentes                                                                   | R-01, R-02                            | As regras vão para o editor, que ganha uma segunda responsabilidade |
| A-02 | Paredes divididas em peças, porque a V-02 não se confirmou                                                                        | R-03                                  | Não há alternativa simples: 5,9% dos corpos gerados dariam erro     |
| A-03 | "Quanto afastar" considera os vãos: o móvel pode sair pela porta                                                                  | R-05                                  | O número junto a portas seria maior que o necessário                |
| A-04 | Resumo no topo da coluna da direita em telas largas e abaixo da cena nas demais                                                   | R-12, [tela](contracts/ui-spatial.md) | Outro lugar, desde que fora do painel que rola                      |
| A-05 | Em frente a portas, conta também o que está fora da casa, como pede o EC-79. O "fim da casa" do FR-067 só vale quando não há nada | R-09                                  | A porta da rua teria só um dos lados medido                         |
| A-06 | Lista por categoria, sem agrupar por móvel. O painel do móvel mostra o que é dele                                                 | R-13                                  | Outra regra de agrupamento, e de quem é o dono de cada par          |
| A-07 | **Revista na rodada 1.** Seis PRs, um por etapa (006.0 a 006.5), sem PR 0. Antes eram quatro                                      | [etapas](delivery-stages.md)          | Outra divisão                                                       |

## Revisão do plano — rodada 1 (2026-12-22)

| ID   | Decisão do responsável                                                                                                                                                                                                                                                            |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G-01 | Seis PRs. Sem limite rígido de linhas: cada um tem responsabilidade delimitada, testes, segurança e critério de conclusão próprios                                                                                                                                                |
| G-02 | Enquanto só móveis são conferidos, o resumo diz "Nenhum conflito entre móveis. Paredes e portas ainda não são conferidas." A ressalva fica no próprio resumo                                                                                                                      |
| G-03 | Tolerância de 1 mm sem exceção para quadros. O K-11 fica recolhido, fora da contagem, e não fala em sustentação                                                                                                                                                                   |
| G-04 | Vão com qualquer largura livre acima da tolerância está ocupado "em parte". Classifica-se pelo valor sem arredondar, e não se diz se alguém passa                                                                                                                                 |
| G-05 | Casa comum acima de 16 ms: a entrega para. Só o caso hostil acima de 100 ms: registrar, achar a causa, otimizar, medir de novo e propor. A SPEC-006 não fecha com revisão de meta pendente. Travamento, consumo sem controle, dado corrompido e resultado errado sempre bloqueiam |
| G-06 | Medições repetidas com a CPU limitada em 4× no Chrome. São informativas, não são meta nem equivalem a um aparelho real                                                                                                                                                            |
| G-07 | Sessão com pessoa de fora depois do PR 4 e antes do PR 5. O que ela revelar vira proposta, e não mudança automática. Sem participante, a entrega segue e o critério fica pendente                                                                                                 |

## Revisão do plano — rodada 2 (2026-12-22)

G-08 a G-15 são as respostas às perguntas Q8 a Q15, como G-01 a G-07 são as da Q1 à Q7.

| ID   | Decisão do responsável                                                                                                                                                                                                                                                                               |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G-08 | Dentro de um PR autorizado: implementar, commits, push, abrir o PR, corrigir falhas sem afrouxar testes, documentar e relatar. Parar antes do merge. Um "sim" ao relatório autoriza o merge e o início do PR seguinte, sem antecipar tarefas nem mudar escopo                                        |
| G-09 | Valor esperado diferente do calculado: parar a regra, recalcular sem usar o código, registrar a conta. Código errado se corrige. Valor errado só muda com aprovação, com o original, o proposto, a conta, a justificativa e o que é afetado. Regra ambígua vira pergunta. O que é independente segue |
| G-10 | Decisão técnica interna é do agente, com registro. Pede autorização o que muda texto aprovado, escopo, classificação, gravidade, certeza, tolerância, limite, meta, critério, contrato público, pacote existente, dependência, arquitetura, persistência ou segurança                                |
| G-11 | Casa comum: análise 16 ms, operação completa 100 ms. Caso hostil: análise 100 ms, operação completa medida sem meta, o que não autoriza travamento. Arraste: 33 ms no percentil 95                                                                                                                   |
| G-12 | Três execuções independentes, com a máquina livre. Vale a mediana das três, e as três são publicadas. Percentil calculado em cada execução. Execução só se invalida com interferência comprovada e registrada                                                                                        |
| G-13 | Bloqueadores e pendências externas em [etapas](delivery-stages.md#fechamento). A aprovação final é do responsável, por escrito                                                                                                                                                                       |
| G-14 | PR 3 inteiro, com commits por paredes, vãos, limites e altura. Divisão só com evidência e proposta aprovada                                                                                                                                                                                          |
| G-15 | O agente prepara roteiro, tarefas, critérios e formulário ao abrir o PR 4 e pergunta a data. O responsável conduz. Só se registra o que foi relatado. Sem data até o merge do PR 4, o PR 5 segue                                                                                                     |

## Condições a verificar

| #    | Situação                                                                                                                                                         |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V-01 | Aberta, com a regra do G-05. O protótipo, que é evidência exploratória e não benchmark, indica folga em casas comuns e pouca no muro com 200 vãos (73 ms de 100) |
| V-02 | **Não se confirmou.** Tratada pela divisão em peças                                                                                                              |
| V-03 | Valores escritos em [fixtures.md](contracts/fixtures.md). A revisão deles faz parte da aprovação deste plano                                                     |
| V-04 | Aberta. Medida já no primeiro PR                                                                                                                                 |
| V-05 | Ameaças listadas no R-18. Entram no `SECURITY.md` na implementação                                                                                               |
| V-06 | Abertas: pessoa de fora, teclado em Firefox e Safari reais, Edge e toque em aparelho                                                                             |

## Riscos

| Risco                                                        | Tratamento                                                                               |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| O pior caso passar de 100 ms com contatos, resultados e tela | Benchmark K1 a K5 desde a 006.0. Se passar, V-01: medir, otimizar, levar ao responsável  |
| Erro nas emendas entre peças                                 | União das peças no R-05, contorno original no R-07, propriedades com corpos não convexos |
| Resumo tirar altura do painel em 1280 × 704                  | Uma linha no estado normal; conferido nos tamanhos de `editor-layout.spec.ts`            |
| Primeiro PR dizer "nenhum conflito" sem conferir paredes     | O texto daquele PR lista paredes, vãos e limites como ainda não conferidos               |
| Relevo de portas e gavetas deixar "0,016 m livres"           | Registrado no R-08 e nas limitações                                                      |

## Complexity Tracking

| Desvio                       | Por que é necessário                                                                | Alternativa mais simples, e por que não                               |
| ---------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Um pacote a mais             | Barreira contra React, `three` e navegador, e contrato testável sem a tela (FR-005) | Pasta em `apps/web`: nada impediria a dependência da cena             |
| Segundo divisor de polígonos | O do renderer usa `three`, que o domínio não pode importar                          | Reusar o do renderer inverteria a dependência entre domínio e desenho |
