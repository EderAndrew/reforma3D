# Feature Specification: SPEC-006 — Spatial Validation

**Feature Branch**: `006-spatial-validation`

**Created**: 2026-12-22

**Status**: Clarificação concluída e aprovada pelo responsável em 2026-12-22, com P-01 a P-24 e cinco definições complementares. O plano foi aprovado integralmente por ele no mesmo dia, depois de duas rodadas de revisão.

**Input**: User description: "SPEC-006 — Spatial Validation: analisar de forma determinística as relações espaciais entre móveis, paredes, aberturas, ambientes e limites da casa, e comunicar conflitos, possibilidades e limitações, sem mudar nada no projeto." (descrição completa, seções 1–40, fornecida via `/speckit-specify`)

> **Princípio funcional.** O usuário posiciona. O sistema analisa. A interface informa. O usuário decide.
>
> **Natureza desta especificação.** A spec define o que a pessoa consegue saber e o que o sistema precisa garantir. O como fica em "Decisões Delegadas ao Planejamento". Nomes de contratos e tecnologias aparecem só em "Estado Verificado do Repositório", "Restrições Tecnológicas Impostas", "Contratos Atuais e o que Muda", "Possíveis Extensões" e no P-22.
>
> **Decisões.** Os requisitos que citam um `P-nn` seguem a decisão registrada em "Decisões de Produto" (P-01 a P-24, 2026-12-22).
>
> **Atores.** _Usuário_ (pessoa sem formação técnica que planeja a casa), _Desenvolvedor_ (evolui o projeto) e _Responsável pelo produto_ (aprova escopo, riscos e decisões).

## Clarifications

### Session 2026-12-22

Revisão do plano, rodada 1: G-01 a G-07, em [plan.md](./plan.md), mudaram FR-061, FR-082, FR-163 e SC-014. Rodada 2: a G-11 mudou o SC-013.

Depois do plano: o FR-067 passou a dizer que a medida em frente à porta da rua conta também o lado de fora, como já pedia o EC-79 (A-05, aprovada na mesma data).

- Q: Qual a precisão da detecção (P-01)? → A: B. Volumes primeiro e partes quando necessário, sem depender do renderer. Se as partes são conclusivas e não se cruzam, não há aviso. "Possível colisão" fica só para quando a informação não permite concluir. Nada é garantia sobre o produto real.
- Q: Como tratar sobreposições intencionais (P-02)? → A: A. Regra só para o tapete sob outro objeto, sem lista de pares de tipos. O tapete continua na análise: elevado que atravessa objetos, paredes, aberturas e fora da casa. Sem hierarquia, associação, física ou gravidade.
- Q: Até onde vai a circulação (P-09)? → A: A. Só distâncias locais e ocupação de portas e passagens, dizendo que a circulação contínua não é conferida. Sem conectividade, rotas, simulação, classificação, certificação ou valores ergonômicos, e sem spec nova no roadmap.
- Q: A ocupação do vão (US-003) é P1? → A: Sim.
- Q: Quando dizer "possível colisão" (P-23)? → A: A. Só com volumes que se cruzam e partes que não puderam ser comparadas. A relação dos volumes pode aparecer no painel do objeto, sem contar.
- Q: Qual a regra geométrica do tapete (P-24)? → A: C. Base a até 1 mm do piso **e** o outro objeto passando do topo do tapete. Dois tapetes sobrepostos continuam analisados.
- Q: Qual a tolerância de contato (P-03)? → A: A. 1 mm, própria desta análise.
- Q: Como classificar (P-04)? → A: A. Doze categorias, com gravidade e certeza à parte. Contato e proximidade não são conflito.
- Q: Como tratar altura e apoio (P-05)? → A: A. Dizer contato, falta de contato e altura acima das paredes, sem falar de apoio, segurança ou teto.
- Q: Quais os limites da casa (P-06)? → A: A. União dos ambientes e dos corpos das paredes, nunca o retângulo envolvente.
- Q: O que conferir em portas e janelas (P-07)? → A: B. Vão e distância em frente à porta. Janela: só o vão, como atenção.
- Q: Há distância mínima em frente a portas (P-08)? → A: B. Valor opcional da pessoa, sem sugestão.
- Q: Quais distâncias oferecer (P-10)? → A: A. Quatro direções do objeto e contatos.
- Q: Quando analisar (P-13)? → A: A. Depois da alteração confirmada, com aviso no resumo durante a edição temporária.
- Q: Como mostrar muitos resultados (P-12)? → A: A. Analisar e contar todos, 50 por vez.
- Q: Quais as metas de desempenho (P-11)? → A: A. As da SPEC-005 com a análise ligada. Se falharem, medir, otimizar e pedir nova aprovação, sem reduzir os 200 objetos.
- Q: Onde ficam os resultados (P-14)? → A: A. Resumo sempre visível e lista no painel, "Conferência do espaço".
- Q: O que muda ao abrir um resultado (P-15)? → A: A. Só o destaque. Selecionar é uma ação à parte.
- Q: O que destacar na cena (P-18)? → A: A. Só o resultado aberto, com outro traço.
- Q: Avisos podem ser dispensados (P-16)? → A: A. Não.
- Q: Algo é gravado (P-17)? → A: A. Nada. O valor do P-08 é temporário.
- Q: Qual o texto do aviso (P-19)? → A: B. "Mede espaços" só entra quando a US-006 existir.
- Q: Quais as prioridades (P-20)? → A: A. P2 para a US-006, a frente da porta e os filtros. O resto é P1, e não há P3.
- Q: Como fazer a sessão externa (P-21)? → A: A. Uma sessão, com critérios e evidências separados por spec.
- Q: Onde fica o domínio (P-22)? → A: A. Decidir no plano, com preferência por um pacote próprio.

Definições complementares aprovadas na mesma sessão:

- Q: Dois tapetes sobrepostos têm exceção? → A: Não. Valem as regras normais e a tolerância de 1 mm. Só contato não é conflito.
- Q: Uma parede próxima gera K-07? → A: Não, só objetos. A parede aparece na medida.
- Q: Quanto dura o valor da distância pedida? → A: Enquanto a casa está aberta. Fora do histórico, do arquivo e da gravação automática, e descartado ao fechar, recarregar ou trocar de casa.
- Q: Tocar por canto ou aresta é "encostado"? → A: Não. É preciso contato entre superfícies com área positiva.
- Q: Qual a prioridade da US-007? → A: P1, só a comunicação obrigatória de que a circulação contínua não é conferida.

## Contexto e Valor

| Pergunta da Constitution           | Resposta                                                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Qual problema resolve              | A pessoa põe móveis com medidas reais, mas o editor não diz quando um atravessa a parede, ocupa o lugar de outro ou tapa uma porta. Hoje a própria tela avisa que isso não é verificado                 |
| Qual valor entrega                 | Descobrir o problema antes de comprar ou de reformar: "Planeje sua casa antes de gastar"                                                                                                                |
| Qual complexidade e risco introduz | Uma análise derivada nova, uma região nova na tela e um segundo destaque na cena. O maior risco é a pessoa ler "nenhum conflito encontrado" como "vai dar certo", ou parar de ler por excesso de avisos |
| Como será testado                  | Relações conferidas sem navegador, com valores feitos à mão, propriedades geradas e casos hostis. Fluxos completos em navegador. Medição com 200 objetos                                                |
| Existe solução mais simples        | Sim: comparar só as caixas externas. Ela acusaria toda cadeira sob mesa (ver a sondagem abaixo), e por isso não foi a escolhida (P-01)                                                                  |

### Objetivos

1. Dizer quais móveis se sobrepõem, atravessam paredes, ocupam vãos ou saem da casa, considerando giro, altura e elevação.
2. Separar o que o sistema **identificou** do que é só **possível**, e dizer o que ele não confere.
3. Manter os resultados coerentes com o estado atual da casa, sem impedir nenhuma edição e sem mudar nenhum dado.
4. Permitir consultar e localizar cada resultado sem depender da cena 3D.

## Estado Verificado do Repositório

Conferido em 2026-12-22, na implementação e não só na documentação.

**Entrega anterior**

- A `main` está em `d63acb6` (PR #67). A SPEC-005 foi integrada e aprovada formalmente em 2026-12-21 (T097), o que libera esta spec (FR-192 dela).
- O PR #68, com o layout de três colunas do editor, foi integrado em 2026-12-22 (`ab0096a`), depois de corrigido. Esta branch já o inclui.
- Pendências da SPEC-005: sessão com pessoa de fora (SC-022, não medido), teclado no Firefox e no Safari reais, Edge, toque em aparelho real. Os testes de objetos passam no Firefox e no WebKit do Playwright, e a CI roda só o Chromium.

**V-01 da SPEC-005: 200 objetos confirmados**, sem mudar `MAX_OBJECTS`. Números da repetição final (T092), na máquina de referência (Apple M4, Chrome):

| Medida                                  | Resultado                   | Meta         |
| --------------------------------------- | --------------------------- | ------------ |
| Operações com objetos até o desenho     | 31 a 48 ms                  | ≤ 100 ms     |
| Quadro durante o arraste, percentil 95  | 18,3 ms                     | ≤ 33 ms      |
| Tarefas acima de 50 ms na gravação      | nenhuma                     | nenhuma      |
| Abertura de `/visualizacao` sem objetos | 494,3 ms (base de 487,6 ms) | ≤ +15 ms     |
| Chamadas de desenho do passe principal  | 220 (casa 20 + 200 objetos) | 1 por objeto |
| Destaque de um objeto                   | +4 chamadas                 | —            |

Vale só para essa máquina. Uma rodada de medição travou, e a causa não foi investigada.

**O que já existe e serve a esta spec**

- **Objetos** (`@repo/furniture`): `frameOf` dá os quatro cantos girados, base, topo, frente e direita. `shapeOf` dá as partes de cada objeto (caixas e prismas elípticos de 16 lados, em mm, no espaço local), **sem depender da cena**. São as mesmas partes que o desenho usa. A união delas é exatamente o volume externo.
- **Casa** (`@repo/geometry`): `analyzeProject` dá `wallBodies` (polígonos das paredes em planta, sem sobreposição, inclusive em junções e diagonais), o polígono interno de cada ambiente, os vãos com o trecho em cada face, e os limites virtuais. Altura e base das paredes estão no projeto. A casa aberta no editor já traz a análise pronta.
- **Editor** (`@repo/editor`): `referenceRoomOf` dá o ambiente do ponto de referência. O efeito de cada alteração distingue `geometry`, `data`, `appearance` e `objects`, e o de objetos diz qual objeto e que mudança. Projeto, análise e aparência continuam as mesmas referências numa operação de objeto.
- **Tela** (`apps/web`): seleção única por tipo e identidade, lista acessível, região de anúncios, destaque de contorno duplo que aparece através das paredes, arraste com estado temporário.
- **Casos prontos**: `overlapping`, `throughWalls`, `stacked`, `outsideRooms`, `sameType`, `furnishedHouse` e `atLimit`, feitos pela SPEC-005 para esta.

**O que não existe**

- Folha, sentido, lado ou tipo de abertura de porta e janela: uma abertura tem só tipo, parede, posição, largura, altura e elevação.
- Forro ou teto, nível de piso por ambiente e mais de um pavimento.
- Contorno externo da casa e polígono dos espaços fechados que nenhum ambiente declara.
- Pilar próprio: é uma parede curta e grossa, e uma parede isolada **dentro** de um ambiente declarado é recusada pelo Geometry Core. Só existe pilar encostado em paredes ou fora dos ambientes.
- Função pública que relacione dois polígonos (interseção ou distância).
- Comando de câmera que enquadre um elemento.

**Sondagem para o P-01 e o P-02.** Um script descartável, fora do repositório, comparou volumes e partes nas fixtures atuais, com tolerância de 1 mm. É um protótipo de cálculo em Node num Apple M4, **não um benchmark**: não trata vãos, limites nem tela.

| Caso                                                                           | Volumes se cruzam        | Partes se cruzam                        |
| ------------------------------------------------------------------------------ | ------------------------ | --------------------------------------- |
| Casa F com os 20 tipos                                                         | 0 pares                  | 0 pares, e nenhuma parede atravessada   |
| Cadeira empurrada sob a mesa, com o centro a 70, 60, 50 e 40 cm do centro dela | sim, nas quatro posições | **não**, em nenhuma                     |
| Tapete no chão sob a mesa de centro                                            | sim, 10 mm               | **sim**, 10 mm (os pés ocupam o tapete) |
| Televisão sobre o rack, planta sobre a mesa                                    | não (só contato)         | não                                     |
| Sofá com o centro na parede do meio                                            | cruza a parede           | não medido nas partes                   |
| 200 objetos dentro da casa (19.900 pares)                                      | 948 pares                | 930 pares, cerca de 3 ms no total       |
| 200 objetos quase no mesmo ponto                                               | 19.899 pares             | 19.415 pares, 28 a 31 ms no total       |

Duas conclusões: comparar partes resolve a cadeira sob a mesa, mas **não** resolve o tapete, que precisa de regra própria. E 200 objetos coincidentes geram quase 20 mil resultados, então a apresentação precisa agrupar.

## Vocabulário

Valem os termos das specs anteriores. Aqui se acrescentam:

| Termo                         | Significado                                                                                                                         |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Validação estrutural          | A que já existe: recusa dado inválido, medida fora da faixa ou coordenada fora do envelope. **Não muda**                            |
| Análise espacial              | A desta spec: descreve relações entre elementos de uma casa que já é válida. Nunca recusa nada                                      |
| Volume                        | O paralelepípedo externo do objeto, já girado: projeção no chão × intervalo da base ao topo                                         |
| Parte                         | Cada peça simples que forma o desenho do objeto: tampo, pé, encosto                                                                 |
| Sobreposição                  | Dois corpos ocupam o mesmo espaço em mais que a tolerância, na horizontal **e** na vertical                                         |
| Contato                       | A distância entre os dois é zero, dentro da tolerância, para mais ou para menos. Vale para as partes quando os volumes se sobrepõem |
| Proximidade                   | Há espaço livre entre os dois. É uma medida, e não um resultado                                                                     |
| Colisão identificada          | Sobreposição entre **partes** de dois objetos, ou entre uma parte e a parede sólida                                                 |
| Possível colisão              | Os volumes se sobrepõem e as partes **não puderam ser comparadas**. É a falta de uma conclusão, e não um conflito menor (P-23)      |
| Sem colisão entre as partes   | Os volumes se sobrepõem, as partes foram comparadas e nenhuma se cruza. É uma conclusão: não gera aviso                             |
| Parede sólida                 | O corpo da parede, da base ao topo, menos os vãos                                                                                   |
| Vão                           | O espaço retangular de uma porta, janela ou passagem, na espessura toda da parede                                                   |
| Área da casa                  | A união dos ambientes declarados e dos corpos das paredes, inclusive nos vãos (P-06)                                                |
| Ambiente do ponto             | O contexto da SPEC-005: o ambiente do ponto de referência. Não diz se o objeto cabe nele                                            |
| Ocupação                      | Os ambientes que a projeção inteira do objeto toca em mais que a tolerância                                                         |
| Categoria, gravidade, certeza | O que foi encontrado; quanta atenção pede; quanto o sistema sabe. São três informações independentes                                |

## Escopo

**Dentro**: relações entre objetos, com paredes, vãos, ambientes e área da casa; relações verticais; distâncias locais; classificação; consulta, localização e destaque; atualização com as edições, desfazer e refazer; falhas e excesso de resultados.

**Fora do Escopo**

- **Simulação**: física, gravidade, estabilidade, capacidade de suporte, cálculo estrutural, pessoas e evacuação.
- **Correção**: reposicionar, redimensionar, remover ou ajustar elevação sozinho; sugerir posição; otimizar layout; sugestões por IA.
- **Certificação**: conformidade arquitetônica, ergonômica ou de acessibilidade física. Espaço de instalação exigido por fabricantes.
- **Portas e janelas que abrem**: arco, folha e mecanismo, enquanto a casa não tiver esses dados (P-07).
- **Rotas**: conectividade, caminhos, malhas de navegação e largura de rota (P-09).
- **Comércio e plataforma**: modelos e catálogo comerciais, marketplace, orçamento, materiais, importação de plantas por IA, backend, autenticação, nuvem, colaboração, cobrança e entitlements.
- **Edição**: seleção múltipla e mudanças nas operações da SPEC-004 e da SPEC-005.

## User Scenarios & Testing _(mandatory)_

As histórias mantêm os números da solicitação e as prioridades do P-20. Não há história P3.

Dependências: a US-008 e a US-009 precisam de ao menos uma entre US-001, US-002, US-003 e US-004. **Fluxo vertical mínimo**: US-001 + US-005 + US-008 + US-009.

### User Story 1 — Identificar conflitos entre móveis (Priority: P1) · US-001

Como usuário, quero saber quando dois móveis ocupam o mesmo espaço, para reorganizar a casa antes de comprar.

**Why this priority**: é a pergunta mais direta do produto, e a base de todas as relações.

**Independent Test**: na Casa F, pôr dois sofás sobrepostos e uma cadeira sob a mesa, e conferir que só os sofás são conflito.

**Acceptance Scenarios**:

1. **Given** dois sofás com 30 cm em comum, **When** a pessoa consulta os resultados, **Then** há **um** conflito, com os dois nomes, dito como identificado, e a medida de quanto é preciso afastar para separá-los.
2. **Given** uma cadeira com o assento sob o tampo da mesa e nenhuma parte cruzando outra, **When** a análise termina, **Then** não há conflito nem aviso na lista, e o painel da cadeira diz que ela está em parte no espaço da mesa, sem partes que se cruzam (P-23).
3. **Given** um tapete no chão sob a mesa de centro, **When** a análise termina, **Then** não há conflito nem atenção (P-24). **Given** o mesmo tapete elevado a 20 cm, atravessando os pés da mesa, **Then** há um conflito.
4. **Given** dois armários com as laterais exatamente encostadas, **When** a análise termina, **Then** não há conflito.
5. **Given** duas cômodas a 45° cujas caixas alinhadas aos eixos se cruzam, mas os móveis não, **When** a análise termina, **Then** não há nenhum resultado entre elas.

---

### User Story 5 — Considerar altura e elevação (Priority: P1) · US-005

Como usuário, quero que a análise considere a altura e a elevação, para não receber avisos de coisas que estão uma acima da outra.

**Why this priority**: sem isso, toda televisão sobre rack e todo armário aéreo seriam conflito, e a US-001 perderia a utilidade.

**Independent Test**: conferir televisão a 0,55 m sobre rack de 0,55 m, a mesma televisão a 0,40 m, e um armário aéreo sobre uma bancada.

**Acceptance Scenarios**:

1. **Given** uma televisão com a base na altura do topo do rack, **When** a análise termina, **Then** não há conflito, e o painel da televisão diz que ela está encostada no rack, sem dizer que está apoiada, segura ou firme.
2. **Given** a mesma televisão 15 cm mais baixa, **When** a análise termina, **Then** há um conflito com o rack.
3. **Given** um armário a 1,50 m de elevação acima de outro de 0,85 m, **When** a análise termina, **Then** não há resultado entre os dois.
4. **Given** um guarda-roupa mais alto que todas as paredes do ambiente, **When** a análise termina, **Then** há uma atenção dita como possível, com as duas alturas, e o texto diz que o sistema não conhece o teto.

---

### User Story 2 — Identificar conflitos com paredes (Priority: P1) · US-002

Como usuário, quero saber quando um móvel atravessa uma parede, para ajustar a posição.

**Why this priority**: um móvel dentro da parede não existe na vida real, e nada na cena garante que a pessoa perceba.

**Independent Test**: usar a fixture `throughWalls`, um sofá encostado e um sofá a 5 cm para dentro de paredes interna, externa, diagonal e divisória.

**Acceptance Scenarios**:

1. **Given** um sofá com o centro na parede entre sala e quarto, **When** a análise termina, **Then** há um conflito que nomeia o sofá e a parede, uma só vez, mesmo a parede sendo dos dois ambientes.
2. **Given** um guarda-roupa com o fundo exatamente na face da parede, **When** a análise termina, **Then** não há conflito.
3. **Given** a parede oculta na visão 3D, **When** a pessoa consulta os resultados, **Then** eles são os mesmos de quando ela está visível.
4. **Given** um sofá sobre o limite virtual entre sala e cozinha integradas, **When** a análise termina, **Then** não há conflito.
5. **Given** uma estante de canto que entra em duas paredes, **When** a pessoa consulta, **Then** há um resultado para o móvel, citando as duas paredes.

---

### User Story 3 — Identificar vãos ocupados (Priority: P1 para o vão, P2 para a frente dele) · US-003

Como usuário, quero saber quando um móvel ocupa uma porta, uma passagem ou uma janela, para não atrapalhar o uso.

**Why this priority**: a parede sólida não inclui o vão. Sem esta história, um móvel dentro de uma porta não daria resultado nenhum, e a tela diria que não há conflito. Por isso a ocupação do vão é P1. O espaço em frente é P2.

**Independent Test**: pôr uma cômoda no meio da porta do quarto, cobrindo parte e depois toda a largura, um tapete atravessando a passagem e um guarda-roupa a 5 cm da porta.

**Acceptance Scenarios**:

1. **Given** uma cômoda que ocupa 50 cm de uma porta de 80 cm, encostada num lado, **When** a análise termina, **Then** há um conflito "ocupa parte da porta", com 0,30 m de largura livre.
2. **Given** dois móveis que, juntos, ocupam a largura toda da passagem, **When** a análise termina, **Then** há **um** resultado para a passagem, "ocupada por inteiro", com os dois móveis.
3. **Given** um tapete no chão que atravessa a passagem, **When** a análise termina, **Then** há só uma informação de que ele está na passagem, e a largura livre não diminui (P-24).
4. **Given** um móvel sob o peitoril, mais baixo que a janela, **When** a análise termina, **Then** a janela não aparece como ocupada.
5. **Given** um guarda-roupa a 5 cm da frente da porta, **When** a pessoa seleciona a porta, **Then** o painel diz que há 0,05 m livres em frente a ela naquele lado, sem afirmar nada sobre a folha (P-07).
6. **Given** a pessoa informou que quer ao menos 0,60 m livres em frente a portas e passagens, **When** há menos que isso, **Then** surge uma atenção com o valor medido e o valor que ela pediu. Sem valor informado, não há esse aviso (P-08).

---

### User Story 4 — Identificar objetos fora da casa (Priority: P1) · US-004

Como usuário, quero saber quando um objeto está em parte ou todo fora da casa, para achar enganos de posição.

**Why this priority**: a SPEC-005 permite objetos a até 100 m da casa, e só o ponto de referência é mostrado hoje.

**Independent Test**: na fixture `outsideRooms`, conferir o sofá entre sala e quarto, o sofá longe da casa e um sofá com metade para fora da parede externa.

**Acceptance Scenarios**:

1. **Given** um sofá todo fora da casa, **When** a análise termina, **Then** há uma atenção "fora da casa", e a ação "Levar para o ambiente…" da SPEC-005 continua disponível.
2. **Given** um sofá que atravessa a parede externa, com parte para fora, **When** a análise termina, **Then** há um conflito com a parede e uma atenção "parte fora da casa".
3. **Given** um sofá com o ponto de referência na sala e parte na cozinha integrada, **When** a pessoa o seleciona, **Then** o painel diz que ele ocupa a sala e a cozinha, sem tratar isso como problema.
4. **Given** um móvel em um ambiente em L, com um canto na reentrância fora da casa, **When** a análise termina, **Then** ele é "parte fora", mesmo que todos os cantos dele estejam dentro.

---

### User Story 8 — Consultar e localizar resultados (Priority: P1; filtros e navegação P2) · US-008

Como usuário, quero ver o que foi encontrado e quais elementos estão envolvidos, para entender e resolver.

**Why this priority**: sem consulta, a análise não tem valor. Filtros e navegação em sequência ajudam em casas cheias e podem vir depois.

**Independent Test**: numa casa com três conflitos, abrir o resumo, escolher um, ver o destaque e selecionar um dos móveis, só com o teclado e sem olhar a cena.

**Acceptance Scenarios**:

1. **Given** uma casa com 2 conflitos, 1 atenção e 4 informações, **When** a pessoa abre o editor, **Then** vê em texto "2 conflitos e 1 ponto de atenção", e as informações à parte.
2. **Given** a lista, **When** a pessoa abre um resultado, **Then** lê o que foi encontrado, quais elementos, em que ambiente, a medida, se é certeza ou possibilidade e o que não foi conferido.
3. **Given** um resultado aberto, **When** ele é mostrado, **Then** os elementos ganham destaque na cena, e a seleção e a câmera **não** mudam (P-15).
4. **Given** um resultado aberto, **When** a pessoa usa "Selecionar Sofá", **Then** o sofá é selecionado pela seleção que já existe, e o painel dele abre.
5. **Given** um móvel selecionado, **When** a pessoa olha o painel, **Then** vê os resultados que o envolvem.
6. **Given** nenhum conflito e nenhuma atenção, **When** a análise terminou, **Then** a tela diz "Nenhum conflito encontrado no que o sistema confere" e lista o que ele não confere, sem dizer que tudo cabe.
7. **Given** a lista (P2), **When** a pessoa filtra por gravidade ou por ambiente, ou usa "Próximo" e "Anterior", **Then** a lista e o foco acompanham, e o total sem filtro continua visível.

---

### User Story 9 — Resultados que acompanham a edição (Priority: P1) · US-009

Como usuário, quero que os resultados correspondam sempre à casa que estou vendo.

**Why this priority**: um resultado antigo apresentado como atual é pior que nenhum.

**Independent Test**: criar um conflito movendo um móvel, resolvê-lo movendo outro, criar de novo deslocando uma parede, desfazer e refazer.

**Acceptance Scenarios**:

1. **Given** um conflito entre dois móveis, **When** a pessoa afasta um deles, **Then** o conflito some, e um anúncio curto diz a nova situação.
2. **Given** um móvel a 5 cm da parede, **When** a pessoa desloca a parede 10 cm na direção dele, **Then** a parede se desloca, o móvel não se move e surge um conflito.
3. **Given** essa edição, **When** a pessoa desfaz e refaz, **Then** o conflito some e volta.
4. **Given** um arraste em andamento, **When** o móvel passa por cima de outro, **Then** a lista não muda, os resultados daquele móvel aparecem como em espera, e soltar atualiza tudo (P-13).
5. **Given** resultados na tela, **When** a pessoa muda cor, nome, seleção, câmera ou ocultação de paredes, **Then** nenhuma análise é refeita. Um nome novo aparece nos resultados.

---

### User Story 10 — Continuar editando com conflitos (Priority: P1) · US-010

Como usuário, quero continuar mexendo na casa mesmo com conflitos, para experimentar.

**Why this priority**: é a decisão P-03 da SPEC-005, que esta spec não pode desfazer.

**Independent Test**: repetir todas as operações das SPECs 004 e 005 numa casa com conflitos e comparar com o comportamento atual.

**Acceptance Scenarios**:

1. **Given** uma posição que cria um conflito, **When** a pessoa a confirma, **Then** a operação é aceita e gravada, sem pergunta nem bloqueio.
2. **Given** qualquer conflito, **When** a análise termina, **Then** nenhum objeto, parede, medida ou origem mudou, e não há passo novo no histórico.
3. **Given** uma operação estruturalmente inválida, **When** a pessoa a tenta, **Then** a recusa é a mesma de hoje, e os resultados não mudam.

---

### User Story 11 — Preservar as casas que já existem (Priority: P1) · US-011

Como usuário, quero abrir as casas que já gravei sem perder nada.

**Why this priority**: integridade é condição de entrega.

**Independent Test**: abrir gravações e arquivos das versões 1 e 2, com e sem conflitos, consultar resultados e comparar o armazenamento byte a byte.

**Acceptance Scenarios**:

1. **Given** uma gravação da versão 1 ou 2, **When** a pessoa abre a casa e consulta os resultados, **Then** o armazenamento fica byte a byte igual.
2. **Given** um arquivo com muitos conflitos, **When** a pessoa o importa, **Then** ele é aceito como hoje, e os resultados aparecem depois.
3. **Given** uma falha na análise, **When** ela ocorre, **Then** a edição, a gravação e a exportação continuam, e a tela diz que a conferência não está disponível.

---

### User Story 6 — Consultar distâncias (Priority: P2) · US-006

Como usuário, quero saber quanto espaço sobra entre um móvel e o que está em volta, para distribuir melhor.

**Why this priority**: complementa os conflitos com números, mas não é preciso para descobri-los.

**Independent Test**: numa sala de medidas feitas à mão, selecionar um sofá e conferir a distância livre pela frente, por trás e pelos lados.

**Acceptance Scenarios**:

1. **Given** um sofá selecionado, **When** a pessoa abre "Espaço em volta", **Then** vê, para frente, trás, esquerda e direita do objeto, a distância livre até o primeiro obstáculo e o nome dele.
2. **Given** um lado sem obstáculo dentro da casa, **When** a pessoa consulta, **Then** o texto diz "nada até o limite do ambiente" ou "nada encontrado", sem inventar número.
3. **Given** uma distância mostrada, **When** a pessoa lê, **Then** ela é entre superfícies, nunca entre centros, e nada diz se é suficiente para uma pessoa passar.

---

### User Story 7 — Saber que a circulação não é conferida (Priority: P1) · US-007

Como usuário, quero saber que o sistema não confere a circulação, para não entender a falta de avisos como garantia de que dá para passar.

**Why this priority**: a análise de circulação saiu do escopo (P-09). O que resta é dizer isso com clareza, já na primeira entrega que mostra resultados. As distâncias locais são a US-006.

**Independent Test**: abrir os resultados de uma casa sem conflitos e de uma casa com um corredor de 30 cm entre móveis, e conferir os textos.

**Acceptance Scenarios**:

1. **Given** qualquer casa, **When** a pessoa lê o que não é conferido, **Then** a circulação está na lista, em linguagem comum.
2. **Given** dois móveis a 30 cm um do outro, **When** a análise termina, **Then** não há resultado sobre a passagem entre eles, e nada diz que ela é adequada ou inadequada.

---

### Edge Cases

**Relações entre objetos**

| #     | Situação                                                                                   | Comportamento esperado                                                                          |
| ----- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| EC-01 | Contato exato entre dois objetos                                                           | Contato. Sem conflito                                                                           |
| EC-02 | Sobreposição ou folga de até 1 mm, inclusive exatamente 1 mm                               | Contato (FR-020)                                                                                |
| EC-03 | Sobreposição acima de 1 mm, mesmo que de 2 mm                                              | Conflito                                                                                        |
| EC-04 | Dois objetos idênticos no mesmo lugar                                                      | Um conflito, com a medida para separá-los, e não zero nem erro                                  |
| EC-05 | Objeto inteiro dentro do volume de outro                                                   | Conflito se as partes se cruzam. Sem aviso se está no espaço vazio e as partes foram comparadas |
| EC-06 | Objetos girados em 45° ou 359°                                                             | Usa a projeção girada, e nunca a caixa alinhada aos eixos                                       |
| EC-07 | Mesa ou tapete com profundidade maior que a largura                                        | Mesma orientação da SPEC-005. As direções das distâncias seguem o objeto                        |
| EC-08 | Objetos no tamanho mínimo (tapete de 5 mm, quadro de 10 mm)                                | Analisados. A tolerância é menor que qualquer medida possível                                   |
| EC-09 | Objetos no tamanho máximo do tipo                                                          | Analisados sem perda de precisão                                                                |
| EC-10 | Projeções sobrepostas e alturas separadas                                                  | Nenhum conflito                                                                                 |
| EC-11 | Cadeira parcialmente sob a mesa                                                            | Sem aviso, se nenhuma parte se cruza. O painel do objeto descreve a relação                     |
| EC-12 | Cadeira empurrada até o encosto entrar no tampo                                            | Conflito                                                                                        |
| EC-13 | Móveis sobre um tapete no chão                                                             | Informação de tapete, fora da contagem de conflitos (P-24)                                      |
| EC-14 | Dois tapetes no chão, um sobre o outro                                                     | Conflito (FR-037). Elevar o de cima resolve                                                     |
| EC-15 | Tapete elevado, com a base a mais de 1 mm do chão, que cruza outro objeto                  | Conflito. A regra só vale para o tapete no chão                                                 |
| EC-77 | Objeto tão baixo que não passa do topo do tapete em mais de 1 mm                           | Conflito: ele está dentro do tapete, e não sobre ele                                            |
| EC-78 | Dois objetos que só se tocam por um canto ou uma aresta                                    | Sem conflito, e o painel não diz "encostado"                                                    |
| EC-84 | Objeto a 45° com um canto na face da parede                                                | Sem conflito nem "encostado". A distância até a parede é zero                                   |
| EC-85 | Armário de 60 cm girado 1° junto à parede, com uma ponta a 0 mm e a outra a cerca de 10 mm | Não é "encostado": a distância passa de 1 mm em parte do trecho comum                           |
| EC-86 | Dois móveis girados no mesmo ângulo, com faces paralelas a 0,9 mm e a 1,1 mm               | A 0,9 mm, encostados. A 1,1 mm, separados                                                       |
| EC-87 | Dois tapetes no chão lado a lado, com as bordas encostadas                                 | Contato. Sem conflito                                                                           |
| EC-70 | Tapete elevado de forma a ficar sobre outro tapete, com um móvel no chão cruzando os dois  | Informação com o tapete do chão e conflito com o elevado. Elevar o móvel resolve                |
| EC-71 | Objeto com elevação menor que a espessura do tapete no chão                                | Informação, como no EC-13: a base do objeto está dentro do tapete                               |
| EC-72 | Tapete no chão que cruza uma parede ou divisória                                           | Conflito com a parede. A regra do tapete vale só entre objetos                                  |
| EC-73 | Tapete em parte ou todo fora da casa                                                       | Atenção de limites, como qualquer objeto                                                        |
| EC-74 | Volumes que se cruzam e partes que só se tocam                                             | Contato. Sem conflito                                                                           |
| EC-16 | Planta sobre a mesa, com a base no topo dela                                               | Contato. Sem conflito                                                                           |
| EC-17 | Quadro com o fundo na face da parede                                                       | Contato. Sem conflito                                                                           |
| EC-18 | Objeto elevado sem nada encostado embaixo nem ao lado                                      | Informação "sem nada encostado", sem dizer que vai cair (P-05)                                  |
| EC-19 | Objetos sobrepostos os dois fora da casa                                                   | Conflito entre eles e atenção de fora da casa para cada um                                      |

**Paredes, vãos e ambientes**

| #     | Situação                                                                | Comportamento esperado                                                                        |
| ----- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| EC-20 | Objeto na junção de duas ou mais paredes                                | Um resultado para o objeto, com as paredes citadas uma vez cada                               |
| EC-21 | Objeto junto a parede diagonal                                          | Usa o corpo real da parede. Encostar em 45° é contato                                         |
| EC-22 | Objeto que envolve a ponta de uma divisória                             | Conflito com a divisória                                                                      |
| EC-23 | Parede curta e grossa usada como pilar                                  | Igual a qualquer parede                                                                       |
| EC-24 | Objeto acima do topo de uma parede baixa                                | Sem conflito com ela                                                                          |
| EC-25 | Objeto sob uma parede de base elevada                                   | Sem conflito, se o topo dele não passa da base da parede                                      |
| EC-26 | Vão em parede de base elevada                                           | A altura do vão conta a partir da base da parede                                              |
| EC-27 | Objeto dentro do vão e também na parede ao lado dele                    | Dois resultados: vão ocupado e parede atravessada                                             |
| EC-28 | Objeto acima do vão da porta, na verga                                  | Conflito com a parede. O vão não está ocupado                                                 |
| EC-29 | Objeto que cruza o vão inteiro de um ambiente ao outro                  | Um resultado para o vão                                                                       |
| EC-30 | Janela elevada com móvel abaixo ou em frente                            | Só é ocupada se o objeto entra no vão dela                                                    |
| EC-31 | Vão diante de dois ambientes integrados                                 | Um vão só, um resultado só                                                                    |
| EC-32 | Objeto sobre limite virtual                                             | Nunca é conflito. Ocupa os dois ambientes                                                     |
| EC-33 | Objeto em ambiente não convexo                                          | A área fora conta mesmo com todos os cantos dentro                                            |
| EC-34 | Objeto sobre a soleira de uma porta                                     | Está na área da casa. O vão está ocupado, salvo se for tapete no chão, que gera só informação |
| EC-35 | Objeto em espaço fechado que nenhum ambiente declara                    | Conta como fora, com o texto "fora dos ambientes e das paredes da casa" (P-06)                |
| EC-36 | Casa sem nenhum ambiente declarado                                      | Não há resultado de limites, e a tela diz que não há ambientes para comparar                  |
| EC-37 | Objeto junto ao limite de 100 m das coordenadas                         | Analisado com a mesma tolerância                                                              |
| EC-38 | Objeto mais alto que uma meia parede, mas não que as outras do ambiente | Sem atenção de altura: vale a parede mais alta                                                |
| EC-79 | Porta da rua: um dos lados fica fora da casa                            | Os dois lados são medidos. Fora, só contam objetos e paredes que existirem                    |
| EC-80 | Corredor estreito: a primeira coisa em frente à porta é uma parede      | A distância aparece no painel. Não há K-07, porque nenhum objeto a causa                      |
| EC-81 | Cadeira sob a mesa: a mesa cruza o plano da frente da cadeira           | Distância zero à frente, com o texto de que a mesa já ocupa aquele lado                       |
| EC-82 | Casa em L com um objeto na reentrância                                  | Fora da casa, mesmo dentro do retângulo envolvente                                            |

**Edição e ciclo de vida**

| #     | Situação                                                               | Comportamento esperado                                                                        |
| ----- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| EC-40 | Deslocar, engrossar ou aumentar uma parede cria ou elimina um conflito | Os resultados mudam. O objeto não                                                             |
| EC-41 | Mover ou aumentar uma porta sobre um móvel                             | O vão passa a ocupado, e o conflito com a parede pode sumir                                   |
| EC-42 | Mudar medida ou elevação cria ou elimina sobreposição                  | Os resultados mudam na mesma alteração                                                        |
| EC-43 | Remover um objeto envolvido                                            | Os resultados dele somem. Se um estava aberto, ele fecha, e o foco vai para a lista           |
| EC-44 | Desfazer e refazer                                                     | Os resultados são os do estado restaurado                                                     |
| EC-45 | Arraste ou edição cancelados                                           | O aviso de edição em andamento sai, e os resultados de antes voltam a valer, sem análise nova |
| EC-46 | Operação recusada ou sem efeito                                        | Nenhuma análise e nenhum anúncio                                                              |
| EC-47 | Mudança só de cor, nome, seleção, câmera, zoom ou ocultação            | Nenhuma análise. O nome novo aparece                                                          |
| EC-48 | Parede oculta na cena                                                  | Continua na análise. O destaque usa a marca dela no piso, como hoje                           |
| EC-49 | Resultado aberto com elemento fora do que a câmera mostra              | O texto traz o ambiente. A câmera não se move sozinha (P-15)                                  |
| EC-50 | Duplicar um objeto com conflito                                        | A cópia tem os próprios resultados                                                            |
| EC-51 | Importar uma casa com conflitos, ou restaurar o exemplo                | Aceito. Os resultados da casa anterior somem antes de os novos aparecerem                     |

**Excesso, falha e entradas hostis**

| #     | Situação                                                                                | Comportamento esperado                                                                                |
| ----- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| EC-60 | 200 objetos no mesmo ponto (até 19.900 pares)                                           | Análise completa e total exato. A lista agrupa e mostra por partes (P-12)                             |
| EC-61 | 200 objetos, 200 paredes e 200 vãos                                                     | Análise completa, dentro das metas do NFR-005                                                         |
| EC-62 | Objeto com a mesma identidade de uma parede, ambiente ou vão                            | Sem ambiguidade: a identidade vale com o tipo                                                         |
| EC-63 | Um elemento que não pode ser analisado                                                  | Estado "incompleta", com o elemento citado e a contagem dita como "ao menos". Nunca "nenhum conflito" |
| EC-83 | Valor da frente da porta vazio, zero, negativo, com mais de três casas ou acima de 10 m | Vazio desliga o aviso. Os outros são recusados, e o valor anterior fica                               |
| EC-88 | Desfazer, refazer, recarregar ou trocar de casa com a distância pedida informada        | Desfazer e refazer não mudam o valor. Recarregar ou trocar de casa o descarta, sem gravação           |
| EC-75 | Volumes que se cruzam e partes de um dos objetos que não podem ser comparadas           | Possível colisão entre os dois, e estado "incompleta"                                                 |
| EC-76 | Objeto ou ambiente com nome que imita um aviso, como "Nenhum conflito encontrado"       | O nome aparece entre aspas e com o tipo do elemento, e não se confunde com o texto do sistema         |
| EC-64 | Falha inesperada na análise                                                             | Estado "indisponível", com "Tentar de novo". Casa e gravação intactas                                 |
| EC-65 | Casa trocada durante a análise                                                          | O resultado da casa antiga é descartado                                                               |
| EC-66 | Arquivo com valor não finito, medida fora da faixa ou forma degenerada                  | Recusado pela validação estrutural, como hoje. Nunca chega à análise                                  |
| EC-67 | A cena não consegue mostrar o destaque ou perdeu o contexto                             | A lista e os textos continuam completos                                                               |
| EC-68 | Nome com marcação, muito longo ou repetido                                              | Mostrado só como texto. Nomes iguais são distinguidos pelo ambiente e pelo tipo                       |
| EC-69 | Casa sem objetos                                                                        | "Nada a conferir: a casa ainda não tem móveis"                                                        |

## Requirements _(mandatory)_

Convenção: **DEVE** = obrigatório; **DEVERIA** = recomendação forte, com desvio justificado no plano. Identificadores: `FR` (funcional), `SEC` (segurança e privacidade), `NFR` (não funcional, com acessibilidade a partir do NFR-010), `K` (categoria de resultado), `P` (decisão de produto pendente), `D` (decisão do plano), `C` (contrato ou conflito), `E` (possível extensão), `V` (condição a verificar). As histórias entre parênteses dão o critério de aceitação.

### Functional Requirements

**Natureza da análise**

- **FR-001**: A análise espacial DEVE ser derivada do estado confirmado da casa e NÃO DEVE mudar nenhum dado dela: objetos, paredes, aberturas, medidas, origens, confirmações, histórico ou gravação. (US-010, US-011)
- **FR-002**: Um resultado espacial NÃO DEVE recusar, bloquear nem pedir confirmação para nenhuma operação, leitura ou gravação. A validação estrutural continua a única que recusa. (US-010)
- **FR-003**: O sistema NÃO DEVE reposicionar, redimensionar, remover, elevar, associar nem confirmar nada por causa de um resultado. (US-010)
- **FR-004**: As medidas da casa DEVEM vir do Geometry Core, e as dos objetos, do domínio de mobília. A cena, as malhas e a visibilidade NÃO DEVEM ser fonte de nenhuma conclusão. (US-002, US-009)
- **FR-005**: As regras DEVEM funcionar sem interface, cena ou navegador. (US-001)
- **FR-006**: A análise DEVE usar a geometria da casa já calculada, e NÃO DEVE validar nem analisar de novo a geometria da casa numa operação de objeto. (US-009, NFR-005)

**Representação dos objetos e da casa**

- **FR-010**: O volume de um objeto DEVE ser a projeção girada no chão, com o intervalo vertical da base ao topo. Uma caixa alinhada aos eixos globais só PODE descartar candidatos, e nunca sustentar um resultado. (US-001)
- **FR-011**: As partes de um objeto DEVEM ser as mesmas que geram o desenho, sem uma segunda descrição da forma. (US-001)
- **FR-012**: Base e topo DEVEM ser medidos do plano de elevação zero global, como na SPEC-005. (US-005)
- **FR-013**: A parede DEVE ser considerada pelo corpo físico, com espessura, base e altura próprias, menos os vãos, e contada uma vez, mesmo entre dois ambientes. (US-002)
- **FR-014**: Limites virtuais NÃO DEVEM ser obstáculo em nenhuma relação. (US-002)
- **FR-015**: A frente e os lados do objeto DEVEM seguir a convenção da SPEC-005, inclusive nos tipos simétricos. (US-006)
- **FR-016**: A análise DEVE ter duas etapas: primeiro os volumes e, quando eles se sobrepõem, as partes. O resultado de cada par DEVE ser um só entre: **sem interseção**, **contato**, **sem colisão entre as partes**, **possível colisão** e **colisão identificada** (P-01). (US-001, US-002)
- **FR-017**: Todo texto de resultado identificado DEVE se referir ao desenho e às medidas da casa, e NÃO DEVE afirmar nada sobre o produto real. (US-008)

**Tolerância**

- **FR-020**: A tolerância espacial é τ = **1 mm** (P-03). Entre dois corpos, `h` é o menor deslocamento horizontal que os separa (negativo se já estão separados, com o valor da distância) e `v` é a altura em comum (negativa se há espaço entre eles). Há **sobreposição** só com `h > τ` e `v > τ`. Há **contato** quando não há sobreposição, `h ≥ −τ` e `v ≥ −τ`. Fora disso, estão **separados**. O valor exato de 1 mm é contato. (US-001, US-005)
- **FR-023**: "Encostado" DEVE exigir contato entre superfícies com área positiva. É **vertical** quando `|v| ≤ τ` e as projeções se sobrepõem em mais que τ. É **lateral** quando `v > τ` e duas faces voltadas uma para a outra têm um trecho comum maior que τ, com distância de até τ **em todo ele**. Um canto ou uma aresta contra uma face não atende a isso, qualquer que seja o giro. Sem área, o painel NÃO DEVE dizer que estão encostados. (US-005, US-006)
- **FR-024**: "Encostado" NÃO DEVE ser apresentado como apoio, fixação ou estabilidade, e contato só por canto ou aresta NÃO DEVE gerar conflito. No K-11, só o contato com área conta como encostado. (US-005)
- **FR-021**: A tolerância DEVE ser única para objetos, paredes, vãos e limites, ter nome e uso próprios, e NÃO DEVE ser editável nem mudar as tolerâncias do Geometry Core. Ela NÃO DEVE mudar nenhuma medida guardada. (US-001)
- **FR-022**: Quando a tolerância muda a leitura de uma relação, a medida mostrada DEVE continuar sendo a calculada, sem arredondamento intermediário. (US-006)

**Relações entre objetos**

- **FR-030**: Cada par de objetos DEVE ser avaliado uma vez, e a relação de A com B DEVE ser a mesma de B com A. (US-001)
- **FR-031**: Partes sobrepostas DEVEM gerar **K-01**, com a menor distância horizontal que separa os dois volumes e a altura em comum. (US-001)
- **FR-032**: Volumes sobrepostos com partes que não se cruzam NÃO DEVEM gerar resultado na lista. A relação DEVE poder ser lida no painel do objeto selecionado (P-23). (US-001)
- **FR-035**: Volumes sobrepostos cujas partes não puderam ser comparadas DEVEM gerar **K-02**, e o estado da análise DEVE ser "incompleta" (P-23). (US-001, US-011)
- **FR-033**: Um tapete DEVE gerar **K-03**, e não K-01, só quando a "Regra do tapete" abaixo é verdadeira (P-02, P-24). Em qualquer outro caso, ele DEVE seguir as regras de todo objeto. (US-001)
- **FR-036**: Paredes, aberturas e limites da casa DEVEM ser conferidos para tapetes, com a única diferença do FR-063. (US-002, US-003, US-004)
- **FR-037**: A regra do tapete NÃO DEVE valer entre tapetes. Dois tapetes que se sobrepõem em mais que τ DEVEM gerar K-01, mesmo no chão, e dois que só se tocam NÃO DEVEM. (US-001)
- **FR-034**: Contato e proximidade NÃO DEVEM gerar resultado na lista. São consultados pelo objeto (FR-080). (US-001, US-006)

**Regra do tapete.** Com τ = 1 mm, para um objeto R e outro O, a exceção vale **só se todas** forem verdadeiras:

1. R é do tipo tapete, e O não é.
2. `base(R) ≤ τ`: o tapete está no piso de referência, a elevação zero global.
3. Alguma parte de O se sobrepõe a R, pela regra do FR-020, em comparação conclusiva.
4. `topo(O) > topo(R) + τ`: o objeto passa do topo do tapete.

Das condições 2 e 3 segue que a base de O está dentro da espessura do tapete, ou seja, O está **sobre** ele. A regra é avaliada para cada par, não depende da ordem e não cria ligação entre os dois.

| Caso                                                             | Condição que falha                  | Resultado                                                        |
| ---------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------- |
| Sofá no chão sobre tapete no chão                                | nenhuma                             | K-03                                                             |
| Sofá elevado 5 mm sobre tapete de 10 mm                          | nenhuma                             | K-03                                                             |
| Sofá com a base no topo do tapete                                | 3                                   | Contato vertical                                                 |
| Tapete a 1 mm do chão                                            | nenhuma                             | K-03                                                             |
| Tapete a 2 mm do chão, sob sofá no chão                          | 2                                   | K-01                                                             |
| Tapete a 40 cm atravessando um sofá                              | 2                                   | K-01                                                             |
| Objeto com o topo na altura do topo do tapete, ou até 1 mm acima | 4                                   | K-01                                                             |
| Dois tapetes no chão, sobrepostos                                | 1                                   | K-01. Elevar o de cima até o topo do outro resolve               |
| Tapete elevado sobre outro tapete, com móvel no chão             | 2, no tapete de cima                | K-03 com o de baixo e K-01 com o de cima. Elevar o móvel resolve |
| Partes do objeto não comparáveis                                 | 3                                   | K-02                                                             |
| Tapete em parede, vão ou fora da casa                            | não se aplica: não é par de objetos | K-04, K-05 ou K-12, K-08 ou K-09                                 |

**Relações verticais**

- **FR-040**: Dois elementos cujos intervalos verticais não se sobrepõem NÃO DEVEM gerar conflito, qualquer que seja a projeção no chão. (US-005)
- **FR-041**: O contato vertical DEVE ser dito como "encostado em", e NÃO DEVE ser chamado de apoio, sustentação ou estabilidade. (US-005)
- **FR-042**: Um objeto com elevação maior que τ, sem estar encostado (FR-023) e sem sobreposição com nenhum objeto ou parede, DEVE gerar **K-11**, só como informação (P-05). (US-005)
- **FR-043**: A referência de altura DEVE ser o **topo mais alto, em elevação global (base + altura), entre as paredes que contornam os ambientes que o objeto ocupa**. Um objeto cujo topo passa dela em mais que τ DEVE gerar **K-10**, dito como possível. O texto NÃO DEVE falar em teto atravessado. Um objeto que não ocupa nenhum ambiente NÃO DEVE gerar K-10 (P-05). (US-005)

**Paredes**

- **FR-050**: Uma parte de objeto que cruza a parede sólida DEVE gerar **K-04**, um por objeto, com todas as paredes atravessadas e, em cada uma, a menor distância horizontal que o separa dela. (US-002)
- **FR-051**: Se o volume cruza a parede sólida ou o vão e as partes não puderam ser comparadas, DEVE haver **K-02** com a parede ou a abertura. Se as partes foram comparadas e não cruzam, NÃO DEVE haver resultado. (US-002, US-003)
- **FR-052**: Ocultar uma parede na cena NÃO DEVE mudar nenhum resultado. (US-002)

**Portas, passagens e janelas**

- **FR-060**: Uma parte de objeto dentro do vão de uma porta ou passagem DEVE gerar **K-05**, um por vão, com todos os objetos que o ocupam. (US-003)
- **FR-061**: O K-05 DEVE informar a largura livre: o maior trecho contínuo da largura do vão sem nenhuma parte de objeto em nenhuma altura dele. Com largura livre dentro da tolerância, o vão está ocupado **por inteiro**; senão, **em parte**. A classificação DEVE usar o valor sem arredondar, e o texto NÃO DEVE dizer se uma pessoa passa (G-04). (US-003)
- **FR-062**: Uma parte de objeto dentro do vão de uma janela DEVE gerar **K-06**, um por vão, sem supor que a janela abre ou precisa de acesso (P-07). (US-003)
- **FR-063**: Um tapete no chão (`base ≤ τ`) dentro do vão de uma porta ou passagem DEVE gerar **K-12**, só como informação, sem contar como ocupação nem reduzir a largura livre. Um tapete elevado DEVE seguir o FR-060 (P-24). (US-003)
- **FR-064**: O sistema NÃO DEVE supor folha, arco, sentido nem mecanismo de porta ou janela, e DEVE dizer que a abertura da folha não é conferida (P-07). (US-003)
- **FR-065**: O painel de uma porta ou passagem DEVE dizer, **para cada um dos dois lados**, a distância livre em frente a ela. Como não há sentido de abertura cadastrado, nenhum lado é tratado como o da folha. A região de cada lado DEVE ser a faixa que começa na face da parede, tem a largura do vão, vai da base ao topo do vão e segue perpendicular à parede (P-07). (US-003, US-006)
- **FR-067**: A distância em frente à porta DEVE ser a menor, na perpendicular, da face da parede até a primeira parte de objeto ou parede sólida que entra na faixa em mais que τ na largura e na altura. Um tapete no chão NÃO DEVE contar. Um objeto que cruza o plano da face dá distância zero. A medida NÃO DEVE parar no fim da área da casa: do lado de fora, contam os objetos e paredes que existirem (EC-79, A-05 do plano). Sem nenhum obstáculo na faixa, o texto DEVE dizer "nada encontrado". (US-003, US-006)
- **FR-066**: A pessoa DEVE poder informar, uma vez para a casa, a distância mínima que quer em frente a portas e passagens. O campo DEVE começar vazio e sem valor sugerido (P-08). Com o valor informado, um **objeto** que esteja a menos que ele, em mais que τ, DEVE gerar **K-07**, um por lado, com a medida e o valor pedido. Uma parede próxima NÃO DEVE gerar K-07, e um objeto que já ocupa o mesmo vão conta só no K-05. (US-003)
- **FR-068**: O valor do FR-066 DEVE ser digitado em metros, com até três casas e as regras de entrada da SPEC-004, de 0,01 m a 10,00 m. São limites técnicos, e a tela NÃO DEVE apresentá-los como recomendação. Uma entrada inválida DEVE ser recusada com explicação, mantendo o valor anterior. Apagar o campo DEVE desligar o aviso. (US-003)
- **FR-069**: O valor do FR-066 DEVE valer só enquanto a casa está aberta, fora do histórico, do arquivo e da gravação automática, e DEVE ser descartado ao fechar, recarregar ou trocar de casa. Mudá-lo ou removê-lo DEVE atualizar só os K-07, sem gravação e sem passo de desfazer (P-17). (US-003, US-011)

**Ambientes e limites da casa**

- **FR-070**: A área da casa DEVE ser a união dos polígonos internos dos ambientes declarados e dos corpos das paredes, em planta (P-06). (US-004)
- **FR-075**: Os vãos, as soleiras e as superfícies de transição DEVEM fazer parte da área da casa: em planta, o corpo da parede é contínuo sob portas, passagens e janelas. O limite virtual não tem espessura, e a emenda entre dois ambientes integrados NÃO DEVE criar falha na área. (US-003, US-004)
- **FR-076**: O retângulo envolvente da casa NÃO DEVE substituir a área: a reentrância de uma casa em L, um pátio e um espaço fechado não declarado ficam fora. (US-004)
- **FR-077**: Estar na área da casa, atravessar uma parede e ocupar um vão DEVEM ser conclusões independentes: um objeto dentro da parede externa está na área e gera K-04, e não K-08. (US-002, US-003, US-004)
- **FR-071**: Um objeto com algum ponto da projeção a mais de τ da área da casa DEVE gerar **K-08**. Se nada da projeção entra na área em mais que τ, DEVE gerar **K-09**. Os dois NÃO DEVEM aparecer juntos para o mesmo objeto. (US-004)
- **FR-072**: A conferência DEVE considerar a área inteira da projeção das partes no chão, e não só os cantos ou o ponto de referência, inclusive em ambientes não convexos. (US-004)
- **FR-073**: O painel do objeto DEVE dizer os ambientes que ele ocupa, à parte do ambiente do ponto de referência, que continua como na SPEC-005. Ocupar mais de um ambiente NÃO DEVE ser conflito nem atenção. (US-004)
- **FR-074**: Nenhuma ligação entre objeto e ambiente DEVE ser gravada. (US-004, US-011)

**Distâncias**

- **FR-080**: Com um objeto selecionado, a pessoa DEVE poder consultar a distância livre horizontal para a frente, trás, esquerda e direita **dele**, pela orientação da SPEC-005, com o nome do obstáculo (P-10). A medida DEVE partir da face do volume do objeto, na faixa da largura (ou profundidade) e da altura dele, até a primeira parte de outro objeto ou parede sólida que entra na faixa em mais que τ. (US-006)
- **FR-084**: Nas distâncias do FR-080, NÃO DEVEM contar como obstáculo: tapete no chão, limite virtual e vão livre. A medida segue pelo vão até o próximo obstáculo. (US-006)
- **FR-085**: Um obstáculo a até τ DEVE dar distância zero, e só DEVE ser dito como encostado pelo FR-023. Um que cruza o plano da face DEVE dar distância zero, com o texto de que ele já ocupa aquele lado. Sem obstáculo até o fim da área da casa, "nada encontrado até o limite da casa". Um objeto todo fora da casa NÃO DEVE ter distâncias. (US-006)
- **FR-081**: Toda distância DEVE ser entre superfícies, com o sentido dito em palavras, e NUNCA entre centros. (US-006)
- **FR-082**: Distâncias DEVEM ser calculadas em milímetros e mostradas em metros, com as regras da SPEC-004, que mostram os milímetros quando existem: 16 mm é "0,016 m". (US-006)
- **FR-083**: O painel DEVE dizer em que objetos e paredes o objeto está encostado, inclusive embaixo e em cima. (US-005, US-006)

**Circulação**

- **FR-090**: Esta spec NÃO DEVE avaliar conectividade, rotas, deslocamento nem adequação da circulação, e DEVE dizer que a circulação contínua não é conferida. As distâncias dos FR-065 e FR-080 são o que ela oferece (P-09). (US-007)
- **FR-091**: Nenhum texto DEVE afirmar que há circulação adequada, que uma pessoa passa ou que uma norma é atendida. (US-007)

**Classificação**

- **FR-100**: Todo resultado DEVE ter categoria, gravidade e certeza, ditas à parte, conforme "Categorias de Resultado" (P-04). (US-008)
- **FR-101**: A gravidade DEVE ser uma entre **conflito**, **atenção** e **informação**. A certeza, uma entre **identificado** e **possível**. (US-008)
- **FR-102**: Nenhum resultado possível DEVE ter gravidade de conflito. (US-008)
- **FR-103**: Resultados DEVEM ser distintos do estado da análise. "Incompleta" e "indisponível" são estados, e não resultados. (US-008)
- **FR-104**: O detalhe de um resultado DEVE dizer quando ele depende de medida padrão do catálogo ou de medida da casa não revisada, porque a conclusão pode mudar com a medida real. (US-008)

**Contrato dos resultados**

- **FR-110**: Cada resultado DEVE trazer, sem depender da tela: identidade, categoria, gravidade, certeza, elementos envolvidos (tipo e identidade), medidas com nome e unidade, lugar na planta e limitações que valem para ele. Textos prontos NÃO DEVEM fazer parte dele. (US-008)
- **FR-111**: A identidade DEVE ser formada pela categoria e pelos elementos que a definem, com tipo e identidade, e NÃO DEVE mudar com a ordem das listas nem usar identificadores de malha. (US-008, US-009)
- **FR-112**: A mesma casa DEVE dar os mesmos resultados, na mesma ordem: por gravidade, categoria e identidade dos elementos. (US-008)
- **FR-113**: NÃO DEVEM existir dois resultados com a mesma identidade. (US-001)
- **FR-114**: Uma identidade igual em coleções diferentes NÃO DEVE misturar elementos. (US-008)

**Ciclo de vida**

- **FR-120**: A análise DEVE ser refeita depois de cada alteração confirmada que mude objetos (inserir, mover, girar, medir, elevar, duplicar, remover, levar ao ambiente) ou a geometria da casa, depois de desfazer e refazer, e ao abrir, importar ou restaurar (P-13). (US-009)
- **FR-121**: Mudar cor, nome, seleção, câmera, zoom, ocultação ou valor de cota NÃO DEVE refazer a análise. Um nome mudado DEVE aparecer nos resultados. (US-009)
- **FR-122**: Durante arraste ou prévia, a análise NÃO DEVE rodar. O resumo DEVE dizer que há uma edição em andamento e que os números são de antes dela. Os resultados do elemento em movimento DEVEM aparecer como "em espera", e o destaque deles NÃO DEVE aparecer na posição antiga (P-13). (US-009)
- **FR-126**: Cancelar a edição DEVE devolver a apresentação do estado confirmado, sem análise nova. Uma operação recusada NÃO DEVE mudar nem marcar nenhum resultado. (US-009)
- **FR-123**: Um resultado calculado para um estado anterior NÃO DEVE ser mostrado como atual. (US-009)
- **FR-124**: Se a análise for feita só em parte por desempenho, o resultado DEVE ser idêntico ao da análise completa. (US-009)
- **FR-125**: A abertura do editor NÃO DEVE esperar a análise. Até ela terminar, a tela DEVE dizer que a conferência está em andamento. (US-009, NFR-005)

**Interface**

- **FR-130**: O editor DEVE ter uma região própria para os resultados em `/visualizacao`, chamada **"Conferência do espaço"**, com resumo, lista e detalhe, fora da cena e sem reduzir a área útil dela (P-14). (US-008)
- **FR-131**: O resumo DEVE dizer em texto quantos conflitos e pontos de atenção existem, e estar visível sem abrir a lista. As informações DEVEM ficar à parte, recolhidas, com a quantidade. (US-008)
- **FR-132**: O detalhe DEVE dizer: o que foi encontrado, os elementos, o ambiente, a medida, se é identificado ou possível, e as limitações. (US-008)
- **FR-133**: Abrir um resultado NÃO DEVE mudar a seleção nem a câmera. Cada elemento envolvido DEVE ter um controle que o seleciona pela seleção que já existe (P-15). (US-008)
- **FR-134**: O painel de um objeto ou abertura selecionado DEVE mostrar os resultados que o envolvem. (US-008)
- **FR-135**: A lista DEVERIA permitir filtrar por gravidade e por ambiente, e ir ao próximo e ao anterior. Com filtro, o total sem filtro DEVE continuar visível. (US-008)
- **FR-136**: Com muitos resultados, a lista DEVE mostrar os 50 primeiros na ordem do FR-112 e "Mostrar mais". O total DEVE ser sempre o real, e a tela DEVE dizer que só a apresentação está limitada (P-12). Numa análise incompleta, a quantidade DEVE ser dita como "ao menos", e nunca como total. (US-008)
- **FR-137**: Resultados NÃO DEVEM poder ser dispensados ou silenciados (P-16). Filtros e paginação NÃO DEVEM mudar a existência nem a contagem deles. (US-008)
- **FR-138**: Uma casa sem objetos DEVE mostrar que não há nada a conferir. (EC-69)

**Destaque na cena**

- **FR-150**: O resultado aberto DEVE ter os elementos destacados na cena, e só ele: NÃO DEVEM existir marcas permanentes de todos os resultados (P-18). (US-008)
- **FR-151**: O destaque de resultado DEVE se distinguir do de seleção pela forma do traço, e não só pela cor. Um elemento que é os dois DEVE mostrar os dois. (US-008)
- **FR-152**: O destaque NÃO DEVE mudar a cor escolhida pela pessoa, nem refazer a forma dos objetos ou a cena da casa. (US-008, NFR-005)
- **FR-153**: Um elemento oculto ou atrás de outro DEVE poder ser localizado pelo destaque, como na seleção de hoje, e pelo ambiente dito em texto. (US-008)

**Textos**

- **FR-160**: O aviso da SPEC-005 "O sistema ainda não verifica…" DEVE ser trocado, nos dois lugares em que aparece, por: "Você pode deixar os objetos onde quiser. O sistema identifica conflitos e mede espaços com base nas medidas e no desenho simplificado do projeto. A análise não garante a compatibilidade com produtos reais, a circulação adequada nem a conformidade com normas, e não confere a abertura de portas e janelas." (P-19) (US-008)
- **FR-164**: Enquanto as distâncias da US-006 não estiverem disponíveis, o texto DEVE dizer só "identifica conflitos". "Onde quiser" NÃO DEVE mudar os limites técnicos de posição, que continuam sendo recusados com explicação. (US-008, US-010)
- **FR-161**: O sistema DEVE dizer, junto dos resultados, o que **não** confere: circulação, abertura de portas e janelas, espaço de instalação, teto, apoio e peso, e normas. (US-007, US-008)
- **FR-162**: Nenhum texto DEVE afirmar que um objeto cabe, passa, está seguro ou bem posicionado, nem que a casa está sem problemas. (US-008)
- **FR-163**: A ausência de resultados DEVE ser dita como "nenhum conflito encontrado no que o sistema confere", e só quando a análise do estado atual terminou completa. Enquanto só as relações entre móveis forem conferidas, a frase DEVE ser "Nenhum conflito entre móveis. Paredes e portas ainda não são conferidas.", e a segunda parte DEVE acompanhar também qualquer contagem (G-02). (US-008)

**Gravação e arquivo**

- **FR-170**: Resultados, medidas derivadas, preferências e destaques NÃO DEVEM ser gravados nem exportados. O formato da casa continua na versão 2 (P-17). (US-011)
- **FR-171**: Abrir uma casa e consultar resultados NÃO DEVE escrever no armazenamento, nem migrar uma gravação da versão 1. (US-011)

**Falhas**

- **FR-180**: A análise DEVE ter um estado: em andamento, completa, incompleta ou indisponível. (US-008, US-011)
- **FR-181**: Se um elemento não puder ser analisado, os demais DEVEM ser, e o estado DEVE ser "incompleta", citando o elemento. (US-011)
- **FR-182**: Uma falha inesperada DEVE dar o estado "indisponível", com a opção de tentar de novo, sem afetar edição, histórico, gravação ou exportação. (US-011)
- **FR-183**: Trocar de casa DEVE descartar os resultados e a análise da anterior. (US-009)
- **FR-184**: Uma falha do destaque ou da cena NÃO DEVE afetar a lista. (US-008)

**Organização da entrega**

- **FR-190**: A SPEC-006 DEVE ser entregue em etapas e pull requests incrementais, cada um funcional, com testes, segurança, acessibilidade, documentação, evidência e CI verde. A divisão é do plano.
- **FR-191**: Extensão de contrato existente DEVE vir com justificativa, aprovação explícita do responsável e testes de regressão, antes do código que depende dela.
- **FR-192**: Os comportamentos das SPECs 001 a 005 DEVEM continuar iguais, salvo o texto do FR-160.

### Categorias de Resultado

Tabela definitiva (P-04). O contador geral é o resumo: conflitos e pontos de atenção, em números separados. Todo resultado também aparece no painel do objeto ou da abertura selecionada (FR-134).

| #    | Significado                                                                     | Gravidade  | Certeza      | Contador | Onde aparece             | Medida                          |
| ---- | ------------------------------------------------------------------------------- | ---------- | ------------ | -------- | ------------------------ | ------------------------------- |
| K-01 | Dois móveis ocupam o mesmo espaço                                               | Conflito   | Identificado | Sim      | Resumo e lista           | Quanto afastar; altura em comum |
| K-02 | Possível colisão com móvel, parede ou vão: as partes não puderam ser comparadas | Atenção    | Possível     | Sim      | Resumo e lista           | —                               |
| K-03 | Tapete no chão sob um móvel                                                     | Informação | Identificado | Não      | "Informações", recolhida | —                               |
| K-04 | Móvel atravessa uma ou mais paredes                                             | Conflito   | Identificado | Sim      | Resumo e lista           | Quanto afastar de cada parede   |
| K-05 | Porta ou passagem ocupada, em parte ou por inteiro                              | Conflito   | Identificado | Sim      | Resumo e lista           | Largura livre                   |
| K-06 | Vão de janela ocupado                                                           | Atenção    | Identificado | Sim      | Resumo e lista           | Largura e altura ocupadas       |
| K-07 | Menos espaço em frente à porta do que a pessoa pediu                            | Atenção    | Identificado | Sim      | Resumo e lista           | Distância medida e pedida       |
| K-08 | Parte fora da casa                                                              | Atenção    | Identificado | Sim      | Resumo e lista           | —                               |
| K-09 | Todo fora da casa                                                               | Atenção    | Identificado | Sim      | Resumo e lista           | —                               |
| K-10 | Mais alto que as paredes do ambiente                                            | Atenção    | Possível     | Sim      | Resumo e lista           | Topo do móvel e da parede       |
| K-11 | Elevado, sem nada encostado                                                     | Informação | Identificado | Não      | "Informações", recolhida | Distância até o chão            |
| K-12 | Tapete no chão em porta ou passagem                                             | Informação | Identificado | Não      | "Informações", recolhida | —                               |

**Não são categorias**: contato, proximidade, "sem colisão entre as partes" e as distâncias aparecem só no painel do elemento selecionado. "Incompleta" e "indisponível" são estados da análise.

"Conflito" quer dizer que dois elementos ocupam o mesmo espaço ou um acesso está ocupado, e não que o projeto está errado.

### Security & Privacy Requirements

> Não há rede, backend nem formato novo. O risco novo é o custo de análise sobre um arquivo hostil **válido**, e a confiança indevida em um resultado.

- **SEC-001**: A análise DEVE receber só casas que já passaram pela validação estrutural. O tipo estático NÃO DEVE ser prova.
- **SEC-002**: Os limites existentes (200 objetos, 200 paredes, 200 aberturas, 50 ambientes, envelope de coordenadas) NÃO DEVEM ser reduzidos para esconder custo de análise.
- **SEC-003**: O custo e a memória da análise DEVEM ter teto conhecido no pior caso permitido por esses limites, com teste.
- **SEC-004**: A quantidade de elementos criados na tela por resultados DEVE ter teto, qualquer que seja o total (FR-136).
- **SEC-005**: Nenhuma entrada válida DEVE causar laço sem fim, exceção sem tratamento ou número não finito num resultado.
- **SEC-006**: Uma falha de análise NÃO DEVE corromper nem impedir de gravar ou exportar a casa.
- **SEC-007**: Nomes de objetos, ambientes e paredes DEVEM aparecer só como texto e com tamanho limitado, inclusive em anúncios.
- **SEC-008**: Resultados revelam a disposição e o uso da casa. Eles NÃO DEVEM ir para o console, o endereço da página, a rede ou o armazenamento. Mensagens de falha NÃO DEVEM mostrar código nem identificador interno.
- **SEC-009**: Um resultado incompleto, antigo ou em andamento NÃO DEVE ser apresentado como completo.
- **SEC-010**: A CSP e os controles existentes NÃO DEVEM ser enfraquecidos.
- **SEC-011**: O plano DEVE atualizar a análise de ameaças: arquivos hostis válidos, explosão de pares e de resultados, travamento da tela e resultados desatualizados.
- **SEC-012**: Um nome escolhido pela pessoa NÃO DEVE poder se passar por mensagem do sistema: DEVE aparecer delimitado e com o tipo do elemento, também para leitor de tela (EC-76).
- **SEC-013**: O custo da análise DEVE ser medido somado ao que já bloqueia a página, inclusive na grade válida de 1.000 junções, que hoje custa cerca de 0,5 s sem ela.

### Non-Functional Requirements

- **NFR-001 (Precisão)**: Relações e medidas DEVEM ser calculadas em milímetros, sem arredondamento intermediário, e diferir do valor feito à mão em no máximo 0,01 mm nas fixtures.
- **NFR-002 (Determinismo)**: A mesma casa DEVE dar o mesmo resultado, sem relógio, acaso, ordem de listas ou navegador.
- **NFR-003 (Estabilidade)**: Mover ou girar a casa inteira com seus objetos NÃO DEVE mudar nenhuma categoria, salvo em relações a menos de 0,01 mm do limite da tolerância.
- **NFR-004 (Telas estreitas)**: A partir de 360 px, por toque, DEVE ser possível ler o resumo, abrir um resultado e selecionar um elemento, sem rolagem lateral.
- **NFR-005 (Desempenho)**: As metas das SPECs 003 a 005 DEVEM continuar atendidas **com a análise ligada**, inclusive com 200 objetos (SC-013 a SC-016).
- **NFR-006 (Memória)**: Cem alterações seguidas NÃO DEVEM aumentar de forma contínua a memória nem os recursos gráficos.
- **NFR-007 (Simplicidade)**: Web Workers, árvores espaciais, bibliotecas de colisão, motores de física e dependências novas NÃO DEVEM ser adotados sem medição que mostre a necessidade.
- **NFR-008 (Linguagem)**: Textos em português, sem "colisão de volumes", "bounding box", "interseção", "eixo", "tolerância" ou nome de biblioteca.

**Acessibilidade**

- **NFR-010**: A região de resultados DEVE atender à WCAG 2.2 AA e funcionar só com teclado, com foco visível.
- **NFR-011**: Tudo o que um resultado informa DEVE existir em texto. A cena só reforça.
- **NFR-012**: Gravidade e certeza DEVEM ser ditas em palavras, com ícone e texto, e nunca só por cor.
- **NFR-013**: Cada resultado DEVE ter nome acessível que o identifique fora de contexto, e cada controle DEVE citar o elemento ("Selecionar Sofá").
- **NFR-014**: Depois de uma alteração confirmada, DEVE haver no máximo **um** anúncio sobre resultados, só se a quantidade de conflitos ou de atenções mudou, junto do anúncio da operação e sem interrompê-lo. Durante arraste e passos repetidos, nenhum além do último.
- **NFR-015**: Uma atualização da lista NÃO DEVE tirar o foco de onde a pessoa está, salvo se o item focado deixou de existir (EC-43).
- **NFR-016**: O destaque de resultado DEVE ter contraste de 3:1 sobre qualquer cor escolhida pela pessoa, e nada DEVE piscar ou se animar sozinho.

### Restrições Tecnológicas Impostas

- Domínio sem React, Next.js, Three.js, Zustand ou navegador (Constitution II). Validação de dados externos com Zod.
- Cena sob demanda, sem laço contínuo, com liberação de recursos.
- Persistência só local. Sem backend, rede ou conta.
- Tailwind CSS, shadcn/ui, tokens do design system e Lucide.
- Sem dependência nova sem justificativa. TypeScript 6 e React abaixo de 19.4.

**Revisão do `SECURITY.md`** (2026-12-22: Geometry Core, renderer, gravação local, arquivos, ameaças do editor e mobília)

| Já registrado lá                                                                 | Efeito nesta spec                                                           |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Projeto no limite bloqueia a página; grade de 1.000 junções custa cerca de 0,5 s | Faltava. SEC-013 e V-01                                                     |
| Um nome pode imitar uma mensagem do sistema                                      | Piora, porque os resultados citam nomes em frases. Faltava. SEC-012 e EC-76 |
| Mensagens sem código, campo ou identificador                                     | Faltava para as falhas da análise. SEC-008                                  |
| T-14: a casa parecer segura para obra; uma captura só da cena perde os avisos    | FR-161 a FR-163. A captura continua como risco residual                     |
| `analyzeProject` confia no tipo                                                  | SEC-001: só casas já validadas                                              |
| Só um Apple M4 foi medido                                                        | V-01 e SC-013 a SC-016 valem só para essa máquina                           |
| Mobília revela o uso de cada cômodo; duas abas; arquivo inválido; CSP            | SEC-008, SEC-010, FR-171 e FR-183. Sem requisito novo                       |

### Contratos Atuais e o que Muda

| #    | Contrato atual                                                                                                                                                          | Efeito nesta spec                                                                                                |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| C-01 | FR-045 e P-19 da SPEC-005: texto permanente "ainda não verifica", com testes que o exigem                                                                               | Fica falso. É trocado pelo P-19 desta spec, com os testes                                                        |
| C-02 | FR-152 da SPEC-005: a validação de objetos não inclui colisão                                                                                                           | Continua: a validação estrutural não muda. A análise é outra coisa                                               |
| C-03 | FR-153 da SPEC-005 e o teste que procura afirmações de que algo cabe                                                                                                    | Continua, e passa a cobrir os textos novos                                                                       |
| C-04 | Geometry Core: cada tolerância tem um só uso e não deve ser reaproveitada                                                                                               | A tolerância espacial é própria, mesmo com o valor de 1 mm de outra (FR-021)                                     |
| C-05 | Geometry Core: `clearances` mede entre faces de paredes e "não serve para encaixe de móveis"                                                                            | Não é usado para as distâncias desta spec                                                                        |
| C-06 | ADR-0008: o miolo de uma junção pertence a uma parede só por convenção de representação                                                                                 | Um objeto só no miolo pode citar uma parede e não a vizinha. Por isso o K-04 é um por objeto, e não por parede   |
| C-07 | O efeito `objects` do editor inclui cor e nome                                                                                                                          | O FR-121 precisa olhar a mudança, e não só o tipo do efeito. Desfazer e refazer não informam efeito              |
| C-08 | `/verificacao` é uma rota temporária com casas de teste                                                                                                                 | A região nova não se chama "Verificação" (P-14)                                                                  |
| C-09 | Constitution III: a validação espacial distingue encaixe, colisão com paredes e objetos, folgas de instalação, espaço de abertura, circulação e informação insuficiente | K-01 a K-12 cobrem colisões e limites. O que não tem dado é declarado como não conferido (FR-161), e não omitido |

### Possíveis Extensões de Contratos

Nenhuma está aprovada. Pelas respostas ao P-01, P-02 e P-09, nenhuma é indispensável nos pacotes atuais: E-01 a E-03 podem ser resolvidas no domínio espacial, E-05 é só da tela, e E-04, E-06 e E-07 só seriam necessárias com opções não aprovadas. A tabela diz o que falta, quem depende e as alternativas.

| #    | Capacidade ausente                                              | Requisito              | Pacote responsável            | Alternativas                                                                                   | Impacto                                                        |
| ---- | --------------------------------------------------------------- | ---------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| E-01 | Relação e distância entre dois polígonos                        | FR-016, FR-072, FR-080 | Domínio novo ou Geometry Core | Escrever no domínio espacial, sobre as primitivas públicas; ou acrescentar em `/relations`     | Só acréscimo, se for no Geometry Core                          |
| E-02 | Retângulo do vão em planta, pronto                              | FR-013, FR-060         | Geometry Core                 | Derivar dos trechos do vão em cada face, que já são públicos (preferida); ou expor o retângulo | Nenhum na primeira; só acréscimo na segunda                    |
| E-03 | Partes do objeto na posição da casa                             | FR-011                 | Mobília                       | Compor `shapeOf` com `frameOf` no domínio novo (preferida); ou expor pronta                    | Nenhum na primeira                                             |
| E-04 | Polígono dos espaços fechados não declarados e contorno externo | P-06, só na opção C    | Geometry Core                 | Não usar: a opção que pede isto não foi aprovada                                               | Extensão da análise da SPEC-002                                |
| E-05 | Destaque com outro traço                                        | FR-151                 | `apps/web`                    | Variação do destaque atual                                                                     | Nenhum no renderer                                             |
| E-06 | Câmera que enquadra um elemento                                 | P-15, só na opção B    | `apps/web` e renderer         | Não usar: a opção que pede isto não foi aprovada                                               | Comando novo nas três câmeras                                  |
| E-07 | Folha, lado e sentido de abertura                               | P-07, só na opção C    | Geometry Core                 | Não usar: a opção que pede isto não foi aprovada                                               | Schema novo do projeto, versão 3 do arquivo, edição e migração |

### Decisões de Produto

Todas decididas pelo responsável em 2026-12-22. O detalhe de cada uma mantém as alternativas avaliadas.

| #    | Decisão                    | Escolha                                      | Onde está                    |
| ---- | -------------------------- | -------------------------------------------- | ---------------------------- |
| P-01 | Precisão                   | B: volumes, depois partes                    | FR-016                       |
| P-02 | Sobreposições intencionais | A: só o tapete                               | FR-033, FR-036               |
| P-03 | Tolerância                 | A: 1 mm                                      | FR-020 a FR-023              |
| P-04 | Classificação              | A: 12 categorias                             | FR-100 a FR-103, K-01 a K-12 |
| P-05 | Altura e apoio             | A: contato, falta de contato e altura        | FR-041 a FR-043              |
| P-06 | Limites da casa            | A: ambientes e paredes                       | FR-070 a FR-077              |
| P-07 | Portas e janelas           | B: vão e frente da porta                     | FR-060 a FR-067              |
| P-08 | Distância pedida           | B: valor opcional                            | FR-066, FR-068, FR-069       |
| P-09 | Circulação                 | A: só distâncias locais                      | FR-090, FR-091               |
| P-10 | Distâncias                 | A: quatro direções e contatos                | FR-080 a FR-085              |
| P-11 | Desempenho                 | A: metas da SPEC-005 mantidas                | NFR-005, SC-013 a SC-016     |
| P-12 | Muitos resultados          | A: contar todos, 50 por vez                  | FR-136                       |
| P-13 | Momento                    | A: após confirmar                            | FR-120 a FR-126              |
| P-14 | Lugar                      | A: resumo e lista no painel                  | FR-130 a FR-134              |
| P-15 | Seleção e câmera           | A: só destacar                               | FR-133                       |
| P-16 | Dispensar                  | A: não                                       | FR-137                       |
| P-17 | Gravar                     | A: nada                                      | FR-069, FR-170, FR-171       |
| P-18 | Destaque                   | A: só o resultado aberto                     | FR-150 a FR-153              |
| P-19 | Texto                      | B: com dois acréscimos                       | FR-160, FR-164               |
| P-20 | Prioridades                | A: P2 para US-006, frente da porta e filtros | Histórias                    |
| P-21 | Sessão externa             | A: uma sessão, evidências separadas          | SC-024                       |
| P-22 | Domínio                    | A: decidir no plano, preferência por pacote  | D-01                         |
| P-23 | Quando é "possível"        | A: partes não comparáveis                    | FR-032, FR-035               |
| P-24 | Regra do tapete            | C: no chão e com o objeto passando do topo   | FR-033, FR-037               |

**Precisão e classificação**

**P-01 — Precisão da detecção** (FR-016; itens 1, 2 e 6) · **decidida: B**

| Opção                                     | Vantagens                                                               | Desvantagens e consequências                                                                    |
| ----------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| A) Só volumes                             | A mais simples                                                          | Nada pode ser dito como certeza. Toda cadeira sob mesa vira aviso, e a pessoa aprende a ignorar |
| **B) Volumes e depois partes** (aprovada) | Separa certeza de possibilidade. Usa as partes que já existem, sem cena | Mais casos de teste. A certeza vale para o desenho simplificado, e não para o produto real      |
| C) Só partes                              | Lista mais curta                                                        | Esconde casos duvidosos, como uma cadeira cujo braço real bateria no tampo                      |

**P-02 — Sobreposições intencionais** (FR-033, FR-063; item 3) · **decidida: A**

| Opção                                   | Vantagens                                                                                                          | Desvantagens e consequências                                     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| **A) Só o tapete tem regra** (aprovada) | Uma regra só. Os outros exemplos (TV no rack, planta na mesa, cadeira sob mesa) já se resolvem por altura e partes | O tapete vira caso especial por tipo                             |
| B) Lista de pares aceitos               | Cobre mais combinações                                                                                             | Subjetiva, cresce com o catálogo e pode esconder conflito real   |
| C) Nenhuma exceção                      | Regra única                                                                                                        | Todo tapete sob móvel é conflito: aviso falso em quase toda sala |

**P-03 — Contato e tolerância** (FR-020 a FR-022; itens 4 e 5) · **decidida: A**

| Opção                        | Vantagens                                                                            | Desvantagens e consequências                                        |
| ---------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| **A) 1 mm, fixa** (aprovada) | É a precisão da digitação e do desenho, e é menor que a menor medida possível (5 mm) | Uma sobreposição real de 1 mm é lida como encostado                 |
| B) Quase zero                | Nada escapa                                                                          | Móveis girados e encostados oscilam entre contato e conflito        |
| C) 1 cm                      | Menos avisos                                                                         | Esconde um tapete inteiro e conflitos que importam em nichos justos |

**P-04 — Categorias, gravidade e certeza** (FR-100 a FR-103; itens 6 e 7) · **decidida: A**

| Opção                                                          | Vantagens                                               | Desvantagens e consequências                                  |
| -------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------- |
| **A) K-01 a K-12, três gravidades e duas certezas** (aprovada) | O resumo conta só o que pede ação. Certeza dita à parte | Doze categorias a explicar, em linguagem comum                |
| B) Só conflito e possível conflito                             | Mais simples                                            | Mistura gravidade com certeza, e "fora da casa" não tem lugar |
| C) Mais níveis, com proximidade e contato na lista             | Mais completo                                           | Lista cheia de situações normais                              |

**P-05 — Apoio, elevação e altura** (FR-041 a FR-043; itens 8 e 9) · **decidida: A**

| Opção                                                                                                 | Vantagens                                                                                      | Desvantagens e consequências                            |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| **A) Dizer contato; informar "sem nada encostado"; atenção para mais alto que as paredes** (aprovada) | Mostra o quadro que ficou no meio da sala, onde a inserção o põe, e o guarda-roupa alto demais | K-10 usa a parede como referência, porque não há teto   |
| B) Só contato                                                                                         | Menos resultados                                                                               | A pessoa não percebe objetos suspensos nem altos demais |
| C) Classificar apoio                                                                                  | Parece mais útil                                                                               | Sugere estabilidade, que está fora do escopo            |

**Casa e vãos**

**P-06 — Limites da casa** (FR-070 a FR-073; itens 10 e 11) · **decidida: A**

| Opção                                            | Vantagens                                                                | Desvantagens e consequências                                                |
| ------------------------------------------------ | ------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| **A) Ambientes declarados e paredes** (aprovada) | Usa o que existe. Quem está na parede é conflito de parede, e não "fora" | Um espaço fechado sem ambiente declarado conta como fora, com texto próprio |
| B) Só os ambientes                               | Mais simples                                                             | Todo móvel numa porta seria "parte fora da casa"                            |
| C) Contorno externo                              | Inclui espaços não declarados                                            | Pede extensão do Geometry Core (E-04)                                       |

Nas três, atravessar um limite virtual não é conflito.

**P-07 — Portas, passagens e janelas** (FR-060 a FR-065; itens 12, 13 e 14) · **decidida: B**

| Opção                                                       | Vantagens                                    | Desvantagens e consequências                                                 |
| ----------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------- |
| A) Só o vão ocupado                                         | Mais simples                                 | O guarda-roupa a 5 cm da porta não aparece em lugar nenhum                   |
| **B) Vão ocupado e distância em frente à porta** (aprovada) | Usa só dados reais, e a pessoa vê o problema | A folha não é conferida, e isso é dito                                       |
| C) Acrescentar folha e sentido à casa                       | Permite conferir a abertura                  | Muda o projeto, o arquivo, o editor e a migração (E-07). Merece spec própria |

Janela: só o vão ocupado, como atenção, em A e B.

**P-08 — Distância mínima informada pela pessoa** (FR-066; item 17) · **decidida: B**

| Opção                                                                     | Vantagens                                       | Desvantagens e consequências                                                        |
| ------------------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| A) Nenhuma                                                                | Mais simples                                    | Móvel perto da porta nunca vira aviso. Só aparece ao selecionar a porta             |
| **B) Um valor opcional para portas e passagens, sem sugestão** (aprovada) | O aviso existe sem o produto inventar um limite | Quem não preencher não recebe o aviso. Precisa ser informado a cada abertura (P-17) |
| C) Valor padrão do produto                                                | Funciona sem configurar                         | É um limite ergonômico sem fundamento registrado, que a solicitação proíbe          |

**P-09 — Circulação** (FR-090; item 16) · **decidida: A**

| Opção                                     | Vantagens                             | Desvantagens e consequências                                                  |
| ----------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------- |
| **A) Só distâncias locais** (aprovada)    | Proporcional e honesta                | A pergunta "dá para circular?" continua sem resposta, e a tela diz isso       |
| B) A + aviso de estreitamento             | Mostra vãos estreitos entre móveis    | Precisa de limite informado e gera muitos avisos normais (criado-mudo e cama) |
| C) Conectividade entre portas e ambientes | Responde se um ambiente ficou isolado | Algoritmo bem maior, depende da largura de uma pessoa e pede spec própria     |

**P-10 — Distâncias oferecidas** (FR-080 a FR-083; item 15) · **decidida: A**

| Opção                                                          | Vantagens                                           | Desvantagens e consequências                                  |
| -------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------- |
| **A) Nas quatro direções do objeto, mais contatos** (aprovada) | Responde "quanto sobra" sem escolher dois elementos | Não mede entre dois móveis em diagonal                        |
| B) A + medir entre dois elementos escolhidos                   | Mais completa                                       | Precisa de um segundo elemento escolhido, e a seleção é única |
| C) Nenhuma                                                     | Menor                                               | US-006 sai                                                    |

**Momento e quantidade**

**P-11 — Metas de desempenho** (NFR-005; item 29) · **decidida: A**

| Opção                                                                                    | Vantagens                      | Desvantagens e consequências                                       |
| ---------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------ |
| **A) Manter as metas da SPEC-005 com a análise ligada, e os tetos do SC-014** (aprovada) | A pessoa não percebe a análise | O pior caso com 200 paredes e 200 vãos ainda não foi medido (V-01) |
| B) Aceitar atraso na lista, sem atrasar a edição                                         | Mais folga                     | Resultados aparecem depois do desenho                              |

**P-12 — Muitos resultados** (FR-136; itens 27 e 28) · **decidida: A**

| Opção                                                                     | Vantagens                   | Desvantagens e consequências                                        |
| ------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------- |
| **A) Analisar tudo, contar tudo, mostrar 50 e "Mostrar mais"** (aprovada) | O total é sempre verdadeiro | No pior caso, quase 20 mil resultados na memória                    |
| B) Parar a análise num teto                                               | Custo menor                 | Resultado incompleto por decisão do sistema, que é preciso explicar |

Pela sondagem, B não parece necessária. "Incompleta" fica só para falha de um elemento.

**P-13 — Quando analisar** (FR-120 a FR-125; itens 18 a 21) · **decidida: A**

| Opção                                                 | Vantagens                                           | Desvantagens e consequências                                                    |
| ----------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------- |
| **A) Depois de cada alteração confirmada** (aprovada) | Resultados estáveis, sem avisos piscando no arraste | A pessoa só sabe do conflito ao soltar. Desfazer resolve                        |
| B) A + ao vivo no arraste, só para o objeto movido    | Ajuda a achar a posição                             | Gasta parte dos 33 ms do quadro, pisca e pede regra própria para leitor de tela |
| C) Só quando a pessoa pede                            | Nenhum custo automático                             | Conflitos passam sem ser vistos                                                 |

Análise completa ou só do que mudou é escolha do plano (D-04), com o mesmo resultado (FR-124). O B pode vir depois sem refazer nada.

**Interface**

**P-14 — Onde ficam os resultados** (FR-130 a FR-134; item 22) · **decidida: A**

| Opção                                                                                         | Vantagens                       | Desvantagens e consequências                          |
| --------------------------------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------- |
| **A) Resumo sempre visível e lista no painel, com o nome "Conferência do espaço"** (aprovada) | Encontrável, e não cobre a cena | O painel fica mais longo. Depende do layout do PR #68 |
| B) Janela ou gaveta própria                                                                   | Painel intacto                  | Esconde os resultados e disputa espaço com a cena     |
| C) Só no painel do objeto selecionado                                                         | A menor                         | Ninguém vê o conjunto                                 |

**P-15 — Seleção e câmera ao abrir um resultado** (FR-133; itens 23 e 24) · **decidida: A**

| Opção                                               | Vantagens                    | Desvantagens e consequências                                  |
| --------------------------------------------------- | ---------------------------- | ------------------------------------------------------------- |
| **A) Só destaca; selecionar é um botão** (aprovada) | Nada muda sem a pessoa pedir | Um elemento fora do enquadramento é localizado só pelo texto  |
| B) A + botão "Ver na cena", que move a câmera       | Localização direta           | Comando novo nas três câmeras (E-06)                          |
| C) Selecionar e enquadrar sozinho                   | Menos cliques                | Tira a pessoa de onde estava e escolhe um elemento entre dois |

**P-16 — Dispensar resultados** (FR-137; item 25) · **decidida: A**

| Opção                 | Vantagens                                  | Desvantagens e consequências                                   |
| --------------------- | ------------------------------------------ | -------------------------------------------------------------- |
| **A) Não** (aprovada) | Nada fica escondido. Sem regra de validade | Um conflito aceito continua contado                            |
| B) Só na sessão       | Limpa a lista                              | Precisa decidir quando o resultado volta, se o objeto se mexer |
| C) Gravado            | Permanente                                 | Versão 3 do arquivo e referências que podem ficar órfãs        |

**P-17 — Gravar preferências** (FR-066, FR-170; item 26) · **decidida: A**

| Opção                  | Vantagens                | Desvantagens e consequências                        |
| ---------------------- | ------------------------ | --------------------------------------------------- |
| **A) Nada** (aprovada) | Formato 2 intacto        | O valor do P-08 é informado de novo a cada abertura |
| B) No arquivo da casa  | O valor acompanha a casa | Versão 3, migração e ADR por um só número           |

**P-18 — Destaque na cena** (FR-150, FR-151; itens 23 e 24) · **decidida: A**

| Opção                                                                      | Vantagens                 | Desvantagens e consequências                                    |
| -------------------------------------------------------------------------- | ------------------------- | --------------------------------------------------------------- |
| **A) Só o resultado aberto, com traço diferente do da seleção** (aprovada) | Cena limpa, custo pequeno | O conjunto só se vê na lista                                    |
| B) Todos os conflitos marcados                                             | Visão geral               | Polui a cena, e com muitos conflitos custa centenas de desenhos |
| C) A + região da sobreposição desenhada                                    | Mostra o lugar exato      | Forma nova a gerar e liberar. Pode vir depois                   |

**P-19 — Texto que substitui o aviso atual** (FR-160; C-01) · **decidida: B**

| Opção                                                    | Texto                                                                                                                                                                                                                                                                                                              | Observação                                                         |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| A) Texto preliminar do responsável                       | "O sistema identifica conflitos e mede espaços com base nas dimensões e representações disponíveis no projeto. A análise não garante a compatibilidade com produtos reais, a circulação adequada ou a conformidade com normas arquitetônicas."                                                                     | Curto. Não diz que a posição é livre nem cita a abertura de portas |
| **B) O mesmo sentido, com esses dois pontos** (aprovada) | "Você pode deixar os objetos onde quiser. O sistema identifica conflitos e mede espaços com base nas medidas e no desenho simplificado do projeto. A análise não garante a compatibilidade com produtos reais, a circulação adequada nem a conformidade com normas, e não confere a abertura de portas e janelas." | Mais longo                                                         |
| C) Tirar o aviso                                         | —                                                                                                                                                                                                                                                                                                                  | A pessoa pode achar que tudo é conferido                           |

Em A e B, "mede espaços" só pode aparecer quando a US-006 for entregue.

**P-20 — Prioridades** (histórias; item 30) · **decidida: A**

O vão da US-003 em P1 já está aprovado.

| Opção                                                                                                                         | Consequência                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **A)** P1: US-001, 002, 004, 005, 007, 008, 009, 010, 011 e o vão da US-003. P2: US-006, frente da porta e filtros (aprovada) | A US-007 sobe porque virou só o texto que diz o que não é conferido. Não há P3 |
| B) O mesmo, com a US-006 em P1                                                                                                | As distâncias chegam na primeira entrega, que fica maior                       |

**P-21 — Sessão com uma pessoa de fora** (SC-024) · **decidida: A**

| Opção                                                                           | Consequência                                                                      |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **A)** Uma sessão que cobre SPEC-005 (SC-022) e SPEC-006, 25 minutos (aprovada) | Resolve duas pendências com um participante. Sem participante, fica pendente      |
| B) Sessões separadas                                                            | Mais fiel a cada spec e mais difícil de realizar: a da SPEC-005 ainda não ocorreu |

**P-22 — Um domínio novo** (item de arquitetura da solicitação, seção 7) · **decidida: A**

| Opção                                                                     | Vantagens                                                                                      | Desvantagens e consequências                |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **A) Decidir no plano, com preferência por um pacote próprio** (aprovada) | A Constitution já cita "detecção de colisões" como domínio próprio. Isola teste e dependências | Mais um pacote a manter                     |
| B) Dentro de `@repo/editor`                                               | Menos estrutura                                                                                | O editor passa a ter duas responsabilidades |

**Surgidas durante a clarificação**

**P-23 — Quando a comparação das partes não permite concluir** (FR-032, FR-035) · **decidida: A**

As partes existem para os 20 tipos. Com a resposta do P-01, falta dizer o que é "não permitir concluir" e onde aparece a cadeira sob a mesa.

| Opção                                                                                                                 | Vantagens                                              | Desvantagens e consequências                                                        |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| **A) Só quando as partes não puderam ser comparadas. A cadeira sob a mesa aparece só no painel do objeto** (aprovada) | Regra exata e testável, sem avisos em situações comuns | Em uso normal, "possível colisão" quase nunca aparece: é uma proteção contra falhas |
| B) Também quando as partes ficam a menos de uma distância fixa                                                        | Lembra que o produto real pode ser diferente           | Precisa de um valor sem fundamento, e a cadeira sob a mesa volta a gerar avisos     |
| C) Igual a A, sem mostrar nada no painel                                                                              | A mais simples                                         | A pessoa não sabe que a proximidade foi conferida                                   |

**P-24 — Definição geométrica da regra do tapete** (FR-033, FR-036, FR-063) · **decidida: C**

| Opção                                                                                        | Vantagens                                                   | Desvantagens e consequências                                                                |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| A) Tapete com a base no chão, com a tolerância de 1 mm do P-03                               | Uma condição só. Todo tapete elevado segue as regras comuns | Um tapete elevado para ficar sobre outro gera conflito com o móvel que está no chão (EC-70) |
| B) Tapete em qualquer altura, se a base do outro objeto está na altura da base dele ou acima | Aceita tapete sobre um desnível                             | Um tapete solto no ar sob um objeto na mesma altura não é avisado                           |
| **C) Como A, só se o objeto passa do topo do tapete** (aprovada)                             | Acusa um objeto escondido dentro do tapete                  | Condição a mais para um caso quase impossível: o tapete tem de 0,5 a 5 cm                   |

Nas três: tapete que cruza parede é conflito; em parte ou todo fora da casa é atenção; elevado dentro de um vão ocupa o vão; no chão dentro de um vão é só informação (K-12).

### Decisões Delegadas ao Planejamento

| #    | Decisão                                                                                                                                                                 |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-01 | Onde vive o domínio (P-22), sua interface pública e o que recebe: a casa do editor ou projeto, análise e objetos                                                        |
| D-02 | Método de sobreposição, distância e área fora da casa, e a prova de que os corpos das paredes podem ser tratados como convexos (V-02)                                   |
| D-03 | Como se calcula a menor distância que separa um objeto de uma parede com vãos ou com mais de um corpo                                                                   |
| D-04 | Análise completa ou só do que mudou, por medição, e metas complementares: análise inicial, atualização, muitas interseções, memória, tarefas longas e recursos gráficos |
| D-05 | Onde os resultados ficam no estado da tela, e como se liga cada um ao estado da casa que o gerou                                                                        |
| D-06 | Agrupamento da lista quando um objeto tem muitos resultados                                                                                                             |
| D-07 | Onde fica o campo da distância pedida (FR-066) e como ele é descrito                                                                                                    |
| D-08 | Desenho do segundo traço de destaque, com os recursos gráficos que usa                                                                                                  |
| D-09 | Forma do anúncio único do NFR-014                                                                                                                                       |
| D-10 | ADR do domínio espacial: níveis de certeza, tolerância e fronteiras                                                                                                     |

### Condições a Verificar

| #    | Condição                                                                                                                                                  | Se não for cumprida                                                                                                                                   |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| V-01 | Benchmark com 200 objetos, 200 paredes e 200 vãos, em distribuição comum e coincidente, e na grade de 1.000 junções, na máquina de referência da SPEC-005 | Registrar, achar a causa, avaliar otimização proporcional, propor alternativas e pedir nova aprovação. `MAX_OBJECTS` não é reduzido por conta própria |
| V-02 | Convexidade dos corpos das paredes. Nas fixtures atuais, 49 de 49 são convexos, o que não prova o caso geral                                              | Dividir o corpo ou usar método que aceite não convexos                                                                                                |
| V-03 | Valores esperados das fixtures feitos à mão antes do código                                                                                               | Bloqueia a etapa                                                                                                                                      |
| V-04 | Abertura de `/visualizacao` sem piora acima de 15 ms                                                                                                      | Adiar mais a análise                                                                                                                                  |
| V-05 | Análise de ameaças atualizada                                                                                                                             | Bloqueia a publicação                                                                                                                                 |
| V-06 | Pendências herdadas, conforme a tabela em "Dependências"                                                                                                  | Registrar como pendente, sem evidência inventada                                                                                                      |

### Fixtures Previstas

As fixtures das SPECs 002 a 005 ficam sem mudança. Os nomes e valores são do plano. Uma fixture pode cobrir vários grupos.

| Grupo                         | Origem                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| A. Separados                  | Reaproveita `furnishedHouse` e `sameType`: hoje sem nenhuma sobreposição, pela sondagem      |
| B. Contato e sobreposição     | Nova: 0, 0,5, 0,9, 1, 1,1 e 300 mm. Reaproveita `overlapping`                                |
| C. Girados                    | Nova: 0°, 45°, 90° e 359°, com pares que só a caixa alinhada confundiria                     |
| D. Verticais                  | Reaproveita `stacked`. Nova: TV e rack, armário aéreo, mais alto que a parede                |
| E. Paredes                    | Reaproveita `throughWalls` e `againstWalls`. Nova: diagonal, divisória, junção, base elevada |
| F. Vãos                       | Nova, sobre a Casa F: parcial, total por dois móveis, verga, peitoril, frente da porta       |
| G. Limites                    | Reaproveita `outsideRooms`. Nova: metade fora e ambiente em L                                |
| H. Ambientes integrados       | Nova, sobre `integratedRooms`                                                                |
| I. Sobreposições intencionais | Nova: tapete, cadeira sob mesa, TV no rack, planta na mesa                                   |
| J. Casa completa              | `furnishedHouse`, com resultados esperados feitos à mão                                      |
| K. Desempenho                 | 200 objetos dentro da casa, coincidentes e com a casa no limite                              |
| L. Hostis                     | Reaproveita os arquivos inválidos da SPEC-005. Nova: válidos e patológicos                   |

Atenção: em `outsideRooms`, o primeiro sofá está "metade fora" da **sala**, e não da casa. Ele atravessa a parede do meio e entra no quarto: é K-04, e não K-08.

### Estratégia de Testes

- **Sem navegador**: cada relação contra valores feitos à mão, tolerância dos dois lados do limite, identidades repetidas, falhas simuladas.
- **Propriedades**, com a biblioteca que já existe: simetria, ausência de repetição, independência da ordem, invariância ao mover e girar a casa, partes nunca acusando o que os volumes descartam, e entrada sem alteração.
- **Integração**: cada operação do editor, desfazer, refazer, importar, exportar e restaurar.
- **Navegador**: consulta, destaque, seleção e câmera preservadas, teclado, 360 px, anúncios, estados de falha.
- **Regressão**: todos os testes das SPECs 001 a 005 sem mudar valor esperado, salvo os do texto do C-01.
- **Desempenho**: benchmark reproduzível e medição na tela, com o método da SPEC-005.

### Rastreabilidade

| História | Requisitos principais                                                               | Critérios de sucesso            |
| -------- | ----------------------------------------------------------------------------------- | ------------------------------- |
| US-001   | FR-005, FR-010, FR-011, FR-016, FR-017, FR-020 a FR-022, FR-030 a FR-037, FR-113    | SC-001 a SC-004, SC-010         |
| US-002   | FR-004, FR-013, FR-014, FR-050 a FR-052                                             | SC-001, SC-005                  |
| US-003   | FR-060 a FR-069, FR-075                                                             | SC-001, SC-006                  |
| US-004   | FR-070 a FR-077                                                                     | SC-001, SC-007                  |
| US-005   | FR-012, FR-023, FR-024, FR-040 a FR-043, FR-083                                     | SC-001, SC-003                  |
| US-006   | FR-015, FR-065, FR-067, FR-080 a FR-085                                             | SC-008                          |
| US-007   | FR-090, FR-091, FR-161                                                              | SC-018                          |
| US-008   | FR-100 a FR-104, FR-110 a FR-114, FR-130 a FR-138, FR-150 a FR-153, FR-160 a FR-164 | SC-010, SC-017 a SC-020, SC-024 |
| US-009   | FR-006, FR-120 a FR-126, FR-183                                                     | SC-011 a SC-016, SC-025         |
| US-010   | FR-001 a FR-003, FR-192                                                             | SC-009, SC-021                  |
| US-011   | FR-001, FR-170, FR-171, FR-180 a FR-182, FR-184                                     | SC-009, SC-022, SC-023          |

FR-190 e FR-191 tratam da entrega, e não de uma história: são conferidos pela Definition of Done (itens 1, 3 e 10). Os critérios de aceitação de cada requisito são os cenários da história citada nele e os casos de borda relacionados.

### Conformidade com a Constitution

| Princípio                | Como esta spec atende                                                                           |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| I. Simplicidade          | Sem física, rotas, índices espaciais ou dependências. Extensões só com necessidade mostrada     |
| II. Domínio independente | Análise derivada da casa, sem cena. Nada persistido                                             |
| III. Precisão            | Determinística, tolerância documentada, certeza separada de gravidade e limitações ditas (C-09) |
| IV. IA                   | Não se aplica. Nenhuma IA valida colisões                                                       |
| V. Segurança             | SEC-001 a SEC-011. Sem fronteira de confiança nova; o custo de arquivos hostis é tratado        |
| VI. Privacidade          | Nada sai do navegador                                                                           |
| VII. UX e acessibilidade | Tudo em texto e por teclado, linguagem comum, um anúncio por alteração                          |
| VIII. Contratos          | Resultado tipado e independente da tela                                                         |
| IX. Testabilidade        | Valores feitos à mão, propriedades e fixtures reproduzíveis                                     |
| X. Spec-driven           | Decisões pendentes explícitas, ADR prevista                                                     |

Nenhum conflito com a Constitution. O C-09 é uma interpretação a confirmar na clarificação: as distinções sem dado disponível são atendidas dizendo que não são conferidas.

### Dependências

- SPECs 002 a 005 integradas (atendida).
- **PR #68** (atendida): integrado em 2026-12-22, com autorização do responsável, 351 de 351 testes E2E locais e CI aprovada. O layout tem três colunas a partir de 1280 × 704 px, duas a partir de 1024 px e uma abaixo disso. Nas duas primeiras, o painel tem rolagem própria: o resumo do FR-131 precisa ficar **fora** dela para estar sempre visível. Em uma coluna, a página é longa, e o resumo precisa ficar perto da cena.
- **PR #69** (atendida, `e127f92`): corrige o foco que voltava ao campo anterior depois de aplicar uma medida, causa provável da falha intermitente de `editor-history.spec.ts:162`. Não bloqueia o plano.

**Ameaças acrescentadas pela revisão do `SECURITY.md`** → SEC-008 (falha sem código interno), SEC-012 (nome que imita aviso) e SEC-013 (custo somado na thread da página).

**Pendências herdadas**, todas ainda abertas:

| Pendência                 | Origem                             | Afeta a SPEC-006?                                                      |
| ------------------------- | ---------------------------------- | ---------------------------------------------------------------------- |
| Sessão com pessoa de fora | SPEC-004 (T107), SPEC-005 (SC-022) | Sim: o SC-024 precisa de participante (P-21)                           |
| Teclado no Firefox real   | SPEC-004 (T108)                    | Sim: a lista de resultados é usada por teclado (NFR-010). Não bloqueia |
| Teclado no Safari real    | SPEC-004 (T108)                    | Sim, igual. O Safari pede Option+Tab para alcançar botões              |
| Microsoft Edge            | SPEC-004 (T113)                    | Pouco: nada aqui depende do navegador                                  |
| Toque em aparelho real    | SPEC-005                           | Sim: o NFR-004 pede uso por toque. Não bloqueia                        |

### Organização da Entrega

As etapas 006.0 a 006.9 são viáveis. Sugestões ao plano, sem decidi-las:

| #   | Ajuste                                                                                                    | Motivo                                                                         |
| --- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| A1  | Começar por um fluxo vertical: dois objetos, resultado na lista, atualização ao mover                     | Valida contrato, ciclo de vida e tela antes de multiplicar relações            |
| A2  | Classificação e contrato (006.7) junto da fundação                                                        | Toda relação depende deles                                                     |
| A3  | Vãos (006.5) junto das paredes (006.3)                                                                    | A parede sólida é a parede menos os vãos                                       |
| A4  | PR 0 só se alguma extensão for aprovada                                                                   | Pela inspeção, nenhuma é indispensável com as decisões tomadas                 |
| A5  | Trocar o aviso do P-19 no mesmo PR que mostra os primeiros resultados, dizendo só o que aquele PR confere | O aviso atual fica falso nesse momento, e um texto completo cedo demais também |
| A6  | Medir a abertura e a operação já no primeiro PR                                                           | A abertura tem pouca folga                                                     |

### Riscos

| Risco                                                            | Tipo    | Tratamento                                             |
| ---------------------------------------------------------------- | ------- | ------------------------------------------------------ |
| "Nenhum conflito" lido como "vai dar certo"                      | Produto | FR-161 a FR-163, P-19, SC-018                          |
| Avisos demais, e a pessoa para de ler                            | Produto | P-01, P-02, P-04, informações fora da contagem, SC-003 |
| Certeza sobre um desenho simplificado                            | Produto | FR-017, FR-104                                         |
| Móvel perto da porta sem aviso, se a pessoa não informar o valor | Produto | FR-065, P-08                                           |
| Medida padrão do catálogo tratada como a do produto              | Produto | FR-104                                                 |
| Instabilidade numérica em giros e junções                        | Técnico | P-03, NFR-003, testes de propriedades                  |
| Área fora da casa errada em ambientes não convexos               | Técnico | FR-072, D-02, fixture G                                |
| Explosão de resultados                                           | Técnico | P-12, SEC-003, SEC-004, V-01                           |
| Resultado antigo mostrado como atual                             | Técnico | FR-123, D-05, SC-011                                   |
| Análise atrasar a abertura ou o arraste                          | Técnico | FR-122, FR-125, V-04                                   |
| Duplicar geometria do renderer ou do Geometry Core               | Técnico | FR-004, FR-011, E-01 a E-03                            |

### Limitações Conhecidas

- O desenho é simplificado: puxadores, braços curvos, almofadas e o vão real sob um móvel podem diferir do produto.
- A cavidade de um móvel com portas é tratada como cheia ou vazia conforme o desenho, e portas e gavetas não abrem.
- Sem teto, só se compara com a altura das paredes. Sem níveis de piso, tudo parte da elevação zero.
- Folhas de porta e janela, espaço de instalação, circulação, apoio, peso e normas não são conferidos.
- Um objeto no miolo de uma junção pode citar só uma das paredes (C-06).
- Um espaço fechado sem ambiente declarado conta como fora da casa.
- "Quanto afastar" é a menor distância entre aquele par. Afastar pode criar outro conflito.
- Medições só na máquina de referência.

### Key Entities

- **Relação entre dois elementos**: uma das cinco do FR-016. Só algumas geram resultado.
- **Resultado espacial**: categoria, gravidade, certeza, elementos, medidas, lugar e limitações. Derivado, nunca gravado.
- **Elemento envolvido**: tipo (objeto, parede, abertura) e identidade.
- **Situação da análise**: em andamento, completa, incompleta ou indisponível, ligada a um estado da casa, com os elementos não analisados.
- **Representação do objeto**: volume e partes na posição da casa, derivados do objeto.
- **Parede sólida e vão**: derivados da análise da casa.
- **Área da casa**: ambientes declarados e corpos das paredes.
- **Distância**: valor, sentido, origem e obstáculo. Calculada quando a pessoa consulta.
- **Distância pedida**: valor opcional da pessoa para portas e passagens, só da sessão.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: 100% das relações das fixtures têm a categoria, a gravidade, a certeza e os elementos feitos à mão, sem nenhum resultado a mais.
- **SC-002**: Com sobreposições e folgas de 0, 0,5 e 0,9 mm, 100% dos casos são contato, e de 1,1 mm em diante, conflito ou separação, na horizontal e na vertical, nos giros de 0°, 45°, 90° e 359°. O valor exato de 1 mm é contato na vertical e nos giros de 0° e 90°.
- **SC-003**: Na casa mobiliada de referência e nos casos de TV no rack, planta na mesa, tapete no chão sob móvel e cadeira sob mesa sem partes que se cruzam, há zero conflitos e zero pontos de atenção. Todos os casos da tabela "Regra do tapete" dão o resultado dela.
- **SC-004**: Zero resultados entre objetos girados cujas caixas alinhadas se cruzam, mas os volumes não, e zero casos de "encostado" quando só um canto ou uma aresta toca.
- **SC-005**: Zero conflitos com limites virtuais, e nenhuma parede citada duas vezes no mesmo resultado.
- **SC-006**: A largura livre de 100% dos vãos das fixtures confere com o valor feito à mão, e nenhum texto cita folha ou arco como conferido.
- **SC-007**: 100% dos objetos das fixtures são classificados como dentro, parte fora ou fora, inclusive em ambiente em L com todos os cantos dentro.
- **SC-008**: 100% das distâncias mostradas nas fixtures, em volta de objetos e nos dois lados de portas, conferem com o valor feito à mão, no arredondamento da tela.
- **SC-009**: Analisar não muda nenhum dado: casa, histórico e gravação ficam idênticos em 100% dos casos.
- **SC-010**: Em casas geradas, zero resultados repetidos, e os mesmos resultados na mesma ordem com as listas embaralhadas.
- **SC-011**: Depois de cada operação que muda objetos ou geometria, de desfazer e de refazer, os resultados são iguais aos de uma análise completa do estado atual em 100% das sequências geradas.
- **SC-012**: Zero análises acontecem ao mudar cor, nome, seleção, câmera, zoom ou ocultação, durante um arraste, ao cancelar e numa operação recusada. Em 100% dos arrastes, o resumo diz que há edição em andamento.
- **SC-013**: Com 200 objetos e a análise ligada, toda operação com objetos mostra o desenho **e** os resultados em até 100 ms, na máquina de referência. Vale para a casa comum. No pior caso dos limites, a operação completa é medida e registrada, sem meta, e não pode travar a página (G-11).
- **SC-014**: Na máquina de referência, a análise completa leva até 16 ms (percentil 95) com 200 objetos dentro da casa de referência, e até 100 ms no pior caso dos limites (200 objetos coincidentes, 200 paredes, 200 aberturas). Mede só `analyzeSpace`, sem desenho nem tela, que são do SC-013.
- **SC-015**: O percentil 95 do quadro no arraste com 200 objetos continua em até 33 ms.
- **SC-016**: Abrir o editor não fica mais de 15 ms acima da `main` pela mediana, pelo método da SPEC-005.
- **SC-017**: 100% dos resultados podem ser lidos, abertos e levados à seleção só com o teclado, e a 360 px por toque.
- **SC-018**: Zero textos afirmam que algo cabe, passa, está seguro ou atende a normas, e o que não é conferido está visível junto dos resultados.
- **SC-019**: Abrir um resultado não muda a câmera nem a seleção em 100% dos casos, e nenhuma cor escolhida pela pessoa muda.
- **SC-020**: Com 19.900 resultados, o total mostrado é exato, a tela cria no máximo 50 itens por vez e continua respondendo.
- **SC-021**: 100% das operações aceitas hoje continuam aceitas numa casa com conflitos, e as recusas são as mesmas.
- **SC-022**: 100% das gravações e arquivos de teste das versões 1 e 2 abrem como hoje. Abrir, consultar e mudar ou remover a distância pedida deixam o armazenamento byte a byte igual, sem passo novo no histórico.
- **SC-023**: Em 100% das falhas simuladas, a edição e a gravação continuam, e a tela nunca diz "nenhum conflito".
- **SC-024**: Numa sessão única com a da SPEC-005, com tarefas, critérios e evidências próprios, uma pessoa sem formação técnica, sem ajuda e em até 10 minutos: acha um conflito entre móveis e um com parede, explica cada um com as próprias palavras, reposiciona os objetos, percebe que os conflitos foram resolvidos e diz ao menos uma coisa que o sistema não confere. A inserção e a personalização de móveis são conferidas pelo SC-022 da SPEC-005. Sem participante, fica pendente, sem evidência inventada (P-21).
- **SC-025**: Depois de 100 alterações com resultados, os recursos gráficos voltam ao início e os dados da aplicação ficam em ± 5%.

### Definition of Done

1. P-01 a P-24 decididos e registrados (feito em 2026-12-22). V-01 a V-06 cumpridas ou levadas ao responsável.
2. Requisitos e critérios com teste ou evidência, e rastreabilidade completa.
3. Formatação, lint, tipos, testes, build, testes de ponta a ponta, auditoria e licenças aprovados, com CI verde em cada PR.
4. Valores esperados feitos à mão antes do código, e os das specs anteriores sem mudança.
5. ADR aceita e análise de ameaças atualizada, sem vulnerabilidade alta ou crítica aplicável.
6. Acessibilidade, aparência em navegador com GPU e as três verificações de design registradas em `validation/`.
7. Medições reproduzíveis registradas, sem promessa além do medido.
8. Arquitetura, design system, segurança e READMEs atualizados.
9. Limitações e pendências registradas. O que não foi conferido é dito como não conferido.
10. `/speckit-converge` sem achados abertos e aprovação formal do responsável.

## Assumptions

- Uma pessoa, uma casa e um elemento selecionado por vez, em desktop, com telas a partir de 360 px atendidas.
- Toda casa aberta no editor é um projeto válido, com medidas completas. Rascunhos não são analisados.
- O limite de 200 objetos é o aprovado na SPEC-005, e não muda aqui.
- O desenho simplificado representa bem o suficiente as partes principais de cada tipo para distinguir cadeira sob mesa de móveis sobrepostos.
- A máquina de referência continua um Apple M4 com Chrome.
- Interface em português e tema claro.
- A revisão segue o modelo anterior: auto-revisão assistida, CI obrigatória e aprovação do responsável.
