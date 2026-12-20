# Feature Specification: SPEC-005 — Parametric Furniture & Decoration

**Feature Branch**: `005-parametric-furniture-decoration`

**Created**: 2026-12-19

**Status**: Draft. Clarificação encerrada formalmente pelo responsável em 2026-12-19: P-01 a P-29 decididos e relatório final aprovado. Pronta para o `/speckit-plan`. O P-15 tem condição a cumprir no plano (benchmark de 200 objetos, V-01).

**Input**: User description: "SPEC-005 — Parametric Furniture & Decoration: expandir o editor residencial existente para que a pessoa adicione, dimensione, posicione, rotacione, personalize, duplique e remova móveis, eletrodomésticos e objetos decorativos com dimensões reais e personalizáveis, de forma simples e acessível, e estabelecer a fundação da futura SPEC-006 — Spatial Validation." (descrição completa, seções 1–32, fornecida via `/speckit-specify`)

> **Natureza desta especificação.** A spec define o que a pessoa consegue fazer e o que o editor precisa garantir. As tecnologias são
> restrições da Constitution e da solicitação, isoladas em "Restrições Tecnológicas Impostas". O como fica em "Decisões Delegadas ao
> Planejamento".
>
> **Decisões.** Nenhuma decisão de produto desta spec foi tomada em silêncio. Cada uma está em "Decisões de Produto", com opções, recomendação
> e consequência, e todas foram decididas pelo responsável em 2026-12-19. Os requisitos que dependem de uma decisão citam o ponto (`P-nn`).
>
> **Atores.** _Usuário_ (pessoa sem formação técnica que planeja a casa), _Desenvolvedor_ (evolui o projeto e consome a base de objetos) e
> _Responsável pelo produto_ (aprova escopo, riscos e decisões).

## Clarifications

### Session 2026-12-19

- Q: Composição do catálogo (P-01)? → A: Opção A. Os 20 tipos propostos, em cinco categorias (Sala, Quarto, Cozinha, Banheiro e lavanderia, Decoração).
  Variações de tamanho são medidas, e não tipos novos. Sem presets nem variações comerciais. Cada tipo tem identificador estável, medidas iniciais
  coerentes, forma reconhecível e fidelidade dimensional. As categorias não restringem os ambientes de uso.
- Q: Tipos de apoio (P-02)? → A: Opção A. Posição independente, com elevação editável em todos os objetos, medida a partir de um plano de referência
  definido explicitamente (P-23). Sem associação permanente com paredes ou com outros objetos, sem hierarquia, dependência de apoio, remoção em cascata,
  gravidade nem encaixe automático. Fica aceito que mover uma parede não reposiciona objetos próximos, mover um móvel não reposiciona o que parece
  apoiado sobre ele, remover um objeto não remove outros e objetos podem ficar visualmente suspensos.
- Q: Objetos fora dos ambientes (P-03)? → A: Opção A. Posição livre dentro dos limites técnicos e de segurança: dentro, parcialmente fora ou fora dos
  ambientes, sobrepostos e atravessando paredes. Sem validação espacial completa. O painel mostra o ambiente do ponto de referência, quando identificável,
  ou "Fora dos ambientes", só como contexto, e nunca como garantia de encaixe ou de contenção. Objetos fora dos ambientes precisam poder ser encontrados,
  selecionados, movidos e removidos. Limites técnicos fundamentados para coordenadas, medidas, elevação e complexidade. Recusar só o que é estruturalmente
  inválido ou fora dos limites, e nunca por colisão, sobreposição ou falta de contenção. Nada afirma que um objeto cabe antes da SPEC-006.
- Q: P-16 ficou decidido? → A: Não nesta sessão. O responsável pediu a redação, a recomendação e as implicações, e decidiu na sessão de encerramento.

### Session 2026-12-19 (revisão das propostas)

- P-04 → A. Nenhum aviso de conflito espacial. Continuam as mensagens de validação estrutural, de medidas e de limites técnicos.
- P-05 → A, com prioridade: ambiente selecionado, ambiente de referência do objeto selecionado, ambiente da visão interna, escolha explícita. Ponto interno
  determinístico, inclusive em ambiente côncavo. Sem busca de posição livre de colisão.
- P-06 → A. Arraste só do objeto já selecionado, nas vistas superior e 3D. Na visão interna, só pelo painel. Elevação e giro preservados. Estado temporário,
  cancelável, uma só operação ao soltar. Sem refazer a forma em alteração só de posição.
- P-07 → A. Botões de 90° e graus inteiros de 0 a 359, normalização determinística.
- P-08 → A com refinamento: centro lateral parado na largura, face traseira na profundidade, base na altura, sempre na orientação do próprio objeto,
  mesmo girado. Frente e trás definidas para todos os tipos.
- P-09 → A. Direções relativas ao objeto, em passos de 10 cm e 1 cm.
- P-10 → A. Nenhum parâmetro próprio de tipo.
- P-11 → A. Uma cor principal, paleta e código hexadecimal. Partes secundárias podem ter aparência fixa.
- P-12 → A com refinamento: origem por medida (largura, profundidade, altura), padrão do catálogo ou informada, preservada em duplicar, desfazer, refazer,
  gravação, exportação e importação. Ação de restaurar as medidas padrão. Origem não é confirmação nem verificação.
- P-13 → A com refinamento: à direita do original na orientação dele, com 10 cm entre os limites laterais, e não entre pontos de referência. Recusa se sair
  dos limites técnicos, sem procurar outra posição.
- P-14 → A. Nome inicial numerado e editável. Nome nunca é identificador.
- P-15 → condicionado: 200 objetos como limite provisório, validado por benchmarks com tipos e complexidades diferentes. No limite, inserir e duplicar são
  impedidos, e editar e remover continuam. Arquivo acima do limite é recusado, nunca truncado. Se a medição não sustentar 200, levar os resultados ao
  responsável para nova decisão.
- P-17 → A. Ler o formato 1 como casa sem objetos, gravar no novo, preservar por inteiro os dados anteriores na migração e recusar versão incompatível sem
  trocar a casa atual.
- P-18 → A com refinamento: Delete sem confirmação, só no contexto de seleção, nunca durante digitação em campo, diálogo aberto ou operação temporária.
- P-19 → texto aprovado: "Você pode posicionar e personalizar os objetos livremente. O sistema ainda não verifica se eles cabem no ambiente, se existem
  colisões ou se a circulação está livre." Aviso permanente e não intrusivo.
- P-20 → A. A casa original volta sem objetos, com confirmação, sugestão de exportar antes e histórico reiniciado depois do sucesso.
- P-21 → A. Sessão externa de 15 minutos, com tarefas, resultados e dificuldades registrados. Sem participante, fica pendente, sem evidência inventada.
- P-22 → A. Sem seleção múltipla, grupos ou operações coletivas.
- P-23 → A. Elevação zero global do projeto. A elevação é a distância entre esse plano e a base inferior do objeto, sem depender de paredes, ambientes ou
  outros objetos.
- P-24 → pendente. O responsável pediu a tabela completa: mínimo, padrão e máximo, elevação, aparência inicial e restrições de cada tipo. Aprovar os 20
  tipos não aprova esses valores.
- P-25 → condicionado: toda a projeção no chão dentro de um **envelope técnico de coordenadas**, e nunca exigir contenção no contorno da casa ou dos
  ambientes. O envelope não varia com edições comuns da casa. Definição em "Limites Técnicos".
- P-26 → A. Lista acessível agrupada pelo ambiente do ponto de referência, com "Fora dos ambientes", derivada, sem associação permanente.
- P-27 → A. "Levar para o ambiente…", no mesmo ponto da inserção, muda só a posição no chão, preserva o resto, um passo do histórico, sem buscar posição livre.

### Session 2026-12-19 (encerramento)

- P-16 → A. Edições da casa não mudam objetos: identidade, posição, giro, elevação, medidas, aparência, nome e origem das medidas são preservados. Só o
  ambiente de referência, que é derivado, é recalculado. Sem empurrar, remover, redimensionar nem detectar colisão. Desfazer e refazer continuam integrados.
- P-24 → A, com refinamentos: os 20 tipos, as medidas mínimas, padrão e máximas, as cores principais, as elevações iniciais, a faixa de elevação de 0 a 10 m,
  as regras de simplificação e as partes fixas. (1) Precisão para os 5 mm do tapete na tela e na gravação. (2) Sem proporção comercial forçada, como 16:9.
  (3) Frente e trás fixas também nos simétricos, qualquer que seja a medida maior. (4) Adaptações procedurais determinísticas (portas, gavetas, braços), sem
  parâmetro editável. (5) Toda parte visível dentro das medidas externas. (6) Simplificar partes internas sem mudar as externas. (7) Validar combinações
  extremas, e não só o padrão. (8) Aparência das partes fixas e acessibilidade dos controles conferidas no plano. As faixas são limites iniciais do produto,
  e não padrões comerciais, ergonômicos ou normativos.
- P-25 → aprovado em definitivo: envelope fixo de −100.000 a +100.000 mm nos dois eixos horizontais, relativo à origem canônica do projeto, conferido nos
  quatro cantos do retângulo envolvente já girado, em inserir, mover, girar, redimensionar, duplicar e importar. Sem relação com o contorno da casa e sem
  mudar com edições dela. P-03 preservado. Objetos distantes não afetam o enquadramento automático da casa. Lista e "Levar para o ambiente…" recuperam.
- P-28 → A. Esquerda e direita de quem olha o objeto de frente, locais ao objeto, acompanhando o giro e sem depender da câmera, em mover, duplicar,
  orientação, redimensionamento e testes.
- P-29 → A. Leitura da versão 1 como casa sem objetos, migração determinística que preserva o significado de todos os dados, coleção de objetos vazia,
  gravação no formato novo na próxima gravação aplicável, substituição do registro anterior só depois de validar e gravar com sucesso, dados anteriores
  preservados em falha. Aceito que versões antigas do app não abram o formato novo. Sem migração reversa, exportação legada ou cópia permanente do texto
  anterior.
- P-15 → condição mantida: 200 provisório, confirmado por benchmark reproduzível. Sem evidência, resultados ao responsável para nova decisão, e nunca
  redução silenciosa.

### Session 2026-12-19 (interpretações aprovadas)

- P-29, "próxima gravação aplicável" → abrir uma casa no formato anterior migra só em memória, sem mudar o armazenamento. A gravação no formato novo
  acontece na próxima alteração confirmada e válida, ou numa importação ou restauração confirmada. Seleção, câmera, edições temporárias, operações
  canceladas e operações recusadas não gravam e não migram. As garantias transacionais de importar e restaurar continuam.
- P-24, frente dos simétricos → a frente é o sentido frontal do eixo de profundidade do próprio objeto, e a largura é a medida lateral de quem o olha de
  frente. A orientação não depende das proporções e não muda quando a profundidade passa da largura, coerente com P-08, P-09, P-13 e P-28.

### Session 2026-12-19 (encerramento formal)

- Relatório final de encerramento da clarificação aprovado pelo responsável. A clarificação está encerrada. O `/speckit-plan` começa só por comando dele.

## Contexto e Valor

| Pergunta da Constitution           | Resposta                                                                                                                                                                                |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Qual problema resolve              | A pessoa edita a casa, mas não consegue ver se o sofá, a cama ou a geladeira que pretende comprar cabem e como ficam nela                                                               |
| Qual valor entrega                 | Experimentar móveis com as medidas reais do produto antes de comprar: "Planeje sua casa antes de gastar"                                                                                |
| Qual complexidade e risco introduz | Uma segunda camada de dados na casa, o primeiro arraste na cena, a versão 2 do arquivo da casa e muitos objetos novos na cena. O maior risco é a pessoa ler "inserido" como "cabe"      |
| Como será testado                  | Objetos, limites, histórico e arquivo sem navegador, com valores feitos à mão. Fidelidade das medidas comparando os limites desenhados com os parâmetros. Fluxos completos em navegador |
| Existe solução mais simples        | Sim: só caixas com nome e medidas, sem forma reconhecível. Não atende ao objetivo de "objetos reconhecíveis". A proposta é a forma procedural mais simples que ainda se reconhece       |

## Estado Verificado do Repositório

Conferido em 2026-12-19, antes desta spec, na implementação real e não só na documentação:

- A `main` está em `eb22c1a` (PR #42 integrado). A SPEC-004 foi aprovada formalmente em 2026-12-17 (T106), e o `FR-162` dela libera esta spec. Ficaram para conferência posterior a sessão com uma pessoa de fora (T107, SC-014 e SC-031 não medidos) e o teclado no Firefox e no Safari reais (T108). O Edge está registrado como não conferido (T113).
- **Projeto** (`@repo/geometry`, `schemaVersion: 1`): paredes, ambientes, aberturas, limites virtuais e cotas. Formato fechado (campos a mais são recusados). Milímetros fracionários, X para a direita, Y para cima na planta, Z como elevação, ângulos em radianos no sentido anti-horário (ADR-0004). Coordenadas até ±100.000 mm. Não há nada sobre objetos.
- **Casa** (`@repo/editor`): projeto, análise e aparência (cores de lados de parede e de pisos), validados juntos. `proposeEdit` devolve uma casa nova ou uma recusa, com `effects.kind` igual a `geometry`, `data` ou `appearance`. Cor não passa pelo Geometry Core.
- **Histórico**: cópias do estado (ADR-0009), até 100 passos e 16.777.216 caracteres, uma só sequência, só na sessão.
- **Arquivo e gravação**: envelope `reforma3d-house`, `formatVersion: 1`, o mesmo texto no IndexedDB e no arquivo (ADR-0010, ADR-0011). Campos não listados são recusados. Versão desconhecida é recusada com texto próprio, e o dado é preservado. A ADR-0010 já prevê que "futuras camadas, como móveis, exigirão a versão 2 e a leitura da 1".
- **Seleção** (`apps/web`): um elemento por vez, dos tipos `wall`, `face`, `room` e `opening`, pela cena e por uma lista navegável por teclado. Arrastar a câmera não muda a seleção. Elemento oculto não é clicável.
- **Cena** (`@repo/renderer` + `apps/web`): qualquer mudança no projeto refaz a cena **inteira** da casa. Dois materiais (fosco e vidro), cor por vértice, teto de 100.000 triângulos para a casa. A cena não traz móveis.
- **Desempenho medido**: abrir `/visualizacao` leva cerca de 484 ms pela mediana, para a meta aceita de 510 ms (T112). Na grade de 1.000 junções, cada alteração geométrica leva cerca de 0,5 s.
- **Fora do escopo da SPEC-004**, e por isso novo aqui: arrastar elementos na cena, móveis, eletrodomésticos e decoração.

## Vocabulário

Continuam valendo os termos da [SPEC-002](../002-geometry-core/spec.md#vocabulário), da [SPEC-003](../003-procedural-3d-rendering/spec.md#vocabulário) e da [SPEC-004](../004-interactive-residential-editor/spec.md#vocabulário). Aqui se acrescentam:

| Termo                         | Significado                                                                                                                                                                   |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Objeto                        | Móvel, eletrodoméstico ou peça de decoração colocado na casa. Na tela, "objeto" ou o nome do tipo                                                                             |
| Tipo de objeto                | Definição interna do catálogo: nome, categoria, medidas iniciais, faixas permitidas, forma e cor padrão. Tem identificador estável e versão. Não é gravado na casa, só citado |
| Catálogo                      | Conjunto dos tipos disponíveis, organizado por categorias. É interno, sem marca, preço, loja ou estoque                                                                       |
| Instância                     | Um objeto colocado em uma casa, com identidade própria. Duas cadeiras iguais são duas instâncias do mesmo tipo                                                                |
| Medidas do objeto             | Largura, profundidade e altura **externas**: os limites físicos do objeto inteiro, como uma trena mediria a peça                                                              |
| Largura, profundidade, altura | Largura vai de um lado ao outro visto de frente. Profundidade, da frente para trás. Altura, da base ao ponto mais alto                                                        |
| Frente                        | O lado do objeto que a pessoa usa ou olha: o assento do sofá, a porta da geladeira, a tela da televisão                                                                       |
| Ponto de referência           | O centro da projeção do objeto no chão. A posição e o giro do objeto são descritos por ele                                                                                    |
| Giro                          | Rotação em torno do eixo vertical, em graus inteiros, na tela                                                                                                                 |
| Elevação do objeto            | Distância entre o piso e a base do objeto. Zero para o que fica no chão                                                                                                       |
| Volume envolvente             | A caixa, já girada, que contém o objeto inteiro: medidas, posição, giro e elevação. É calculada a partir dos parâmetros, sem consultar a cena                                 |
| Projeção no chão              | O retângulo, já girado, que o volume envolvente ocupa na planta                                                                                                               |
| Medida padrão                 | Medida que veio do catálogo e ainda não foi informada pela pessoa (P-12)                                                                                                      |
| Parâmetro de forma            | Valor que muda a geometria do objeto: medidas e, se aprovados, parâmetros próprios do tipo. Cor e nome **não** são parâmetros de forma                                        |
| Movimento em andamento        | Estado temporário de um arraste ou de um giro ainda não soltos. Não é projeto, não entra no histórico e não é gravado                                                         |
| Conflito espacial             | Objeto que atravessa parede, sobrepõe outro, sai do ambiente ou bloqueia passagem. **Não é verificado nesta spec**: é assunto da SPEC-006                                     |

## User Scenarios & Testing _(mandatory)_

Dependências: a US-002 depende da US-001, e as demais, das duas. A US-006 vale desde a primeira operação com objetos. A US-012 é para o Desenvolvedor.

### User Story 1 — Consultar o catálogo e colocar um objeto (Priority: P1) · US-001

Como usuário, quero escolher no catálogo um móvel, um eletrodoméstico ou uma peça de decoração e colocá-lo em um ambiente da casa, para começar a imaginar como ela vai ficar.

**Why this priority**: sem inserir, nenhuma outra ação com objetos existe.

**Independent Test**: na Fixture F, abrir o catálogo só com o teclado, achar "Geladeira" por categoria e por busca, inserir na Cozinha e conferir que ela aparece na cena, na lista e no painel, com as medidas padrão.

**Acceptance Scenarios**:

1. **Given** o editor aberto na casa de exemplo, **When** a pessoa abre o catálogo, **Then** vê os tipos agrupados por categoria, cada um com nome, uma imagem ou desenho de pré-visualização com texto alternativo e as medidas iniciais em metros.
2. **Given** o catálogo aberto, **When** a pessoa digita "gela" na busca, **Then** vê "Geladeira", e a busca ignora maiúsculas e acentos.
3. **Given** o ambiente Cozinha selecionado, **When** a pessoa escolhe "Geladeira" e confirma, **Then** um objeto novo aparece dentro da Cozinha, em um ponto interno dela, com giro 0°, na lista de objetos e selecionado, e a ação entra no histórico como um só passo (P-05).
4. **Given** nenhum ambiente selecionado nem ligado à visão atual, **When** a pessoa escolhe um tipo, **Then** precisa escolher o ambiente em uma lista antes de confirmar, e nada é inserido sem essa escolha (P-05).
5. **Given** o catálogo aberto, **When** a pessoa fecha o catálogo ou pressiona Esc antes de confirmar, **Then** nada muda na casa nem no histórico.
6. **Given** um ambiente menor que o objeto escolhido, **When** a pessoa insere o objeto, **Then** ele é inserido do mesmo jeito, e nenhum texto diz que ele cabe ou não cabe.
7. **Given** a casa no limite de objetos (P-15), **When** a pessoa tenta inserir, **Then** a inserção é recusada com o motivo e o limite, e a casa não muda.

---

### User Story 2 — Selecionar um objeto e ver o que ele é (Priority: P1) · US-002

Como usuário, quero escolher um objeto pela cena ou por uma lista e ver suas medidas, para saber o que é e o que posso mudar.

**Why this priority**: todas as ações sobre um objeto partem dele selecionado.

**Independent Test**: na casa mobiliada de teste, selecionar cada objeto pela cena e pela lista, conferir o painel e trocar entre objeto, parede e ambiente.

**Acceptance Scenarios**:

1. **Given** objetos na casa, **When** a pessoa clica em um objeto visível, **Then** ele fica selecionado, destacado na cena por contorno e não só por cor, e o painel mostra nome, tipo, largura, profundidade, altura, elevação, giro, cor e o ambiente onde está o ponto de referência.
2. **Given** um objeto selecionado, **When** a pessoa clica em uma parede, **Then** a seleção passa para a parede, como na SPEC-004, e a casa não muda.
3. **Given** um tapete sob uma mesa, **When** a pessoa clica na mesa, **Then** a mesa é selecionada. **When** clica na parte visível do tapete, **Then** o tapete é selecionado. Pela lista, os dois são sempre alcançáveis.
4. **Given** um objeto atrás de uma parede visível ou dentro de um ambiente cuja parede está oculta, **When** a pessoa clica, **Then** só é selecionado o que está visível no ponto clicado, como no FR-024 da SPEC-004.
5. **Given** um objeto selecionado, **When** a pessoa arrasta a câmera, **Then** a seleção não muda.
6. **Given** um objeto selecionado, **When** a pessoa pressiona Esc ou usa "Cancelar seleção", **Then** nada fica selecionado, e nada entra no histórico.

---

### User Story 3 — Usar as medidas do produto que quero comprar (Priority: P1) · US-003

Como usuário, quero digitar a largura, a profundidade e a altura do produto que vi na loja, para que o objeto na casa tenha exatamente essas medidas.

**Why this priority**: é o valor central desta spec.

**Independent Test**: inserir um sofá, digitar 2,15 × 0,92 × 0,88 m e conferir que o volume envolvente e o desenho medem exatamente isso.

**Acceptance Scenarios**:

1. **Given** um sofá selecionado, **When** a pessoa digita "2,15" em Largura e aplica, **Then** a largura passa a 2,150 m, a profundidade e a altura não mudam, o desenho é refeito com as proporções do tipo (sem esticar braços e pés) e a mudança entra no histórico.
2. **Given** um sofá encostado em uma parede, **When** a pessoa aumenta a profundidade, **Then** o fundo do sofá continua no mesmo lugar e a frente avança (P-08).
3. **Given** um valor fora da faixa do tipo, como 9 m para uma cadeira, **When** a pessoa aplica, **Then** a mudança é recusada com a faixa permitida em metros, e o objeto, o histórico e a cena continuam iguais.
4. **Given** um valor digitado como "2.15", "2,15" ou "2,150", **When** a pessoa aplica, **Then** o valor entendido é o mesmo e é mostrado, como na SPEC-004.
5. **Given** um objeto com medidas padrão, **When** a pessoa o consulta, **Then** o painel diz, em texto e por medida, quais são padrão do catálogo e quais foram informadas, sem chamar nenhuma de "revisada" ou "confirmada" (FR-026, FR-028).
6. **Given** um sofá com medidas informadas, **When** a pessoa usa "Restaurar medidas padrão", **Then** as três medidas voltam ao padrão do tipo, com a face traseira parada, em um passo do histórico (FR-027).

---

### User Story 4 — Posicionar o objeto onde quero (Priority: P1) · US-004

Como usuário, quero mover o objeto pela casa com o mouse, com o toque ou com o teclado, para encontrar o melhor lugar para ele.

**Why this priority**: inserir sem poder mover não permite planejar.

**Independent Test**: mover uma cama 1 m pela vista superior por arraste, cancelar um segundo arraste com Esc, e mover em passos de 10 cm e de 1 cm pelo painel e pelo teclado.

**Acceptance Scenarios**:

1. **Given** um objeto selecionado na vista superior ou na visão 3D, **When** a pessoa o arrasta pelo chão e solta, **Then** ele fica onde foi solto, e o arraste inteiro entra no histórico como um só passo (P-06).
2. **Given** um arraste em andamento, **When** a pessoa pressiona Esc, **Then** o objeto volta à posição anterior, e nada entra no histórico nem é gravado.
3. **Given** um objeto selecionado, **When** a pessoa usa os controles de mover do painel ou as setas do teclado, **Then** o objeto anda 10 cm por passo, ou 1 cm no passo fino, na direção indicada em palavras (P-09), e cada passo aplicado é um passo do histórico, salvo agrupamento aprovado no plano (D-07).
4. **Given** um objeto arrastado para fora de todos os ambientes, **When** a pessoa solta, **Then** ele fica onde foi solto, nada é recusado nem corrigido, e o painel e a lista dizem "Fora dos ambientes" (P-03).
5. **Given** um arraste, **When** o ponteiro sai da cena ou a janela perde o foco, **Then** o arraste é cancelado e o objeto volta à posição anterior.
6. **Given** o arraste, **When** a pessoa move o ponteiro, **Then** nada é gravado no navegador nem entra no histórico até soltar.

---

### User Story 5 — Girar o objeto (Priority: P1) · US-005

Como usuário, quero girar o objeto para que ele fique de frente para onde eu quiser.

**Why this priority**: sem girar, metade das posições numa casa não é possível.

**Independent Test**: girar uma poltrona 90° pelos botões, digitar 45° e 370°, e conferir o volume envolvente feito à mão.

**Acceptance Scenarios**:

1. **Given** um objeto selecionado, **When** a pessoa usa "Girar 90° à esquerda" ou "à direita", **Then** ele gira em torno do ponto de referência, que não se move, e a mudança é um passo do histórico.
2. **Given** um objeto selecionado, **When** a pessoa digita 370 no giro, **Then** o valor mostrado e guardado é 10°, e a pessoa vê o valor entendido (P-07).
3. **Given** um valor não numérico, fracionário além do permitido ou com sinal inválido, **When** a pessoa aplica, **Then** a mudança é recusada com o motivo, e nada muda.
4. **Given** um objeto selecionado, **When** a pessoa gira, **Then** a frente do objeto é indicada na cena e o giro é dito em texto no painel.
5. **Given** uma mesa com a profundidade maior que a largura, **When** a pessoa a gira, move para a esquerda ou duplica, **Then** a frente continua no sentido da profundidade, e esquerda e direita são as de quem olha a mesa de frente (FR-094, SC-029).

---

### User Story 6 — Desfazer e refazer tudo na mesma sequência (Priority: P1) · US-006

Como usuário, quero desfazer e refazer o que fiz com objetos e com a casa, na ordem em que fiz, para experimentar sem medo.

**Why this priority**: experimentar exige poder voltar. A SPEC-004 já estabeleceu um histórico único.

**Independent Test**: mudar a altura de uma parede, inserir um sofá, movê-lo, pintar uma parede, remover o sofá, e desfazer e refazer tudo, conferindo cada estado.

**Acceptance Scenarios**:

1. **Given** a sequência acima, **When** a pessoa desfaz cinco vezes, **Then** cada passo volta na ordem inversa, inclusive o sofá removido, com a mesma identidade, nome, medidas, posição, giro, elevação e cor.
2. **Given** passos desfeitos, **When** a pessoa faz uma nova alteração, de objeto ou de casa, **Then** o que havia para refazer é descartado, como na SPEC-004.
3. **Given** seleção, câmera, abertura do catálogo, busca ou arraste cancelado, **When** a pessoa desfaz, **Then** nenhum desses entrou no histórico.
4. **Given** cada passo, **When** a pessoa passa o foco pelos botões de desfazer e refazer, **Then** cada botão diz o passo em palavras, como "Desfazer: mover Sofá".

---

### User Story 7 — Encontrar os objetos ao voltar, e trocar a casa mobiliada por arquivo (Priority: P1) · US-007

Como usuário, quero que os objetos continuem lá quando eu voltar, e poder exportar e abrir a casa mobiliada.

**Why this priority**: sem isso, recarregar a página perde todo o trabalho, ao contrário do que a SPEC-004 já garante para a casa.

**Independent Test**: mobiliar a casa, recarregar e conferir que tudo voltou; exportar, apagar, abrir o arquivo e conferir que a casa é idêntica; abrir um arquivo exportado pela SPEC-004.

**Acceptance Scenarios**:

1. **Given** objetos inseridos e editados, **When** a pessoa recarrega a página, **Then** todos voltam com identidade, tipo, nome, medidas, posição, giro, elevação e cor iguais.
2. **Given** a casa mobiliada, **When** a pessoa exporta e abre o arquivo, **Then** a casa e os objetos são idênticos aos exportados.
3. **Given** um arquivo ou uma gravação da SPEC-004, sem objetos, **When** a pessoa o abre, **Then** a casa abre sem objetos, sem aviso de erro, e a próxima gravação usa o formato novo.
4. **Given** um arquivo com um tipo de objeto desconhecido, uma versão de tipo desconhecida, um identificador repetido ou uma medida inválida, **When** a pessoa tenta abri-lo, **Then** o arquivo inteiro é recusado com motivo em texto claro, e a casa atual, o histórico e a gravação continuam iguais.
5. **Given** uma falha de gravação depois de mover um objeto, **When** ela acontece, **Then** a situação aparece em texto, a edição continua, e a pessoa pode tentar de novo ou exportar, como na SPEC-004.
6. **Given** uma gravação da SPEC-004 aberta, **When** a pessoa só seleciona, move a câmera ou cancela um arraste, **Then** o armazenamento não muda. **When** ela confirma a primeira alteração válida, **Then** a casa é gravada no formato novo, com os dados anteriores preservados (FR-171, SC-028).

---

### User Story 8 — Dar cor e nome ao objeto (Priority: P2) · US-008

Como usuário, quero mudar a cor do objeto e chamá-lo pelo nome que faz sentido para mim, para distinguir as peças e ver como combinam.

**Why this priority**: personalização visual básica, de risco baixo.

**Independent Test**: pintar um sofá com uma cor da paleta e com um código próprio, restaurar o padrão e renomear para "Sofá da sala".

**Acceptance Scenarios**:

1. **Given** um objeto selecionado, **When** a pessoa escolhe uma cor da paleta, **Then** a cor principal do objeto muda, e medidas, posição, giro, elevação e volume envolvente não mudam (P-11).
2. **Given** um objeto com cor escolhida, **When** a pessoa usa "Restaurar cor padrão", **Then** volta a cor do tipo, em um passo do histórico.
3. **Given** um código de cor inválido, **When** a pessoa aplica, **Then** a cor é recusada com o formato aceito, e nada muda.
4. **Given** um objeto selecionado, **When** a pessoa digita `<b>Sofá</b>` como nome, **Then** o nome aparece só como texto em todas as regiões (P-14).

---

### User Story 9 — Duplicar e remover (Priority: P2) · US-009

Como usuário, quero copiar um objeto para colocar outro igual, e remover o que não quero mais.

**Why this priority**: mobiliar uma mesa com quatro cadeiras pede duplicar. Remover corrige erros.

**Independent Test**: duplicar uma cadeira três vezes, remover uma e desfazer a remoção.

**Acceptance Scenarios**:

1. **Given** uma cadeira selecionada, **When** a pessoa usa "Duplicar", **Then** surge uma cadeira nova, com identidade própria, à direita da original na orientação dela, com 10 cm entre as laterais, com as mesmas medidas, origens, giro, elevação e cor, nome "Cadeira 2", selecionada, e a ação é um só passo do histórico (FR-120).
2. **Given** a cópia, **When** a pessoa muda a cor dela, **Then** a original não muda.
3. **Given** um objeto selecionado e o foco fora de campos e diálogos, **When** a pessoa usa "Remover" ou a tecla Delete, **Then** ele sai da casa, os demais objetos e a casa não mudam, a seleção é cancelada, e a remoção é um passo do histórico. Com o foco num campo de medida, Delete apaga texto, e não o objeto (FR-122).
4. **Given** um objeto removido, **When** a pessoa desfaz, **Then** ele volta com a mesma identidade e todas as propriedades.

---

### User Story 10 — Continuar editando a casa com os objetos dentro (Priority: P2) · US-010

Como usuário, quero continuar mudando paredes, aberturas, nomes e cores da casa depois de colocar móveis, sem que os móveis mudem sozinhos.

**Why this priority**: os móveis não podem travar nem estragar o editor já entregue.

**Independent Test**: na casa mobiliada, deslocar a parede entre sala e quarto, mudar alturas e espessuras, mover uma porta, desfazer e refazer, e conferir que nenhum objeto mudou.

**Acceptance Scenarios**:

1. **Given** objetos perto de uma parede, **When** a pessoa desloca, engrossa ou muda a altura da parede, **Then** os objetos ficam exatamente onde estavam, mesmo que a parede passe a atravessá-los (P-16).
2. **Given** um objeto cujo ponto de referência passou para outro ambiente depois de uma edição da casa, **When** a pessoa o seleciona, **Then** o painel mostra o ambiente atual, e nada no objeto mudou.
3. **Given** a casa mobiliada, **When** a pessoa usa qualquer operação da SPEC-004, **Then** o resultado da operação é o mesmo de uma casa sem objetos.
4. **Given** "Voltar ao exemplo original" ou "Abrir projeto salvo em arquivo", **When** a pessoa confirma, **Then** os objetos da casa atual são trocados junto com ela, e a confirmação diz quantos objetos a casa atual tem.

---

### User Story 11 — Fazer tudo sem mouse e sem ver a cena (Priority: P2) · US-011

Como usuário que navega pelo teclado ou com leitor de tela, quero inserir, selecionar, medir, mover, girar, pintar, duplicar, remover e desfazer sem depender da cena 3D.

**Why this priority**: exigência da Constitution (WCAG 2.2 AA, informação essencial fora do canvas) e da SPEC-004 (NFR-003).

**Independent Test**: fazer o fluxo inteiro só com o teclado e conferir os anúncios, sem olhar para a cena.

**Acceptance Scenarios**:

1. **Given** o foco no editor, **When** a pessoa usa só o teclado, **Then** alcança o catálogo, a busca, a inserção, a lista de objetos, o painel, mover, girar, cor, duplicar, remover e desfazer, sempre com foco visível.
2. **Given** um objeto movido ou girado por teclado, **When** o passo é aplicado, **Then** um anúncio diz o que mudou em palavras, sem coordenadas.
3. **Given** uma tela de 360 px de largura, **When** a pessoa usa toque, **Then** consegue inserir, selecionar pela lista, mudar medidas, mover pelo painel, girar, remover e desfazer, sem rolagem lateral (NFR-004).

---

### User Story 12 — Construir a validação espacial sobre esta base (Priority: P3) · US-012

Como desenvolvedor, quero obter de cada objeto, sem cena nem navegador, seus limites físicos, para que a SPEC-006 verifique encaixe e conflitos sem refazer esta spec.

**Why this priority**: preparação declarada da SPEC-006, sem antecipar a validação.

**Independent Test**: para cada objeto das fixtures, calcular volume envolvente, projeção no chão, elevação, topo, frente e ambiente do ponto de referência, e comparar com os valores feitos à mão.

**Acceptance Scenarios**:

1. **Given** um objeto com medidas, posição, giro e elevação, **When** o desenvolvedor pede os limites dele, **Then** recebe os quatro cantos da projeção no chão, a base e o topo em relação ao plano de referência e a direção da frente, iguais aos feitos à mão, sem depender da cena.
2. **Given** dois objetos sobrepostos, **When** a casa é validada, **Then** ela é válida: sobreposição não é erro nesta spec.
3. **Given** a interface pública da base de objetos, **When** um símbolo entra ou sai, **Then** um teste de contrato falha.

---

### Edge Cases

**Catálogo e inserção**

| #     | Situação                                         | Comportamento esperado                                                                             |
| ----- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| EC-01 | Busca sem resultado                              | Texto "Nenhum objeto encontrado", e as categorias continuam alcançáveis                            |
| EC-02 | Busca com acento, maiúscula ou espaço nas pontas | Encontra o mesmo resultado que sem eles                                                            |
| EC-03 | Inserir com um objeto selecionado                | O ambiente proposto é o do ponto de referência dele, se houver (P-05)                              |
| EC-04 | Inserir na visão interna                         | O ambiente proposto é o da visão interna (P-05)                                                    |
| EC-05 | Ambiente em L ou com reentrância                 | O objeto entra em um ponto garantidamente interno, e não no centro dos limites, que pode cair fora |
| EC-06 | Inserir duas vezes o mesmo tipo                  | Duas instâncias independentes, com nomes distintos (P-14)                                          |
| EC-07 | Inserir, desfazer e refazer                      | O objeto volta com a mesma identidade                                                              |
| EC-08 | Limite de objetos atingido por duplicação        | Recusa com o motivo. Editar, mover e remover continuam (FR-154)                                    |
| EC-09 | Clicar várias vezes rápido em "Inserir"          | Cada confirmação é uma inserção. Nenhuma inserção parcial ou repetida pelo mesmo clique            |

**Medidas, giro e elevação digitados**

| #     | Situação                                                                | Comportamento esperado                                                                                                               |
| ----- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| EC-10 | `NaN`, `Infinity`, vazio, texto, sinal negativo ou expoente             | Recusado antes de compor qualquer estado, como na SPEC-004                                                                           |
| EC-11 | Zero ou abaixo do mínimo do tipo                                        | Recusado com a faixa em metros. Nenhuma geometria degenerada                                                                         |
| EC-12 | Acima do máximo do tipo                                                 | Recusado com a faixa. O valor nunca é cortado para caber                                                                             |
| EC-13 | Mais de três casas decimais em metros                                   | Recusado, como na SPEC-004                                                                                                           |
| EC-14 | Medida que é válida sozinha, mas incompatível com as proporções do tipo | O tipo ajusta só as proporções internas. Se não houver forma possível, recusa com o motivo, e nunca muda as medidas pedidas (FR-034) |
| EC-15 | Giro de 360°, −90°, 720° ou 45,5°                                       | 0°, 270° e 0°. Fração recusada (FR-092)                                                                                              |
| EC-16 | Elevação que leva o topo acima do limite                                | Recusado com o limite                                                                                                                |
| EC-17 | Mesma medida digitada de novo                                           | Sem efeito, e nada entra no histórico                                                                                                |
| EC-18 | Medida pendente ao trocar de seleção                                    | Mesma regra da SPEC-004 (P-06 dela): aplicar, descartar ou continuar editando                                                        |

**Movimento e posição**

| #     | Situação                                         | Comportamento esperado                                                                 |
| ----- | ------------------------------------------------ | -------------------------------------------------------------------------------------- |
| EC-20 | Arrastar para fora de todos os ambientes         | Permitido (P-03). Painel e lista dizem "Fora dos ambientes"                            |
| EC-21 | Arrastar além do envelope técnico de coordenadas | O objeto para no envelope durante o arraste, e o valor soltado nunca sai dele (FR-155) |
| EC-22 | Arrastar atravessando uma parede                 | Permitido. Nenhuma colisão é verificada (SPEC-006)                                     |
| EC-23 | Soltar no mesmo lugar em que começou             | Sem efeito, e nada entra no histórico                                                  |
| EC-24 | Arrastar com dois dedos ou pinça no toque        | É câmera, e não move o objeto                                                          |
| EC-25 | Começar a arrastar em um objeto não selecionado  | Conforme o P-06: seleciona ou move a câmera, e não move o objeto                       |
| EC-26 | Perda do contexto gráfico durante o arraste      | O arraste é cancelado e o objeto fica na posição anterior                              |
| EC-27 | Gravação em andamento durante o arraste          | A gravação continua com o último estado confirmado. O arraste não grava nada           |
| EC-28 | Arrastar na visão interna                        | Conforme o P-06                                                                        |
| EC-29 | Objeto sob outro na vista superior               | Selecionável pela lista e pelo que estiver visível                                     |

**Casa editada com objetos dentro**

| #     | Situação                                                                    | Comportamento esperado                                                                                                                                                                                                                                         |
| ----- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-30 | Parede deslocada para dentro de um objeto                                   | O deslocamento segue as regras da SPEC-004. O objeto não se move (P-16)                                                                                                                                                                                        |
| EC-31 | Parede mais baixa que um objeto alto                                        | Nada muda no objeto                                                                                                                                                                                                                                            |
| EC-32 | Ambiente renomeado                                                          | O painel do objeto mostra o nome novo                                                                                                                                                                                                                          |
| EC-33 | Porta deslocada para a frente de um guarda-roupa                            | Permitido. Bloquear passagem é assunto da SPEC-006                                                                                                                                                                                                             |
| EC-34 | Desfazer uma edição da casa feita depois de inserir objetos                 | Volta só a casa daquele passo. Os objetos ficam como estavam naquele ponto da sequência                                                                                                                                                                        |
| EC-35 | Mover ou remover um rack com uma televisão "sobre" ele                      | A televisão não muda e pode ficar suspensa (P-02, FR-104)                                                                                                                                                                                                      |
| EC-36 | Remover um objeto sob outro                                                 | Só ele sai. Nada é removido em cascata                                                                                                                                                                                                                         |
| EC-37 | Objeto com a base acima do topo de outro, sem nada embaixo                  | Permitido. Nenhum aviso de "flutuando" nesta spec                                                                                                                                                                                                              |
| EC-38 | Casa com parede de base elevada                                             | A elevação do objeto continua medida do plano de referência (P-23), e não da base da parede                                                                                                                                                                    |
| EC-39 | Giro, medida ou restauração que leva um canto para fora do envelope técnico | Recusado com o limite. A posição não é ajustada para caber                                                                                                                                                                                                     |
| EC-53 | Cópia que sairia do envelope técnico                                        | Duplicação recusada, sem procurar outra posição (FR-120)                                                                                                                                                                                                       |
| EC-54 | Delete com o foco num campo, num diálogo, no catálogo ou durante o arraste  | Não remove nenhum objeto (FR-122)                                                                                                                                                                                                                              |
| EC-55 | Duas peças levadas ao mesmo ambiente por "Levar para o ambiente…"           | Ficam no mesmo ponto, sobrepostas. Permitido (P-03)                                                                                                                                                                                                            |
| EC-56 | Aplicar na medida o mesmo valor do padrão                                   | A medida não muda, mas a origem passa a "informada", e isso é um passo (FR-026)                                                                                                                                                                                |
| EC-57 | Gravação na versão 1 aberta pela primeira vez                               | Migrada só em memória. O armazenamento não muda ao abrir, selecionar, mover a câmera, arrastar e cancelar, nem numa operação recusada. Só a próxima alteração confirmada e válida, ou uma importação ou restauração confirmada, grava no formato novo (FR-171) |
| EC-58 | Televisão de 1,00 × 0,90 m                                                  | Desenhada com essas medidas. Nenhuma proporção é imposta (FR-037)                                                                                                                                                                                              |
| EC-59 | Mesa, mesa de centro ou tapete com profundidade maior que a largura         | A frente continua no sentido da profundidade. Nada gira sozinho, e mover, duplicar e redimensionar usam a mesma frente (FR-094)                                                                                                                                |
| EC-60 | Objeto a 90 m da casa                                                       | Válido. O enquadramento da casa não muda, e o objeto é recuperado pela lista ou por "Levar para o ambiente…" (FR-157)                                                                                                                                          |
| EC-61 | Arquivo da versão 1 importado                                               | Lido sem objetos e gravado no formato novo antes de trocar a casa, como toda importação (FR-171)                                                                                                                                                               |
| EC-62 | Falha ao gravar o formato novo pela primeira vez                            | O registro da versão 1 fica intacto, e a falha é dita como na SPEC-004                                                                                                                                                                                         |
| EC-63 | Tapete com altura de 0,005 m                                                | Aceito, mostrado como 0,005 m e gravado sem arredondar (FR-029)                                                                                                                                                                                                |
| EC-51 | Objeto muito longe da casa, fora do enquadramento das câmeras               | Encontrado e editado pela lista e pelo painel (FR-087). Trazer de volta segue o P-27                                                                                                                                                                           |
| EC-52 | Ambiente removido ou casa trocada com objeto dentro dele                    | Não há remoção de ambientes nesta versão (SPEC-004, P-11). Na troca de casa, os objetos vão junto (FR-133). Nenhum objeto guarda referência a ambiente                                                                                                         |

**Arquivo, gravação e limites**

| #     | Situação                                                     | Comportamento esperado                                                                           |
| ----- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| EC-40 | Arquivo da SPEC-004 (formato 1)                              | Abre sem objetos (FR-171)                                                                        |
| EC-41 | Arquivo de versão futura                                     | Recusado com texto próprio. Casa atual e gravação preservadas                                    |
| EC-42 | Tipo de objeto que o catálogo não conhece                    | Recusa o arquivo inteiro, citando o tipo só como texto. Nada é descartado em silêncio            |
| EC-43 | Versão de tipo desconhecida                                  | Recusa o arquivo inteiro com motivo próprio                                                      |
| EC-44 | Dois objetos com a mesma identidade                          | Recusa o arquivo inteiro                                                                         |
| EC-45 | Identidade de objeto igual à de parede, ambiente ou abertura | Conforme D-03. Se o espaço de identidade for comum, recusa                                       |
| EC-46 | Arquivo ou gravação com mais objetos que o limite            | Recusado por inteiro antes de montar qualquer objeto, nunca truncado (FR-154)                    |
| EC-47 | Campo a mais, `__proto__`, URL, script ou código num objeto  | Recusa o arquivo. Nada é executado nem carregado                                                 |
| EC-48 | Nome com marcação ou caracteres de controle                  | Exibido só como texto. Caracteres de controle conforme D-09                                      |
| EC-49 | Gravação de uma versão antiga do app aberta em outra aba     | A aba antiga recusa o formato novo sem apagar nada, e a regra de outra aba da SPEC-004 continua  |
| EC-50 | Gravação acima do limite de tamanho por causa dos objetos    | Não acontece dentro do limite de objetos (SC-020). Se acontecer, a falha é dita e nada é perdido |

## Requirements _(mandatory)_

Convenção: **DEVE** = obrigatório; **DEVERIA** = recomendação forte, com desvio justificado no plano. Identificadores: `FR` (funcional), `SEC`
(segurança e privacidade), `NFR` (não funcional), `D` (decisão do plano), `P` (decisão de produto), `C` (conflito identificado). Histórias entre
parênteses dão o critério de aceitação. Um requisito que cita `P-nn` segue a decisão registrada desse ponto.

### Functional Requirements

**Fonte única e separação**

- **FR-001**: O Geometry Core DEVE continuar a única fonte das medidas da casa. Objetos NÃO DEVEM mudar paredes, ambientes, aberturas, limites virtuais nem cotas. (US-010)
- **FR-002**: A casa DEVE passar a conter os objetos como dados estruturados, versionados e validados, ao lado do projeto e da aparência, e eles DEVEM ser gravados, desfeitos e trocados junto com a casa. (US-007)
- **FR-003**: DEVEM ser distintos no modelo: tipo de objeto (catálogo), instância (casa), medidas, posição e giro, elevação, aparência, movimento em andamento (temporário) e desenho (cena). (US-012)
- **FR-004**: A cena NÃO DEVE ser fonte de nenhum dado de objeto. Identificadores de malha, índices de vértices ou objetos gráficos NÃO DEVEM ser usados como identidade persistente. (US-002, US-012)
- **FR-005**: Inserir, mover, girar, redimensionar, pintar, renomear, duplicar ou remover um objeto NÃO DEVE validar nem analisar de novo a geometria da casa, nem refazer a cena da casa. (US-010, NFR-005)
- **FR-006**: As operações sobre objetos DEVEM poder ser aplicadas, recusadas, desfeitas e refeitas sem interface, cena ou navegador. (US-012)
- **FR-007**: As regras de objetos NÃO DEVEM depender de React, Three.js, navegador nem do Geometry Core além do que ele já expõe, salvo extensão aprovada conforme o FR-191. (US-012)

**Catálogo**

- **FR-010**: O editor DEVE oferecer um catálogo interno com os 20 tipos do "Catálogo Aprovado" (P-01). Variações de tamanho DEVEM ser feitas por medidas, e NÃO DEVEM existir presets, variações comerciais nem tipos duplicados por tamanho. (US-001)
- **FR-011**: Cada tipo DEVE ter identificador estável, versão, nome em português, categoria, medidas iniciais coerentes, faixa permitida por medida, elevação inicial, cor padrão e forma procedural reconhecível. (US-001, US-012)
- **FR-012**: As categorias DEVEM ser Sala, Quarto, Cozinha, Banheiro e lavanderia, e Decoração, e servem só para encontrar o tipo. Um tipo NÃO DEVE ficar restrito a ambientes de uma categoria. (US-001)
- **FR-013**: O catálogo DEVE permitir busca simples por nome, sem diferenciar maiúsculas e acentos. (US-001)
- **FR-014**: Cada tipo DEVE ter pré-visualização gerada pelo próprio produto, sem arquivo externo, e um texto alternativo. (US-001)
- **FR-015**: O catálogo NÃO DEVE ter marca, preço, loja, estoque, link externo nem imagem baixada de fora. (US-001)
- **FR-016**: Mudar a forma de um tipo de maneira que altere objetos já gravados DEVE aumentar a versão do tipo, e a leitura DEVE saber tratar cada versão gravada ou recusá-la com clareza. (US-007)

**Objeto paramétrico**

- **FR-020**: Cada instância DEVE ter: identidade única na casa, tipo, versão do tipo, nome, largura, profundidade, altura, posição do ponto de referência, giro e elevação. A cor é opcional (ausência = padrão do tipo). (US-001, US-012)
- **FR-021**: Largura, profundidade e altura DEVEM ser os limites físicos externos do objeto inteiro, em milímetros, a unidade canônica (ADR-0004). (US-003)
- **FR-022**: Cada medida DEVE estar dentro da faixa do tipo, e todas dentro dos limites globais do FR-155. (US-003)
- **FR-023**: Medidas, posição e elevação DEVEM ser guardadas em milímetros exatos, sem arredondamento intermediário. Na tela, valem as regras de digitação da SPEC-004: metros, vírgula ou ponto, até três casas. (US-003)
- **FR-024**: Valores derivados, como volume envolvente, projeção no chão, topo e ambiente do ponto de referência, NÃO DEVEM ser gravados nem editados como entradas. (US-012)
- **FR-025**: O sistema NÃO DEVE mudar em silêncio uma medida informada pela pessoa: nem para caber, nem para manter proporção, nem ao gravar, ler, desfazer ou refazer. (US-003)
- **FR-026**: Largura, profundidade e altura DEVEM guardar cada uma a sua origem: "padrão do catálogo" ou "informada por você". A origem DEVE ser preservada em duplicar, desfazer, refazer, gravação, exportação e importação, e passa a "informada" quando a pessoa aplica um valor naquela medida, mesmo igual ao padrão (P-12). (US-003)
- **FR-027**: A pessoa DEVE poder restaurar as medidas padrão do tipo em uma só ação e um só passo do histórico. As três medidas voltam ao padrão com origem "padrão do catálogo", os pontos parados seguem o FR-071, e a ação é recusada se o resultado sair dos limites técnicos (P-12, P-25). (US-003)
- **FR-028**: A origem de uma medida NÃO DEVE ser apresentada nem tratada como confirmação, revisão ou verificação da medida. "Informada por você" quer dizer só que a pessoa digitou o valor (P-12). (US-003)
- **FR-029**: Medidas, elevação e posição DEVEM ter precisão de 1 mm ou melhor na tela, na digitação, na gravação e no arquivo. A tela DEVE mostrar até três casas em metros, de modo que a altura mínima do tapete aparece como 0,005 m, e a gravação DEVE guardar o valor exato, sem arredondar (P-24, refinamento 1). (US-003)

**Forma procedural e fidelidade**

- **FR-030**: A forma de cada objeto DEVE ser gerada a partir dos parâmetros por regras determinísticas, só com formas simples (caixas, cilindros, cantos suavizados quando aprovados no plano), sem arquivo externo, GLTF ou GLB. (US-001)
- **FR-031**: A forma DEVE seguir a estética da SPEC-003: cores sólidas, materiais foscos, poucos detalhes, proporções coerentes e reconhecíveis. (US-001)
- **FR-032**: O desenho do objeto DEVE caber exatamente no volume envolvente: em cada eixo do objeto, a diferença entre os limites desenhados e a medida pedida NÃO DEVE passar de 1 mm, e nenhuma parte DEVE sair dele. (US-003, SC-004)
- **FR-033**: Mudar uma medida DEVE refazer a forma pelas regras do tipo, sem esticar partes cuja medida própria é fixa (braços, pés, rodapés, puxadores), e NÃO DEVE usar escala gráfica que desfaça as proporções internas. (US-003)
- **FR-034**: Quando as medidas pedidas forem válidas, mas não houver forma do tipo que respeite as proporções internas, o tipo DEVE simplificar as partes internas (por exemplo, sem braços), e NÃO DEVE mudar as medidas externas. Se nem isso for possível, a mudança DEVE ser recusada com o motivo. (EC-14)
- **FR-035**: Cada objeto DEVE ter teto de complexidade gráfica definido no plano, e a soma de todos os objetos DEVE ter teto próprio, separado do teto da casa da SPEC-003. (SEC-004, NFR-005)
- **FR-036**: Cor e nome NÃO DEVEM mudar a forma, e mudar só a cor NÃO DEVE refazer a forma do objeto. (US-008)
- **FR-037**: Nenhuma proporção comercial, ergonômica ou normativa (como 16:9 em televisões) DEVE ser imposta: as medidas informadas dentro das faixas DEVEM ser desenhadas como estão (P-24). (US-003)
- **FR-038**: As adaptações de forma por tipo DEVEM ser determinísticas, decorrer só das medidas e estar documentadas por tipo, sem parâmetro editável próprio (P-10, P-24). (US-003)

**Interface**

- **FR-040**: O editor DEVE evoluir `/visualizacao`, mantendo modos, câmera, ocultação, sombras, seleção, painel, avisos, histórico, gravação, arquivo e tratamento de falhas da SPEC-004. Componentes concluídos só DEVEM ser refeitos com necessidade registrada. (US-001)
- **FR-041**: O catálogo DEVE ser aberto por um controle visível, e NÃO DEVE ocupar a cena de forma permanente em desktop. (US-001)
- **FR-042**: A lista de elementos DEVE incluir todos os objetos, à parte dos elementos da casa, com nome, tipo e ambiente do ponto de referência ou "Fora dos ambientes", organizados conforme o P-26. (US-002, US-011)
- **FR-043**: O painel DEVE mostrar só o que vale para o objeto selecionado, e distinguir o que é editável (nome, medidas, giro, elevação, cor), derivado (ambiente) e só de leitura (tipo). (US-002)
- **FR-044**: A interface NÃO DEVE exigir coordenadas cartesianas, "eixo", "offset" ou nome de biblioteca para operações comuns (NFR-008 da SPEC-004). (US-004)
- **FR-045**: A interface DEVE mostrar, de forma permanente e não intrusiva, perto do catálogo e do painel do objeto, o texto aprovado no P-19: "Você pode posicionar e personalizar os objetos livremente. O sistema ainda não verifica se eles cabem no ambiente, se existem colisões ou se a circulação está livre." (US-001)
- **FR-046**: Os textos de recusa DEVEM citar a medida, o valor entendido e a faixa permitida em metros. (US-003)

**Inserção**

- **FR-050**: Inserir DEVE criar uma instância nova, com identidade estável, medidas e elevação iniciais do tipo, giro 0° e cor padrão, em uma só operação atômica e um só passo do histórico. (US-001)
- **FR-051**: O ambiente da inserção DEVE seguir esta ordem: o ambiente selecionado; o ambiente de referência do objeto selecionado; o ambiente da visão interna; e, sem nenhum deles, a escolha explícita da pessoa. O objeto DEVE ser posto em um ponto interno determinístico do ambiente, que está dentro dele mesmo em ambientes côncavos, e NÃO DEVE haver busca de posição livre de colisão (P-05). (US-001)
- **FR-052**: Depois de inserir, o objeto DEVE ficar selecionado e o foco DEVE ir para o painel dele, e a inserção DEVE ser anunciada. (US-001, US-011)
- **FR-053**: Fechar o catálogo antes de confirmar NÃO DEVE mudar nada. Depois de confirmar, desfazer é o caminho de volta. (US-001)
- **FR-054**: Inserir NÃO DEVE mudar a casa para acomodar o objeto, nem afirmar que ele cabe. (US-001)

**Seleção**

- **FR-060**: A seleção DEVE ganhar o tipo "objeto", na mesma seleção única da SPEC-004, pela cena e pela lista. (US-002)
- **FR-061**: A seleção DEVE usar a identidade do objeto no domínio. (US-002)
- **FR-062**: O que vale na SPEC-004 DEVE valer para objetos: cancelar pela cena, pelo teclado e por um controle; mover a câmera não seleciona nem cancela; oculto não é clicável; selecionar não muda a casa nem entra no histórico; a seleção é mantida depois de uma alteração se o objeto ainda existir. (US-002)
- **FR-063**: Clicar DEVE selecionar o que estiver visível e mais perto no ponto clicado, objeto ou elemento da casa. Pela lista, todos os objetos DEVEM ser alcançáveis, inclusive os cobertos, fora dos ambientes ou dentro de paredes. (US-002)
- **FR-064**: O objeto selecionado DEVE ser identificado na cena por um destaque que não dependa só de cor, e a frente DEVERIA ser indicada. (US-002, US-005)
- **FR-065**: Na visão interna, os objetos visíveis DEVEM ser selecionáveis por clique, e todos pela lista. (US-002)

**Medidas**

- **FR-070**: A pessoa DEVE poder mudar largura, profundidade e altura, cada uma por vez, pelo campo de medida da SPEC-004 (Enter ou "Aplicar", valor entendido mostrado, valor pendente tratado). (US-003)
- **FR-071**: Ao mudar uma medida, DEVEM ficar parados, na orientação do próprio objeto, mesmo girado: o centro lateral ao mudar a largura, a face traseira ao mudar a profundidade e a base ao mudar a altura. A posição do ponto de referência muda só o necessário para isso (P-08). (US-003)
- **FR-072**: Uma mudança inválida DEVE deixar objeto, casa, histórico, gravação e cena iguais aos de antes. (US-003)
- **FR-073**: Parâmetros próprios de um tipo só DEVEM existir se aprovados no P-10. (US-003)

**Movimento**

- **FR-080**: A pessoa DEVE poder mover o objeto por controles do painel e pelo teclado, em passos de 10 cm e de 1 cm, para frente, para trás, para a esquerda e para a direita do objeto, na orientação dele e na convenção do P-28 (P-09). (US-004, US-011)
- **FR-081**: A pessoa DEVE poder arrastar um objeto **já selecionado**, nas vistas superior e 3D. Na visão interna, o movimento DEVE ser só pelo painel e pelo teclado. Durante o arraste, a posição DEVE ser estado temporário, fora do projeto, do histórico e da gravação, e elevação e giro NÃO DEVEM mudar (P-06). (US-004)
- **FR-082**: Soltar DEVE produzir uma só alteração confirmada. Esc, perda de foco, saída do ponteiro ou perda do contexto gráfico DEVEM cancelar e devolver a posição anterior. (US-004)
- **FR-089**: Mudar só a posição, por arraste, painel, teclado ou "Levar para o ambiente…", NÃO DEVE refazer a forma do objeto nem a cena da casa: só o lugar do objeto muda. O giro DEVERIA seguir a mesma regra (P-06). (US-004, NFR-005)
- **FR-083**: O movimento DEVE ser só no plano do chão. A elevação muda só pelo campo próprio. (US-004)
- **FR-084**: O arraste NÃO DEVE mover a câmera nem mudar a seleção, e mover a câmera NÃO DEVE mover o objeto. (US-004)
- **FR-085**: A posição DEVE ser livre dentro dos limites técnicos do FR-155: o objeto PODE ficar dentro, parcialmente fora ou fora dos ambientes, sobreposto a outros e atravessando paredes. Uma posição NÃO DEVE ser recusada por colisão, sobreposição ou falta de contenção em ambiente (P-03). (US-004)
- **FR-086**: O painel e a lista DEVEM dizer em texto o ambiente onde está o ponto de referência, quando identificável, ou "Fora dos ambientes". Esse texto DEVE ser só contexto, e NÃO DEVE ser apresentado como prova de que o objeto está inteiro no ambiente ou cabe nele. (US-004, US-010)
- **FR-087**: Um objeto fora dos ambientes, longe da casa, coberto ou dentro de uma parede DEVE poder ser encontrado pela lista, selecionado, movido pelo painel e removido, sem depender de vê-lo na cena. A organização da lista segue o P-26. (US-004, US-011)
- **FR-088**: A pessoa DEVE ter a ação "Levar para o ambiente…", que põe o ponto de referência no mesmo ponto interno determinístico da inserção (FR-051) no ambiente escolhido. Ela DEVE mudar só a posição no chão, preservar identidade, medidas, origem, cor, giro e elevação, ocupar um só passo do histórico e NÃO DEVE buscar posição livre de colisão. Nenhum objeto DEVE ser movido sem a ação da pessoa (P-27). (US-004)

**Giro**

- **FR-090**: O objeto DEVE girar só em torno do eixo vertical, pelo ponto de referência, que não se move. (US-005)
- **FR-091**: A pessoa DEVE poder girar por botões de 90° nos dois sentidos e por valor em graus inteiros de 0 a 359 (P-07). (US-005)
- **FR-092**: Todo giro DEVE ser normalizado de forma determinística para um inteiro de 0 a 359 (370 vira 10, −90 vira 270), e o valor mostrado DEVE ser o guardado. Valor com fração DEVE ser recusado (P-07). (US-005)
- **FR-093**: Giro em outros eixos NÃO DEVE existir. (US-005)
- **FR-094**: Frente, trás, esquerda e direita DEVEM ser locais ao objeto, acompanhar o giro e não depender da câmera. A frente DEVE ser o sentido frontal do eixo de profundidade do próprio objeto, e a largura, a medida lateral de quem o olha de frente. Esquerda e direita DEVEM ser as de quem olha o objeto de frente (P-28). A orientação NÃO DEVE depender das proporções nem mudar quando a profundidade passa da largura, em nenhum tipo, simétrico ou não (P-24). A mesma convenção DEVE valer em mover, duplicar, redimensionar, indicar a frente e nos testes (P-08, P-09, P-13). (US-003, US-004, US-005, US-009)

**Apoio e elevação**

- **FR-100**: Todo objeto DEVE ter posição independente: NÃO DEVE existir associação permanente com parede, ambiente ou outro objeto, hierarquia, dependência de apoio nem remoção em cascata (P-02). (US-012)
- **FR-101**: A elevação DEVE ser editável em todos os objetos, pelo campo de medida, de zero até o limite do FR-155, com a elevação inicial do tipo. (US-004)
- **FR-102**: Nenhum objeto DEVE ser posto, mantido ou movido por gravidade, física ou encaixe automático. (US-004)
- **FR-103**: A elevação DEVE ser a distância entre a elevação zero global do projeto, o plano em que os pisos são desenhados, e a base inferior do objeto. Ela NÃO DEVE depender da base das paredes, do ambiente ou de outro objeto (P-23). (US-004, US-012)
- **FR-104**: Mover, redimensionar ou remover um objeto NÃO DEVE mudar nenhum outro, mesmo que pareça apoiado sobre ele. Um objeto PODE ficar visualmente suspenso ou enterrado, e isso NÃO DEVE ser corrigido sozinho. (US-009)

**Aparência e nome**

- **FR-110**: A pessoa DEVE poder mudar a cor principal do objeto, por paleta e por código `#rrggbb`, e restaurar o padrão. As partes secundárias PODEM ter aparência fixa definida pelo tipo (P-11). (US-008)
- **FR-111**: A cor DEVE ser aceita só em formato fechado e validado, como na SPEC-004. (US-008, SEC-005)
- **FR-112**: A pessoa DEVE poder renomear o objeto, de 1 a 100 caracteres, com ao menos um que não seja espaço. O nome inicial é o do tipo, numerado a partir do segundo ("Cadeira 2") com o menor número livre, e nomes repetidos são permitidos. O nome NUNCA DEVE ser usado como identificador (P-14). (US-008)

**Duplicar e remover**

- **FR-120**: Duplicar DEVE criar uma instância nova, com identidade própria, mesmo tipo e versão, mesmas medidas e origens, giro, elevação e cor, nome conforme o FR-112, à direita do original na orientação dele (convenção do P-28), com 10 cm entre o limite lateral direito do original e o esquerdo da cópia, em um só passo. Se a cópia sair dos limites técnicos, a duplicação DEVE ser recusada, sem procurar outra posição (P-13). (US-009)
- **FR-121**: A cópia e a original DEVEM ser independentes. (US-009)
- **FR-122**: Remover DEVE tirar só o objeto, por um controle e pela tecla Delete, em um só passo, com anúncio e sem confirmação, porque desfazer devolve. A tecla Delete só DEVE remover com um objeto selecionado e o foco na cena, na lista ou no painel fora de campos, e NUNCA durante digitação em campo, diálogo aberto, catálogo aberto ou movimento em andamento (P-18). (US-009)
- **FR-123**: Desfazer a remoção DEVE devolver a mesma identidade e todas as propriedades. (US-009)
- **FR-124**: Remover um objeto NÃO DEVE remover, mover nem mudar outro objeto, nem a casa (P-02). (US-009)

**Casa editada com objetos**

- **FR-130**: Todas as operações da SPEC-004 DEVEM continuar com o mesmo resultado em uma casa com objetos. (US-010)
- **FR-131**: Uma edição da casa, inclusive desfeita ou refeita, NÃO DEVE mudar identidade, posição, giro, elevação, medidas, aparência, nome nem origem das medidas de nenhum objeto, nem empurrar, remover ou redimensionar objetos. Só o ambiente de referência, que é derivado, DEVE ser recalculado. Nenhuma colisão DEVE ser detectada (P-16). (US-010)
- **FR-132**: Objetos NÃO DEVEM impedir uma edição da casa que seria aceita sem eles. (US-010)
- **FR-133**: Trocar a casa ("Voltar ao exemplo original", importar, restaurar) DEVE trocar também os objetos, com o fluxo da SPEC-004: confirmação que diz quantos objetos a casa atual tem, sugestão de exportar antes e histórico reiniciado só depois do sucesso. "Voltar ao exemplo original" DEVE abrir a Fixture F sem objetos (P-20). (US-010)

**Validação**

- **FR-150**: Toda operação e toda leitura DEVEM ser validadas por estrutura e por significado antes de compor um estado: identidade repetida, tipo inexistente, versão de tipo desconhecida, medida fora da faixa, `NaN`, infinito, medida não positiva, giro inválido, posição fora do limite, referência inexistente, limite de quantidade e associação incompatível. (US-007)
- **FR-151**: Uma operação inválida DEVE preservar o estado anterior por inteiro e devolver o motivo. (US-003)
- **FR-152**: A validação de objetos NÃO DEVE incluir colisão, sobreposição, encaixe, circulação nem distância mínima. Uma casa com objetos sobrepostos ou atravessando paredes DEVE ser válida. (US-012)
- **FR-153**: Nenhum texto DEVE afirmar que um objeto cabe, passa ou está bem posicionado. (US-001)
- **FR-154**: A casa DEVE ter no máximo 200 objetos, limite provisório a validar por benchmark (P-15). No limite, inserir e duplicar DEVEM ser recusados com o motivo, e editar, mover e remover DEVEM continuar. Um arquivo ou gravação acima do limite DEVE ser recusado por inteiro, e NUNCA truncado. Se a medição não sustentar 200, os resultados DEVEM ir ao responsável para nova decisão antes de fixar o valor. (US-001)
- **FR-155**: DEVEM valer limites técnicos globais, além das faixas do tipo, definidos em "Limites Técnicos": cada medida de 5 mm a 10.000 mm; elevação de 0 a 10.000 mm; elevação mais altura até 10.000 mm; e os quatro cantos do retângulo envolvente no chão, já girado, entre −100.000 e +100.000 mm nos dois eixos horizontais, relativos à origem canônica do projeto (envelope técnico, P-25). Fora disso, a operação DEVE ser recusada com o limite, sem ajustar o objeto para caber. (US-003)
- **FR-156**: O envelope técnico DEVE ser conferido em inserir, mover (arraste, painel, teclado e "Levar para o ambiente…"), girar, redimensionar, restaurar medidas, duplicar e importar ou abrir a gravação. Ele NÃO DEVE ter relação com o contorno da casa ou dos ambientes, e NÃO DEVE mudar com edições da casa (P-25). (US-004, US-007)
- **FR-157**: O enquadramento automático da casa (câmeras iniciais e "ver a casa inteira") DEVE continuar calculado só pela casa. Objetos distantes NÃO DEVEM afastar a câmera nem mudar o enquadramento (P-25). (US-004)

**Histórico**

- **FR-160**: As operações sobre objetos DEVEM usar o histórico da SPEC-004, na mesma sequência das edições da casa. NÃO DEVE existir histórico separado. (US-006)
- **FR-161**: DEVEM entrar no histórico: inserir, remover, duplicar, mover (soltar ou passo), girar, mudar medida, elevação, cor e nome. (US-006)
- **FR-162**: NÃO DEVEM entrar no histórico: movimento em andamento, arraste cancelado, operação recusada ou sem efeito, seleção, busca, catálogo aberto e câmera. (US-006)
- **FR-163**: Desfazer e refazer DEVEM restaurar exatamente o conjunto de objetos do passo, com identidade e propriedades. (US-006)
- **FR-164**: Cada passo DEVE ter descrição compreensível com o nome do objeto, usada no botão e no anúncio. (US-006)
- **FR-165**: Os limites de 100 passos e de memória DEVEM ser preservados. Uma mudança só DEVE ser proposta com medição registrada no plano. (US-006, SEC-004)

**Gravação e arquivo**

- **FR-170**: Os objetos DEVEM ser gravados no navegador a cada estado confirmado, pela política da SPEC-004, e entrar no arquivo exportado, no mesmo texto. (US-007)
- **FR-171**: O formato da casa DEVE ganhar uma versão nova, com ADR, como prevê a ADR-0010. A versão 1 DEVE ser lida por migração determinística como casa sem objetos, com o significado de projeto, aparência, cotas, origens e confirmações preservado por inteiro e a coleção de objetos vazia. Abrir a casa no formato anterior DEVE migrar só em memória, sem mudar o armazenamento. A gravação no formato novo DEVE acontecer só na próxima alteração confirmada e válida, ou numa importação ou restauração confirmada, com as garantias transacionais da SPEC-004. Seleção, câmera, edições temporárias, operações canceladas e operações recusadas NÃO DEVEM gravar nem migrar o armazenamento. O registro anterior só DEVE ser substituído depois de validar e gravar com sucesso. Em falha, o registro anterior DEVE ficar intacto. Versão incompatível DEVE ser recusada sem trocar a casa atual. NÃO DEVEM existir migração reversa, exportação no formato antigo nem cópia permanente do texto anterior (P-17, P-29). (US-007, C-01)
- **FR-172**: Gravação e arquivo DEVEM conter só os dados de entrada de cada objeto (FR-020 e origem das medidas, se aprovada), e NUNCA malhas, vértices, materiais ou outro recurso gráfico. (US-007)
- **FR-173**: A leitura DEVE recusar o arquivo inteiro na primeira falha de objeto, sem corrigir, descartar ou aproveitar parte, como na SPEC-004. (US-007)
- **FR-174**: A mesma casa DEVE dar o mesmo texto, qualquer que seja a ordem das operações que a produziram, e ler e gravar de novo DEVE dar o mesmo texto. (US-007)
- **FR-175**: Dados gravados em formato novo NÃO DEVEM ser apagados ou sobrescritos por uma versão anterior do app aberta em outra aba. (EC-49)

**Fundação para a SPEC-006**

- **FR-180**: A base de objetos DEVE expor, sem cena nem navegador, para cada objeto: volume envolvente, quatro cantos da projeção no chão, base e topo em relação ao plano de referência, direção da frente e ambiente do ponto de referência. (US-012)
- **FR-181**: Esses valores DEVEM ser os mesmos usados nesta spec para desenhar o destaque, posicionar a cópia e conferir a fidelidade, e NÃO DEVEM ser criadas outras abstrações para a SPEC-006. (US-012, NFR-007)
- **FR-182**: A interface pública da base de objetos DEVE ser fixada por teste de contrato e documentada com exemplo executável, como `@repo/editor`. (US-012)

**Organização da entrega**

- **FR-190**: A SPEC-005 DEVE ser uma só, entregue em etapas e pull requests incrementais, cada um funcional, com testes, segurança, acessibilidade, documentação, evidência e CI verde. A divisão definitiva é do plano.
- **FR-191**: Uma extensão do Geometry Core, do renderer ou de contratos existentes, se necessária, DEVE vir em um PR 0 isolado, com justificativa, aprovação explícita do responsável e testes de regressão.
- **FR-192**: A SPEC-006 só DEVE começar depois do encerramento formal desta.

### Security & Privacy Requirements

> Referências: OWASP Top 10, ASVS e Cheat Sheet Series, nas versões vigentes no planejamento. Não há rede nem backend. Os riscos novos são dados de
> objetos no arquivo e na gravação, quantidade e complexidade de objetos, nomes livres e o primeiro arraste.

- **SEC-001**: Todo valor de objeto, digitado, gravado ou importado, DEVE ser não confiável até ser validado. `NaN`, infinito, texto e valores fora dos limites DEVEM ser recusados antes de compor um estado.
- **SEC-002**: Nenhum objeto não validado DEVE chegar à cena, ao histórico ou à gravação. O tipo estático dos dados NÃO DEVE ser prova.
- **SEC-003**: A definição de um tipo DEVE vir só do catálogo interno. Arquivo e gravação DEVEM citar o tipo por identificador e versão, e NUNCA trazer forma, script, shader, URL, caminho, imagem ou código.
- **SEC-004**: Quantidade de objetos, complexidade por objeto, complexidade total, tamanho do texto gravado, histórico e recursos gráficos DEVEM ter teto. Repetir operações NÃO DEVE consumir memória sem limite.
- **SEC-005**: Cor só em formato fechado. Texto livre NÃO DEVE chegar a estilo, marcação ou cena.
- **SEC-006**: Nomes de objetos e tipos citados em mensagens de erro DEVEM ser exibidos só como texto, em todas as regiões, e ter tamanho limitado.
- **SEC-007**: Identificadores gravados DEVEM ter formato e tamanho limitados. Identidade manipulada, repetida ou que colida com outra entidade DEVE recusar o arquivo.
- **SEC-008**: Chaves como `__proto__`, `constructor` e campos a mais NÃO DEVEM mudar nenhum objeto fora da casa nem ser aceitos.
- **SEC-009**: A CSP, os cabeçalhos e as verificações existentes NÃO DEVEM ser enfraquecidos. A pré-visualização do catálogo NÃO DEVE exigir origem externa nem exceção nova.
- **SEC-010**: Nada dos objetos, nomes ou posições DEVE sair do navegador, ir para o console ou aparecer no endereço da página.
- **SEC-011**: O plano DEVE atualizar a análise de ameaças da gravação e da importação com os dados de objetos, e a do consumo de recursos gráficos.
- **SEC-012**: Um arquivo importado inválido NÃO DEVE mudar casa, histórico ou gravação.
- **SEC-013**: Dependência nova DEVE ter necessidade demonstrada e passar pela avaliação da SPEC-001.
- **SEC-014**: Os limites técnicos, inclusive o envelope de coordenadas, DEVEM ser conferidos em todo dado lido, gravado ou importado, e não só nas operações da interface. Um arquivo com um objeto fora deles DEVE ser recusado por inteiro (P-25).

### Non-Functional Requirements

- **NFR-001 (Precisão)**: Um valor digitado DEVE chegar ao objeto sem erro maior que o da conversão de unidades da SPEC-004, com precisão de 1 mm, inclusive nos 5 mm do tapete, e o desenho DEVE caber no volume envolvente com até 1 mm de diferença (FR-029, FR-032). O giro em múltiplos de 90° DEVE dar cantos exatos, sem resíduo numérico que mude uma comparação.
- **NFR-002 (Determinismo)**: O mesmo estado e a mesma sequência de operações DEVEM dar o mesmo resultado, a mesma forma e o mesmo texto gravado, sem relógio, acaso ou ordem de listas. A geração de identidade DEVE ser testável de forma reproduzível (D-03).
- **NFR-003 (Acessibilidade)**: WCAG 2.2 AA, como na SPEC-004. Toda operação essencial DEVE ser possível sem a cena e sem arraste.
- **NFR-004 (Desktop-first)**: Desktop é o principal. A partir de 360 px, por toque, DEVE ser possível abrir o catálogo, inserir, selecionar pela lista, mudar medidas, mover e girar pelo painel, remover e desfazer, sem rolagem lateral. O arraste por toque DEVERIA funcionar.
- **NFR-005 (Desempenho)**: As metas da SPEC-003 e da SPEC-004 DEVEM ser preservadas. As novas, para inserir, selecionar, arrastar, redimensionar, pintar, desfazer, gravar e ler com objetos, DEVEM ser fixadas no plano por benchmarks próprios, inclusive no limite de objetos. Os tetos de percepção estão nos SC-012 a SC-016.
- **NFR-006 (Memória)**: Cem inserções e remoções seguidas NÃO DEVEM aumentar de forma contínua memória ou recursos gráficos. Remover um objeto DEVE liberar os recursos dele.
- **NFR-007 (Manutenibilidade)**: Sem física, solucionador, motor de colisões, hierarquia de objetos, instancing, Web Workers ou abstração para requisitos futuros sem medição ou necessidade registradas.
- **NFR-008 (Linguagem)**: Textos em português, sem coordenadas, "eixo", "offset", "mesh", "bounding box" ou nome de biblioteca.

### Catálogo Aprovado

Os 20 tipos (P-01) e todos os valores abaixo (P-24) foram aprovados em 2026-12-19. Medidas em centímetros, todas externas. As faixas são **limites iniciais do produto**, e não padrões comerciais, ergonômicos ou normativos. Todos os objetos têm posição independente e elevação editável de 0 a 10 m (P-02, P-23), e a elevação inicial é só uma conveniência da inserção, sem vínculo.

**Medidas**

| Categoria             | Tipo             | Largura mín · padrão · máx | Profundidade mín · padrão · máx | Altura mín · padrão · máx | Elevação inicial |
| --------------------- | ---------------- | -------------------------- | ------------------------------- | ------------------------- | ---------------- |
| Sala                  | Sofá             | 80 · 200 · 400             | 50 · 90 · 200                   | 40 · 85 · 120             | 0                |
| Sala                  | Poltrona         | 50 · 80 · 150              | 50 · 80 · 150                   | 50 · 90 · 130             | 0                |
| Sala                  | Rack             | 60 · 180 · 300             | 25 · 45 · 70                    | 20 · 55 · 100             | 0                |
| Sala                  | Mesa de centro   | 40 · 100 · 200             | 30 · 60 · 120                   | 20 · 40 · 60              | 0                |
| Sala                  | Televisão        | 40 · 123 · 250             | 2 · 8 · 20                      | 25 · 72 · 150             | 55¹              |
| Quarto                | Cama             | 70 · 145 · 220             | 150 · 200 · 230                 | 30 · 100 · 150            | 0                |
| Quarto                | Guarda-roupa     | 60 · 200 · 400             | 40 · 55 · 80                    | 150 · 220 · 280           | 0                |
| Quarto                | Criado-mudo      | 25 · 45 · 80               | 25 · 35 · 60                    | 30 · 55 · 80              | 0                |
| Quarto                | Cômoda           | 50 · 100 · 200             | 30 · 45 · 70                    | 50 · 85 · 130             | 0                |
| Cozinha               | Geladeira        | 50 · 70 · 100              | 55 · 72 · 90                    | 80 · 185 · 210            | 0                |
| Cozinha               | Fogão            | 45 · 55 · 100              | 50 · 62 · 75                    | 75 · 85 · 110             | 0                |
| Cozinha               | Armário          | 30 · 80 · 300              | 30 · 55 · 70                    | 40 · 85 · 230             | 0                |
| Cozinha               | Mesa             | 60 · 120 · 300             | 60 · 80 · 150                   | 60 · 75 · 110             | 0                |
| Cozinha               | Cadeira          | 35 · 45 · 70               | 35 · 50 · 70                    | 70 · 90 · 120             | 0                |
| Banheiro e lavanderia | Vaso sanitário   | 30 · 37 · 50               | 45 · 65 · 80                    | 35 · 78 · 90              | 0                |
| Banheiro e lavanderia | Gabinete com pia | 40 · 60 · 200              | 30 · 45 · 60                    | 60 · 85 · 100             | 0                |
| Banheiro e lavanderia | Máquina de lavar | 50 · 60 · 80               | 50 · 65 · 80                    | 80 · 100 · 120            | 0                |
| Decoração             | Tapete           | 40 · 200 · 500             | 40 · 140 · 500                  | 0,5 · 1 · 5               | 0                |
| Decoração             | Planta           | 10 · 40 · 150              | 10 · 40 · 150                   | 10 · 120 · 250            | 0                |
| Decoração             | Quadro           | 10 · 60 · 300              | 1 · 3 · 10                      | 10 · 40 · 200             | 120¹             |

¹ A elevação inicial da televisão coincide com a altura padrão do rack, e a do quadro põe a base dele a 1,20 m. Mover o rack não move a televisão.

**Frente, aparência inicial e restrições**

A cor principal é a única personalizável (P-11). As cores das partes fixas são escolhidas com a paleta (D-13), e o contraste de todas é conferido no plano. A frente é sempre o sentido frontal do eixo de profundidade do próprio objeto, e a largura é a medida lateral de quem o olha de frente (P-28). Nos tipos simétricos, essa frente é **fixa**: não depende das proporções e não muda se a pessoa deixar a profundidade maior que a largura (P-24, FR-094).

| Tipo             | Frente                            | Cor principal inicial            | Partes com aparência fixa       | Restrições de forma                                                                 |
| ---------------- | --------------------------------- | -------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------- |
| Sofá             | Assento                           | Grafite `#6b6f72`                | Pés                             | Braços com 15 cm ou 12% da largura, o menor. Sem braços abaixo de 110 cm de largura |
| Poltrona         | Assento                           | Mostarda `#c49a45`               | Pés                             | Sem braços abaixo de 65 cm de largura                                               |
| Rack             | Portas                            | Madeira média `#a0785a`          | Pés e puxadores                 | Sem pés abaixo de 30 cm de altura                                                   |
| Mesa de centro   | Fixa, ao longo da largura²        | Madeira média `#a0785a`          | Nenhuma                         | Tampo e quatro pés nos cantos                                                       |
| Televisão        | Tela                              | Preto `#2b2b2b` (moldura)        | Tela                            | Painel sem pé. Fica suspensa pela elevação. Nenhuma proporção de tela é imposta     |
| Cama             | Pés da cama (cabeceira atrás)     | Linho `#e8dfd0` (colchão)        | Estrutura e cabeceira           | A altura inclui a cabeceira. Sem cabeceira abaixo de 60 cm de altura                |
| Guarda-roupa     | Portas                            | Gelo `#eef0ec`                   | Divisões das portas e puxadores | Número de portas pela largura, cerca de uma a cada 50 cm                            |
| Criado-mudo      | Gaveta                            | Madeira clara `#dcbf9c`          | Puxador                         | Uma gaveta                                                                          |
| Cômoda           | Gavetas                           | Madeira clara `#dcbf9c`          | Puxadores                       | Número de gavetas pela altura, cerca de uma a cada 20 cm                            |
| Geladeira        | Portas                            | Inox `#c9ccce`                   | Puxadores                       | Duas portas a partir de 150 cm de altura, senão uma                                 |
| Fogão            | Forno                             | Inox `#c9ccce`                   | Tampo, bocas e porta do forno   | Quatro bocas abaixo de 70 cm de largura, cinco a partir dela                        |
| Armário          | Portas                            | Gelo `#eef0ec`                   | Puxadores                       | Serve também como armário aéreo, pela elevação                                      |
| Mesa             | Fixa, ao longo da largura²        | Madeira média `#a0785a`          | Nenhuma                         | Tampo e quatro pés nos cantos                                                       |
| Cadeira          | Assento (encosto atrás)           | Madeira média `#a0785a`          | Nenhuma                         | Assento na metade da altura, encosto até o topo                                     |
| Vaso sanitário   | Bacia (caixa atrás)               | Louça `#f4f4f2`                  | Nenhuma                         | Caixa acoplada sempre atrás                                                         |
| Gabinete com pia | Portas                            | Gelo `#eef0ec`                   | Cuba e torneira                 | Cuba centralizada no tampo                                                          |
| Máquina de lavar | Lado oposto ao painel de comandos | Branco `#f4f4f2`                 | Painel e tampa                  | Abertura por cima                                                                   |
| Tapete           | Fixa, ao longo da largura²        | Terracota `#b86b4b`              | Nenhuma                         | Uma placa só                                                                        |
| Planta           | Fixa, ao longo da largura²        | Verde-folha `#5f8a4e` (folhas)   | Vaso                            | Vaso e copa elípticos, inscritos no volume                                          |
| Quadro           | Imagem                            | Azul-petróleo `#3f6e7a` (imagem) | Moldura                         | Moldura com 3 cm ou 10% do menor lado, o menor                                      |

² Frente convencional de tipo simétrico: serve só para giro, direções, cópia e pontos parados ao redimensionar.

Regras para todos os tipos (refinamentos do P-24):

1. As adaptações de forma (número de portas e gavetas, braços, cabeceira, bocas) são determinísticas e decorrem só das medidas. Nenhuma vira parâmetro editável (P-10).
2. Toda parte visível fica dentro das medidas externas informadas (FR-032).
3. Quando a forma não couber, partes internas são simplificadas, e as medidas externas nunca mudam (FR-034).
4. Nenhuma proporção comercial é forçada: uma televisão de 1,00 × 0,90 m é desenhada com essas medidas (FR-037).
5. As combinações extremas (cada medida no mínimo ou no máximo, com as outras no mínimo, no padrão ou no máximo) são validadas, e não só o padrão (SC-004).

### Limites Técnicos

Origem de cada limite do FR-155 (P-03). Nenhum deles depende de colisão ou de contenção. Os valores finais de complexidade e de quantidade são fixados no plano por medição (D-10).

| Limite                          | Valor                                                                                                                                                             | Fundamento                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Envelope técnico de coordenadas | Os quatro cantos da projeção no chão entre −100.000 e +100.000 mm, nas duas direções da planta, medidos a partir da origem fixa das coordenadas do projeto (P-25) | É o mesmo intervalo que o Geometry Core já aceita para os pontos das paredes (`MAX_COORDINATE_MM`). A origem é a do projeto, e não o centro da casa: a cena se recentra na casa para desenhar, mas as coordenadas guardadas não mudam. Por isso o envelope não varia com edições da casa. Ele **não** é o contorno da casa nem dos ambientes |
| Cada medida                     | de 5 mm a 10.000 mm, dentro da faixa do tipo                                                                                                                      | O mínimo evita forma degenerada e cabe o tapete mais fino da faixa. O máximo é a altura máxima de parede (`MAX_WALL_HEIGHT_MM`) e cobre a maior faixa do catálogo                                                                                                                                                                            |
| Elevação                        | de 0 a 10.000 mm                                                                                                                                                  | Igual à elevação máxima da base de parede (`MAX_BASE_ELEVATION_MM`). Sem negativo: nada fica abaixo do plano de referência                                                                                                                                                                                                                   |
| Elevação mais altura            | até 10.000 mm                                                                                                                                                     | Mantém o objeto inteiro na altura que uma parede da casa pode ter                                                                                                                                                                                                                                                                            |
| Giro                            | um valor normalizado (P-07)                                                                                                                                       | Evita representações diferentes do mesmo giro no histórico e no arquivo                                                                                                                                                                                                                                                                      |
| Quantidade                      | 200 objetos, provisório até o benchmark V-01 (P-15)                                                                                                               | Cabe no tamanho máximo da casa gravada com folga (SC-016, SC-020)                                                                                                                                                                                                                                                                            |
| Complexidade                    | por objeto e total, no plano (D-10)                                                                                                                               | Teto separado dos 100.000 triângulos da casa (C-06)                                                                                                                                                                                                                                                                                          |
| Nome                            | de 1 a 100 caracteres                                                                                                                                             | Igual ao nome de ambiente (`MAX_NAME_LENGTH`)                                                                                                                                                                                                                                                                                                |

### Restrições Tecnológicas Impostas

Vêm da Constitution, do `CLAUDE.md` e da solicitação, e não são escolhas desta spec:

- Domínio sem React, Next.js, Three.js ou navegador. Validação de dados externos com Zod, inclusive com `jitless` no navegador (CSP).
- Cena com Three.js, React Three Fiber e Drei, renderizada sob demanda, sem laço contínuo, com liberação de recursos e tratamento de perda de contexto.
- Geometria procedural. GLTF, GLB ou modelo externo só com necessidade demonstrada e aprovação explícita (não pedidos aqui).
- Persistência só local (IndexedDB), sem backend, rede, conta ou nuvem.
- Interface com Tailwind CSS, shadcn/ui, tokens do design system e Lucide.
- Sem dependência nova sem justificativa. TypeScript 6 e React abaixo de 19.4 (ADR-0001, ADR-0002).

### Contrato Atual e o que Muda

| #    | Contrato atual                                                                                                       | Efeito nesta spec                                                                                                            |
| ---- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| C-01 | Arquivo da casa, versão 1, recusa campos não listados (ADR-0010, `house-file.md`)                                    | Objetos exigem versão nova do envelope, leitura da 1 e ADR. O projeto da SPEC-002 continua sem mudança                       |
| C-02 | Fora do escopo da SPEC-004: "arrastar elementos na cena". FR-025 dela: arrastar move a câmera                        | O arraste de objetos é novo e precisa conviver com a câmera sem violar o FR-025 (P-06, D-06)                                 |
| C-03 | Renderer: "qualquer mudança no projeto refaz a cena inteira"; `effects.kind` só tem `geometry`, `data`, `appearance` | Operações de objeto não podem refazer a casa (FR-005). Precisam de efeito próprio e de atualização só do objeto (D-04, D-05) |
| C-04 | Seleção só de `wall`, `face`, `room` e `opening`                                                                     | Ganha o tipo objeto (FR-060)                                                                                                 |
| C-05 | `@repo/editor` aceita só `@repo/geometry`, `zod` e ele mesmo, com lista exata de símbolos públicos                   | Onde vivem as regras de objetos é o D-01. Qualquer símbolo novo muda o teste de contrato                                     |
| C-06 | Teto de 100.000 triângulos da casa                                                                                   | Objetos precisam de teto próprio (FR-035), e não devem consumir o da casa                                                    |
| C-07 | `MAX_HOUSE_CHARACTERS` = 2.097.152 e arquivo até 4.194.304 bytes                                                     | O limite de objetos (P-15) precisa caber neles com folga, por medição                                                        |

A instrução desta etapa ("não modificar Geometry Core, renderer e editor") vale para o `/speckit-specify`. A implementação vai mudar `@repo/editor`, `apps/web` e, conforme o D-01 e o D-04, possivelmente o renderer. Até onde foi conferido, o Geometry Core não precisa de extensão: o polígono de cada ambiente vem da análise, e a localização de um ponto em polígono já é pública (`/primitives`, `/relations`). O plano confirma.

### Decisões Delegadas ao Planejamento

| #    | Decisão                                                                                                                                                                    |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-01 | Onde vivem tipos, instâncias, operações e limites: dentro de `@repo/editor` ou num pacote novo. Justificar por isolamento, reutilização ou testabilidade (Constitution II) |
| D-02 | Onde vive a geração procedural das formas (dados de cena, sem React), e como se conecta ao renderer sem acoplar editor e renderer                                          |
| D-03 | Formato e geração das identidades de objeto, inclusive se compartilham o espaço de identidade das entidades da casa (EC-45), de forma determinística e testável            |
| D-04 | Como uma operação de objeto declara seu efeito sem refazer a casa, e como a intenção (ADR-0009) se aplica aos objetos                                                      |
| D-05 | Atualização da cena por objeto, compartilhamento de materiais e geometria, e descarte ao remover, com contagem de recursos                                                 |
| D-06 | Como distinguir arraste de objeto e arraste de câmera em mouse, trackpad e toque                                                                                           |
| D-07 | Se passos seguidos de mover ou girar pelo teclado formam um só passo do histórico, e com que regra                                                                         |
| D-08 | Representação interna do giro e sua normalização, coerente com a ADR-0004                                                                                                  |
| D-09 | Tratamento de caracteres de controle e de espaços nos nomes                                                                                                                |
| D-10 | Tetos de complexidade por objeto e totais, e o limite de objetos, por benchmark reproduzível                                                                               |
| D-11 | Teto de memória do histórico com objetos, por medição, e se o compartilhamento de conteúdo entre passos (ADR-0009) basta                                                   |
| D-12 | Versão do envelope, leitura da versão 1, versão por tipo e ADR                                                                                                             |
| D-13 | Paleta de cores de objetos, com contraste conferido, e atualização do design system                                                                                        |
| D-14 | Pré-visualização do catálogo: desenho gerado pelo app, sem arquivo externo, e sem baixar o código 3D antes da hora                                                         |
| D-15 | Como manter a abertura de `/visualizacao` sem regressão, carregando catálogo e formas sob demanda                                                                          |

### Decisões de Produto

Todos os pontos, P-01 a P-29, foram decididos pelo responsável em 2026-12-19, com os refinamentos registrados em "Clarifications". O P-15 tem condição a cumprir no plano.

| #    | Pergunta                                    | Opções                                                                                                  | Recomendação e consequência                                                                                                                                                                                      | Onde está                                 |
| ---- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| P-01 | Composição do catálogo                      | A) 20 tipos; B) 12 prioritários; C) 20 com variações                                                    | **Decidido (2026-12-19): A.** Variações por medida, sem presets nem variações comerciais                                                                                                                         | FR-010, Catálogo Aprovado                 |
| P-02 | Tipos de apoio                              | A) posição independente com elevação; B) A + associação a parede; C) B + objetos sobre objetos          | **Decidido (2026-12-19): A.** Sem associação, hierarquia, cascata, gravidade nem encaixe. Objetos podem ficar suspensos                                                                                          | FR-100 a FR-104, FR-124                   |
| P-03 | Objetos fora dos ambientes                  | A) livre nos limites técnicos; B) ponto de referência dentro da casa; C) nenhuma parte fora do ambiente | **Decidido (2026-12-19): A.** Ambiente do ponto de referência ou "Fora dos ambientes" só como contexto. Nunca recusar por colisão, sobreposição ou contenção                                                     | FR-085 a FR-088, EC-20                    |
| P-04 | Avisos espaciais nesta spec                 | A) nenhum; B) avisos neutros                                                                            | **Decidido: A.** Continuam as mensagens de validação estrutural, de medidas e de limites                                                                                                                         | FR-152, FR-153                            |
| P-05 | Posição inicial                             | A) prioridade de ambientes e ponto interno; B) centro da casa; C) clicar na cena                        | **Decidido: A**, na ordem: selecionado, do objeto selecionado, da visão interna, escolha explícita. Ponto interno determinístico                                                                                 | FR-051, EC-03 a EC-05                     |
| P-06 | Arraste                                     | A) só objeto selecionado, vistas superior e 3D; B) todos os modos; C) sem arraste                       | **Decidido: A.** Elevação e giro preservados, sem refazer a forma                                                                                                                                                | FR-081, FR-082, FR-089                    |
| P-07 | Giro                                        | A) 90° e graus inteiros; B) alça livre; C) 15°                                                          | **Decidido: A**, com normalização determinística                                                                                                                                                                 | FR-091, FR-092                            |
| P-08 | O que fica parado ao mudar uma medida       | A) centro; B) centro lateral, face traseira e base; C) canto escolhido                                  | **Decidido: B**, na orientação do objeto, mesmo girado. Frente e trás para todos os tipos                                                                                                                        | FR-071, Catálogo Aprovado                 |
| P-09 | Direções de mover                           | A) relativas ao objeto; B) relativas à tela                                                             | **Decidido: A**, passos de 10 cm e 1 cm. Esquerda e direita seguem o P-28                                                                                                                                        | FR-080                                    |
| P-10 | Parâmetros próprios de tipo                 | A) nenhum; B) alguns                                                                                    | **Decidido: A**                                                                                                                                                                                                  | FR-073                                    |
| P-11 | Regiões de cor                              | A) uma cor principal; B) cor por parte                                                                  | **Decidido: A.** Partes secundárias podem ser fixas                                                                                                                                                              | FR-110                                    |
| P-12 | Origem das medidas                          | A) por medida; B) não guardar                                                                           | **Decidido: A**, preservada em todos os fluxos, com "Restaurar medidas padrão". Origem não é confirmação                                                                                                         | FR-026 a FR-028                           |
| P-13 | Posição da cópia                            | A) à direita, 10 cm; B) mesmo lugar; C) diagonal                                                        | **Decidido: A**, 10 cm entre limites laterais, recusa fora dos limites, sem buscar outra posição                                                                                                                 | FR-120, EC-53                             |
| P-14 | Nome inicial                                | A) numerado e editável; B) só o tipo                                                                    | **Decidido: A.** Nome nunca é identificador                                                                                                                                                                      | FR-112                                    |
| P-15 | Quantidade máxima                           | A) 200; B) outro valor                                                                                  | **Decidido com condição: 200 provisório**, validado por benchmark. No limite, só inserir e duplicar são impedidos. Sem truncar arquivos. Se a medição não sustentar, nova decisão                                | FR-154, SC-020                            |
| P-16 | Objetos depois de editar a casa             | A) nada muda; B) empurrar; C) remover; D) avisar                                                        | **Decidido: A.** Só o ambiente de referência é recalculado                                                                                                                                                       | FR-131, US-010                            |
| P-17 | Compatibilidade                             | A) ler a 1, gravar na nova; B) manter a 1 sem objetos                                                   | **Decidido: A**, preservando por inteiro os dados anteriores. Como, no P-29                                                                                                                                      | FR-171, EC-40, EC-49                      |
| P-18 | Delete                                      | A) sim, sem diálogo; B) só botão                                                                        | **Decidido: A**, só no contexto de seleção, nunca em campo, diálogo ou operação temporária                                                                                                                       | FR-122, EC-54                             |
| P-19 | Aviso                                       | Texto fixo                                                                                              | **Decidido**: "Você pode posicionar e personalizar os objetos livremente. O sistema ainda não verifica se eles cabem no ambiente, se existem colisões ou se a circulação está livre." Permanente e não intrusivo | FR-045, SC-019                            |
| P-20 | Exemplo original                            | A) sem objetos; B) com objetos                                                                          | **Decidido: A**, com confirmação, sugestão de exportar e histórico reiniciado                                                                                                                                    | FR-133                                    |
| P-21 | Sessão com pessoa de fora                   | A) sim; B) não                                                                                          | **Decidido: A**, com tarefas, resultados e dificuldades. Sem participante, pendente                                                                                                                              | SC-022                                    |
| P-22 | Seleção múltipla                            | A) não; B) sim                                                                                          | **Decidido: A**, sem grupos nem operações coletivas                                                                                                                                                              | Fora do Escopo                            |
| P-23 | Plano de referência da elevação             | A) elevação zero global; B) base da parede; C) nível por ambiente                                       | **Decidido: A.** Elevação = distância até a base inferior do objeto                                                                                                                                              | FR-103, EC-38                             |
| P-24 | Medidas, aparência e restrições do catálogo | A) as tabelas; B) ajustes                                                                               | **Decidido: A**, com oito refinamentos. Faixas são limites iniciais do produto, e não padrões comerciais, ergonômicos ou normativos                                                                              | Catálogo Aprovado, FR-022, FR-029, FR-037 |
| P-25 | Envelope da posição                         | A) projeção inteira no envelope; B) só o ponto                                                          | **Decidido em definitivo: A.** Envelope fixo de ±100.000 mm na origem canônica, conferido nos quatro cantos em toda operação e na importação                                                                     | FR-155, FR-156, EC-21, EC-39              |
| P-26 | Lista de objetos                            | A) por ambiente; B) por nome; C) por categoria                                                          | **Decidido: A**, derivada, com "Fora dos ambientes"                                                                                                                                                              | FR-042, FR-087                            |
| P-27 | Trazer de volta                             | A) "Levar para o ambiente…"; B) enquadrar; C) nada                                                      | **Decidido: A**, só a posição no chão, um passo, sem buscar posição livre                                                                                                                                        | FR-088, EC-55                             |
| P-28 | Esquerda e direita de um objeto             | A) de quem olha de frente; B) do próprio objeto                                                         | **Decidido: A**, locais ao objeto, com o giro, sem depender da câmera                                                                                                                                            | FR-094, FR-080, FR-120                    |
| P-29 | Migração da gravação na versão 1            | A) gravar a nova no mesmo registro; B) guardar cópia da 1                                               | **Decidido: A**, substituindo só depois de validar e gravar com sucesso. Sem migração reversa nem cópia                                                                                                          | FR-171, EC-57, EC-61, EC-62               |

#### P-16 em detalhe (decidido: A)

**Pergunta.** Quando a pessoa edita a casa com objetos dentro (desloca, engrossa ou muda a altura de uma parede, muda o tamanho ou a posição de uma abertura, renomeia um ambiente, pinta, desfaz ou refaz), o que acontece com os objetos?

| Opção        | O que acontece                                                                                                                                        | Implicações                                                                                                                                                                                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A (decidida) | Nada muda nos objetos: posição, giro, medidas, elevação e cor ficam iguais. O ambiente mostrado no painel e na lista é recalculado, porque é derivado | Coerente com o P-02 (sem vínculo) e o P-03 (posição livre). Nenhum movimento sem a ação da pessoa e nenhuma perda. Um objeto pode passar a atravessar uma parede, ficar fora do ambiente ou sob uma porta, sem aviso (P-04). Desfazer a edição da casa devolve a situação anterior |
| B            | Objetos que ficam dentro de uma parede são empurrados para fora                                                                                       | Exige detecção de colisão e regra de empurrar, que são da SPEC-006. Move objetos sem a pessoa pedir, e o resultado pode ser outra colisão                                                                                                                                          |
| C            | Objetos que ficam fora de qualquer ambiente são removidos                                                                                             | Perda silenciosa de dados, contra o P-03 e a Constitution                                                                                                                                                                                                                          |
| D            | Nada muda, mas um aviso lista os objetos afetados                                                                                                     | Exige a mesma detecção do B e contradiz o P-04, já decidido                                                                                                                                                                                                                        |

### Condições a Verificar no Planejamento e na Implementação

Não são pontos em aberto de produto. São condições das decisões, que o plano e a implementação precisam cumprir e registrar em `validation/`:

| #    | Condição                                                                                                                              | Origem              | Se não for cumprida                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------------- |
| V-01 | Benchmark reproduzível com 200 objetos, de tipos e complexidades diferentes, para cena, arraste, gravação, leitura e histórico        | P-15                | Levar os resultados ao responsável para nova decisão, sem reduzir o limite em silêncio |
| V-02 | Contraste das cores principais e das partes fixas, e acessibilidade dos novos controles, pelas três verificações de design do projeto | P-24 (8), D-13      | Ajustar a paleta, com nova aprovação se mudar uma cor aprovada                         |
| V-03 | Teste de fidelidade nas 27 combinações por tipo, com giros                                                                            | P-24 (7), SC-004    | Corrigir a forma, nunca a faixa                                                        |
| V-04 | Ponto interno determinístico em ambientes côncavos e com reentrância                                                                  | P-05, P-27          | Bloqueia a inserção                                                                    |
| V-05 | Abertura de `/visualizacao` sem regressão acima de 15 ms                                                                              | SC-012              | Carregar mais sob demanda antes de seguir                                              |
| V-06 | ADR do formato novo, com a migração da versão 1 e a falha na primeira gravação                                                        | P-29, C-01          | Bloqueia o PR que grava objetos                                                        |
| V-07 | Análise de ameaças atualizada para arquivo, gravação, nomes, envelope e consumo gráfico                                               | SEC-011             | Bloqueia a publicação                                                                  |
| V-08 | O tapete, com a base no plano dos pisos, não pode tremular nem sumir na cena sem sair das medidas                                     | P-24 (1), FR-032    | Resolver no desenho, sem mudar a elevação gravada                                      |
| V-09 | Objetos a até 100 m da origem: dizer se ficam visíveis em cada modo. Os que a câmera não alcançar continuam recuperáveis pela lista   | P-25                | Registrar como limitação, sem mudar o enquadramento                                    |
| V-10 | Posições resultantes de redimensionar e duplicar objetos girados ficam determinísticas, e os múltiplos de 90° são exatos              | P-08, P-13, NFR-001 | Bloqueia as operações afetadas                                                         |
| V-11 | Pendências herdadas: sessão externa (T107, e a do P-21), teclado no Firefox e no Safari reais (T108) e Edge (T113)                    | SPEC-004, P-21      | Registrar como pendente, sem declarar sucesso                                          |

### Consequências das Decisões

1. **Nada diz se o objeto cabe.** Com P-03, P-04 e P-16, a casa pode ter objetos atravessando paredes, sobrepostos ou fora dela, todos válidos. O texto do P-19 e a SPEC-006 respondem a isso.
2. **Sem vínculo, nada acompanha nada (P-02, decidido).** Mover uma parede não leva o quadro, mover o rack não leva a TV, e remover a mesa deixa o vaso de flores suspenso. A pessoa move cada objeto.
3. **A face traseira parada (P-08) faz o ponto de referência andar ao mudar a profundidade.** O painel não mostra o ponto de referência, e por isso isso não aparece como mudança de posição. "Restaurar medidas padrão" segue a mesma regra.
4. **A versão nova do arquivo não abre em versão anterior do app.** Exportar continua sendo a única cópia independente.
5. **Medidas padrão ficam marcadas (P-12).** O orçamento e a validação futuros não podem tratar uma medida padrão como a do produto.
6. **A lista vira o caminho para objetos perdidos (P-03, decidido).** Um objeto pode ir para longe da casa, fora do enquadramento das câmeras. A lista (P-26) e a ação do P-27 respondem a isso.
7. **"Fora dos ambientes" e o nome do ambiente olham só um ponto.** Um sofá com o centro na sala e metade no corredor aparece como "na sala". O texto é contexto, e não garantia (FR-086).
8. **O envelope técnico é grande e fixo (P-25).** Um objeto pode ficar a dezenas de metros da casa. A lista (P-26) e "Levar para o ambiente…" (P-27) são o caminho de volta.
9. **"Informada por você" não é "revisada".** A origem (P-12) diz quem deu o valor, e não que ele foi medido no produto real.

### Conformidade com a Constitution e Conflitos Identificados

| Princípio                | Como esta spec atende                                                                                                   |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| I. Simplicidade          | Formas simples, sem física, colisão, hierarquia, instancing ou Web Workers. Catálogo e apoio decididos pelo responsável |
| II. Domínio independente | Objetos como dados versionados da casa. Cena derivada. Movimento em andamento fora do projeto. Histórico único          |
| III. Precisão            | Milímetros, sem arredondamento intermediário, faixas e limites explícitos, fidelidade de 1 mm, nada mudado em silêncio  |
| IV. IA                   | Não se aplica. Origem das medidas tratada pelo P-12                                                                     |
| V. Security by Design    | SEC-001 a SEC-013. Arquivo com dados de objetos é a fronteira de confiança que muda, com ameaças atualizadas (SEC-011)  |
| VI. Privacidade          | Nada sai do navegador. Objetos revelam uso dos cômodos, e são tratados como a planta                                    |
| VII. UX e acessibilidade | Tudo sem cena e sem arraste, WCAG 2.2 AA, 360 px, estética Minimalist 3D                                                |
| VIII. Contratos tipados  | Dados externos validados em tempo de execução, interface pública fixada por teste                                       |
| IX. Testabilidade        | Valores feitos à mão, fixtures novas, fidelidade conferida sem cena, contrato público                                   |
| X. Spec-driven           | Esta spec, ADR do formato novo e PR 0 para qualquer extensão                                                            |

Conflitos: nenhum com a Constitution. Os conflitos com contratos existentes são C-01 a C-07.

### Dependências e Pendências Herdadas

| Pendência                                                                       | Origem      | Efeito aqui                                                             |
| ------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------- |
| Sessão com pessoa de fora (T107): SC-014 e SC-031 não medidos                   | SPEC-004    | Continua pendente. O P-21 decide uma sessão própria                     |
| Teclado no Firefox e no Safari reais não conferido (T108)                       | SPEC-004    | Esta spec acrescenta atalhos e foco, e aumenta o peso dessa conferência |
| Edge não conferido (T113)                                                       | SPEC-004    | Continua                                                                |
| Abertura de `/visualizacao` em cerca de 484 ms para a meta aceita de 510 ms     | SPEC-004    | Pouca folga. Catálogo e formas devem carregar sob demanda (D-15)        |
| Alteração geométrica de cerca de 0,5 s na grade de 1.000 junções                | SPEC-003/4  | Operações de objeto não podem herdar esse custo (FR-005)                |
| Leitor de tela real, toque em aparelho real e máquina mais lenta não conferidos | SPEC-003/4  | Pesam mais com arraste e catálogo                                       |
| Dependabot com atualizações abertas (PRs #38 a #41)                             | Repositório | Fora desta spec, mas podem mudar a base antes do plano                  |

### Organização da Entrega

As etapas 005.1 a 005.10 e os PRs 1 a 5 da solicitação são viáveis. Recomendações ao plano, sem decidi-las:

| #   | Ajuste                                                                                                                                    | Motivo                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| A1  | PR 0 só se o plano provar que falta algo no Geometry Core ou no renderer. Pela conferência feita, o Geometry Core não precisa de extensão | Não abrir PR vazio (Constitution I)                                          |
| A2  | Formato novo do arquivo e leitura da versão 1 no PR 1, com a primeira inserção, e não no PR 4                                             | Sem isso, recarregar perde os objetos, ao contrário do que a casa já garante |
| A3  | Histórico com a primeira inserção, no PR 1                                                                                                | Como o A2 da SPEC-004: inserir sem desfazer não é demonstrável               |
| A4  | Juntar 005.3, 005.4 e 005.5 em uma etapa de formas, com teste de fidelidade comum                                                         | A regra de fidelidade é a mesma para todos os tipos                          |
| A5  | Medir a abertura e o arraste já no PR 3, e não só na 005.10                                                                               | A abertura está com pouca folga                                              |
| A6  | Arraste em etapa própria dentro do PR 3, depois de mover pelo painel                                                                      | É o maior risco de interação e não pode bloquear o resto                     |

### Riscos

| Risco                                                                 | Tratamento                                                    |
| --------------------------------------------------------------------- | ------------------------------------------------------------- |
| A pessoa ler "inserido" como "cabe" ou "pode comprar"                 | FR-045, FR-153, P-19                                          |
| Medida padrão confundida com a do produto                             | P-12 e texto no painel                                        |
| Arraste de objeto e de câmera se confundirem                          | P-06, D-06, FR-084 e testes com mouse, trackpad e toque reais |
| Operações de objeto refazerem a casa e herdarem o custo de 0,5 s      | FR-005, D-04, D-05 e contagem de reconstruções (SC-013)       |
| Muitos objetos estourarem a GPU, a memória, o histórico ou a gravação | FR-035, FR-154, SEC-004, D-10, D-11                           |
| Forma "esticada" que não corresponde às medidas                       | FR-032, FR-033 e teste de fidelidade por tipo                 |
| Catálogo atrasar a abertura do editor                                 | D-15 e SC-012                                                 |
| Formato novo tornar arquivos da SPEC-004 ilegíveis                    | FR-171, P-17 e teste com arquivos reais da versão 1           |
| Objeto perdido longe da casa ou dentro de parede                      | FR-087, P-26, P-27 e SC-023                                   |
| Escopo crescer para validação espacial ou CAD                         | FR-152, P-04 e "Fora do Escopo"                               |
| PR 3 crescer demais                                                   | A6 e revisão de tamanho antes de abrir                        |

### Limitações Conhecidas

- O editor não diz se o objeto cabe, passa por portas, colide ou deixa espaço de circulação.
- Formas simplificadas: reconhecíveis, mas sem detalhe de modelo, gaveta, porta que abre ou tecido.
- Um objeto tem uma cor principal (P-11 A).
- Sem vínculo com paredes ou com outros objetos (P-02): mover a parede ou o rack não leva o quadro ou a TV, e um objeto pode ficar suspenso.
- Um objeto muito longe da casa pode ficar fora do que a câmera mostra. Ele continua na lista e pode ser trazido de volta (P-25, V-09).
- O ambiente mostrado é o do ponto de referência. Um objeto pode estar em parte em outro ambiente sem que a tela diga.
- Sem seleção múltipla, agrupamento, alinhamento ou encaixe automático.
- O histórico continua só na sessão.
- O dado gravado e o arquivo não são cifrados, e agora também revelam como a casa é mobiliada.
- Continuam as limitações da SPEC-003 e da SPEC-004.

### Fora do Escopo

- **Validação espacial**: colisão, sobreposição, encaixe, circulação, abertura de portas, distâncias mínimas, recomendação, reorganização e encaixe automático (SPEC-006).
- **Modelagem**: editor genérico 3D, giro em outros eixos, formas livres, importação de modelos 3D, GLTF e GLB.
- **Comércio**: catálogo comercial, marcas, lojas, preços, estoque, marketplace, orçamento e cálculo de materiais.
- **Visual**: fotorrealismo, texturas complexas, animação de móveis, portas e gavetas que abrem.
- **Simulação**: física, gravidade e simulação estrutural.
- **Conveniências**: seleção múltipla, grupos, copiar entre casas, alinhamento automático.
- **Plataforma**: IA, upload e interpretação de plantas, múltiplos pavimentos, backend, NestJS, PostgreSQL, Redis, BullMQ, S3, MinIO, autenticação, nuvem, colaboração, pagamentos e assinaturas.

### Key Entities

- **Tipo de objeto**: identificador estável, versão, nome, categoria, medidas iniciais, faixa por medida, elevação inicial, cor padrão e regras de forma. Interno ao produto, nunca gravado por inteiro.
- **Objeto (instância)**: identidade, tipo e versão do tipo, nome, largura, profundidade, altura, origem das medidas (P-12), posição do ponto de referência, giro, elevação e cor opcional. Parte da casa.
- **Casa**: projeto (SPEC-002, sem mudança), aparência (SPEC-004) e objetos, validados, gravados e desfeitos juntos.
- **Limites do objeto**: volume envolvente, projeção no chão, base, topo, frente e ambiente do ponto de referência. Derivados, nunca gravados.
- **Movimento em andamento**: objeto, posição ou giro provisório e ponto de partida. Só na interface, descartado ao soltar ou cancelar.
- **Passo do histórico**: o mesmo da SPEC-004, agora com o conjunto de objetos e uma descrição com o nome do objeto.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: 100% dos tipos aprovados no P-01 podem ser encontrados por categoria e por busca, e inseridos só com o teclado.
- **SC-002**: Na casa mobiliada de teste, 100% dos objetos podem ser selecionados pela lista, só com o teclado, e 100% dos visíveis, pela cena.
- **SC-003**: Zero arrastes de câmera mudam a seleção ou movem um objeto, e zero arrastes de objeto movem a câmera.
- **SC-004**: Para cada tipo, em todas as combinações de cada medida no mínimo, no padrão e no máximo (27 por tipo), e em giros de 0°, 90°, 45° e 359°, os limites do desenho diferem do volume envolvente feito à mão em até 1 mm, nenhuma parte sai dele, e a forma é gerada sem falha.
- **SC-005**: 100% das medidas aplicadas são iguais às digitadas, depois da conversão, em casa, gravação, arquivo, desfazer e refazer. Zero medidas mudam sem ação da pessoa.
- **SC-006**: 100% das operações inválidas previstas são recusadas com casa, objetos, histórico, gravação e cena iguais aos de antes, e com mensagem que cita a medida e a faixa.
- **SC-007**: Em sequências geradas de até 100 operações misturando casa e objetos, todo estado confirmado é válido, desfazer tudo devolve a casa inicial idêntica, e refazer tudo, a final.
- **SC-008**: Depois de remover e desfazer, o objeto tem a mesma identidade e as mesmas propriedades em 100% dos casos.
- **SC-009**: Zero objetos mudam em qualquer operação da SPEC-004, e o resultado de cada operação da SPEC-004 é igual com e sem objetos.
- **SC-010**: Exportar e abrir em seguida devolve casa e objetos idênticos em 100% dos casos, e 100% dos arquivos e gravações da versão 1 de teste abrem sem objetos.
- **SC-011**: 100% dos arquivos hostis ou inválidos de teste (tipo desconhecido, versão de tipo desconhecida, identidade repetida, medida inválida, campo a mais, `__proto__`, acima do limite) são recusados, e casa, histórico e gravação ficam idênticos.
- **SC-012**: Abrir `/visualizacao` numa casa sem objetos não fica mais de 15 ms acima da `main` pela mediana, pelo método da T112 da SPEC-004, e abrir o catálogo pela primeira vez não atrasa a abertura do editor.
- **SC-013**: Zero reconstruções da casa (validação, análise ou cena da casa) acontecem em inserir, mover, girar, redimensionar, pintar, renomear, duplicar ou remover objetos, contadas por teste.
- **SC-014**: Inserir, selecionar, aplicar uma medida, girar, pintar, duplicar, remover, desfazer e refazer um objeto mostram o resultado em até 100 ms na casa de referência com o limite de objetos, na máquina de referência.
- **SC-015**: Durante o arraste com o limite de objetos, o percentil 95 do tempo de quadro fica em até 33 ms na máquina de referência.
- **SC-016**: Gravar e ler a casa com o limite de objetos ficam dentro das metas fixadas no plano (NFR-005), e o texto gravado fica abaixo da metade do limite de tamanho da casa gravada (2.097.152 caracteres).
- **SC-017**: Depois de 100 ciclos de inserir e remover, a contagem de recursos gráficos e a memória voltam ao nível inicial, com a tolerância definida no plano.
- **SC-018**: 100% dos fluxos das US-001 a US-009 são feitos só com o teclado, e a 360 px por toque, sem arraste e sem rolagem lateral.
- **SC-019**: Zero textos da interface afirmam que um objeto cabe, passa ou está bem posicionado, e o texto do P-19 está visível, sem bloquear nada, no catálogo e no painel do objeto.
- **SC-020**: Com o limite de objetos, cada um no maior tamanho e no tipo mais complexo, a casa grava, abre, exporta e importa sem falha, dentro dos tetos de complexidade e de memória do plano.
- **SC-021**: Para 100% dos objetos das fixtures, volume envolvente, projeção no chão, base, topo, frente e ambiente do ponto de referência são iguais aos valores feitos à mão.
- **SC-022**: Uma pessoa sem formação técnica, numa sessão de 15 minutos, insere, ajusta as medidas, posiciona e gira três objetos sem ajuda. Tarefas, resultados e dificuldades ficam registrados. Sem participante, fica pendente, sem evidência inventada (P-21).
- **SC-023**: 100% dos objetos fora dos ambientes, longe da casa, cobertos ou dentro de paredes nas fixtures são encontrados pela lista, selecionados, movidos e removidos só com o teclado, sem vê-los na cena.
- **SC-024**: Em 100% dos casos das fixtures, duplicar, desfazer, refazer, gravar, exportar e importar preservam a origem de cada medida, e restaurar as medidas padrão devolve os valores e a origem do catálogo.
- **SC-025**: 100% das operações e leituras de teste que levariam um canto para fora do envelope técnico são recusadas, e 100% das que ficam dentro, inclusive fora da casa, são aceitas.
- **SC-026**: Com um objeto a 90 m da casa, as câmeras iniciais e "ver a casa inteira" mostram o mesmo enquadramento que sem ele.
- **SC-027**: 100% das gravações e arquivos da versão 1 de teste abrem com projeto, aparência, cotas, origens e confirmações equivalentes aos originais, e, numa falha simulada da primeira gravação nova, o registro da versão 1 fica idêntico.
- **SC-028**: Com uma gravação da versão 1, abrir, selecionar, mover a câmera, arrastar e cancelar, e tentar uma operação recusada deixam o armazenamento byte a byte igual. A primeira alteração confirmada e válida grava o formato novo.
- **SC-029**: Para cada tipo simétrico, com a profundidade maior que a largura, a direção da frente, a posição da cópia e as direções de mover são as mesmas do caso com a largura maior, nos giros de 0°, 90° e 45°.

### Fixtures Previstas

A Fixture F e todas as anteriores ficam sem mudança. As novas, com nomes definidos no plano e valores esperados feitos à mão antes do código:

| Fixture                                                                     | Estrutura válida | Conflito para a SPEC-006 |
| --------------------------------------------------------------------------- | ---------------- | ------------------------ |
| Casa F mobiliada, com um objeto de cada tipo                                | Sim              | Não                      |
| Medidas personalizadas, mínimas e máximas                                   | Sim              | Não                      |
| Giros de 0°, 90°, 180°, 270°, 45° e 359°                                    | Sim              | Não                      |
| Várias instâncias do mesmo tipo                                             | Sim              | Não                      |
| Objetos encostados em paredes                                               | Sim              | Não                      |
| Objetos sobrepostos                                                         | Sim              | Sim                      |
| Objetos atravessando paredes                                                | Sim              | Sim                      |
| Objetos visualmente suspensos e "apoiados" em outros, sem vínculo           | Sim              | Sim                      |
| Objetos parcialmente ou totalmente fora dos ambientes                       | Sim              | Sim                      |
| Casa editada com objetos dentro (deslocamento, espessura, altura, abertura) | Sim              | Depende do caso          |
| Arquivo e gravação da versão 1, sem objetos                                 | Sim              | Não                      |
| Arquivos inválidos e hostis                                                 | Não              | —                        |
| Limite de quantidade e um acima                                             | Sim / Não        | —                        |
| Sequências de desfazer e refazer misturadas                                 | Sim              | —                        |

### Definition of Done

1. Os pontos P-01 a P-29 estão decididos e registrados, e as condições V-01 a V-11 foram cumpridas ou levadas ao responsável. O V-01 é pré-requisito do limite de objetos.
2. Requisitos e critérios de aceitação aprovados têm teste ou evidência, e a rastreabilidade está completa.
3. Formatação, lint, tipos, testes, build, testes de ponta a ponta, auditoria e licenças aprovados, com CI verde em cada PR.
4. Valores esperados feitos à mão antes do código, e os das specs anteriores sem mudança.
5. ADR do formato novo aceita, e controles de segurança conferidos, sem vulnerabilidade alta ou crítica aplicável, com análise de ameaças atualizada.
6. Acessibilidade, aparência em navegador com GPU e as três verificações de design do projeto registradas em `validation/`.
7. Medições reproduzíveis registradas, sem promessa além do que foi medido.
8. Arquitetura, design system, segurança e READMEs atualizados.
9. Limitações, pendências e riscos residuais registrados. O que não foi conferido é dito como não conferido.
10. `/speckit-converge` sem achados abertos e aprovação formal do responsável.

## Assumptions

- A pessoa mobilia a casa de exemplo ou uma casa aberta de arquivo, como na SPEC-004. Ninguém consegue ainda colocar a própria planta.
- Uma pessoa, uma casa e uma operação por vez, com seleção de um só elemento.
- Desktop com mouse ou trackpad e teclado é o ambiente principal. Telas a partir de 360 px são atendidas sem arraste obrigatório.
- Interface em português e tema claro. Medidas digitadas em metros, como no P-05 da SPEC-004.
- As medidas iniciais e as faixas do catálogo são limites iniciais do produto (P-24), e não padrões comerciais, ergonômicos ou normativos.
- A máquina de referência das medições continua um Apple M4, sem que isso prove desempenho em outras máquinas.
- A revisão segue o modelo anterior: auto-revisão assistida, CI obrigatória e aprovação do responsável pelo produto.
- A elevação é medida do plano em que os pisos são desenhados, porque o projeto tem um só pavimento e nenhum nível de piso por ambiente (P-23).
