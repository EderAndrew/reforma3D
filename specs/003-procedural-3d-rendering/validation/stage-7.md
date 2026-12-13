# Evidência: etapa 003.7 — Exploration (PR 3)

**Status**: em andamento. Phase 9 (US-005, T064 a T069) concluída em 2026-12-13. Faltam as Phases 10 e 11. Commit e push autorizados. O PR 3 só abre no fim da etapa.

**Ambiente**: o mesmo da [etapa 003.6](stage-6.md).

## Phase 9 — Diferentes perspectivas

- `packages/renderer/src/viewpoint.ts` (T064): ponto de observação e olhar inicial. Num empate de vértices, vale o menor em (x, y), e por isso a ordem do contorno não muda o resultado.
- `view-state.ts` (T065): modo, ambiente, ocultação e sombras. `hideWalls` e `shadows` já existem no estado, mas só ganham controle e efeito na Phase 11.
- `frameTop` e `scene/top-camera.tsx` (T066), `scene/interior-camera.tsx` e `scene/look.ts` (T067).
- `mode-controls.tsx` (T068) e `e2e/visualization-modes.spec.ts` (T069).

**Acréscimo não previsto nas tarefas**: `scene/opening-marks.ts`. De cima, o topo da parede escondia todos os vãos com verga, e o cenário 3 da US-005 pede que sejam distinguíveis. A marca usa a verga já gerada, sem tocar no projeto nem no `packages/renderer`.

## Conferência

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

## Verificação de design

| Ferramenta               | Achados                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `gemini-frontend-design` | Grupos de rádio em vez de muitos botões, mesmos tamanhos de texto, sem cartão dentro de cartão. Corrigido um espaço a mais entre "Modo" e as opções                                                    |
| `modern-web-guidance`    | Partes do guia de acessibilidade sobre rádios, status, desabilitados e alvos: rádios sem lista em volta, rótulos de 32 px de altura e status presente antes da mudança. O resto do guia não foi lido   |
| Chrome DevTools          | 1440 e 320 px, sem rolagem lateral em 320. Só requisições a `localhost:3000`, só o aviso conhecido de `THREE.Clock`. Lighthouse, celular, na visão interna: 100 em acessibilidade, boas práticas e SEO |

## Limitações conhecidas

- **Girar o olhar e mover a planta só por ponteiro**: os botões, e com eles o teclado, são da Phase 10. Até lá, o cenário 5 da US-005 está completo só com o ponteiro.
- **Visão 3D ainda parada**: girar e aproximar são da Phase 10.
- **Toque**: arraste e pinça não foram conferidos em aparelho real.
- **50 ambientes na vista superior**: os nomes ainda cobrem os pisos sem aproximar.

## Verificações

| Verificação                                               | Resultado                                                                             |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| V1: `turbo lint lint:root check-types test build --force` | 13 tarefas aprovadas. Testes: `@repo/geometry` 1.060, `@repo/renderer` 577, `web` 112 |
| V5: `pnpm test:e2e`                                       | 53 aprovados                                                                          |
| V13: `pnpm run audit` e `pnpm licenses:check`             | Aprovados                                                                             |
| CI                                                        | Não executada: só roda em PR e na `main`                                              |
