# Verificações de design: textos da etapa 006.2 (PR 3)

Só há textos novos: nenhuma cor, fonte, ícone, imagem ou componente. Conferidos em 2026-12-25, na lista e no detalhe.

- **modern-web-guidance** (buscas por lista que se expande e por quebra de texto; guia `accessibility`, só nos trechos de
  divulgação, títulos e anúncios): cada item continua um botão com `aria-expanded` e `aria-controls`, "Informações" é um
  `details` nativo, e os títulos das categorias ficam fora do `summary`. A versão instalada está atrás da publicada.
- **gemini-frontend-design**: tela de trabalho, com os tokens e tamanhos que já existem. Frases curtas, em linguagem comum,
  e a gravidade com ícone **e** palavra.
- **Chrome DevTools**, build de produção, Casa F com um sofá na parede, um guarda-roupa de 2,75 m, um quadro solto e a altura
  das paredes não revisada: 1440 × 900 e 500 × 900, sem rolagem lateral. Lighthouse em modo `snapshot`, desktop: 100 em
  acessibilidade, boas práticas, SEO e navegação por agentes. Console: só o aviso `THREE.Clock`. A única fonte pedida é da
  própria origem; nenhuma imagem.
- **Vistos na tela**: K-04, K-10 e K-11, e o aviso de medida não revisada no detalhe do K-10. As frases de vãos e de limites
  usam os mesmos componentes e são conferidas nos E2E, e não foram vistas nesta sessão.
- **Mudança de texto**: o K-10 diz "O topo de … fica acima das paredes do ambiente". "É mais alto" exigiria o gênero do
  tipo, e "passa" é uma das palavras que o FR-162 proíbe.
- **A observar**: num guarda-roupa sem nome próprio, a frase repete `Guarda-roupa "Guarda-roupa"`. Já era assim.
- **Não conferido**: leitor de tela real, Firefox e Safari, e 360 px no DevTools.
