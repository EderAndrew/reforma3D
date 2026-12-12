# Validação da entrega — SPEC-001

Data: 2026-12-12 · Branch: `001-project-foundation` · PR:
[#1](https://github.com/EderAndrew/reforma3D/pull/1) · macOS (Darwin 27.2.0, arm64, Apple M4) ·
Node 26.15.0 · pnpm 11.29.1

Consolida a execução da [quickstart](../quickstart.md) (FR-124). Os detalhes estão nos arquivos de cada
história.

## Índice de evidências

| Arquivo                                  | Conteúdo                                                     |
| ---------------------------------------- | ------------------------------------------------------------ |
| [install.md](install.md)                 | Instalação e compatibilidade das dependências                |
| [us1-environment.md](us1-environment.md) | Versões incompatíveis, instalações reproduzíveis             |
| [us2-web.md](us2-web.md)                 | Página, 404, telas de erro, design                           |
| [us3-scene.md](us3-scene.md)             | Cena 3D, gravações no Chrome e no Firefox, quadros e memória |
| [us4-state.md](us4-state.md)             | Schema e estado                                              |
| [us5-fallback.md](us5-fallback.md)       | Sem WebGL, erro na cena, perda de contexto                   |
| [us7-security.md](us7-security.md)       | CSP, cabeçalhos, vulnerabilidades, licenças, segredos        |
| [quality-gates.md](quality-gates.md)     | Workflow da CI e prova de falha das 6 verificações           |
| [convergence.md](convergence.md)         | Fases 11 e 12: correções após o `/speckit-converge`          |
| [ci.md](ci.md)                           | Execuções no GitHub e proteção da `main`                     |

## Comandos executados

Comando único de `contracts/commands.md`, na árvore final da fase 12:

```sh
pnpm format:check && pnpm lint && pnpm check-types && pnpm test && pnpm build && pnpm test:e2e && pnpm run audit && pnpm licenses:check
```

Código de saída **0**: formatação, lint e tipos sem avisos, 69 testes unitários, build com `/` e
`/_not-found` dinâmicas, **38** testes E2E, nenhuma vulnerabilidade conhecida, 343 pacotes com licença
permitida e 5 sinalizados. `gitleaks git` local, na fase 10: nenhum vazamento.

## Quickstart

| Etapa                  | Resultado | Observação                                                                                          |
| ---------------------- | --------- | --------------------------------------------------------------------------------------------------- |
| V1 Ambiente            | Passou    | Clone novo: Node 24 recusado, Node 26 instala, lockfile intacto, `pnpm dev` responde 200 sem `.env` |
| V2 Qualidade           | Passou    | Comando acima. Prova de falha 6 de 6 em `quality-gates.md`                                          |
| V3 Página e interface  | Passou    | E2E e conferência no Chrome. Erro controlado registrado em `us2-web.md`                             |
| V4 Cena 3D             | Passou    | Gravações da US3, mais nova conferência **com a CSP ativa** (abaixo)                                |
| V5 Sem suporte gráfico | Passou    | E2E nesta fase. Conferência manual em `us5-fallback.md`                                             |
| V6 Estado e schemas    | Passou    | 69 testes                                                                                           |
| V7 Segurança           | Passou    | Cabeçalhos iguais ao contrato, sem `X-Powered-By`                                                   |
| V8 CI                  | Passou    | `ci.md`. A execução sobre os commits desta fase aparece no PR #1                                    |
| V9 Escopo (SC-015)     | Passou    | Abaixo                                                                                              |

### Cena com a CSP ativa

As gravações da US3 são anteriores à CSP, e os testes automatizados usam só o Chromium. Por isso a cena foi
conferida de novo, em navegadores visíveis e com GPU, contra o build de produção:

| Navegador                              | Violações de CSP | Erros de console | Outras origens | Cor, órbita e restauração |
| -------------------------------------- | ---------------- | ---------------- | -------------- | ------------------------- |
| Chrome 157 (`polish-chrome-csp.png`)   | 0                | 0                | 0              | Funcionam                 |
| Firefox 162 (`polish-firefox-csp.png`) | 0                | 0                | 0              | Funcionam                 |

Avisos de terceiros: `THREE.Clock` obsoleto (do R3F) nos dois. No Firefox, também o contexto descartado de
propósito pela detecção de WebGL 2 e um aviso do navegador sobre o filtro do mapa de sombra. Nenhum afeta a
página.

### Escopo (SC-015)

Busca no código versionado: só existem `apps/web` e `packages/config`. Não há `apps/docs`, `packages/ui`,
rotas de API, `"use server"`, IndexedDB, GLTF/GLB, chamadas de IA, cookies, paredes ou móveis, Docker nem
deploy. Nenhum diretório vazio.

## Correções feitas nesta fase

- **Contraste no hover**: o botão primário usava `bg-primary/90`, com **4,01:1** para o texto branco, abaixo
  do mínimo de 4,5:1. O design define `#41645c` para o hover, e agora ele é usado (6,56:1). O teste E2E novo
  falhou antes e passa depois. A variante `link` passou a usar `--primary-text`, como manda a regra 1 de
  `docs/design/README.md`.
- **Aviso do Node no lint da raiz**: faltava `"type": "module"` no `package.json` da raiz.

### Design (CLAUDE.md: as três verificações)

- **Chrome DevTools MCP**: página 404 com o botão em hover. Lighthouse (snapshot) com **100** em
  acessibilidade, boas práticas, SEO e Agentic Browsing. Rede só de `localhost:3000`, com a fonte woff2 local.
  No console, só o 404 esperado do próprio documento. Captura: `polish-404-hover.png`.
- **`modern-web-guidance`** (guia `color`): texto com no mínimo 4,5:1 e estados de controle com 3:1.
  Atendido, e o hover agora é coberto por teste.
- **`gemini-frontend-design`**: revisão restrita à cor de hover. Usa um token existente, transição com
  propriedade explícita (`transition-colors`) e um único botão na tela.

## Critérios de sucesso

| Critério        | Situação     | Evidência                                                                                    |
| --------------- | ------------ | -------------------------------------------------------------------------------------------- |
| SC-001          | **Pendente** | Precisa de alguém que não conheça o projeto. O roteiro do README funciona (V1)               |
| SC-002          | Atendido     | `us1-environment.md`, `ci.md` (`--frozen-lockfile`)                                          |
| SC-003          | Atendido     | Comandos acima e `ci.md`                                                                     |
| SC-004          | Atendido     | `quality-gates.md`                                                                           |
| SC-005          | Atendido     | `us3-scene.md`, E2E                                                                          |
| SC-006          | Atendido     | Só a partir da T083. Antes, a câmera não voltava ao enquadramento inicial (`convergence.md`) |
| SC-007          | Atendido     | `us5-fallback.md`, E2E                                                                       |
| SC-008 e SC-009 | Atendido     | E2E (fixture e axe)                                                                          |
| SC-010 e SC-011 | Atendido     | `us3-scene.md`, E2E                                                                          |
| SC-012 e SC-013 | Atendido     | E2E, tabela da CSP acima. SC-013 só ficou completo na T076 (`convergence.md`)                |
| SC-014          | Atendido     | `us7-security.md`, `ci.md`                                                                   |
| SC-015          | Atendido     | V9                                                                                           |

## Pendências

- **SC-001**: pedir a alguém de fora que siga só o README, do clone à página aberta, em até 15 minutos.
- **Edge** (FR-073): alvo declarado, ainda **não conferido**. O README informa isso. O Safari foi aprovado
  pelo responsável na T078 (`convergence.md`).
