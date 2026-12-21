# Validação das etapas 005.3 e 005.4

## Phase 10 — US4: posicionar o objeto (T067 a T072)

- **Painel (T068, T069)**:
  - `furniture/move-controls.tsx`: o grupo "Mover" com quatro botões, na direção do objeto, e o passo de 10 cm ou 1 cm em botões com `aria-pressed`. Não é um grupo de rádio, porque as setas são do grupo. Com o foco no grupo, as setas movem, e Shift dá 1 cm. Fora dele, as setas não movem (R-11).
  - Cada movimento é um passo do histórico, com o rótulo "mover Sofá 10 cm para a frente" e o aviso "Sofá movido 10 cm para a frente".
  - A nota diz "Frente: assento", a partir do `frontLabel` do tipo, em vez de "A frente do sofá é o assento", para não errar o gênero.
  - `furniture/take-to-room.tsx`: "Levar para o ambiente…" abre os ambientes com medidas. Escolher move o objeto e fecha a lista, e Esc fecha só a lista.
  - "Altura do chão" é o campo de medida (`object-elevation`), com a faixa "de 0 a X m", em que X vai até onde o topo chega no limite.
  - A lógica está em `furniture/move-object.ts` (`stepObject`, `takeObjectToRoom`, `dropObject`) e `furniture/move-texts.ts`, as duas com teste.
- **Arraste (T071)**:
  - `scene/object-drag.ts` é o estado puro `idle → pending → dragging → idle`, com teste. Limita ao envelope, trabalha em milímetros inteiros e trata menos de 1 mm como "no mesmo lugar".
  - `scene/object-drag-layer.tsx` ouve `pointerdown` em captura no contêiner da cena. Só arrasta se o mais próximo sob o ponteiro é o objeto selecionado, e segue o plano horizontal na altura do ponto atingido.
  - Durante o gesto, só o `<group>` muda, com `invalidate()`, e a sombra do objeto fica desligada. Soltar faz uma `object-move`.
  - Esc, `pointercancel`, perda da captura, perda de foco, ponteiro fora da cena, segundo ponteiro e perda de contexto cancelam.
  - Um segundo dedo devolve o primeiro à câmera, reenviando o `pointerdown` dele (EC-24).
  - Cursor `grab` sobre o selecionado e `grabbing` durante o gesto. Delete não remove durante o arraste (`isDragging`).
  - Na visão interna não há arraste.
- **Testes**:
  - Unitários: `move-texts` (6), `move-object` (6), `object-drag` (9). Web: 634 testes.
  - `e2e/furniture-move.spec.ts` (4 testes, 8/8 com `--repeat-each 2`).
  - `e2e/furniture-drag.spec.ts` (9 testes, 18/18 com `--repeat-each 2`). Cobre:
    - mouse nas vistas superior e 3D;
    - Esc, perda de foco, `pointercancel`, ponteiro fora da cena e perda de contexto;
    - mesmo lugar e fora dos ambientes;
    - câmera contra objeto, com arraste e roda;
    - objeto não selecionado;
    - visão interna;
    - toque com um e dois dedos (CDP).

    O objeto é achado pelo cursor `grab`, a posição é lida do registro gravado, e a câmera é conferida pelo lugar dos rótulos dos ambientes.
- **Desempenho (T072)**: em [performance.md](performance.md). Os tempos, o quadro do arraste, a gravação, as chamadas de desenho e os buffers atendem. A memória do JavaScript continua subindo ~0,45 MB a cada 100 ciclos, mesmo depois de zerar o histórico, e a causa não foi achada. **T072 fica aberta** nesse item.
- **Correções feitas durante a fase**:
  - Vazamento de buffers na vista superior: as marcas das aberturas eram refeitas a cada alteração de objeto ou de cor (`house-canvas.tsx`).
  - Chave duplicada na prévia do catálogo (`furniture-preview.tsx`): o React avisava no modo de desenvolvimento.
  - O teste de 100 ciclos agora roda nas duas vistas.
- **Não coberto**:
  - Mouse, trackpad e toque reais, conferidos só por emulação.
  - O EC-21 (parar no envelope) só no teste unitário, porque a tela não chega a 100 m de arraste.
  - O P-28 com o objeto girado espera o giro (US-005).
  - `gemini-frontend-design`, `modern-web-guidance` e o Chrome DevTools não foram usados nesta fase. As novas telas usam os botões e o campo de medida já existentes, sem padrão visual novo.

## Phase 11 — US5: girar o objeto (T073, T074)

- **Painel (T074)**:
  - `furniture/rotate-controls.tsx`: o grupo "Girar", entre as medidas e "Mover", com os dois botões de 90°, o giro atual em texto e o campo "Giro em graus". Substitui o giro só de leitura.
  - O campo usa o caminho dos campos de medida (`applyField`, alvo `object-rotation`). Enter ou "Aplicar" aplicam, Esc descarta, e um valor não aplicado pergunta antes de se perder (EC-18).
  - 370 vira 10 e −90 vira 270, e a tela diz "Entendido: 370° vira 10°." (P-07). Fração, texto e vazio são recusados com o motivo. "45,0" é aceito como 45.
  - Cada giro é um passo do histórico, e o aviso é "Sofá girado para 90°". O mesmo giro escrito de outro jeito não é um passo.
- **Testes**:
  - Unitários: `rotate-texts` e `rotate-object`, este com a recusa do EC-39 e o caminho de `applyField`.
  - `e2e/furniture-rotate.spec.ts` (7 testes, 21/21 com `--repeat-each 3`): cenários 1 a 5 da US-005, EC-15, EC-18 e EC-39. A mesa de 0,80 × 1,50 m anda para os lados calculados à mão em 0°, 90° e 45° (FR-094, SC-029).
  - No EC-39, a posição a 99,4 m é posta no registro do navegador, porque a tela não leva um objeto até lá.
- **Verificação do design**:
  - `gemini-frontend-design`: mesmos botões, campo, tamanhos de texto e divisores dos grupos vizinhos. Nenhuma cor ou fonte nova.
  - `modern-web-guidance` (guia `forms`): rótulo associado, ajuda sempre visível, `aria-invalid`, `aria-describedby` e `inputmode`.
  - Chrome DevTools: a seta da frente acompanha o giro de 0° para 90° na vista 3D. Sem rolagem horizontal em 390 px ([captura da recusa](captures/stage-3-rotate-mobile.png)). Lighthouse (instantâneo, celular) com 100 nas quatro categorias. O console só tem o aviso conhecido do `THREE.Clock`, e a única fonte vem da nossa origem.
- **Não coberto**:
  - A frente ao duplicar (US-005 cenário 5, SC-029): duplicar ainda não existe na tela.
  - No SC-029, o E2E usa só a mesa, e não cada tipo simétrico.
  - A recusa do EC-39 diz "O objeto ficaria longe demais da casa.", sem o número do limite. É o texto comum a mover e girar.
  - Teclado de celular e leitor de tela reais.

## Phase 12 — US6: desfazer e refazer tudo na mesma sequência (T075 a T077)

- **Rótulos (T076)**:
  - `furniture/object-labels.ts` reúne os rótulos do histórico e os anúncios de cada `ObjectChange`: inserir, remover, duplicar, mover (passo, arraste, "Levar para o ambiente…"), girar, medida, restaurar, elevação, cor e nome. Cada um vem do contrato (`ui-furniture.md` § Anúncios) e tem teste com o texto escrito à mão.
  - Os textos que estavam em `move-texts`, `rotate-texts`, `size-texts`, `insert-object` e `remove-object` foram para lá. Nenhum texto mudou, menos um: **inserir** passou a usar o nome do objeto novo ("inserir Sofá 2") e não o nome do tipo em minúsculas ("inserir sofá"). Dois sofás agora têm rótulos diferentes (FR-164).
  - Para isso `applyEdit` aceita o rótulo como texto ou como função do resultado (`StepLabel`), e `commit` recebe o texto já pronto.
  - Os rótulos de duplicar, cor e nome já existem, mas ainda não têm tela (PR 3).
- **Testes (T075)**: `e2e/furniture-history.spec.ts` (6 testes, 18/18 com `--repeat-each 3`):
  - a sequência da US-006: altura da parede, inserir, mover, pintar e remover, com cinco "Desfazer" na ordem inversa e cinco "Refazer". O sofá removido volta com o registro gravado idêntico (identidade, nome, medidas, posição, giro, elevação e cor), e o de antes do movimento também;
  - uma nova alteração, de objeto ou de casa, descarta o que havia para refazer;
  - seleção, busca, catálogo aberto, câmera, recusa e valor igual não mudam o passo que o botão diz nem habilitam "Refazer" (FR-162);
  - o botão e o anúncio dizem o mesmo passo, e o segundo sofá é "Sofá 2" no rótulo;
  - EC-07: inserir, desfazer e refazer devolve o mesmo objeto, e a seleção não fica apontando para um objeto que deixou de existir;
  - EC-34: desfazer uma edição da casa feita depois de inserir objetos volta só a casa, e o sofá fica como estava.
  - O arraste cancelado não está neste arquivo: `furniture-drag.spec.ts` já confere que Esc, perda de foco e `pointercancel` deixam o passo anterior no botão.
- **Verificação do design**: a fase não criou controle novo. Os botões "Desfazer" e "Refazer" são os da SPEC-004, e só o texto do rótulo mudou. A conferência dos controles da etapa está em "Critérios da etapa 005.3", abaixo.

## Critérios da etapa 005.3 (painel)

Itens do `quickstart.md` § 005.3, cada um com o que o confere:

| Item                                                                                       | O que confere                                                                                                         | Onde                             |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| 1. Largura 2,4 m com origem "Informada por você", e "Restaurar medidas padrão" em um passo | `furniture-size.spec.ts`                                                                                              | stage-2.md, Phase 9              |
| 2. Largura 4,01 m recusada com a faixa, e nada muda                                        | `furniture-size.spec.ts` (EC-10 a EC-13), `size-texts.test.ts`                                                        | stage-2.md, Phase 9              |
| 3. Girar 90° à esquerda, e 370 mostra 10°                                                  | `furniture-rotate.spec.ts`                                                                                            | Phase 11 acima                   |
| 4. "Para a frente" e as setas do grupo "Mover", um passo cada                              | `furniture-move.spec.ts`                                                                                              | Phase 10 acima                   |
| 5. "Levar para o ambiente…" muda só a posição                                              | `furniture-move.spec.ts`                                                                                              | Phase 10 acima                   |
| 6. Televisão: 9,281 m recusada e 9,280 m aceita                                            | no domínio, `object-edits.test.ts`. Na tela, `furniture-move.spec.ts` confere a recusa com a faixa "de 0,00 a 9,28 m" | —                                |
| 7. Tapete com altura 0,005 m aceito e mostrado como 0,005 m                                | `furniture-size.spec.ts`, `object-labels.test.ts`                                                                     | —                                |
| 8. Resultado na tela em até 100 ms (SC-014)                                                | medido com 200 objetos: selecionar 46, mover 45, desfazer 47, remover 31, inserir 31 ms                               | [performance.md](performance.md) |

- **Toda recusa deixa casa, histórico, gravação e cena iguais**: conferido nos E2E de medida, mover, girar e histórico (a casa e o registro gravado ficam iguais depois da recusa) e nos testes de unidade (`rotate-object.test.ts`, `move-object.test.ts`).
- **O1 e O3 na tela**: O1 (sofá padrão) é o objeto de todos os E2E. O3 (limites e envelope) está nos testes do domínio, e na tela só pelo giro que leva um canto a 100,4 m, recusado sem ajustar a posição (EC-39).
- **Três verificações de design** dos controles da etapa (medidas, "Girar", "Mover", "Levar para o ambiente…", "Remover"):
  - `gemini-frontend-design`: os grupos usam os mesmos botões, campos, divisores e três tamanhos de texto dos vizinhos. O passo escolhido do "Mover" é o único botão cheio. Nenhuma cor ou fonte nova. A ordem é medidas, giro, mover, levar, remover, aviso.
  - `modern-web-guidance` (guias `forms` e `accessibility`): rótulo ligado ao campo, ajuda sempre visível, `aria-invalid` e `aria-describedby`, `aria-pressed` no passo, `aria-expanded` em "Levar para o ambiente…", sem `tabindex` positivo.
  - Chrome DevTools, com um objeto selecionado e a lista de ambientes aberta: Lighthouse (instantâneo) com 100 nas quatro categorias em desktop e em 390 px. Sem rolagem lateral em 390 px ([captura](captures/stage-3-move-mobile.png)). Os botões do painel têm 32 px ou mais. Console só com o aviso conhecido do `THREE.Clock`, e a única fonte vem da nossa origem.
- **Não conferido**: teclado de celular, leitor de tela e toque reais; Firefox e Safari reais (T087); cenário 2 da US-003 na tela.
- **Sessão com pessoa de fora (P-21)**: marcada para **depois do merge do PR 2**, quando inserir, ajustar, posicionar e girar já existem, com tarefas, resultados e dificuldades registrados. **Ainda não há participante**, e por isso a pendência fica registrada (V-11). O SC-022 não está medido.
