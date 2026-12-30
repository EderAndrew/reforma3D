# Arquitetura

Estado atual do Reforma3D: a fundação ([SPEC-001](../specs/001-project-foundation/spec.md)), o Geometry Core
([SPEC-002](../specs/002-geometry-core/spec.md)) e a visualização 3D de uma casa
([SPEC-003](../specs/003-procedural-3d-rendering/spec.md), concluída).
Este documento descreve o que existe. As decisões e seus motivos estão nas [ADRs](adr/).

## Organização do monorepo

pnpm workspaces com Turborepo: uma aplicação, um pacote de geometria, um de edição, um de dados de cena e um de configuração
([ADR-0001](adr/0001-organizacao-do-monorepo.md)).

| Caminho                                                     | Responsabilidade                                                                                                  |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `apps/web/`                                                 | Aplicação Next.js (App Router)                                                                                    |
| `apps/web/app/`                                             | Rotas, layout raiz, páginas de erro, estilos globais, fonte e ícone                                               |
| `apps/web/components/ui/`                                   | Componentes do shadcn/ui, copiados pela CLI. Não conhecem as features                                             |
| `apps/web/components/brand/`                                | Logo                                                                                                              |
| `apps/web/components/scene/`                                | Carga da cena 3D, alternativa em texto e perda de contexto, comuns às páginas                                     |
| `apps/web/components/errors/`                               | Conteúdo comum das páginas de erro                                                                                |
| `apps/web/features/<nome>/`                                 | Código de uma funcionalidade: estado, schemas, componentes e testes unitários                                     |
| `apps/web/lib/`                                             | Utilitários sem regra de negócio (`cn`, detecção de WebGL 2)                                                      |
| `apps/web/e2e/`                                             | Testes Playwright e a fixture que reprova erros de console, CSP e origem externa                                  |
| `apps/web/proxy.ts`                                         | CSP com nonce por requisição                                                                                      |
| `packages/config/` (`@repo/config`)                         | `tsconfig` e regras de ESLint compartilhadas entre a raiz e os workspaces                                         |
| `packages/geometry/` (`@repo/geometry`)                     | Domínio geométrico, sem framework. Veja [Geometry Core](#geometry-core)                                           |
| `packages/renderer/` (`@repo/renderer`)                     | Projeto validado → dados de cena, sem React. Veja [Renderer](#renderer)                                           |
| `packages/editor/` (`@repo/editor`)                         | Alterações, histórico e aparência da casa, sem framework. Veja [Editor](#editor)                                  |
| `packages/furniture/` (`@repo/furniture`)                   | Catálogo, objeto, orientação e formas da mobília, sem framework. Veja [Mobília](#mobília)                         |
| `packages/spatial-validation/` (`@repo/spatial-validation`) | O que o sistema confere entre os elementos da casa, sem framework. Veja [Validação espacial](#validação-espacial) |
| `packages/materials-budget/` (`@repo/materials-budget`)     | Materiais, quantidades e custo, sem framework. Veja [Materiais e orçamento](#materiais-e-orçamento)               |
| `scripts/`                                                  | Verificações da raiz (licenças)                                                                                   |
| `docs/`                                                     | Arquitetura, design system, referências de design e ADRs                                                          |
| `specs/`                                                    | Specs, planos, tarefas e evidências (Spec Kit)                                                                    |

Um pacote novo só é criado quando uma spec traz a primeira necessidade concreta. A direção prevista na
[constituição](../.specify/memory/constitution.md) (`domain`, `geometry`, `renderer`, `schemas`, `ui` e
uma API em NestJS) não é um conjunto de pastas a preencher.

## Fronteiras cliente/servidor

Componentes são de servidor por padrão. `"use client"` aparece só onde há estado interativo, evento ou
API do navegador.

| Arquivo                                                                                                        | Execução                         | Motivo                                                        |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------- |
| `app/layout.tsx`, `app/page.tsx`, `app/visualizacao/page.tsx`, `app/verificacao/page.tsx`, `app/not-found.tsx` | Servidor                         | Sem APIs de navegador                                         |
| `app/error.tsx`, `app/global-error.tsx`                                                                        | Cliente                          | Exigência do Next para boundaries de erro                     |
| `diagnostic-store-provider.tsx`, `diagnostic-panel.tsx`                                                        | Cliente                          | Estado interativo e eventos                                   |
| `features/house-viewer/house-viewer.tsx`                                                                       | Cliente                          | O projeto é aberto no navegador, sem passar pelo servidor     |
| `components/scene/` e as pastas `scene/` das features                                                          | Cliente. A cena usa `ssr: false` | WebGL só existe no navegador. Evita divergência de hidratação |
| `proxy.ts`                                                                                                     | Servidor                         | Só define cabeçalhos                                          |

Todas as páginas são renderizadas por requisição, porque o nonce da CSP muda a cada resposta
([ADR-0003](adr/0003-csp-com-nonce.md)).

Route Handlers, API Routes e Server Actions **não** são usados como backend. Regra de negócio no servidor
pertencerá a uma API em NestJS, quando uma spec exigir.

## A feature de diagnóstico

`features/diagnostic/` prova que tipagem, estado, validação, interface e 3D funcionam juntos. Ela é
**temporária**:

- O schema e a store não são contrato de domínio e não devem ser reaproveitados para plantas ou projetos.
- As distâncias da câmera são unidades de cena, sem significado métrico. A unidade do domínio é o
  milímetro ([ADR-0004](adr/0004-coordenadas-unidade-e-precisao.md)).
- Para descartá-la, apague o diretório, troque `app/page.tsx` e remova os testes E2E correspondentes.

O que as próximas specs devem reaproveitar é o padrão, descrito na
[ADR-0002](adr/0002-integracao-da-stack-3d.md): cena só no cliente, baixada sob demanda, renderizada sob
demanda e com alternativa visual.

### Fluxo do estado

```text
painel (controles) ── unknown ──► ação da store ── Zod ──► estado ──► seletores ──► painel e cena
                                        └─ inválido: { ok: false, issues }, estado intacto
```

- Há uma store Zustand por instância do Provider. Nada é compartilhado entre requisições no servidor.
- A câmera fica fora da store: o `OrbitControls` a move sem re-renderizar a interface. O pedido de
  restauração chega à cena pelo contador `cameraResetRequest`.

## Geometry Core

`packages/geometry` é a única fonte das medidas. Não conhece React, Three.js, navegador nem Node. É usado por
`packages/renderer` e por `apps/web`. O uso e as convenções estão no [README do pacote](../packages/geometry/README.md), e as decisões, nas ADRs
[0004](adr/0004-coordenadas-unidade-e-precisao.md), [0005](adr/0005-paredes-juncoes-e-ambientes.md) e
[0006](adr/0006-schema-rascunho-e-cotas.md).

Camadas em `src/`, da base para o topo. Cada uma só importa a si mesma, as anteriores e os módulos da base (`limits.ts`,
`issues.ts` e `units.ts`):

```text
math → project → geometry → measurement → serialization → fixtures
```

| Camada          | Responsabilidade                                                                          |
| --------------- | ----------------------------------------------------------------------------------------- |
| `math`          | Primitivas e relações entre segmentos, pontos e polígonos                                 |
| `project`       | Schema, tipos derivados dele e inversão de parede                                         |
| `geometry`      | Faces, junções, contornos, ambientes, limites virtuais e aberturas                        |
| `measurement`   | Superfícies, totais, cotas, confirmação e a análise, pública em `/analysis`               |
| `serialization` | Fronteira com dados externos: barreiras, validação, gravação, leitura e comparação        |
| `fixtures`      | Plantas fictícias com resultados feitos à mão, como a casa em `/fixtures/reference-house` |

Fluxo dos dados. Só entradas são gravadas, e tudo o que é medida sai da análise:

```text
JSON ou objeto ──► barreiras ──► schema ──► regras ──► Project ──► analyzeProject ──► medidas, superfícies e erros
                                    └─ rascunho: para aqui ──► Draft ──► analyzeProject ──► só o que não tem problema
```

Um rascunho só vira projeto por `validateProject`. A análise e a validação partem das mesmas regras, em `measurement/check.ts`.

- **Sem build**: o pacote expõe o TypeScript. O `tsconfig` de quem o consumir precisa de `allowImportingTsExtensions`.
- **Interface pública**: só os subcaminhos de `exports`, como `@repo/geometry/primitives`. Cada um aponta para o arquivo
  que define os símbolos.
- **Barreiras automáticas**: o lint tem uma lista de permissão de imports, impõe a ordem das camadas e reprova ciclos.
  O `tsconfig` não inclui tipos do navegador nem do Node. Um teste comprova que cada barreira funciona.

## Renderer

`packages/renderer` transforma um projeto em dados de cena por funções puras, testadas sem navegador nem GPU
([ADR-0007](adr/0007-renderer-separado-do-desenho.md)). Quem desenha é `apps/web/features/house-viewer`.

```text
unknown ──► openProject ──► ready ──► dados de cena ──► componentes da cena
                  └─► demais situações ──► texto na página, sem baixar o código 3D
```

- **Entrada única**: `openProject` sempre valida pelo Geometry Core. Só `ready` pode ser desenhado.
- **Transformação única**: `/coordinates` subtrai o centro dos limites, em mm, e converte para metros e para os eixos do Three.js
  ([ADR-0004](adr/0004-coordenadas-unidade-e-precisao.md)). `toProject` é a volta.
- **Dependência num só sentido**: `apps/web → renderer → geometry`. O lint do pacote só aceita `@repo/geometry/*`, `three` e módulos
  próprios, e o do Geometry Core recusa o renderer. Se faltar uma medida, ela é pedida ao Geometry Core.
- **Malhas**: `src/mesh/` gera paredes, vãos, molduras, vidros, soleiras e pisos a partir da análise, sem recalcular medidas. Cada trecho guarda a entidade de origem.
  A área triangulada é conferida com a do polígono, e uma falha nunca devolve uma casa parcial. O limite virtual não gera malha.
- **Emendas**: onde duas superfícies se encontram, os vértices coincidem. Sem isso, a GPU abre pontos claros entre elas. Um teste confere todas as fixtures.
- **Estado atual**: `buildHouseScene`, em `/house-scene`, gera a casa inteira, `frameOverview` e `frameTop`, em `/framing`, calculam as câmeras que a mostram por completo, e `viewpointOf`, em `/viewpoint`, o ponto da visão interna de cada ambiente. O modo escolhido fica em `house-viewer.tsx`, e a câmera, só na cena: os botões chamam a câmera do modo por uma referência, com os comandos de `scene/camera-commands.ts`.
  `/visualizacao` é o editor (SPEC-004): a casa de referência com a aparência definitiva, a seleção de elementos pela cena e por uma lista, os nomes dos ambientes e as áreas em texto, e a edição, descrita em [Editor](#editor). São três modos, com a câmera movida por ponteiro e por botões. Na visão 3D,
  `hiddenWalls`, em `/wall-hiding`, decide que paredes externas ficam ocultas, e a cena só muda a visibilidade dos objetos, a cada quadro, sem passar pela interface. As [medições](../specs/003-procedural-3d-rendering/validation/performance.md) têm método e limites.
- **Medidas**: `measurement-notices.ts` traduz a situação e as cotas em avisos, sem recalcular nada, e `measurement-panel.tsx` os mostra fora da cena. A pasta `verification/` é temporária e entrega casas de teste a `HouseViewer`. Nada fora dela, além da página, a usa.
- **Falhas**: `project-status.tsx` diz por que uma casa não aparece, só com as mensagens do Geometry Core e sem baixar o código 3D. Falhas do próprio 3D ficam em `components/scene/`, na região da cena.
- **Recursos gráficos**: trocar de casa libera os da anterior, e sair da página, todos. Quem cria e quem libera cada um está em [`packages/renderer/README.md`](../packages/renderer/README.md).
- **Desenho**: `HouseViewer` recebe o projeto por propriedade e o entrega à cena por `HouseContext`. As geometrias são descartadas pelo R3F, e os dois materiais, por `useSceneMaterials`.

## Editor

`packages/editor` guarda as regras da edição por funções puras, sem navegador (SPEC-004). Quem guarda o estado e desenha a tela é `apps/web/features/house-viewer/editor`. O uso de cada função e o limite de cada entrada estão em [`packages/editor/README.md`](../packages/editor/README.md), e um teste (`tests/public-contract.test.ts`) fixa os símbolos exportados.

- **Dependências**: `apps/web → editor → geometry` e `apps/web → renderer → geometry`, e os dois também importam `@repo/furniture`. O editor também importa os subcaminhos `budget` e `limits` de `@repo/materials-budget`, e nunca o cálculo. O editor e o renderer não se conhecem, e o Geometry Core não conhece nenhum dos três. O lint do editor recusa `react`, `three` e `@repo/renderer`.
- **Objetos (SPEC-005)**: a casa guarda `objects`, que não passam pelo Geometry Core. Uma operação de objeto mantém projeto, análise e aparência como as mesmas referências, e as da SPEC-004 mantêm `objects`. O arquivo da casa passou à versão 2 ([ADR-0012](adr/0012-arquivo-da-casa-versao-2-com-objetos.md)).
- **Orçamento (SPEC-007)**: a casa guarda `budget`, com o mesmo histórico e a mesma gravação. As 11 operações `budget-*` mantêm projeto, análise, aparência e objetos como as mesmas referências, e o preço de um objeto acompanha as operações dele no mesmo passo. O arquivo está na versão 3 e lê a 1 e a 2 ([ADR-0015](adr/0015-orcamento-na-casa-e-versao-3.md)).
- **Casa**: `openHouse`, em `/house`, valida o projeto e devolve a casa já analisada. `proposeEdit`, em `/edits`, devolve uma casa nova ou uma recusa, sem mudar a anterior. `/history` desfaz e refaz, `/appearance` guarda as cores, e `/house-file` escreve e lê o arquivo da casa, o mesmo texto da gravação.
- **Estado da aplicação**: `editor-store.ts` troca casa, cena e histórico de uma vez. A câmera e o que está sob o ponteiro ficam na cena, fora da store.
- **Gravação e arquivo**: `editor/storage/` grava no IndexedDB, uma gravação por vez e conferindo a revisão na mesma transação (`save-queue.ts`), e baixa o arquivo (`house-download.ts`). `replace-house.ts` só troca a casa depois de gravar a nova. Nada passa por rede, cookie ou `localStorage` ([SECURITY.md](../SECURITY.md)).
- **Deslocar parede**: `move-preview.ts` calcula a prévia pelo `moveWall` do Geometry Core, aproveita o resultado ao aplicar e não bloqueia a digitação.
- **Painel**: `element-properties.ts` traduz o projeto e a análise em textos, sem calcular medidas, e `review-texts.ts` é a única fonte do vocabulário: o dado `confirmed` aparece como "revisada".

## Mobília

`packages/furniture` (SPEC-005) guarda o catálogo dos 20 tipos, o objeto e a conferência dele, a orientação (`frameOf`, mover, medir, copiar) e a forma de cada tipo em primitivas, por funções puras. Só importa `@repo/geometry/limits`, `zod` e ele mesmo. O editor usa o catálogo e a conferência; o renderer transforma as formas em triângulos (`@repo/renderer/furniture-mesh`). Nenhum dos dois é importado por ele. O uso está em [`packages/furniture/README.md`](../packages/furniture/README.md), com a seção "Para a validação espacial" (cantos, base, topo, frente e o que a versão não verifica), e o ambiente do ponto de referência vem de `referenceRoomOf`, em `@repo/editor/objects`. Os valores derivados nunca são gravados (FR-024).

**Estado final (etapa 005.6)**: o editor tem 11 operações `object-*`, e a casa vai e volta byte a byte no arquivo da versão 2. Na tela, `apps/web/features/house-viewer/editor/furniture/` guarda o catálogo, o painel do objeto, os controles de mover, girar e medir, a cor, o nome, a cópia e os textos, e `scene/` desenha a mobília em uma camada com no máximo dois materiais. As regras ficam nos pacotes: a tela só traduz o resultado em texto e foco.

```text
apps/web → editor   → furniture → geometry/limits
apps/web → renderer → furniture
```

## Validação espacial

`packages/spatial-validation` (SPEC-006, [ADR-0013](adr/0013-analise-espacial-derivada.md)) recebe `{ project, analysis, objects }`, que a `House` do editor já tem, e devolve um relatório, por funções puras. Só importa `@repo/geometry`, os subcaminhos `frame`, `shapes`, `object` e `catalog` de `@repo/furniture` e ele mesmo. O uso está no [README do pacote](../packages/spatial-validation/README.md).

- **Derivado**: o relatório não recusa operação, não muda a casa, não entra no histórico e não é gravado. A análise é sempre refeita por inteiro, e só as peças de cada objeto e de cada casa ficam guardadas, por referência.
- **Pastas**: `src/planar` (polígonos convexos), `src/solids` (objetos, ambientes, paredes e vãos em peças) e `src/checks` (as regras).
- **Estado atual**: relações entre objetos, paredes, vãos, limites da casa e altura; `./relations` dá o que o painel mostra de um móvel, sem gerar resultado, e `./distances`, o que sobra em volta dele, calculado só com a seção "Espaço em volta" aberta (`editor/spatial/space-around.tsx`), ou em frente a uma porta ou passagem escolhida (`door-space.tsx`). A distância pedida em frente às portas (`requested-distance.tsx`) é estado da tela, fora da store, do histórico e da gravação; mudá-la só refaz os K-07, que `spatial-check.tsx` junta ao relatório. O resultado aberto chega à cena por contexto (`editor/spatial/highlighted.ts`), numa camada própria (`scene/finding-highlight.tsx`), sem refazer a casa. Os filtros e a ordem de "Anterior" e "Próximo" são funções puras (`finding-filters.ts`) sobre o relatório, com estado só na lista. Na tela, `apps/web/features/house-viewer/editor/spatial` carrega o pacote depois da primeira pintura, analisa numa tarefa própria depois de cada alteração confirmada, nunca durante um arraste, e guarda o resultado no estado do componente, fora da store e do histórico.

```text
apps/web → spatial-validation → furniture
                              → geometry
```

## Materiais e orçamento

`packages/materials-budget` (SPEC-007, [ADR-0014](adr/0014-dinheiro-e-quantidades-exatas.md)) recebe `{ project, analysis, budget, objects }` e devolve, por funções puras, quantas embalagens comprar e quanto custam. Só importa `@repo/geometry`, o subcaminho `catalog` de `@repo/furniture`, `zod` e ele mesmo. O uso está no [README do pacote](../packages/materials-budget/README.md).

- **Derivado**: o resultado sai da casa atual. Nada é gravado e a entrada não muda.
- **Exato**: dinheiro em centavos inteiros; a conta das embalagens e a divisão do custo usam `BigInt`. As medidas vêm do Geometry Core, sem segunda dedução de vãos.
- **Estado atual**: só a tinta é calculada, e nenhuma tela mostra o resultado. O editor usa só o formato e a conferência (`/budget` e `/limits`) para guardar o orçamento na casa.
- **Direção**: `apps/web → editor → materials-budget/{budget,limits}`.

```text
materials-budget → furniture (catalog)
                 → geometry
```

## Fluxo de imports

Os imports seguem uma única direção:

```text
app → features → components → lib
```

Para evitar ciclos:

- Uma camada nunca importa de outra à sua esquerda. `components/ui` não conhece features nem rotas.
- Uma feature não importa de outra. O que for comum desce para `components` ou `lib`, ou vira pacote.
- Não há arquivos `index.ts` que reexportam módulos. Importe do arquivo que define o símbolo.
- `packages/*` nunca importa de `apps/*`.

Em `packages/geometry`, `packages/furniture`, `packages/editor`, `packages/renderer`, `packages/spatial-validation` e `packages/materials-budget`, o lint verifica tudo isso, inclusive ciclos. Em `apps/web`, continua sendo uma convenção
conferida na revisão.

## Convenções de código

| Tema        | Convenção                                                                                                                                                                                |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arquivos    | `kebab-case`. Teste unitário ao lado do código (`*.test.ts`). E2E em `e2e/*.spec.ts`                                                                                                     |
| Nomes       | Código em inglês: `PascalCase` para componentes, tipos e schemas, `camelCase` para funções, `UPPER_SNAKE_CASE` para constantes de módulo. Interface, comentários e documentação em pt-BR |
| Imports     | `@/` para atravessar diretórios do app e caminho relativo dentro da mesma feature                                                                                                        |
| Componentes | Função nomeada com `export`. `export default` só onde o Next exige                                                                                                                       |
| Funções     | Pequenas, com uma responsabilidade. Lógica determinística fica fora de componentes, para ser testada sem navegador                                                                       |
| Tipos       | Derivados do schema Zod com `z.infer`, sem duplicar à mão. Entrada externa é `unknown` até ser validada. `any` é erro de lint                                                            |
| Comentários | Explicam o motivo e citam o requisito quando ajuda. Supressão de lint exige justificativa                                                                                                |
| Estilos     | Tokens semânticos ([design-system.md](design-system.md)), nunca cor literal em componente de interface                                                                                   |

### Tratamento de erros

- **Entrada inválida** é um resultado esperado: a função devolve `{ ok: false, issues }`, com o campo e
  uma mensagem em pt-BR. Não lança exceção.
- **Erro de programação ou configuração inconsistente** lança exceção.
- **Na interface**, a falha é contida no menor espaço possível: `SceneErrorBoundary` na região da cena,
  `error.tsx` na rota e `global-error.tsx` no documento. Todos oferecem "Tentar novamente".
- Mensagens ao usuário têm texto fixo. Nunca exibem stack, `digest`, caminho nem nome de biblioteca.

### Zod no navegador

A CSP proíbe gerar código dinamicamente, e o Zod testa esse recurso por padrão. `diagnostic-config.ts`
chama `z.config({ jitless: true })` para evitá-lo. Um módulo de cliente que use Zod sem passar por esse
arquivo precisa da mesma configuração, inclusive depois que a feature de diagnóstico sair.

## Primeira variável de ambiente

A aplicação não usa nenhuma hoje, e por isso não existe módulo de configuração. Ao introduzir a primeira:

1. Documente-a em `apps/web/.env.example`, com descrição e classificação, **sem valor real**.
2. Classifique-a: `NEXT_PUBLIC_*` é pública e vai para o navegador. Qualquer outro nome é privado.
3. Se influenciar o build, declare-a em `env` no `turbo.json`. O lint reprova a omissão.
4. Valide com um schema Zod, lido **uma única vez**, em um módulo próprio. O erro nomeia a variável e
   **não expõe o valor**:

```ts
const result = EnvSchema.safeParse({ API_URL: process.env.API_URL });
if (!result.success) {
  const names = result.error.issues.map((issue) => issue.path.join("."));
  throw new Error(`Variáveis de ambiente inválidas: ${names.join(", ")}`);
}
export const env = result.data;
```

Um módulo com variáveis privadas não pode ser importado por componente de cliente.
