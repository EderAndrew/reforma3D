# Evidência: etapa 004.1 — Foundation, Selection & Inspector (PR 1)

**Status**: em andamento. Parte 1a, o pacote de edição (T013 a T019), concluída em 2026-12-13. Parte 1b, a base da tela (T020 a T026), implementada em 2026-12-13, com o teste permanente da câmera parada marcado para a primeira edição (US3). Falta a seleção com o painel (1c).

**Ambiente**: MacBook Air, Apple M4, macOS (Darwin 27.2.0), Node.js 26.15.0, pnpm 11.29.1.

## Parte 1a — `packages/editor`

| Módulo              | O que faz                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `src/appearance.ts` | Cores por parede, lado e ambiente, e por piso. Formato fechado, referências conferidas e ordem fixa          |
| `src/house.ts`      | `openHouse`: única entrada de dados de qualquer origem. Projeto, análise e aparência válidos em conjunto     |
| `src/edits.ts`      | `proposeEdit`, por enquanto só com altura e espessura de parede. Cada história acrescenta as suas alterações |
| `src/intent.ts`     | Interno. Compara o projeto antes e depois, campo a campo, com o que a operação declarou                      |
| `src/history.ts`    | Desfazer e refazer por cópias, com limite de passos e de caracteres                                          |
| `src/assemble.ts`   | Interno. A marca de uma casa conferida                                                                       |

- **Barreiras**: o lint reprova React, `three`, `@repo/renderer`, Node, navegador, `Date`, `Math.random`, console e ciclo. `geometry` e `renderer` não podem importar o pacote (V4).
- **Dependências**: nenhuma nova. O lockfile só ganhou o pacote do workspace.
- **Testes**: 121 no pacote. Os valores são os de [fixtures.md](../contracts/fixtures.md), E5, E6 e E11.
- **Os testes detectam defeitos?** Dezenove defeitos foram postos no código, um por vez, e desfeitos. Na primeira vez, três passaram. Dois eram falhas dos testes e foram cobertos: a conferência da intenção desligada e a cota não confirmada que
  passa a divergir. O terceiro, aceitar ponta livre como lado, não muda nenhum resultado possível.

**Decisão de implementação**: o total do histórico inclui o estado atual, e por isso desfazer e refazer nunca o aumentam. O [modelo de dados](../data-model.md) foi atualizado.

| Comando               | Resultado                                                             |
| --------------------- | --------------------------------------------------------------------- |
| `pnpm format:check`   | Aprovado                                                              |
| `pnpm lint`           | Aprovado, sem avisos                                                  |
| `pnpm check-types`    | Aprovado                                                              |
| `pnpm test`           | 121 em `editor`, 1.160 em `geometry`, 681 em `renderer`, 147 em `web` |
| `pnpm run audit`      | Nenhuma vulnerabilidade conhecida                                     |
| `pnpm licenses:check` | Aprovado                                                              |

`pnpm build` e `pnpm test:e2e` não foram executados nesta parte: a aplicação ainda não usa o pacote.

## Parte 1b — renderer, `/verificacao`, store e câmera estável

### Renderer (T020, T021)

| Contrato | Onde                                                      | O que                                                                                                   |
| -------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| S1       | `describeProject(project, analysis)`, em `/open-project`  | Classifica um projeto já validado, sem validar de novo. `openProject` passa a usá-la                    |
| S2       | `buildHouseScene(project, analysis, origin?)`             | Com a origem dada, a cena não se desloca. Sem o argumento, é igual à de hoje                            |
| S3       | `keepsViewpoint(position, room, origin)`, em `/viewpoint` | Dentro do ambiente e com 300 mm de folga até cada borda. Não finito, fora e sobre a borda são recusados |

- **Testes**: 688 no renderer (eram 681 na linha de base do PR 0). Valores de S3 feitos à mão: 300 mm aceito, 299 mm recusado, fora e sobre a borda recusados.
- `keepsViewpoint` admite 1e-6 mm de erro na ida e volta entre a cena (m) e o projeto (mm), para que o ponto de observação, que tem exatamente a folga mínima num ambiente estreito, não seja recusado por arredondamento.
- `tests/public-contract.test.ts` e o `README.md` do renderer foram atualizados: o pacote continua sem seleção, e as cores passam a ficar em `House.appearance`, nunca no projeto (C-2).

### Aplicação (T022 a T026)

- **T022** — `/verificacao` (`apps/web/app/verificacao/page.tsx`, `robots: noindex`) recebeu a região "Verificação". `/visualizacao` mostra só a casa fixa, até a edição (T032). Arquivos de e2e que só mudaram o endereço de `/visualizacao` para `/verificacao`: `verification.ts` (comentário), `security-headers.spec.ts` (a rota nova entra na lista de cabeçalhos e o teste da CSP com casas de teste abre `/verificacao`), `visualization-a11y.spec.ts`, `visualization-failures.spec.ts`, `visualization-lifecycle.spec.ts` e `visualization-notices.spec.ts`. Nenhuma espera ou seletor mudou.
- **T023** — `editor/editor-store.ts` e `editor-store-provider.tsx`: uma store Zustand por Provider, com casa, descrição, casa aberta (`openedCount`) e origem, cena, histórico, seleção e visualização. Só chama `@repo/editor` e `@repo/renderer`. `@repo/editor` entrou em `apps/web/package.json`, e o lockfile só ganhou o link do pacote do workspace.
- **T024** — `editor/apply-edit.ts`: `proposeEdit`, cena só para alterações `geometry` (carregada sob demanda e sem WebGL), e só então casa, histórico e descrição trocam juntos. Falha na cena rejeita tudo. Se a casa mudou durante a geração, o pedido não vale (`outdated`).
- **T025** — `HouseContext` ganhou `edited` (cena pronta, chave da casa aberta e chave da cena). A câmera é da casa aberta, e o modelo, da cena. O conjunto de paredes ocultas passou para fora do modelo (`hiddenRef`) e recomeça só com a casa aberta ou ao ligar e desligar a ocultação. Sem `edited`, `HouseViewer` continua como na SPEC-003.
- **T026** — quando só a casa muda, nenhuma câmera se move. Os controles prendem a câmera aos limites a cada quadro, e por isso os limites e o alcance novos são alargados até caber onde ela já está (`camera-keeping.ts`). "Restaurar" usa o enquadramento da casa de agora. A visão interna fica onde está enquanto `keepsViewpoint` aceitar o ponto, e vai ao ponto novo quando não aceita (EC-72). Os pontos de observação são refeitos com a origem fixa, e um ambiente que perde o seu devolve a visão interna à 3D (EC-32).

### Defeitos encontrados e corrigidos

A primeira execução de `pnpm test:e2e` reprovou 5 de 140 testes, todos por esta mudança:

- as chaves do modelo e da câmera eram iguais sem edição, e a casa anterior ficava na cena com os seus recursos (2 testes);
- redimensionar perdia a proporção, porque o enquadramento anterior era sobrescrito antes de ser lido (2 testes);
- "Restaurar" na vista superior não pedia novo desenho (1 teste).

A revisão achou outros que nenhum teste alcançava: o conjunto de paredes ocultas era esquecido a cada troca do modelo, os pontos de observação não eram refeitos depois de uma alteração, e limites mais apertados empurrariam a câmera.

### Verificações

| Verificação                     | Resultado                                                          |
| ------------------------------- | ------------------------------------------------------------------ |
| `pnpm test`                     | editor 121, geometry 1.160, renderer 688, web 166, todos aprovados |
| `pnpm lint`, `pnpm check-types` | sem avisos nem erros em todos os pacotes                           |
| `pnpm test:e2e`                 | 140 de 140, depois das correções                                   |

### Pendências

- **Câmera parada**: conferida em navegador com uma página e um teste descartáveis, já apagados. Na Fixture F, depois de girar e aproximar, todas as paredes cresceram 3 m e voltaram, com 8 trocas de cena: a imagem final é idêntica à inicial nos três modos. Não cobre uma parede externa que muda de lugar, nem o EC-72 e o EC-32 na tela. O teste permanente vem com a US3.
- Os avisos na tela do EC-32 e do EC-72 vêm com a interface da edição. Por enquanto, só o comportamento da câmera existe.
- O tamanho do gerador de cena baixado sob demanda (R-06) ainda não foi medido: nenhuma página usa `apply-edit.ts`.
- A verificação com `gemini-frontend-design`, `modern-web-guidance` e o Chrome DevTools MCP fica para a parte 1c, que é a primeira com mudança visível. Nenhum estilo, fonte ou imagem mudou nesta parte.
