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
