# Validação da etapa 005.2

## Phase 4 — Foundational da tela (T042 a T047)

- **Store e seleção (T042)**: `Selection` ganhou `object`; `existsIn` passou a receber a casa. Desfazer e refazer limpam a seleção do objeto que deixa de existir, e uma alteração de objeto não troca `scene`, `sceneVersion`, `description` nem `viewpoints` (SC-013).
- **Geometria e cor (T043)**: só a posição e a normal são compartilhadas entre objetos de mesmo tipo, versão e medidas. A cor por vértice é de cada objeto, porque dois objetos iguais podem ter cores diferentes. É um desvio de detalhe do texto de R-08, que fala em uma geometria memorizada.
- **Camada (T044)**: `FurnitureLayer` fica fora de `HouseModel`. Dois materiais compartilhados: o fosco e o `flush`, com `polygonOffset`, usado quando a elevação é 0. O contador de reconstruções da casa não foi criado: o app não expõe nada para os testes (regra de `visualization-lifecycle.spec.ts`), e a contagem será pela sonda de WebGL nos E2E das histórias.
- **Seleção e destaque (T045, T046)**: `elementAt` traduz `role: "object"`. O destaque é o volume de `frameOf` (12 arestas) e a seta da frente no chão.
- **Sombras (T047)**: o mapa é refeito quando a referência de `objects` muda.
- **Dependência**: `@repo/furniture` foi declarada em `apps/web/package.json`. É pacote do workspace, sem dependência externa nova (R-19).

### Conferência no navegador (Chrome, build de produção)

Casa F com os 20 objetos, aberta por arquivo versão 2. Os objetos aparecem com a forma real e as sombras; clicar no sofá o seleciona com o destaque e a seta; o tapete no piso não tremula na visão 3D. Console sem erro (só o aviso `THREE.Clock` do Three.js).

### Tapete no piso e elevado (T100, 2026-12-21)

Chrome 159 com GPU real (ANGLE Metal, Apple M4), build de produção, casa de exemplo, tapete de 2,00 × 1,40 m com a altura mínima de 0,005 m na Sala de estar. Capturas em `captures/stage-2-rug.webp`.

- **Sem tremular**: em cada quadro foram contados os pixels de outra cor dentro do contorno do tapete. No piso: 24 ângulos na visão 3D aproximada, 36 com a câmera afastada, 5 aproximações na vista superior e 36 passos na visão interna. As únicas falhas (até 251 pixels, em três ângulos seguidos da visão 3D) coincidem com a divisória da sala na frente do tapete, conferida em quadro ampliado.
- **Elevado**: a 1,00 m, nas três vistas, inteiro (no máximo 9 pixels de outra cor, sem ampliar o quadro). A 2,20 m, visto de baixo na visão interna, a face de baixo aparece inteira nos 36 passos, sem buraco. Como o material só desenha a frente (`FrontSide`), isso mostra que ela está voltada para baixo.
- **Geometria**: elevar (0 → 1,00 → 2,20 → 0) e mover (no piso e elevado) enviam zero buffers do tamanho dos atributos do tapete (432 bytes). O controle, mudar a altura do tapete, envia três. Os 20 buffers e o programa recriados a cada passo com o objeto selecionado são do destaque: ao desfazer os mesmos passos sem seleção, nada é criado nem apagado.
- **Material**: o desenho com `polygonOffset` aparece só com elevação 0, e a troca entre os dois materiais compartilhados não cria programa. Que nenhum material é criado por objeto vem do código (`scene-materials.ts`, `furniture-layer.tsx`), porque o WebGL não expõe materiais.
- **Console**: só avisos, o conhecido do `THREE.Clock` e um de `Permissions-Policy` (`browsing-topics`).

## Phase 5 — US1: consultar o catálogo e colocar um objeto (T048 a T053)

Feito: `furniture/catalog-search.ts`, `furniture-preview.tsx`, `insertion-room.ts`, `room-choice.tsx`, `catalog-panel.tsx`, `insert-object.ts`, a ligação em `house-editor.tsx` e `e2e/furniture-insert.spec.ts` (7 testes). T054 continua aberta.

### Verificações

- Unitários do web: 46+ arquivos, todos passando (busca, prévia, ambiente da inserção, `insertObject`, textos de recusa). `turbo lint check-types test` 17/17, `format:check` limpo.
- E2E: suíte completa 271 testes. Dois (`editor-narrow`, `editor-openings`) falharam, ver abaixo; depois do ajuste, 40/40 em `--repeat-each 4`, e `furniture-insert` 7/7.
- Chrome DevTools (build de produção): catálogo conferido em 1280 px; console só com o aviso conhecido do `THREE.Clock`; Lighthouse (snapshot, desktop) 100 em Acessibilidade, Boas práticas, SEO e Navegação por agentes.
- `modern-web-guidance` (guia `accessibility`): SVG com `role="img"` e `aria-label`, rótulo ligado ao campo de busca, `tabindex="-1"` no título que recebe foco. O guia prefere `aria-disabled` a `disabled` quando o foco importa; mantive `disabled` porque o contrato manda desativar e o motivo é texto visível.
- `gemini-frontend-design`: é uma ferramenta de trabalho, então sem hero, sem enfeites, uma família de fonte, tokens do design system. Sem mudança.

### Desvios

1. **Lista e painel do objeto** (US-001, teste independente): ainda não existem, chegam com a US-002 (T056, T057). O E2E confere a cena (imagem), o título do painel do elemento (foco) e os anúncios. Os nomes distintos de EC-06 estão em `insert-object.test.ts`.
2. **Recusa na tela (A-09)**: o botão fica desativado no limite, então a recusa não é alcançável pela tela. O clique num botão desativado nem chega ao handler. O caminho (casa, seleção e histórico intactos, texto do domínio) está em `insert-object.test.ts` contra a store real; o foco no botão e o `aria-describedby` da recusa não têm teste de navegador.
3. **Busca sem resultado (EC-01)**: "Nenhum objeto encontrado" e as categorias continuam com o catálogo inteiro abaixo.
4. **Catálogo carregado por `import()` no clique**, sem `lazy`/`Suspense`: o React segura a troca do aviso por ~300 ms, e a primeira abertura levava 317 ms. Agora leva ~34 ms.
5. **Corrida nos testes antigos**: o novo `import()` mudou o agrupamento de chunks e o gerador da cena passou a ser buscado na primeira edição geométrica (≈10 ms a mais). `editor-narrow` e `editor-openings` apertavam Enter no campo seguinte antes de a edição anterior terminar, e o campo ignora Enter enquanto ocupado. Os dois passaram a esperar o fim da edição (aviso "Mudança aplicada." / botão "Aplicar" some). O app não mudou.

### T054 — medição

**Fechada em 2026-12-22** com a base da T001 (`stage-0.md`): a abertura de `/visualizacao` com a SPEC-005 até a Phase 10
ficou 3,1 ms acima da base pela mediana (493,1 contra 490,0 ms, 56 aberturas de cada), dentro dos 15 ms do SC-012. Não foi
preciso carregar mais coisas sob demanda. A primeira abertura do catálogo, no Chrome do computador e com 7 navegadores
novos ([run-catalog.mjs](measurement/run-catalog.mjs)), levou 44, 45, 45, 46, 48, 50 e 51 ms (mediana 46 ms).

Números da primeira medição, feita antes da base, com o build de produção no Chromium e 7 rodadas:

| Medida                                      | Mediana                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------ |
| Navegação até o botão "Adicionar objeto"    | 70 a 80 ms                                                               |
| JS carregado na abertura de `/visualizacao` | 1.897.037 B (1.896.979 B na versão com `lazy`; sem base anterior à fase) |
| Chunk do catálogo, só ao abrir              | 11,9 kB                                                                  |
| Primeira abertura do catálogo               | ~34 ms                                                                   |
| Segunda abertura                            | ~4 ms                                                                    |

## Phase 6 — US2: selecionar um objeto e ver o que ele é (T055 a T058)

Feito: `element-list-items.ts` (`objectSectionsOf`, grupo "Objetos" por ambiente e "Fora dos ambientes" por último), `element-list.tsx` (título do grupo, subtítulos por ambiente, chave pela identidade do objeto), `element-names.ts` (o nome do objeto vem da casa), `furniture/object-texts.ts` e `furniture/object-panel.tsx` (tipo, ambiente derivado, medidas só de leitura com a origem em texto, aviso do P-19), `e2e/furniture-select.spec.ts` (7 testes).

### Verificações

- Unitários do web e `turbo lint check-types test`: passando; `format:check` limpo.
- E2E: `furniture-select` 7/7 e 21/21 em `--repeat-each 3`. Suíte completa: 277 passaram e 1 falhou, `editor-history.spec.ts:61` (valor 0,10 em vez de 0,20 depois do Enter). Ela falha também sem as mudanças desta fase (conferido com `git stash`): é a corrida já descrita no desvio 5 da fase 5, Enter apertado enquanto o campo ainda está ocupado. Não foi corrigida aqui.
- `modern-web-guidance` (guia `accessibility`): botões nativos, hierarquia de títulos (h3 do grupo, h4 por ambiente), `dl` para os fatos, "só leitura" dito em texto para leitores de tela. Só li os trechos do guia sobre listas e títulos; a versão da skill está desatualizada.
- **Não feitos nesta sessão**: a conferência no Chrome DevTools (console, rede, Lighthouse) e o `gemini-frontend-design`. Ficam abertos para esta fase.

### Desvios

1. O título com o nome do objeto continua em `SelectionPanel` (ele recebe o foco, FR-052); `ObjectPanel` traz o resto. Os campos de edição chegam com as próximas histórias.
2. Na visão interna, o aviso "este elemento é de outro ambiente" não vale para objetos e não aparece.
3. Texto do item da lista: o nome e, se for diferente, o tipo ("Sofá 2, Sofá").

### T058 — modos em que objetos distantes ficam visíveis

Medido: com um sofá a 90 m, a imagem inicial e a de "Restaurar câmera" na vista 3D são iguais às da casa sem ele (FR-157, SC-026), e o objeto é achado e selecionado pela lista. Quanto aos modos, a conclusão vem do código, e não de olhar cada modo: na visão 3D não há deslocamento lateral e a distância máxima é o dobro da do enquadramento da casa; na vista superior o alvo da câmera fica preso aos limites da casa; na visão interna o alcance é a diagonal da casa. Portanto um objeto a 90 m não fica visível em nenhum modo, e só a lista e "Levar para o ambiente…" o alcançam (EC-60).

## Phase 7 — US9, parte 1: remover (T059, T060)

Feito: `furniture/delete-key.ts` (a regra do P-18 em `shouldRemove`, a classificação do foco e o gancho `useDeleteKey`), `furniture/remove-object.ts`, o botão "Remover" em `object-panel.tsx`, a ligação em `house-editor.tsx` e `e2e/furniture-remove.spec.ts` (3 testes).

### Verificações

- `turbo lint check-types test --filter=web`: passando (50 arquivos, 607 testes). `delete-key.test.ts` cobre as condições do P-18 e `remove-object.test.ts` cobre a remoção contra a store real, incluindo desfazer com a mesma identidade e as mesmas propriedades (FR-123).
- E2E: `furniture-remove`, `furniture-select` e `furniture-insert` 34/34 com `--repeat-each 2`; `editor-selection`, `editor-a11y` e `editor-history` 23/23.
- A suíte completa não foi rodada de novo nesta fase: fica para a CI.

### Decisões e limites

1. Delete só vale dentro de elementos marcados com `data-deletes-object` (a cena, a lista e o painel) ou sem foco em nada. Fora deles, como no catálogo, não remove.
2. **Delete durante diálogo e arraste**: o diálogo é coberto só pelo teste da regra, e o arraste ainda não existe (US-005), então `isDragging` fica `false` na tela por enquanto. EC-54 não tem teste de navegador para esses dois.
3. Depois de remover, se o foco foi para o corpo da página, ele vai para "Adicionar objeto". O contrato não define esse foco.
4. Um valor digitado em outro campo que se perderia pergunta antes de remover, como nas outras trocas de seleção.
5. O rótulo do passo é "remover <nome do objeto>", com o nome que a pessoa deu.
6. A conferência no Chrome DevTools e o `gemini-frontend-design` não foram feitos nesta fase (um botão e um atributo).

## Phase 8 — US7 parte 1: encontrar os objetos ao voltar (T061 a T064)

- **T061** `e2e/furniture-storage.spec.ts` (5 testes, 15/15 com `--repeat-each 3`): recarregar mantém o objeto e o texto gravado é da versão 2; gravação da versão 2 com 20 objetos reabre igual; gravação da versão 1 abre sem objetos e o registro fica byte a byte igual depois de selecionar, de uma recusa e de mover a câmera (SC-028), e a primeira alteração confirmada grava a versão 2 com o mesmo projeto; falha simulada na primeira gravação mantém o registro da versão 1 e "Tentar de novo" grava (EC-62); objeto inválido e versão desconhecida não abrem e não apagam nada.
- **T062** Conferido, sem mudança de código: `OpenSavedHouse` já abre a versão 1 com a fila `saved` e a revisão lida, e a fila só grava em `change`. `invalid-objects` e `unsupported-version` caem na tela de dado com problema, com o texto de `DAMAGED_TITLE`, baixar e apagar. O texto específico com o número do objeto é da importação (T083), não da abertura.
- **T063** `visualization-lifecycle.spec.ts`: 100 inserções e remoções pela tela; os recursos gráficos em uso voltam aos do início (a cada 25 ciclos e no fim), sem contexto novo nem ouvinte a mais, e os buffers apagados provam que o contador funciona (SC-017, NFR-006). Nenhuma requisição nem mensagem do console contém dados de objetos, e o endereço não muda (SEC-010). Leva cerca de 1,4 min.
- **T064 (2026-12-21)**: concluída. Chrome 159 com GPU real (ANGLE Metal, Apple M4), build de produção, Casa F com os 20 tipos.

### T064: os 20 tipos e as três verificações de design

**Cena** (`captures/stage-2-types.webp`): os 20 tipos aparecem na visão 3D e na vista superior, e os ambientes foram vistos por dentro, nenhum objeto sumido nem com face faltando. O criado-mudo só foi visto na visão 3D e na superior. O tapete sem tremular está na T100. **Limite**: é uma GPU só, não uma matriz de GPUs.

**Achados corrigidos**

| Achado                                                                                                             | De onde veio                            | Correção                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A divisão das portas do rack tinha 1,21:1 sobre a cor principal, abaixo do 1,5:1 do R-14                           | Cálculo da V-02, visto na cena          | `door-line` passa de `#8c8f91` a `#5e6163` (1,58:1 no rack). Contrato, R-14 e `shapes.test.ts` atualizados, com teste novo do mínimo. Nenhuma cor principal aprovada no P-24 mudou |
| Medidas do catálogo com 12 px, e o design system não aceita menos de 13                                            | Chrome DevTools                         | 14 px, com algarismos de largura fixa                                                                                                                                              |
| 20 botões "Inserir" primários em sequência                                                                         | `gemini-frontend-design`                | Botão de contorno                                                                                                                                                                  |
| Campo de busca com 14 px e 36 px de altura, diferente dos outros campos (o iOS amplia a página com menos de 16 px) | `modern-web-guidance` (`forms`)         | 16 px e 40 px, como os outros                                                                                                                                                      |
| "Nenhum objeto encontrado" numa região viva criada já com o texto, que pode não ser lida                           | `modern-web-guidance` (`accessibility`) | A região existe desde que o catálogo abre                                                                                                                                          |

**Achados aceitos, sem mudança**

- A prévia do tapete é só um traço, porque R-15 define o desenho de frente. O nome e as medidas estão ao lado.
- Os botões pequenos têm 32 px de altura: passam do mínimo AA (24 px), mas não dos 44 px sugeridos para toque. É o tamanho de todo o app, e mudar só o catálogo o deixaria diferente.
- Louça e móveis brancos têm pouco contraste com alguns pisos (ver `docs/design-system.md`). A forma vem da sombra e das partes escuras.

**Painel, lista e destaque**: sem achados. O contorno duplo e a seta ficam legíveis sobre o rack e a televisão (`captures/stage-2-highlight-mobile.png`).

**Chrome DevTools**: Lighthouse (snapshot) com 100 nas quatro categorias, no computador (antes das correções) e em 390 px (depois, com o catálogo aberto, `captures/stage-2-catalog-mobile.png`), sem rolagem horizontal. Só a fonte Inter é pedida, da própria origem, e nenhuma imagem. Console só com o aviso do `THREE.Clock`.

**Testes**: lint, check-types, build e unitários passaram em todos os pacotes. E2E no Chromium: `furniture-*`, `editor-a11y` e `visualization-a11y`, 63/63. A suíte E2E completa não foi rodada localmente. As cores e os tons estão em `docs/design-system.md`.

## Phase 9 — US3: usar as medidas do produto (T065, T066)

- **Implementação (T066)**: `furniture/size-fields.tsx` monta as três medidas com o `MeasureField` da SPEC-004, sem campo novo. `MeasureTarget` ganhou `object-size` (chave `object:<id>:<medida>`), e `HouseMeasureTarget` separa as medidas da casa, que têm revisão. `apply-field.ts` avisa "Sofá, largura: 2,15 m" e recusa fora da faixa com `furniture/size-texts.ts`: medida, valor entendido e faixa em metros (FR-046). A origem é o texto "Padrão do catálogo" ou "Informada por você" ao lado do campo, sem as palavras revisada, confirmada ou verificada (FR-028). "Restaurar medidas padrão" é um passo do histórico. `PropertyEditor.reapplies` deixa aplicar o mesmo valor do padrão, que passa a "informada" (EC-56).
- **Desvio de texto**: os nomes dos objetos são da pessoa e de gêneros diferentes, então o texto põe o nome antes ("Sofá, largura: 2,15 m") e não "Largura do Sofá", como o exemplo do contrato.
- **Desvio de caso**: a televisão de 1,00 × 0,90 m (EC-58) não cabe como largura × profundidade, porque a profundidade da televisão vai só até 0,20 m. O teste usa largura 1,00 e altura 0,90.
- **Testes**: `size-texts.test.ts` (7); `e2e/furniture-size.spec.ts` (6 testes, 18/18 com `--repeat-each 3`): 2,15 com a origem, desfazer, refazer e recarregar; recusas EC-10 a EC-13 com a cena igual; limites, tapete de 0,005 m e televisão; EC-56; restaurar em um passo; valor pendente ao trocar a seleção (EC-18). `furniture-select` foi ajustado: as medidas deixaram de ser só leitura.
- **Verificações**: lint, check-types e test (614 testes) passaram. E2E `furniture-*`, `editor-measures`, `editor-rejections`, `editor-a11y`, `editor-history`, `editor-selection`, `editor-inspector` e `editor-openings`: 81/81 antes do ajuste do `furniture-select`, que depois passou 7/7. A suíte completa não foi rodada.
- **Não coberto**: o cenário 2 (a face de trás fica parada ao mudar a profundidade) é regra do domínio (`shiftedDepth`, testada em `@repo/furniture`) e não foi conferido na tela. `gemini-frontend-design`, `modern-web-guidance` e o Chrome DevTools não foram usados: nenhum padrão novo de tela, só o campo de medida existente.
