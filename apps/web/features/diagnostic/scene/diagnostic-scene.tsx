"use client";

import { OrbitControls, RoundedBox } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useRef, type ComponentRef } from "react";

import { DIAGNOSTIC_CONFIG } from "../diagnostic-config";
import { useDiagnosticStore } from "../diagnostic-store-provider";

/**
 * Cena de diagnóstico: chão, um objeto procedural, luzes e controles orbitais (FR-060, FR-064).
 * Renderiza sob demanda (FR-080). Sem modelos, texturas nem recursos remotos. `flat` desliga o
 * tone mapping para que as cores da paleta apareçam fiéis aos tokens do design.
 * Constantes de cena alinhadas ao 3D do protótipo (data-model.md § Design tokens).
 */
const SCENE = {
  background: "#f2f4f1",
  floor: "#dde3dd",
  // Proporção do protótipo (0.6 : 1.2), em unidades físicas do three r155+: a difusa Lambert é
  // dividida por π, então a escala 2 deixa o topo do piso próximo da cor do token.
  ambientIntensity: 0.6 * 2,
  directionalIntensity: 1.2 * 2,
  shadowMapSize: 1024,
  boxSize: 1.5,
  target: [0, 0.5, 0] as const,
};

const { camera } = DIAGNOSTIC_CONFIG;

/** Prazo para o navegador restaurar o contexto gráfico antes da alternativa visual (EC-06). */
const CONTEXT_RECOVERY_MS = 5_000;

interface ContextLossHandlers {
  /** `true` quando o contexto é perdido, `false` quando volta. */
  onInterruptedChange: (interrupted: boolean) => void;
  /** O contexto não voltou dentro do prazo. */
  onUnrecovered: () => void;
}

type OrbitControlsRef = ComponentRef<typeof OrbitControls>;

/** Observa o contador de reset da store e restaura o enquadramento salvo nos controles (R-17). */
function CameraReset({
  controls,
}: {
  controls: React.RefObject<OrbitControlsRef | null>;
}) {
  const request = useDiagnosticStore((state) => state.cameraResetRequest);
  const invalidate = useThree((state) => state.invalidate);

  // Os controles guardam o estado inicial ao serem criados, antes de receber o `target`. Sem salvar de
  // novo aqui, `reset()` voltaria a mirar a origem e deslocaria o objeto na tela.
  useEffect(() => {
    controls.current?.saveState();
  }, [controls]);

  useEffect(() => {
    if (request === 0) return;
    controls.current?.reset();
    invalidate();
  }, [request, controls, invalidate]);

  return null;
}

/**
 * Acompanha a perda e a restauração do contexto gráfico (FR-072). É um efeito, e não `onCreated`,
 * para que listeners e prazo sejam removidos na desmontagem (EC-09), antes de o R3F descartar o
 * contexto de propósito.
 */
function ContextLossWatcher({
  onInterruptedChange,
  onUnrecovered,
}: ContextLossHandlers) {
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    let deadline: number | undefined;

    const handleLost = (event: Event) => {
      // Sem `preventDefault` o navegador nunca tenta restaurar o contexto.
      event.preventDefault();
      onInterruptedChange(true);
      window.clearTimeout(deadline);
      deadline = window.setTimeout(onUnrecovered, CONTEXT_RECOVERY_MS);
    };
    const handleRestored = () => {
      window.clearTimeout(deadline);
      onInterruptedChange(false);
      invalidate();
    };

    canvas.addEventListener("webglcontextlost", handleLost);
    canvas.addEventListener("webglcontextrestored", handleRestored);
    return () => {
      window.clearTimeout(deadline);
      canvas.removeEventListener("webglcontextlost", handleLost);
      canvas.removeEventListener("webglcontextrestored", handleRestored);
    };
  }, [canvas, invalidate, onInterruptedChange, onUnrecovered]);

  return null;
}

function DiagnosticObject() {
  const color = useDiagnosticStore((state) => state.color);
  const visible = useDiagnosticStore((state) => state.visible);
  const half = SCENE.boxSize / 2;

  return (
    <RoundedBox
      args={[SCENE.boxSize, SCENE.boxSize, SCENE.boxSize]}
      radius={0.14}
      smoothness={4}
      position={[0, half, 0]}
      visible={visible}
      castShadow
    >
      <meshStandardMaterial color={color} roughness={0.55} />
    </RoundedBox>
  );
}

export function DiagnosticScene(contextLoss: ContextLossHandlers) {
  const controls = useRef<OrbitControlsRef>(null);
  const setInteraction = useDiagnosticStore((state) => state.setInteraction);

  // Se a cena sair no meio de um arraste, `onEnd` não dispara e o status ficaria preso.
  useEffect(() => () => void setInteraction("idle"), [setInteraction]);

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      shadows="percentage"
      flat
      camera={{ position: camera.position, fov: 45, near: 0.1, far: 100 }}
    >
      <color attach="background" args={[SCENE.background]} />
      {/* A neblina na cor do fundo dissolve a borda do piso no horizonte. */}
      <fog attach="fog" args={[SCENE.background, 14, 32]} />
      <ambientLight intensity={SCENE.ambientIntensity} />
      <directionalLight
        position={[5, 8, 4]}
        intensity={SCENE.directionalIntensity}
        castShadow
        shadow-mapSize={[SCENE.shadowMapSize, SCENE.shadowMapSize]}
        shadow-radius={4}
        shadow-bias={-0.0005}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-4, 4, 4, -4, 0.5, 30]}
        />
      </directionalLight>

      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color={SCENE.floor} roughness={1} />
      </mesh>

      <DiagnosticObject />

      <OrbitControls
        ref={controls}
        target={SCENE.target}
        enableDamping={false}
        enablePan={false}
        minDistance={camera.minDistance}
        maxDistance={camera.maxDistance}
        maxPolarAngle={camera.maxPolarAngle}
        onStart={() => setInteraction("interacting")}
        onEnd={() => setInteraction("idle")}
      />
      <CameraReset controls={controls} />
      <ContextLossWatcher {...contextLoss} />
    </Canvas>
  );
}
