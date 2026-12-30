# Segurança

Estado da segurança do Reforma3D: a fundação ([SPEC-001](specs/001-project-foundation/spec.md)), o
Geometry Core ([SPEC-002](specs/002-geometry-core/spec.md)) e o renderer ([SPEC-003](specs/003-procedural-3d-rendering/spec.md)). Códigos `SEC` sem indicação são da SPEC-001. Este documento descreve os controles que existem
hoje e os riscos conhecidos. Ele **não declara conformidade** com OWASP, LGPD ou qualquer outra norma.

## Como reportar uma vulnerabilidade

Use o **reporte privado de vulnerabilidades do GitHub**: na página do repositório, abra a aba
**Security** e escolha **Report a vulnerability**. Não abra issue, discussão nem pull request público
com detalhes da falha.

Inclua o que for possível: versão ou commit, passos para reproduzir, impacto esperado e uma prova de
conceito sem dados de terceiros.

## Superfície de ataque atual

- Uma aplicação Next.js com a página de diagnóstico (`/`), a de visualização (`/visualizacao`), a de casas de teste (`/verificacao`, fora da indexação), a página 404 e as páginas de erro.
- Assets estáticos servidos pela própria origem (JavaScript, CSS, fonte Inter, ícone).
- A cadeia de suprimentos: dependências npm, ferramentas de build e ações da CI.

Não há API, Route Handler, Server Action, banco de dados no servidor, autenticação nem upload. A única
persistência é local: o editor de `/visualizacao` guarda a casa no IndexedDB do próprio navegador (ver
"Gravação local", abaixo). A aplicação não coleta dados pessoais, não usa cookies nem analytics e não faz requisições a terceiros
(SEC-050). Não há deploy nesta etapa.

## Fronteiras de confiança

| Fronteira                       | O que a atravessa                           | Tratamento                                                                                              |
| ------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Navegador → servidor Next.js    | URL e cabeçalhos da requisição              | Nenhum valor é usado em lógica. `proxy.ts` sobrescreve `x-nonce` e a CSP                                |
| Controles da página → store     | Cor, visibilidade e interação               | Tratados como `unknown` e validados com Zod antes de alterar o estado                                   |
| Chamador → `@repo/geometry`     | Projetos e rascunhos, em JSON ou objeto     | `unknown` até passar por barreiras de tamanho, schema estrito e regras                                  |
| Projeto → `@repo/renderer`      | Projeto a desenhar                          | `openProject` recebe `unknown` e sempre valida pelo Geometry Core. Só `ready` é desenhado               |
| Chamador → primitivas do pacote | Pontos, segmentos e polígonos               | Números finitos, limites de coordenada e de vértices conferidos antes dos cálculos                      |
| Registro npm → máquina de build | Código de dependências                      | Lockfile com integridade, versões exatas, auditoria e conferência de licenças                           |
| IndexedDB → editor              | O texto da casa gravada, de qualquer aba    | Não confiável: `readHouse` confere tamanho, JSON, versão, envelope, projeto, cores, objetos e orçamento |
| Arquivo escolhido → editor      | O arquivo que a pessoa abre e o nome dele   | Não confiável: tamanho antes de ler, `readHouse` e a cena gerada antes de perguntar. Nome só como texto |
| Pull request → CI               | Código de terceiros, inclusive de forks     | Evento `pull_request`, token somente leitura e nenhum segredo no workflow                               |
| Ambiente → build                | Variáveis de ambiente (nenhuma em uso hoje) | Declaração obrigatória no `turbo.json`. Prefixo público documentado                                     |

## Controles implementados

| Controle                                                                                       | Requisito                 | Onde                                               |
| ---------------------------------------------------------------------------------------------- | ------------------------- | -------------------------------------------------- |
| CSP com nonce aleatório de 128 bits por requisição, sem `unsafe-eval` nem curingas em produção | SEC-001, SEC-003          | `apps/web/proxy.ts`                                |
| `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, COOP                    | SEC-001                   | `apps/web/next.config.ts`                          |
| HSTS somente em produção                                                                       | SEC-002                   | `apps/web/next.config.ts`                          |
| Teste automatizado dos cabeçalhos e de violações de CSP com a cena 3D ativa                    | SEC-004                   | `apps/web/e2e/security-headers.spec.ts`            |
| Validação das entradas dos controles                                                           | SEC-010                   | `apps/web/features/diagnostic/`                    |
| `eval`, `new Function`, `javascript:` e `dangerouslySetInnerHTML` reprovados pelo lint         | SEC-011                   | `packages/config/eslint/base.js`                   |
| Mensagens de erro sem stack, `digest` ou detalhe interno                                       | SEC-012                   | `apps/web/app/error.tsx`, `global-error.tsx`       |
| `.env*` ignorados, exemplo sem valores, regras de variáveis públicas e privadas                | SEC-020, SEC-021          | `.gitignore`, `apps/web/.env.example`, `README.md` |
| Nenhuma credencial no repositório                                                              | SEC-022                   | todo o repositório                                 |
| Auditoria de vulnerabilidades diretas e transitivas                                            | SEC-030                   | `pnpm run audit`                                   |
| Conferência de licenças com allowlist                                                          | SEC-031                   | `scripts/check-licenses.mjs`                       |
| Lockfile versionado e verificável com `--frozen-lockfile`                                      | SEC-032                   | `pnpm-lock.yaml`                                   |
| Atualizações semanais de dependências                                                          | SEC-033                   | `.github/dependabot.yml`                           |
| Varredura de segredos em todo o histórico do git                                               | SEC-023                   | `.github/workflows/ci.yml` (gitleaks)              |
| Workflow com `contents: read`, sem segredos, sem `pull_request_target` e sem deploy            | SEC-040, SEC-041, SEC-043 | `.github/workflows/ci.yml`                         |
| Ações fixadas por SHA e imagem por digest                                                      | SEC-042                   | `.github/workflows/ci.yml`                         |
| Zero requisições a outras origens, verificado em todo teste E2E                                | SEC-050                   | `apps/web/e2e/fixtures.ts`                         |

## Geometry Core

Plantas são informação privada, e dados malformados podem travar a página ou gerar medidas erradas. A análise de ameaças
completa está na [R-14](specs/002-geometry-core/research.md#r-14--análise-de-ameaças-sec-009). O pacote já valida,
grava e lê projetos e rascunhos em JSON. A página de visualização o usa, só com plantas fictícias do repositório.

**Já existem** (códigos da SPEC-002):

| Controle                                                                                               | Requisito        | Onde                                                          |
| ------------------------------------------------------------------------------------------------------ | ---------------- | ------------------------------------------------------------- |
| Valores não finitos e coordenadas fora do limite são recusados, sem exceção nem `NaN`                  | SEC-001, SEC-002 | `src/units.ts`, `src/math/`                                   |
| Quantidade de vértices conferida antes das comparações entre lados                                     | SEC-003          | `src/math/checks.ts`                                          |
| Schema estrito: campos inesperados, `__proto__` e identificadores repetidos são recusados              | SEC-004          | `src/project/schema.ts`                                       |
| Zod sem geração de código, com teste de que `Function` não é chamada                                   | SEC-005          | `src/project/schema.ts`                                       |
| Até 200 paredes, conferidas antes de comparar pares, e 1.000 junções, contadas durante a busca         | SEC-002, SEC-003 | `src/geometry/`                                               |
| Até 50 ambientes e 400 faces por ambiente, e até 1.000 vértices por contorno                           | SEC-002, SEC-003 | `src/project/schema.ts`, `src/geometry/rooms.ts`              |
| Até 50 limites virtuais, conferidos antes das comparações entre pares                                  | SEC-002, SEC-003 | `src/project/schema.ts`, `src/geometry/virtual-boundaries.ts` |
| Até 200 aberturas, conferidas antes das comparações entre pares, e vãos de até 20.000 mm               | SEC-002, SEC-003 | `src/project/schema.ts`, `src/geometry/openings.ts`           |
| Até 300 cotas, conferidas antes das comparações entre elas, e nenhuma correção automática da geometria | SEC-002, SEC-003 | `src/project/schema.ts`, `src/measurement/dimensions.ts`      |
| Medida que depende de dado com erro vem sem número e com a causa, e um total parcial tem outro nome    | SEC-001          | `src/measurement/`                                            |
| Texto de até 1.048.576 caracteres, conferido antes de `JSON.parse`                                     | SEC-002, SEC-003 | `src/serialization/input-guard.ts`                            |
| Até 10 níveis e 50.000 valores, em varredura sem recursão, antes do schema                             | SEC-002, SEC-003 | `src/serialization/input-guard.ts`                            |
| Referência circular, _getter_, classe própria e lista com buracos são recusados, sem executar código   | SEC-001, SEC-004 | `src/serialization/input-guard.ts`                            |
| Gravar e ler sempre validam tudo de novo: o tipo e a marca de projeto não são prova                    | SEC-001          | `src/serialization/`                                          |
| Rascunhos passam pelas mesmas barreiras e limites, e só viram projeto pela validação completa          | SEC-001, SEC-002 | `src/serialization/validate.ts`                               |
| Erros sem stack, com textos de até 64 caracteres e no máximo 100 itens                                 | SEC-006          | `src/issues.ts`                                               |
| Cada limite testado no valor máximo e logo além, e nenhuma entrada alterada                            | SEC-002          | `tests/limits.test.ts`, `tests/public-contract.test.ts`       |
| Sem rede, log, relógio, aleatoriedade ou APIs do navegador e do Node, por lint e tipos                 | SEC-005, SEC-007 | `packages/config/eslint/geometry.js`                          |

Um rascunho lido **não** é um dado validado: pode ter valores absurdos e referências inexistentes. Quem o usar deve passar por
`analyzeProject`, que não apresenta medida afetada, ou por `validateProject`.

A [revisão consolidada](specs/002-geometry-core/validation/stage-9.md) conferiu cada ameaça da R-14. O pacote roda sob a CSP atual, sem
exceção nova. Os limites são de segurança e **não** representam capacidade comprovada (SEC-008).

**Riscos residuais**:

- **Chamada síncrona**: um projeto no limite ocupa a thread por dezenas de milissegundos, e um feito para ser lento levou 161 ms na mesma
  máquina ([medições](specs/002-geometry-core/validation/performance.md)). Uma grade válida com 1.000 junções é pior: cerca de 0,5 s no navegador, do projeto à cena
  ([medições da SPEC-003](specs/003-procedural-3d-rendering/validation/performance.md)). Quem usar o pacote no navegador com projetos grandes deve medir antes.
- **Funções que esperam dados validados**: `analyzeProject`, `reverseWall` e `areEquivalent` confiam no tipo. Um dado externo precisa passar antes
  por `validateProject` ou `validateDraft`. O mesmo vale para funções internas importadas por fora de `exports`.
- **Chave repetida no JSON**: `JSON.parse` mantém a última, sem aviso.
- **`Proxy` em memória**: não há como reconhecê-lo, e ele executa código de quem o criou. Dados lidos de texto nunca têm um.
- **Privacidade nos erros**: nomes e identificadores da planta podem aparecer, em até 64 caracteres. Quem os exibir ou registrar responde por isso.

## Renderer

A análise de ameaças está na [R-14](specs/003-procedural-3d-rendering/research.md#r-14--análise-de-ameaças-sec-009) da SPEC-003. A cena roda sob a mesma CSP, sem exceção nova.

**Já existem** (códigos da SPEC-003):

| Controle                                                                                                                  | Requisito | Onde                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------- |
| Todo projeto é validado de novo. O tipo e a marca dos dados não são prova, e nenhum código do objeto recebido é executado | SEC-001   | `packages/renderer/src/open-project.ts`, `tests/hostile-input.test.ts`                                |
| Até 100.000 triângulos na casa inteira, contados antes de alocar cada malha                                               | SEC-002   | `src/house-scene.ts`, `src/mesh/part-mesh.ts`, `tests/limits.test.ts`                                 |
| Geração proporcional ao tamanho do projeto, com o pior caso aceito medido                                                 | SEC-003   | `src/mesh/wall-face.test.ts`, [medições](specs/003-procedural-3d-rendering/validation/performance.md) |
| Número não finito ou triângulo sem área faz a geração falhar inteira. Testado em cada número do projeto e da análise      | SEC-004   | `src/mesh/part-mesh.ts`, `src/house-scene.ts`, `tests/hostile-input.test.ts`                          |
| Nomes do projeto aparecem só como texto do React, também na cena. Nada é montado como HTML, shader ou endereço            | SEC-005   | `apps/web/features/house-viewer/`, `packages/config/eslint/base.js`                                   |
| CSP sem exceção nova, com a página em uso                                                                                 | SEC-006   | `apps/web/e2e/security-headers.spec.ts`                                                               |
| Zero origem externa, e nenhuma gravação ou captura da casa                                                                | SEC-007   | `apps/web/e2e/fixtures.ts`, `packages/config/eslint/renderer.js`                                      |
| Mensagens sem código, campo ou identificador, e nada da planta no console                                                 | SEC-008   | `apps/web/features/house-viewer/project-status.tsx`, `apps/web/e2e/fixtures.ts`                       |
| Teto de 2 pixels por ponto, sombra desligável e descarte dos recursos ao trocar de casa                                   | SEC-002   | `apps/web/features/house-viewer/scene/`, `apps/web/e2e/visualization-lifecycle.spec.ts`               |
| Nenhuma dependência nova no repositório, e nenhum recurso do Drei que baixe arquivos                                      | SEC-010   | [R-15](specs/003-procedural-3d-rendering/research.md#r-15--dependências)                              |

A [revisão consolidada](specs/003-procedural-3d-rendering/validation/stage-9.md#revisão-de-segurança-t098) conferiu cada ameaça da R-14.

**Riscos residuais**:

- **Geração síncrona**: uma grade válida de 1.000 junções para a página por cerca de 0,5 s. O responsável aceitou, para uma correção separada no Geometry Core.
- **Dispositivo fraco**: só um Apple M4 foi medido. Um aparelho com pouca GPU pode ficar lento dentro dos limites. A pessoa pode desligar as sombras.
- **`buildHouseScene` confia no tipo**: deve receber só o que `openProject` aprovou. Com dados forjados, ela falha ou gera só números finitos, mas a casa pode estar errada.
- **`Proxy` em memória**: o mesmo risco do Geometry Core.
- **Captura de tela**: quem vê a tela vê a planta, e uma captura só da cena perde os avisos sobre as medidas.

## Gravação local

O editor (`/visualizacao`, SPEC-004, ADR-0010 e ADR-0011) grava a casa no IndexedDB do navegador (banco `reforma3d`,
depósito `houses`, chave `current`, registro `{ revision, text }`). Nada sai da máquina: não há rede, cookie nem
`localStorage` nessa gravação.

- **Leitura não confiável** (SEC-002, SEC-013): todo texto passa por `readHouse` em `@repo/editor/house-file`. Até
  2.097.152 caracteres, JSON bem formado, `format` e `formatVersion` conhecidos, envelope exato (campo a mais é
  recusa), projeto por `validateProject`, até 5.000 cores, objetos, orçamento por `checkBudget` e referências existentes. A primeira falha para tudo, e
  nada é corrigido nem aproveitado em parte. `tests/hostile-house.test.ts` cobre `__proto__`, aninhamento extremo,
  campos a mais, versão desconhecida, cor inválida, referência inexistente e itens demais.
- **Dado com problema nunca é apagado sozinho** (EC-48): a página oferece baixar o texto guardado, apagar e começar, ou
  continuar com a gravação desligada, e nenhuma alteração religa a gravação (EC-73).
- **Duas abas** (EC-46, EC-47): cada gravação confere, na mesma transação, a revisão que a aba conhece. Se outra aba
  gravou, nada é sobrescrito sem a pessoa escolher "Manter esta".
- **Sucesso só ao terminar**: a gravação só é dada como salva quando a transação chega a `complete`. Falha de cota ou
  de cópia do dado vira a situação "Não foi possível salvar", nunca erro solto.
- **Texto como texto**: nomes de projeto e de ambientes são mostrados como texto, nunca como marcação.
- **Privacidade (LGPD)**: a planta fica só neste navegador, sem cifra e sem senha. A interface diz onde ficam os
  dados e oferece "Apagar dados salvos", com confirmação.
- **Navegação privada e limpeza do navegador** podem apagar ou impedir a gravação. Sem IndexedDB, a página abre o
  exemplo com um aviso fixo de que nada será guardado.

### Exportar e abrir arquivo (etapa 004.6)

- **Exportar** (FR-140, SEC-008, SEC-014): o arquivo é montado no navegador com o mesmo texto da gravação local e baixado
  por um endereço `blob:` liberado logo depois. O nome leva só data, hora e minuto locais
  (`casa-reforma3d-AAAA-MM-DD-HHmm.json`), nunca o nome nem outro dado do projeto. O menu avisa que o arquivo contém a
  planta e não tem senha.
- **Abrir projeto salvo em arquivo** (FR-141, SEC-013): o arquivo é lido só no navegador, nunca enviado. O tamanho é
  conferido antes da leitura (até 4.194.304 bytes), e o conteúdo passa por `readHouse` e pela geração da cena antes de
  qualquer pergunta. O tipo do arquivo não é conferido nem confiado: a recusa vem do conteúdo. O nome do arquivo aparece
  só como texto, e não prova o que há dentro (EC-84).
- **Nada se perde sem escolha** (FR-142, FR-145, SC-027): importar e voltar ao exemplo gravam a casa nova antes de
  trocá-la. Recusa, cancelamento e falha deixam casa, histórico e gravação como estavam. Se outra aba gravou antes, a
  troca para. Só a falha de gravação oferece seguir sem salvar, com uma segunda confirmação, e o registro anterior fica
  intacto até a próxima gravação dar certo.
- **Sem exceção nova na CSP**: o download usa `blob:` num link, sem `eval`, sem script inline e sem rede.

### Revisão final das ameaças do editor (etapa 004.7, T099)

Revisão de 2026-12-15 das ameaças T-01 a T-15 da R-16
([research.md](specs/004-interactive-residential-editor/research.md)). Cada linha aponta o controle no código e o teste
que o guarda. Cada SEC (SEC-001 a SEC-014) está em [traceability.md](specs/004-interactive-residential-editor/validation/traceability.md).
Caminhos: `ed:` é `packages/editor/`, `hv/` é `apps/web/features/house-viewer/` e `e2e:` é `apps/web/e2e/`.

| Ameaça                                 | Onde está o controle                                           | Prova                                                                                                     | Risco residual                                                                                                                                     |
| -------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-01 número malicioso em um campo      | `ed:src/length-input.ts` (`parseMeters`), faixa do Geometry    | `ed:src/length-input.test.ts`, `e2e:editor-measures.spec.ts` (entrada inválida fica no campo)             | Nenhum                                                                                                                                             |
| T-02 nome com marcação                 | Texto do React em toda a tela, até 100 caracteres              | `hv/editor/project-status.test.ts`, `ed:tests/hostile-house.test.ts`, `e2e:editor-files.spec.ts`          | Um nome pode imitar uma mensagem, e aparece sempre como nome                                                                                       |
| T-03 cor que injeta estilo             | `isColor` e `parseColor` aceitam só `#rrggbb`                  | `ed:src/appearance.test.ts`, `ed:tests/hostile-house.test.ts` (cor inválida)                              | Nenhum                                                                                                                                             |
| T-04 arquivo enorme ou aninhado        | `isFileTooLarge` antes de ler, limite de caracteres no leitor  | `ed:src/house-file.test.ts`, `hv/editor/storage/house-download.test.ts`, `ed:tests/hostile-house.test.ts` | Um arquivo válido no pior caso bloqueia a página por cerca de 0,5 s                                                                                |
| T-05 tipo ou extensão falsa            | Nome e tipo ignorados, vale o conteúdo                         | `e2e:editor-files.spec.ts`, `ed:tests/hostile-house.test.ts`                                              | Nenhum                                                                                                                                             |
| T-06 `__proto__`, campo a mais         | Schemas estritos e conferência de referências                  | `ed:tests/hostile-house.test.ts`                                                                          | Chave repetida no JSON vale pela última (SPEC-002)                                                                                                 |
| T-07 importação que apaga a casa       | Validar, confirmar e gravar antes de trocar                    | `hv/editor/replace-house.test.ts`, `e2e:editor-files.spec.ts`                                             | Quem confirma sem exportar perde a casa anterior                                                                                                   |
| T-08 dado gravado adulterado           | O mesmo leitor da importação, sem confiar na marca             | `ed:tests/hostile-house.test.ts`, `e2e:editor-storage.spec.ts` (registro danificado)                      | Uma adulteração que gere uma casa válida não é detectada                                                                                           |
| T-09 outra pessoa no computador        | Aviso de onde ficam os dados e "Apagar dados salvos"           | `e2e:editor-storage.spec.ts`, `e2e:editor-files.spec.ts`                                                  | O dado não é cifrado: quem usa o perfil do navegador o lê                                                                                          |
| T-10 arquivo exportado vazar           | Aviso ao exportar, nome sem dado da casa                       | `hv/editor/storage/house-file-name.test.ts`, `house-download.test.ts`, `save-texts.test.ts`               | Fora do controle do produto                                                                                                                        |
| T-11 duas abas se sobrescrevem         | Revisão conferida na mesma transação                           | `hv/editor/storage/save-queue.test.ts`, `hv/editor/replace-house.test.ts`, `e2e:editor-storage.spec.ts`   | A pessoa pode escolher sobrescrever ("Manter esta")                                                                                                |
| T-12 memória ou GPU sem limite         | Teto de 100 passos e de caracteres, recursos liberados         | `ed:src/limits.test.ts`, `ed:tests/history.properties.test.ts`, `e2e:editor-lifecycle.spec.ts`            | Dispositivo fraco pode ficar lento                                                                                                                 |
| T-13 vazamento por rede, console, URL  | Nenhum uso de rede, `localStorage`, cookie nem endereço        | `e2e:fixtures.ts` (outra origem, `console.error`, `pageerror` e CSP reprovam todo teste E2E)              | Nenhum teste afirma que a URL não muda: vale só por não haver código                                                                               |
| T-14 casa parecer segura para obra     | Textos de revisão e aviso geral de conferir antes de contratar | `hv/review-texts.test.ts`, `e2e:editor-a11y.spec.ts` e `editor-inspector.spec.ts` (palavra proibida)      | Uma captura só da cena perde o aviso                                                                                                               |
| T-15 CSP enfraquecida por download/cor | `blob:` em um link e seletor de cor nativo, sem exceção nova   | `e2e:security-headers.spec.ts`, `e2e:editor-files.spec.ts` (sem violação de CSP)                          | Firefox 162 e Safari 27.2 reais: sem violação ao pintar, exportar e importar. A caixa de salvar real e o Edge não foram conferidos (`browsers.md`) |

Conferido em 2026-12-15 na busca por `useRouter`, `searchParams`, `pushState`, `localStorage`, `sessionStorage`,
`document.cookie`, `fetch`, `sendBeacon` e `WebSocket` em `apps/web/features/house-viewer/`: nenhum uso.

### Mobília e decoração (SPEC-005, etapa 005.6, T090)

Revisão de 2026-12-21 da análise de ameaças da R-17 ([research.md](specs/005-parametric-furniture-decoration/research.md))
e dos controles SEC-001 a SEC-014 da SPEC-005. Os objetos são dado da casa: entram pelo mesmo arquivo e pela mesma
gravação da SPEC-004, agora na versão 2, e passam por `openHouse` e `readHouse`. Ativos novos: a mobília, que revela o
uso de cada cômodo, e a disponibilidade da página. Caminhos: `fu:` é `packages/furniture/`, `ed:` é `packages/editor/`,
`rd:` é `packages/renderer/`, `hv/` é `apps/web/features/house-viewer/` e `e2e:` é `apps/web/e2e/`.

| Ameaça (STRIDE)                                            | Onde está o controle                                                                                                                                                                                                                                                                             | Prova                                                                                                                                                               | Risco residual                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| T: tipo, versão de tipo, identidade ou medida manipulados  | `furnitureObjectSchema` estrito, `checkObject`, catálogo interno, faixas e envelope de ±100.000 mm em `fu:src/object.ts`                                                                                                                                                                         | `fu:src/object.test.ts`, `ed:tests/hostile-house.test.ts` (versão 2), `e2e:furniture-storage.spec.ts` (objeto inválido)                                             | Baixo                                              |
| T: `__proto__`, `constructor`, campo a mais                | `strictObject` em todo nível; nada é copiado por espalhamento de dado não validado                                                                                                                                                                                                               | `ed:tests/hostile-house.test.ts` (`__proto__` no objeto, na posição e no envelope)                                                                                  | Baixo                                              |
| D: objetos demais ou grandes demais (memória, GPU)         | `MAX_OBJECTS` (200) antes de montar, teto de triângulos por objeto e total, teto de passos e de caracteres                                                                                                                                                                                       | `ed:tests/hostile-house.test.ts` (201 objetos), `rd:tests/furniture-triangles.test.ts`, `e2e:furniture-files.spec.ts` (casa no limite), `validation/performance.md` | Dispositivo fraco pode ficar lento com 200 objetos |
| D: `1e999`, `-0`, números gigantes                         | Número finito, inteiro onde cabe, faixa; `-0` vira `0` na leitura                                                                                                                                                                                                                                | `fu:src/object.test.ts`, `ed:tests/hostile-house.test.ts`                                                                                                           | Baixo                                              |
| I: nome com script ou marcação                             | Texto de React em todas as regiões, sem `innerHTML`; nome de 1 a 100 caracteres, sem controle nem direção                                                                                                                                                                                        | `ed:tests/hostile-house.test.ts`, `hv/editor/furniture/object-texts.test.ts`, `e2e:furniture-appearance.spec.ts`                                                    | Um nome pode imitar uma mensagem do sistema        |
| I: cor que injeta estilo                                   | Só `#rrggbb`: `isColor` e `parseColor`; a cor vai ao material, nunca a estilo ou marcação                                                                                                                                                                                                        | `ed:src/appearance.test.ts`, `e2e:furniture-appearance.spec.ts`                                                                                                     | Nenhum                                             |
| I: mobília, nomes e posições no console, na URL ou em rede | Nada é registrado nem enviado. Busca de 2026-12-21 por `useRouter`, `searchParams`, `pushState`, `localStorage`, `sessionStorage`, `document.cookie`, `fetch`, `sendBeacon`, `WebSocket`, `XMLHttpRequest`, `console.`, `innerHTML` e `eval` em `hv/`, `fu:src`, `ed:src` e `rd:src`: nenhum uso | `e2e:fixtures.ts` (outra origem, `console.error`, `pageerror` e CSP reprovam todo teste E2E)                                                                        | Nenhum teste afirma que a URL não muda             |
| E: forma, shader, URL ou código vindos do arquivo          | O arquivo só cita tipo e versão; as formas vêm do código (`shapeOf`) e a prévia do catálogo é SVG de elementos React                                                                                                                                                                             | `fu:src/catalog.test.ts`, `fu:tests/fidelity.test.ts`, `hv/editor/furniture/furniture-preview.test.ts`                                                              | Nenhum                                             |
| E: CSP enfraquecida pela prévia ou pelas cores             | `proxy.ts`, `next.config.ts` e `e2e:security-headers.spec.ts` sem alteração desde a aprovação do plano; nenhuma exceção nova                                                                                                                                                                     | `git diff 83a6103 HEAD -- apps/web/proxy.ts apps/web/next.config.ts` vazio; `e2e:security-headers.spec.ts`                                                          | Nenhum                                             |
| R: versão antiga do app apagar a gravação nova             | Recusa sem apagar; a escolha é da pessoa (EC-49)                                                                                                                                                                                                                                                 | `e2e:furniture-storage.spec.ts` (versão que o app não conhece)                                                                                                      | Aceito (P-29)                                      |
| T: arquivo inválido mudar casa, histórico ou gravação      | `readHouse` falha na primeira recusa, sem aproveitar em parte; trocar só depois de validar e gravar                                                                                                                                                                                              | `hv/editor/replace-house.test.ts`, `e2e:furniture-files.spec.ts`                                                                                                    | Quem confirma sem exportar perde a casa atual      |

**Controles SEC-001 a SEC-014**: cada um, com o teste que o guarda, está em
[traceability.md](specs/005-parametric-furniture-decoration/validation/traceability.md). Nenhum ficou sem controle.

**Consumo de recursos gráficos** (SEC-004, SEC-011): no máximo 2 materiais para toda a mobília, formas de mesmo tipo e
medidas dividem posição e normal, e as geometrias e os materiais são liberados ao tirar o objeto da cena. Com 200
objetos, os buffers voltam ao início depois de 300 inserções e remoções (`validation/performance.md`).

**Dependências** (SEC-013, R-19): nenhuma dependência externa nova entrou na SPEC-005. O pacote `@repo/furniture` usa só
`zod` 4.6.7 e `@repo/geometry`, já fixados. As outras mudanças em `package.json` desde a aprovação do plano são as
atualizações do Dependabot (`next`, `vite`, `turbo`, `@types/react`, `eslint-plugin-import-x`). O `fake-indexeddb`, só de
desenvolvimento, entrou em 2026-12-19 pela SPEC-004. `pnpm run audit` e `pnpm licenses:check` da etapa estão em
`validation/stage-6.md`.

### Validação espacial (SPEC-006)

O domínio fica em `packages/spatial-validation`, e a tela, em `apps/web/features/house-viewer/editor/spatial`.
Ativos: a disponibilidade da página e a mobília da casa, que revela o uso de cada cômodo. Análise de ameaças: R-18 de
[research.md](specs/006-spatial-validation/research.md). `sv:` é `packages/spatial-validation/`, `web:` é `apps/web/` e
`sp:` é `web:features/house-viewer/editor/spatial/`.

| Ameaça                                                        | Controle                                                                                                         | Requisito        | Teste                                                                                 |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------- |
| Casa válida que multiplica pares                              | Teto de 200 objetos da SPEC-005: no máximo 19.900 pares, com um resultado por par                                | SEC-002, SEC-003 | `sv:tests/properties.test.ts`, `sv:bench/analyze.bench.ts`                            |
| Casa e mobília no pior caso deixam a análise sem teto         | Resultados contados no pior caso, sem repetição; só os trechos próximos de uma parede entram no "quanto afastar" | SEC-002, SEC-003 | `sv:tests/hostile.test.ts`, `sv:bench/analyze.bench.ts`                               |
| Valor não finito ou forma ilegível derruba a análise          | O objeto sai para `unanalyzed`, os outros seguem, e o relatório fica incompleto                                  | SEC-005          | `sv:src/solids/object-solid.test.ts`, `sv:tests/properties.test.ts`                   |
| Coordenadas no limite do envelope mudam a conclusão           | Contas a partir das normais dos lados, conferidas a 95 m da origem                                               | SEC-005          | `sv:tests/properties.test.ts`                                                         |
| Identidades iguais em coleções diferentes, ou com separadores | Identidade em JSON, com o tipo de cada elemento                                                                  | FR-114           | `sv:src/report.test.ts`                                                               |
| Nome, posição ou resultado em console ou rede                 | O lint proíbe `console`, rede, navegador e Node no pacote, e o relatório não traz nomes                          | SEC-008          | `sv:tests/boundaries.test.ts`                                                         |
| Nome do móvel que imita uma mensagem do sistema               | O nome vai entre aspas, cortado em 40 caracteres, com o tipo do elemento                                         | SEC-012          | `sp:finding-texts.test.ts`                                                            |
| Muitos resultados travam a tela                               | 50 itens por vez, e as informações só são criadas quando abertas                                                 | SEC-004, SEC-013 | `web:e2e/spatial-many.spec.ts`                                                        |
| Falha da análise impede gravar ou exportar                    | A falha vira "indisponível", fora da store e da gravação, sem mensagem interna                                   | SEC-006, FR-182  | `sp:check-state.test.ts`, `web:e2e/spatial-storage.spec.ts`                           |
| Resultado antigo ou incompleto mostrado como atual            | O relatório só vale para a entrada que o gerou; em edição, em andamento ou incompleto, o resumo diz isso         | SEC-009          | `sp:check-state.test.ts`, `sp:sequences.test.ts`, `web:e2e/spatial-lifecycle.spec.ts` |
| Uso longo acumula memória ou recursos gráficos                | 100 alterações com um resultado aberto: buffers e texturas iguais, programas sem aumento, dados em ± 5%          | NFR-006          | `web:e2e/spatial-memory.spec.ts`                                                      |
| Resultado sai para console, rede, endereço ou armazenamento   | Nada é escrito fora da tela; o arquivo e o registro continuam sendo só a casa                                    | SEC-008, FR-170  | `web:e2e/spatial-storage.spec.ts`                                                     |
| A casa parece conferida por inteiro                           | Ressalva em todo resumo, "O que não é conferido" sempre à vista e o aviso do P-19                                | FR-161, FR-162   | `web:e2e/spatial-results.spec.ts`, `sp:spatial-texts.test.ts`                         |
| Falha da cena ou do traço esconde os resultados               | A lista e os textos não dependem da cena; o traço só lê a geometria que já existe                                | FR-184           | `web:e2e/spatial-highlight.spec.ts`                                                   |

**Riscos residuais**: a função não valida a casa que recebe (SEC-001); na tela, ela só recebe a da store, que sai de
`openHouse` ou de `proposeEdit`. Uma captura só da cena perde os avisos. Nenhuma dependência externa nova, e a CSP não
mudou.

#### Distâncias e filtros (etapa 006.4)

- A distância pedida em frente às portas é aceita de 10 mm a 10.000 mm, e uma entrada fora disso é recusada no campo.
  Ela e os filtros da lista ficam só no estado da tela: não são gravados, exportados nem enviados (SEC-008), e somem ao
  trocar de casa ou recarregar.
- Os filtros mudam só o que a lista mostra. Eles não dispensam resultados, e o resumo continua com todos (FR-137).
- Os nomes de ambientes nas opções do filtro entram como texto, sem HTML (SEC-007).

### Orçamento na casa e versão 3 (SPEC-007, etapa 007.1)

Contratos: [house-file-v3.md](specs/007-materials-budget-engine/contracts/house-file-v3.md) e [limits.md](specs/007-materials-budget-engine/contracts/limits.md); decisão na [ADR-0015](docs/adr/0015-orcamento-na-casa-e-versao-3.md). O orçamento é dado da casa: entra pelo mesmo arquivo e pela mesma gravação. Ativo novo: **materiais e preços**, que revelam gastos da pessoa. Ficam só no navegador, sem cifra, e vão junto no arquivo exportado. Nenhuma tela informa materiais ainda; um arquivo importado pode trazê-los. O aviso ao exportar ainda não cita os preços: ele muda junto com a primeira tela (T068, SEC-009). `ed:` é `packages/editor`, `mb:` é `packages/materials-budget` e `web:` é `apps/web`.

| Ameaça                                                                                       | Controle                                                                                                                      | SEC                    | Teste                                                          |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------- | -------------------------------------------------------------- |
| Arquivo financeiro hostil: campo a mais, `__proto__`, unidade ou referência falsa, repetição | `checkBudget` com chaves e faixas exatas, depois do projeto e dos objetos; a primeira falha recusa tudo, sem correção         | SEC-001, 003, 004, 005 | `ed:tests/hostile-house.test.ts`, `mb:src/budget.test.ts`      |
| Exaustão por quantidade                                                                      | 100 materiais, 3.000 aplicações e 200 ligações, contados antes de ler os itens, mais o teto de caracteres do texto            | SEC-002, 012           | `mb:src/limits.test.ts`, `ed:src/budget-size.test.ts`          |
| Nome com controle ou direção de texto, ou que imita aviso                                    | Recusado na conferência; a recusa não repete nome nem preço. A exibição delimitada vem com a tela (SEC-008)                   | SEC-007, 009           | `mb:src/budget.test.ts`                                        |
| Preço passar de um objeto a outro                                                            | Remover tira o preço; inserir nunca herda, nem com identidade reutilizada                                                     | SEC-001                | `ed:src/object-edits.test.ts`                                  |
| Migração apagar ou estragar a casa antiga                                                    | Abrir a 1 ou a 2 não grava; a primeira alteração grava a 3 na transação que confere a revisão; importar grava antes de trocar | SEC-010                | `web:e2e/budget-storage.spec.ts`                               |
| Orçamento fazer a casa não caber e parar a gravação                                          | Operação de orçamento que passa do máximo e não diminui é recusada inteira (A-10); o registro anterior fica intacto           | SEC-002, 010           | `ed:src/budget-size.test.ts`, `web:e2e/budget-storage.spec.ts` |

**Limitação herdada (SPECs 004 e 005)**: edições da casa, dos móveis e das cores não são recusadas por tamanho e podem passar de 2.097.152 caracteres. A gravação então falha com o motivo na tela, o arquivo não é exportado, e **fechar a página perde o que não foi gravado**. Os limites de contagem, sozinhos, não garantem a gravação de um arquivo feito à mão com identidades de aspas ou de controle. A A-10 só cobre as operações de orçamento. Uma versão anterior do app recusa a gravação na versão 3 sem apagá-la.

## Integração contínua

O workflow [`ci.yml`](.github/workflows/ci.yml) roda em todo pull request e em todo push para `main`.

**Decisão de fixação (SEC-042)**: toda ação externa é fixada pelo **SHA completo do commit**, com a tag
em comentário, e a imagem do gitleaks é fixada por **digest**. Uma tag pode ser movida para outro código
e um SHA não. O custo é precisar atualizar as referências:

- Ações: o Dependabot abre o PR semanal com o novo SHA. Confira a tag antes de aceitar.
- Imagem do gitleaks: o Dependabot **não** a acompanha, porque ela está em um comando `docker run`. A
  atualização é manual, conferindo o digest da nova tag em `ghcr.io/gitleaks/gitleaks`.

São usadas apenas ações do GitHub (`actions/*`) e do pnpm (`pnpm/action-setup`). Aprovar a execução da
CI em PRs de forks continua sendo uma configuração do repositório, fora deste arquivo.

## Controles não aplicáveis nesta etapa

| Controle                   | Motivo                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| CORS                       | Não há API. Nenhuma resposta libera leitura por outra origem                                       |
| CSRF                       | Nenhuma rota altera estado no servidor                                                             |
| Segurança de cookies       | A aplicação não cria cookies                                                                       |
| Autenticação e autorização | Não há contas, sessões nem recursos privados                                                       |
| Validação de uploads       | Nenhum arquivo é enviado: o arquivo aberto é lido só no navegador (ver "Exportar e abrir arquivo") |
| Rate limiting e API        | Não há endpoints de aplicação nem deploy                                                           |

## Riscos conhecidos

- **TypeScript 7 adiado**: o projeto usa a versão 6.0.3 porque o `typescript-eslint` ainda não suporta
  a 7. O risco é de manutenção. Reavaliar quando houver suporte.
- **Nonce exige renderização dinâmica**: cada página é gerada por requisição e não pode ficar em cache
  compartilhado. Um CDN que guarde o HTML reutilizaria o nonce e anularia a proteção
  ([ADR-0003](docs/adr/0003-csp-com-nonce.md)).
- **Prefetches sem CSP**: o `proxy.ts` ignora requisições com `next-router-prefetch` ou
  `purpose: prefetch`, como recomenda o guia do Next. Os demais cabeçalhos continuam presentes.
- **Atributos `style` do Radix**: exigem `style-src-attr 'unsafe-inline'` (EXC-002). Uma injeção de HTML
  poderia alterar a aparência da página, mas não executar script.
- **Zod e CSP**: por padrão o Zod testa a geração dinâmica de código. O projeto o configura com
  `jitless`, em `diagnostic-config.ts`. Todo novo módulo que use Zod no navegador sem passar por ele
  precisa da mesma configuração. O teste E2E acusa a falta.
- **`upgrade-insecure-requests` ausente**: quebraria o `next start` local em HTTP. Avaliar no primeiro
  ambiente HTTPS.

## Riscos futuros

Nada abaixo está implementado. Cada item exigirá **threat modeling próprio** na spec que o introduzir:

| Tema                     | Principais preocupações                                             |
| ------------------------ | ------------------------------------------------------------------- |
| Upload de plantas        | Arquivos maliciosos, limites de tamanho, privacidade do imóvel      |
| Processamento de imagens | Falhas em decodificadores, consumo excessivo de recursos            |
| IA                       | Injeção de prompt, saída não confiável, envio de dados a provedores |
| Persistência remota      | Exposição de dados privados, retenção, exclusão, backup             |
| Autenticação             | Roubo de credenciais e sessões, recuperação de conta                |
| Autorização              | Acesso a projetos de outras pessoas                                 |
| Pagamentos               | Fraude, integridade de valores, escopo de dados de cartão           |

## Gestão de dependências

- Versões exatas nos manifestos e lockfile versionado. Cada dependência direta tem justificativa no
  [plan.md](specs/001-project-foundation/plan.md#justificativa-de-dependências-diretas-fr-004-sec-031-sec-033).
- As dependências da SPEC-002 estão justificadas na
  [R-10](specs/002-geometry-core/research.md#r-10--dependências-d-10): `zod` no pacote, e `fast-check` e
  `eslint-plugin-import-x` só no desenvolvimento.
- `pnpm run audit` reprova em vulnerabilidade alta ou crítica. A primeira resposta é atualizar. Se não
  houver correção aplicável, registra-se uma exceção na tabela abaixo.
- O Dependabot abre atualizações semanais para npm e GitHub Actions. O TypeScript 7 ou mais recente é
  ignorado até o `typescript-eslint` aceitá-lo. A regra também vale para correções de segurança que só
  existam na 7.
- Dependência abandonada só entra com justificativa registrada.

## Gestão de segredos

- A aplicação não usa nenhum segredo hoje, e nenhuma chave de IA foi criada.
- Valores locais ficam em `apps/web/.env.local`, ignorado pelo git. O `.env.example` nunca recebe valor
  real.
- Variáveis `NEXT_PUBLIC_*` são embutidas no JavaScript do navegador e nunca podem conter segredo.
- Segredo exposto deve ser **revogado e trocado** primeiro. Apagar o commit não basta.

## Licenças

`pnpm licenses:check` aceita MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, BlueOak-1.0.0,
CC0-1.0, CC-BY-4.0, Python-2.0 e Unlicense. As demais reprovam, exceto as sinalizadas abaixo, avaliadas
em 2026-12-12. Esta é uma avaliação técnica, não um parecer jurídico.

| Componente                                     | Licença           | Uso                                                              | Avaliação                                                                                              |
| ---------------------------------------------- | ----------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `axe-core`, `@axe-core/playwright`             | MPL-2.0           | Só testes                                                        | Aceita: não é distribuída nem modificada                                                               |
| `lightningcss` e binários por plataforma       | MPL-2.0           | Só build (Tailwind)                                              | Aceita: não é distribuída nem modificada                                                               |
| `@img/sharp-libvips-*` e outros `@img/sharp-*` | LGPL-3.0-or-later | Dependência opcional do Next para otimizar imagens, sem uso hoje | Aceita sem modificação. Reavaliar antes de distribuir o servidor (por exemplo, em imagem de contêiner) |
| Fonte Inter (`apps/web/app/fonts/`)            | SIL OFL-1.1       | Versionada no repositório e servida ao navegador                 | Aceita: uso comercial permitido. A licença acompanha a fonte. Fora do `pnpm licenses`, conferida à mão |

## Exceções registradas

| id      | controle                                                                | escopo                                                      | justificativa                                                                                                | impacto                                                                                     | tratamento                                                                            | revisão    |
| ------- | ----------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------- |
| EXC-001 | CSP: `'unsafe-eval'` em `script-src` e `'unsafe-inline'` em `style-src` | Somente `NODE_ENV=development` (`next dev`), todas as rotas | O React usa `eval` para depuração em dev, e o HMR injeta estilos                                             | Baixo: servidor local, sem dados. O teste E2E garante que não chega à produção              | Remover quando Next e React dispensarem os dois em dev                                | 2027-06-11 |
| EXC-002 | CSP: `style-src-attr 'unsafe-inline'`                                   | Todos os ambientes e rotas                                  | O Radix (RadioGroup e Switch) emite atributos `style` no HTML do servidor, e nonce não se aplica a atributos | Baixo: permite só atributos `style`. Scripts e elementos `<style>` continuam exigindo nonce | Remover quando o Radix deixar de emitir `style` no servidor ou os componentes mudarem | 2027-06-11 |

As exceções também são revistas em qualquer spec que altere a CSP.
