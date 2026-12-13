# Implementation Plan: SPEC-003 — Procedural 3D Rendering

**Branch**: `003-procedural-3d-rendering` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-procedural-3d-rendering/spec.md`

## Summary

Mostrar no navegador, em 3D, uma casa validada pelo Geometry Core, com medidas exatas, vãos reais, três modos de visualização e avisos sobre as medidas.

O projeto passa por três passos: o Geometry Core valida e mede, `packages/renderer` transforma o resultado em dados de cena, por funções puras, e o app só os desenha. Assim, quase toda a correção geométrica é
provada sem navegador nem GPU.

As paredes dependem de uma pequena extensão do Geometry Core, aprovada em 2026-12-13. As decisões estão em [research.md](research.md), e as etapas e os cinco pull requests, em
[delivery-stages.md](delivery-stages.md). A página é o embrião da interface do produto, e só a região de verificação é temporária.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (`strict`) · Node.js 26.x · pnpm 11.29.1

**Primary Dependencies**: Three.js 0.187.0, React Three Fiber 9.8.2, Drei 10.7.9, Next.js 16.5.1 e React 19.3.1, todas já no repositório. **Nenhuma dependência nova**

**Storage**: N/A. Nada é gravado

**Testing**: Vitest no ambiente `node` para geometria e regras. Playwright com WebGL por software para comportamento. Evidência em navegador com GPU para aparência

**Target Platform**: duas últimas versões de Chrome, Edge e Firefox, e Safari 17+, com WebGL 2

**Project Type**: aplicação web e pacotes internos em monorepo

**Performance Goals**: metas a conferir na 003.5, sem promessa: 16,7 ms por quadro na Fixture F e 33 ms no projeto no limite, em notebook com GPU integrada (R-08)

**Constraints**: erro de até 0,1 mm por canto. Zero quadros com a cena parada. CSP sem exceção nova. Zero rede externa. Até 100.000 triângulos

**Scale/Scope**: 1 pacote novo, 1 página, 1 extensão em um pacote existente. Até 200 paredes, 200 aberturas e 50 ambientes por projeto

## Constitution Check

_GATE: avaliado antes da Phase 0 e reavaliado após a Phase 1._ Constitution **1.0.1**.

| Princípio                            | Verificação                                                                                                                        | Pré-Phase 0 | Pós-Phase 1                                     |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------- |
| **I. Simplicidade (NN)**             | Sem dependência nova, CSG, store global, Web Worker ou instancing. Um pacote, justificado em _Complexity Tracking_                 | ✅          | ✅                                              |
| **II. Domínio independente**         | Dependência em um só sentido, com barreira no lint. Cena derivada, descartável e nunca gravada. Câmera fora do estado da interface | ✅          | ✅ Junções continuam só no Geometry Core (R-02) |
| **III. Precisão**                    | Transformação da ADR-0004, sem arredondar. Cantos exatos, sem chanfro (C-1). Valores feitos à mão antes do código                  | ✅          | ✅ ([fixtures.md](contracts/fixtures.md))       |
| **IV. IA**                           | Sem IA. Medida não confirmada sempre avisada em texto                                                                              | ✅          | ✅                                              |
| **V. Security by Design (NN)**       | Análise de ameaças em R-14. Entrada `unknown`, limite antes de alocar, CSP intacta                                                 | ✅          | ✅                                              |
| **VI. Privacidade / LGPD**           | Tudo local. Sem log, rede ou captura. Fixtures fictícias                                                                           | ✅          | ✅                                              |
| **VII. UX / A11y / Estética**        | Informações e ações fora da cena, por teclado. Cores sólidas e foscas. Sem animação                                                | ✅          | ✅ ([contrato](contracts/ui-visualization.md))  |
| **VIII. Código e contratos tipados** | `strict`, sem `any`. Contratos em `contracts/`                                                                                     | ✅          | ✅                                              |
| **IX. Testabilidade**                | Volume, área, cantos e raios sem GPU. Plantas geradas. Evidência visual à parte                                                    | ✅          | ✅ (R-13)                                       |
| **X. SDD (NN)**                      | ADRs 0007 e 0008 aceitas. `/speckit-analyze` antes da implementação                                                                | ✅          | ✅                                              |
| **Renderização e desempenho**        | Sob demanda, recursos liberados, perda de contexto tratada, qualidade redutível                                                    | ✅          | ✅                                              |

**Resultado do gate**: **APROVADO**, sem violações. O plano, as ADRs e as extensões E1 a E3 foram aprovados pelo responsável em 2026-12-13.

## Project Structure

### Documentation (this feature)

```text
specs/003-procedural-3d-rendering/
├── spec.md · plan.md
├── research.md            # Phase 0: D-01 a D-13 e ameaças
├── data-model.md          # Phase 1: situações, cena e estado
├── delivery-stages.md     # etapas 003.0 a 003.9 e cinco PRs
├── quickstart.md          # Phase 1: roteiro V1 a V14
├── contracts/
│   ├── geometry-extension.md   # E1 a E3, aprovadas
│   ├── renderer-api.md
│   ├── fixtures.md             # valores feitos à mão
│   └── ui-visualization.md
├── checklists/ · validation/   # validation/ nasce na implementação
└── tasks.md               # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
packages/geometry/src/
├── geometry/wall-bodies.ts        # E1 (novo)
├── measurement/surfaces.ts        # E2 (acréscimo)
├── measurement/analyze.ts         # expõe E1
└── math/primitives.ts             # E3 (acréscimo)
packages/renderer/                 # novo
├── src/
│   ├── open-project.ts · coordinates.ts · house-scene.ts · limits.ts
│   ├── framing.ts · wall-hiding.ts · viewpoint.ts
│   ├── mesh/                      # faces, topos, vãos, esquadrias, pisos e montagem das partes
│   └── fixtures.ts
├── bench/ · tests/ · README.md
packages/config/eslint/renderer.js # barreiras do pacote
apps/web/
├── app/visualizacao/page.tsx
├── components/scene/              # falhas gráficas extraídas do diagnóstico
├── lib/webgl-support.ts
├── features/diagnostic/           # passa a usar components/scene
├── features/house-viewer/         # painel, informações, avisos, cena, câmeras, cores
└── e2e/visualization*.spec.ts
docs/adr/0007…0008 · docs/architecture.md · docs/design-system.md · SECURITY.md
```

**Fluxo**:

```text
unknown ─► openProject ─► ready ─► buildHouseScene ─► HouseScene ─► componentes da cena
                │                                        └─► framing, wall-hiding, viewpoint
                └─► demais situações ─► texto na página
```

**Structure Decision**: cálculo em um pacote sem React e desenho na feature, conforme a R-01. A feature não importa o diagnóstico: o que é comum desce para `components/scene`.

## Aprovações

Os quatro itens foram aprovados em 2026-12-13. A extensão é entregue sozinha, no PR 0, integrado antes dos demais. A última coluna registra a alternativa descartada.

| Item                                 | Documento                                                          | Se não for aprovado                                              |
| ------------------------------------ | ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| E1: corpos das paredes na análise    | [geometry-extension.md](contracts/geometry-extension.md), ADR-0008 | Sem solução que respeite o FR-002. O plano precisa ser refeito   |
| E2: trecho do vão em cada superfície | O mesmo                                                            | O renderer projeta o vão no eixo, repetindo uma conta do domínio |
| E3: ponto mais interno do polígono   | O mesmo                                                            | A função fica em `packages/renderer`                             |
| Pacote `packages/renderer`           | ADR-0007                                                           | O código puro fica em `apps/web/lib`, sem barreira automática    |

## Riscos

| Risco                                          | Tratamento                                                                                      |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Encontro de paredes não previsto               | Propriedades com plantas geradas, já ensaiadas com 28.312 casos                                 |
| Pacote sem build falhar no Next.js             | Primeira tarefa da 003.1, antes de qualquer outra                                               |
| Ponto claro entre faixas de uma face           | Conferência com GPU na 003.5 e correção já definida (R-03)                                      |
| Projeto no limite lento                        | Ponto de verificação obrigatório na 003.5. Sem Web Workers preventivos (FR-155)                 |
| Lavanderia com só 15% do piso visível ao abrir | Aceito pelo responsável e registrado em "Limitações Conhecidas" da spec, com os 48% do banheiro |
| Safari e Edge sem automação                    | Conferência manual. Sem acesso, consta como não verificado                                      |

## Complexity Tracking

Não há violação da Constitution. As adições que pedem justificativa:

| Adição                    | Por que é necessária                                                             | Alternativa mais simples rejeitada                                               |
| ------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `packages/renderer`       | FR-005 e FR-172 pedem geração testável sem navegador, com fronteira verificável  | Pasta em `apps/web`: a direção dos imports lá só é conferida na revisão          |
| Extensão do Geometry Core | O contrato não informa a forma das paredes nem o contato entre elas (L-01, L-02) | Derivar no renderer repetiria as regras das junções, o que o responsável proibiu |
