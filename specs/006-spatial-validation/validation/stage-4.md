# Validação: etapa 006.4 (PR 5)

Etapa em andamento. Este registro cobre só a Phase 13 (T084 a T087), em 2026-12-25. O responsável autorizou um PR só com
esta fase, antes do resto da etapa, e o merge quando a CI passar.

## Phase 13: distâncias em volta do móvel (US-006)

- **Portões**: formatação, lint, tipos, testes de unidade, build, licenças e auditoria passam.
- **Fixtures**: os quatro valores da tabela "Distâncias" (1450, 3750, 1900 e 2000) conferem, sem mudar valor esperado.
- **E2E nova** (Chromium, local): `spatial-distances.spec.ts`, 5 de 5.
- **E2E completa** (Chromium, local): **não passou inteira numa só rodada**. Na primeira, 389 de 398, com a carga da
  máquina perto de 28. Na segunda, com o navegador reinstalado, 395 de 398, em 12,5 min. As três que faltaram estouraram o
  tempo nas duas rodadas, e passaram com um teste por vez, no mesmo código.
- **Comparação com a `main`** dessas três, com três testes em paralelo, alternando `main` e esta versão, duas vezes cada:

  | Teste                                                                       | Limite | `main`         | Esta versão    |
  | --------------------------------------------------------------------------- | ------ | -------------- | -------------- |
  | Traço durante o arraste (`spatial-highlight.spec.ts`)                       | 30 s   | falha nas duas | falha nas duas |
  | 100 inserções e remoções (`visualization-lifecycle.spec.ts`), os dois modos | 4 min  | 3,4 a 3,5 min  | 3,5 a 3,6 min  |

  A falha do traço já acontece na `main`, nesta máquina. As 100 inserções passam nas duas versões, perto do limite, e só
  estouram na suíte completa, que não foi rodada na `main`. A diferença de cerca de 0,1 min é pequena demais para afirmar,
  com duas rodadas. A suíte precisa passar inteira no encerramento da etapa (T099).

- **Ordem do trabalho**: `distances.test.ts` foi escrito antes do código, mas não foi visto falhando.
- **Limite da casa**: sem ambientes, ou com um ambiente ou parede que não pôde ser lido, não há corte pelo limite da casa.
- **Conferência incompleta**: a seção avisa que pode faltar um obstáculo.

## Design

- **`gemini-frontend-design`**: conferido pela lista da skill, sem redesenho. Uma fonte, corpo de 14 px, sem cartão dentro
  de cartão, e o mesmo padrão de seção recolhida do painel de medidas.
- **`modern-web-guidance`**: feita a busca, sem ler os guias completos. `<details>` nativo e lista `<dl>` com termo e valor.
  Como o conteúdo só é calculado ao abrir (R-09), a busca do navegador não o acha com a seção fechada.
- **Chrome DevTools**, no build de produção: em 1440 px e em 500 px (o mínimo da janela; 390 px não foi conferido), sem
  rolagem horizontal, com nome comprido e foco visível. Lighthouse 100 (35 de 35). No console, só o aviso já conhecido do
  `THREE.Clock`. Nenhuma requisição a outra origem nem com erro.
