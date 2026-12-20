# Quickstart: validar a SPEC-005

Como provar, etapa por etapa, que objetos paramétricos funcionam. Os valores esperados estão em [contracts/fixtures.md](contracts/fixtures.md); as regras, em [data-model.md](data-model.md) e [contracts/](contracts/). Este guia não traz código.

## Pré-requisitos

- Node 26 (`.nvmrc`) e pnpm 11.29.1. `pnpm install` na raiz.
- Porta 3000 livre para os testes de ponta a ponta.
- Navegadores do Playwright só quando a etapa testar na tela: `pnpm --filter web exec playwright install chromium` (mais `firefox` e `webkit` na 005.6). Depois, apagar `~/Library/Caches/ms-playwright`, `apps/web/test-results` e `apps/web/playwright-report`.

## Portões de toda etapa

```sh
pnpm format:check && pnpm lint && pnpm check-types && pnpm test && pnpm build
pnpm test:e2e          # a partir da 005.2
pnpm run audit && pnpm licenses:check
```

Nenhum passa por suposição: cada resultado é registrado em `validation/stage-N.md`.

## 005.0 — Domínio dos objetos

```sh
pnpm --filter @repo/furniture test
pnpm exec turbo lint check-types --filter=@repo/furniture
```

| Cenário                                                      | Esperado                                                                       |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Catálogo contra a tabela aprovada                            | 20 tipos, valores iguais aos do [furniture-api.md](contracts/furniture-api.md) |
| O1: cantos, frente, base e topo do sofá em seis giros        | Iguais à tabela, exatos nos múltiplos de 90°                                   |
| O3: faixas, elevação mais altura, envelope do objeto         | Aceita e recusa como na tabela                                                 |
| O5: adaptações de forma                                      | Iguais à tabela                                                                |
| Fidelidade: 20 tipos × 27 combinações × 4 giros              | Extensões exatas, nenhuma parte fora, nenhuma parte nula                       |
| Pontos de corte de `dimensionCases` (−1 mm, no ponto, +1 mm) | Extensões exatas e medidas guardadas sem mudança (T010)                        |
| Tapete                                                       | Seis faces, inclusive a de baixo (Q13)                                         |
| Barreiras: importar `react`, `three`, `@repo/editor`         | O lint recusa                                                                  |
| Exemplo do README                                            | Executado pelo teste                                                           |

## 005.1 — Extensões de contrato (PR 0)

```sh
pnpm --filter @repo/editor test
pnpm --filter @repo/renderer test
pnpm --filter @repo/editor bench
```

| Cenário                                          | Esperado                                                                                                                                                                                    |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Testes das SPECs 002 a 004                       | Passam sem mudar valor esperado                                                                                                                                                             |
| O1 a O4 por `proposeEdit`                        | Iguais às tabelas; recusas com o `reason` previsto                                                                                                                                          |
| Operação de objeto                               | `project`, `analysis` e `appearance` são as mesmas referências (SC-013)                                                                                                                     |
| Operações da SPEC-004 na casa mobiliada          | `objects` é a mesma referência, resultado igual ao da casa vazia (SC-009)                                                                                                                   |
| Sequências de 100 operações misturadas           | Desfazer tudo e refazer tudo devolvem as casas inicial e final (SC-007)                                                                                                                     |
| Arquivos da versão 1 dos testes da SPEC-004      | Abrem sem objetos, iguais (SC-027)                                                                                                                                                          |
| `furnishedHouse` gravada e lida                  | Texto igual byte a byte; duas ordens de montagem dão o mesmo texto                                                                                                                          |
| Arquivos hostis                                  | Cada um recusado com o motivo previsto (SC-011)                                                                                                                                             |
| Malha posta na cena, convertida de volta         | Cantos iguais aos do O1 com até 1 mm                                                                                                                                                        |
| Triângulos em todos os casos de `dimensionCases` | Até 1.000 por objeto; 200 × o pior caso ≤ 100.000, ou seja, pior caso ≤ 500 (T098)                                                                                                          |
| Parede e objeto com a mesma identidade           | Arquivo aceito; operações, desfazer, refazer, gravar e ler sem confundir os dois (T099)                                                                                                     |
| Objetos das fixtures (SC-021)                    | `frameOf` e `referenceRoomOf` iguais aos do [fixtures.md](contracts/fixtures.md) (T088)                                                                                                     |
| `apps/web`                                       | Sem mudança no PR 0                                                                                                                                                                         |
| `bench`                                          | SPEC-004 sem piora acima de 25%; operações de objeto no R-16; `writeHouse` de `atLimit` p95 até 16 ms; `readHouse` de `atLimit` até 20 ms a mais que a F sem objetos, pela mediana (SC-016) |
| Abertura de `/visualizacao` na `main`            | Medida pelo método da T112, como base do SC-012                                                                                                                                             |

## 005.2 — Inserir e selecionar

```sh
pnpm --filter web exec playwright test e2e/furniture-insert.spec.ts
```

1. Abrir `/visualizacao` com a casa de exemplo. Medir a abertura (até 15 ms acima da base).
2. Selecionar a Sala de estar, "Adicionar objeto", buscar "sofa" (sem acento): aparece o Sofá. Inserir: o sofá aparece na sala, selecionado, foco no painel, anúncio "Sofá inserido na Sala de estar".
3. Sem nada selecionado e fora da visão interna, abrir o catálogo: pede o ambiente, e "Inserir" fica desativado até escolher.
4. Pela lista, achar o sofá em "Sala de estar" e selecioná-lo só pelo teclado. Delete remove; com o foco no campo de busca, Delete não remove (EC-54). Desfazer devolve o mesmo objeto.
5. Recarregar: o sofá continua.
6. **Migração (SC-028)**: gravar uma casa da versão 1 no IndexedDB, abrir, selecionar, mover a câmera, tentar uma operação recusada: o registro fica igual byte a byte. Inserir um objeto: o registro passa a ter `formatVersion: 2`.
7. Conferir os 20 tipos na cena com GPU real, nas três vistas, e o tapete sem tremular (V-08). Registrar capturas.
8. **Tapete** (T100): no piso e elevado, nas vistas superior, 3D e interna: sem buraco visto de baixo, a face de cima sem tremular sobre o piso (`polygonOffset`), e mudar a elevação ou mover sem refazer a geometria nem criar material.
9. **Inserção recusada** (A-09): o catálogo fica aberto, o foco fica no botão do tipo, o motivo aparece e é anunciado, e casa, seleção, histórico e gravação não mudam.
10. Rede e console: nada de objetos, nomes ou posições sai do navegador nem aparece no console (SEC-010).
11. 100 inserções e remoções: contagem de geometrias volta ao início (SC-017); os materiais compartilhados continuam os mesmos, no máximo dois, sem descarte.
12. Objeto em (90.000, 0) pela fixture `outsideRooms`: câmeras iniciais e "ver a casa inteira" iguais às sem ele (SC-026).
13. Três verificações de design no catálogo, na lista e no destaque.

## 005.3 — Editar pelo painel

1. Sofá selecionado: largura 2,4 m, origem "Informada por você". "Restaurar medidas padrão": tudo volta, origem "Padrão do catálogo", um passo.
2. Largura 4,01 m: recusa "A largura do sofá vai de 0,80 a 4,00 m", nada muda.
3. Girar 90° à esquerda, depois giro 370: mostra 10°.
4. "Para a frente" com passo 10 cm, e setas dentro do grupo "Mover": cada passo é um passo do histórico.
5. "Levar para o ambiente…" → Cozinha: só a posição muda.
6. Televisão: elevação 9,281 m é recusada; 9,280 m é aceita.
7. Tapete com altura 0,005 m: aceito, mostrado como 0,005 m.
8. Tempo até o resultado aparecer: até 100 ms na casa de referência (SC-014).

## 005.4 — Arrastar

1. Vista superior: arrastar o objeto selecionado move só ele; a câmera fica parada. Arrastar fora dele move a câmera; o objeto fica parado (SC-003). Mouse, toque emulado com um e dois dedos, roda.
2. Esc durante o arraste: volta à posição anterior, nada no histórico.
3. Soltar no mesmo lugar: nada no histórico (EC-23).
4. Arrastar até além de 100 m: para no envelope.
5. Com `atLimit` (200 objetos), percentil 95 do quadro durante o arraste até 33 ms (SC-015).
6. **V-01**: abrir, inserir, arrastar, gravar, ler e desfazer com 200 objetos, nas condições equivalentes do R-16; registrar em `validation/performance.md`:
   - gravação no navegador sem tarefa acima de 50 ms (SC-016);
   - uma malha por objeto e no máximo dois materiais compartilhados, nenhum por objeto;
   - chamadas de desenho do passe principal (casa + até 1 por objeto), do destaque e das sombras, cada uma à parte;
   - memória separando recursos gráficos retidos, variação da coleta de lixo e retenção legítima do histórico.
7. **Se a V-01 falhar**, os cinco passos do R-16: registrar os resultados de forma reproduzível, identificar as causas, avaliar otimizações proporcionais e medir de novo, propor outro limite com justificativa e pedir nova aprovação do responsável. `MAX_OBJECTS` não muda sem ela, e o PR 2 não é mesclado antes.

## 005.5 — Cor, nome, cópia e arquivos

1. Cor da paleta, código `#123abc`, "Cor padrão do tipo": a forma não é refeita (só o atributo de cor).
2. Renomear para um texto com `<b>`: aparece como texto. Nome vazio: recusa.
3. Duplicar o sofá em 90°: cópia em (x, y + L + 100), nome "Sofá 2".
4. Com 200 objetos, duplicar e inserir são recusados com a explicação; mover e remover continuam.
5. Exportar `furnishedHouse` e importar: igual byte a byte. Importar um arquivo da versão 1: abre sem objetos e grava na versão 2. Importar os arquivos hostis: a casa atual fica.
6. "Voltar ao exemplo original": confirma, sugere exportar, volta sem objetos.

## 005.6 — Convergência

- Medições finais e comparação com a base da 005.1.
- 360 px por toque: catálogo, lista, painel, girar, mover, remover e desfazer sem rolagem lateral (SC-018).
- Firefox e Safari pelo Playwright; teclado nos navegadores reais e Edge, ou pendência registrada (V-11).
- Sessão de 15 minutos com pessoa de fora, ou pendência registrada (SC-022).
- Análise de ameaças em `SECURITY.md` (V-07), rastreabilidade de FR, SEC, NFR e SC, `/speckit-converge` sem achados abertos.
