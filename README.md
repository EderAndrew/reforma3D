# Reforma3D

O Reforma3D (NativCode) é uma aplicação web para quem vai reformar a casa sem ser especialista.
A ideia é transformar a planta do imóvel num modelo 3D interativo, testar acabamentos e móveis,
conferir medidas e estimar o custo dos materiais. O custo de mão de obra fica de fora.

## O que já existe

- **Editor residencial** em `/visualizacao` ([SPEC-004](specs/004-interactive-residential-editor/spec.md)): a casa de
  exemplo em visão 3D, vista superior e visão interna, com seleção pela cena e por uma lista. Edita altura, espessura,
  vãos, nomes e cotas, move paredes com prévia, pinta paredes e pisos, e desfaz e refaz até 100 passos. A casa fica no
  IndexedDB do navegador, e dá para exportar e abrir um arquivo `.json`. Nada sai da máquina. Não há contas, nem envio
  de planta, nem custo: o resultado é uma casa revisada, e não um projeto de obra.
- **Visualização 3D de uma casa** ([SPEC-003](specs/003-procedural-3d-rendering/spec.md)): a cena que o editor usa, com
  as áreas e a situação das medidas em texto. Só abre casas fictícias do repositório.
- **Geometry Core** ([SPEC-002](specs/002-geometry-core/spec.md)): mede e valida a planta. É a única fonte das medidas.
- **Fundação** ([SPEC-001](specs/001-project-foundation/spec.md)): a aplicação Next.js, o pipeline de qualidade e os controles de
  segurança. A página inicial ainda é uma **página de diagnóstico**, temporária, que comprova que a stack está integrada.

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

Abra <http://localhost:3000/visualizacao> para ver a casa, ou <http://localhost:3000> para o diagnóstico. Não é preciso nenhum arquivo `.env`.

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

## Testes

```sh
pnpm test        # unitários: medidas, geração da cena e estado, sem navegador
pnpm test:e2e    # end-to-end no Chromium, contra o build de produção
```

Antes da primeira execução dos testes end-to-end, baixe o navegador do Playwright:

```sh
pnpm --filter web exec playwright install chromium
```

No Linux, acrescente `--with-deps` para instalar também as bibliotecas do sistema. Os testes usam a porta 3000. Se já houver um servidor nela, ele é reaproveitado, então encerre o `pnpm dev` antes. O relatório
fica em `apps/web/playwright-report/`.

Os testes end-to-end também conferem acessibilidade (axe), cabeçalhos de segurança, erros de console e
requisições a outras origens. Eles usam WebGL por software: provam o comportamento da cena, não a
aparência. Mudança visual no 3D precisa de conferência em um navegador com GPU.

## Verificações de qualidade

Para rodar tudo o que a CI roda, exceto a varredura de segredos:

```sh
pnpm format:check && pnpm lint && pnpm check-types && pnpm test && pnpm build && pnpm test:e2e && pnpm run audit && pnpm licenses:check
```

A [CI](.github/workflows/ci.yml) executa três jobs em cada pull request: `quality`, `e2e` e `security`. Os
três precisam passar para o merge na `main`.

A varredura de segredos (gitleaks) roda na CI. Localmente ela é opcional e exige Docker:

```sh
docker run --rm -v "$PWD:/repo:ro" ghcr.io/gitleaks/gitleaks:v8.30.1 git --redact /repo
```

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
  web/                 aplicação Next.js (editor da casa em /visualizacao e diagnóstico)
    app/               rotas do App Router, estilos globais, fonte Inter
    components/        shadcn/ui, logo, carga da cena 3D e telas de erro
    features/          funcionalidades: `house-viewer` e o diagnóstico temporário
    lib/               utilitários (cn)
    e2e/               testes Playwright
packages/
  config/              @repo/config: tsconfigs e configs do ESLint compartilhados
  editor/              @repo/editor: alterações, histórico, aparência e formato do arquivo da casa
  geometry/            @repo/geometry: medidas e validação da planta
  renderer/            @repo/renderer: do projeto validado aos dados da cena 3D
scripts/               verificações da raiz (licenças)
docs/
  architecture.md      organização, fronteiras, imports e convenções de código
  design-system.md     guia de uso do tema
  design/              referências e tokens do design Reforma3D (Figma)
  adr/                 decisões de arquitetura
specs/                 especificações, planos, tarefas e evidências (Spec Kit)
.specify/              constituição e templates do Spec Kit
```

O uso de cada pacote está no README dele: [geometria](packages/geometry/README.md), [renderer](packages/renderer/README.md) e [editor](packages/editor/README.md). Um pacote
novo só é criado quando uma spec traz a primeira necessidade concreta.

## Documentação

- [Arquitetura e convenções de código](docs/architecture.md)
- [Design system](docs/design-system.md)
- [Decisões de arquitetura](docs/adr/)
- [Segurança](SECURITY.md)

## Como contribuir

1. **Comece por uma spec.** Nenhuma funcionalidade relevante é implementada sem ela. O fluxo do Spec Kit é:
   constituição → specify → clarify (se preciso) → plan → tasks → analyze → implement → validação. Os
   artefatos ficam em `specs/NNN-nome-curto/`.
2. **Crie uma branch** ligada à spec, como `001-project-foundation`. A `main` só recebe mudanças por pull
   request.
3. **Use [Conventional Commits](https://www.conventionalcommits.org/pt-br/)**: `feat`, `fix`, `docs`, `test`,
   `build`, `chore`. Exemplo: `feat(us4): add diagnostic store`. Prefira mudanças pequenas.
4. **Registre decisões de arquitetura** em `docs/adr/`, com a próxima numeração.
5. **Rode as verificações** antes de abrir o pull request. Não desative teste nem regra para conseguir
   aprovação. Toda supressão de lint precisa de justificativa.
6. **Justifique dependências novas** no plano da spec.

## Navegadores suportados

A cena 3D exige **WebGL 2**. O alvo são navegadores de desktop:

| Navegador | Versões            | Cena 3D, com GPU, em 2026-12-13 | Editor (`/visualizacao`), em 2026-12-17                                                                    |
| --------- | ------------------ | ------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Chrome    | 2 últimas estáveis | Verificado na 157               | Verificado na 159, e Chromium também na CI (262 testes E2E)                                                |
| Firefox   | 2 últimas estáveis | Verificado na 162               | Fluxo verificado na 162.0.1. **O teclado não foi verificado**: 21 testes E2E reprovam, por motivos citados |
| Safari    | 17 ou mais recente | Verificado na 27.2              | Fluxo verificado na 27.2. **O teclado e a liberação dos contextos WebGL não foram verificados**            |
| Edge      | 2 últimas estáveis | **Não verificado**: sem acesso  | **Não verificado**: sem acesso. Usa o mesmo motor do Chrome, e isso não é evidência                        |

Só a versão indicada foi conferida, em macOS. O "fluxo" é abrir, selecionar, editar, desfazer, pintar, gravar, exportar,
importar e recarregar, em um navegador comum, com gestos simulados. O que foi feito em cada um, e o que não foi, está na
[evidência do editor](specs/004-interactive-residential-editor/validation/browsers.md) e na
[da cena](specs/003-procedural-3d-rendering/validation/browsers.md).

Sem WebGL 2, uma mensagem substitui a cena e os controles continuam funcionando. Em telas pequenas a página
é legível e utilizável, mas não é otimizada. Outros navegadores podem funcionar, sem garantia.

## Limitações conhecidas

- **TypeScript 6, não 7**: o `typescript-eslint` ainda não aceita a versão 7.
- **pnpm 11, não 12**: a migração ainda não foi avaliada.
- **React abaixo da 19.4**: limite do React Three Fiber 9. Atualize os dois juntos.
- **Acessibilidade da cena 3D**: o canvas não é descrito em detalhe para leitores de tela. Em `/visualizacao`, todo
  movimento da câmera tem botão, e as informações da casa estão em texto. Na página de diagnóstico, girar e
  aproximar ainda exige mouse ou toque. Nenhum leitor de tela real foi usado até agora.
- **Casas muito grandes**: a geração é síncrona, e uma planta com 1.000 junções para a página por cerca de 0,5 s.
- **Validação gráfica manual**: a CI não tem GPU e não prova a aparência da cena.
- **Páginas sempre dinâmicas**: consequência da CSP com nonce. O HTML não pode ficar em cache compartilhado.

## Segurança

- Encontrou uma vulnerabilidade? Use o reporte privado do GitHub, como descreve o
  [SECURITY.md](SECURITY.md). Não abra issue pública.
- Nunca versione segredos. Se um vazar, **revogue e troque** antes de qualquer outra coisa.
- Não relaxe a CSP sem registrar uma exceção em `SECURITY.md`.
- Plantas de imóveis são dados privados. Não use plantas reais em testes, issues ou exemplos.
