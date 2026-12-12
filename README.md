# Reforma3D

O Reforma3D (NativCode) é uma aplicação web para quem vai reformar a casa sem ser especialista.
A ideia é transformar a planta do imóvel num modelo 3D interativo, testar acabamentos e móveis,
conferir medidas e estimar o custo dos materiais. O custo de mão de obra fica de fora.

## Objetivo da fundação

Este repositório está na etapa de **fundação** ([SPEC-001](specs/001-project-foundation/spec.md)).
Ainda não há funcionalidade de produto. A entrega é uma base reproduzível, segura e testável: uma
aplicação Next.js cuja página inicial é uma **página de diagnóstico**, que comprova que a stack
(tipagem, estilos, componentes, estado, cena 3D) está integrada, mais o pipeline de qualidade e os
controles de segurança. O código de diagnóstico é temporário e não é domínio do produto.

O trabalho segue o fluxo Spec Kit. A [constituição](.specify/memory/constitution.md) do projeto
prevalece sobre specs, planos e tarefas.

## Stack

| Área      | Tecnologia                                                              |
| --------- | ----------------------------------------------------------------------- |
| Runtime   | Node.js 26 LTS, pnpm 11.29.1                                            |
| Monorepo  | pnpm workspaces + Turborepo                                             |
| Linguagem | TypeScript 6.0.3 (`strict`, `noUncheckedIndexedAccess`)                 |
| Web       | Next.js 16 (App Router), React 19                                       |
| 3D        | Three.js, React Three Fiber, Drei                                       |
| Estado    | Zustand, com schemas Zod                                                |
| Interface | Tailwind CSS 4, shadcn/ui (Radix), lucide-react, fonte Inter (local)    |
| Qualidade | ESLint (typescript-eslint com tipos), Prettier                          |
| Testes    | Vitest (unitários), Playwright + axe-core (end-to-end e acessibilidade) |

As versões exatas e o motivo de cada dependência estão no
[plan.md](specs/001-project-foundation/plan.md#justificativa-de-dependências-diretas-fr-004-sec-031-sec-033).

## Requisitos

- **Node.js 26** (faixa aceita: `>=26 <27`). A versão está em `.nvmrc`.
- **pnpm**: qualquer instalação do pnpm 10+ ou o Corepack serve. Dentro do repositório o pnpm adota
  sozinho a versão fixada em `packageManager` (`pnpm@11.29.1`).
- Git.

Não é preciso banco de dados, contêiner, serviço externo nem credencial.

Com outra versão do Node, `pnpm install` para logo no início com `ERR_PNPM_UNSUPPORTED_ENGINE` e a
mensagem `Expected version: >=26 <27`. Nesse caso, ative o Node 26 e repita.

## Instalação

```sh
git clone <url-do-repositório> reforma3D
cd reforma3D
nvm install   # ou: nvm use (lê o .nvmrc). Com fnm: fnm use
pnpm install
```

A instalação não deve alterar o `pnpm-lock.yaml`. A CI usa `pnpm install --frozen-lockfile`, que
falha se o lockfile estiver desatualizado.

## Execução local

```sh
pnpm dev
```

Abra <http://localhost:3000>. Não é preciso nenhum arquivo `.env`.

Para rodar o build de produção localmente:

```sh
pnpm build
pnpm start   # http://localhost:3000
```

## Comandos

Todos rodam na raiz com `pnpm <script>` e saem com código diferente de zero em qualquer falha.
Avisos de lint também são falhas. Só `format` altera arquivos. Contrato completo em
[contracts/commands.md](specs/001-project-foundation/contracts/commands.md).

| Script           | O que faz                                                                  |
| ---------------- | -------------------------------------------------------------------------- |
| `dev`            | Servidor de desenvolvimento do `apps/web` na porta 3000                    |
| `build`          | Build de produção (`next build`)                                           |
| `start`          | Serve o build de produção na porta 3000                                    |
| `lint`           | ESLint com `--max-warnings 0` em cada workspace e nos scripts da raiz      |
| `check-types`    | `next typegen && tsc --noEmit` no app e `tsc --noEmit` no pacote de config |
| `format`         | Formata o repositório com o Prettier                                       |
| `format:check`   | Confere a formatação sem alterar arquivos                                  |
| `test`           | Testes unitários (Vitest, ambiente Node, sem navegador)                    |
| `test:e2e`       | Testes end-to-end (Playwright): faz o build e sobe `next start` sozinho    |
| `audit`          | `pnpm audit --audit-level high`                                            |
| `licenses:check` | Confere as licenças das dependências (`scripts/check-licenses.mjs`)        |

> Use `pnpm run audit`, com `run`. `pnpm audit` chama o comando nativo do pnpm, que ignora o script da
> raiz e reprova em qualquer severidade.

Para rodar uma tarefa num único workspace: `pnpm exec turbo <tarefa> --filter=web`.

## Variáveis de ambiente

Hoje a aplicação **não usa nenhuma variável de ambiente**. O arquivo
[`apps/web/.env.example`](apps/web/.env.example) documenta as regras para quando surgir a primeira:

- **Públicas**: nomes com prefixo `NEXT_PUBLIC_`.
- **Privadas**: qualquer outro nome. Ficam só no servidor e no build.

> ⚠️ Variáveis `NEXT_PUBLIC_*` são **embutidas no JavaScript enviado ao navegador**. Qualquer
> visitante consegue ler o valor. Nunca use esse prefixo para segredos, chaves de API ou
> credenciais.

Para criar valores locais, copie o exemplo para `apps/web/.env.local`. Os arquivos `.env*` são
ignorados pelo git, exceto o `.env.example`, que nunca deve conter um valor real. Toda variável nova
precisa ser documentada no `.env.example` e declarada no `turbo.json`. O lint reprova variáveis não
declaradas.

## Estrutura do monorepo

```text
apps/
  web/                 aplicação Next.js (página de diagnóstico)
    app/               rotas do App Router, estilos globais, fonte Inter
    components/ui/     componentes shadcn/ui
    lib/               utilitários (cn)
    e2e/               testes Playwright
packages/
  config/              @repo/config: tsconfigs e configs do ESLint compartilhados
docs/
  design/              referências e tokens do design Reforma3D (Figma)
specs/                 especificações, planos, tarefas e evidências (Spec Kit)
.specify/              constituição e templates do Spec Kit
```

Pacotes de domínio, geometria ou renderização ainda não existem. Eles só serão criados quando uma
spec trouxer a primeira necessidade concreta.
