# Implementation Plan: SPEC-007 — Materials & Budget Engine

**Branch**: `007-materials-budget-engine` | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)

**Status**: **aprovado** pelo responsável em 2026-12-26, com A-01 a A-11 e os valores de [fixtures.md](contracts/fixtures.md)

**Input**: Feature specification from `specs/007-materials-budget-engine/spec.md`

## Summary

Dizer, em `/visualizacao`, quanto comprar de cada material e quanto custa o que tem preço, a partir das medidas da casa e do que a pessoa informou.

As regras ficam num pacote novo e puro, `@repo/materials-budget`. O que a pessoa informa vira uma quarta parte da casa no editor, com o mesmo histórico e a mesma gravação, no arquivo versão 3. O resultado é calculado por inteiro a cada mudança e nunca gravado. O dinheiro é em centavos inteiros, e as embalagens saem de conta exata. Sem dependência nova.

Decisões em [research.md](research.md), entrega em [delivery-stages.md](delivery-stages.md).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (`strict`, alvo ES2024) · Node.js 26.x · pnpm 11.29.1

**Primary Dependencies**: as do repositório. O pacote novo usa `@repo/geometry`, `@repo/furniture/catalog` e `zod`. **Nenhuma dependência nova**

**Storage**: IndexedDB que já existe, com o arquivo na **versão 3**, lendo 1 e 2

**Testing**: Vitest em `node`, com `fast-check`. Playwright para fluxos. GPU real para medição

**Target Platform**: a das specs anteriores, a partir de 360 px

**Project Type**: aplicação web e pacotes internos em monorepo

**Performance Goals**: SC-015 a SC-017: cálculo em até 16 ms (p95) na casa mobiliada e 50 ms no pior caso; alteração e total novo em até 100 ms

**Constraints**: abertura até 15 ms acima da `main`. Alteração financeira sem refazer casa, cena, móveis nem análise espacial. CSP sem exceção. Zero rede

**Scale/Scope**: 1 pacote novo, 1 estendido (`@repo/editor`), 1 página evoluída. Até 100 materiais, 3.000 aplicações, 200 ligações e 200 preços

## Constitution Check

_GATE: avaliado antes da Phase 0 e reavaliado após a Phase 1._ Constitution **1.0.1**.

| Princípio                    | Verificação                                                                          | Pré-Phase 0 | Pós-Phase 1                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------ | ----------- | ---------------------------------------------------------------------------------- |
| **I. Simplicidade (NN)**     | Sem biblioteca decimal, worker, cache ou otimização de compra                        | ✅          | ✅ Cálculo sempre completo, sem estados de espera (R-08)                           |
| **II. Domínio independente** | Regras sem React, `three` ou navegador. Casa como fonte única                        | ✅          | ✅ Só o informado é gravado (R-01, R-05)                                           |
| **III. Precisão**            | Dinheiro sem ponto flutuante, ADR obrigatória, preço ausente ≠ zero, sem mão de obra | ✅          | ✅ Inteiros e conta exata (R-02, R-03), ADR-0014 no PR 1                           |
| **IV. IA**                   | Não se aplica                                                                        | ✅          | ✅                                                                                 |
| **V. Segurança (NN)**        | Arquivo hostil, limites, texto que imita aviso                                       | ✅          | ✅ (R-13)                                                                          |
| **VI. Privacidade**          | Gastos só no navegador, fora de console, URL e mensagens                             | ✅          | ✅                                                                                 |
| **VII. UX e acessibilidade** | Orçamento fora do canvas, por teclado, em 360 px                                     | ✅          | ✅ [Tela](contracts/ui-budget.md)                                                  |
| **VIII. Contratos**          | Dados validados e versionados                                                        | ✅          | ✅ [API](contracts/materials-budget-api.md), [arquivo](contracts/house-file-v3.md) |
| **IX. Testabilidade**        | Valores à mão antes do código, propriedades, migração testada                        | ✅          | ✅ [Fixtures](contracts/fixtures.md) escritas e refeitas em frações                |
| **X. Spec-driven (NN)**      | Spec aprovada, ADRs previstas, extensão com aprovação                                | ✅          | ✅ ADR-0014 e ADR-0015 antes do código que depende delas                           |

**Resultado**: sem violação. Refeito em 2026-12-26, depois das rodadas G-18 a G-27: continua sem violação. O pacote novo e a extensão estão em _Complexity Tracking_.

## Project Structure

### Documentation (this feature)

```text
specs/007-materials-budget-engine/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md · delivery-stages.md
├── checklists/requirements.md
├── contracts/
│   ├── materials-budget-api.md · editor-budget.md · house-file-v3.md
│   ├── precision.md · limits.md · fixtures.md
│   └── ui-budget.md
├── tasks.md            # /speckit-tasks, ainda não criado
└── validation/         # evidências, na implementação
```

### Source Code (repository root)

```text
packages/materials-budget/        # novo
├── src/
│   ├── budget.ts                 # formato, conferência, identidade
│   ├── calculate.ts              # relatório, consolidação, totais
│   ├── bases.ts                  # superfícies, ponta livre, rodapé, avisos de medida
│   ├── exact.ts                  # embalagens e divisão de centavos
│   └── input.ts · limits.ts · object-groups.ts · fixtures.ts
├── tests/                        # contrato público, barreiras, README, propriedades
└── bench/                        # K1 a K3
packages/config/eslint/{materials-budget,editor}.js
packages/editor/src/              # house, assemble, history, house-file, object-edits, edits
└── budget-edits.ts               # novo

apps/web/features/house-viewer/editor/
├── budget/                       # alternância, total, lista, formulário, explicação, anúncio
├── house-editor.tsx · selection-panel.tsx · pending-value.ts
└── furniture/object-panel.tsx    # preço
apps/web/e2e/budget-*.spec.ts
docs/adr/0014-*.md · docs/adr/0015-*.md · docs/architecture.md · docs/design-system.md · SECURITY.md
```

**Structure Decision**: as regras viram pacote porque a barreira de importação só existe por pacote. As operações ficam no editor, que é o dono do histórico e da gravação. A tela fica na feature que já existe.

### Fluxo

```text
campo ── parseDecimal / parsePrice ─► proposeEdit("budget-…")
                                          │ checkBudget + intenção
                                          ▼
                       House { project, appearance, objects, budget } ─► histórico, fila de gravação (versão 3)
                                          │ projeto, análise, objetos (com ambiente), orçamento
                                          ▼
                              calculateBudget ─► total · lista · explicação · anúncio
```

## Aprovações

| #    | Item                                                                                                                                                      | Onde                                                                        | Se não for aprovado                                        |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------- |
| A-01 | Pacote novo, importado também pelo editor, só no formato                                                                                                  | R-01                                                                        | As regras vão para o editor, com duas responsabilidades    |
| A-02 | Contrato exato da extensão do editor (E-01) e da versão 3 (E-02), com oito pontos de teste trocando a versão desconhecida de 3 para 4                     | [editor](contracts/editor-budget.md), [arquivo](contracts/house-file-v3.md) | Sem isso, não há como gravar o orçamento                   |
| A-03 | **Muda o P-21**: até 3.000 aplicações, e não 5.000, e até 200 ligações de auxiliares, que faltavam                                                        | R-10                                                                        | Com 5.000, a conta do pior arquivo passa do tamanho máximo |
| A-04 | Valores guardados em inteiros e embalagens em `BigInt` (ADR-0014)                                                                                         | R-02, R-03                                                                  | Biblioteca decimal, com dependência nova                   |
| A-05 | O orçamento só é anunciado se tem material aplicado ou preço, ou se está aberto                                                                           | R-12                                                                        | Todo móvel inserido anunciaria "1 item sem preço"          |
| A-06 | Clicar na cena com "Orçamento" aberto leva a "Casa"                                                                                                       | R-12, [tela](contracts/ui-budget.md)                                        | O resultado do clique ficaria escondido                    |
| A-07 | Sete PRs, com domínio e arquivo antes da primeira tela                                                                                                    | [etapas](delivery-stages.md)                                                | Outra divisão                                              |
| A-08 | "Confira o preço" só quando o tamanho muda de fato                                                                                                        | R-05                                                                        | Confirmar a mesma medida também pediria conferência        |
| A-09 | Regras de trabalho da SPEC-006 (G-05, G-08 a G-10, G-12): parar antes do merge, valor esperado só muda com aprovação, decisão técnica interna é do agente | [SPEC-006](../006-spatial-validation/plan.md)                               | Outras regras de autorização                               |
| A-10 | Recusar a operação de orçamento que deixaria a casa grande demais para gravar, aceitando sempre a que diminui uma casa já acima do máximo                 | [limites](contracts/limits.md)                                              | A operação é aceita, e a gravação falha depois             |
| A-11 | Consumo positivo pede ao menos 1 embalagem (J12, FR-062)                                                                                                  | [precisão](contracts/precision.md)                                          | Até 1 mm² daria 0 embalagens                               |

## Revisão do plano: rodada 1 (2026-12-26)

| ID   | Decisão do responsável                                                                                                                                   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G-01 | Pacote novo, sem dependência externa, com recálculo completo. Cache, worker ou atualização parcial só com evidência (A-01)                               |
| G-02 | Centavos e mm² aprovados, com as áreas não inteiras e as sondagens documentadas (A-04): [precision.md](contracts/precision.md)                           |
| G-03 | Versão 3, lendo 1 e 2. Nos testes, a desconhecida passa da 3 para a 4, e a gravada, da 2 para a 3. Nenhuma asserção sem relação muda (A-02)              |
| G-04 | 3.000 aplicações e 200 ligações, com justificativa, pior projeto e testes de fronteira (A-03): [limits.md](contracts/limits.md)                          |
| G-05 | Proteção de trechos externos mantida, simples e com teste. A sondagem não prova impossibilidade                                                          |
| G-06 | Anúncio só em uso ou aberto; erros pedidos pela pessoa sempre anunciados (A-05)                                                                          |
| G-07 | Clicar na cena leva a "Casa", com seleção, câmera e foco definidos, sem perder valor digitado (A-06)                                                     |
| G-08 | Metas mantidas, com mais medidas, pelo método da SPEC-006: [etapas](delivery-stages.md)                                                                  |
| G-09 | Sete PRs, e a sessão entre o 5 e o 6, conduzida pelo responsável (A-07)                                                                                  |
| G-10 | Método das fixtures aprovado, com o procedimento da SPEC-006 para divergências. Os **valores** esperam a leitura de [fixtures.md](contracts/fixtures.md) |

## Revisão do plano: rodada 2 (2026-12-26)

| ID   | Decisão do responsável                                                                                                                                                                                                  |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G-11 | "Confira o preço" só quando uma dimensão muda de fato. O preço nunca é reajustado, e posição, giro, elevação, nome e aparência não o afetam. A marca segue histórico e gravação (A-08)                                  |
| G-12 | Regras da SPEC-006 mantidas. Autorizado um PR, o agente implementa, faz commit, push, abre e corrige, e para antes do merge. Escopo, contratos, dependências, limites, metas e valores esperados pedem aprovação (A-09) |
| G-13 | A-10 com recuperação aos poucos: [limits.md](contracts/limits.md)                                                                                                                                                       |
| G-14 | Precisão aprovada, com arredondamento e desempate documentados: [precision.md](contracts/precision.md)                                                                                                                  |
| G-15 | Recusa por limite testada com limite reduzido, pela mesma função da produção                                                                                                                                            |
| G-16 | Duplicar copia o preço, e inserir nunca herda. É o P-12, já aprovado: F3 e F4 não mudam                                                                                                                                 |
| G-17 | Aceite final: regra do J12, valores esperados congelados, com J13 a J16, e autorização do `/speckit-tasks`                                                                                                              |
| G-18 | B10, B11 e C9 aprovados e congelados                                                                                                                                                                                    |
| G-19 | Teste curto e informal depois do PR 3, só com tinta. Sem participante, o responsável decide se o PR 4 começa: [etapas](delivery-stages.md)                                                                              |
| G-20 | Ajuda em cada campo, com o que é e onde achar, sem números (FR-019)                                                                                                                                                     |
| G-21 | Preço por m² em piso (PR 4) e revestimento (PR 6), guardando só o preço da caixa. O arquivo não muda (FR-076, muda o P-10)                                                                                              |
| G-22 | Na exportação, só o aviso, antes de exportar. Exportar sem preços fica para o futuro                                                                                                                                    |
| G-23 | Cor e material continuam separados, sem aviso ao pintar. O teste curto diz se a indicação de superfícies sem material basta                                                                                             |
| G-24 | J17 a J23 congelados. Preço por m²: um arredondamento, meio centavo para cima, e recusa do que viraria zero                                                                                                             |
| G-25 | O aviso de conferir o preço da caixa aparece só na edição e não é guardado. O dos móveis continua guardado                                                                                                              |
| G-26 | Três critérios de problema relevante no teste curto: [etapas](delivery-stages.md)                                                                                                                                       |
| G-27 | Só resumos anônimos no repositório público. As anotações originais ficam com o responsável                                                                                                                              |

## Contradições e correções

| #    | Ponto                                                                                                          | Tratamento                                                                   |
| ---- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| X-01 | O plano dizia "cerca de 1.000 aplicações" na malha de 200 paredes. São 476: a conta incluía lados sem ambiente | Corrigido em [limits.md](contracts/limits.md)                                |
| X-02 | Os limites de contagem não garantem a gravação de um arquivo hostil. Já era assim com as cores                 | A-10                                                                         |
| X-03 | Pede-se teste com 3.000 aplicações, mas não conheço casa válida com tantos lados                               | Fronteira testada no domínio, e a recusa inteira, no editor com limite menor |
| X-04 | "Áreas em mm²" vale como inteiro só para o que se digita. As medidas da casa têm fração                        | [precision.md](contracts/precision.md)                                       |
| X-05 | "Arredondamento exato" convive com o resíduo de 1 mm², que a spec já pede (FR-062)                             | Dito no contrato, com teste dos dois lados                                   |
| X-06 | O orçamento não pode bloquear edições (FR-003), mas a A-10 recusa operações                                    | A A-10 só vale para operações do próprio orçamento                           |
| X-07 | O resumo do PR 5 dizia "preço nunca herdado", o que parecia negar a cópia ao duplicar                          | Só o texto estava errado. Agora: "objeto inserido nunca herda preço"         |

## Condições a verificar

| #    | Situação                                                                                                                                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V-01 | Aberta. O protótipo indica muita folga no cálculo (0,4 ms no pior caso). A tela com 200 objetos é medida nos PRs 3 e 5                                        |
| V-02 | Cumprida. Valores de [fixtures.md](contracts/fixtures.md) refeitos com frações exatas e aprovados                                                             |
| V-03 | **Não foi encontrado** nenhum caso, em 2.297 alterações aceitas e um caso construído. O FR-028 fica como proteção testada (R-06)                              |
| V-04 | **Medida.** Uma casa no limite, com identidades como as do app, usa 24% do máximo. Um arquivo hostil pode não caber: A-10. Refeita com o formato real no PR 2 |
| V-05 | ADR-0014 no PR 1 e ADR-0015 no PR 2, antes do código. O conteúdo é o de R-02 a R-05 e R-10                                                                    |
| V-06 | Ameaças em R-13. Entram no `SECURITY.md` nos PRs que criam cada superfície                                                                                    |

## Riscos

| Risco                                                    | Tratamento                                                               |
| -------------------------------------------------------- | ------------------------------------------------------------------------ |
| Regressão no editor, com a casa ganhando uma parte       | PR 2 só com isso; todos os testes anteriores; intenção cobre o orçamento |
| Pouca folga na operação com 200 objetos (cerca de 15 ms) | Cálculo pequeno; medir no PR 3; saída pronta no R-08                     |
| Formato versão 3 com tipos que a tela ainda não cria     | Conferência completa desde o PR 1; a tela diz o que ainda não calcula    |
| Formulário longo a 24rem                                 | Só os campos do tipo; salvar incompleto; sessão antes da P2              |
| Quem voltar a uma versão anterior do app não abre a casa | Igual à versão 2 (ADR-0012): nada é apagado sem escolha                  |

## Complexity Tracking

| Desvio                  | Por que é necessário                                              | Alternativa mais simples, e por que não                                              |
| ----------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Um pacote a mais        | Barreira contra React e navegador, e contrato testável sem a tela | Pasta em `apps/web`: o editor não poderia conferir o formato                         |
| `BigInt` nas embalagens | A conta comum compra uma caixa a mais em casos comuns             | Arredondar o quociente: esconde diferenças reais conforme o número de casas decimais |
| Preço fora do objeto    | Dentro, refaria a análise espacial e mudaria um formato fechado   | Campo no objeto: contraria o FR-122                                                  |
