# Verificações de design: PR 5 (etapa 006.4)

Data: 2026-12-25. Telas: filtros, "Anterior" e "Próximo" na lista de resultados (T095) e o aviso completo do FR-160 (T097).
O "Espaço em volta" (T087) e a frente da porta (T093) foram conferidos nas fases anteriores, registradas em `stage-4.md`.

## gemini-frontend-design

Só verificação, sem redesenho. Aplicada a orientação da skill carregada antes nesta mesma sessão.

- Os controles usam os tokens que já existem (`border-input`, `bg-card`, `primary-text`); nenhuma cor nova.
- Nenhum selo, chamada ou número decorativo. Um nível de título por categoria, como antes.
- Desktop 1440 × 900 e celular 390 × 844 (emulado, com toque): sem rolagem lateral. Nomes longos quebram a linha.

## modern-web-guidance

Guia `forms` e buscas "filter list with select" e "announce dynamic result count".

- `<select>` nativo com `<label>` visível e acima do controle: seguido.
- O guia sugere botões de opção para 2 a 5 escolhas. A gravidade tem 4 e ficou em `<select>`: o painel é estreito, e os dois
  filtros cabem lado a lado.
- O guia desaconselha enviar um formulário ao mudar um `<select>`. Aqui não há formulário: o filtro muda só a lista, sem mover
  o foco nem trocar de contexto, e pode ser desfeito na hora.
- A contagem do filtro fica numa região `aria-live="polite"` que está sempre na página.

## Chrome DevTools MCP

| Ponto   | Resultado                                                                                        |
| ------- | ------------------------------------------------------------------------------------------------ |
| Console | Só o aviso conhecido `THREE.Clock`                                                               |
| Rede    | Documento, fonte e ícone da própria origem, todos 200                                            |
| Celular | Lighthouse (modo instantâneo): 100 em acessibilidade, boas práticas, SEO e navegação por agentes |
| Rolagem | Sem rolagem lateral em 1440 px e em 390 px                                                       |

**Achado corrigido**: os `<select>` tinham 14 px no celular, tamanho em que o Safari do iPhone aproxima a tela ao tocar.
Agora têm 16 px em telas pequenas e 14 px a partir de `md`. O Safari em si não foi testado.

Não verificado: leitor de tela real.
