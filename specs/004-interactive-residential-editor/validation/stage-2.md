# Evidência: etapa 004.2 — Editar medidas e voltar atrás (PR 2)

**Status**: código e verificações locais concluídos em 2026-12-14. Os três PRs estão abertos. A sessão com uma pessoa (T065) foi feita, com o critério 3 pendente. Falta a integração. Registro por tarefa, na ordem em que foram feitas.

**Ambiente**: MacBook Air, Apple M4, macOS (Darwin 27.2.0), Node.js 26.15.0, pnpm 11.29.1.

## Testes da SPEC-003 afetados

Cada teste que existia antes da SPEC-004 e precisou mudar, com o motivo. Nenhum valor esperado de fixture foi alterado para combinar com o código.

### T044: aviso de divergência com a cota não revisada (FR-074, FR-075, C-10)

Antes, só uma cota **revisada** que diferia do desenho dava o aviso "Há medidas que diferem do desenho", porque o Geometry Core só aponta como problema a cota confirmada (L-16). Agora o aviso vale para qualquer cota que a classificação dá como divergente, revisada ou não, com o mesmo texto.

| Teste                                                                        | Arquivo                                                      | Mudança                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "detalha a divergência não confirmada sem dizer que as medidas não combinam" | `apps/web/features/house-viewer/measurement-notices.test.ts` | Trocado por "uma cota não revisada que difere do desenho dá o aviso de divergência, neutro, e o de medidas não revisadas". Esperava só `unconfirmed`, e agora espera `inconsistent` e `unconfirmed`, nessa ordem. O contrário do que o teste dizia passou a ser a regra |
| "confirma as medidas da casa de referência, sem nenhum detalhe"              | idem                                                         | `toEqual` virou `toMatchObject`: o resultado ganhou `dimensions`, a lista de todas as cotas (FR-102). Os avisos e os detalhes esperados são os mesmos                                                                                                                   |
| "avisa que há medidas não confirmadas na Fixture P"                          | idem                                                         | O mesmo                                                                                                                                                                                                                                                                 |
| "não chama de confirmada uma casa vazia (EC-01)"                             | idem                                                         | O mesmo                                                                                                                                                                                                                                                                 |
| "mostra a medida informada, a do desenho e a diferença da Fixture I"         | idem                                                         | Ganhou `declaredMm: 5050`, o valor que a confirmação leva como valor mostrado (D-13). Os demais campos são os mesmos                                                                                                                                                    |

Testes novos: aviso igual com a cota revisada ou não, cota não revisada que combina com o desenho não avisa, voltar a até 1 cm tira o aviso (EC-36), lista de todas as cotas e lista vazia.

Também por causa do aviso com trecho, valores, diferença e situação (FR-103):

| Teste                                                             | Arquivo                                      | Mudança                                                                                                             |
| ----------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| "avisa que as medidas não combinam na Fixture I"                  | `measurement-notices.test.ts`                | `toEqual` virou `toMatchObject`: o aviso ganhou `lines`, uma frase por cota                                         |
| "a Fixture I traz a medida informada, a do desenho e a diferença" | `apps/web/e2e/visualization-notices.spec.ts` | Esperava "O desenho não foi alterado.", e agora espera o fim da frase do contrato. `/verificacao` usa o mesmo texto |

## US-003 (T041 a T051)

| Roteiro                               | Como foi conferido                                                           | Resultado                                                                                                                      |
| ------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| V7, as alterações de E6               | `edits.test.ts` e `editor-measures.spec.ts`, com os valores de `fixtures.md` | Aprovado, menos a última linha de E6: ela parte do E1, que é deslocar parede (004.4). As recusas de E5 pela tela são da US-004 |
| V8, valor pendente                    | `pending-value.test.ts` e `editor-measures.spec.ts`                          | Aprovado ao trocar a seleção. Com desfazer e refazer, só a regra foi testada: os botões são da T056                            |
| V9, cota de 4,05 com 3,975 no desenho | `editor-measures.spec.ts`                                                    | Aprovado. O aviso continua, com a situação, e nenhuma parede se move                                                           |
| V20, altura em todas as paredes       | `edits.test.ts` e `editor-measures.spec.ts`                                  | E12 aprovada. Desfazer de uma vez foi testado no pacote, e pela tela fica para a T057. O nome do projeto é de outra história   |
| SC-022, digitar não refaz a cena      | `editor-measures.spec.ts`                                                    | Nenhum buffer apagado ao digitar                                                                                               |

A câmera foi comparada por imagem ao mudar uma cota. Depois de mudar a altura, a imagem muda mesmo com a câmera parada, e o e2e só confere o modo. A posição continua coberta por `camera-keeping.test.ts`.

### Verificação de design

- **`gemini-frontend-design`**: três tamanhos de texto, uma ação principal por campo, só quando há valor digitado, sem etiquetas decorativas. Nenhum estado depende só da cor.
- **`modern-web-guidance`** (guia `dialog`): `<dialog>` nativo com `showModal()`, sem `role` nem armadilha de foco próprias. Fechar com `Esc` é continuar editando.
- **Chrome DevTools**, em 1440 px e 390 px: sem rolagem lateral, console só com o aviso conhecido de `THREE.Clock`, fonte da própria origem, e Lighthouse (instantâneo, 390 px, com um campo recusado) com 100 em acessibilidade, boas práticas e SEO.

Defeitos que só apareceram ao olhar a tela, já corrigidos:

- O guia da cena tinha as cores do destaque, e a seta parecia uma travessa da porta. Agora ela sai da borda que se move, em amarelo com contorno escuro.
- O aviso abria com o foco em "Descartar": um `Enter` apagaria o valor. O foco começa em "Continuar editando", com teste.

### Diferenças para o contrato e pendências

- **Ajuda da largura**: o contrato diz "Cresce para o lado do canto com [parede]. A outra ponta fica parada." A tela diz qual ponta fica parada, e que a abertura cresce para o outro lado. O canto conhecido pelo Geometry Core (G5) é o da ponta parada, o mesmo da posição.
- **Motivos de recusa**: fora a entrada inválida e a faixa, o texto ainda é geral ("Esta mudança não cabe na casa."). Os motivos com a abertura e a parede são da T052 e da T053.
- **Desempenho**: a abertura não foi medida de novo. A medição da etapa é a T062.

As três pendências foram resolvidas depois: os motivos na US-004, desfazer pela tela na US-006 e o desempenho na T062 ([performance.md](performance.md)).

## US-004, US-006 e US-007 (T052 a T061)

| Roteiro                                 | Como foi conferido                                                                 | Resultado                                                                                                                         |
| --------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| V7, as recusas de E5                    | `rejection-texts.test.ts`, `editor-rejections.spec.ts` e `editor-openings.spec.ts` | Aprovado nas recusas desta etapa. Cada uma diz o motivo, e casa, histórico e câmera não mudam. As de deslocar parede são da 004.4 |
| V8, valor pendente e desfazer           | `editor-history.spec.ts` e `editor-rejections.spec.ts`                             | Aprovado pela tela. Aplicar antes de desfazer não desfaz nada                                                                     |
| V9, cota de 4,05 com 3,975 no desenho   | `editor-measures.spec.ts`                                                          | Aprovado                                                                                                                          |
| V20, todas as paredes e nome do projeto | `editor-measures.spec.ts`, `editor-history.spec.ts` e `editor-openings.spec.ts`    | Aprovado. Um passo cada. 2,00 m é recusado inteiro, com a parede e a abertura                                                     |
| EC-53, 100 alterações                   | `editor-lifecycle.spec.ts`                                                         | Aprovado, depois de corrigir um vazamento                                                                                         |

### Testes da SPEC-004 que mudaram

Nenhum é da SPEC-003, e nenhum valor esperado de fixture mudou.

| Teste                                             | Arquivo                                                | Motivo                                                                                         |
| ------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Painel do ambiente sem campo de texto             | `apps/web/e2e/editor-inspector.spec.ts`                | O nome do ambiente passou a ser um campo (FR-100). É o único                                   |
| Posição da porta                                  | `editor-inspector.spec.ts` e `editor-measures.spec.ts` | A posição virou campo (FR-064). O valor, 0,50, é o mesmo                                       |
| Selecionar clicando na vista superior (SC-001)    | `apps/web/e2e/editor-selection.spec.ts`                | A barra ficou mais alta, e a parede sul saía da janela. A janela do teste passou a 1280 × 1000 |
| Varredura de cliques na visão 3D (SC-001, SC-002) | `apps/web/e2e/editor-selection.spec.ts`                | Limite de tempo de 90 para 180 s. Ver o encerramento                                           |

### Verificação de design

Feita na barra, nos campos de nome, em Desfazer e Refazer e na posição da abertura.

- **`gemini-frontend-design`**: a página abre direto no trabalho, sem etiquetas decorativas, com uma ação principal por campo, só quando há valor digitado.
- **`modern-web-guidance`** (guias `forms`, `accessibility` e `ime-safe-enter-submit`): rótulo visível em todo campo, ajuda e erro ligados a ele, erro só depois de aplicar. Achado corrigido: no campo de nome, `Enter` também confirma a composição de texto (acentos e outros métodos de entrada), e agora isso não aplica o nome. Sem teste automático.
- **Chrome DevTools**, em 1440 px e 390 px: sem rolagem lateral, console só com o aviso conhecido de `THREE.Clock`, tudo da própria origem, e Lighthouse (instantâneo, 390 px, com o nome recusado) com 100 em acessibilidade, boas práticas e SEO. Os controles com menos de 24 px são as opções e chaves da SPEC-003, com espaço em volta.

Mudanças depois de olhar a tela:

- O nome do projeto tem **rótulo visível**, por decisão do responsável. A barra ficou mais alta.
- Desfazer e Refazer foram do painel para a barra, como o contrato pede.
- A ajuda da posição repetia o rótulo, com o nome da parede. Agora diz: "Medida pela face da parede. A abertura muda de lugar, com o mesmo tamanho."

## Encerramento (T063)

Rodado em 2026-12-14 com `pnpm` 11.29.1 no Node.js 26.15.0, depois de apagar a página de medição.

| Comando               | Resultado                                                           |
| --------------------- | ------------------------------------------------------------------- |
| `pnpm format:check`   | Aprovado                                                            |
| `pnpm lint`           | Aprovado, sem avisos                                                |
| `pnpm check-types`    | Aprovado                                                            |
| `pnpm test`           | 2.417 aprovados: geometry 1.160, renderer 688, web 354 e editor 215 |
| `pnpm build`          | Aprovado                                                            |
| `pnpm run audit`      | Aprovado                                                            |
| `pnpm licenses:check` | Aprovado                                                            |
| `pnpm test:e2e`       | 189 aprovados, na segunda rodada                                    |

Na primeira rodada do e2e, 188 passaram e um estourou o tempo de 90 s: a varredura de cliques na visão 3D (`editor-selection.spec.ts`), sem nenhuma conferência errada. O teste de 100 alterações, novo, desenhava por software numa janela grande e disputava o processador com os demais. A janela dele ficou mais estreita (de 1,6 min para 58 s sozinho), com as mesmas conferências. A varredura ainda levou 78 s na segunda rodada, e depois dela o limite desse teste subiu para 180 s.

As verificações de US-004, US-006 e US-007 feitas antes do encerramento usaram o Node.js 24, por engano: o 26 estava instalado e não foi procurado. A tabela acima repete tudo na versão certa.

## Tamanho do PR 2 (T064)

Contra `main`, a etapa soma 62 arquivos e cerca de 7.400 linhas novas: 3.980 de testes, 550 de documentos e 2.890 de código. O PR 1 foi dividido por tamanho, e a maior parte dele tinha 2.685 linhas em 34 arquivos. **O PR 2 não é revisável em um só.** Divisão, cada um sobre o anterior:

| PR  | Conteúdo                                                                                      | Arquivos | Linhas novas   | Das quais, código |
| --- | --------------------------------------------------------------------------------------------- | -------- | -------------- | ----------------- |
| 2a  | Editar medidas (US-003), commit `48c58ca`                                                     | 41       | 4.009          | 1.804             |
| 2b  | Motivos de recusa (US-004), commit `e069e5d`, e desfazer e refazer (US-006), commit `3de4875` | 21       | 1.658          | 567               |
| 2c  | Aberturas e nomes (US-007) e encerramento                                                     | 28       | cerca de 1.850 | 596               |

O responsável aprovou a divisão em 2026-12-14. CI dos três, no mesmo dia (`quality`, `e2e` e `security`):

| PR  | Pull request                                           | Commit    | Resultado                                                                                            |
| --- | ------------------------------------------------------ | --------- | ---------------------------------------------------------------------------------------------------- |
| 2a  | [#21](https://github.com/EderAndrew/reforma3D/pull/21) | `48c58ca` | [Aprovada](https://github.com/EderAndrew/reforma3D/actions/runs/49322544979)                         |
| 2b  | [#22](https://github.com/EderAndrew/reforma3D/pull/22) | `3de4875` | [Aprovada na segunda tentativa](https://github.com/EderAndrew/reforma3D/actions/runs/49322554208)    |
| 2c  | [#23](https://github.com/EderAndrew/reforma3D/pull/23) | `61dded9` | [Aprovada](https://github.com/EderAndrew/reforma3D/actions/runs/49322564008), com 189 E2E em 8,7 min |

Na primeira tentativa do 2b, instalar o Chromium levou 13 min, e o `e2e` foi cancelado no limite de 20 min do job, sem nenhum teste reprovado até ali. Só esse job foi repetido. Com cerca de 10 min em uma rodada normal, uma instalação lenta assim basta para estourar o limite.

## Sessão com uma pessoa (T065, V21, FR-163, SC-031)

**Status**: feita em 2026-12-14, pelo [roteiro](session-pr2.md), com uma pessoa de fora do projeto e sem formação técnica. Relatada pelo responsável em texto, sem a ficha. **Três dos quatro critérios atendidos. O terceiro não**, e por isso o fluxo precisa ser revisto (FR-163).

| Critério do SC-031      | Relato                                                                | Resultado |
| ----------------------- | --------------------------------------------------------------------- | --------- |
| 1. Selecionou a porta   | Achou sem nenhuma dica                                                | Sim       |
| 2. Mudou a largura      | Mudou sem nenhuma dica, "bem simples"                                 | Sim       |
| 3. Explicou a diferença | Sobre "Marcar como revisada": dá para entender "como uma confirmação" | **Não**   |
| 4. Desfez               | Conseguiu. Procurou o botão junto das medidas, e ele estava no alto   | Sim       |

No terceiro, "confirmação" serve para duas ideias: confirmar que a medida foi conferida, que é a certa, ou confirmar a mudança, que é o engano previsto no roteiro. O relato não diz qual, nem traz a diferença para aplicar. O roteiro manda tratar a dúvida como "não".

Obstáculos relatados:

- **Desfazer longe das medidas**: era esperado ao lado dos campos, e não na barra do alto.
- **Porta na lavanderia**: pode confundir quem procura a entrada. Os nomes escritos dos ambientes resolveram.

Avaliação geral do responsável: "bem satisfatório".

### O que mudou depois da sessão

- **Explicação de "Marcar como revisada"**: o contrato já pedia um texto junto do botão, e ele **não estava na tela**. Agora está, e começa por dizer que o valor já está aplicado. O contrato foi ajustado, e `editor-measures.spec.ts` confere o texto. Conferido em 390 px, com Lighthouse em 100 e sem rolagem lateral. Depois da mudança, a bateria foi repetida: 2.418 testes unitários e 189 E2E aprovados.
- **Desfazer e Refazer** ficam na barra por enquanto, por decisão do responsável.

### Pendência

**Critério 3 do SC-031**: repetir a pergunta da tarefa 3, com o texto novo, com outra pessoa. Não há ninguém disponível, e isso não bloqueia o PR 3 (FR-163). **O SC-031 não está declarado como atendido.**

**SC-026 da SPEC-003**: atendido, pelo relato do responsável. A pessoa identificou a porta de entrada, os ambientes foram ditos bem reconhecíveis, e as cores do piso e os rótulos deixam clara a integração entre sala e cozinha. Os cinco ambientes não foram relatados um a um.
