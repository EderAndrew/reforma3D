# Contrato de UI — Página de diagnóstico (`/`)

Interface pública observável que os testes E2E usam (FR-101). Os seletores são **por papel ARIA e
nome acessível** (`getByRole`, `getByLabel`), nunca por classe CSS ou estrutura interna, para que
os testes sobrevivam à troca do design (FR-032). Todos os textos estão em pt-BR (FR-020).

## Documento

| Item               | Contrato                                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `<html lang>`      | `pt-BR`                                                                                                                       |
| `<title>`          | `Reforma3D — Diagnóstico da fundação`                                                                                         |
| Favicon            | `/icon.svg`, servido pela própria origem e derivado do logo                                                                   |
| Fonte              | Inter, servida pela própria origem (`/_next/static/media/…`), sem requisição a `fonts.googleapis.com` nem `fonts.gstatic.com` |
| `meta description` | Presente, em pt-BR                                                                                                            |
| Heading nível 1    | `Diagnóstico da fundação`                                                                                                     |
| Rede               | Nenhuma requisição a origem diferente da página (SC-012)                                                                      |
| Console            | Zero `console.error` e zero `pageerror` (SC-008)                                                                              |

## Regiões

| Papel / nome acessível              | Conteúdo                                                                                                                                                                                                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `banner`                            | Cabeçalho com o logo Reforma3D (`img` com nome acessível `Reforma3D`, SVG estático)                                                                                                                                                                       |
| `main`                              | Conteúdo da página de diagnóstico                                                                                                                                                                                                                         |
| `region` "Cena 3D"                  | Canvas **ou** placeholder **ou** fallback. A cena tem `aria-describedby` apontando para um texto que resume o que está na cena e informa que os controles estão no painel. Com a alternativa visual no lugar da cena, só a referência ao painel permanece |
| `region` "Controles de diagnóstico" | Painel convencional, fora do canvas (FR-065)                                                                                                                                                                                                              |

## Controles (painel "Controles de diagnóstico")

| Papel                           | Nome acessível                   | Comportamento                                                                                                                                        |
| ------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `radiogroup`                    | `Cor do objeto`                  | Um `radio` por item da paleta, com o **nome da cor** como rótulo (ex.: "Sálvia"). Setas movem a seleção. A seleção aplica a cor de imediato (SC-005) |
| `switch`                        | `Mostrar objeto`                 | `aria-checked` reflete `visible`                                                                                                                     |
| `button`                        | `Restaurar configuração inicial` | Restaura cor, visibilidade e câmera (SC-006)                                                                                                         |
| `status` (live region `polite`) | —                                | Texto do estado atual, ex.: "Cor atual: Sálvia · Objeto visível · Câmera parada" / "Câmera em movimento". Informação textual, não só cor (FR-034)    |

Todos são operáveis só por teclado (`Tab`/`Shift+Tab`, setas no radiogroup, `Espaço` no switch,
`Enter`/`Espaço` no botão), com foco visível (EC-17, SC-009). Os estados _hover_, _ativo_,
_desabilitado_ e _foco_ seguem os tokens (data-model § Design tokens).

## Estados da região "Cena 3D"

| Estado           | Condição                                     | Contrato observável                                                                                                                                  |
| ---------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Carregando       | Chunk 3D ainda não carregado                 | Placeholder com as mesmas dimensões da cena e texto `Carregando visualização 3D…`                                                                    |
| Pronta           | WebGL 2 disponível                           | `canvas` presente. Arrastar orbita, a roda ou pinça aproxima e afasta dentro de [`minDistance`, `maxDistance`]                                       |
| Sem suporte      | `getContext('webgl2')` indisponível ou falha | `alert` com o texto: `Seu navegador ou dispositivo não suporta a visualização 3D. Os controles continuam disponíveis.` Sem canvas (US-005, EC-04/05) |
| Erro na cena     | Exceção no render da cena                    | Mesmo conteúdo de "Sem suporte" + `button` `Tentar novamente`. Painel e restante da página continuam utilizáveis (FR-071)                            |
| Contexto perdido | evento `webglcontextlost`                    | `status`: `A visualização 3D foi interrompida. Tentando recuperar…` (EC-06)                                                                          |
| Recuperada       | evento `webglcontextrestored`                | Mensagem removida e cena volta a desenhar                                                                                                            |
| Não recuperada   | sem `restored` em 5 s                        | Passa para "Sem suporte"                                                                                                                             |

Nenhuma mensagem menciona WebGL, three.js, driver, GPU ou stack trace (US-005 cenário 4, SEC-012).

## Páginas de erro

| Rota / situação                  | Contrato                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Rota inexistente                 | HTTP **404**. Heading `Página não encontrada`. `link` `Voltar ao início` → `/`                      |
| Erro de rota (`error.tsx`)       | Heading `Algo deu errado`. Texto compreensível e `button` `Tentar novamente`, sem detalhes internos |
| Erro global (`global-error.tsx`) | Mesmo contrato, com `<html lang="pt-BR">` próprio                                                   |

## Ganchos de teste permitidos

Os testes E2E só podem usar recursos públicos do navegador via `page.addInitScript`
(`HTMLCanvasElement.prototype.getContext`, `WebGL2RenderingContext.prototype.draw*`,
`WEBGL_lose_context`, eventos `securitypolicyviolation`). A aplicação **não** expõe atributos,
globals nem endpoints exclusivos para teste.
