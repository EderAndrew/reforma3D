/**
 * O que os botões pedem à câmera (FR-115, FR-131, contracts/ui-visualization.md § Controles). O pedido vai direto à cena
 * por uma referência, sem passar pelo estado da interface.
 *
 * Um comando move quem olha: girar para a esquerda leva o ponto de vista, ou o olhar, para a esquerda. Arrastar faz o
 * contrário, porque leva a casa junto com o ponteiro.
 */
export type CameraCommand =
  /** Ângulos em radianos. */
  | { readonly type: "turn"; readonly left: number; readonly up: number }
  /** Partes da largura e da altura da tela. */
  | { readonly type: "move"; readonly right: number; readonly up: number }
  /** Quantas vezes mais perto. */
  | { readonly type: "zoom"; readonly factor: number }
  | { readonly type: "restore" };

/** A câmera atual atende o que o modo dela permite, dentro dos limites, e ignora o resto. */
export type CommandCamera = (command: CameraCommand) => void;

const TURN = Math.PI / 12;
const TILT = Math.PI / 18;
const MOVE = 0.1;
const ZOOM = 1.2;

export const CAMERA = {
  turnLeft: { type: "turn", left: TURN, up: 0 },
  turnRight: { type: "turn", left: -TURN, up: 0 },
  tiltUp: { type: "turn", left: 0, up: TILT },
  tiltDown: { type: "turn", left: 0, up: -TILT },
  moveLeft: { type: "move", right: -MOVE, up: 0 },
  moveRight: { type: "move", right: MOVE, up: 0 },
  moveUp: { type: "move", right: 0, up: MOVE },
  moveDown: { type: "move", right: 0, up: -MOVE },
  zoomIn: { type: "zoom", factor: ZOOM },
  zoomOut: { type: "zoom", factor: 1 / ZOOM },
  restore: { type: "restore" },
} as const satisfies Record<string, CameraCommand>;
