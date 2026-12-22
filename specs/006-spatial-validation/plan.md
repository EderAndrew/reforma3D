# Implementation Plan: SPEC-006 — Spatial Validation

**Branch**: `006-spatial-validation` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Status**: **aprovado** pelo responsável em 2026-12-22, com os itens A-01 a A-07. Nenhum código foi escrito. A implementação espera o `/speckit-analyze` e a autorização dela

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

Todos aprovados pelo responsável em 2026-12-22. São o que o plano decide ou interpreta e que muda o que a pessoa vê, ou o que se mantém no repositório.

| #    | Item                                                                                                                              | Onde                                  | Se não for aprovado                                                 |
| ---- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------- |
| A-01 | Pacote novo `@repo/spatial-validation`, sem mudar os existentes                                                                   | R-01, R-02                            | As regras vão para o editor, que ganha uma segunda responsabilidade |
| A-02 | Paredes divididas em peças, porque a V-02 não se confirmou                                                                        | R-03                                  | Não há alternativa simples: 5,9% dos corpos gerados dariam erro     |
| A-03 | "Quanto afastar" considera os vãos: o móvel pode sair pela porta                                                                  | R-05                                  | O número junto a portas seria maior que o necessário                |
| A-04 | Resumo no topo da coluna da direita em telas largas e abaixo da cena nas demais                                                   | R-12, [tela](contracts/ui-spatial.md) | Outro lugar, desde que fora do painel que rola                      |
| A-05 | Em frente a portas, conta também o que está fora da casa, como pede o EC-79. O "fim da casa" do FR-067 só vale quando não há nada | R-09                                  | A porta da rua teria só um dos lados medido                         |
| A-06 | Lista por categoria, sem agrupar por móvel. O painel do móvel mostra o que é dele                                                 | R-13                                  | Outra regra de agrupamento, e de quem é o dono de cada par          |
| A-07 | Quatro PRs, começando por um fluxo completo só entre móveis, sem PR 0                                                             | [etapas](delivery-stages.md)          | Outra divisão                                                       |

## Condições a verificar

| #    | Situação                                                                                                     |
| ---- | ------------------------------------------------------------------------------------------------------------ |
| V-01 | Aberta. O protótipo indica folga em casas comuns e pouca no muro com 200 vãos (73 ms de 100)                 |
| V-02 | **Não se confirmou.** Tratada pela divisão em peças                                                          |
| V-03 | Valores escritos em [fixtures.md](contracts/fixtures.md). A revisão deles faz parte da aprovação deste plano |
| V-04 | Aberta. Medida já no primeiro PR                                                                             |
| V-05 | Ameaças listadas no R-18. Entram no `SECURITY.md` na implementação                                           |
| V-06 | Abertas: pessoa de fora, teclado em Firefox e Safari reais, Edge e toque em aparelho                         |

## Riscos

| Risco                                                        | Tratamento                                                                               |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| O pior caso passar de 100 ms com contatos, resultados e tela | Benchmark K1 a K5 desde a 006.0. Se passar, V-01: medir, otimizar, levar ao responsável  |
| Erro nas emendas entre peças                                 | União das peças no R-05, contorno original no R-07, propriedades com corpos não convexos |
| Resumo tirar altura do painel em 1280 × 704                  | Uma linha no estado normal; conferido nos tamanhos de `editor-layout.spec.ts`            |
| Primeiro PR dizer "nenhum conflito" sem conferir paredes     | O texto daquele PR lista paredes, vãos e limites como ainda não conferidos               |
| Relevo de portas e gavetas deixar "0,02 m livres"            | Registrado no R-08 e nas limitações                                                      |

## Complexity Tracking

| Desvio                       | Por que é necessário                                                                | Alternativa mais simples, e por que não                               |
| ---------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Um pacote a mais             | Barreira contra React, `three` e navegador, e contrato testável sem a tela (FR-005) | Pasta em `apps/web`: nada impediria a dependência da cena             |
| Segundo divisor de polígonos | O do renderer usa `three`, que o domínio não pode importar                          | Reusar o do renderer inverteria a dependência entre domínio e desenho |
