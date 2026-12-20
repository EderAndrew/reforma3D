# Etapa 004.7: revisão consolidada (T097 a T106)

**Status em 2026-12-17**: T097 a T102 e T104 feitas. **T103 pendente** (a pessoa de fora do SC-014 e da V21 não existe ainda). T105 e T106 estão no fim deste arquivo. Esta etapa não muda código da tela: só um símbolo sem uso foi removido (T102).

Ambiente: MacBook Air com Apple M4, macOS 27.2.1, **Node.js 26.15.0** (o `node` do terminal era o 24, que o `pnpm install` recusa, e a execução usou `PATH` com o 26). Os navegadores do Playwright (Chromium 160 headless shell, Firefox 162.0 e WebKit 27.2) **não estavam instalados** e foram baixados com `playwright install` na 1.66.0 já fixada, sem mudar `package.json` nem o `pnpm-lock.yaml`.

| Tarefa | Situação                                                                                                     | Evidência                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| T097   | Feita. Todas as metas da R-13 atingidas em uma rodada, e o que não foi medido está escrito                   | [performance.md](performance.md), "Etapa 004.7: medições finais"                               |
| T098   | Feita. Um registro por navegador. Edge **não verificado**. Teclado no Firefox e no Safari **não verificado** | [browsers.md](browsers.md), README                                                             |
| T099   | Feita (documentos já escritos nesta etapa)                                                                   | [SECURITY.md](../../../SECURITY.md), "Revisão final das ameaças do editor"                     |
| T100   | Feita                                                                                                        | `docs/architecture.md`, `README.md`, `CLAUDE.md`                                               |
| T101   | Feita                                                                                                        | [traceability.md](traceability.md): 268 identificadores, 249 achados por script e 19 à mão (†) |
| T102   | Feita. Um símbolo sem uso removido, e um enfraquecimento de teste anterior **registrado** (abaixo)           | Esta página                                                                                    |
| T103   | **Pendente**: depende de uma pessoa de fora, e de o responsável pedi-la                                      | Esta página                                                                                    |
| T104   | Feita, com as ressalvas da tabela V1 a V21                                                                   | Esta página                                                                                    |
| T105   | Ver o fim                                                                                                    | Esta página                                                                                    |
| T106   | **Não feita**: pede autorização do responsável                                                               | Esta página                                                                                    |

## T102: o que foi conferido

### "Fora do Escopo" (FR-150, NFR-007)

Busca em `packages/editor/src`, `apps/web/features/house-viewer`, `app`, `components` e `lib` (sem os testes), pelo vocabulário de cada item do "Fora do Escopo" da spec:

| Item                       | Busca                                                                                                                                                                                                                          | Achado                                                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Topologia                  | `addWall`, `createWall`, `removeWall`, `splitWall`, `mergeWall`, `addRoom`, `removeRoom`, `addOpening`, `removeOpening`, `createOpening`                                                                                       | Nenhum                                                                                                                                     |
| Arrastar na cena           | `DragControls`, `TransformControls`, `useDrag`                                                                                                                                                                                 | Nenhum                                                                                                                                     |
| Objetos, custos            | `móvel`, `furniture`, `cortina`, `orçamento`, `preço`, `budget`, `price`                                                                                                                                                       | Nenhum (as ocorrências de "custo" são de `custom` e de um comentário)                                                                      |
| Rede, conta, plataforma    | `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `localStorage`, `sessionStorage`, `document.cookie`, `useRouter`, `searchParams`, `pushState`, `openai`, `anthropic`, `nestjs`, `prisma`, `redis`, `stripe`, `supabase` | Nenhum                                                                                                                                     |
| Dependências novas         | `package.json` e `pnpm-lock.yaml` contra a base `a98ae18`                                                                                                                                                                      | Só o pacote do próprio repositório `@repo/editor` e o `fast-check` de desenvolvimento, que já estava na `main`. Nenhum pacote externo novo |
| Solucionador de restrições | Leitura do `packages/editor/src` e de `packages/geometry/src/geometry/move-wall.ts`                                                                                                                                            | Nenhum, e nenhuma abstração para operações futuras                                                                                         |

### Símbolos sem uso

Um script varreu cada `export const|function|class` de `packages/editor/src` e `apps/web/features/house-viewer` e contou as ocorrências do nome no repositório. **Quatro** não são usados em código de produção: `reverseWallIn` e `forbiddenWordsIn` e `LABEL` (os dois primeiros fazem parte do contrato público do pacote e do guarda de palavras dos E2E, e `LABEL` é uma cor lida só pelo teste de contraste, e ficam) e **`moveRefusalMessage`**.

- **`moveRefusalMessage` foi removida** (`rejection-texts.ts`). A tela mostra a recusa de mover por `moveRefusalText`, sem o sufixo "Nada foi alterado." (o campo some e o motivo ocupa o lugar dele, sem tentativa). A função só existia para um teste.
- **O teste mudou, e isso é um enfraquecimento declarado**: `rejection-texts.test.ts` ("todo motivo da recusa de mover tem texto, sem identificador") perdeu a asserção de que a mensagem termina com `NOTHING_CHANGED`, porque ela valia só para a função morta. Continua a conferir que todo motivo tem texto e que nenhum vaza identificador. O sufixo continua provado onde a tela o usa (`editRejectionMessage`, no mesmo arquivo de teste).
- Outros exportados que só o próprio arquivo usa (tipos e constantes): não foram mexidos. São 141 candidatos pelo script, quase todos tipos usados dentro do arquivo e exportados sem necessidade. Não há código morto neles, e o `lint` não aponta nenhum.

### Textos da interface (SC-030, NFR-008)

- Busca nos textos de `apps/web/features/house-viewer` (sem testes) por "confirmad-", "informada por você", "sua casa", "coordenadas", "eixo", "topologia", "offset", nomes de bibliotecas, "IndexedDB", "WebGL", "JSON" e "Zod": **nenhum texto da interface**. As ocorrências são identificadores, classes CSS (`outline-offset`) e códigos de erro internos (`"indexeddb"`), e a lista `FORBIDDEN` de `review-texts.ts`, que é a guarda.
- A guarda `forbiddenWordsIn` roda nos E2E de `editor-inspector.spec.ts`, `editor-a11y.spec.ts`, `editor-measures.spec.ts` e `editor-files.spec.ts`: **262 de 262 aprovados no Chromium** em 2026-12-17.
- "Casa de exemplo" aparece em 3 lugares do código de produção e é conferido pelos E2E.

### Valores feitos à mão, sem mudança (FR-150, FR-154)

- `contracts/fixtures.md` da SPEC-004 foi mudado em dois commits, ambos de 2026-12-13, **antes de qualquer código**: o `1ff3994` (criação) e o `edfaaf8`, que só acrescentou E12 e E13 e renomeou o título de E9. Nenhum número foi mudado depois.
- `contracts/fixtures.md` da SPEC-002 e os contratos da SPEC-003 **não mudaram** desde a base `a98ae18` (só `public-api.md` da SPEC-002 ganhou 7 linhas dos novos símbolos do Geometry).
- Nenhum teste de `packages/geometry/tests` foi alterado: só o `public-contract.test.ts` ganhou 5 linhas, e o `move-wall.properties.test.ts` é novo.

### Testes anteriores sem enfraquecimento (FR-154, SC-017)

A base é `a98ae18`, o último commit antes da SPEC-004. **21 arquivos de teste ou de apoio anteriores mudaram.** Resultado, por grupo:

| Grupo                                                                             | Arquivos                                                                                                                                                                                           | Mudança                                                                                                                                                                                                                                             | Enfraquece?                                |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Só acrescentam                                                                    | `palette.test.ts`, `view-state.test.ts`, `house-scene.test.ts`, `analyze.bench.ts`, `public-contract.test.ts` (geometry e renderer), `open-project.test.ts`, `viewpoint.test.ts`, `format.test.ts` | Casos novos. Em dois, só a linha de `import` mudou (`open-project`, `viewpoint`)                                                                                                                                                                    | Não                                        |
| Página `/visualizacao` virou o editor, e a verificação foi para `/verificacao`    | `visualization-*.spec.ts`, `security-headers.spec.ts`, `visualization-a11y.spec.ts`                                                                                                                | Só o endereço. Registrado em `stage-1.md`, T022                                                                                                                                                                                                     | Não                                        |
| Vocabulário de SC-030 e FR-154 ("confirmada" virou "revisada", "Casa de exemplo") | `visualization-notices.spec.ts`, `visualization-failures.spec.ts`, `visualization.spec.ts` (título), `measurement-notices.test.ts`, `renderer/src/fixtures.ts`                                     | Os mesmos casos com os textos novos, registrados em `stage-1.md` e `stage-2.md`. **Uma frase mudou de sentido**: "O desenho não foi alterado." virou o fim da frase do contrato, "Pode ser uma mudança em teste ou uma medida a corrigir." (FR-103) | Não, é a substituição prevista pelo FR-154 |
| Comparação de imagem                                                              | `visualization-camera`, `-hiding`, `-modes`, `-touch`, `visualization.spec.ts`                                                                                                                     | **`equals` (byte a byte) virou `isSameScene`**: um nível de cor em até 64 valores. Registrado em `stage-1.md` (PR 1b e 1c)                                                                                                                          | **Sim, um pouco: ver abaixo**              |

**O enfraquecimento que fica**: as comparações de **igualdade** de imagem dos testes da SPEC-003 aceitam até 64 valores de canal diferentes em um nível de cor, porque o texto HTML dos nomes dos ambientes, desenhado sobre o canvas, muda o arredondamento do navegador (na CI, 14 e 16 valores, todos no texto). As comparações de **diferença** seguem byte a byte, e um arraste de 10 px muda de 71.692 a 156.735 valores, então um movimento não passa por igual. O limite é do nível, e não da quantidade. Mesmo assim, um erro de um nível em até 64 pixels já não reprova. **Decisão do responsável em 2026-12-17 (T111): aceito como está.** Outra solução, como esconder os nomes na captura, não será tentada.

Não há outro teste anterior removido nem com asserção afrouxada: em cada arquivo, as linhas de `expect` tiradas e as acrescentadas são em número igual (camera 11/11, hiding 10/10, modes 4/4, failures 2/2, touch 1/1, visualization 2/2) ou maior (notices e `measurement-notices.test.ts` ganharam casos).

## T103: a pessoa de fora (SC-014, V21)

**Pendente.** O SC-014 pede que uma pessoa sem formação técnica mude a largura de uma porta, pinte uma parede e desfaça uma mudança, sem ajuda, em até 5 minutos, e a V21 é uma sessão de 15 minutos com os quatro critérios do SC-031. Não há quem o faça nesta sessão, e **a sessão do PR 2 não os substitui** ([session-pr2.md](session-pr2.md)). Fica com o responsável pedir uma pessoa de fora. Sem ela, o SC-014 e o SC-031 continuam **não medidos**, e a spec não pode ser dada como totalmente atendida. O que ela deve fazer, para o responsável levar:

1. Abrir `/visualizacao` e mudar a largura de uma porta.
2. Pintar uma parede.
3. Desfazer uma mudança.
4. Tudo sem ajuda, com o tempo medido, e anotar em que passo ela hesitou ou errou.

## T104: o roteiro V1 a V21

Rodado em 2026-12-17, no commit `2b81293` da `main` mais o trabalho não commitado desta etapa.

| #   | Situação                                 | O que foi feito e o resultado                                                                                                                                                                                                                                                                        |
| --- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1  | **Feita**                                | `format:check`, `lint` (0 avisos), `check-types`, `test` e `build`: aprovados. 2.728 testes: `@repo/editor` 355, `@repo/renderer` 688, `@repo/geometry` 1.160 e `web` 525. Os anteriores seguem aprovados, ressalvado o FR-154 (acima)                                                               |
| V2  | **Feita**                                | `@repo/geometry`: 1.160 testes. `bench`: análise no limite 20,58 ms contra 20,43 ms (+0,7%), validação 25,07 ms contra 25,29 ms e leitura 25,86 ms contra 28,07 ms. Bem abaixo do ponto de parada de 25%                                                                                             |
| V3  | **Feita**                                | Os quatro casos de E4 estão em `packages/geometry` (`opening-links.test.ts` e `move-wall`), aprovados nos 1.160 testes e no E2E `editor-move-wall.spec.ts`                                                                                                                                           |
| V4  | **Feita**                                | `@repo/editor`: 355 testes, sem navegador. Acrescentei `import "react"`, `"three"` e `"@repo/renderer/house-scene"` a `length-input.ts`: **o lint reprovou os três** (ADR-0009). Arquivo restaurado                                                                                                  |
| V5  | Feita só no Chromium                     | `editor-selection.spec.ts` (nos três modos e pela lista, só com o teclado). No Firefox e no Safari, o teclado **não foi verificado** (`browsers.md`)                                                                                                                                                 |
| V6  | Feita só no Chromium                     | `editor-selection.spec.ts`, parede oculta e destaque pela lista                                                                                                                                                                                                                                      |
| V7  | Feita só no Chromium                     | `editor-measures.spec.ts` e `editor-rejections.spec.ts`                                                                                                                                                                                                                                              |
| V8  | Feita só no Chromium                     | `editor-measures.spec.ts` ("valor digitado e não aplicado")                                                                                                                                                                                                                                          |
| V9  | Feita só no Chromium                     | `editor-measures.spec.ts` (cota 4,05 com 3,975 no desenho)                                                                                                                                                                                                                                           |
| V10 | Feita só no Chromium                     | `editor-colors.spec.ts`. No Firefox, 1 comparação de imagem não passa (`browsers.md`)                                                                                                                                                                                                                |
| V11 | Feita só no Chromium                     | `editor-move-wall.spec.ts` (E1, E2, E4, e a câmera parada)                                                                                                                                                                                                                                           |
| V12 | Feita só no Chromium                     | `editor-move-wall.spec.ts` (E9, duas paredes) e `editor-storage.spec.ts` (recarregando)                                                                                                                                                                                                              |
| V13 | Feita no Chromium, e em parte nos outros | `editor-storage.spec.ts`. No Chrome, Firefox e Safari reais: gravar e recarregar (conferência 11 do método 1). Não repetidos nos outros: registro danificado, armazenamento bloqueado e duas abas                                                                                                    |
| V14 | Feita no Chromium, e em parte nos outros | `editor-files.spec.ts`. Em Chrome, Firefox e Safari reais: exportar (link `blob:`), importar, e um arquivo hostil recusado. **A caixa de salvar e o seletor de arquivo reais não foram exercitados**                                                                                                 |
| V15 | **Feita**                                | [performance.md](performance.md): metas da R-13 atingidas em uma rodada. Os limites do que foi medido estão lá                                                                                                                                                                                       |
| V16 | Feita só no Chromium                     | `editor-narrow.spec.ts` (360 px), `editor-a11y.spec.ts` (só com o teclado, sem WebGL, movimento reduzido, axe). **Toque real não foi conferido**: o teste de toque usa o CDP, só do Chromium                                                                                                         |
| V17 | **Feita**                                | `pnpm run audit`: aprovado, com 2 moderadas (`semver`, ReDoS, em dependências de `eslint-plugin-import-x` e `next>styled-jsx`, de desenvolvimento e de build). `pnpm licenses:check`: aprovado. `pnpm test:e2e`: **262 de 262** no Chromium, sem origem externa, erro de console nem violação de CSP |
| V18 | Feita, com pendências                    | [browsers.md](browsers.md). Edge **não verificado**. Teclado no Firefox e no Safari **não verificado**. A parte "pedir o SC-014 a uma pessoa de fora" é a **T103, pendente**                                                                                                                         |
| V19 | Feita só no Chromium                     | `editor-move-wall.spec.ts` e `move-preview.test.ts`. Em casa pesada, a prévia aceita **não foi medida** (as casas pesadas não têm parede que se mova)                                                                                                                                                |
| V20 | Feita só no Chromium                     | `editor-measures.spec.ts` (E12) e `all-walls-height.test.ts`                                                                                                                                                                                                                                         |
| V21 | **Pendente**                             | T103                                                                                                                                                                                                                                                                                                 |

### CI dos PRs anteriores

`quality`, `e2e` e `security` aprovados em **todos** os PRs da SPEC-004 já integrados (#17 a #30, de PR 0 a PR 4, com as divisões a, b e c) e na `main` (`2b81293`). O PR 5 ainda não existe.

### Achados desta etapa (para o responsável)

1. **O teclado no Firefox e no Safari não passa nos testes do Playwright** (14 testes no WebKit e 5 no Firefox). A causa provável é uma configuração do macOS (o Tab só chega a botões com "Acesso total ao teclado"), mas **não foi verificada**. Até alguém conferir à mão, a acessibilidade pelo teclado (SC-013) está provada só no Chromium.
2. **No WebKit, 10 remontagens da cena escrevem "too many active WebGL contexts"** (`visualization-lifecycle.spec.ts`, SC-016). Pode ser limitação do WebKit sem GPU real, ou contextos que ficam presos. **Pendente de investigação** (e de uma conferência no Safari com GPU).
3. **A CSP recusa a folha de estilo que a captura de tela do Playwright injeta no WebKit** (62 testes reprovados por violação de CSP e 1 por `console.error`). Não é um defeito do aplicativo: sem captura, o Safari de verdade não teve nenhuma violação. A CI roda só o Chromium, onde não acontece.
4. **Um símbolo sem uso removido** e **um enfraquecimento de teste declarado** (T102).
5. **A `main` não foi medida junto** na abertura, para o critério trocado da 004.3 (+15 ms sobre a `main`). O número absoluto desta rodada, 484,3 ms, está dentro dos 510 ms originais.
6. **Os dois avisos moderados do `pnpm audit`** são de desenvolvimento e de build, abaixo do limite de falha (alta ou crítica). Não houve atualização.

## T105: `/speckit-converge`

Rodado em 2026-12-17. **Resultado: tarefas acrescentadas**, sete (T107 a T113, Fase 17), nenhuma crítica: três altas (SC-014 e SC-031, teclado no Firefox e no Safari, contextos WebGL no Safari), duas médias (prévia em casa pesada, `isSameScene`) e duas baixas (`main` medida junto, Edge). Nenhuma contradiz a constituição, e nenhuma exige código novo: são conferências e decisões. **Os achados não foram concluídos**, porque dependem de uma pessoa de fora, de uma conferência à mão e do responsável. Por isso a T105 segue aberta.

**Concluída em 2026-12-17.** Os sete achados foram resolvidos: quatro feitos (T109 a T112), um fechado como "não verificado" (T113, o Edge) e dois deixados para **verificação posterior** pelo responsável (T107, a pessoa de fora; T108, o teclado no Firefox e no Safari). Os que ficaram para depois não estão feitos: o SC-014 e o SC-031 seguem não medidos, e o SC-013 segue provado só no Chromium. Nenhuma task da SPEC-004 continua aberta.

## T106: PR 5 e aprovação formal

**Feita.** O PR 5 foi integrado em cinco partes, todas com `quality`, `e2e` e `security` aprovados na CI antes do merge:

| PR  | Branch                  | Conteúdo                                                           |
| --- | ----------------------- | ------------------------------------------------------------------ |
| #29 | `004-pr5-convergence`   | Teclado, sem WebGL e 360 px (T093, T094)                           |
| #30 | `004-pr5-contract-docs` | Contrato público, exemplo do README e bench do editor (T095, T096) |
| #31 | `004-pr5-polish`        | Etapa 004.7: medições, navegadores, revisão e convergência         |
| #32 | `004-pr5-t112`          | Abertura medida junto com a `main` (T112)                          |
| #33 | `004-pr5-t111`          | Decisão sobre `isSameScene` (T111)                                 |

**Aprovação formal do responsável em 2026-12-17 (FR-162)**, dada depois do merge e com as pendências apresentadas. A SPEC-005 pode começar. O responsável aprovou sabendo que ficam abertas:

1. **T107**: a sessão com uma pessoa de fora. O SC-014 e o SC-031 seguem **não medidos** (V21).
2. **T108**: o teclado conferido à mão no Firefox e no Safari reais. O SC-013 está provado só no Chromium.
3. **T113**: o Edge, **não verificado**.

Por elas, a T105 (concluir os achados da convergência) continua aberta. **Depois da aprovação**, a T113 foi fechada como "não verificado", por decisão do responsável em 2026-12-17: ficam abertas a T107 e a T108. No mesmo dia, o responsável deixou as duas para **verificação posterior**: elas saem da SPEC-004 sem estar feitas, e o SC-013, o SC-014 e o SC-031 continuam como registrados acima.

Antes da aprovação, já resolvidos: os contextos WebGL no WebKit (T109), a prévia em casa pesada (T110), a decisão sobre `isSameScene` (T111) e a abertura medida junto com a `main` (T112). O teste mudado de `rejection-texts` (T102) segue registrado acima.

## Fase 17: convergência (T107 a T113)

| Tarefa | Situação                                                                                                                                                                                   |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T107   | **Verificação posterior**: a sessão com uma pessoa de fora (SC-014, SC-031, V21), adiada por decisão do responsável em 2026-12-17. O SC-014 e o SC-031 seguem **não medidos**              |
| T108   | **Verificação posterior**: o teclado conferido à mão no Firefox e no Safari reais, adiado por decisão do responsável em 2026-12-17. O SC-013 segue provado só no Chromium                  |
| T109   | **Feita**: o código libera cada contexto WebGL, e o aviso é da contagem do WebKit ([browsers.md](browsers.md))                                                                             |
| T110   | **Feita**: a prévia aceita no limite leva uns 57 ms, dentro da meta ([performance.md](performance.md))                                                                                     |
| T111   | **Feita**: em 2026-12-17, o responsável **aceitou `isSameScene` como está** (um nível de cor em até 64 valores, nas comparações de igualdade de imagem). A troca da solução não será feita |
| T112   | **Feita**: a versão final abriu 2,0 ms abaixo da `main`, medida junto, dentro do critério de +15 ms ([performance.md](performance.md))                                                     |
| T113   | **Feita, como não verificado**: o Edge não está instalado nesta máquina, e em 2026-12-17 o responsável decidiu manter o registro "não verificado" em [browsers.md](browsers.md)            |

## Depois do encerramento: achado P01 (T114)

Em 2026-12-19, o responsável aprovou a correção do achado P01 do quadro de decisões do MeetingLab: uma aba antiga podia gravar por cima de uma casa criada em outra aba, contra o FR-138.

- **Causa**: `house-storage.ts` calculava a revisão como a do registro mais 1, e apagar a casa removia o registro. Depois de apagar, as revisões recomeçavam em 1, e uma aba parada podia reencontrar o número que conhecia.
- **Reprodução**: `storage/house-storage.test.ts`, com o código real de armazenamento sobre `fake-indexeddb` (dependência só de desenvolvimento, Apache-2.0, sem dependências próprias). Antes da correção, 3 dos 5 testes falharam: a aba antiga gravou por cima (`{ ok: true, revision: 2 }` no lugar de `conflict`).
- **Correção**: a chave `revision-counter` guarda a maior revisão já usada e não é apagada com a casa. A nova revisão é a maior entre a do registro e a do contador, mais 1. O registro `{ revision, text }` não muda de formato e não precisa de migração. Um contador danificado é ignorado. ADR-0011 e `contracts/house-file.md` foram emendados.
- **Riscos aceitos** pelo responsável em 2026-12-19, na ADR-0011: apagar a casa (`removeStoredHouse`) não confere a revisão, então uma aba antiga pode apagar uma casa criada em outra aba. E, se o navegador apagar todos os dados com abas abertas, as revisões recomeçam.
- **E2E (Chromium)**: `editor-storage`, `editor-files` e `editor-move-wall`, 55 passando. Um teste de `editor-storage.spec.ts` (apagar e gravar de novo) esperava `revision` 1 depois de apagar, que era o próprio defeito. Ele passou a conferir que a revisão nova é maior que a de antes de apagar. A suíte E2E completa fica para a CI.
- **Gates**: `format:check`, `lint`, `check-types`, `test` (web 530, geometry 1160 e renderer 688 testes passando), `licenses:check` e `run audit` passaram. A auditoria mostra 2 alertas moderados que já existiam antes desta mudança.

## Depois do encerramento: achados H08, M03 e M04 (T115)

Aprovados pelo responsável em 2026-12-19, junto com a P01.

- **H08, confirmada**: um registro com revisão ilegível era lido como revisão 0 e, na gravação, comparado como `null`. Toda gravação dava "Este projeto mudou em outra aba", e "Abrir a outra" reabria o mesmo dado. "Manter esta" gravava por cima de um dado danificado, sem a pessoa saber que ele estava danificado (FR-133).
- **Correção (M03)**: `readStoredHouse` devolve `damaged` quando a revisão ou o texto do registro não se leem, e a abertura mostra a tela de dado com problema. A gravação devolve `damaged`, e não `conflict`. A fila desliga a gravação ("Mudanças não serão salvas: os dados guardados têm problema"), e uma troca não troca nada e anuncia "Os dados guardados neste navegador têm problema. Nada foi trocado.". Só a escolha explícita (`"any"`) grava por cima. Uma revisão legível e diferente continua sendo conflito com outra aba.
- **Correção (M04)**: o que se baixa de um registro danificado é o texto guardado ou, se nem ele se lê, o registro inteiro em JSON (antes, um arquivo vazio). Quando a gravação desliga no meio da edição, o editor lê o dado guardado e oferece "Baixar os dados guardados" na barra. Nas confirmações de apagar e de importar ou restaurar, com a gravação desligada, o mesmo botão vem antes das outras ações e não fecha a janela.
- **Testes**: `house-storage.test.ts` (sem a correção, 5 dos 12 falham), `save-queue.test.ts`, `replace-house.test.ts` e dois cenários novos em `e2e/editor-storage.spec.ts`: uma revisão ilegível com casa válida não abre como casa, e um registro danificado no meio da edição desliga a gravação sem acusar outra aba, com o download na barra e na confirmação de apagar. Em Chromium, `editor-storage`, `editor-files`, `editor-move-wall` e `editor-a11y` passaram: 64 testes. Os gates (`format:check`, `lint`, `check-types`, `test` com web 539, editor 355, geometry 1160 e renderer 688, `licenses:check` e `run audit`) passaram, e a auditoria mostra os mesmos 2 alertas moderados que já existiam.
- **Conferência na tela (Chrome DevTools)**: com o registro danificado no meio da edição, a barra mostrou a gravação desligada, e não "outra aba", e "Baixar os dados guardados". Na confirmação de apagar, o foco inicial ficou em "Cancelar". O console mostrou só o aviso de `THREE.Clock`, que já existia. Com três botões, "Apagar" quebra para a linha de baixo, como a janela já fazia com várias ações. As skills `gemini-frontend-design` e `modern-web-guidance` **não foram usadas**, porque a mudança só acrescenta um botão de um componente que já existia a janelas que já existiam. Também não rodei o Lighthouse.
