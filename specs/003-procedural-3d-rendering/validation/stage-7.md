# Evidência: etapa 003.7 — Exploration (PR 3)

**Status**: Phases 9 (US-005, T064 a T069), 10 (US-006, T070 a T073) e 11 (US-007, T074 a T079) concluídas em 2026-12-13. [PR 3](https://github.com/EderAndrew/reforma3D/pull/13) aberto com autorização (T080), à espera de revisão e merge.

**Ambiente**: o mesmo da [etapa 003.6](stage-6.md).

## Phase 9 — Diferentes perspectivas

- `packages/renderer/src/viewpoint.ts` (T064): ponto de observação e olhar inicial. Num empate de vértices, vale o menor em (x, y), e por isso a ordem do contorno não muda o resultado.
- `view-state.ts` (T065): modo, ambiente, ocultação e sombras. `hideWalls` e `shadows` ganharam controle e efeito na Phase 11.
- `frameTop` e `scene/top-camera.tsx` (T066), `scene/interior-camera.tsx` e `scene/look.ts` (T067).
- `mode-controls.tsx` (T068) e `e2e/visualization-modes.spec.ts` (T069).

**Acréscimo não previsto nas tarefas**: `scene/opening-marks.ts`. De cima, o topo da parede escondia todos os vãos com verga, e o cenário 3 da US-005 pede que sejam distinguíveis. A marca usa a verga já gerada, sem tocar no projeto nem no `packages/renderer`.

## Conferência da Phase 9

| Item                                     | Resultado                                                                                                                              |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Ponto de observação (SC-029)             | Em 16 projetos, inclusive o do limite: dentro do ambiente, fora de todo corpo de parede e a 300 mm ou mais, medidos por conta separada |
| Vista superior                           | 30 combinações de casa e tela encostam na margem de 8%. X para a direita, Y para cima, mesma escala em qualquer altura                 |
| Teclado (SC-010)                         | Três modos e cinco ambientes, com imagem diferente em cada um. Voltar à visão 3D devolve a imagem inicial                              |
| Parada (FR-150) e redimensionar (FR-101) | Nenhum quadro em 2 s nos dois modos novos. Redimensionar e voltar devolve a mesma imagem                                               |
| Sem cena                                 | Controles desabilitados, informações mantidas                                                                                          |
| Ambiente estreito (EC-52)                | Em página provisória, já apagada: um ambiente estreito, todos estreitos, sem ambientes e casa vazia, cada um com o motivo em texto     |
| Trocar de projeto na visão interna       | Na mesma página: volta à visão 3D (EC-37)                                                                                              |

Os casos de ambiente estreito na interface não têm E2E: a página só abre outra casa a partir da etapa 003.8. A regra tem teste unitário.

Capturas em GPU: [vista superior](captures/stage-7-top.webp) e [visão interna](captures/stage-7-interior.webp).

## Verificação de design da Phase 9

| Ferramenta               | Achados                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `gemini-frontend-design` | Grupos de rádio em vez de muitos botões, mesmos tamanhos de texto, sem cartão dentro de cartão. Corrigido um espaço a mais entre "Modo" e as opções                                                    |
| `modern-web-guidance`    | Partes do guia de acessibilidade sobre rádios, status, desabilitados e alvos: rádios sem lista em volta, rótulos de 32 px de altura e status presente antes da mudança. O resto do guia não foi lido   |
| Chrome DevTools          | 1440 e 320 px, sem rolagem lateral em 320. Só requisições a `localhost:3000`, só o aviso conhecido de `THREE.Clock`. Lighthouse, celular, na visão interna: 100 em acessibilidade, boas práticas e SEO |

## Phase 10 — Controlar a câmera

- `scene/overview-camera.tsx` (T070): giro livre, inclinação de 15° a 85° e distância de 0,3 a 2 vezes a do enquadramento, sem inércia. O início é salvo depois de aplicar o enquadramento, e de novo a cada tamanho de tela.
- `scene/camera-commands.ts` (T071): comandos ligados às três câmeras por uma referência (R-09).
- `camera-controls.tsx` (T072): uma cruz de direções, aproximar, afastar e restaurar.
- `e2e/visualization-camera.spec.ts` (T073): 19 testes.

| Item                               | Resultado                                                                                                                                                                    |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Restaurar (SC-011, EC-35)          | Imagem idêntica à inicial nos três modos, depois de cada botão, de gestos, de trocar de modo e de redimensionar                                                              |
| Redimensionar (FR-101, EC-34)      | Ir e voltar de tamanho conserva a câmera movida. O arraste continua depois de redimensionar                                                                                  |
| Limites (FR-111)                   | Inclinação e distância param no limite, e mais um acionamento não muda a imagem                                                                                              |
| Interface parada (FR-131)          | Nenhuma atualização do React na página durante arraste, roda, botão e restaurar. O contador foi provado com a troca de modo                                                  |
| Teclado (NFR-003)                  | Girar, aproximar e restaurar, com o foco mantido no botão                                                                                                                    |
| Trocar de projeto e restaurar      | Em página provisória, já apagada: Fixture F e projeto no limite, nos três modos. No limite, uma das restaurações teve um pixel diferente em um nível de cor (arredondamento) |
| Faces do fundo, pendentes da 003.6 | Medidas em GPU com a câmera atrás da casa: 3,06:1 com o topo da parede e 3,34:1 com a moldura. Mínimo do FR-082: 3:1                                                         |

**Defeitos achados e corrigidos**

- A casa anterior continuava desenhada dentro da nova ao trocar de projeto: o modelo e a câmera usavam a mesma `key`, repetida entre irmãos. Agora uma só `key` envolve os dois.
- Em 320 px, "Aproximar" e "Afastar" saíam do botão. A coluna passa para baixo da cruz, e há E2E.
- O teste comparava capturas com a página rolada, o que muda a imagem sem mudar a câmera. A janela do teste agora mostra a página inteira.

| Ferramenta               | Achados da Phase 10                                                                                                                                                                             |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gemini-frontend-design` | Uma cruz que muda com o modo, em vez de oito botões. Mesmos tamanhos de texto, sem cartão dentro de cartão                                                                                      |
| `modern-web-guidance`    | Guias `toolbar` e `icons`: nome acessível e `title` nos botões só de ícone, alvos de 40 px. `role="toolbar"` não foi usado: as setas do teclado competiriam com as setas da cruz                |
| Chrome DevTools          | 1440 e 320 px, sem rolagem lateral. Só requisições a `localhost:3000`, só o aviso conhecido de `THREE.Clock`. Lighthouse, celular, na visão interna: 100 em acessibilidade, boas práticas e SEO |

## Phase 11 — Ver os ambientes internos

- `packages/renderer/src/wall-hiding.ts` (T074, T075): `hiddenWalls`, com 29 testes escritos antes do código.
- `scene/wall-hiding.tsx` e `scene/house-model.tsx` (T076): a cada quadro desenhado, só muda a visibilidade dos objetos. Uma mudança pede o mapa de sombras de novo.
- `display-controls.tsx` (T077): interruptores de paredes e de sombras, com o estado da ocultação em texto.
- `e2e/visualization-hiding.spec.ts` (T078): 16 testes.

| Item                           | Resultado                                                                                                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Volta completa (SC-028)        | De 1° em 1°, a 7, 14 e 40 m e nos dois sentidos: cada externa some uma vez e volta uma vez. Internas e opostas nunca somem                                                 |
| Sem piscar (FR-124, EC-48)     | Idas e voltas entre os dois limiares não mudam nenhuma das quatro externas. Câmera alinhada, sobre um canto e no plano da face: mesmo conjunto                             |
| Ao abrir e restaurar (FR-116)  | `south` e `east`, em três tamanhos de tela. Restaurar não depende do conjunto anterior                                                                                     |
| Outras plantas (EC-49 a EC-51) | Diagonal, casa côncava, parede externa só em parte e paredes isoladas, com os conjuntos feitos à mão                                                                       |
| V6 e V7, em GPU                | Piso dos cinco ambientes em parte visível, marca no chão, soleiras mantidas e vizinhas fechadas, com o corte diagonal da ADR-0008. Conferido de frente, de trás e de perto |
| Desligar e ligar (SC-012)      | A imagem muda e volta idêntica. As informações da casa não mudam                                                                                                           |
| Outros modos (FR-125)          | Interruptor desabilitado, com explicação e valor mantido. A vista superior e a interna são idênticas com a escolha ligada ou desligada                                     |
| Sombras (FR-091)               | Desligar e religar devolve a mesma imagem nos três modos, inclusive quando as paredes mudam no intervalo                                                                   |
| Interface parada (FR-131)      | O teste da Phase 10 continua aprovado com a ocultação ativa                                                                                                                |
| Perda de contexto (EC-41)      | Volta com as mesmas paredes ocultas e as mesmas sombras                                                                                                                    |
| V8, teclado                    | Modos, ambientes, câmera e interruptores acionados só pelo teclado, em E2E                                                                                                 |
| Trocar de projeto              | Em página provisória, já apagada: Fixture F e projeto no limite, com imagem idêntica antes e depois de passar por outras casas                                             |
| Projeto no limite              | Na mesma página, 24 giros de 15° seguidos a cerca de 60 quadros por segundo. Só nesta máquina: a medição completa é da 003.9                                               |

**Safari 27.2**: conferido em 2026-12-13, no aplicativo real, com um roteiro na página provisória que aciona os botões e compara todos os pixels. Restaurar devolve a imagem idêntica nos três modos, e paredes e sombras mudam a imagem e voltam. O roteiro usou o servidor de desenvolvimento. Arraste e roda no Safari não foram conferidos. O `safaridriver` não conseguiu abrir uma sessão.

| Ferramenta               | Achados da Phase 11                                                                                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `gemini-frontend-design` | Interruptores, e não botões, para ligar e desligar. Mesmos tamanhos de texto, sem cartão dentro de cartão                                                                                                    |
| `modern-web-guidance`    | Guia `switch`: nome por `label`, foco visível e papel de interruptor. O atributo nativo `switch` não foi usado: só o Safari o aceita, e o componente do design system já cumpre o papel sem dependência nova |
| Chrome DevTools          | 1440 e 320 px, sem rolagem lateral. Só requisições a `localhost:3000`, só o aviso conhecido de `THREE.Clock`. Lighthouse, celular, na visão 3D: 100 em acessibilidade, boas práticas e SEO                   |

Captura em GPU: [paredes da frente ocultas](captures/stage-7-hiding.webp).

## Limitações conhecidas

- **Trocar de projeto sem E2E**: a página só abre outra casa a partir da 003.8. O E2E dessa etapa deve conferir que a imagem de uma casa é a mesma antes e depois de passar por outra: foi assim que apareceu o defeito da casa anterior na cena.
- **Botão no limite**: continua habilitado e não faz nada, porque a interface não conhece a câmera (FR-131).
- **Toque**: arraste e pinça não foram conferidos em aparelho real.
- **Safari**: só os botões foram conferidos, e não os gestos.
- **50 ambientes na vista superior**: os nomes ainda cobrem os pisos sem aproximar.

## Verificações

| Verificação                                               | Resultado                                                                                                                                        |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| V1: `turbo lint lint:root check-types test build --force` | 13 tarefas aprovadas. Testes: `@repo/geometry` 1.060, `@repo/renderer` 606, `web` 112                                                            |
| V5: `pnpm test:e2e`                                       | 88 aprovados                                                                                                                                     |
| V13: `pnpm run audit` e `pnpm licenses:check`             | Aprovados                                                                                                                                        |
| CI                                                        | `quality`, `e2e` e `security` aprovados no PR 3, commit `c7a2bde` ([execução](https://github.com/EderAndrew/reforma3D/actions/runs/49139794442)) |
