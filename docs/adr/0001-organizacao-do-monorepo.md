# ADR-0001: Organização do monorepo

- **Identificador**: ADR-0001
- **Status**: Aceito
- **Data**: 2026-12-12

## Contexto

O repositório nasceu do template `create-turbo`, com duas aplicações (`web` e `docs`) e três pacotes
(`ui`, `eslint-config` e `typescript-config`), TypeScript 7 e um parser Babel no ESLint. A
[SPEC-001](../../specs/001-project-foundation/spec.md) pede uma única aplicação, só aceita pacotes com
responsabilidade concreta e exige lint que detecte `any` e supressões sem justificativa. A equipe tem uma
pessoa.

## Problema

Quais aplicações e pacotes manter, e em quais versões de Node.js, pnpm e TypeScript apoiar a fundação, de
modo que ela seja simples hoje e possa crescer sem reorganização?

## Alternativas consideradas

- **Manter a estrutura do template**: `docs` e `ui` não têm responsabilidade, e os dois pacotes de
  configuração dividem uma só.
- **Configuração direto em `apps/web` e na raiz, sem pacote**: duplica regras, porque a raiz também tem
  código (`scripts/`).
- **Criar já `domain`, `geometry` e `renderer`**: pacotes vazios para funcionalidades futuras, proibidos
  pela spec.
- **TypeScript 7 com parser Babel**: perde as regras baseadas em tipos, como a que proíbe `any`.
- **TypeScript 7 no `tsc` e 6 no ESLint**: duas fontes de verdade para os mesmos tipos.
- **Node.js 24, ou 24 e 26**: a linha 24 já está em manutenção, e duas linhas exigiriam uma matriz na CI.
- **pnpm 12**: a migração pode mudar lockfile e configuração, e a compatibilidade com o Turborepo
  instalado não foi verificada.

## Decisão

- Uma aplicação, `apps/web`. `apps/docs` e `packages/ui` foram removidos, e os componentes do shadcn/ui
  ficam em `apps/web/components/ui`.
- Um pacote, `packages/config` (`@repo/config`), que reúne `tsconfig` e ESLint.
- TypeScript **6.0.3**, Node.js **26** (`>=26 <27`) e pnpm **11.29.1**, com versões exatas nos manifestos e
  `engineStrict`.

## Justificativa

- Cada item que existe tem uso hoje. Um segundo consumidor de componentes justificará extrair
  `packages/ui`.
- O pacote de configuração garante as mesmas regras na raiz, no app e em pacotes futuros.
- O `typescript-eslint` 8.75 só aceita TypeScript abaixo de 6.1. O TypeScript 6 viabiliza o lint com tipos
  sem silenciar conflito de dependência.
- O Node.js 26 é a linha Active LTS. Uma única linha é testada na CI, então não se promete o que não se
  verifica.

## Consequências

- Há menos configuração para manter, e o app pode ser entendido sem navegar por pacotes.
- Com outra versão do Node.js, a instalação falha logo no início, com a faixa esperada na mensagem.
- Extrair um pacote no futuro exigirá mover arquivos e ajustar imports.
- As atualizações de TypeScript e pnpm ficam condicionadas a uma reavaliação explícita.

## Riscos

- **Ficar para trás no TypeScript**: reavaliar quando o `typescript-eslint` aceitar a versão 7.
- **Ficar para trás no pnpm**: avaliar a versão 12 em uma spec de manutenção.
- **`apps/web` acumular responsabilidades**: a direção única de imports, descrita em
  [architecture.md](../architecture.md#fluxo-de-imports), é convenção e depende de revisão.
- **Fim do suporte ao Node.js 26 em 2029-04-30**: planejar a próxima linha LTS antes disso.
