# Rastreabilidade da SPEC-003

Liga cada requisito da [spec](../spec.md) ao teste ou à evidência que o comprova (T100). Conferido em 2026-12-13.

**Como ler**: `house-scene` é `packages/renderer/src/house-scene.test.ts`, e `tests/limits`, `packages/renderer/tests/limits.test.ts`. `web/…` fica em
`apps/web/features/house-viewer/`, `e2e/…` em `apps/web/e2e/` e `geometry/…` em `packages/geometry/src/`. Depois dos dois pontos vem um trecho do título do teste ou do grupo.

**Como foi conferido**: um script avulso comparou os identificadores com os da spec e procurou cada trecho entre os testes aprovados na última execução. São 102 FR, 10 SEC,
8 NFR, 30 SC e 52 casos de borda, e nenhum ficou de fora. Ele prova que o teste existe e passa. Que o teste cobre o requisito foi conferido por leitura.

**Pendentes**: FR-193 e FR-194 (PR 4 e aprovação formal), SC-021 (CI do PR 4) e SC-026 (pessoa de fora). O FR-140 está atendido, com o Edge declarado como não verificado.

## Requisitos funcionais

| Id     | Teste ou evidência                                                                                                                                                                                                                          |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | `tests/boundaries`: reprova geometry-internal.ts. `tests/boundaries`: reprova uses-react.ts. `tests/boundaries`: o lint dele reprova importar o renderer. `tests/boundaries`: não depende do renderer nem o cita                            |
| FR-002 | `house-scene`: cada face e cada ponta têm a área líquida da análise. `mesh/floor`: falha quando a área triangulada não é a informada. [ADR-0008](../../../docs/adr/0008-corpos-das-paredes-e-vaos.md)                                       |
| FR-003 | [contrato da extensão](../contracts/geometry-extension.md). [etapa 0](stage-0.md). [ADR-0008](../../../docs/adr/0008-corpos-das-paredes-e-vaos.md). `geometry/measurement/analyze`: corpos                                                  |
| FR-004 | `house-scene`: a entrada congelada serve. `open-project`: não altera a entrada e devolve uma cópia. `tests/public-contract`: é a mesma depois de refazer a cena                                                                             |
| FR-005 | `tests/readme-example`: sem navegador nem GPU. `tests/boundaries`: não conhece APIs do navegador nem do Node. [ADR-0007](../../../docs/adr/0007-renderer-separado-do-desenho.md)                                                            |
| FR-010 | `open-project`: openProject: situação. `open-project`: os dois avisos podem aparecer juntos. `web/project-status`: um texto por situação. `web/measurement-notices`: noticesOf: situação                                                    |
| FR-011 | `open-project`: openProject: marca falsa. `tests/hostile-input`: dados que não são só dados                                                                                                                                                 |
| FR-012 | `open-project`: I: cota confirmada divergente. `web/measurement-notices`: nenhum texto chama o projeto de inválido. `e2e/visualization-notices`: a Fixture I traz a medida informada                                                        |
| FR-013 | `house-scene`: falhas, sem cena parcial. `e2e/visualization-failures`: mensagem certa, e a casa anterior some. `e2e/visualization-failures`: as 20 entradas da Fixture G                                                                    |
| FR-014 | `open-project`: openProject: rascunho                                                                                                                                                                                                       |
| FR-020 | `coordinates`: preserva a forma. `coordinates`: é rotação, sem espelhar. [README do renderer](../../../packages/renderer/README.md). [ADR-0004](../../../docs/adr/0004-coordenadas-unidade-e-precisao.md)                                   |
| FR-021 | `coordinates`: ida e volta. `coordinates`: distâncias, divididas por 1000. `coordinates`: ângulos entre direções. `coordinates`: o lado de cada face é mantido                                                                              |
| FR-022 | `coordinates`: centralização. `coordinates`: é reversível                                                                                                                                                                                   |
| FR-023 | `coordinates`: não arredonda. `coordinates`: distâncias, divididas por 1000                                                                                                                                                                 |
| FR-030 | `mesh/wall-solid`: volume da conta, uma malha por parede. `mesh/wall-solid`: O: base elevada. `house-scene`: mede 10,30 × 6,40 × 2,70 m                                                                                                     |
| FR-031 | `mesh/wall-solid`: parede compartilhada: uma vez. `house-scene`: tem 8 paredes                                                                                                                                                              |
| FR-032 | `mesh/wall-solid`: volume da conta, uma malha por parede. `mesh/wall-solid`: divisória: duas faces. `mesh/wall-solid`: pilar ligado a uma parede. `house-scene`: volume das paredes, área dos pisos                                         |
| FR-033 | `tests/walls.properties`: volume da conta, encontros fechados e nenhuma superfície repetida. `house-scene`: nada se sobrepõe entre paredes. `house-scene`: as superfícies se encontram nos vértices                                         |
| FR-034 | `mesh/wall-solid`: cada uma só tem a sobra do piso. `tests/walls.properties`: cada parede, com os seus contatos, é fechada                                                                                                                  |
| FR-035 | `mesh/wall-solid`: alturas e bases diferentes                                                                                                                                                                                               |
| FR-036 | `mesh/wall-face`: dois triângulos, 10,80 m² e os quatro cantos. `mesh/wall-face`: os cantos do vão são exatos. `mesh/wall-solid`: cada superfície tem a área e os cantos da análise                                                         |
| FR-040 | `mesh/floor`: todos os cantos do ambiente, e nenhum triângulo fora. `house-scene`: pisos somam 59,62 m²                                                                                                                                     |
| FR-041 | `mesh/floor`: não passa por baixo de paredes. `mesh/floor`: virado para cima e sem sobreposição. `mesh/floor`: espaço fechado sem ambiente declarado                                                                                        |
| FR-042 | `mesh/floor`: na elevação zero. `mesh/floor`: parede com base elevada não sobe o piso. [README do renderer](../../../packages/renderer/README.md)                                                                                           |
| FR-043 | `web/scene/palette`: dá cores diferentes aos ambientes integrados. `web/scene/palette`: nunca repete a cor. `e2e/visualization`: escreve o nome de cada ambiente na cena                                                                    |
| FR-044 | `mesh/opening`: soleiras (FR-044). `house-scene`: soleiras com 0,495 m²                                                                                                                                                                     |
| FR-050 | `mesh/floor`: limites virtuais. `house-scene`: nada vem do limite virtual                                                                                                                                                                   |
| FR-060 | `tests/openings`: livre por dentro, e com parede 1 mm ao lado. `mesh/opening`: E: laterais, verga e peitoril                                                                                                                                |
| FR-061 | `mesh/opening`: superfícies do vão. `tests/openings`: livre por dentro                                                                                                                                                                      |
| FR-062 | `mesh/opening`: Q: empilhadas. `mesh/opening`: encostadas lado a lado. `mesh/joinery`: vãos encostados                                                                                                                                      |
| FR-063 | `mesh/opening`: a origem traz o vão, a parede e o tipo. `mesh/joinery`: passagem: nada. `tests/public-contract`: é uma parede, um ambiente ou uma abertura                                                                                  |
| FR-064 | `mesh/joinery`: três lados, sem folha nem vidro. `mesh/joinery`: janela. `mesh/joinery`: passagem: nada                                                                                                                                     |
| FR-065 | `mesh/wall-face`: área líquida e número de retângulos. [etapas](../delivery-stages.md)                                                                                                                                                      |
| FR-066 | `mesh/joinery`: dentro do vão e da espessura. `mesh/joinery`: preserva a abertura e o tipo. `mesh/joinery`: o vão continua com o tipo                                                                                                       |
| FR-067 | `limits`: as medidas de apresentação são coerentes. [research](../research.md). `e2e/visualization`: traz nome, ambientes e áreas úteis                                                                                                     |
| FR-070 | `tests/public-contract`: é uma parede, um ambiente ou uma abertura. `mesh/part-mesh`: com papel e origem                                                                                                                                    |
| FR-071 | `mesh/part-mesh`: com papel e origem. `mesh/wall-solid`: divisória: duas faces, uma extremidade livre. [README do renderer](../../../packages/renderer/README.md)                                                                           |
| FR-072 | `tests/public-contract`: é a mesma depois de refazer a cena. `tests/public-contract`: identifica cada face e cada piso                                                                                                                      |
| FR-073 | [etapa 9](stage-9.md)                                                                                                                                                                                                                       |
| FR-080 | `web/scene/palette`: cores da cena. [design system](../../../docs/design-system.md). [etapa 6](stage-6.md)                                                                                                                                  |
| FR-081 | `tests/public-contract`: troca de cor sem refazer a geometria. `tests/public-contract`: a cena não traz cor nenhuma                                                                                                                         |
| FR-082 | `web/scene/palette`: o que desenha a planta tem ao menos 3:1. `web/scene/palette`: os pisos são todos diferentes. [etapa 6](stage-6.md)                                                                                                     |
| FR-083 | [medições](performance.md). `e2e/visualization-lifecycle`: 10 trocas de projeto. [README do renderer](../../../packages/renderer/README.md)                                                                                                 |
| FR-084 | [etapa 6](stage-6.md)                                                                                                                                                                                                                       |
| FR-090 | [etapa 6](stage-6.md). [visão interna](captures/stage-7-interior.webp)                                                                                                                                                                      |
| FR-091 | `e2e/visualization-hiding`: desligar as sombras muda a imagem                                                                                                                                                                               |
| FR-100 | `framing`: cabe inteira na tela. `e2e/visualization`: mostra a casa inteira                                                                                                                                                                 |
| FR-101 | `e2e/visualization-camera`: redimensionar mantém o que se vê. `e2e/visualization-lifecycle`: redimensionar não distorce                                                                                                                     |
| FR-102 | `framing`: não é cortada pelo alcance. `framing`: sem corte pelo alcance                                                                                                                                                                    |
| FR-110 | `web/view-state`: é a visão 3D. `e2e/visualization-modes`: passa pelos três modos                                                                                                                                                           |
| FR-111 | `framing`: permite de 0,3 a 2 vezes a distância inicial. `e2e/visualization-camera`: os limites param a câmera                                                                                                                              |
| FR-112 | `framing`: põe o X da planta para a direita. `framing`: permite aproximar até 10 vezes. `e2e/visualization-modes`: vista superior                                                                                                           |
| FR-113 | `viewpoint`: dentro de cada ambiente, a 300 mm das paredes. `viewpoint`: não usa o centroide. `viewpoint`: não muda com o vértice inicial                                                                                                   |
| FR-114 | `e2e/visualization-modes`: arrastar gira sem sair do lugar. `e2e/visualization-camera`: cada modo só oferece. [etapa 7](stage-7.md)                                                                                                         |
| FR-115 | `e2e/visualization-camera`: cada botão muda a imagem, e restaurar. `e2e/visualization-camera`: os gestos mudam a imagem, e restaurar. [navegadores](browsers.md)                                                                            |
| FR-116 | `e2e/visualization-hiding`: restaurar mantém a escolha. `wall-hiding`: restaurar devolve o conjunto da abertura                                                                                                                             |
| FR-117 | `e2e/visualization-a11y`: nada é animado, e a câmera chega                                                                                                                                                                                  |
| FR-118 | `web/scene/look`: dá a volta completa e limita a inclinação. `e2e/visualization-modes`: só com o teclado. `e2e/visualization-modes`: a roda não aproxima                                                                                    |
| FR-119 | `web/mode-controls`: visão interna indisponível. `viewpoint`: fica sem ponto, sem erro. `web/view-state`: estado inicial. `web/view-state`: ações                                                                                           |
| FR-120 | `wall-hiding`: cada externa some e volta uma vez. `e2e/visualization-hiding`: acompanha a câmera                                                                                                                                            |
| FR-121 | `e2e/visualization-hiding`: as informações da casa não mudam. `wall-hiding`: não altera a entrada                                                                                                                                           |
| FR-122 | `e2e/visualization-hiding`: as molduras de uma parede oculta somem. `mesh/wall-solid`: os contatos são agrupados por vizinha. [etapa 7](stage-7.md)                                                                                         |
| FR-123 | `e2e/visualization-hiding`: começa ligada. `e2e/visualization-hiding`: só com o teclado                                                                                                                                                     |
| FR-124 | `wall-hiding`: não alterna com idas e voltas. `limits`: a ocultação tem histerese                                                                                                                                                           |
| FR-125 | `e2e/visualization-hiding`: nos outros modos fica desabilitada. `e2e/visualization-hiding`: a escolha não muda a vista superior                                                                                                             |
| FR-130 | `web/view-state`: abrir outro projeto volta tudo ao início. [etapa 9](stage-9.md)                                                                                                                                                           |
| FR-131 | `e2e/visualization-camera`: mover a câmera não redesenha a interface                                                                                                                                                                        |
| FR-132 | `e2e/visualization-lifecycle`: 10 remontagens. `e2e/visualization-lifecycle`: redimensionar não distorce. `e2e/visualization-failures`: avisa e volta igual                                                                                 |
| FR-133 | `e2e/visualization-lifecycle`: 10 trocas de projeto. `e2e/visualization-lifecycle`: em trocas rápidas vale a última                                                                                                                         |
| FR-134 | `e2e/visualization-lifecycle`: não refazem a geometria                                                                                                                                                                                      |
| FR-135 | [README do renderer](../../../packages/renderer/README.md). `e2e/visualization-lifecycle`: 10 trocas de projeto. `e2e/visualization-lifecycle`: sair durante uma perda de contexto                                                          |
| FR-136 | [etapa 9](stage-9.md)                                                                                                                                                                                                                       |
| FR-140 | [navegadores](browsers.md)                                                                                                                                                                                                                  |
| FR-141 | `e2e/visualization-failures`: sem WebGL 2. `e2e/visualization-failures`: um erro na cena fica contido. `e2e/visualization-failures`: sem recuperação, mostra a alternativa                                                                  |
| FR-150 | `e2e/visualization-lifecycle`: parada por 5 s                                                                                                                                                                                               |
| FR-151 | [medições](performance.md)                                                                                                                                                                                                                  |
| FR-152 | [medições](performance.md)                                                                                                                                                                                                                  |
| FR-153 | [medições](performance.md)                                                                                                                                                                                                                  |
| FR-154 | `e2e/scene-fallback`: falha ao baixar o código da cena. `e2e/visualization-failures`: sem WebGL 2. [arquitetura](../../../docs/architecture.md)                                                                                             |
| FR-155 | [medições](performance.md). [etapa 5](stage-5.md)                                                                                                                                                                                           |
| FR-160 | `e2e/visualization`: carrega com título, região e descrição. `e2e/visualization-modes`: passa pelos três modos. `e2e/visualization-hiding`: exibição                                                                                        |
| FR-161 | `e2e/visualization`: traz nome, ambientes e áreas úteis. `e2e/visualization-hiding`: com o estado em texto. `web/format`: não apresenta como zero                                                                                           |
| FR-162 | `web/verification/verification-projects`: casas de teste. `e2e/visualization-failures`: as 20 entradas da Fixture G                                                                                                                         |
| FR-163 | `e2e/diagnostic-page`: documento, cabeçalho e regiões. `e2e/scene-fallback`: sem suporte gráfico. [etapa 9](stage-9.md)                                                                                                                     |
| FR-164 | [etapa 9](stage-9.md)                                                                                                                                                                                                                       |
| FR-165 | `e2e/visualization-failures`: voltar à casa abre tudo no início. [arquitetura](../../../docs/architecture.md). [etapa 9](stage-9.md)                                                                                                        |
| FR-170 | `house-scene`: volume das paredes, área dos pisos. [etapa 9](stage-9.md)                                                                                                                                                                    |
| FR-171 | `fixtures`: é aceita pela validação. [fixtures](../contracts/fixtures.md)                                                                                                                                                                   |
| FR-172 | `coordinates`: ida e volta. `tests/walls.properties`: a ordem das paredes não muda a cena. `tests/floors.properties`: área exata. `tests/openings.properties`: líquida da análise. `tests/limits`: com um teto menor                        |
| FR-173 | `house-scene`: cada face e cada ponta têm a área líquida. `mesh/floor`: todos os cantos do ambiente. `tests/mesh-checks`: cubos defeituosos                                                                                                 |
| FR-174 | `e2e/visualization-lifecycle`: 10 trocas de projeto. `e2e/visualization-hiding`: Desligar e ligar muda a imagem. `e2e/visualization-camera`: restaurar logo após trocar de modo. `e2e/visualization-failures`: um erro na cena fica contido |
| FR-175 | `e2e/visualization`: desenha a casa, e não só o fundo. `e2e/visualization-a11y`: todas as ações da página funcionam só com o teclado. `e2e/visualization-failures`: sem WebGL 2                                                             |
| FR-176 | [captura dos navegadores](captures/stage-9-browsers.webp). [etapa 5](stage-5.md). [etapa 6](stage-6.md). [etapa 7](stage-7.md)                                                                                                              |
| FR-177 | [etapa 9](stage-9.md)                                                                                                                                                                                                                       |
| FR-180 | [README do renderer](../../../packages/renderer/README.md). `tests/readme`: o exemplo do README é o arquivo testado. `tests/readme-example`: gera a sala                                                                                    |
| FR-181 | [ADR-0007](../../../docs/adr/0007-renderer-separado-do-desenho.md). [ADR-0008](../../../docs/adr/0008-corpos-das-paredes-e-vaos.md)                                                                                                         |
| FR-182 | [arquitetura](../../../docs/architecture.md). [design system](../../../docs/design-system.md). [SECURITY.md](../../../SECURITY.md)                                                                                                          |
| FR-190 | [etapas](../delivery-stages.md). [etapa 9](stage-9.md)                                                                                                                                                                                      |
| FR-191 | [etapas](../delivery-stages.md). [etapa 9](stage-9.md)                                                                                                                                                                                      |
| FR-192 | [etapas](../delivery-stages.md). [etapa 9](stage-9.md)                                                                                                                                                                                      |
| FR-193 | **Pendente**: a aprovação formal depende do responsável, depois do PR 4                                                                                                                                                                     |
| FR-194 | **Pendente**: PRs 0 a 3 integrados. O PR 4 depende de autorização (T105). [etapa 9](stage-9.md)                                                                                                                                             |

## Segurança e privacidade

| Id      | Teste ou evidência                                                                                                                                                        |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SEC-001 | `open-project`: openProject: marca falsa. `tests/hostile-input`: dados que não são só dados                                                                               |
| SEC-002 | `tests/limits`: ficam abaixo do teto. `tests/limits`: nenhuma malha é alocada. `mesh/part-mesh`: limite antes de alocar                                                   |
| SEC-003 | `mesh/wall-face`: trabalho proporcional. [medições](performance.md)                                                                                                       |
| SEC-004 | `mesh/part-mesh`: números (SEC-004). `tests/hostile-input`: falha, ou uma cena só com números finitos                                                                     |
| SEC-005 | `tests/hostile-input`: um nome com marcação continua só texto. `tests/boundaries`: reprova uses-eval.ts. [etapa 9](stage-9.md)                                            |
| SEC-006 | `e2e/security-headers`: a visualização da casa funciona por inteiro sob a CSP. `e2e/security-headers`: a CSP é a do contrato. `e2e/visualization`: a CSP de produção vale |
| SEC-007 | `e2e/security-headers`: a visualização da casa funciona por inteiro. `tests/boundaries`: reprova uses-window.ts. [etapa 9](stage-9.md)                                    |
| SEC-008 | `web/project-status`: não mostra código, campo nem identificador. `tests/boundaries`: reprova uses-console.ts                                                             |
| SEC-009 | [research](../research.md). [SECURITY.md](../../../SECURITY.md). [etapa 9](stage-9.md)                                                                                    |
| SEC-010 | [research](../research.md). [etapa 9](stage-9.md)                                                                                                                         |

## Requisitos não funcionais

| Id      | Teste ou evidência                                                                                                                                                                                                                           |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-001 | `coordinates`: em precisão simples, erra até 0,1 mm. `house-scene`: pisos somam 59,62 m²                                                                                                                                                     |
| NFR-002 | `house-scene`: a ordem das listas não muda a cena. `tests/boundaries`: reprova uses-random.ts. `tests/boundaries`: reprova uses-date.ts                                                                                                      |
| NFR-003 | `e2e/visualization-a11y`: axe: . `e2e/visualization-a11y`: todas as ações da página. `e2e/visualization-a11y`: o foco é sempre visível. `e2e/visualization-a11y`: nada é animado. [README do renderer](../../../packages/renderer/README.md) |
| NFR-004 | `e2e/visualization-touch`: funcionam por toque. `e2e/visualization-a11y`: em tela estreita a cena vem primeiro                                                                                                                               |
| NFR-005 | [medições](performance.md)                                                                                                                                                                                                                   |
| NFR-006 | `e2e/visualization-lifecycle`: 10 trocas de projeto. `e2e/visualization-lifecycle`: 10 remontagens                                                                                                                                           |
| NFR-007 | [etapa 9](stage-9.md)                                                                                                                                                                                                                        |
| NFR-008 | `web/project-status`: um texto por situação. `web/project-status`: não mostra código. [etapa 9](stage-9.md)                                                                                                                                  |

## Critérios de sucesso

| Id     | Teste ou evidência                                                                                                                                                                                       |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SC-001 | `tests/boundaries`: não depende do renderer nem o cita. `tests/boundaries`: reprova geometry-internal.ts                                                                                                 |
| SC-002 | `coordinates`: ida e volta. `coordinates`: é rotação, sem espelhar. [README do renderer](../../../packages/renderer/README.md)                                                                           |
| SC-003 | `house-scene`: cada face e cada ponta têm a área líquida. `house-scene`: os limites são os dos vértices. `mesh/wall-solid`: volume da conta. `tests/openings`: com parede 1 mm ao lado                   |
| SC-004 | `mesh/wall-solid`: parede compartilhada: uma vez. `house-scene`: tem 8 paredes                                                                                                                           |
| SC-005 | `house-scene`: nada se sobrepõe entre paredes. `house-scene`: as superfícies se encontram nos vértices. `tests/walls.properties`: encontros fechados. `mesh/wall-solid`: alturas e bases diferentes      |
| SC-006 | `mesh/floor`: com a área da conta. `mesh/floor`: sem sobreposição. `house-scene`: pisos somam 59,62 m²                                                                                                   |
| SC-007 | `mesh/floor`: limites virtuais. `house-scene`: nada vem do limite virtual                                                                                                                                |
| SC-008 | `mesh/wall-solid`: divisória: duas faces, uma extremidade livre. `mesh/wall-solid`: pilar ligado a uma parede                                                                                            |
| SC-009 | `tests/openings`: livre por dentro. `house-scene`: cada face e cada ponta têm a área líquida. `mesh/opening`: cada parede da Fixture F é fechada                                                         |
| SC-010 | `e2e/visualization-modes`: passa pelos três modos. `e2e/visualization-modes`: vista superior. `e2e/visualization-modes`: visão interna. [etapa 7](stage-7.md)                                            |
| SC-011 | `e2e/visualization-camera`: e restaurar devolve a inicial. `e2e/visualization-camera`: restaurar logo após trocar de modo. `e2e/visualization-lifecycle`: a casa volta igual. [navegadores](browsers.md) |
| SC-012 | `e2e/visualization-hiding`: as informações da casa não mudam                                                                                                                                             |
| SC-013 | `tests/public-contract`: é uma parede, um ambiente ou uma abertura. `tests/public-contract`: é a mesma depois de refazer                                                                                 |
| SC-014 | `house-scene`: tem 8 paredes, 5 pisos, 9 vãos. `house-scene`: pisos somam 59,62 m²                                                                                                                       |
| SC-015 | `e2e/visualization-failures`: as 20 entradas da Fixture G. `open-project`: a Fixture L, é só rascunho. `e2e/visualization-failures`: mensagem certa, e a casa anterior some                              |
| SC-016 | `e2e/visualization-lifecycle`: 10 trocas de projeto. `e2e/visualization-lifecycle`: 10 remontagens. [navegadores](browsers.md)                                                                           |
| SC-017 | [medições](performance.md)                                                                                                                                                                               |
| SC-018 | [SECURITY.md](../../../SECURITY.md). [etapa 9](stage-9.md). `e2e/security-headers`: a visualização da casa funciona por inteiro                                                                          |
| SC-019 | `e2e/visualization-a11y`: axe: . `e2e/visualization-a11y`: todas as ações da página                                                                                                                      |
| SC-020 | [etapa 9](stage-9.md)                                                                                                                                                                                    |
| SC-021 | **Pendente**: CI verde nos PRs 0 a 3. Falta a do PR 4. [etapa 9](stage-9.md)                                                                                                                             |
| SC-022 | [ADR-0007](../../../docs/adr/0007-renderer-separado-do-desenho.md). [ADR-0008](../../../docs/adr/0008-corpos-das-paredes-e-vaos.md). [etapa 9](stage-9.md)                                               |
| SC-023 | [etapa 9](stage-9.md)                                                                                                                                                                                    |
| SC-024 | `e2e/visualization-notices`: avisos de medidas. `web/measurement-notices`: nenhum texto chama. `web/measurement-notices`: não chama de confirmada uma casa vazia                                         |
| SC-025 | `e2e/visualization-lifecycle`: parada por 5 s. [navegadores](browsers.md)                                                                                                                                |
| SC-026 | **Pendente**: nenhuma pessoa de fora descreveu a casa ainda. [etapa 9](stage-9.md)                                                                                                                       |
| SC-027 | [navegadores](browsers.md)                                                                                                                                                                               |
| SC-028 | `wall-hiding`: cada externa some e volta uma vez. `e2e/visualization-hiding`: as molduras de uma parede oculta somem. `e2e/visualization-hiding`: começa ligada                                          |
| SC-029 | `viewpoint`: dentro de cada ambiente, a 300 mm. `viewpoint`: fica sem ponto, sem erro. `viewpoint`: não usa o centroide                                                                                  |
| SC-030 | `mesh/joinery`: uma moldura por porta ou janela e um vidro por janela. `mesh/joinery`: passagem: nada. `house-scene`: 8 molduras, 4 vidros                                                               |

## Casos de borda

| Id    | Teste ou evidência                                                                                                                                        |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-01 | `open-project`: projeto vazio fica pronto e vazio. `e2e/visualization-failures`: casa vazia: estado em texto. `house-scene`: projeto vazio: cena sem nada |
| EC-02 | `open-project`: só com paredes não é vazio. `house-scene`: M volume das paredes. `web/format`: concorda com a quantidade                                  |
| EC-03 | `open-project`: inválido traz os problemas. `e2e/visualization-failures`: as 20 entradas da Fixture G                                                     |
| EC-04 | `open-project`: medida desconhecida em projeto deixa incompleto. `web/project-status`: um texto por situação                                              |
| EC-05 | `open-project`: openProject: rascunho                                                                                                                     |
| EC-06 | `open-project`: referência inexistente é inválido                                                                                                         |
| EC-07 | `open-project`: Fixture G. `e2e/visualization-failures`: as 20 entradas da Fixture G                                                                      |
| EC-08 | `open-project`: Fixture G. `tests/limits`: recusada antes de gerar a cena                                                                                 |
| EC-09 | `open-project`: P: medida não confirmada. `e2e/visualization-notices`: a Fixture P avisa                                                                  |
| EC-10 | `open-project`: I: cota confirmada divergente. `open-project`: cotas confirmadas em conflito. `e2e/visualization-notices`: os dois avisos aparecem juntos |
| EC-11 | `mesh/floor`: espaço fechado sem ambiente declarado                                                                                                       |
| EC-12 | `coordinates`: centralização                                                                                                                              |
| EC-13 | `coordinates`: centralização. `coordinates`: qualquer ponto da faixa, em precisão simples                                                                 |
| EC-14 | `framing`: cabe inteira na tela. `framing`: não é cortada pelo alcance                                                                                    |
| EC-15 | `framing`: dois grupos de paredes distantes                                                                                                               |
| EC-16 | `mesh/wall-solid`: parede de 10 mm de espessura                                                                                                           |
| EC-17 | `mesh/opening`: porta em parede diagonal. `mesh/joinery`: parede diagonal                                                                                 |
| EC-18 | `tests/walls.properties`: encontros fechados. `house-scene`: cada face e cada ponta têm a área líquida                                                    |
| EC-19 | `mesh/wall-solid`: M: a cruz tem o miolo. `tests/walls.properties`: encontros fechados                                                                    |
| EC-20 | `mesh/wall-solid`: alturas e bases diferentes                                                                                                             |
| EC-21 | `mesh/wall-solid`: O: base elevada. `mesh/floor`: parede com base elevada não sobe o piso. `mesh/opening`: porta em parede com base elevada               |
| EC-22 | `mesh/wall-solid`: nada repetido. `mesh/wall-solid`: corpo com um lado menor que 1 mm. `house-scene`: nada se sobrepõe entre paredes                      |
| EC-23 | `mesh/wall-solid`: divisória: duas faces. `mesh/floor`: não passa por baixo de paredes                                                                    |
| EC-24 | `mesh/floor`: que termina na ponta de uma divisória                                                                                                       |
| EC-25 | `mesh/floor`: vértices alinhados não mudam a área. `tests/limits`: a sala de 1.000 vértices. `mesh/polygon`: em L                                         |
| EC-26 | `mesh/floor`: nunca uma casa sem um dos pisos. `house-scene`: falhas, sem cena parcial                                                                    |
| EC-27 | `mesh/opening`: vãos que tocam algo. `tests/openings.properties`: vão encostado na junção                                                                 |
| EC-28 | `mesh/opening`: Q: empilhadas                                                                                                                             |
| EC-29 | `mesh/opening`: parede inteira ocupada                                                                                                                    |
| EC-30 | `mesh/opening`: faces divididas por um limite virtual                                                                                                     |
| EC-31 | `mesh/joinery`: passagem: nada. `mesh/opening`: a origem traz o vão                                                                                       |
| EC-32 | `house-scene`: nada se sobrepõe entre paredes, pisos e soleiras. [etapa 5](stage-5.md)                                                                    |
| EC-33 | `framing`: sem área de desenho. `web/scene/look`: sem área de desenho                                                                                     |
| EC-34 | `e2e/visualization-camera`: o arraste continua depois de redimensionar                                                                                    |
| EC-35 | `e2e/visualization-camera`: restaurar logo após trocar de modo. `e2e/visualization-failures`: voltar à casa abre tudo no início                           |
| EC-36 | `viewpoint`: não usa o centroide. `viewpoint`: dentro de cada ambiente                                                                                    |
| EC-37 | `web/view-state`: abrir outro projeto volta tudo ao início. `e2e/visualization-failures`: voltar à casa abre tudo no início                               |
| EC-38 | `e2e/visualization-lifecycle`: em trocas rápidas vale a última                                                                                            |
| EC-39 | `e2e/visualization-a11y`: nada é animado                                                                                                                  |
| EC-40 | `e2e/visualization-failures`: sem WebGL 2. `e2e/visualization-a11y`: axe: cena interrompida e navegador sem 3D                                            |
| EC-41 | `e2e/visualization-failures`: avisa e volta igual. `e2e/visualization-failures`: sem recuperação, mostra a alternativa. [navegadores](browsers.md)        |
| EC-42 | `e2e/visualization-lifecycle`: 10 remontagens. `e2e/visualization-lifecycle`: sair durante uma perda de contexto                                          |
| EC-43 | `e2e/visualization-lifecycle`: a casa volta igual. [README do renderer](../../../packages/renderer/README.md)                                             |
| EC-44 | [medições](performance.md). `e2e/visualization-hiding`: desligar as sombras muda a imagem                                                                 |
| EC-45 | `mesh/joinery`: tamanhos (EC-45, EC-46)                                                                                                                   |
| EC-46 | `mesh/joinery`: altura total: não passa do topo                                                                                                           |
| EC-47 | `e2e/visualization-glass`: o que está atrás do vidro aparece. [dois vidros, em GPU](captures/stage-9-two-panes.webp). [etapa 9](stage-9.md)               |
| EC-48 | `wall-hiding`: parada, devolve o mesmo conjunto. `wall-hiding`: alinhada com uma parede                                                                   |
| EC-49 | `house-scene`: a que é externa só em parte continua interna. `wall-hiding`: parede externa só em parte                                                    |
| EC-50 | `wall-hiding`: paredes isoladas nunca somem                                                                                                               |
| EC-51 | `wall-hiding`: casa côncava                                                                                                                               |
| EC-52 | `viewpoint`: fica sem ponto, sem erro. `web/mode-controls`: visão interna indisponível. `web/view-state`: estado inicial                                  |
