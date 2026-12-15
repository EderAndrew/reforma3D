# Evidência: etapa 004.4 — Mudar a posição de uma parede (PR 3b)

**Status**: concluída em 2026-12-14. PR 3b aberto com autorização do responsável: [#26](https://github.com/EderAndrew/reforma3D/pull/26), branch `004-pr3b-move-wall`.

**Ambiente**: MacBook Air, Apple M4, macOS (Darwin 27.2.0), Node.js 26.15.0, pnpm 11.29.1, Chrome com GPU.

## O que foi feito

| Tarefa | Resultado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T073   | `move-wall` em `@repo/editor/edits`: chama `moveWall` (G1), declara só o `changed`, confere as ligações (G2) e as duas conferências de sempre. Recusa nova `move-refused`, com `moveReason`. `edits.test.ts`: E1 (cinco áreas, cinco revisões perdidas, porta do banheiro 2,45, cota divergente, um passo, desfazer), E2, E3, E5, E7 e os pedidos inválidos. **Os quatro casos de E4 também com `moveWall` trocado por um deslocamento sem regra**: as ligações recusam (`link-changed`, citando uma abertura) |
| T074   | `position-confirmation.test.ts`, 14 testes: uma parede (cinco itens, só os não compartilhados, só a ponta, tudo), duas paredes com gravar e ler (`serializeProject`/`deserializeProject`), lista desatualizada, histórico (EC-58, EC-59)                                                                                                                                                                                                                                                                       |
| T075   | `move-preview.ts` (controlador sem React, com relógio e temporizador injetáveis) e 31 testes. E13 confere com os valores feitos à mão                                                                                                                                                                                                                                                                                                                                                                          |
| T076   | `move-wall-field.tsx`, a seta `wallMoveGuideOf` (`edit-guide-geometry.ts`, `edit-guide.tsx`) e `move-texts.ts`. `applyEdit` aceita o resultado da prévia, só para a mesma casa                                                                                                                                                                                                                                                                                                                                 |
| T077   | `position-list.ts`, `position-texts.ts` e `confirm-position.tsx`. Os valores de E9 conferem                                                                                                                                                                                                                                                                                                                                                                                                                    |
| T078   | `editor-move-wall.spec.ts`, 14 testes                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### Decisões e desvios

- **Distâncias de cada item da lista**: o item mostra as distâncias das duas paredes **em todo ambiente que tem as duas como lados**. A tabela de E9 mostra só o ambiente que mudou (quarto, por exemplo). A lista mostra também a sala no início de `middle`, porque a lista não sabe que operação causou a pendência (FR-087). Os valores de E9 estão todos na tela. Confirmar com o responsável se a lista deve ser filtrada de outro modo.
- **Valor pendente**: o valor digitado em "Mover parede" fica no estado do componente. Não entra no aviso "Aplicar a mudança?" (FR-059), que hoje só conhece campos de medida e nome. Pendência para a 004.7 ou decisão do responsável.
- **Parede diagonal na tela**: só `/visualizacao` tem editor, e só com a Fixture F. `not-orthogonal` e `not-perpendicular` são provados em `edits.test.ts`, `move-wall.test.ts` e `rejection-texts.test.ts`. Na tela, a divisória (`free-end`) mostra o motivo no lugar do campo.
- **Gravar e ler na tela** não existe antes da 004.5: o e2e de duas paredes não recarrega. A mesma lista é provada por `position-confirmation.test.ts` e `position-list.test.ts` (V12, parte da 004.5 fica para lá).
- **EC-32 e EC-72 na tela**: o e2e prova que o modo e a câmera ficam parados nos três modos (mover e desfazer devolve a mesma cena). Perder o ponto da visão interna, ou uma parede a menos de 300 mm, não acontece com um pedido aceito na Fixture F e continua provado pelos testes de `camera-keeping`.
- Um defeito achado no e2e: `MoveWallField` e `ConfirmPosition` tinham a mesma `key` entre irmãos, e o React duplicava o campo. Chaves distintas.

## Verificações (V1, V11, V12, V17, V19)

| V   | Resultado                                                                                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1  | `format:check`, `lint`, `check-types`, `build`: aprovados, sem avisos. `test`: geometry 1160, renderer 688, editor 277, web 454, todos aprovados                                                                  |
| V11 | E1, E2 e E4 no e2e e no unitário. Câmera parada nos três modos. Cores nos mesmos ambientes (EC-37)                                                                                                                |
| V12 | E9 com uma e com duas paredes, aviso de outra ponta e lista desatualizada recusada inteira (sem recarregar, ver acima)                                                                                            |
| V17 | `pnpm run audit`: nenhuma vulnerabilidade. `licenses:check` aprovado. `test:e2e`: **211 aprovados** (71 `editor-*` + 140 dos demais), sem erro de console nem violação de CSP (a fixture falha o teste se houver) |
| V19 | E13 e os cinco comportamentos da prévia, nos testes com relógio falso e no e2e (modo lento forçado por `performance.now`)                                                                                         |

## Verificação de design

- **`gemini-frontend-design`**: o campo segue o padrão dos grupos do painel (título, linha divisória, tokens existentes), com os dois lados como rádios (não botões), uma só ação principal ("Aplicar") e o aviso fixo com ícone e texto. Sem chips nem rótulos decorativos. Um ajuste: a prévia saía em um parágrafo só e passou a uma linha por ambiente.
- **`modern-web-guidance`** (buscas `accessible radio group` e `live region announcement status`, guias `forms`, `accessibility`): rótulo visível ligado a cada rádio e ao campo; `aria-describedby` do campo aponta para o aviso do profissional e para a prévia; erro com `role="alert"`; a prévia é anunciada uma vez por resultado, sem tirar o foco; `Esc` descarta só o texto. Axe sem violações (e2e).
- **Chrome DevTools**: Lighthouse no celular, com a parede escolhida e a prévia à vista: **100 em acessibilidade, boas práticas, SEO e navegação por agentes**, 35 aprovadas, 0 reprovadas. Console: só o aviso conhecido `THREE.Clock`. Captura em `captures/stage-4/move-wall-desktop.webp`: seta amarela na cena, rádios, campo, prévia e aviso.

## Desempenho

Ver [performance.md](performance.md), seção "Etapa 004.4".

## CI

Run [49440467499](https://github.com/EderAndrew/reforma3D/actions/runs/49440467499) no PR #26: `quality`, `e2e` e `security` aprovados.
