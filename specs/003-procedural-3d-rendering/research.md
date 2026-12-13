# Research: SPEC-003 — Procedural 3D Rendering

**Data**: 2026-12-13 · Decide D-01 a D-13 da [spec](spec.md). Os números vêm de protótipos descartáveis, feitos fora do repositório, sobre o código
real do Geometry Core. Eles orientam a decisão e **não** substituem os testes da implementação.

## R-01 — Onde fica o renderer (D-01)

**Decisão**: duas partes.

- `packages/renderer` (`@repo/renderer`): funções puras que transformam um projeto em dados de cena. Depende de `@repo/geometry` e de `three`, este só
  para triangular pisos. Sem React, navegador ou GPU.
- `apps/web/features/house-viewer`: componentes React, câmeras, luzes, controles e página. Só desenha o que o pacote gerou.

**Justificativa**: a Constitution aceita um pacote por necessidade real de isolamento ou testabilidade. Aqui há as duas: FR-005 e FR-172 exigem testar sem
navegador, e o lint consegue impedir que medidas e regras entrem nos componentes. A SPEC-004 consumirá a mesma saída.

**Alternativas**: tudo em `apps/web` seria mais simples, mas a fronteira ficaria só na revisão, como já ocorre hoje no app. Pôr também os componentes no pacote
o prenderia ao React sem segundo consumidor.

## R-02 — Corpo das paredes (D-02, L-01, L-02)

**Problema**: a análise dá as faces, mas não a forma em planta de cada parede nem o contato entre elas. Topos, partes expostas e ocultação dependem disso.

**Decisão**: estender a análise do Geometry Core com `wallBodies`. Cada corpo é um polígono em planta, com lados que são uma superfície já existente ou um
**contato** com outra parede. Regras do encontro:

1. Duas paredes que terminam no mesmo ponto dividem o canto na linha entre os cantos interno e externo.
2. Uma parede que passa pelo encontro fica com o miolo. As demais param na face dela.
3. Se várias passam, como em uma cruz, vence a mais grossa e, em empate, a de menor identificador. A outra vira dois corpos.
4. Se nenhuma passa e há três ou mais, ou há degrau, a mesma ordem escolhe a dona do miolo, com prioridade para a que tem o degrau.

**Evidência**: um protótipo com os nós e cantos internos do pacote reproduziu a área das paredes das Fixtures B, C, D, F (6,30 m²) e J, de cruz, Y, diagonais do
mesmo lado e degraus. Em 28.312 plantas válidas geradas ao acaso, com semente fixa, a soma dos corpos foi igual à região das paredes (maior diferença de
7,5 × 10⁻⁹ mm²), e todos os polígonos eram simples e positivos.

**Alternativas**:

- _Derivar no renderer pelas superfícies atuais_: exige descobrir quais pontas se encontram, quem passa e quem termina. Isso já está nas junções do
  pacote, e repeti-lo viola o FR-002.
- _Desenhar a região inteira como um só topo_: não permite alturas diferentes nem ocultar uma parede.
- _Uma caixa por parede_: sobrepõe volumes nos encontros e cintila.

**Consequência visual**: ao ocultar uma parede, a vizinha de canto termina em corte diagonal. É o preço de dividir o canto sem dar dono arbitrário.

## R-03 — Vãos (D-03, L-03)

**Decisão**: construir as superfícies, sem operação booleana. Cada face é cortada em faixas verticais nas bordas dos vãos, e cada faixa perde os intervalos
ocupados. As laterais, a verga e o peitoril são retângulos da espessura da parede. Onde o vão chega ao topo, o topo é interrompido.

A posição do vão em cada superfície vem do Geometry Core, por uma segunda extensão: `start` e `end` em cada item de `openings[].deductions`. A análise já
calcula esse trecho para descontar a área e o descarta.

**Justificativa**: vãos são retângulos alinhados à parede, caso em que cortar faixas é exato, linear e fácil de conferir: a área desenhada tem de ser a líquida.

**Alternativas**: _CSG_ traria dependência e erro numérico. _Extrusão com furos_ falha quando o vão toca a borda do contorno, e toda porta toca a base. _Uma caixa
por pedaço de parede_ cria faces internas.

**Risco**: faixas com cortes em alturas diferentes têm vértices no meio da borda vizinha e podem abrir um ponto claro de um pixel. Conferir em GPU real, com
paredes diagonais, na 003.5. Se aparecer, os vértices vizinhos são repetidos na borda, sem mudar a estratégia.

## R-04 — Precisão e centralização (D-04)

**Decisão**: subtrair o centro dos limites do projeto, ainda em milímetros e precisão dupla, e só então aplicar a conversão da ADR-0004:
`(x, y, z) → (x − cx, z, −(y − cy)) ÷ 1000`. Um único deslocamento, guardado com a cena e reversível. A elevação não é deslocada.

**Evidência**: em metros e precisão simples, o maior erro foi de 0,0005 mm até 10 m e 0,004 mm até 100 m. O teto de **0,1 mm** do NFR-001 fica com folga de 25 vezes
e é 10 vezes menor que a menor tolerância do domínio, então um erro de desenho nunca se confunde com um de geometria.

**Alternativas**: usar milímetros na cena dificulta luz, sombra e alcance da câmera. Mover só o objeto de cena deixaria a centralização fora dos testes sem GPU.

## R-05 — Pisos e soleiras (D-05)

**Decisão**: `ShapeUtils.triangulateShape`, que já vem no `three` e roda sem GPU. Depois de triangular, a soma das áreas é comparada com a do polígono, e uma
diferença acima de 1 mm² faz a geração falhar (EC-26). O piso não tem espessura visual. A soleira é o retângulo entre as duas faces sob cada vão de porta
ou passagem com base na elevação zero.

**Alternativas**: um triangulador próprio duplicaria algoritmo resolvido. Outra biblioteca seria dependência sem ganho.

## R-06 — Câmeras, ponto interno e ocultação (D-06, L-07)

| Modo           | Projeção                       | Início                                                            | Movimentos e limites                                                               |
| -------------- | ------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Visão 3D       | Perspectiva, 35°               | Entre a direita e a frente da planta (−45°), inclinação de 55°    | Giro livre, inclinação de 15° a 85°, distância de 0,3 a 2 vezes a do enquadramento |
| Vista superior | Ortográfica                    | Planta inteira, Y para cima                                       | Deslocar e aproximar de 1 a 10 vezes, com o centro preso aos limites da casa       |
| Visão interna  | Perspectiva, 70° na horizontal | Ponto do ambiente, a 1,60 m, olhando para o vértice mais distante | Giro de 360° e inclinação de ±60°. Sem aproximação                                 |

**Por que 55°**: com as paredes da frente ocultas, foi medida a parte visível de cada piso da casa de referência, contando as paredes internas:

| Inclinação | Sala | Cozinha | Quarto | Banheiro | Lavanderia |
| ---------- | ---- | ------- | ------ | -------- | ---------- |
| 40°        | 60%  | 58%     | 100%   | 38%      | **0%**     |
| 50°        | 67%  | 71%     | 100%   | 41%      | 5%         |
| **55°**    | 71%  | 76%     | 100%   | 48%      | 15%        |

O responsável aceitou os 55° e registrou 15% e 48% como limitação conhecida, sem ajuste automático por projeto. A 40°, mais próxima da isométrica clássica, a lavanderia some e o cenário 1 da US-007 falharia.

**Enquadramento**: a distância é a menor em que os oito cantos dos limites cabem na tela com margem de 8%. Os planos de alcance são calculados pelo tamanho da
cena a cada enquadramento.

**Ponto de observação**: o ponto do polígono **mais distante das bordas**, achado por subdivisão, com precisão de 10 mm. Na prova, os oito ambientes das Fixtures C, D, F e J
tiveram folga de 0,95 a 2,17 m, em até 4 ms por ambiente. O ponto é válido com folga de ao menos **300 mm**, que evita atravessar a parede com a câmera. Abaixo
disso, o ambiente fica indisponível.

- _Onde_: `innermostPoint(polygon)`, em `/primitives` do Geometry Core. É uma propriedade do polígono e usa a distância e a localização de ponto que já existem lá.
- _Se não for aprovado_: a função vai para `packages/renderer`, com as primitivas públicas. Funciona, mas repete o cálculo de distância e revalida o polígono a cada chamada.
- _Centroide_: rejeitado pela spec. _Centro dos triângulos do piso_: está sempre dentro, mas pode afirmar que não há ponto quando há.

**Ocultação**: uma parede externa some quando a câmera está do lado de fora dela. O critério é o seno do ângulo entre a face externa e a direção até a câmera, em planta:
some acima de 0,10 (cerca de 6°) e volta abaixo de 0. A distância entre os dois valores evita a oscilação. Ao abrir, restaurar ou reativar, o cálculo parte de todas
visíveis, e por isso o resultado é sempre o mesmo. Parede externa é a que tem um lado só voltado para o exterior e o outro sem nenhum trecho exterior (P-13).

**Alternativas**: lançar raios da câmera aos pisos esconderia só o necessário, mas oscila, custa mais e é difícil de prever. Transparência confunde com vidro.

## R-07 — Aparência (D-07)

**Decisão**: um material fosco para tudo o que é opaco, com a cor gravada por vértice, e um translúcido para os vidros. Trocar a cor de uma face no futuro muda
uma faixa de cores, sem refazer a geometria nem criar material (FR-081, FR-083).

| Elemento             | Cor                                                         | Contraste                                  |
| -------------------- | ----------------------------------------------------------- | ------------------------------------------ |
| Fundo                | `#f2f4f1`                                                   | —                                          |
| Topo e marca no chão | `#41645c`                                                   | 4,6 a 5,1 com os pisos, 5,9 com o fundo    |
| Faces                | `#faf9f5`                                                   | 6,2 com o topo                             |
| Pisos                | `#cfdcd5` `#eadfce` `#dbe3ea` `#ecd5c8` `#dde2c6` `#e1dae6` | Nomes sobre eles: 10,7 ou mais             |
| Soleira              | `#b9b2a6`                                                   | 3,1 com o topo                             |
| Moldura              | `#505a52`                                                   | 6,8 com as faces, 5,1 ou mais com os pisos |
| Vidro                | `#9fc3cf`, 35%                                              | Sempre com a moldura                       |

- O **topo escuro**, e a marca no chão da mesma cor, cumpre os 3:1 do FR-082 e desenha a planta em qualquer modo, sem linhas de aspecto técnico. Face e piso ficam em cerca de 1,3: quem os separa é a luz, e quem identifica cada piso é o nome. A diferença visível entre eles é conferida em GPU na 003.6.
- Ambientes ligados por limite virtual nunca recebem a mesma cor. As demais cores seguem a ordem dos identificadores.
- **Moldura**: 50 mm de largura, ou um sexto do menor lado do vão, se for menor. Profundidade de 60 mm, ou a da parede. Omitida abaixo de 5 mm.
- **Luz**: ambiente, hemisférica e uma direcional com sombra. Como a cena é parada, o mapa de sombra só é refeito quando a visibilidade ou o projeto muda.
- **Resolução**: teto de 2 pixels por ponto.

A conferência com `gemini-frontend-design`, `modern-web-guidance` e o Chrome DevTools, exigida pelo projeto, ocorre na 003.6 e na 003.8 e pode ajustar cores, mantendo os contrastes.

## R-08 — Quantidade de objetos e desempenho (D-08)

**Decisão**: um objeto por parede para as partes opacas, um para as molduras e um para os vidros dela. Pisos e soleiras, um objeto cada. Cada objeto traz uma tabela que liga
faixas de triângulos à origem, o que atende ao FR-070 sem um objeto por superfície.

- Na casa de referência, menos de 30 operações de desenho por quadro. Com um objeto por superfície, passariam de 100.
- **Limite de 100.000 triângulos** por cena (SEC-002), contado antes de alocar. Os limites do Geometry Core levam a menos de 60.000: até 4.400 lados de parede, 200 vãos com
  cerca de 120 triângulos cada, topos, contatos e pisos.

**Metas a conferir na 003.5, em notebook com GPU integrada (P-12)**. Não são promessa:

| Medida                                           | Fixture F | Projeto no limite |
| ------------------------------------------------ | --------- | ----------------- |
| Validar, analisar e gerar, na primeira abertura  | 40 ms     | 150 ms            |
| Validar, analisar e gerar, ao trocar de projeto  | 20 ms     | 150 ms            |
| Tempo por quadro ao girar, percentil 95          | 16,7 ms   | 33 ms             |
| Abrir até o primeiro desenho, com código baixado | 500 ms    | 1 s               |

**Decisão do responsável em 2026-12-13**, depois da [primeira medição](validation/performance.md): a meta de 20 ms da Fixture F não dizia se valia para a primeira abertura, que levou 31,3 ms. Ela passa a valer para a troca de projeto, e a primeira abertura tem meta de 40 ms. A grade válida de 1.000 junções, com cerca de 0,5 s, é aceita como limitação conhecida, para uma correção separada no Geometry Core.

**Ponto de verificação obrigatório na 003.5**: análise, geração da cena, bloqueio total da thread principal, primeiro desenho, reconstrução ao trocar de projeto e memória, com a Fixture F, o projeto no limite e as entradas hostis da SPEC-002. Se uma meta falhar, o trabalho para, e o responsável decide entre aceitar, reduzir o limite ou mover o cálculo. Web Workers e instancing só entram com essa medição.

## R-09 — Estado (D-09)

**Decisão**: `useReducer` no componente que contém cena e controles. Modo, ambiente, ocultação e sombras são quatro valores usados por dois filhos diretos. A câmera fica fora do
estado, e os botões de girar, aproximar e restaurar chamam a cena por uma referência.

**Alternativa**: Zustand é permitido, mas aqui só trocaria uma passagem de propriedades por um Provider (FR-131, Princípio I).

## R-10 — Recursos gráficos (D-10)

Conferido no código instalado do R3F 9.8.2: ao sair da árvore, ele descarta o próprio objeto e os filhos declarados, e **não** o que chegou por propriedade.

**Decisão**: geometrias declaradas como filhas do objeto, descartadas pelo R3F. Os dois materiais são criados uma vez por cena, passados por propriedade e descartados pela cena ao
desmontar. Trocar de projeto troca a chave da casa e refaz só as geometrias.

**Correção em 2026-12-13 (T090)**: os atributos são passados à geometria por propriedade, e não como filhos. O R3F solta os filhos antes de descartar a geometria, e o Three.js
só apaga os buffers dos atributos que ainda estão nela. Com os atributos declarados, cada troca de projeto deixava os buffers da casa anterior na GPU.

## R-11 — Consumo do pacote pelo Next.js (D-11)

A documentação do Next 16.5.1 instalado diz que o Turbopack transpila os pacotes do workspace sem configuração. **Decisão**: não usar `transpilePackages`. Acrescentar
`allowImportingTsExtensions` ao `tsconfig` do app. Comprovar com build de produção e CSP logo na primeira tarefa da 003.1. O protótipo não cobriu este ponto.

O Geometry Core já configura o Zod sem geração de código. A cena e a página `/visualizacao` não usam Zod diretamente.

## R-12 — Tratamento de falhas reutilizável (D-12)

**Decisão**: mover para `apps/web/components/scene/` a alternativa visual, o boundary de erro, a espera do código 3D e a observação do contexto gráfico, e para `apps/web/lib/` a
detecção de WebGL 2. O texto e a cena passam a ser propriedades. O diagnóstico usa os mesmos componentes com os textos atuais, e **nenhum teste E2E dele muda**.

## R-13 — Como provar (D-13)

| O que                          | Como, sem GPU                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------------- |
| Sem fresta nem volume repetido | O volume fechado da casa é igual à conta à mão. Na Fixture F, 15,1065 m³                |
| Sem superfície duplicada       | Nenhum par de triângulos no mesmo plano se sobrepõe                                     |
| Faces corretas                 | Área desenhada de cada superfície = líquida do Geometry Core. Cantos comparados um a um |
| Vãos livres                    | Raios atravessam cada vão em uma grade e batem na parede 1 mm ao lado                   |
| Pisos                          | Área, contorno e ausência de triângulo fora do polígono                                 |
| Ocultação                      | Volta completa em passos de 1°, com contagem das trocas de cada parede                  |
| Encontros quaisquer            | Plantas geradas, com semente fixa, com as mesmas provas                                 |

**Na CI**: Playwright com WebGL por software confere comportamento, quadros e contextos vivos, e que a imagem muda quando deve mudar, sempre comparando com outra imagem da mesma
execução. **Aparência**: capturas em navegador com GPU em cada PR a partir do 2. Não há comparação de imagens entre plataformas.

## R-14 — Análise de ameaças (SEC-009)

| Ativo ou fronteira | Ameaça                                               | Controle                                                                    | Risco residual                                                  |
| ------------------ | ---------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Projeto → renderer | Dado malformado ou marca falsa de projeto            | `openProject` aceita `unknown` e sempre valida                              | O mesmo da SPEC-002 para `Proxy` em memória                     |
| CPU                | Projeto feito para ser lento                         | Limites do Geometry Core, geração linear, contagem antes de alocar          | A chamada é síncrona: no pior caso medido, 161 ms só de análise |
| GPU e memória      | Triângulos, sombras ou resolução demais              | 100.000 triângulos, teto de resolução, sombra desligável, descarte          | Dispositivo fraco pode ficar lento                              |
| Números            | `NaN` na cena                                        | Conferência de finitos na saída. Falha contida                              | —                                                               |
| Nomes do projeto   | Injeção pela interface ou pelos nomes na cena        | Só texto do React. Nenhum shader, endereço ou HTML montado com dados        | —                                                               |
| Planta privada     | Vazamento por rede, log ou captura                   | Sem rede, log ou gravação. Teste E2E reprova outra origem e erro no console | Quem vê a tela vê a planta                                      |
| Biblioteca 3D      | Recurso de CDN                                       | Proibidos `Environment` com preset e `Text` do Drei. A CSP bloqueia         | —                                                               |
| Pessoa que decide  | Confiar em medida não confirmada por causa da imagem | Aviso em texto fora da cena, sempre visível                                 | Captura de tela só da cena perde o aviso                        |

## R-15 — Dependências

Nenhuma nova no repositório. `packages/renderer` usa `three` e `@types/three` nas versões do app. `fast-check` e Vitest já existem.
