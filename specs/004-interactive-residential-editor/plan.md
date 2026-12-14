# Implementation Plan: SPEC-004 — Interactive Residential Editor

**Branch**: `004-interactive-residential-editor` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Status**: **aprovado** pelo responsável em 2026-12-13. Nenhum código foi escrito

**Input**: Feature specification from `specs/004-interactive-residential-editor/spec.md`

## Summary

Transformar `/visualizacao` em um editor: selecionar, medir, mudar, pintar, confirmar, desfazer, guardar e trocar de casa por arquivo.

Cada alteração gera um candidato inteiro, que passa pela validação do Geometry Core **e** pela conferência da intenção. Só então vira a casa atual, um passo do histórico e uma gravação. As regras geométricas novas ficam no Geometry Core,
as alterações e o histórico, em um pacote sem interface, e o app só mostra e pergunta.

Decisões em [research.md](research.md). Etapas e pull requests em [delivery-stages.md](delivery-stages.md).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (`strict`) · Node.js 26.x · pnpm 11.29.1

**Primary Dependencies**: Next.js 16.5.1, React 19.3.1, Three.js 0.187.0, React Three Fiber 9.8.2, Drei 10.7.9, Zustand 5.1.0 e Zod 4.6.7, todas já no repositório. **Nenhuma dependência nova**

**Storage**: IndexedDB do navegador, uma casa, sem biblioteca. Arquivo JSON versionado para exportar e importar

**Testing**: Vitest em `node` para regras, histórico e formato. Playwright para fluxos, gravação e abas. GPU real para aparência

**Target Platform**: duas últimas versões de Chrome, Edge e Firefox, e Safari 17+. A partir de 360 px de largura

**Project Type**: aplicação web e pacotes internos em monorepo

**Performance Goals**: metas a conferir na 004.2, sem promessa: alteração geométrica desenhada em 100 ms na Fixture F e 250 ms no limite, p95 (R-13)

**Constraints**: abrir no máximo 15 ms acima da `main`, medida junto, critério aceito pelo responsável em 2026-12-14 (antes, 510 ms, e 500 no início). CSP sem exceção nova. Zero rede externa. Nenhuma reconstrução da cena fora de edição geométrica

**Scale/Scope**: 1 pacote novo, extensões aditivas em 2, 1 página evoluída e 1 nova de testes. Até 200 paredes, 200 aberturas e 50 ambientes

## Constitution Check

_GATE: avaliado antes da Phase 0 e reavaliado após a Phase 1._ Constitution **1.0.1**.

| Princípio                            | Verificação                                                                                                          | Pré-Phase 0 | Pós-Phase 1                                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------- |
| **I. Simplicidade (NN)**             | Sem dependência, solucionador, Web Worker ou atualização parcial. Um pacote, em _Complexity Tracking_                | ✅          | ✅ Histórico por cópias, medido (R-04)        |
| **II. Domínio independente**         | Um só modelo. Aparência à parte. Câmera e ponteiro fora do estado da interface. Histórico desde a fundação           | ✅          | ✅ (R-01, R-15)                               |
| **III. Precisão**                    | Regras no Geometry Core. Medida editada perde a confirmação. Entrada lida por dígitos. Valores à mão antes do código | ✅          | ✅ ([fixtures.md](contracts/fixtures.md))     |
| **IV. IA**                           | Sem IA                                                                                                               | ✅          | ✅                                            |
| **V. Security by Design (NN)**       | Ameaças da gravação e do arquivo em R-16. Um só leitor para dados de fora                                            | ✅          | ✅                                            |
| **VI. Privacidade / LGPD**           | Tudo local. Aviso de onde os dados ficam, exportar e apagar. Sem nome da casa no arquivo                             | ✅          | ✅                                            |
| **VII. UX / A11y / Estética**        | Toda edição sem a cena e por teclado. Destaque sem depender de cor. Desfazer                                         | ✅          | ✅ ([ui-editor.md](contracts/ui-editor.md))   |
| **VIII. Código e contratos tipados** | `strict`, schemas estritos e versionados, contratos em `contracts/`                                                  | ✅          | ✅                                            |
| **IX. Testabilidade**                | Edição, histórico e formato sem navegador                                                                            | ✅          | ✅ (R-17)                                     |
| **X. SDD (NN)**                      | ADRs 0009 a 0011 aceitas. `/speckit-analyze` antes da implementação                                                  | ✅          | ✅                                            |
| **Persistência local-first**         | IndexedDB, versão, validação na leitura, exclusão, exportação e importação                                           | ✅          | ✅ ([house-file.md](contracts/house-file.md)) |
| **Renderização e desempenho**        | Cena refeita só por geometria, recursos liberados, medição na primeira edição                                        | ✅          | ✅                                            |

**Resultado do gate**: **APROVADO**, sem violação. Os itens de "Aprovações" foram aceitos pelo responsável em 2026-12-13.

## Project Structure

### Documentation (this feature)

```text
specs/004-interactive-residential-editor/
├── spec.md · plan.md
├── research.md            # Phase 0: D-01 a D-16 e ameaças
├── data-model.md          # Phase 1: casa, estados e transições
├── delivery-stages.md     # etapas 004.0 a 004.7 e seis PRs
├── quickstart.md          # Phase 1: roteiro V1 a V21
├── contracts/
│   ├── geometry-extension.md   # G1 a G5, aprovadas
│   ├── editor-api.md           # @repo/editor e acréscimos do renderer
│   ├── house-file.md           # gravação e arquivo
│   ├── fixtures.md             # valores feitos à mão
│   └── ui-editor.md
├── checklists/ · validation/   # validation/ nasce na implementação
└── tasks.md               # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
packages/geometry/src/
├── geometry/attachments.ts             # interno: o que está ligado a uma parede
├── geometry/move-wall.ts               # G1
├── measurement/{opening-links,clearances,opening-position}.ts   # G2, G3, G5
└── geometry/pending-positions.ts       # G4
packages/editor/                        # novo
├── src/{house,appearance,edits,history,house-file,length-input,limits}.ts
└── tests/ · bench/ · README.md
packages/renderer/src/                  # S1 a S3
packages/config/eslint/editor.js        # barreiras do pacote
apps/web/
├── app/visualizacao/page.tsx           # o editor
├── app/verificacao/page.tsx            # casas de teste, sem edição
├── features/house-viewer/
│   ├── editor/                         # store, barra, lista, painel, campos, avisos, textos
│   ├── editor/storage/                 # IndexedDB, fila e arquivo
│   ├── scene/                          # ponteiro, destaque, câmera estável
│   └── verification/
└── e2e/editor-*.spec.ts
docs/adr/0009…0011 · docs/architecture.md · docs/design-system.md · SECURITY.md
```

**Fluxo**:

```text
campo ou gesto ─► Edit ─► proposeEdit ─► candidato válido e igual à intenção ─► cena gerada ─► casa atual
                              │                                                                ├─► histórico
                              └─► recusa ─► texto junto ao campo                               └─► gravação
arquivo ou navegador ─► readHouse ─► casa nova ─► confirmação ─► gravação ─► troca
```

**Structure Decision**: a edição fica dentro da feature `house-viewer`, porque usa a mesma cena, e uma feature não pode importar outra.

## Aprovações

Todos os itens foram aprovados em 2026-12-13. A última coluna registra a consequência que a recusa teria.

| Item                               | Documento                                                          | Se não for aprovado                                                  |
| ---------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------- |
| G1 a G5 no Geometry Core, no PR 0  | [geometry-extension.md](contracts/geometry-extension.md), ADR-0009 | Sem deslocamento nem confirmação que respeitem o FR-002              |
| Pacote `packages/editor`           | [editor-api.md](contracts/editor-api.md), ADR-0009                 | O mesmo código em `apps/web`, com a fronteira só na revisão          |
| S1 a S3 no renderer                | [editor-api.md](contracts/editor-api.md)                           | Validação em dobro, cena que salta e câmera interna dentro da parede |
| Aparência e arquivo                | [house-file.md](contracts/house-file.md), ADR-0010                 | Outro formato, com o plano revisto                                   |
| IndexedDB sem biblioteca           | ADR-0011                                                           | Biblioteca nova, com avaliação de dependência                        |
| Teto do histórico, metas e limites | [data-model.md](data-model.md), R-04, R-13                         | Outros valores                                                       |

## Achados da revisão

Apresentados com o plano e aceitos em 2026-12-13.

1. **Visão interna e câmera parada.** O FR-081 manda preservar a posição, e o SC-009 só abre exceção para o EC-32. Se uma parede chegar a menos de 300 mm da câmera, sem tirar a visão interna do ambiente, ficar parada a deixaria colada ou
   dentro da parede. **Aprovado**: ir ao ponto novo do mesmo ambiente, com aviso (EC-72).
2. **Textos sem artigo.** A spec exemplifica "para o lado do Quarto". Com nomes livres, o artigo erraria em "do Cozinha". O contrato usa "Para o lado: Quarto".
3. **Limite de deslocamento por lado não será mostrado.** É opcional, e não há como prometer um número exato (R-02).
4. **Testes que mudam de endereço.** Os E2E que abrem casas de teste passam a usar `/verificacao`. As verificações não mudam, e cada arquivo é registrado (FR-154).
5. **Depois do EC-71**, a próxima alteração tenta salvar de novo e, se conseguir, substitui a casa anterior. A segunda confirmação diz isso.

## Decisões acrescentadas depois da aprovação

Em 2026-12-13, três rodadas de revisão acrescentaram os pontos P-29 a P-39 da spec. Eles **não** mudam a arquitetura, os pacotes, os acréscimos aprovados nem a quantidade de PRs.

| O que entra                                                        | PR  | Onde                                          |
| ------------------------------------------------------------------ | --- | --------------------------------------------- |
| Distâncias antes e depois, só como casos de teste de G3            | 0   | [fixtures.md](contracts/fixtures.md), E13     |
| "Revisada", origens neutras, "Casa de exemplo" e "este projeto"    | 1   | [ui-editor.md](contracts/ui-editor.md), R-20  |
| Altura em todas as paredes, nome do projeto, aviso neutro e sessão | 2   | [editor-api.md](contracts/editor-api.md), E12 |
| Prévia do deslocamento e aviso do profissional                     | 3   | R-19                                          |
| Textos de abrir arquivo, identificação na troca e nome com hora    | 4   | [house-file.md](contracts/house-file.md)      |

## Riscos

| Risco                                                        | Tratamento                                                                                            |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Configuração de parede não prevista nas regras               | Propriedades com plantas geradas. A validação e G2 recusam o que escapar                              |
| Abertura da página mais de 15 ms acima da `main`             | Medir em cada etapa, intercalada com a `main`. Carga sob demanda. Acima da meta, volta ao responsável |
| Recursos gráficos vazarem a cada edição                      | Sonda de buffers da SPEC-003, com 100 alterações, já na 004.2                                         |
| Câmera que se move ao editar                                 | Origem fixa, chaves separadas e teste da posição nos três modos                                       |
| IndexedDB diferente entre navegadores e em navegação privada | Conferir Chrome, Firefox e Safari na 004.5. Edge, se houver acesso                                    |
| Grade de 1.000 junções: cerca de 0,5 s por edição            | Limitação aceita. Medir e registrar                                                                   |
| Prévia parar a página ao digitar                             | Modo lento acima de 100 ms (R-19). O primeiro cálculo ainda pode parar, e é medido                    |
| PR 1, PR 2 e PR 3 grandes                                    | Ponto de divisão em [delivery-stages.md](delivery-stages.md)                                          |

## Complexity Tracking

Não há violação da Constitution. As adições que pedem justificativa:

| Adição                                 | Por que é necessária                                                                                | Alternativa mais simples rejeitada                                      |
| -------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `packages/editor`                      | FR-003 e US-011 pedem edição sem interface, com fronteira verificável. As próximas specs o usam     | Pasta em `apps/web`: a direção dos imports lá só é conferida na revisão |
| Extensão do Geometry Core              | Deslocar, medir distância livre e listar pendências são regras geométricas (L-02, L-08, L-18, L-19) | Calcular na interface, contra o FR-002                                  |
| Segunda conferência, além da validação | O Geometry Core aceita plantas válidas que a pessoa não pediu. Quatro casos na Fixture F            | Só validar: falha no SC-019                                             |
| Store Zustand                          | Cinco consumidores que atualizam em separado (FR-122)                                               | `useReducer` com contexto atualiza todos a cada mudança                 |
