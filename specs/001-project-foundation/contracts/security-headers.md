# Contrato — Cabeçalhos de segurança HTTP

Verificado por teste E2E automatizado contra `next start` (SEC-004, SC-013). Vale para **toda
resposta de documento HTML** (páginas, incluindo 404 e erro). Decisões e alternativas: research R-09
e ADR-0003.

## Produção (`NODE_ENV=production`)

| Cabeçalho                    | Valor exato / regra                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------- |
| `Content-Security-Policy`    | ver abaixo. **Um nonce novo por resposta**: duas requisições seguidas têm nonces diferentes |
| `X-Content-Type-Options`     | `nosniff`                                                                                   |
| `Referrer-Policy`            | `no-referrer`                                                                               |
| `Permissions-Policy`         | `camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()`          |
| `X-Frame-Options`            | `DENY` (complemento legado de `frame-ancestors`)                                            |
| `Cross-Origin-Opener-Policy` | `same-origin`                                                                               |
| `Strict-Transport-Security`  | `max-age=63072000; includeSubDomains` (só em produção, SEC-002)                             |
| `X-Powered-By`               | **ausente** (`poweredByHeader: false`)                                                      |

### CSP de produção

```text
default-src 'self';
script-src 'self' 'nonce-{NONCE}' 'strict-dynamic';
style-src 'self' 'nonce-{NONCE}';
style-src-attr 'unsafe-inline';
img-src 'self' data:;
font-src 'self';
connect-src 'self';
object-src 'none';
base-uri 'self';
form-action 'self';
frame-ancestors 'none'
```

`style-src-attr 'unsafe-inline'` é a exceção EXC-002 (atributos `style` do Radix no HTML do servidor).

Asserções do teste:

- Não contém `unsafe-eval`, `unsafe-inline` (exceto com EXC-002 registrada, restrita a
  `style-src-attr`), `*`, `http:`, `https:` nem `data:` fora de `img-src`.
- `{NONCE}` tem ≥ 128 bits de entropia em base64 e é diferente entre requisições.
- Zero eventos `securitypolicyviolation` durante os cenários E2E, **com a cena 3D renderizando**
  (SEC-003).

## Desenvolvimento (`next dev`) — exceção EXC-001

Igual à produção, exceto:

- `script-src` acrescenta `'unsafe-eval'` (exigido pelo React em dev).
- `style-src` usa `'unsafe-inline'` **no lugar do nonce** (injeção de estilos do HMR). Com os dois na
  mesma diretiva, o navegador ignora `'unsafe-inline'`.
- **Sem** `Strict-Transport-Security`.

O registro completo de EXC-001 fica em `SECURITY.md` (data-model §6).

## Escopo do `proxy.ts`

O matcher exclui `_next/static/…`, `_next/image` e `icon.svg` (caminhos exatos: `/icon.svgabc` é uma página
404 e recebe a CSP) e prefetches (cabeçalhos
`next-router-prefetch` / `purpose: prefetch`), conforme o guia oficial. Os assets estáticos recebem
os cabeçalhos estáticos de `next.config.ts` → `headers()`, mas não a CSP.
