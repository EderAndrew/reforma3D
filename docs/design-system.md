# Design system

Guia de uso do tema do Reforma3D. Os valores dos tokens, a comparação entre original e ajustado e as
regras de uso das cores têm **uma única fonte**: [design/README.md](design/README.md). Este guia não os
repete.

- Implementação: `apps/web/app/globals.css` (variáveis CSS e `@theme` do Tailwind 4).
- Componentes: shadcn/ui, em `apps/web/components/ui/`.
- Só existe tema claro.

## Princípios

1. O design entra **só como tokens**. Componentes usam nomes semânticos (`bg-card`,
   `text-muted-foreground`), nunca cor literal.
2. A acessibilidade prevalece sobre o design. Um valor que reprova no WCAG 2.2 AA recebe o menor ajuste
   possível, registrado na [tabela de mapeamento](design/README.md#mapeamento-para-o-tema-shadcnui).
3. Nenhuma informação depende só da cor. Status combina ícone e texto.

## Tipografia

Fonte **Inter** variável, servida pela própria aplicação (`apps/web/app/fonts/`) e exposta em
`--font-sans`. Uma única família para toda a interface.

| Uso                     | Classes                                                  |
| ----------------------- | -------------------------------------------------------- |
| Título da página (`h1`) | `text-3xl sm:text-4xl font-semibold tracking-[-0.04em]`  |
| Título do editor (`h1`) | `text-lg font-semibold tracking-[-0.02em]`               |
| Título de tela de erro  | `text-3xl font-semibold tracking-tight`                  |
| Título de painel (`h2`) | `text-base font-semibold`                                |
| Corpo                   | `text-base` (16 px), peso 400                            |
| Apoio, rótulos e botões | `text-sm` (14 px), pesos 400 a 600                       |
| Sobretítulo             | `text-[0.8125rem] font-bold tracking-[0.08em] uppercase` |

- **Pesos**: de 400 a 700. O arquivo variável cobre a faixa inteira, inclusive o 650 do protótipo.
- **Tracking negativo** só em títulos. Texto corrido usa o espaçamento normal.
- Nada abaixo de 13 px.
- Use `text-balance` em títulos e `text-pretty` em parágrafos. Limite parágrafos com `max-w-2xl`.

## Espaçamento

Escala padrão do Tailwind (múltiplos de 4 px), sem valores próprios.

| Contexto                 | Valor                                   |
| ------------------------ | --------------------------------------- |
| Margem lateral da página | `px-6`, conteúdo em `max-w-6xl`         |
| Entre regiões            | `gap-6`                                 |
| Dentro de um painel      | `p-6`, com grupos separados por `gap-6` |
| Entre ícone e texto      | `gap-2` ou `gap-3`                      |

## Layout do editor (`/visualizacao`)

Segue de longe a captura `18.14.13` de [design/references](design/README.md#capturas-em-references): uma barra fina com o
logo, uma faixa de título e três colunas.

| Parte                     | Três colunas (`wide`, 1280 × 704 px ou mais)                                                                                                                   | Telas estreitas                  |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Barra do topo             | Logo, `h-14`, `bg-card`                                                                                                                                        | Igual                            |
| Faixa de título           | `h1`, nome e situação da gravação à esquerda. Nome do projeto, histórico, "Arquivo" e "Adicionar objeto" (botão primário) à direita                            | Empilhada                        |
| Controles de visualização | Coluna esquerda de `16rem`, `bg-card`, borda à direita                                                                                                         | Depois da cena                   |
| Cena                      | Coluna do meio, a altura toda, sem cartão. A descrição fica numa faixa embaixo, e não sobre a cena, para não cobrir a casa                                     | Primeira, num cartão             |
| Painel                    | Coluna direita de `24rem`, `bg-card`, borda à esquerda. O elemento escolhido, ou a casa e as medidas, o catálogo e a lista, separados por bordas e sem cartões | Depois dos controles, em cartões |
| Conferência do espaço     | Topo da coluna da direita, fora da rolagem do painel                                                                                                           | Cartão logo abaixo da cena       |

- Em três colunas, a página tem a altura da janela (`h-dvh`), e só as colunas laterais rolam. Elas são `relative`, para
  o texto só de leitores de tela, que é absoluto, não esticar a página.
- A partir de 1024 px, sem largura ou altura para três colunas, são duas: a cena e os controles embaixo dela à esquerda, e
  o painel de `22rem` à direita, em cartões. A página rola, e o painel a acompanha (`sticky`) com a própria rolagem. A
  altura entra na regra porque a cena tem mínimo de `26rem`: numa janela baixa, três colunas a cortariam.
- A ordem do código é a das telas estreitas: cena, resumo da conferência, controles e painel. Em três colunas, a grade põe
  os controles à esquerda e o resumo sobre o painel. O resumo não tem controle no estado normal; só "Tentar de novo", numa
  falha.
- A lista "Resultados da conferência" fica no painel, depois do elemento escolhido, e "O que não é conferido" vem logo
  abaixo dela, sempre à vista, mesmo sem lista. A gravidade é dita com ícone **e** palavra.
- Os filtros da lista são dois `<select>` nativos com rótulo acima, lado a lado, com 16 px no celular (abaixo disso o iOS
  aproxima a tela) e 14 px a partir de `md`. "Anterior" e "Próximo" ficam junto do resultado aberto, e o foco vai para o
  resultado que eles abrem.
- Nada da captura que o produto não tem entra na tela: orçamento, ferramentas de medir e pisos, bússola e ajuda.

## Bordas, raios e sombra

- **Borda**: `border-border` é decorativa. Contorno de controle usa `border-input`, que tem contraste
  mínimo de 3:1.
- **Raios**: derivam de `--radius`. Mudar esse token muda todos.

| Classe       | Cálculo           | Uso                      |
| ------------ | ----------------- | ------------------------ |
| `rounded-sm` | `--radius` − 4 px | Elementos pequenos       |
| `rounded-md` | `--radius` − 2 px | Botões e linha de status |
| `rounded-lg` | `--radius`        | Disponível, sem uso hoje |
| `rounded-xl` | `--radius` + 4 px | Cards e painéis          |

- **Sombra**: `shadow-card` em cards e painéis. É a única sombra de superfície do tema.

## Estados de interação

| Estado       | Convenção                                                                                                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hover        | Botão primário e switch ligado: `--primary-text`. Switch desligado: `--muted-foreground`. Contorno e ghost: `--accent`. Rádio: `--accent` com borda `--primary-text`. Link: sublinhado                     |
| Ativo        | Um passo mais escuro que o hover. Fundos claros (contorno, ghost, secundário, rádio): `--border`. Preenchimentos (primário, erro, switch): a cor misturada com 30% de `--foreground`. Link: `--foreground` |
| Selecionado  | Controles usam `--primary`, sempre com mudança de forma (ponto no rádio, posição no switch)                                                                                                                |
| Desabilitado | Opacidade de 50%, sem resposta a hover nem a pressionar. Use o atributo `disabled`, nunca só a aparência                                                                                                   |
| Inválido     | `aria-invalid` ativa a borda `--destructive`. Acompanhe de uma mensagem em texto                                                                                                                           |

Não clareie um preenchimento com opacidade no hover. `bg-primary/90` derruba o contraste do texto branco
para cerca de 4:1 e reprova no AA. Para escurecer uma cor sem token próprio, misture-a com `--foreground`
usando `color-mix`: o botão de erro usa 15% no hover (6,1:1) e 30% ao ser pressionado (7,3:1).

Os testes E2E conferem que repouso, hover e ativo são distintos nos controles da página e que o texto mantém
o contraste AA. As variantes sem uso em tela (erro, secundário, ghost e link) não têm teste: confira-as no
primeiro uso.

## Foco

Um anel global em `:focus-visible`: 2 px em `--ring`, afastado 2 px, com contraste mínimo de 3:1. Não
remova o `outline` em um componente sem oferecer um indicador equivalente. Todo controle funciona só com o
teclado.

## Movimento

- Nada se anima sozinho.
- Transições curtas, com propriedades explícitas (`transition-colors`). Evite `transition-all`.
- Com `prefers-reduced-motion: reduce`, uma regra global zera a duração de animações e transições.

## Cores da cena 3D

Ficam em `apps/web/features/house-viewer/scene/palette.ts`, fora dos tokens, porque a GPU não lê variáveis CSS. São sólidas e
foscas, sem textura. A origem é a [R-07 da SPEC-003](../specs/003-procedural-3d-rendering/research.md).

| Elemento                  | Cor                                                         | Regra                                                                     |
| ------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------- |
| Fundo                     | `#f2f4f1`                                                   | —                                                                         |
| Topo das paredes          | `#41645c` (`--primary-text`)                                | Desenha a planta: ao menos 3:1 com faces, pisos, soleira e fundo          |
| Faces das paredes         | `#faf9f5`                                                   | A luz dá um tom a cada lado, e é o que separa face de piso                |
| Pisos                     | `#cfdcd5` `#eadfce` `#dbe3ea` `#ecd5c8` `#dde2c6` `#e1dae6` | Na ordem dos identificadores. Ambientes sem parede entre si nunca repetem |
| Soleira                   | `#b9b2a6`                                                   | —                                                                         |
| Moldura de porta e janela | `#505a52`                                                   | Ao menos 3:1 com faces e pisos                                            |
| Vidro                     | `#9fc3cf`, a 35%                                            | Sempre com a moldura                                                      |

### Cores escolhidas e destaque (SPEC-004, 004.3)

A pessoa escolhe a cor de cada lado de parede, do lado de fora e do piso. A escolha vale no lugar do padrão de **faces** e **pisos**, e só deles: topos, pontas livres, vãos, molduras, vidros e soleiras ficam sempre no padrão, e um espaço sem ambiente também.

| Nome       | Código    | Topo | Nome          | Código    | Topo |
| ---------- | --------- | ---- | ------------- | --------- | ---- |
| Branco     | `#ffffff` | 6,6  | Lilás         | `#d8cfe6` | 4,4  |
| Gelo       | `#eef0ec` | 5,7  | Azul claro    | `#c3d9e8` | 4,5  |
| Areia      | `#e6dccb` | 4,8  | Verde-água    | `#bfe0d8` | 4,6  |
| Palha      | `#f0e3b8` | 5,1  | Verde-sálvia  | `#bccdb9` | 3,9  |
| Pêssego    | `#f2cdb4` | 4,4  | Cinza claro   | `#cfd3d0` | 4,3  |
| Rosa claro | `#eecaca` | 4,3  | Madeira clara | `#dcbf9c` | 3,7  |

- A coluna "Topo" é o contraste com `#41645c`. Todas passam de 3:1, e os nomes na cena (`#202823`) passam de 4,5:1 sobre qualquer uma. Os testes de `palette.test.ts` calculam os dois.
- Uma cor própria (campo nativo e código `#rrggbb`) pode ter pouco contraste, e isso é aceito (EC-39): a planta continua legível pelo topo, pelos nomes e pelo destaque.
- Cada amostra tem nome e código em texto no nome acessível, e a amostra em uso tem **marca de seleção e borda mais grossa**, além da cor. A cor atual também aparece em texto, sob o título do seletor. As amostras usam `forced-color-adjust: none`, porque a cor é a informação.
- As cores nunca são chamadas de tinta, marca ou quantidade de material (FR-098).
- **Destaque do elemento escolhido**: contorno duplo, `#262626` por fora e `#ffffff` por dentro, com preenchimento translúcido branco. Dois tons dão contraste com paredes claras e escuras, e o resultado foi conferido com parede `#202020` e com paredes brancas (`validation/captures/stage-3/`).
- Pintar reescreve só a cor dos trechos que mudaram, no mesmo vetor de cores da malha: nenhuma geometria, material ou buffer novo.

- Na vista superior, uma marca mostra cada vão sobre o topo da parede: porta e passagem com a cor da soleira, janela com a do vidro, sem transparência. Ambas têm ao menos 3:1 com o topo.
- A cor do piso se repete na lista de ambientes, sempre ao lado do nome: a cor nunca é a única informação.
- Os nomes na cena usam `text-foreground` sobre `bg-card/85`, com 13 px, e são ocultos de leitores de tela, porque a lista já os traz.
- As luzes ficam em `scene-lights.tsx`. Ao mudá-las, meça de novo na tela o contraste do topo, inclusive com as faces e os pisos na sombra.

### Objetos de mobília (SPEC-005)

As cores ficam em `packages/furniture` (`catalog.ts` e `parts.ts`), porque são dados do catálogo e servem à cena e às prévias em SVG. A origem é a [R-14 da SPEC-005](../specs/005-parametric-furniture-decoration/research.md). Cada objeto tem **uma cor principal**, que a pessoa pode trocar (paleta ou código `#rrggbb`), e partes de **tom fixo**, que não mudam.

| Cor principal inicial | Tipos                                   |
| --------------------- | --------------------------------------- |
| `#6b6f72`             | Sofá                                    |
| `#c49a45`             | Poltrona                                |
| `#a0785a`             | Rack, mesa de centro, mesa, cadeira     |
| `#2b2b2b`             | Televisão                               |
| `#e8dfd0`             | Cama                                    |
| `#eef0ec`             | Guarda-roupa, armário, gabinete com pia |
| `#dcbf9c`             | Criado-mudo, cômoda                     |
| `#c9ccce`             | Geladeira, fogão                        |
| `#f4f4f2`             | Vaso sanitário, máquina de lavar        |
| `#b86b4b`             | Tapete                                  |
| `#5f8a4e`             | Planta                                  |
| `#3f6e7a`             | Quadro                                  |

| Tom fixo     | Cor       | Onde                                                                   |
| ------------ | --------- | ---------------------------------------------------------------------- |
| `wood-dark`  | `#4a3b30` | Pés, estrutura e cabeceira da cama                                     |
| `metal-dark` | `#3a3d40` | Puxadores, tampo e bocas do fogão, painel e tampa da máquina, torneira |
| `screen`     | `#1c1f22` | Tela da televisão, porta do forno                                      |
| `porcelain`  | `#f4f4f2` | Cuba                                                                   |
| `clay`       | `#a65a3a` | Vaso da planta                                                         |
| `frame`      | `#3b3b3b` | Moldura do quadro                                                      |
| `door-line`  | `#5e6163` | Divisões entre portas e gavetas                                        |

- As divisões de porta e gaveta têm ao menos 1,5:1 sobre a cor principal inicial. O menor valor é o do rack, 1,58:1, e `shapes.test.ts` calcula todos.
- Superfícies 3D não têm mínimo do WCAG. Louça e móveis brancos têm pouco contraste com alguns pisos (de 1,1 a 1,2:1), e a forma vem da luz, da sombra e das partes escuras. A lista e o painel sempre dizem o nome do objeto.
- **Paleta de cores dos objetos**: 17 amostras com nome em `apps/web/features/house-viewer/editor/furniture/object-palette.ts` (as 12 cores iniciais distintas do catálogo e cinco neutras: branco, cinza claro, grafite, preto e madeira escura; o gelo já é do catálogo), mais o código `#rrggbb` e "Cor padrão do tipo". A amostra em uso tem marca e `aria-pressed`, e a cor atual é dita em texto. Um teste confere que toda cor inicial do catálogo está na paleta.
- **Destaque do objeto escolhido**: as 12 arestas do volume e a seta da frente no chão, no mesmo contorno duplo `#262626` e `#ffffff` do destaque da casa, sem preenchimento.
- **Traço do resultado aberto (SPEC-006, R-15)**: contorno duplo **tracejado** nas mesmas cores, 7 px e 4 px, traços de 45 cm e vãos de 30 cm, em todos os elementos do resultado. Fica sob o contorno contínuo da seleção, para os dois aparecerem. Não anima, e só existe enquanto o resultado está aberto. Contraste de ao menos 3,8:1 com qualquer cor.
- **Rótulo de origem das medidas**: cada medida do objeto diz em texto de onde vem, "Padrão do catálogo" ou "Informada por você" (`ORIGIN_TEXT`, em `object-texts.ts`). A informação não depende de cor nem de ícone.
- **Aviso permanente (P-19 da SPEC-006)**: o texto "Você pode deixar os objetos onde quiser. O sistema identifica conflitos…" fica em texto comum, sobre `bg-muted`, no topo do catálogo e no fim do painel do objeto. Não bloqueia nada e não é um alerta. Nenhum outro texto de objeto afirma que algo cabe ou passa (`no-fit-claims.test.ts`).
- No catálogo, "Inserir" usa o botão de contorno: são 20 ações iguais, e nenhuma é a principal da tela.

## Ícones

`lucide-react`. O ícone que acompanha texto leva `aria-hidden="true"`. Um botão só com ícone precisa de
nome acessível.

## Como atualizar o design

1. Extraia os novos tokens do Figma para `docs/design/figma-tokens.css`, como cópia literal, e registre a
   data em [design/README.md](design/README.md#procedência). Não versione código gerado pela ferramenta.
2. Recalcule os contrastes de cada par de texto e fundo (mínimo 4,5:1) e de controles e foco (mínimo 3:1),
   **inclusive no hover**. Ajuste o que reprovar.
3. Atualize a tabela de mapeamento em `docs/design/README.md`, com original e ajustado lado a lado.
4. Troque os valores em `apps/web/app/globals.css`. Os componentes não devem precisar de mudança.
5. Rode `pnpm test:e2e`, que inclui o axe, e confira o resultado no navegador. O axe só avalia o estado
   exibido, então hover e outros estados precisam de teste ou cálculo próprios.
