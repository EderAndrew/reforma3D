# Implementation Plan: SPEC-005 — Parametric Furniture & Decoration

**Branch**: `005-parametric-furniture-decoration` | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

**Status**: **aprovado** pelo responsável em 2026-12-19, com os itens A-01 a A-09 (refinamentos na tabela Aprovações) e as decisões das rodadas de revisão. Nenhum código foi escrito. O PR 0 começa depois da aprovação do relatório final de verificação

**Input**: Feature specification from `specs/005-parametric-furniture-decoration/spec.md`

## Summary

Pôr no editor de `/visualizacao` 20 tipos de objetos com medidas reais: inserir, selecionar, mudar medidas, posicionar, girar, pintar, renomear, duplicar, remover, desfazer, guardar e trocar por arquivo.

Os objetos são dados da casa, ao lado do projeto e da aparência, e não passam pelo Geometry Core: uma operação de objeto mantém projeto, análise e aparência como os mesmos objetos, e por isso não valida, não analisa e não redesenha a casa. Catálogo, orientação, limites e formas ficam num pacote novo, sem interface, usado pelo editor (regras) e pelo renderer (malhas). O editor ganha as operações, o histórico com objetos e o formato 2 do arquivo; o app só mostra e pergunta.

Decisões em [research.md](research.md). Etapas e pull requests em [delivery-stages.md](delivery-stages.md).

## Technical Context

**Language/Version**: TypeScript 6.0.3 (`strict`) · Node.js 26.x · pnpm 11.29.1

**Primary Dependencies**: Next.js 16.5.1, React 19.3.1, Three.js 0.187.0, React Three Fiber 9.8.2, Drei 10.7.9, Zustand 5.1.0 e Zod 4.6.7, todas já no repositório. **Nenhuma dependência nova** (R-19). Sem GLTF, GLB, Web Worker ou instancing

**Storage**: o mesmo registro do IndexedDB da SPEC-004 (ADR-0011). Arquivo da casa na versão 2, com leitura da 1 (ADR-0012, a escrever na 005.1)

**Testing**: Vitest em `node` para catálogo, formas, operações, histórico e formato, com `fast-check` para propriedades. Playwright para fluxos, gravação e migração. GPU real para aparência

**Target Platform**: as mesmas da SPEC-004: duas últimas versões de Chrome, Edge e Firefox, e Safari 17+. A partir de 360 px de largura

**Project Type**: aplicação web e pacotes internos em monorepo

**Performance Goals**: metas a conferir, sem promessa fora da máquina de referência (R-16): operação de objeto desenhada em até 100 ms na Casa F com 200 objetos; quadro do arraste com p95 até 33 ms; `proposeEdit` de objeto com p99 até 5 ms

**Constraints**: abrir `/visualizacao` no máximo 15 ms acima da `main` (SC-012). Zero reconstrução da casa em operação de objeto (SC-013). CSP sem exceção nova. Zero rede externa. Envelope fixo de ±100.000 mm. 200 objetos, provisório até a V-01

**Scale/Scope**: 1 pacote novo (`@repo/furniture`), extensões aditivas em 2 (`@repo/editor`, `@repo/renderer`), 1 página evoluída. 20 tipos, até 200 objetos, sobre as casas da SPEC-004

## Constitution Check

_GATE: avaliado antes da Phase 0 e reavaliado após a Phase 1._ Constitution **1.0.1**.

| Princípio                            | Verificação                                                                                                                           | Pré-Phase 0 | Pós-Phase 1                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------- |
| **I. Simplicidade (NN)**             | Sem dependência, física, colisão, hierarquia, instancing ou Web Worker. Caixas e prismas. Um pacote novo, em _Complexity Tracking_    | ✅          | ✅ Uma malha por objeto, medida antes de otimizar (R-08)                                      |
| **II. Domínio independente**         | Objetos como dados versionados da casa. Cena derivada. Arraste fora da store. Um só histórico                                         | ✅          | ✅ (R-01, R-05, R-10, R-12)                                                                   |
| **III. Precisão**                    | mm inteiros nas medidas, posição exata, giro inteiro, seno e cosseno exatos nos ângulos retos, nada cortado para caber, valores à mão | ✅          | ✅ ([fixtures.md](contracts/fixtures.md))                                                     |
| **IV. IA**                           | Sem IA                                                                                                                                | ✅          | ✅                                                                                            |
| **V. Security by Design (NN)**       | Arquivo com objetos é a fronteira que muda. Schema estrito, catálogo interno, limites antes de montar, nomes só como texto            | ✅          | ✅ Ameaças em R-17                                                                            |
| **VI. Privacidade / LGPD**           | Tudo local. Objetos revelam o uso dos cômodos e são tratados como a planta. Nada no console ou na URL                                 | ✅          | ✅                                                                                            |
| **VII. UX / A11y / Estética**        | Tudo sem a cena e sem arraste. Destaque sem depender de cor. Formas foscas e simples                                                  | ✅          | ✅ ([ui-furniture.md](contracts/ui-furniture.md))                                             |
| **VIII. Código e contratos tipados** | `strict`, `z.strictObject`, contratos públicos fixados por teste nos três pacotes                                                     | ✅          | ✅ ([furniture-api.md](contracts/furniture-api.md), [editor-api.md](contracts/editor-api.md)) |
| **IX. Testabilidade**                | Operações, formas e formato sem navegador. Fidelidade provada sem GPU. Fixtures à mão                                                 | ✅          | ✅ (R-18)                                                                                     |
| **X. SDD (NN)**                      | ADR-0012 do formato 2. PR 0 para as extensões (FR-191). `/speckit-analyze` antes da implementação                                     | ✅          | ✅                                                                                            |
| **Persistência local-first**         | Versão 2 validada na leitura, leitura da 1 sem gravar, recusa inteira do inválido, nada sobrescrito sem confirmação                   | ✅          | ✅ ([house-file-v2.md](contracts/house-file-v2.md))                                           |
| **Renderização e desempenho**        | Geometria procedural, sem laço contínuo, casa não refeita por objeto, descarte medido, perda de contexto tratada                      | ✅          | ✅ ([renderer-furniture.md](contracts/renderer-furniture.md))                                 |

**Resultado do gate**: **APROVADO**, sem violação. Os itens de "Aprovações" dependem do responsável.

## Project Structure

### Documentation (this feature)

```text
specs/005-parametric-furniture-decoration/
├── spec.md
├── plan.md                 # este arquivo
├── research.md             # Phase 0: R-01 a R-19
├── data-model.md           # Phase 1
├── quickstart.md           # Phase 1: como validar
├── delivery-stages.md      # etapas 005.0 a 005.6 e PRs 0 a 4
├── contracts/
│   ├── furniture-api.md    # @repo/furniture: catálogo, objeto, orientação, formas
│   ├── editor-api.md       # acréscimos em @repo/editor
│   ├── house-file-v2.md    # formato 2 e migração da 1
│   ├── renderer-furniture.md  # @repo/renderer/furniture-mesh e camada da cena
│   ├── ui-furniture.md     # catálogo, painel, lista, teclado, arraste
│   └── fixtures.md         # valores feitos à mão
├── checklists/requirements.md
└── validation/             # criada na implementação
```

### Source Code (repository root)

```text
packages/
├── furniture/                         # NOVO (005.0)
│   ├── src/
│   │   ├── catalog.ts                 # 20 tipos, versão 1
│   │   ├── object.ts                  # schema, checkObject, nome, giro
│   │   ├── frame.ts                   # eixos locais, cantos, mover, P-08, cópia
│   │   ├── shapes.ts                  # componentes comuns
│   │   ├── shapes/<tipo>.ts           # um arquivo por tipo
│   │   ├── limits.ts
│   │   └── fixtures.ts
│   ├── tests/                         # contrato público, README, barreiras, fidelidade
│   ├── eslint.config.js · package.json · tsconfig.json · README.md
├── editor/src/                        # 005.1
│   ├── house.ts · assemble.ts         # objects
│   ├── objects.ts                     # NOVO: ambiente de referência, ponto de inserção, grupos, nomes
│   ├── edits.ts                       # operações de objeto, efeito, recusas
│   ├── object-edits.ts                # NOVO: rascunho e intenção das operações de objeto
│   ├── history.ts                     # Snapshot com objects
│   └── house-file.ts                  # versão 2, leitura da 1
├── renderer/src/
│   └── furniture-mesh.ts              # NOVO (005.1)
└── config/eslint/
    ├── furniture.js                   # NOVO
    └── editor.js · renderer.js        # + @repo/furniture/*

apps/web/features/house-viewer/
├── editor/                            # 005.2 a 005.5
│   ├── editor-store.ts                # Selection "object", commit sem refazer a cena
│   ├── furniture/                     # NOVO: catálogo, prévias, painel, mover, girar, cor, textos
│   └── element-list.tsx               # grupo "Objetos"
└── scene/
    ├── furniture-layer.tsx · furniture-geometry.ts · furniture-paint.ts   # NOVOS
    ├── object-highlight.tsx · object-drag.ts                              # NOVOS
    ├── element-at.ts · element-picker.tsx                                 # role "object"
    └── scene-lights.tsx                                                   # sombras após objeto

docs/
├── adr/0012-arquivo-da-casa-versao-2-com-objetos.md   # NOVO (005.1)
├── architecture.md · design-system.md                  # atualizados
SECURITY.md                                             # ameaças dos objetos (005.6)
```

### Fluxo de uma operação de objeto

```text
painel / teclado / arraste solto / catálogo
        │  Edit (object-*)
        ▼
proposeEdit(house, edit) ── @repo/furniture: checkObject, frameOf, limites
        │  projeto, análise e aparência: as mesmas referências
        ▼
checkObjectIntent ── recusa: estado anterior inteiro, motivo na tela
        │
        ▼
store.commit({ house, label, scene: null })  ── histórico (Snapshot com objects) ── fila de gravação (versão 2)
        │
        ▼
FurnitureLayer: só o <group> do objeto muda; a casa não é redesenhada
```

**Structure Decision**: o domínio dos objetos vira pacote próprio porque editor e renderer precisam das mesmas faixas e formas e não podem importar um ao outro (R-01). A interface fica dentro da feature `house-viewer`, que já tem a cena, a seleção e o histórico.

## Aprovações

Todos os itens foram aprovados pelo responsável em 2026-12-19. A coluna "Refinamento aprovado" registra o que a aprovação acrescentou; a última coluna registra a consequência que a recusa teria tido.

| #    | Item                                                                                              | Documento                                                           | Refinamento aprovado                                                                                                                                                                                                                     | Se não tivesse sido aprovado                                                     |
| ---- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| A-01 | Pacote novo `packages/furniture`                                                                  | R-01, [furniture-api.md](contracts/furniture-api.md)                | Catálogo, contratos, objetos, transformações, limites, validações e fixtures no pacote, sem depender do editor, do renderer nem de framework de interface. A SPEC-006 consome o pacote e o Geometry Core sem passar pelo editor          | Catálogo e formas no editor, e malhas no app, contra a ADR-0007                  |
| A-02 | PR 0 com o pacote novo e as extensões do editor e do renderer, sem mudança visível (FR-191)       | [delivery-stages.md](delivery-stages.md)                            | 41 tarefas aceitas provisoriamente, hoje 44 com T088, T098 e T099. Nenhuma em `apps/web`. Justificativa do renderer em "Achados" 8                                                                                                       | Extensões dentro dos PRs de interface, sem a prova isolada de regressão          |
| A-03 | Identidades `objeto-N` num espaço próprio, e "outra entidade" do SEC-007 lida como "outro objeto" | R-03                                                                | Unicidade só entre objetos. Seleção, histórico, caches e renderer usam sempre tipo e identidade juntos. Sem código `id-collision`. Isolamento provado com identidades coincidentes num arquivo válido (T099)                             | Espaço comum com o projeto: recusar identidades iguais às de paredes e ambientes |
| A-04 | Formato 2 do arquivo e migração da 1 (ADR-0012)                                                   | R-13, [house-file-v2.md](contracts/house-file-v2.md)                | Preservar por inteiro P-17, P-29, SC-028 e as garantias de transação de importar e restaurar                                                                                                                                             | Outro formato, com o plano revisto                                               |
| A-05 | Giro guardado em graus inteiros, contra os radianos da ADR-0004                                   | R-02                                                                | Inteiro de 0 a 359, entrada numérica e passos de 90° normalizados de forma determinística. Sem giro fracionário                                                                                                                          | Radianos no arquivo, com conversão para mostrar e risco de 370° ≠ 10°            |
| A-06 | Composição das formas, tons fixos e paleta de objetos                                             | R-07, R-14, [furniture-api.md](contracts/furniture-api.md) § Formas | Uma cor principal por objeto, pela paleta ou pelo código `#rrggbb` (P-11). Nenhuma face visível ausente nas câmeras: o tapete tem face de baixo e `openBottom` saiu (R-08)                                                               | Outras formas e cores, com a fidelidade provada do mesmo jeito                   |
| A-07 | Cada passo de mover pelo teclado é um passo do histórico, sem agrupar (D-07)                      | R-11                                                                | Só a movimentação feita gera entrada; recusa e operação sem efeito não geram. Limites do histórico mantidos                                                                                                                              | Regra de agrupamento por tempo, com operação nova no histórico                   |
| A-08 | Tetos de triângulos (1.000 por objeto, 100.000 no total) e metas do R-16                          | R-04, R-07, R-16                                                    | O teto total vale só para o mobiliário e é propriedade do catálogo, provada por teste nas combinações extremas e nos pontos de corte (T010, T098). Metas de gravar e ler, malhas, materiais e chamadas de desenho somam-se às anteriores | Outros valores                                                                   |
| A-09 | Catálogo como região do painel, não como diálogo; fecha depois de inserir                         | R-15, [ui-furniture.md](contracts/ui-furniture.md)                  | Na recusa, o catálogo fica aberto, o foco fica no botão do tipo e o motivo é mostrado e anunciado. Sem inserção contínua                                                                                                                 | Diálogo modal, que esconde a cena durante a escolha                              |

## Achados da revisão

1. **FR-191 pede PR 0.** A spec recomendava não abrir PR 0 se o Geometry Core não precisasse de extensão (A1), mas o FR-191 cobre também o renderer e os contratos existentes, e o plano estende os dois. Por isso há PR 0, com todo o domínio e nenhuma mudança visível. Efeito bom: o PR 1 já mostra as formas reais, sem forma provisória (A-02).
2. **SEC-007 e EC-45.** O EC-45 deixa o espaço de identidade ao plano; o SEC-007 manda recusar identidade que "colida com outra entidade". O Geometry Core já usa espaços por coleção, e o plano segue isso (A-03).
3. **Recusa por falta de forma (FR-034) não acontece.** Com as faixas aprovadas e as regras de forma, toda combinação tem forma, e o teste das 27 combinações prova isso. O código de recusa existe, mas nenhum caso o alcança.
4. **Fidelidade exata.** O FR-032 aceita até 1 mm; as formas são exatas em mm no espaço local. A tolerância de 1 mm fica só para a malha em metros, em `Float32`.
5. **Nenhum teto de triângulos é conferido em tempo de execução para a soma.** 200 objetos do tipo mais complexo cabem no teto total; um teste prova isso, e então nenhum objeto válido é cortado (R-04, [renderer-furniture.md](contracts/renderer-furniture.md)).
6. **Cem passos de mover pelo teclado esgotam o histórico** (A-07). Fica registrado como limitação.
7. **A frente no giro 0° aponta para baixo na vista superior.** É uma convenção interna, invisível na tela, que só fixa os números das fixtures.
8. **Por que o renderer entra no PR 0** (A-02). `buildFurnitureMesh` e `placementOf` são funções puras, sem React nem navegador (ADR-0007). Só elas provam que a malha desenhada tem as medidas do objeto (FR-032, SC-021) antes de existir tela; o teto de triângulos é conferido antes de alocar; e a T088, antecipada para o PR 0, depende delas. Revisão das tarefas do PR 0: todas ficam em `packages/`, `docs/` e `validation/`, e `apps/web` não muda.
9. **Máximo efetivo de 500 triângulos.** Para que 200 objetos de qualquer tipo caibam em 100.000, o pior caso do catálogo, nas combinações extremas, precisa ficar em até 500. Não há constante para isso: o teste agregado da T098 prova o valor.

## Riscos

| Risco                                            | Tratamento                                                                                                                                                                                           |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Abertura da página mais de 15 ms acima da `main` | Catálogo e prévias por `import()`. Base na 005.1, medição na 005.2 e na 005.6, intercaladas com a `main`                                                                                             |
| Arraste disputar o gesto com a câmera            | Ouvinte em captura só no objeto selecionado (R-10). E2E com mouse, toque e roda. Arraste em etapa própria (A6)                                                                                       |
| 200 objetos não sustentarem as metas             | V-01 na 005.4, antes do merge do PR 2. Se falhar, os cinco passos do R-16 e nova aprovação do responsável. `MAX_OBJECTS` não muda sem ela                                                            |
| Sombras e chamadas de desenho com muitos objetos | Mapa de sombras só ao confirmar. Medir chamadas do passe principal, do destaque e das sombras na V-01 antes de pensar em compartilhar recursos                                                       |
| Tapete tremular sobre o piso                     | Face de baixo voltada para o piso, cortada pelo lado único do material, e `polygonOffset` no material compartilhado dos objetos rentes ao piso (R-08). Conferido em GPU real nas três câmeras (T100) |
| Versão anterior do app aberta em outra aba       | Recusa sem apagar, já no código atual (EC-49)                                                                                                                                                        |
| PR 0 e PR 2 grandes                              | Pontos de divisão em [delivery-stages.md](delivery-stages.md)                                                                                                                                        |
| Formas pouco reconhecíveis                       | Conferência visual dos 20 tipos na 005.2, e a sessão com pessoa de fora depois do PR 2                                                                                                               |

## Complexity Tracking

Não há violação da Constitution. As adições que pedem justificativa:

| Adição                                     | Por que é necessária                                                                                         | Alternativa mais simples rejeitada                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `packages/furniture`                       | Editor e renderer precisam das mesmas faixas e formas, sem importar um ao outro. Fidelidade provada sem cena | Catálogo no editor e malhas no app: geometria fora de pacote, contra a ADR-0007 |
| Subcaminho `@repo/renderer/furniture-mesh` | Nenhuma função atual gera malha fora da casa                                                                 | Malhas no app, sem teste de pacote                                              |
| Segunda camada de validação (intenção)     | Mesma regra da ADR-0009: uma operação de objeto não pode mudar outro objeto nem a casa                       | Só o schema: não prova que nada mais mudou                                      |
| Arraste com ouvinte em captura             | Separar o gesto do objeto do da câmera sem mudar a SPEC-004 (C-02)                                           | `TransformControls` do Drei: alças em três eixos, contra o P-07 e o "sem CAD"   |
