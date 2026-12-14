# Evidência: etapa 004.1 — Foundation, Selection & Inspector (PR 1)

**Status**: em andamento. Parte 1a, o pacote de edição (T013 a T019), concluída em 2026-12-13. Parte 1b, a base da tela (T020 a T026), implementada em 2026-12-13, com o teste permanente da câmera parada marcado para a primeira edição (US3). Parte 1c: a seleção (US-001, T027 a T033) foi concluída em 2026-12-14. Falta o painel com as medidas (US-002).

**Ambiente**: MacBook Air, Apple M4, macOS (Darwin 27.2.0), Node.js 26.15.0, pnpm 11.29.1.

## Parte 1a — `packages/editor`

| Módulo              | O que faz                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `src/appearance.ts` | Cores por parede, lado e ambiente, e por piso. Formato fechado, referências conferidas e ordem fixa          |
| `src/house.ts`      | `openHouse`: única entrada de dados de qualquer origem. Projeto, análise e aparência válidos em conjunto     |
| `src/edits.ts`      | `proposeEdit`, por enquanto só com altura e espessura de parede. Cada história acrescenta as suas alterações |
| `src/intent.ts`     | Interno. Compara o projeto antes e depois, campo a campo, com o que a operação declarou                      |
| `src/history.ts`    | Desfazer e refazer por cópias, com limite de passos e de caracteres                                          |
| `src/assemble.ts`   | Interno. A marca de uma casa conferida                                                                       |

- **Barreiras**: o lint reprova React, `three`, `@repo/renderer`, Node, navegador, `Date`, `Math.random`, console e ciclo. `geometry` e `renderer` não podem importar o pacote (V4).
- **Dependências**: nenhuma nova. O lockfile só ganhou o pacote do workspace.
- **Testes**: 121 no pacote. Os valores são os de [fixtures.md](../contracts/fixtures.md), E5, E6 e E11.
- **Os testes detectam defeitos?** Dezenove defeitos foram postos no código, um por vez, e desfeitos. Na primeira vez, três passaram. Dois eram falhas dos testes e foram cobertos: a conferência da intenção desligada e a cota não confirmada que
  passa a divergir. O terceiro, aceitar ponta livre como lado, não muda nenhum resultado possível.

**Decisão de implementação**: o total do histórico inclui o estado atual, e por isso desfazer e refazer nunca o aumentam. O [modelo de dados](../data-model.md) foi atualizado.

| Comando               | Resultado                                                             |
| --------------------- | --------------------------------------------------------------------- |
| `pnpm format:check`   | Aprovado                                                              |
| `pnpm lint`           | Aprovado, sem avisos                                                  |
| `pnpm check-types`    | Aprovado                                                              |
| `pnpm test`           | 121 em `editor`, 1.160 em `geometry`, 681 em `renderer`, 147 em `web` |
| `pnpm run audit`      | Nenhuma vulnerabilidade conhecida                                     |
| `pnpm licenses:check` | Aprovado                                                              |

`pnpm build` e `pnpm test:e2e` não foram executados nesta parte: a aplicação ainda não usa o pacote.

## Parte 1b — renderer, `/verificacao`, store e câmera estável

### Renderer (T020, T021)

| Contrato | Onde                                                      | O que                                                                                                   |
| -------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| S1       | `describeProject(project, analysis)`, em `/open-project`  | Classifica um projeto já validado, sem validar de novo. `openProject` passa a usá-la                    |
| S2       | `buildHouseScene(project, analysis, origin?)`             | Com a origem dada, a cena não se desloca. Sem o argumento, é igual à de hoje                            |
| S3       | `keepsViewpoint(position, room, origin)`, em `/viewpoint` | Dentro do ambiente e com 300 mm de folga até cada borda. Não finito, fora e sobre a borda são recusados |

- **Testes**: 688 no renderer (eram 681 na linha de base do PR 0). Valores de S3 feitos à mão: 300 mm aceito, 299 mm recusado, fora e sobre a borda recusados.
- `keepsViewpoint` admite 1e-6 mm de erro na ida e volta entre a cena (m) e o projeto (mm), para que o ponto de observação, que tem exatamente a folga mínima num ambiente estreito, não seja recusado por arredondamento.
- `tests/public-contract.test.ts` e o `README.md` do renderer foram atualizados: o pacote continua sem seleção, e as cores passam a ficar em `House.appearance`, nunca no projeto (C-2).

### Aplicação (T022 a T026)

- **T022** — `/verificacao` (`apps/web/app/verificacao/page.tsx`, `robots: noindex`) recebeu a região "Verificação". `/visualizacao` mostra só a casa fixa, até a edição (T032). Arquivos de e2e que só mudaram o endereço de `/visualizacao` para `/verificacao`: `verification.ts` (comentário), `security-headers.spec.ts` (a rota nova entra na lista de cabeçalhos e o teste da CSP com casas de teste abre `/verificacao`), `visualization-a11y.spec.ts`, `visualization-failures.spec.ts`, `visualization-lifecycle.spec.ts` e `visualization-notices.spec.ts`. Nenhuma espera ou seletor mudou.
- **T023** — `editor/editor-store.ts` e `editor-store-provider.tsx`: uma store Zustand por Provider, com casa, descrição, casa aberta (`openedCount`) e origem, cena, histórico, seleção e visualização. Só chama `@repo/editor` e `@repo/renderer`. `@repo/editor` entrou em `apps/web/package.json`, e o lockfile só ganhou o link do pacote do workspace.
- **T024** — `editor/apply-edit.ts`: `proposeEdit`, cena só para alterações `geometry` (carregada sob demanda e sem WebGL), e só então casa, histórico e descrição trocam juntos. Falha na cena rejeita tudo. Se a casa mudou durante a geração, o pedido não vale (`outdated`).
- **T025** — `HouseContext` ganhou `edited` (cena pronta, chave da casa aberta e chave da cena). A câmera é da casa aberta, e o modelo, da cena. O conjunto de paredes ocultas passou para fora do modelo (`hiddenRef`) e recomeça só com a casa aberta ou ao ligar e desligar a ocultação. Sem `edited`, `HouseViewer` continua como na SPEC-003.
- **T026** — quando só a casa muda, nenhuma câmera se move. Os controles prendem a câmera aos limites a cada quadro, e por isso os limites e o alcance novos são alargados até caber onde ela já está (`camera-keeping.ts`). "Restaurar" usa o enquadramento da casa de agora. A visão interna fica onde está enquanto `keepsViewpoint` aceitar o ponto, e vai ao ponto novo quando não aceita (EC-72). Os pontos de observação são refeitos com a origem fixa, e um ambiente que perde o seu devolve a visão interna à 3D (EC-32).

### Defeitos encontrados e corrigidos

A primeira execução de `pnpm test:e2e` reprovou 5 de 140 testes, todos por esta mudança:

- as chaves do modelo e da câmera eram iguais sem edição, e a casa anterior ficava na cena com os seus recursos (2 testes);
- redimensionar perdia a proporção, porque o enquadramento anterior era sobrescrito antes de ser lido (2 testes);
- "Restaurar" na vista superior não pedia novo desenho (1 teste).

A revisão achou outros que nenhum teste alcançava: o conjunto de paredes ocultas era esquecido a cada troca do modelo, os pontos de observação não eram refeitos depois de uma alteração, e limites mais apertados empurrariam a câmera.

### Verificações

| Verificação                     | Resultado                                                          |
| ------------------------------- | ------------------------------------------------------------------ |
| `pnpm test`                     | editor 121, geometry 1.160, renderer 688, web 166, todos aprovados |
| `pnpm lint`, `pnpm check-types` | sem avisos nem erros em todos os pacotes                           |
| `pnpm test:e2e`                 | 140 de 140, depois das correções                                   |

### Pendências

- **Câmera parada**: conferida em navegador com uma página e um teste descartáveis, já apagados. Na Fixture F, depois de girar e aproximar, todas as paredes cresceram 3 m e voltaram, com 8 trocas de cena: a imagem final é idêntica à inicial nos três modos. Não cobre uma parede externa que muda de lugar, nem o EC-72 e o EC-32 na tela. O teste permanente vem com a US3.
- Os avisos na tela do EC-32 e do EC-72 vêm com a interface da edição. Por enquanto, só o comportamento da câmera existe.
- O tamanho do gerador de cena baixado sob demanda (R-06) ainda não foi medido: nenhuma página usa `apply-edit.ts`.
- A verificação com `gemini-frontend-design`, `modern-web-guidance` e o Chrome DevTools MCP fica para a parte 1c, que é a primeira com mudança visível. Nenhum estilo, fonte ou imagem mudou nesta parte.

## Parte 1c — selecionar um elemento (US-001, T027 a T033)

| Módulo, em `features/house-viewer`                                  | O que faz                                                                                       |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `editor/element-names.ts`                                           | Descrições da R-09, iguais com as listas em outra ordem e com a parede começando na outra ponta |
| `scene/element-at.ts`, `scene/element-picker.tsx`                   | Um raio só contra o que está visível, clique por distância e passagem uma vez por quadro        |
| `scene/highlight-geometry.ts`, `element-highlight.tsx`              | Contorno duplo, contorno fino do ponteiro e marca no chão da parede oculta                      |
| `editor/element-list-items.ts`, `element-list.tsx`, `announcer.tsx` | Lista por ambiente, só com botões, e um anúncio por seleção                                     |
| `editor/house-editor.tsx`, `selection-panel.tsx`                    | Barra, cena, painel e lista. Sem casa editável, vale a visualização da SPEC-003 (EC-52)         |

**Decisões de implementação**

- Os ambientes de um lado aparecem na ordem da planta, percorrendo a parede da esquerda para a direita ou de baixo para cima. É a regra que dá os textos de exemplo da R-09 sem depender da ordem das listas.
- O painel da seleção vem antes dos controles: embaixo deles, o resultado de um clique ficava fora da tela.

**Correção da parte 1b**: rolar a página dava ao R3F um tamanho novo com os mesmos valores, e as câmeras o tratavam como redimensionamento. Agora comparam largura e altura.

### Testes anteriores que mudaram

- `visualization.spec.ts`: só o título e o `h1`, que agora são "Casa de exemplo".
- `visualization-camera.spec.ts`: depois de soltar o arraste, o ponteiro sai da cena. Sobre ela, o contorno do que está sob o ponteiro entra na imagem.
- `visualization.spec.ts`, `visualization-camera.spec.ts`, `visualization-hiding.spec.ts`, `visualization-modes.spec.ts` e `visualization-touch.spec.ts`: as comparações de **igualdade** usam `isSameScene`, que aceita um nível de cor em até 12 valores. Com o canvas de 854 × 529, um pixel na borda de uma sombra sai com um nível de
  diferença depois que as paredes ocultas mudam e voltam, com matrizes da câmera, objetos visíveis e luz iguais. Acontece também em `/verificacao`, em alguns tamanhos de tela, e some com as sombras desligadas. Em 60 repetições de um teste, a diferença apareceu 10 vezes, sempre de 8 valores e um nível. **A causa exata não foi encontrada.** Um
  movimento de câmera muda milhares de pixels, e as comparações de **diferença** continuam byte a byte.

- `webgl-probe.ts`: `waitForIdle` espera também os quadros já pedidos ao navegador. Com 10 processos em paralelo e o canvas maior, um quadro pedido chegava até 1,6 s depois, e a cena parecia parada antes dele. O número de quadros não muda, e o
  visualizador sem edição faz o mesmo com esse tamanho de canvas.

### Verificações

| Verificação                                          | Resultado                                           |
| ---------------------------------------------------- | --------------------------------------------------- |
| `pnpm format:check`, `pnpm lint`, `pnpm check-types` | Aprovados                                           |
| `pnpm test`                                          | editor 121, geometry 1.160, renderer 688, web 208   |
| Playwright, build de produção                        | 150 de 150, com os 10 de `editor-selection.spec.ts` |

### Verificação de design

| Ferramenta               | Resultado                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gemini-frontend-design` | Levou a: painel à vista depois do clique, título com menos espaço, contorno mais fino, tipo do elemento depois do nome e botões do design system                    |
| `modern-web-guidance`    | Estado só em `aria-pressed`, sem repetir no texto. `aria-expanded` na lista e região de anúncio presente desde o início                                             |
| Chrome DevTools, 1470 px | Lighthouse com um elemento selecionado: 100 em acessibilidade, boas práticas e SEO. Console sem erro, só o aviso de `THREE.Clock`. Fonte e estilo da própria origem |
| Chrome DevTools, 390 px  | Feita antes dos ajustes de ordem do painel: sem rolagem lateral. Nenhuma imagem nova                                                                                |

### Pendências

- O painel só diz o que está selecionado. Medidas, origem e situação vêm com a US-002, e com ela a troca de "confirmada" por "revisada", que ainda aparece em "Medidas".
- O custo do raio no projeto no limite não foi medido.

## Parte 1c — medidas do que foi selecionado (US-002, T034 a T039)

| Módulo, em `features/house-viewer`                        | O que faz                                                                                                    |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `review-texts.ts`                                         | Origem, situação ("revisada"), textos dos avisos e `forbiddenWordsIn`, a lista de palavras proibidas do C-11 |
| `editor/element-properties.ts`                            | Propriedades de cada elemento da tabela do FR-040, só a partir da análise. Não calculado nunca vira zero     |
| `editor/property-panel.tsx`, `editor/selection-panel.tsx` | Só leitura. Dois grupos com título, "Medidas de entrada" e "Resultado do desenho", também no nome acessível  |

`measurement-notices.ts`, `measurement-panel.tsx`, `house-summary.tsx` e `project-status.tsx` passam a usar o texto de `review-texts.ts`.

### Testes da SPEC-003 cujo texto mudou (T036)

- `measurement-notices.test.ts`: "Medidas confirmadas" → "Medidas do modelo revisadas", "Há medidas não confirmadas" → "Há medidas não revisadas", "Há medidas que não combinam" → "Há medidas que diferem do desenho", e os três textos.
- `visualization-notices.spec.ts`: os mesmos títulos e textos, "Calculada com medidas ainda não revisadas." e "Área não revisada".
- `visualization-failures.spec.ts`: "Medidas do modelo revisadas".
- `e2e/verification.ts` e `packages/renderer/src/fixtures.ts`: a Fixture P passa de "Medida não confirmada" para "Medida não revisada".

### Decisões de implementação

- A posição de uma abertura é a distância até o canto, de `openingGapOf`, e não a do início da parede (FR-064). Os nove valores de `fixtures.md` E8 são conferidos.
- A parede mostra cada lado em uma linha, inclusive "Lado de fora".
- Nome, cor, as ações de alterar e "Marcar como revisada" vêm com as histórias seguintes. Nada na tela é editável.

### Verificações

| Verificação    | Resultado                                                                                                               |
| -------------- | ----------------------------------------------------------------------------------------------------------------------- |
| V1             | `format:check`, `lint`, `check-types`, `test` e `build` aprovados. geometry 1.160, editor 121, renderer 688, web 250    |
| V4             | Testes do editor sem navegador. O lint reprova `react`, `three` e `@repo/renderer`, conferidos um a um                  |
| V5, V6         | `editor-selection.spec.ts`: cena nos três modos, lista pelo teclado, parede oculta e marca no chão                      |
| V17            | `audit` e `licenses:check` aprovados. Playwright, build de produção: 156 de 156, com os 6 de `editor-inspector.spec.ts` |
| Acessibilidade | axe sem violação e nenhuma palavra proibida sem seleção e com seis elementos                                            |

### Verificação de design

| Ferramenta               | Resultado                                                                                                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gemini-frontend-design` | Saíram as etiquetas de 12 px e as molduras em cada linha, um cartão dentro do outro. Entraram dois grupos com título                                                              |
| `modern-web-guidance`    | Títulos em ordem (`h2` a `h4`) e `dl` sem `aria-labelledby`, que não vale para esse elemento                                                                                      |
| Chrome DevTools          | Lighthouse com uma janela selecionada: 100 em acessibilidade, boas práticas e SEO. Console só com o aviso de `THREE.Clock`. Fonte e estilo da própria origem. Nenhuma imagem nova |
| Tela de 390 px           | Sem rolagem lateral                                                                                                                                                               |

Capturas em GPU (Apple M4, ANGLE Metal) do destaque: [sobre faces claras](captures/stage-1-3d-wall.webp) e [sobre o verde-escuro da planta](captures/stage-1-top-wall.webp). O contorno duplo, claro e escuro, aparece nos dois. Cores escolhidas pela pessoa só existem na 004.3, e o destaque precisa ser conferido de novo com elas.

### Pendências

- Abertura em 497,7 e 502,8 ms. O responsável aceitou 510 ms por enquanto ([performance.md](performance.md)).
- O comprimento da parede é o do Geometry Core, de centro a centro dos cantos: 6,25 m na parede do meio. Quem medir a face dentro da casa encontra menos. O texto não explica isso.

## Divisão do PR 1 (T040)

Inteiro, o PR 1 teria 130 arquivos e cerca de 7.000 linhas novas. Em 2026-12-14, o responsável autorizou a divisão em três, cada um sobre o anterior:

| PR  | Branch                       | Conteúdo                                                                |
| --- | ---------------------------- | ----------------------------------------------------------------------- |
| 1a  | `004-pr1a-editor-foundation` | `packages/editor`, renderer, `/verificacao`, store e câmera estável     |
| 1b  | `004-pr1b-select-elements`   | Selecionar um elemento (US-001)                                         |
| 1c  | `004-pr1-select-and-inspect` | Medidas do que foi selecionado (US-002) e o encerramento da etapa 004.1 |

A integração segue a ordem da tabela.

### CI

- **PR 1a** ([#18](https://github.com/EderAndrew/reforma3D/pull/18)): `quality`, `e2e` e `security` aprovados. Integrado em 2026-12-14.
- **PR 1b e 1c**, primeira execução: `e2e` reprovado em "cada botão muda a imagem, e restaurar devolve a inicial". As imagens do trace diferiam em 14 e 16 valores, todos de um nível e **todos no texto dos nomes dos ambientes**, que são HTML sobre o canvas. A cena era igual.
- **Correção**: `isSameScene` aceita até 64 valores, e não 12, ainda com um só nível. Um arraste de 10 px, sem seleção, muda de 71.692 a 156.735 valores, com 190 a 220 níveis, e restaurar volta à imagem inicial com no máximo um valor de diferença.
- Isso explica as diferenças vistas na CI. As da borda de sombra, descritas na parte 1c, continuam sem causa encontrada.
- **PR 1b** ([#19](https://github.com/EderAndrew/reforma3D/pull/19), em `b71f320`) e **PR 1c** ([#20](https://github.com/EderAndrew/reforma3D/pull/20), em `7a71e37`): `quality`, `e2e` e `security` aprovados depois da correção. Integrados em 2026-12-14, na ordem da tabela, depois de passar a base do #20 para `main`.
- **`main`** depois da integração (`320381e`): `quality`, `e2e` e `security` aprovados. A árvore da `main` era igual à testada no #20.
- **Ressalva aceita pelo responsável**: o limite de `isSameScene` foi afrouxado de 12 para 64 antes de integrar o #19 e o #20.
