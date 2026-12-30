# Verificações de design: texto da gravação (PR 2)

Só há um texto visível novo, a causa junto de "Não foi possível salvar", e textos de recusa. Nenhuma cor, fonte, ícone, imagem ou componente. Conferido em 2026-12-29, no build de produção, com a casa de exemplo levada acima do máximo pelo mesmo recurso do E2E (`JSON.stringify` substituído para um nome).

- **gemini-frontend-design**: tela de trabalho, com os tokens, a fonte e o tamanho que já existem (14 px). A frase diz o que houve e o que fazer, sem termo técnico. Nenhuma correção.
- **modern-web-guidance** (buscas por anúncio de situação e por quebra de texto; guia `accessibility`, só os trechos de anúncio, contraste e tamanho de alvo): a situação e a causa são anunciadas juntas, numa região `aria-live="polite"` que já existe, sem mover o foco. Os botões têm 32 px de altura, acima dos 24 do guia. `text-pretty` só melhora a quebra: sem suporte, o texto quebra como antes. A versão instalada está atrás da publicada.
- **Chrome DevTools**: 1440 × 900 e 360 × 780 com toque, sem rolagem lateral; a 360 px, a causa ocupa duas linhas e os botões ficam abaixo. Lighthouse em modo `snapshot`, desktop: 100 em acessibilidade, boas práticas, SEO e navegação por agentes. Console: só o aviso `THREE.Clock`, que já existia. Uma fonte (woff2, 353 kB) e um ícone SVG, os dois da própria origem; nenhum pedido externo.

## A observar

- Com a casa grande demais, "Exportar" e "Tentar de novo" continuam à vista, como em toda falha de gravação, mas nenhum dos dois resolve: exportar é recusado pelo mesmo tamanho. A causa ao lado diz o que resolve. É o que o contrato pede ([limits.md](../contracts/limits.md) § A-10); esconder os botões seria uma mudança a aprovar.

## Não conferido

Leitor de tela real, Firefox, Safari e Edge. As frases de recusa de arquivo e de operação não foram vistas nesta sessão: as de arquivo usam o diálogo que já existe e são conferidas nos testes, e as de operação ainda não aparecem, porque nenhuma tela faz operações de orçamento.
