# ADR-0003: CSP com nonce

- **Identificador**: ADR-0003
- **Status**: Aceito
- **Data**: 2026-12-12

## Contexto

A [SPEC-001](../../specs/001-project-foundation/spec.md) exige uma Content Security Policy restritiva, sem
`unsafe-eval` em produção e sem origens curinga, compatível com o Next.js e com a cena 3D. O Next.js insere
scripts inline no HTML para a hidratação, e uma CSP restritiva os bloqueia se nada os autorizar. As páginas
são de diagnóstico, e ainda não há deploy.

## Problema

Como autorizar os scripts inline do Next.js sem abrir a política a qualquer script injetado?

## Alternativas consideradas

- **CSP estática com `'unsafe-inline'`**: mantém páginas estáticas e cache, mas autoriza também o script de
  um invasor. Contraria o requisito.
- **CSP por hash (SRI do Next.js)**: permite páginas estáticas, mas o recurso é experimental, e a spec veta
  versões experimentais sem aprovação.
- **Sem CSP por enquanto**: adiar sairia mais caro, porque dependências incompatíveis entrariam sem serem
  notadas.

## Decisão

- `apps/web/proxy.ts` gera um nonce aleatório de 128 bits por requisição e envia a CSP com
  `script-src 'self' 'nonce-…' 'strict-dynamic'`.
- O layout raiz chama `await connection()`, o que torna **todas as páginas dinâmicas**.
- Os cabeçalhos que não mudam ficam em `next.config.ts`.
- Cada relaxamento é uma exceção registrada em [SECURITY.md](../../SECURITY.md#exceções-registradas), com
  data de revisão:
  - **EXC-001**: `'unsafe-eval'` e `'unsafe-inline'` em estilos, só em desenvolvimento.
  - **EXC-002**: `style-src-attr 'unsafe-inline'`, por causa dos atributos `style` do Radix.

O contrato completo está em
[security-headers.md](../../specs/001-project-foundation/contracts/security-headers.md).

## Justificativa

- O nonce é o mecanismo estável documentado pelo Next.js, que o aplica sozinho aos scripts que gera.
- Um script injetado não conhece o nonce e não executa.
- Sem deploy e com páginas simples, o custo da renderização dinâmica é desprezível hoje.

## Consequências

- Não há geração estática, ISR nem PPR. Cada acesso ocupa o servidor.
- O HTML **não pode** ficar em cache compartilhado. Um CDN que o guardasse repetiria o nonce.
- A hospedagem precisa executar Node.js por requisição. Exportação estática não serve.
- Scripts inline próprios precisam receber o nonce, e bibliotecas que usam `eval` não funcionam. O Zod, por
  exemplo, roda com `jitless`.
- O teste E2E confere a política exata e reprova qualquer violação.

## Riscos

- **Custo em páginas públicas de alto tráfego**, como uma landing page. Reavaliar a CSP por hash quando ela
  for estável, ou separar essas páginas.
- **Nonce em cache por engano**: conferir a configuração no primeiro deploy.
- **Prefetches sem CSP**: o `proxy.ts` os ignora, como recomenda o guia do Next.js. Os demais cabeçalhos
  continuam presentes.
- **EXC-002**: uma injeção de HTML poderia alterar a aparência da página, mas não executar script.
