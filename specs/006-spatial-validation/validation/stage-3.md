# Validação: etapa 006.3 (PR 4)

Phase 12 (T074 a T083), em 2026-12-25. O responsável autorizou o PR 4 e o merge quando a CI passar. A data da sessão foi
perguntada (G-15) e ainda não tem resposta: a sessão fica pendente e não bloqueia as próximas fases.
O PR 79 entrou na `main` em 2026-12-25, com a CI verde (`quality`, `e2e` e `security`), no commit `4d72b1d`.

- **Portões**: formatação, lint, tipos, testes de unidade, build, licenças e auditoria passam.
- **E2E completa** (Chromium, local): 391 de 391, em 9,6 min. Depois dela, `spatial-highlight.spec.ts` ganhou dois testes, e
  só esse arquivo rodou de novo: 9 de 9. Nenhum código do produto mudou entre as duas rodadas.
- **Ordem do trabalho**: `relations.test.ts` foi visto falhando, por falta do módulo. O teste da geometria do traço foi
  escrito junto com o código, e o E2E, depois da tela.
- **Teste antigo alterado**: `spatial-results.spec.ts` exigia a cena idêntica com um resultado aberto. Agora o traço aparece,
  e o teste confere que, ao fechar, a imagem volta a ser a mesma: a câmera não se moveu.
- **Diferença do plano**: o traço foi ligado em `scene/house-canvas.tsx`, ao lado do destaque da seleção, e não em
  `house-model.tsx` (T080). Assim abrir um resultado não redesenha o modelo da casa.
- **Um resultado aberto por vez**: vale para a lista e o painel juntos. Abrir num lugar fecha no outro.
- **Só em teste de unidade**: a troca do traço para a marca no piso, com a parede oculta (FR-153).
- **Design**: [design-pr4.md](./design-pr4.md). **Desempenho do traço**: [performance.md](./performance.md).
- **Sessão com pessoa de fora**: roteiro em [session.md](./session.md), sem data.
