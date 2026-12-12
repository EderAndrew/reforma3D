# Implementation Plan: SPEC-002 — Geometry Core

**Branch**: `002-geometry-core` | **Date**: 2026-12-12 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-geometry-core/spec.md`

## Summary

Criar `packages/geometry` (`@repo/geometry`), uma biblioteca TypeScript pura que representa uma residência de um
pavimento, deriva suas medidas e valida dados não confiáveis.

A ideia central: gravar o mínimo e derivar o resto. Paredes são segmentos no eixo, com espessura. Junções, faces,
contornos e áreas vêm de um único percurso pelas faces das paredes. O ambiente só declara quais faces o limitam, e o
núcleo confirma que elas formam um contorno. Divisórias e limites virtuais usam o mesmo percurso.

A entrega segue as [nove etapas](delivery-stages.md) e os três pull requests aprovados. As decisões estão em
[research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (`strict`, `noUncheckedIndexedAccess`) · Node.js 26.x · pnpm 11.29.1

**Primary Dependencies**: Zod 4.6.7, só na validação e na serialização. Desenvolvimento: Vitest 5.1.2, fast-check
4.11.0 e `eslint-plugin-import-x` (versão fixada na etapa 002.1, com ao menos 7 dias de publicação)

**Storage**: N/A. O pacote converte dados de e para texto JSON e não grava nada

**Testing**: Vitest no ambiente `node`. Testes por exemplo, com valores feitos à mão, e por propriedades, com semente
fixa. Medições com o `bench` do Vitest

**Target Platform**: qualquer ambiente ES2024. Sem APIs do navegador nem do Node

**Project Type**: biblioteca interna em monorepo, sem build próprio

**Performance Goals**: nenhuma meta prometida. Medir a Fixture F e um projeto no limite máximo (NFR-004), nas etapas
002.5 e 002.9

**Constraints**: erro de até 0,001 m e 0,001 m² nas fixtures. Resultado independente da ordem da entrada. Sem geração de
código. Sem mutação

**Scale/Scope**: 1 pacote, 12 subcaminhos públicos, mais um por arquivo de fixture, até 200 paredes e 50 ambientes por projeto

## Constitution Check

_GATE: avaliado antes da Phase 0 e reavaliado após a Phase 1._ Constitution **1.0.1**.

| Princípio                            | Verificação                                                                                                                                     | Pré-Phase 0 | Pós-Phase 1                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ---------------------------------------------- |
| **I. Simplicidade (NN)**             | Um pacote. Sem build, sem biblioteca geométrica, sem classes ou padrões extras. Um só tipo de cota                                              | ✅          | ✅ Dependências novas em _Complexity Tracking_ |
| **II. Domínio independente**         | Biblioteca pura, com barreira automática no `tsconfig` e no lint. Só entradas são gravadas. A renderização futura consome a análise             | ✅          | ✅ (R-11, data-model)                          |
| **III. Precisão**                    | ADR-0004 fixa milímetros fracionários e tolerâncias por finalidade. Conversões explícitas. Cota não altera a geometria. Sem dinheiro nesta spec | ✅          | ✅ (R-02, R-03, R-12)                          |
| **IV. IA**                           | Sem IA. Origem e confirmação já permitem separar o inferido do confirmado                                                                       | ✅ N/A      | ✅                                             |
| **V. Security by Design (NN)**       | Análise de ameaças em R-14. Limites antes do custo. Objetos estritos. Revalidação na leitura e na gravação                                      | ✅          | ✅                                             |
| **VI. Privacidade / LGPD**           | Sem log nem rede. Fixtures fictícias. Erros com trechos limitados                                                                               | ✅          | ✅                                             |
| **VII. UX / A11y / Estética**        | Sem interface. Códigos de erro permitem mensagens claras depois                                                                                 | ✅ N/A      | ✅ N/A                                         |
| **VIII. Código e contratos tipados** | `strict`, sem `any`. Tipos derivados do Zod. Contratos em `contracts/`                                                                          | ✅          | ✅                                             |
| **IX. Testabilidade**                | Valores esperados feitos à mão e publicados antes do código. Propriedades. Sem navegador ou GPU                                                 | ✅          | ✅ (fixtures.md)                               |
| **X. SDD (NN)**                      | Spec, plano, ADRs 0004 a 0006. `/speckit-analyze` antes da implementação                                                                        | ✅          | ✅                                             |

**Resultado do gate**: **APROVADO**, sem violações. O plano e as ADRs foram aceitos pelo responsável em 2026-12-12.

### Pontos de conformidade da spec

| Item                                 | Resolução                                                           |
| ------------------------------------ | ------------------------------------------------------------------- |
| C-1 — Unidade canônica               | ADR-0004                                                            |
| C-3 — Interface pública × `index.ts` | Um subcaminho por módulo. Convenção mantida, sem exceção            |
| C-5 — Zod no navegador               | `z.config({ jitless: true })` no módulo do schema do próprio pacote |

## Project Structure

### Documentation (this feature)

```text
specs/002-geometry-core/
├── spec.md
├── plan.md              # este arquivo
├── delivery-stages.md   # nove etapas aprovadas, com o mapa de requisitos
├── research.md          # Phase 0: D-01 a D-12 e ameaças
├── data-model.md        # Phase 1: entidades, limites e níveis de validação
├── quickstart.md        # Phase 1: roteiro de validação
├── contracts/
│   ├── public-api.md    # subcaminhos e garantias
│   ├── project-schema.md# JSON versão 1
│   ├── errors.md        # resultado, erros e códigos
│   └── fixtures.md      # Fixture F e erros esperados da G, feitos à mão
├── checklists/
├── validation/          # criado na implementação
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
packages/geometry/
├── package.json             # exports por módulo, sem index.ts
├── tsconfig.json            # estende @repo/config, sem DOM e sem Node
├── eslint.config.js
├── vitest.config.ts
├── README.md                # documentação do FR-160
├── bench/
└── src/
    ├── issues.ts · limits.ts · units.ts
    ├── math/                # primitives.ts, relations.ts
    ├── project/             # types.ts (do schema), schema.ts, reverse-wall.ts
    ├── geometry/            # junctions.ts, contours.ts, walls.ts, virtual-boundaries.ts, rooms.ts, openings.ts
    ├── measurement/         # surfaces.ts, dimensions.ts, confirmation.ts, analyze.ts
    ├── serialization/       # input-guard.ts, validate.ts, serialize.ts, equivalence.ts
    └── fixtures/
packages/config/
├── eslint/geometry.js       # imports permitidos, camadas, ciclos e determinismo
└── tsconfig/library.json    # só a biblioteca da linguagem
docs/
├── adr/0004…0006
└── architecture.md          # novo pacote, atualizado no PR 1
SECURITY.md                  # nova fronteira, atualizado a partir do PR 1
```

Testes ficam ao lado do código, como no app. `turbo.json` e a CI já executam `lint`, `check-types` e `test` de qualquer
pacote e não precisam mudar.

**Camadas**, da esquerda para a direita, sem volta:

```text
fixtures → serialization → measurement → geometry → project → math → issues · limits · units
```

**Structure Decision**: um pacote com diretórios por responsabilidade. A divisão segue as etapas, e cada uma acrescenta
arquivos sem reescrever os anteriores. `apps/web` não muda.

## Ordem de entrega

| PR                                 | Etapas        | Resultado verificável          |
| ---------------------------------- | ------------- | ------------------------------ |
| 1 — Mathematical Foundation        | 002.1         | V1, V2, V3, V8 e V9            |
| 2 — Residential Geometry           | 002.2 a 002.5 | V4, V8 e primeira parte de V10 |
| 3 — Project Integrity & Validation | 002.6 a 002.9 | V5 a V10                       |

Detalhes do plano que afetam as etapas:

- O schema nasce na 002.2, junto com as entidades, porque os tipos são derivados dele. Cada etapa acrescenta a sua
  parte. A 002.7 reúne os níveis, a varredura de entrada e a serialização.
- `analyzeProject` nasce na 002.3 e cresce até a 002.6.
- A tabela da Fixture F já está pronta, antes do código.

## Riscos

| Risco                                                | Tratamento                                                                                               |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Percurso de contornos errado em um caso não previsto | Propriedades com plantas geradas: soma das partes igual ao todo, rotação, translação e ordem das paredes |
| PR 2 grande demais para revisar                      | Reavaliar ao fim da 002.3 com o responsável, como aprovado                                               |
| Exigir pontos no eixo confundir quem cria dados      | `junction.misaligned` informa a distância. O futuro editor fará o encaixe                                |
| Consumo do TypeScript sem build pelo Next.js         | Contrato testado na 002.8. A configuração do app fica para a SPEC-003                                    |

## Complexity Tracking

Não há violação da Constitution. As adições que pedem justificativa:

| Adição                         | Por que é necessária                                                                   | Alternativa mais simples rejeitada                                    |
| ------------------------------ | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `fast-check` (dev)             | O FR-142 exige propriedades com entradas variadas e reproduzíveis                      | Gerador próprio não reduz o caso que falhou e viraria código a manter |
| `eslint-plugin-import-x` (dev) | `docs/architecture.md` previa a detecção de ciclos quando houvesse pacote de geometria | Só a regra de camadas não vê ciclos dentro da mesma camada            |
