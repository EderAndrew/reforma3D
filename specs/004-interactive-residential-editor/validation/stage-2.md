# Evidência: etapa 004.2 — Editar medidas e voltar atrás (PR 2)

**Status**: em andamento. Registro por tarefa, na ordem em que foram feitas.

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
