# Evidência: etapa 003.6 — Visual identity (PR 3)

**Status**: tarefas T054 a T063 concluídas em 2026-12-13, na branch `003-pr3-residential-visualization`. Commits `fc26e76`, `f190db2` e `b082720`, com push autorizado. O PR 3 só abre no fim da etapa 003.7.

**Ambiente**: MacBook Air, Apple M4, macOS 27.2.1, Node.js 26.15.0, pnpm 11.29.1. Chrome com GPU real (ANGLE Metal, Apple M4).

## O que foi feito

- `packages/renderer/src/framing.ts` (T054): a menor distância em que os oito cantos cabem com 8% de margem, os limites de distância e inclinação e os planos de alcance.
- `scene/palette.ts` (T055): cores por papel e origem, sem importar o `three`, para a lista de ambientes usar as mesmas cores sem baixar o código 3D.
- `scene/house-model.tsx`, `scene-materials.ts`, `scene-lights.tsx` e `room-labels.tsx` (T056 a T059). `label-point.ts` decide onde fica cada nome.
- `house-summary.tsx` e `format.ts` (T060): nome, área útil e ambientes.
- `house-viewer.tsx` (T061): cena e painel, com o projeto por propriedade. A Fixture F é escolhida só em `app/visualizacao/page.tsx`.

## Enquadramento

Conferido sem GPU com a câmera do Three.js, e não com as contas do código: seis casas, de 1,2 m a 200 m, em cinco telas. O canto mais distante fica exatamente na margem. Nenhum ponto é cortado em 360 posições de câmera por caso.
Incluídos: área de desenho sem tamanho, projeto no limite e dois grupos distantes. **Controle**: com o plano próximo 60% mais longe, 13 testes falharam.

## Cores medidas na tela

Captura da Fixture F em GPU, contraste calculado com o topo (`#41645c`). Mínimo do FR-082: 3:1.

| Superfície                    | Cor na tela              | Contraste com o topo |
| ----------------------------- | ------------------------ | -------------------- |
| Fundo                         | `#f2f4f1`                | 5,9                  |
| Face para a frente, com sol   | `#ebeae5`                | 5,4                  |
| Face para a frente, na sombra | `#cac9c5`                | 4,0                  |
| Face para a direita           | `#c1c0bc`                | 3,6                  |
| Pisos com sol                 | Iguais aos da paleta     | 4,7 a 5,1            |
| Pisos na sombra               | De `#adb8b2` a `#b7bec4` | 3,2 a 3,5            |

**Face e piso vizinhos**: a diferença é visível na captura, na luz e na sombra. Nem a face para a frente nem a face para a direita têm o tom de algum piso.

As faces voltadas para o fundo da planta não aparecem neste ângulo. Pela conta das luzes, ficam perto de 3:1. **A medir na 003.7**, quando a câmera girar.

## Achados corrigidos

| Achado                                                                                         | Correção                                                                                                 |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| O nome "Sala de estar" não aparecia: o `Html` do Drei deixava o primeiro nome vazio            | Camada própria de nomes, com uma só árvore React                                                         |
| Linha clara nos cantos: luz vazando no mapa de sombra, onde o contato entre paredes não existe | As duas faces projetam sombra                                                                            |
| Duas paredes na sombra tinham a mesma cor, e o canto sumia (FR-090)                            | Uma luz horizontal sem sombra dá um tom a cada lado                                                      |
| Com 50 ambientes, a lista esticava a cena para mais de 2.000 px                                | A cena tem altura própria e acompanha a rolagem                                                          |
| O mapa de sombra se perde com o contexto gráfico                                               | É refeito na volta. O teste E2E compara a imagem de antes e de depois, e falhou quando isso foi retirado |

## Capturas em GPU

- [Fixture F em `/visualizacao`](captures/stage-6-reference-house.webp)
- [Fixtures A, D, H, F, M e Q](captures/stage-6-fixtures.webp)
- [Projeto no limite, com 50 ambientes](captures/stage-6-plan-at-limit.webp)

As duas últimas vêm de uma página provisória, já apagada. Nela, trocar da Fixture Q para o projeto no limite levou 119 ms até o quadro seguinte, com os nomes. As metas da R-08 **não foram medidas de novo** nesta etapa: a medição final é da 003.9.

## Verificação de design

| Ferramenta               | Achados                                                                                                                                                                                                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gemini-frontend-design` | Conferência pela lista da skill: abre direto no conteúdo, uma família de fonte, três tamanhos no corpo, nada abaixo de 13 px, sem cartão dentro de cartão, números alinhados com `tabular-nums`. O fundo claro dos nomes é para leitura sobre o topo escuro, e não enfeite |
| `modern-web-guidance`    | Buscas sobre canvas acessível, layout em duas colunas, resumo de dados e texto numa linha. O guia de conteúdo acessível do canvas trata de uma API de um só navegador e não foi adotado: a alternativa em texto é a lista de ambientes. Os demais não foram abertos        |
| Chrome DevTools          | 1440, 1280, 1024, 390 e 320 px, sem rolagem lateral. Só requisições a `localhost:3000`, com a fonte em WOFF2. Nenhum erro no console, só o aviso conhecido de `THREE.Clock`. Lighthouse, celular: 100 em acessibilidade, boas práticas e SEO                               |

## Limitações conhecidas

- **Paredes da frente cobrem parte dos pisos**: a ocultação é da 003.7. Os nomes aparecem por cima delas.
- **Nomes sobrepostos**: em 320 px, alguns se sobrepõem em parte. No projeto no limite, com 50 ambientes, eles se cobrem e escondem os pisos. A lista traz todos, e aproximar chega na 003.7, onde isso deve ser revisto.

## Verificações

| Verificação                                               | Resultado                                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| V1: `pnpm format:check`                                   | Aprovado                                                                             |
| V1: `turbo lint lint:root check-types test build --force` | 13 tarefas aprovadas. Testes: `@repo/geometry` 1.060, `@repo/renderer` 508, `web` 86 |
| V5: `pnpm test:e2e`                                       | 46 aprovados. Diagnóstico sem mudança nos testes                                     |
| V6, sem a ocultação                                       | Casa inteira, com a paleta da R-07                                                   |
| V13: `pnpm run audit` e `pnpm licenses:check`             | Aprovados                                                                            |
| CI                                                        | Não executada: só roda em PR e na `main`                                             |
