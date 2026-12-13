"use client";

import { Component, type ReactNode } from "react";

import { SceneFallback } from "./scene-fallback";

/**
 * Contém na região da cena qualquer erro de carga, inicialização ou render do 3D (SPEC-001 FR-071). O
 * erro não chega à interface (SEC-012). Enquanto há erro os filhos ficam desmontados, então limpar o
 * estado já remonta a cena do zero.
 */
export class SceneErrorBoundary extends Component<
  { children: ReactNode; fallbackMessage: string },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  private readonly retry = () => {
    this.setState({ failed: false });
  };

  override render() {
    return this.state.failed ? (
      <SceneFallback
        message={this.props.fallbackMessage}
        onRetry={this.retry}
      />
    ) : (
      this.props.children
    );
  }
}
