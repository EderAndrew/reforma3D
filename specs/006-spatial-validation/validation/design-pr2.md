# Verificações de design: resumo e lista (PR 2)

As verificações do resumo sozinho estão em [stage-1.md](./stage-1.md).

## Lista e detalhe (Phase 5, T038 a T041)

- **modern-web-guidance** (busca por divulgação acessível; guia `accessibility`, lido na fase anterior): cada item é um
  botão com `aria-expanded` e `aria-controls`; "Informações" usa `details` nativo; a lista tem um título por
  categoria. O guia instalado está uma versão atrás da publicada.
- **gemini-frontend-design**: tela de trabalho, sem cor, fonte ou imagem novas; usa o cartão, os tokens e o botão que
  já existem. Os três ícones de gravidade são da biblioteca Lucide, já usada, e vêm sempre com a palavra (NFR-012).
- **Chrome DevTools**, build de produção, casa com 3 conflitos e 3 informações: 1440 × 900 (lista no painel que rola,
  resumo fixo), 1024 × 768 (duas colunas) e 500 px (uma coluna), sem rolagem lateral; "Ver a conferência" leva o foco
  ao título, à vista. Lighthouse em modo `snapshot`, desktop: 100 em acessibilidade, boas práticas e SEO. Console: só o
  aviso `THREE.Clock`. A única fonte pedida é da própria origem; nenhuma imagem.
- **A observar**: cada móvel com medida padrão ganha um parágrafo no detalhe. Com dois sofás, o texto se repete quase
  inteiro. Em três colunas, o foco agora passa da cena a "Ver a conferência" antes dos controles.
- **Não conferido**: 360 px no DevTools (coberto por E2E), leitor de tela, Firefox e Safari, tempo de abertura e de
  operação (T048).

## "O que não é conferido" e o aviso novo (Phase 6, T045 a T047)

- **modern-web-guidance** (nova busca; guia `accessibility`, já lido): seção com título ligado por `aria-labelledby` e
  lista nativa, para o leitor de tela dizer quantos itens há. Nada interativo, e nenhuma região de anúncio.
- **gemini-frontend-design**: cartão, tamanhos e cores que já existem; sem ícone, fonte ou imagem nova. Frases curtas, em
  linguagem comum.
- **Chrome DevTools**, build de produção, casa com 1 conflito e 1 informação, e a casa sem móveis: 1440 × 900 (três
  colunas), 1440 × 700 (duas) e 360 × 800 com toque (uma), sem rolagem lateral. Lighthouse em modo `snapshot`, desktop:
  100 em acessibilidade, boas práticas, SEO e navegação por agentes. Console: só o aviso `THREE.Clock`. A única fonte
  pedida é da própria origem; nenhuma imagem.
- **A observar**:
  - Numa casa sem móveis e sem nada escolhido, a lista é o primeiro cartão do painel, antes de "Sobre a casa".
  - Ao abrir o catálogo em 1440 × 900, o foco vai para a busca e o painel rola: o aviso, que fica no topo do catálogo,
    sai da vista. O foco na busca já existia, e não foi mudado.
- **Não conferido**: leitor de tela real, Firefox e Safari.
