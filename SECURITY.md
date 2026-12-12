# Segurança

Estado da segurança do Reforma3D na etapa de fundação
([SPEC-001](specs/001-project-foundation/spec.md)). Este documento descreve os controles que existem
hoje e os riscos conhecidos. Ele **não declara conformidade** com OWASP, LGPD ou qualquer outra norma.

## Como reportar uma vulnerabilidade

Use o **reporte privado de vulnerabilidades do GitHub**: na página do repositório, abra a aba
**Security** e escolha **Report a vulnerability**. Não abra issue, discussão nem pull request público
com detalhes da falha.

Inclua o que for possível: versão ou commit, passos para reproduzir, impacto esperado e uma prova de
conceito sem dados de terceiros.

## Superfície de ataque atual

- Uma aplicação Next.js com a página de diagnóstico (`/`), a página 404 e as páginas de erro.
- Assets estáticos servidos pela própria origem (JavaScript, CSS, fonte Inter, ícone).
- A cadeia de suprimentos: dependências npm, ferramentas de build e ações da CI.

Não há API, Route Handler, Server Action, banco de dados, autenticação, upload nem persistência. A
aplicação não coleta dados pessoais, não usa cookies nem analytics e não faz requisições a terceiros
(SEC-050). Não há deploy nesta etapa.

## Fronteiras de confiança

| Fronteira                       | O que a atravessa                           | Tratamento                                                                    |
| ------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------- |
| Navegador → servidor Next.js    | URL e cabeçalhos da requisição              | Nenhum valor é usado em lógica. `proxy.ts` sobrescreve `x-nonce` e a CSP      |
| Controles da página → store     | Cor, visibilidade e interação               | Tratados como `unknown` e validados com Zod antes de alterar o estado         |
| Registro npm → máquina de build | Código de dependências                      | Lockfile com integridade, versões exatas, auditoria e conferência de licenças |
| Pull request → CI               | Código de terceiros, inclusive de forks     | Evento `pull_request`, token somente leitura e nenhum segredo no workflow     |
| Ambiente → build                | Variáveis de ambiente (nenhuma em uso hoje) | Declaração obrigatória no `turbo.json`. Prefixo público documentado           |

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

| Controle                   | Motivo                                                       |
| -------------------------- | ------------------------------------------------------------ |
| CORS                       | Não há API. Nenhuma resposta libera leitura por outra origem |
| CSRF                       | Nenhuma rota altera estado no servidor                       |
| Segurança de cookies       | A aplicação não cria cookies                                 |
| Autenticação e autorização | Não há contas, sessões nem recursos privados                 |
| Validação de uploads       | Não há envio de arquivos                                     |
| Rate limiting e API        | Não há endpoints de aplicação nem deploy                     |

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

| id      | controle                                                                                           | escopo                                                            | justificativa                                                                                                       | impacto                                                                                                | tratamento                                                                                                                          | revisão    |
| ------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| EXC-001 | CSP: `'unsafe-eval'` em `script-src` e `'unsafe-inline'` em `style-src`                            | Somente `NODE_ENV=development` (`next dev`), todas as rotas       | O React usa `eval` para depuração em dev, e o HMR injeta estilos                                                    | Baixo: servidor local, sem dados. O teste E2E garante que não chega à produção                         | Remover quando Next e React dispensarem os dois em dev                                                                              | 2027-06-11 |
| EXC-002 | CSP: `style-src-attr 'unsafe-inline'`                                                              | Todos os ambientes e rotas                                        | O Radix (RadioGroup e Switch) emite atributos `style` no HTML do servidor, e nonce não se aplica a atributos        | Baixo: permite só atributos `style`. Scripts e elementos `<style>` continuam exigindo nonce            | Remover quando o Radix deixar de emitir `style` no servidor ou os componentes mudarem                                               | 2027-06-11 |
| EXC-003 | Cadeia de suprimentos: espera de 24 h do pnpm (`minimumReleaseAge`) após a publicação de um pacote | `eslint@10.17.0` e `eslint-scope@9.1.3`, em `pnpm-workspace.yaml` | Versões fixadas no dia em que foram publicadas (2026-12-11). Sem a exceção, `pnpm install` falha até o prazo vencer | Baixo: ferramentas só de desenvolvimento, com integridade no lockfile e sem alerta no `pnpm run audit` | Remover as entradas depois de 2026-12-12 às 19:41 UTC, quando a espera se completa, e conferir com `pnpm install --frozen-lockfile` | 2026-12-13 |

As exceções também são revistas em qualquer spec que altere a CSP.
