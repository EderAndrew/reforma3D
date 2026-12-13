# Feature Specification: SPEC-002 — Geometry Core

**Feature Branch**: `002-geometry-core`

**Created**: 2026-12-12

**Status**: Aprovada e concluída em 2026-12-13

**Input**: User description: "SPEC-002 — Geometry Core: criar um núcleo geométrico independente, determinístico, seguro e testável, capaz de representar uma residência de um pavimento por dados estruturados, calcular comprimentos, perímetros, áreas e superfícies de paredes, identificar inconsistências e serializar projetos. O resultado é uma biblioteca de domínio com testes e plantas de referência, sem editor visual nem renderização." (descrição completa, seções 1–42, fornecida via `/speckit-specify`)

> **Natureza desta especificação.** O produto desta spec é uma biblioteca de domínio, sem interface visual.
> As tecnologias citadas são **restrições impostas** pela Constitution e pela solicitação, e estão isoladas
> em "Restrições Tecnológicas Impostas". As escolhas matemáticas que a solicitação delega ao planejamento
> estão em "Decisões Delegadas ao Planejamento". Esta spec fixa o que elas precisam garantir, não a
> resposta.
>
> **Atores.** _Desenvolvedor_ (constrói e evolui o projeto), _Consumidor_ (qualquer parte do Reforma3D que
> use o Geometry Core, como as futuras visualizações 2D e 3D e o cálculo de materiais) e _Responsável pelo
> produto_ (aprova escopo, riscos e decisões constitucionais).

## Clarifications

### Session 2026-12-12

- Q: Um ambiente pode ter limite sem parede? → A: Sim, por **limite virtual** declarado explicitamente entre
  ambientes integrados. Ele entra na área e no perímetro, e não tem espessura, altura, superfície nem
  aberturas. Parede ausente ou geometria incompleta nunca vira limite virtual.
- Q: Calcular a área ocupada por paredes e a área externa da edificação? → A: Não. As duas são só definidas e
  diferenciadas na documentação, até haver necessidade comprovada. Sem união de polígonos nem contorno externo.
- Q: Quais medidas guardam origem e confirmação? → A: Os dados dimensionais de entrada e as **cotas
  declaradas**. A divergência entre cota e geometria é calculada, nunca persistida nem corrigida. Não há
  solucionador de restrições.
- Q: A validação referencial vem antes da geométrica? → A: Sim.
- Q: 0,001 m e 0,001 m² servem como tolerância da engine? → A: Não. Valem só para comparar os resultados das
  fixtures. As tolerâncias operacionais são definidas e justificadas no plano (D-03).
- Q: A implementação pode começar com o SC-001 da SPEC-001 aberto? → A: Sim. Ele continua formalmente pendente
  e não é considerado aprovado.
- Q: Um projeto inacabado pode ser salvo? → A: Sim, como **rascunho** serializável e marcado como tal. Ele pode
  ter geometria incompleta ou inconsistente, respeita a estrutura mínima e os limites de segurança, e nada é
  corrigido nem descartado em silêncio. Salvar não valida.
- Q: Quando uma distância calculada é confirmada? → A: Quando corresponde a uma cota confirmada, dentro da
  tolerância aplicável. Isso não se propaga para coordenadas, outras distâncias ou áreas.
- Q: E a parede que termina no meio do ambiente? → A: Suporte obrigatório, se estiver ligada ao limite do
  ambiente. A área desconta a parede. As duas faces e a extremidade livre entram no perímetro interno.
- Q: E a parede ou o pilar isolado dentro de um ambiente? → A: Não suportado nesta spec, com erro claro, e
  preservado no rascunho. Fora de ambientes, a parede isolada continua válida.
- Q: Como representar um vão sem porta? → A: Pelo terceiro tipo de abertura, **passagem**, com as regras
  geométricas da porta. Ela não é uma porta e não pode ser contada como uma.
- Q: A partir de quanto uma cota diverge? → A: Acima de **1 cm**. Até 1 cm, inclusive, não há inconsistência. A
  diferença fica sempre disponível. O valor é inicial, e D-03 deve justificá-lo ou contestá-lo com fundamento.
  Ele não vale para colisão, encaixe de móveis ou validação de espaços.
- Q: Porta e passagem podem ficar acima do piso? → A: Não. A elevação em relação à base da parede é zero, com a
  precisão numérica definida no plano. Fora disso, erro semântico. Janelas seguem as regras gerais.
- Q: Identificadores repetidos são aceitos em rascunho? → A: Não. São requisito estrutural mínimo. A operação é
  rejeitada por inteiro, com as ocorrências. Referências inexistentes continuam aceitas em rascunho.
- Q: O que a Fixture F precisa conter? → A: Cinco ambientes, sala e cozinha integradas por limite virtual,
  divisória parcial, passagem, portas, janelas, ao menos duas espessuras e cerca de 60 m² úteis.
- Q: Como entregar? → A: Uma só SPEC-002, em três pull requests incrementais. A SPEC-003 só começa depois da
  conclusão e da aprovação formal da SPEC-002.
- Q: Como organizar a implementação? → A: Em nove etapas, com os ajustes A1 a A8 de
  [delivery-stages.md](delivery-stages.md), aprovadas em 2026-12-12.

## Vocabulário

Os termos abaixo têm um único significado nesta spec. Medidas com nomes diferentes nunca são equivalentes.

| Termo                               | Significado                                                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Segmento de referência              | Linha em planta, do ponto inicial ao final, que posiciona a parede. O que ela representa é a decisão D-04                                   |
| Face                                | Cada um dos dois lados principais de uma parede                                                                                             |
| Trecho de face                      | Parte de uma face voltada para um mesmo ambiente ou para o exterior                                                                         |
| Comprimento de referência           | Comprimento do segmento de referência                                                                                                       |
| Comprimento efetivo                 | Comprimento real de um trecho de face ou de uma extremidade livre, já considerado o encontro com outras paredes                             |
| Limite interno                      | Polígono formado pelos trechos de face e extremidades livres voltados para o ambiente e por seus limites virtuais                           |
| Parede parcialmente divisória       | Parede, ou sequência de paredes, ligada ao limite de um ambiente e que termina dentro dele, sem fechá-lo                                    |
| Extremidade livre                   | Superfície vertical na ponta de uma parede que não encontra outra. Seu comprimento em planta é a espessura                                  |
| Passagem                            | Abertura sem porta: um vão em uma parede existente. Não é porta nem limite virtual                                                          |
| Área útil interna                   | Área em planta dentro do limite interno. Não inclui paredes, nem a espessura delas nos vãos de portas e passagens                           |
| Área ocupada por paredes            | Área **horizontal**, em planta, coberta pelas paredes. Não é a área **vertical** de suas superfícies. Só definida, não calculada nesta spec |
| Área externa da edificação          | Área horizontal dentro do contorno externo. Não é a soma das áreas úteis. Só definida, não calculada nesta spec                             |
| Área bruta de superfície            | Área **vertical** de um trecho de face ou extremidade livre: comprimento efetivo × altura da parede                                         |
| Área líquida de superfície          | Área bruta menos a parte das aberturas situada naquele trecho                                                                               |
| Limite virtual                      | Divisa declarada entre dois ambientes integrados, sem existência física                                                                     |
| Perímetro interno                   | Comprimento total do limite interno: parcela com parede + parcela virtual                                                                   |
| Cota                                | Medida de comprimento declarada entre referências geométricas inequívocas                                                                   |
| Medida calculada                    | Valor derivado da geometria atual para as mesmas referências de uma cota                                                                    |
| Divergência                         | Medida declarada − medida calculada. Uma cota é **divergente** quando o valor absoluto passa de 1 cm                                        |
| Projeto válido                      | Projeto completo que passou por todos os níveis de validação. Não significa que suas medidas estejam confirmadas                            |
| Projeto dimensionalmente confirmado | Projeto válido com todas as medidas de entrada e cotas confirmadas e nenhuma divergência acima da tolerância                                |
| Rascunho                            | Documento serializável, marcado como tal, com dados que podem estar incompletos ou inconsistentes. Nunca é tratado como projeto válido      |

## User Scenarios & Testing _(mandatory)_

Todas as histórias são P1, como pede a solicitação: a SPEC-003 depende do conjunto. A ordem recomendada de
demonstração é US-002, US-001, US-003, US-004, US-005, US-006, US-007, US-009, US-008 e US-010. Cada uma
pode ser testada sozinha, com as fixtures indicadas.

### User Story 1 — Representar um projeto residencial (Priority: P1) · US-001

Como desenvolvedor, quero representar uma residência por dados estruturados para usar uma única fonte de
verdade nas funcionalidades futuras.

**Why this priority**: sem um modelo único, cada funcionalidade criaria a própria versão da casa, e as
medidas divergiriam.

**Independent Test**: descrever a Fixture A só com dados e confirmar que todas as medidas saem deles, em um
ambiente sem navegador nem engine gráfica.

**Acceptance Scenarios**:

1. **Given** os dados de uma residência de um pavimento, **When** o projeto é criado, **Then** ele contém
   identificador, nome, versão do schema, unidade, paredes, ambientes, aberturas e, quando
   houver, limites virtuais e cotas.
2. **Given** um projeto válido, **When** seus relacionamentos são consultados, **Then** cada ambiente indica
   suas paredes e limites virtuais, e cada abertura indica exatamente uma parede existente.
3. **Given** um projeto válido, **When** ele é inspecionado, **Then** não há objeto, dado ou referência de
   renderização.
4. **Given** uma geometria fora do escopo, como parede curva ou segundo pavimento, **When** ela é informada,
   **Then** é rejeitada como não suportada, sem aproximação.

---

### User Story 2 — Calcular dimensões (Priority: P1) · US-002

Como consumidor do Geometry Core, quero calcular comprimentos e dimensões para obter resultados
consistentes.

**Why this priority**: todas as outras medidas dependem de comprimentos e conversões corretos.

**Independent Test**: executar as operações com pontos e segmentos de resultado conhecido, sem criar um
projeto.

**Acceptance Scenarios**:

1. **Given** os pontos (0; 0) e (3; 4), em metros, **When** a distância é calculada, **Then** o resultado é
   5 m, nos dois sentidos.
2. **Given** uma parede, **When** seu comprimento é consultado, **Then** ele é derivado dos pontos e
   identificado como comprimento de referência ou efetivo.
3. **Given** 2,70 m, **When** a medida é convertida para centímetros e milímetros, **Then** os resultados
   são 270 cm e 2700 mm, e a volta para metros preserva o valor na precisão documentada.
4. **Given** uma coordenada `NaN`, infinita ou fora dos limites, **When** ela é informada, **Then** é
   rejeitada com erro estruturado.
5. **Given** um valor arredondado para exibição, **When** o original é consultado de novo, **Then** ele não
   mudou.

---

### User Story 3 — Representar ambientes (Priority: P1) · US-003

Como consumidor do Geometry Core, quero representar ambientes para calcular seus limites e áreas.

**Why this priority**: o ambiente é a unidade em que as pessoas pensam a reforma, e a área útil é a medida
mais visível do produto.

**Independent Test**: calcular área e perímetro das Fixtures A, C, D e H e comparar com os valores feitos à mão.

**Acceptance Scenarios**:

1. **Given** a Fixture A (interno de 4,00 × 5,00 m), **When** as medidas são calculadas, **Then** a área útil
   é 20,00 m² e o perímetro interno é 18,00 m.
2. **Given** a Fixture C, em L, **When** as medidas são calculadas, **Then** área e perímetro são os
   esperados, e pontos internos, externos e no limite são classificados corretamente.
3. **Given** a Fixture D, com parede diagonal, **When** as medidas são calculadas, **Then** área e perímetro
   são os esperados.
4. **Given** o mesmo ambiente descrito no sentido inverso, **When** as medidas são calculadas, **Then** são
   as mesmas.
5. **Given** um limite aberto, autointersectante ou de área nula, **When** é validado, **Then** o problema é
   identificado, e nenhuma área é apresentada como confiável.
6. **Given** a Fixture H, com sala e cozinha integradas, **When** as medidas são calculadas, **Then** cada
   ambiente tem a própria área e o próprio perímetro, com a parcela virtual separada da parcela com parede.
7. **Given** a Fixture H, **When** as superfícies e aberturas são consultadas, **Then** o limite virtual não
   gera superfície nem aceita aberturas.
8. **Given** um ambiente com um lado sem parede e sem limite virtual declarado, **When** é validado, **Then** é
   informado como aberto, e nenhum limite virtual é criado.
9. **Given** a Fixture J, com uma parede parcialmente divisória, **When** as medidas são calculadas, **Then** a
   área desconta a parede, e o perímetro inclui as duas faces e a extremidade livre.
10. **Given** uma parede ou um pilar isolado dentro de um ambiente, **When** o projeto é validado, **Then** é
    informado como não suportado, com a parede e o ambiente identificados, e a área não é apresentada.

---

### User Story 4 — Representar paredes compartilhadas (Priority: P1) · US-004

Como consumidor do Geometry Core, quero representar uma parede compartilhada sem duplicar sua geometria.

**Why this priority**: uma parede duplicada gera contagem dupla de área e de material.

**Independent Test**: usar a Fixture B para conferir identidade, faces e áreas.

**Acceptance Scenarios**:

1. **Given** a Fixture B, **When** as paredes são listadas, **Then** a parede compartilhada aparece uma vez,
   e os dois ambientes a referenciam.
2. **Given** a parede compartilhada, **When** suas faces são consultadas, **Then** cada face indica o
   ambiente correto.
3. **Given** a Fixture B, **When** a área útil total é calculada, **Then** é a soma das duas áreas, sem a
   espessura da parede.
4. **Given** uma segunda parede sobre a primeira, **When** o projeto é validado, **Then** a duplicação é
   identificada, com os dois identificadores.

---

### User Story 5 — Representar portas, janelas e passagens (Priority: P1) · US-005

Como consumidor do Geometry Core, quero representar portas, janelas e passagens em paredes para preparar a futura construção
tridimensional.

**Why this priority**: portas e janelas afetam as superfícies e são indispensáveis à SPEC-003.

**Independent Test**: usar as Fixtures E e K e suas variações inválidas.

**Acceptance Scenarios**:

1. **Given** a Fixture E, **When** é validada, **Then** porta e janela são aceitas, com posição, largura,
   altura e elevação determinadas em relação à parede.
2. **Given** uma abertura que ultrapassa qualquer limite da parede, **When** é validada, **Then** é
   rejeitada, com a indicação do limite excedido.
3. **Given** duas aberturas na mesma faixa horizontal e em alturas sem sobreposição, **When** são validadas,
   **Then** são aceitas.
4. **Given** duas aberturas sobrepostas na horizontal e na vertical, **When** são validadas, **Then** a
   sobreposição é identificada, com os dois identificadores.
5. **Given** uma abertura ligada a uma parede inexistente, **When** é validada, **Then** há um erro
   referencial.
6. **Given** uma parede reescrita no sentido oposto, com as aberturas reposicionadas de forma equivalente,
   **When** as medidas são calculadas, **Then** aberturas e áreas ocupam o mesmo lugar físico.
7. **Given** a Fixture K, com uma passagem, **When** é validada e medida, **Then** a passagem segue as regras
   geométricas da porta e é descontada das faces.
8. **Given** um projeto com portas e passagens, **When** as aberturas são consultadas por tipo, **Then**
   nenhuma passagem aparece como porta.
9. **Given** uma porta ou passagem com elevação de 1,00 m, **When** é validada, **Then** há um erro semântico, e
   o valor não é corrigido.

---

### User Story 6 — Calcular superfícies (Priority: P1) · US-006

Como consumidor do Geometry Core, quero calcular áreas internas e superfícies de paredes para preparar
estimativas futuras de materiais.

**Why this priority**: a estimativa de custos (SPEC-007) herdará qualquer erro destas áreas.

**Independent Test**: reproduzir o exemplo de referência e comparar com os valores feitos à mão.

**Acceptance Scenarios**:

1. **Given** uma face de 4,00 × 2,70 m com porta de 0,80 × 2,10 m e janela de 1,20 × 1,00 m, **When** as
   áreas são calculadas, **Then** a bruta é 10,80 m², a da porta 1,68 m², a da janela 1,20 m² e a líquida
   7,92 m².
2. **Given** um ambiente fechado válido, **When** os comprimentos efetivos de seus trechos de face e
   extremidades livres são somados aos de seus limites virtuais, **Then** o total é igual ao perímetro interno.
3. **Given** uma parede que encosta em outra no meio (junção em T), **When** as superfícies são calculadas,
   **Then** o contato entre as duas não é contado como superfície aparente.
4. **Given** uma parede totalmente ocupada por uma abertura válida, **When** a área líquida é calculada,
   **Then** é zero, nunca negativa.
5. **Given** qualquer área calculada, **When** é consultada, **Then** tipo e unidade estão identificados.
6. **Given** a Fixture J, **When** as superfícies são consultadas, **Then** as duas faces e a extremidade livre
   da parede divisória são identificadas separadamente.

---

### User Story 7 — Validar projetos (Priority: P1) · US-007

Como consumidor do Geometry Core, quero identificar inconsistências antes de usar um projeto em outras
funcionalidades.

**Why this priority**: plantas importadas, arquivos e respostas de IA serão entradas não confiáveis.

**Independent Test**: validar as fixtures válidas (A a F e H a K) e cada caso da Fixture G.

**Acceptance Scenarios**:

1. **Given** as fixtures válidas, **When** são validadas, **Then** são aceitas. Só a Fixture I informa uma
   divergência dimensional, que não invalida a geometria.
2. **Given** cada caso da Fixture G, **When** é validado, **Then** é rejeitado com o código e a categoria
   esperados.
3. **Given** um projeto com três inconsistências independentes, **When** é validado, **Then** as três são
   informadas em uma única execução.
4. **Given** um erro, **When** é inspecionado, **Then** traz código, categoria, entidade, identificador,
   campo quando houver, descrição e dados para correção, sem stack trace.
5. **Given** uma entrada acima dos limites, **When** é validada, **Then** é rejeitada antes de qualquer
   comparação geométrica. A exceção é o limite de junções, que só pode ser contado durante a busca: a operação para
   assim que ele é ultrapassado.

---

### User Story 8 — Serializar projetos (Priority: P1) · US-008

Como desenvolvedor, quero converter projetos em dados estruturados para permitir persistência e integração
futuras.

**Why this priority**: a persistência local e a SPEC-003 dependem de um contrato estável e versionado.

**Independent Test**: serializar e reconstruir as fixtures válidas e comparar todas as medidas.

**Acceptance Scenarios**:

1. **Given** um projeto válido, **When** é serializado e reconstruído, **Then** identificadores, dimensões,
   relacionamentos, limites virtuais, cotas, origem e confirmação são preservados.
2. **Given** um projeto reconstruído, **When** suas medidas são recalculadas, **Then** são iguais às do
   original.
3. **Given** dados com versão ausente, desconhecida ou incompatível, **When** são lidos, **Then** são
   rejeitados com erro próprio, sem tentativa de interpretação.
4. **Given** dados geometricamente inválidos, **When** são lidos como projeto, **Then** nenhuma entidade é
   devolvida como válida.
5. **Given** a Fixture I serializada, **When** os dados são inspecionados, **Then** contêm os valores
   declarados e não contêm medidas calculadas nem divergências.
6. **Given** a Fixture L, um rascunho com erros, **When** é serializada e reconstruída, **Then** continua
   marcada como rascunho, com todas as entidades, inclusive as inválidas, e os mesmos valores.
7. **Given** um rascunho lido, **When** é usado onde se exige um projeto válido, **Then** é recusado até passar
   pela validação completa.
8. **Given** dados marcados como projeto, mas com geometria inválida, **When** são lidos, **Then** a marca não é
   aceita como prova, e os erros são informados.
9. **Given** um rascunho acima dos limites de segurança ou sem a estrutura mínima, **When** é lido, **Then** é
   rejeitado por inteiro, com erro.
10. **Given** um rascunho com duas paredes de mesmo identificador, **When** é gravado ou lido, **Then** a
    operação é rejeitada, com as duas ocorrências, e nenhuma parede é renomeada ou descartada.

---

### User Story 9 — Preservar a confiabilidade das medidas (Priority: P1) · US-009

Como consumidor do Geometry Core, quero distinguir medidas confirmadas de inferidas ou desconhecidas para
evitar resultados enganosos.

**Why this priority**: um número errado apresentado com confiança destrói a utilidade do produto
(Constitution, Princípio III).

**Independent Test**: criar medidas com cada combinação de origem e confirmação e conferir as regras. Usar
a Fixture I para as cotas.

**Acceptance Scenarios**:

1. **Given** uma medida, **When** é consultada, **Then** origem e confirmação são informações separadas.
2. **Given** uma medida inferida, **When** é criada, **Then** não fica confirmada sem uma ação explícita.
3. **Given** uma medida do usuário ainda não confirmada, **When** é confirmada, **Then** valor e origem não
   mudam.
4. **Given** uma medida desconhecida, **When** é consultada, **Then** não há valor, e nenhum cálculo a trata
   como zero.
5. **Given** dados com uma medida obrigatória desconhecida, **When** são validados, **Then** o resultado é
   "incompleto", distinto de "inválido" e de "válido".
6. **Given** um resultado calculado com ao menos uma medida não confirmada, **When** é consultado, **Then**
   não é apresentado como confirmado.
7. **Given** a Fixture I, **When** a cota de 4,00 m é consultada, **Then** medida declarada, medida calculada,
   divergência (zero) e estado de confirmação são informações distintas, e a distância calculada
   correspondente é considerada confirmada.
8. **Given** a Fixture I, com uma cota confirmada de 5,05 m sobre uma distância de 5,00 m, **When** o projeto é
   validado, **Then** a divergência de 0,05 m é identificada, a geometria continua válida, e o projeto não é
   considerado dimensionalmente confirmado.
9. **Given** uma cota divergente, **When** o projeto é validado, medido e serializado, **Then** nenhuma
   coordenada, dimensão ou cota muda.
10. **Given** a Fixture I com as posições das paredes não confirmadas, **When** área, coordenadas e outras
    distâncias são consultadas, **Then** nenhuma delas é considerada confirmada por causa das cotas.
11. **Given** cotas confirmadas que diferem da geometria em 0,003 m, 0,01 m e 0,011 m, **When** são comparadas,
    **Then** só a última é inconsistente, e as três diferenças ficam disponíveis.

---

### User Story 10 — Disponibilizar uma residência de referência (Priority: P1) · US-010

Como desenvolvedor, quero uma planta residencial completa e validada para usar na próxima especificação, de
renderização tridimensional.

**Why this priority**: a SPEC-003 precisa de uma casa realista com medidas conhecidas.

**Independent Test**: validar a Fixture F, comparar as áreas com a tabela feita à mão e reconstruí-la a
partir dos dados serializados.

**Acceptance Scenarios**:

1. **Given** a Fixture F, **When** é inspecionada, **Then** contém sala de estar, cozinha, quarto, banheiro e
   lavanderia, com sala e cozinha integradas por limite virtual, paredes externas, internas e compartilhadas,
   uma divisória parcial, uma passagem, portas e janelas.
2. **Given** a Fixture F, **When** é validada, **Then** não há erros.
3. **Given** a tabela de medidas esperadas, **When** as áreas são calculadas, **Then** todas coincidem.
4. **Given** a Fixture F serializada, **When** é reconstruída, **Then** é equivalente à original.
5. **Given** outro módulo do monorepo, **When** precisa da Fixture F, **Then** consegue usá-la sem copiá-la.

---

### Edge Cases

Onde aparece "tolerância", o valor é o definido em D-03, e nunca o teto de comparação das fixtures (NFR-001).

**Números e primitivas**

| #     | Situação                                                          | Comportamento esperado                                                                                     |
| ----- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| EC-01 | `NaN`, `Infinity` ou número JSON que vira infinito (ex.: `1e999`) | Rejeitado na entrada. Nunca aparece em um resultado nem vira `null` ao serializar                          |
| EC-02 | Coordenadas negativas                                             | Aceitas dentro dos limites. Não afetam medidas                                                             |
| EC-03 | Coordenadas extremas                                              | Aceitas até o limite, com a precisão documentada. Acima dele, erro de limite                               |
| EC-04 | Pontos coincidentes ou quase                                      | Tratados como o mesmo ponto só dentro da tolerância. As coordenadas originais não são alteradas            |
| EC-05 | Segmento de comprimento zero                                      | Não tem direção nem ângulo: a operação informa erro, sem devolver `NaN`                                    |
| EC-06 | Segmentos quase colineares                                        | Classificados pela tolerância, com o mesmo resultado em qualquer ordem de entrada                          |
| EC-07 | Segmentos paralelos, coincidentes ou parcialmente sobrepostos     | Três classificações distintas                                                                              |
| EC-08 | Interseção perto de uma extremidade                               | Classificada como toque de extremidade dentro da tolerância, e como cruzamento fora dela                   |
| EC-09 | Erros de arredondamento acumulados                                | Não mudam a classificação de uma geometria nem reprovam um projeto válido após ida e volta na serialização |

**Paredes e junções**

| #     | Situação                                        | Comportamento esperado                                                                                                                      |
| ----- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-10 | Junções em L, T e cruz                          | Válidas. O encontro é contado uma só vez nas medidas                                                                                        |
| EC-11 | Junção entre espessuras diferentes              | Válida. Os comprimentos efetivos usam a espessura real de cada parede                                                                       |
| EC-12 | Parede diagonal em ângulo muito fechado         | Aceita até o ângulo mínimo documentado (D-05). Abaixo dele, não suportada                                                                   |
| EC-13 | Extremidade que quase encosta em outra parede   | Fora da tolerância, não é junção. O ambiente que dependia dela fica aberto, com erro que informa a distância. O vão não vira limite virtual |
| EC-14 | Parede reescrita no sentido oposto              | Mesmas medidas. As faces continuam ligadas aos mesmos ambientes                                                                             |
| EC-15 | Parede isolada, sem ligação com outras          | Fora de qualquer ambiente, válida. Dentro de um ambiente, veja EC-20                                                                        |
| EC-16 | Paredes de alturas diferentes no mesmo ambiente | Válidas. Cada superfície usa a própria altura, e o ambiente não informa uma altura única                                                    |

**Ambientes**

| #     | Situação                                                                                      | Comportamento esperado                                                                                                                |
| ----- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| EC-17 | Polígono com orientação invertida                                                             | Mesmas medidas absolutas                                                                                                              |
| EC-18 | Pontos repetidos, autointerseção ou área nula                                                 | Identificados com erros distintos                                                                                                     |
| EC-19 | Ambientes que só compartilham o limite                                                        | Não é sobreposição                                                                                                                    |
| EC-20 | Ambiente contido em outro, ou parede, grupo de paredes ou pilar isolado dentro de um ambiente | Não suportado, porque criaria um vazio interno. É identificado, e a área não é apresentada. No rascunho, as entidades são preservadas |
| EC-21 | Parede parcialmente divisória                                                                 | Válida. A área desconta só a região ocupada, sem contar a junção duas vezes. As duas faces e a extremidade livre entram no perímetro  |
| EC-22 | Paredes tão grossas que eliminam o espaço interno                                             | Ambiente degenerado, com erro                                                                                                         |

**Aberturas**

| #     | Situação                                        | Comportamento esperado                                                           |
| ----- | ----------------------------------------------- | -------------------------------------------------------------------------------- |
| EC-23 | Abertura que toca a base ou o topo da parede    | Válida                                                                           |
| EC-24 | Aberturas que se tocam sem se sobrepor          | Válidas                                                                          |
| EC-25 | Abertura que toca a extremidade da parede       | Regra explícita definida em D-07                                                 |
| EC-26 | Abertura que invade o encontro com outra parede | Rejeitada, mesmo dentro do comprimento da parede, porque o vão estaria obstruído |
| EC-27 | Abertura maior que a parede                     | Rejeitada                                                                        |

**Dados**

| #     | Situação                                                        | Comportamento esperado                                                                                                                             |
| ----- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-28 | Medida desconhecida                                             | Só existe em rascunho. Nunca zero                                                                                                                  |
| EC-29 | Identificadores duplicados no mesmo escopo                      | Erro estrutural com todas as ocorrências, em projeto e em rascunho. A gravação ou a leitura é rejeitada por inteiro, sem renomear nem sobrescrever |
| EC-30 | Referência inexistente                                          | Erro referencial. Cálculos que dependem dela não são feitos                                                                                        |
| EC-31 | Versão de schema desconhecida                                   | Rejeição controlada, antes de interpretar o restante                                                                                               |
| EC-32 | Estrutura grande ou profunda demais                             | Rejeição por limite, antes das operações custosas                                                                                                  |
| EC-33 | Referência circular em memória                                  | Rejeitada com erro estruturado, sem estouro de pilha nem laço infinito                                                                             |
| EC-34 | Identificador ou campo `__proto__`, `constructor` ou semelhante | Não altera nenhum objeto do sistema. Campo inesperado é rejeitado                                                                                  |
| EC-35 | Projeto sem paredes nem ambientes                               | Estruturalmente aceito. Suas áreas são zero, por ser vazio e não por desconhecimento                                                               |

**Limites virtuais**

| #     | Situação                                                                      | Comportamento esperado                                                                                                                                  |
| ----- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-36 | Limite virtual sobre uma parede, no todo ou em parte                          | Rejeitado como sobreposição indevida                                                                                                                    |
| EC-37 | Limite virtual que cruza uma parede ou outro limite virtual no meio           | Rejeitado. Um limite virtual termina em uma parede ou na extremidade de outro limite virtual, nunca no meio dele, que passaria a separar três ambientes |
| EC-38 | Limite virtual com extremidade solta                                          | Rejeitado, com a distância até o elemento mais próximo                                                                                                  |
| EC-39 | Limite virtual com um só ambiente, ou com o mesmo ambiente nos dois lados     | Rejeitado: ele separa exatamente dois ambientes distintos                                                                                               |
| EC-40 | Abertura de qualquer tipo associada a limite virtual                          | Rejeitada                                                                                                                                               |
| EC-41 | Abertura em parede física que passa pelo ponto onde um limite virtual encosta | Válida, porque nada obstrui o vão. Cada trecho de face desconta só a sua parte, e a soma é a área da abertura                                           |
| EC-42 | Limite virtual de comprimento nulo ou duplicado                               | Rejeitado                                                                                                                                               |

**Cotas**

| #     | Situação                                                                                 | Comportamento esperado                                                                               |
| ----- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| EC-43 | Cota confirmada que diverge da geometria                                                 | Inconsistência dimensional com valor declarado, calculado e divergência. A geometria continua válida |
| EC-44 | Cota não confirmada que diverge                                                          | Divergência informada, sem ser tratada como contradição de medida confirmada                         |
| EC-45 | Duas cotas para as mesmas referências com diferença entre si acima de 1 cm               | Cada uma é comparada com a geometria. O conflito entre elas é informado, e nenhuma é descartada      |
| EC-46 | Cota com referência inexistente ou ambígua, como faces não paralelas sem distância única | Rejeitada: erro referencial no primeiro caso e geométrico no segundo                                 |
| EC-47 | Geometria alterada depois de declarada a cota                                            | A medida calculada e a divergência refletem a geometria atual. O valor declarado não muda            |
| EC-48 | Cota sem valor, ou com valor não positivo ou não finito                                  | Rejeitada. Uma medida desconhecida é ausência de cota                                                |

**Divisórias, passagens e rascunhos**

| #     | Situação                                                                                                        | Comportamento esperado                                                                                            |
| ----- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| EC-49 | Divisória formada por várias paredes, como em L                                                                 | Válida. Só a última ponta é extremidade livre                                                                     |
| EC-50 | Limite virtual que termina na extremidade livre de uma divisória                                                | Válido. Cada parte da extremidade pertence ao ambiente para o qual está voltada                                   |
| EC-51 | Divisória que quase encosta na parede oposta                                                                    | Fora da tolerância, continua divisória e o ambiente não é dividido em dois. O vão não é fechado nem vira passagem |
| EC-52 | Divisória que encosta nas duas paredes                                                                          | Deixa de ser divisória: separa dois espaços. Um ambiente que ainda os trate como um só é inconsistente            |
| EC-53 | Abertura que toca a extremidade livre de uma parede                                                             | Mesma regra do EC-25                                                                                              |
| EC-54 | Passagem com a altura total da parede                                                                           | Válida. Os dois ambientes continuam separados pela parede, sem limite virtual                                     |
| EC-55 | Abertura de tipo desconhecido                                                                                   | Rejeitada. Não é convertida em porta                                                                              |
| EC-56 | Rascunho com ambiente aberto, sobreposição ou referência inexistente                                            | Salvo e lido sem perda. As inconsistências são informadas na validação                                            |
| EC-57 | Rascunho com valor não finito, campo inesperado, versão desconhecida, identificador repetido ou limite excedido | Rejeitado por inteiro, com erro. Nenhuma parte é descartada em silêncio                                           |
| EC-58 | Cota de rascunho cuja distância não pode ser calculada                                                          | Preservada. A medida calculada e a divergência são indisponíveis, e não zero                                      |
| EC-59 | Distância com cotas confirmadas em conflito (EC-45), mesmo que cada uma fique a até 1 cm da geometria           | Não é considerada confirmada. O conflito é informado                                                              |
| EC-60 | Diferença de exatamente 1 cm, como 5,01 m declarados e 5,00 m calculados                                        | Não é divergente. O resultado não muda por arredondamento binário                                                 |
| EC-61 | Diferença logo acima de 1 cm, como 5,011 m e 5,00 m                                                             | Divergente, com a diferença informada                                                                             |
| EC-62 | Porta ou passagem com elevação diferente de zero, inclusive negativa                                            | Erro semântico. O valor informado é preservado no rascunho. Uma janela com a mesma elevação positiva é aceita     |

## Requirements _(mandatory)_

Convenção: **DEVE** = obrigatório; **DEVERIA** = recomendação forte, com desvio justificado no plano.
Identificadores: `FR` (funcional), `SEC` (segurança e privacidade), `NFR` (não funcional), `D` (decisão
delegada ao plano).

### Functional Requirements

**Independência e fonte única de verdade**

- **FR-001**: O Geometry Core DEVE funcionar sem tecnologias de interface, renderização, estado de tela,
  servidor, persistência, sistema de arquivos ou IA, e sem APIs do navegador.
- **FR-002**: O modelo geométrico DEVE ser a única fonte das medidas. 2D, 3D, materiais e validações futuras
  DEVEM derivar dele.
- **FR-003**: Medidas deriváveis (comprimentos, perímetros, áreas, medidas calculadas e divergências) NÃO DEVEM
  ser persistidas. A cota declarada é um dado de entrada próprio e NÃO DEVE ser usada para alterar ou substituir
  a geometria.
- **FR-004**: O modelo NÃO DEVE conter objetos ou dados de renderização.

**Coordenadas e unidades**

- **FR-010**: DEVE existir um único sistema cartesiano documentado, com eixos, sentidos positivos, origem,
  elevação, convenção angular e orientação de polígonos (D-01).
- **FR-011**: DEVE existir uma única unidade interna de comprimento, métrica (D-02). Áreas DEVEM ter unidade
  documentada.
- **FR-012**: DEVEM existir conversões explícitas entre milímetros, centímetros e metros, e das áreas para
  metros quadrados. Uma medida NÃO DEVE ser aceita sem que sua unidade seja conhecida pelo contrato.
- **FR-013**: O arredondamento para exibição NÃO DEVE alterar o valor do domínio nem alimentar outros
  cálculos.
- **FR-014**: Coordenadas e dimensões DEVEM ter limites mínimos e máximos documentados (D-09).

**Precisão e tolerâncias**

- **FR-020**: DEVE existir uma estratégia documentada que separe precisão computacional, tolerância
  geométrica, precisão das medidas fornecidas e arredondamento de exibição.
- **FR-021**: Cada tolerância DEVE ter valor, unidade, operações em que se aplica e justificativa (D-03). A
  tolerância de comprimento NÃO DEVE ser reutilizada para área ou ângulo.
- **FR-022**: Nenhuma operação DEVE corrigir, ajustar ou completar geometria em silêncio. Uma normalização,
  se existir, DEVE ser pedida explicitamente e informar cada alteração.
- **FR-023**: Medidas confirmadas DEVEM ser preservadas exatamente como informadas.
- **FR-024**: A tolerância de divergência das cotas DEVE ser inicialmente de 0,01 m, inclusive, sujeita à
  justificativa ou contestação fundamentada em D-03. Ela é distinta das tolerâncias computacional, geométrica, de
  testes e de apresentação, e NÃO DEVE ser reutilizada automaticamente em colisão, encaixe de móveis ou validação
  de espaços.

**Primitivas e relações**

- **FR-030**: DEVEM existir representações tipadas só para as primitivas necessárias: ponto e vetor em
  planta, segmento, polígono simples, dimensão, ângulo e limites espaciais. Um ponto tridimensional só entra
  se houver uso concreto.
- **FR-031**: DEVEM existir operações para: distância, comprimento, ponto médio, direção, normalização,
  orientação, ângulo entre segmentos, projeção de ponto sobre segmento, colinearidade, perímetro e área de
  polígono simples.
- **FR-032**: A relação entre dois segmentos DEVE distinguir: sem interseção, cruzamento, extremidade
  compartilhada, extremidade no meio do outro, colineares separados, sobreposição parcial e coincidência
  total.
- **FR-033**: A relação entre ponto e polígono DEVE distinguir interno, externo e no limite.
- **FR-034**: Operações sem resultado definido, como a direção de um segmento nulo, DEVEM informar erro, e
  nunca `NaN` ou um valor arbitrário.

**Projeto**

- **FR-040**: Um projeto DEVE conter identificador, nome, versão do schema, unidade, um único pavimento,
  paredes, ambientes, aberturas, limites virtuais, cotas e apenas os metadados necessários. As coleções PODEM
  ser vazias.
- **FR-041**: Identificadores DEVEM ser únicos em seu escopo e fornecidos por quem cria a entidade. Os
  cálculos NÃO DEVEM gerá-los.
- **FR-042**: Todo relacionamento DEVE ser explícito e verificável.
- **FR-043**: O modelo NÃO DEVE incluir usuários, permissões, pagamentos, catálogo, mobília, preços,
  texturas, materiais, histórico ou câmera.
- **FR-044**: DEVE ser possível obter os limites espaciais de um projeto, para enquadramento em 2D e 3D. Eles
  são um retângulo envolvente com alturas mínima e máxima, e não o contorno externo da edificação.

**Paredes**

- **FR-050**: Cada parede DEVE ter identificador, pontos inicial e final, espessura e altura, e elevação de
  base quando necessária.
- **FR-051**: O significado do segmento de referência DEVE ser único para todas as paredes e documentado
  (D-04). Qualquer que seja a convenção, a Fixture A DEVE manter 4,00 × 5,00 m internos.
- **FR-052**: As duas faces DEVEM ser distinguíveis e ligadas ao ambiente ou ao exterior, por trecho: um lado
  da mesma parede pode dar para mais de um ambiente, inclusive quando um limite virtual encosta nela.
- **FR-053**: Comprimento de referência e comprimento efetivo DEVEM ser medidas com nomes distintos. As
  dimensões externas da edificação são só definidas na documentação, como a área externa (FR-085).
- **FR-054**: A validação DEVE identificar: comprimento nulo ou abaixo do mínimo, espessura ou altura
  inválida, coordenada não finita, duplicação, sobreposição indevida, interseção inconsistente e dimensão
  fora dos limites.
- **FR-055**: Junções em L, T e cruz DEVEM ser aceitas, inclusive entre espessuras diferentes e com paredes
  diagonais (D-05).
- **FR-056**: Paredes parcialmente divisórias ligadas ao limite de um ambiente DEVEM ser suportadas. A área útil
  DEVE descontar a região efetivamente ocupada, sem contar a junção duas vezes.
- **FR-057**: As duas faces e a extremidade livre de uma divisória DEVEM entrar no perímetro interno e ser
  identificáveis como superfícies distintas, para cálculos futuros de materiais.
- **FR-058**: Uma parede ou um pilar isolado dentro de um ambiente DEVE ser informado como não suportado, com a
  parede e o ambiente identificados. Um pilar não tem entidade própria: é representado como parede. Polígonos com
  furos NÃO DEVEM ser implementados.

**Ambientes**

- **FR-060**: Cada ambiente DEVE ter identificador, nome e um limite ligado às paredes e aos limites virtuais,
  de forma que não possam divergir em silêncio (D-06).
- **FR-061**: DEVEM ser suportados ambientes retangulares, quadrados, em L, com paredes diagonais e com
  paredes compartilhadas.
- **FR-062**: O limite de um ambiente DEVE ser formado por paredes, por limites virtuais declarados ou por
  ambos, e DEVE ser fechado.
- **FR-063**: A validação DEVE identificar: pontos insuficientes, polígono degenerado, aberto ou
  autointersectante, área nula, limite inconsistente com as paredes ou com os limites virtuais, referência
  inválida, sobreposição entre ambientes e geometria não suportada.
- **FR-064**: Um ambiente inválido NÃO DEVE produzir medida apresentada como confiável.
- **FR-065**: A identificação automática de ambientes a partir das paredes NÃO é exigida.
- **FR-066**: O limite virtual DEVE ter representação própria e explícita no modelo, com identificador, posição e
  os dois ambientes distintos que separa. NÃO DEVE ser uma parede com espessura ou altura zero.
- **FR-067**: O limite virtual DEVE participar da área e do perímetro dos dois ambientes. NÃO DEVE ter espessura
  ou altura, gerar parede 3D ou superfície vertical, aceitar aberturas nem ser tratado como obstáculo à
  circulação.
- **FR-068**: A validação DEVE identificar limites virtuais nulos, duplicados, soltos, sobrepostos a paredes ou a
  outros limites, com cruzamento indevido ou inconsistentes com os ambientes que separam (EC-36 a EC-42).
- **FR-069**: Parede ausente, vão ou geometria incompleta NÃO DEVEM ser interpretados como limite virtual nem
  gerar um automaticamente.

**Aberturas**

- **FR-070**: Cada abertura DEVE ter identificador, tipo (porta, janela ou passagem), uma parede, posição
  longitudinal, largura, altura e elevação em relação à base da parede.
- **FR-071**: A referência da posição longitudinal DEVE ser única, documentada e bem definida quando o
  sentido da parede é invertido (D-07).
- **FR-072**: Uma abertura atravessa toda a espessura e DEVE ser descontada das duas faces. Se ocupar mais de um
  trecho da mesma face, cada trecho DEVE descontar só a sua parte (EC-41).
- **FR-073**: A validação DEVE identificar: parede inexistente, largura ou altura não positiva, elevação ou
  posição inválida, limite horizontal ou vertical excedido, sobreposição, invasão de junção (EC-26) e valor
  não finito.
- **FR-074**: A sobreposição DEVE considerar posição horizontal e vertical ao mesmo tempo.
- **FR-075**: O sistema NÃO DEVE inferir nem sugerir requisitos estruturais ou de segurança de construção.
- **FR-076**: A passagem DEVE seguir as mesmas regras geométricas da porta e manter o próprio tipo em consultas,
  erros e serialização. Ela NÃO DEVE ser convertida em porta nem contada como uma.
- **FR-077**: Portas e passagens DEVEM ter elevação zero em relação à base da parede, comparada conforme a
  estratégia de precisão (D-03). Uma elevação incompatível DEVE produzir erro semântico, sem correção. Janelas
  seguem as regras gerais de posição e limites.

**Comprimentos e áreas**

- **FR-080**: DEVEM ser calculados: comprimentos de referência e efetivo das paredes, comprimento dos limites
  virtuais, perímetro interno dos ambientes (total, com parede e virtual), área útil por ambiente e total, áreas
  bruta, de aberturas e líquida por trecho de face, e área bruta das extremidades livres.
- **FR-081**: O comprimento efetivo DEVE descontar o encontro com outras paredes. A soma dos trechos de face,
  das extremidades livres e dos limites virtuais de um ambiente DEVE ser igual ao seu perímetro interno. Um limite virtual não ocupa face
  e, por isso, não é descontado dela.
- **FR-082**: Uma área bruta ou líquida NÃO DEVE ser negativa nem contar a mesma abertura duas vezes no mesmo
  trecho.
- **FR-083**: A área útil total DEVE somar cada ambiente válido uma vez e indicar se algum ficou de fora, e
  qual. Um total parcial NÃO DEVE parecer completo.
- **FR-084**: Cada área DEVE ser identificada pelo tipo do Vocabulário. A soma das áreas úteis NÃO DEVE ser
  chamada de área construída.
- **FR-085**: A área ocupada por paredes e a área externa da edificação DEVEM ser definidas e diferenciadas na
  documentação, inclusive das áreas verticais de superfície, e NÃO DEVEM ser calculadas nesta spec. União de
  polígonos e obtenção de contorno externo NÃO DEVEM ser introduzidas para antecipá-las.
- **FR-086**: O sistema NÃO DEVE calcular quantidades de tinta ou revestimento, nem preços (SPEC-007).

**Origem e confirmação**

- **FR-090**: Origem e confirmação DEVEM ser conceitos separados. Origens: identificada na planta, fornecida
  pelo usuário, inferida e derivada. Estados: confirmada, não confirmada e desconhecida.
- **FR-091**: "Desconhecida" DEVE significar ausência de valor. NÃO DEVE existir medida desconhecida com
  valor, nem medida sem valor em outro estado. Uma cota sempre tem valor e, por isso, só pode estar confirmada ou
  não confirmada.
- **FR-092**: Só uma ação explícita do consumidor DEVE confirmar uma medida de entrada ou uma cota. Uma medida
  derivada só é confirmada se todas as que a originam forem, com uma exceção: a distância calculada que
  corresponde a uma cota confirmada, dentro da tolerância aplicável e sem outra cota confirmada em conflito. Essa
  confirmação NÃO DEVE ser propagada para coordenadas, outras distâncias ou áreas, e é derivada, não gravada.
- **FR-093**: Origem e confirmação DEVEM ser preservadas nos dados dimensionais de entrada (posições,
  espessuras, alturas, elevações, dimensões e posições das aberturas) e nas cotas declaradas.
- **FR-094**: Dados incompletos ou inconsistentes DEVEM ser representáveis como rascunho, distinto do projeto
  válido. A forma DEVE ser a mais simples possível, sem antecipar a IA (D-08).
- **FR-095**: Validade geométrica e confirmação dimensional DEVEM ser resultados separados. Um projeto com
  medidas não confirmadas ou cotas divergentes PODE ser geometricamente válido, e o consumidor DEVE conseguir
  saber quais são. Ele NÃO DEVE ser apresentado como dimensionalmente confirmado.
- **FR-096**: Uma cota DEVE ter identificador, referências geométricas inequívocas, unidade, valor declarado,
  origem (identificada na planta, fornecida pelo usuário ou inferida) e estado de confirmação. Ela declara
  comprimentos. DEVE ser suportada, no mínimo, a distância interna entre duas faces paralelas voltadas para o
  mesmo ambiente (D-12).
- **FR-097**: Para cada cota, DEVEM ser consultáveis, como informações distintas: medida declarada, medida
  calculada, divergência com sinal e em valor absoluto, classificação e estado de confirmação. A diferença DEVE
  estar disponível qualquer que seja a classificação. A medida calculada e a divergência DEVEM ser obtidas de
  forma determinística da geometria atual.
- **FR-098**: Uma diferença de até 0,01 m, inclusive, NÃO DEVE produzir inconsistência. Acima disso, a cota DEVE
  ser classificada como divergente e, se estiver confirmada, produzir uma inconsistência dimensional. Ela NÃO DEVE
  invalidar a geometria nem impedir a serialização.
- **FR-099**: O sistema NÃO DEVE alterar coordenadas, dimensões ou cotas para eliminar divergências, nem conter
  solucionador de restrições ou ajuste automático de paredes.

**Schema, serialização e validação**

- **FR-100**: DEVE existir um schema JSON versionado e documentado, com tipos, campos obrigatórios e
  opcionais, unidades, identificadores, relacionamentos, limites e regras.
- **FR-101**: A validação DEVE distinguir cinco níveis, nesta ordem: sintático, estrutural, semântico,
  referencial e geométrico. Uma verificação DEVE rodar só quando os dados de que depende forem válidos. A
  comparação das cotas com a geometria vem depois e não é um nível de validade (FR-098). Um rascunho precisa passar
  só pelos níveis sintático e estrutural e pelos limites (FR-106).
- **FR-102**: Uma versão ausente, desconhecida ou incompatível DEVE ser rejeitada com erro próprio. NÃO DEVE
  ser criado um sistema de migrações enquanto houver uma só versão.
- **FR-103**: Serializar e desserializar DEVE preservar identificadores, dimensões, relacionamentos, limites
  virtuais, cotas, origem e confirmação. As medidas recalculadas depois DEVEM ser as mesmas.
- **FR-104**: Só projetos geometricamente válidos DEVEM ser serializados como projeto, com ou sem divergência
  dimensional. Os demais só DEVEM ser serializados como rascunho. Dados inválidos NÃO DEVEM produzir entidades
  consideradas válidas.
- **FR-105**: Dois projetos, ou dois rascunhos, DEVEM poder ser comparados por equivalência semântica, sem
  depender da ordem dos campos nem de identidade em memória.
- **FR-106**: Um rascunho DEVE poder ser serializado e desserializado, com marca explícita que o distinga do
  projeto. A estrutura mínima é: versão conhecida, marca de rascunho, tipos e campos reconhecidos, valores
  finitos quando presentes, identificadores únicos em cada escopo e limites de segurança respeitados. Referências
  inexistentes são permitidas.
- **FR-107**: Salvar e ler um rascunho DEVE preservar todas as entidades e valores, inclusive os inválidos, sem
  corrigir, renomear nem descartar nada em silêncio. O que não atender à estrutura mínima DEVE reprovar a operação inteira, seja de gravação ou de leitura. Para identificadores repetidos, o erro DEVE
  indicar todas as ocorrências.
- **FR-108**: Salvar ou ler um rascunho NÃO DEVE significar que ele foi validado. Um rascunho só vira projeto
  por validação completa e pedida explicitamente. A marca de projeto em dados recebidos NÃO DEVE ser aceita como
  prova de validade.

**Erros**

- **FR-110**: Todo erro de validação DEVE ter código estável, categoria, entidade, identificador, campo
  quando aplicável, descrição e dados para correção. Categorias: estrutural, semântica, geométrica,
  referencial, dimensional (divergência de cota), limite excedido e não suportado, além da falha sintática.
- **FR-111**: A validação DEVE reunir todas as inconsistências independentes em uma execução, até um número
  máximo documentado. Ao atingi-lo, DEVE informar que a lista está truncada.
- **FR-112**: Entrada inválida DEVE produzir um resultado, e não uma exceção, como já estabelece a convenção
  do projeto.
- **FR-113**: O código do erro DEVE bastar para traduzir e apresentar a mensagem fora do domínio.

**Determinismo**

- **FR-120**: A mesma entrada DEVE produzir o mesmo resultado, sem depender de relógio, aleatoriedade, estado
  global, serviço externo ou ordem de paredes, ambientes, aberturas, limites virtuais e cotas.
- **FR-121**: Nenhuma operação DEVE alterar os dados recebidos.

**Fixtures**

Os valores esperados são definidos à mão, antes da implementação, e nunca copiados da saída do sistema. Todas
as dimensões abaixo são **internas**.

- **FR-130**: DEVEM existir as fixtures válidas:

| Fixture | Conteúdo                                                                                                                                                               | Esperado                                                                                                                                           |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| A       | Ambiente de 4,00 × 5,00 m, altura 2,70 m, paredes com espessura                                                                                                        | Área 20,00 m². Perímetro 18,00 m                                                                                                                   |
| B       | Dois ambientes, de 3,00 × 4,00 m e 2,50 × 4,00 m, com uma parede compartilhada                                                                                         | Áreas 12,00 e 10,00 m², total 22,00 m². Perímetros 14,00 e 13,00 m. Uma só parede entre eles                                                       |
| C       | Ambiente em L: 5,00 × 4,00 m sem um canto de 2,00 × 2,00 m                                                                                                             | Área 16,00 m². Perímetro 18,00 m. Pontos internos, externos e no limite conhecidos                                                                 |
| D       | Ambiente de 5,00 × 6,00 m com um canto cortado por diagonal de catetos 3,00 e 4,00 m                                                                                   | Área 24,00 m². Diagonal 5,00 m. Perímetro 20,00 m                                                                                                  |
| E       | Face de 4,00 × 2,70 m com porta de 0,80 × 2,10 m e janela de 1,20 × 1,00 m                                                                                             | Bruta 10,80 m². Aberturas 1,68 e 1,20 m². Líquida 7,92 m²                                                                                          |
| F       | Residência com sala de estar, cozinha, quarto, banheiro e lavanderia, cerca de 60 m² úteis, sala e cozinha integradas por limite virtual, divisória parcial e passagem | Tabela própria, feita à mão no planejamento: áreas, perímetros com parcela virtual, superfícies por ambiente, aberturas por tipo e área útil total |
| H       | Espaço de 6,00 × 4,00 m, altura 2,70 m, dividido por um limite virtual em sala de 3,50 × 4,00 m e cozinha de 2,50 × 4,00 m                                             | Áreas 14,00 e 10,00 m², total 24,00 m². Perímetros 15,00 e 13,00 m, com 4,00 m virtuais em cada. Superfícies brutas 29,70 e 24,30 m²               |
| I       | Fixture A com duas cotas internas confirmadas: largura de 4,00 m e comprimento de 5,05 m                                                                               | Geometria válida. Divergências 0,00 e +0,05 m. Uma inconsistência dimensional. Área continua 20,00 m²                                              |
| J       | Ambiente de 5,00 × 4,00 m, altura 2,70 m, com uma parede divisória de 0,10 m de espessura que avança 2,00 m a partir do meio de um lado                                | Área 19,80 m². Perímetro 22,00 m. Superfície bruta total 59,40 m², com 5,40 m² em cada face da divisória e 0,27 m² na extremidade livre            |
| K       | Face de 4,00 × 2,70 m com passagem de 0,90 × 2,10 m                                                                                                                    | Bruta 10,80 m². Passagem 1,89 m². Líquida 8,91 m². Zero portas                                                                                     |

Memória de cálculo, feita à mão:

| Fixture | Área                                                         | Perímetro                                                                                                                                                              |
| ------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B       | 3,00 × 4,00 = 12,00. 2,50 × 4,00 = 10,00                     | 2 × (3,00 + 4,00) = 14,00. 2 × (2,50 + 4,00) = 13,00                                                                                                                   |
| C       | 5,00 × 4,00 − 2,00 × 2,00 = 16,00                            | 5,00 + 2,00 + 2,00 + 2,00 + 3,00 + 4,00 = 18,00                                                                                                                        |
| D       | 5,00 × 6,00 − (3,00 × 4,00) ÷ 2 = 24,00                      | Diagonal √(3,00² + 4,00²) = 5,00. 5,00 + 2,00 + 5,00 + 2,00 + 6,00 = 20,00                                                                                             |
| H       | 3,50 × 4,00 = 14,00. 2,50 × 4,00 = 10,00                     | Com parede: 3,50 + 4,00 + 3,50 = 11,00 e 2,50 + 4,00 + 2,50 = 9,00. Mais 4,00 virtuais em cada: 15,00 e 13,00. Superfícies: 11,00 × 2,70 = 29,70 e 9,00 × 2,70 = 24,30 |
| I       | 4,00 × 5,00 = 20,00                                          | 2 × (4,00 + 5,00) = 18,00. Divergências: 4,00 − 4,00 = 0,00 e 5,05 − 5,00 = +0,05                                                                                      |
| J       | 5,00 × 4,00 − 2,00 × 0,10 = 19,80                            | 18,00 − 0,10 (junção) + 2,00 + 2,00 + 0,10 (extremidade) = 22,00. Superfícies: 22,00 × 2,70 = 59,40, 2,00 × 2,70 = 5,40 e 0,10 × 2,70 = 0,27                           |
| K       | 4,00 × 2,70 = 10,80. 0,90 × 2,10 = 1,89. 10,80 − 1,89 = 8,91 | Não se aplica                                                                                                                                                          |

- **FR-131**: A Fixture F DEVE ter os cinco ambientes, sala e cozinha integradas por limite virtual, ao menos uma
  parede parcialmente divisória, uma passagem, portas, janelas, paredes externas, internas e compartilhadas e ao
  menos duas espessuras. Seus resultados DEVEM ser documentados sem usar os algoritmos implementados. Ela DEVE
  poder ser usada por outros módulos do monorepo.
- **FR-132**: A Fixture G DEVE conter ao menos um caso, com resultado esperado, para: parede degenerada,
  parede duplicada, polígono autointersectante, ambientes sobrepostos, abertura fora dos limites, aberturas
  sobrepostas, identificador duplicado, referência inexistente, valor não finito, versão incompatível e
  limite de complexidade excedido. DEVE incluir também: limite virtual sobreposto a uma parede, abertura associada
  a limite virtual, ambiente aberto sem limite virtual declarado, cota com referência inexistente, parede isolada
  e pilar isolado dentro de um ambiente, abertura de tipo desconhecido, e porta e passagem com elevação diferente
  de zero.
- **FR-134**: A Fixture L DEVE ser um **rascunho** com, ao menos: ambiente aberto, pilar isolado dentro de um
  ambiente, abertura fora dos limites, referência inexistente e medida desconhecida. O esperado é ida e volta sem
  perda, continuar rascunho, e a validação informar todas as inconsistências, sem apresentar área dos ambientes
  afetados.
- **FR-133**: As fixtures DEVEM ser fictícias. NÃO DEVEM reproduzir a planta de uma residência real.

**Testes**

- **FR-140**: Os testes do Geometry Core DEVEM rodar sem navegador, GPU ou serviço externo, na infraestrutura
  da SPEC-001.
- **FR-141**: DEVEM cobrir cada requisito de cálculo, validação, serialização, limite, determinismo e
  ausência de mutação, além dos casos EC-01 a EC-62.
- **FR-142**: DEVEM ser verificadas como propriedades, com entradas variadas e reproduzíveis: simetria da
  distância; invariância de comprimento e área por translação e rotação; independência da orientação;
  equivalência após ida e volta na serialização; área líquida não negativa; área total inalterada quando um
  ambiente é dividido por um limite virtual; rascunho preservado após ida e volta.
- **FR-143**: Os testes existentes DEVEM continuar aprovados, sem alteração que os enfraqueça.

**Integração e interface pública**

- **FR-150**: O Geometry Core DEVE ser um único pacote do monorepo, reutilizando as configurações
  compartilhadas. NÃO DEVEM ser criados outros pacotes.
- **FR-151**: Lint, tipos, testes, formatação e, se necessário, build do pacote DEVEM rodar pelos comandos da
  raiz e pela CI já existentes.
- **FR-152**: O pacote DEVE ter uma interface pública explícita, e o que não fizer parte dela NÃO DEVE ser
  acessível a outros módulos. Ela cobre: criar entidades, validar, converter unidades, calcular, consultar
  dimensões, áreas e relações, serializar e desserializar.
- **FR-153**: A página de diagnóstico e o comportamento atual da aplicação NÃO DEVEM mudar.

**Documentação**

- **FR-160**: DEVE existir documentação do Geometry Core com: propósito, responsabilidades, limitações,
  interface pública, coordenadas, ângulos, unidade, conversões, tolerâncias, modelos de parede, ambiente, limite
  virtual, abertura, cota e rascunho, semântica das áreas, validação, schema, exemplos de uso, fixtures, limites de segurança,
  estratégia de testes e evidências de desempenho.
- **FR-161**: DEVEM ser registradas em ADR as decisões D-01 a D-06, D-12 e o versionamento do schema, agrupadas
  quando relacionadas e sem redundância.
- **FR-162**: `docs/architecture.md` e `SECURITY.md` DEVEM ser atualizados com o novo pacote e a nova
  fronteira de validação.

### Security & Privacy Requirements

> Referências: OWASP Top 10, ASVS e Cheat Sheet Series, nas versões vigentes no planejamento. Não há API,
> upload nem persistência. O risco é o de uma biblioteca que receberá dados não confiáveis no futuro.

- **SEC-001**: Toda entrada externa DEVE ser tratada como não confiável até passar pela validação completa.
- **SEC-002**: DEVEM existir limites documentados e testados para: coordenadas, dimensões, número de paredes,
  ambientes, aberturas, limites virtuais, cotas e vértices, tamanho de textos, profundidade da estrutura,
  tamanho dos dados serializados e quantidade de erros devolvidos (D-09).
- **SEC-003**: Limites de tamanho, profundidade e quantidade DEVEM ser verificados antes de qualquer operação
  de custo crescente.
- **SEC-004**: Propriedades inesperadas DEVEM ser rejeitadas. Nenhuma entrada DEVE conseguir alterar
  protótipos ou objetos compartilhados.
- **SEC-005**: Dados estruturados NÃO DEVEM ser executados. `eval` e equivalentes são proibidos, e a
  biblioteca DEVE funcionar sob a CSP atual da aplicação sem novas exceções.
- **SEC-006**: Erros NÃO DEVEM conter stack trace, caminhos, detalhes internos nem a cópia integral da
  entrada. Trechos da entrada em erros DEVEM ter tamanho limitado.
- **SEC-007**: A biblioteca NÃO DEVE registrar em log nem transmitir dados do projeto. Plantas são informação
  privada (Constitution, Princípio VI).
- **SEC-008**: Os limites de segurança NÃO DEVEM ser divulgados como capacidade de desempenho comprovada.
- **SEC-009**: O plano DEVE conter uma análise de ameaças proporcional à nova fronteira de dados, com
  controles e riscos residuais.
- **SEC-010**: Uma dependência nova DEVE ser avaliada quanto a necessidade, correção, precisão, licença,
  manutenção, segurança, tamanho e compatibilidade, e passar pelas verificações existentes.

### Non-Functional Requirements

- **NFR-001 (Precisão)**: Nas fixtures válidas, a diferença entre calculado e esperado DEVE ser no máximo
  0,001 m em comprimentos e 0,001 m² em áreas. É um critério de comparação de resultados: NÃO DEVE ser usado
  como tolerância da engine nem como tolerância de divergência das cotas.
- **NFR-002 (Portabilidade)**: Funciona igual no ambiente de testes, no servidor e no navegador.
- **NFR-003 (Complexidade)**: O custo das comparações entre segmentos, da detecção de sobreposição e das
  validações de polígono e de projeto DEVE ser documentado. Algoritmos simples bastam se atenderem aos
  limites. Estruturas espaciais avançadas, paralelismo e Web Workers exigem necessidade medida.
- **NFR-004 (Desempenho)**: DEVE haver medição reproduzível com a Fixture F e com um projeto no limite
  máximo, registrando ambiente e método. Nenhum desempenho DEVE ser prometido sem ela.
- **NFR-005 (Manutenibilidade)**: Sem abstrações ou biblioteca matemática genérica além do necessário.

### Restrições Tecnológicas Impostas

| Área          | Restrição                                                                                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Linguagem     | TypeScript em modo `strict`, sem `any`                                                                                                                   |
| Localização   | `packages/geometry` (proposta da solicitação e direção da Constitution)                                                                                  |
| Validação     | Zod permitido nas fronteiras de entrada e serialização, fora das regras matemáticas                                                                      |
| Testes        | Vitest, já adotado                                                                                                                                       |
| Configuração  | `@repo/config`                                                                                                                                           |
| **Proibidos** | React, Next.js, Three.js, React Three Fiber, Drei, Zustand, NestJS, APIs do navegador, bancos de dados, sistema de arquivos e provedores de IA no pacote |

### Decisões Delegadas ao Planejamento

Todas devem ser decididas em `/speckit-plan`. A coluna da direita é obrigatória para qualquer escolha.

| #    | Decisão                                                                                                                                                                                                | O que a escolha precisa garantir                                                                                                                                                                                                                                  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-01 | Eixos, origem, elevação, ângulos, sentido de rotação e orientação de polígonos                                                                                                                         | Independência da engine gráfica e transformação para Three.js documentada, sem espelhar a planta                                                                                                                                                                  |
| D-02 | Unidade interna (metros, milímetros ou outra) e se os valores são inteiros ou fracionários                                                                                                             | Conversões dentro do NFR-001. Paredes diagonais e divisões geram valores não inteiros, o que pesa contra arredondar resultados intermediários                                                                                                                     |
| D-03 | Valor de cada tolerância: coordenadas, comprimentos, coincidência, interseção, colinearidade, fechamento, áreas, aberturas e divergência de cotas                                                      | FR-020 a FR-023, EC-04 a EC-09. Resultado estável em toda a faixa de coordenadas. Justificar ou contestar com fundamento o valor inicial de 1 cm das cotas (FR-024), inclusive no limite exato (EC-60). Nenhum valor herdado do NFR-001 sem justificativa própria |
| D-04 | O que o segmento de referência representa: eixo, face interna, face externa ou outra                                                                                                                   | Fixture A com medidas internas exatas, uma só parede compartilhada e espessuras diferentes                                                                                                                                                                        |
| D-05 | Representação das junções em L, T e cruz, divisão ou não das paredes no encontro, e ângulo mínimo                                                                                                      | Encontro contado uma vez, comprimento efetivo correto por face e identidade preservada                                                                                                                                                                            |
| D-06 | Como o limite do ambiente se liga às paredes e aos limites virtuais, como as extremidades de um limite virtual são posicionadas, e como paredes divisórias e suas extremidades livres entram no limite | Nenhuma divergência silenciosa entre limite e paredes. Uma parede que atende vários ambientes do mesmo lado. Área dos ambientes integrados sem lacuna nem sobreposição no limite virtual                                                                          |
| D-07 | Origem da posição da abertura (extremidade, centro ou borda), relação com as faces e regra para o toque na extremidade                                                                                 | EC-14, EC-25 e EC-26, e US-005, cenário 6                                                                                                                                                                                                                         |
| D-08 | Forma do rascunho e de sua marca, em relação ao schema do projeto. Granularidade da confirmação das posições das paredes                                                                               | FR-090 a FR-095 e FR-106 a FR-108, com a solução mais simples. Nunca apresentar como confirmado algo que não foi                                                                                                                                                  |
| D-09 | Valores dos limites de dimensão e complexidade                                                                                                                                                         | Comportar com folga uma residência de um pavimento, com base em evidência                                                                                                                                                                                         |
| D-10 | Uso de biblioteca geométrica externa ou implementação própria, por operação                                                                                                                            | SEC-010. Não reimplementar algoritmo complexo só para evitar dependência                                                                                                                                                                                          |
| D-11 | Forma de expor a interface pública e as fixtures, necessidade de build e verificação automática de ciclos e de imports proibidos                                                                       | FR-001, FR-131, FR-152 e C-3                                                                                                                                                                                                                                      |
| D-12 | Como uma cota aponta para suas referências, quais tipos além do mínimo do FR-096 são necessários, e como as referências sobrevivem à inversão do sentido da parede                                     | FR-096 a FR-099, EC-14 e EC-43 a EC-48. Nenhuma cota para medida que já seja dado de entrada, como a espessura, para não criar duas fontes de verdade                                                                                                             |

### Organização da Entrega

- **FR-170**: A SPEC-002 DEVE ser uma só, entregue em três pull requests incrementais. A divisão das tarefas
  DEVE respeitar as dependências técnicas do plano.

| PR                                 | Escopo                                                                                                                       |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 1 — Mathematical Foundation        | Unidades, primitivas, coordenadas, precisão e relações geométricas                                                           |
| 2 — Residential Geometry           | Paredes, faces, junções, ambientes, aberturas, limites virtuais, medidas calculadas e validações geométricas                 |
| 3 — Project Integrity & Validation | Cotas, confirmação de medidas, rascunhos, serialização, Fixture F, desempenho, documentação consolidada e convergência final |

- **FR-171**: Cada pull request DEVE ter escopo delimitado, critérios de aceitação verificáveis, testes próprios,
  testes anteriores preservados, controles de segurança pertinentes, decisões documentadas, evidências reais e CI
  verde antes do merge. Segurança, qualidade e documentação NÃO DEVEM ser adiadas para o terceiro.
- **FR-172**: A SPEC-003 só DEVE começar depois da conclusão e da aprovação formal da SPEC-002.

### Conformidade com a Constitution e Inconsistências Identificadas

- **C-1 — ADR da unidade canônica.** Esta é a primeira spec com medidas de domínio, e por isso a ADR é
  obrigatória (Princípio III). Nenhum código pode assumir uma unidade antes dela.
- **C-2 — Origem das medidas.** A Constitution (Princípio IV) lista em uma só escala: identificada, inferida
  pela IA, fornecida, confirmada pelo usuário e desconhecida. A solicitação separa origem e confirmação. As
  duas são compatíveis, porque todo item da lista continua representável: "confirmada pelo usuário" vira
  estado, e "desconhecida", ausência de valor. Não é preciso emendar a Constitution.
- **C-3 — Interface pública × convenção de imports.** `docs/architecture.md` proíbe arquivos `index.ts` que
  só reexportam módulos, e a solicitação pede uma interface pública explícita. O plano deve conciliar as duas
  ou registrar a exceção para pacotes (D-11).
- **C-4 — Ordem da validação.** A solicitação lista a validação geométrica antes da referencial, mas a
  geometria de um ambiente depende de paredes existentes. Os cinco níveis foram mantidos, com a referencial
  antes (FR-101).
- **C-5 — Zod no navegador.** A CSP exige Zod sem geração de código, e hoje quem configura isso é a feature
  de diagnóstico, que é temporária. O pacote não pode depender dela (SEC-005).
- **C-6 — Cota declarada × fonte única de verdade.** A cota guarda um valor que a geometria também permite
  calcular. Não há conflito com o Princípio II: ela registra o que foi medido ou lido, não substitui a geometria
  e não alimenta nenhum cálculo. Atende ao Princípio III, que manda preservar dimensões confirmadas.
- **C-7 — Template sem seção de segurança.** Tratado em "Security & Privacy Requirements", como manda a
  Constitution.

### Impedimentos e Pendências Herdadas

Situação conferida em 2026-12-12, na `main` (`27a30aa`): CI aprovada, proteção da branch com os três jobs
obrigatórios, 84 de 84 tarefas da SPEC-001 concluídas, nenhum pull request ou issue aberto e nenhuma
vulnerabilidade conhecida. **Nenhum impedimento real** foi encontrado para planejar ou implementar esta spec.

Continuam **abertas** na SPEC-001, e esta spec não as dá por concluídas:

| Pendência                                                    | Situação                                                                                                          | Efeito aqui                              |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| SC-001: uma pessoa de fora seguir o README em até 15 minutos | **Sem comprovação.** O responsável pelo produto aceitou prosseguir com ela aberta, o que não equivale a aprovação | Não bloqueia                             |
| Edge                                                         | Nunca conferido                                                                                                   | Nenhum: esta spec não altera a interface |
| Botão de restaurar no Safari                                 | Não reconferido depois da correção da câmera (T083)                                                               | Nenhum, pelo mesmo motivo                |
| `/speckit-converge` após a Fase 12                           | Não executado de novo                                                                                             | Nenhum. A correção tem teste próprio     |

Antes da implementação são obrigatórios: aprovar o plano com as ADRs e executar `/speckit-analyze`.

### Fora do Escopo

- **Geometria**: paredes curvas ou inclinadas, múltiplos pavimentos, escadas, telhados, mezaninos, terrenos
  inclinados, aberturas curvas, nichos que não atravessam a parede, ambientes com vazios internos (inclusive
  por parede ou pilar isolado) e limites
  virtuais entre um ambiente e o exterior.
- **Cálculos adiados**: área ocupada por paredes, área externa, contorno externo e união de polígonos.
- **Ajuste de medidas**: solucionador de restrições, ajuste automático de paredes e correção interativa de
  divergências.
- **Visualização e edição**: renderização, meshes, extrusão, editores 2D e 3D, desenho, seleção, movimentação,
  undo/redo, câmera, animação de portas e janelas, folhas e esquadrias.
- **Decoração e objetos**: materiais, texturas, pintura, pisos, móveis, eletrodomésticos, cortinas, persianas,
  catálogos, GLTF/GLB, colisão, validação de instalação e simulação física.
- **Custos**: quantidades de materiais, preços e orçamentos.
- **Importação e IA**: upload de plantas, OpenCV e IA.
- **Infraestrutura**: NestJS, PostgreSQL, Redis, BullMQ, S3, MinIO, IndexedDB, autenticação, pagamentos e
  infraestrutura de produção.

### Key Entities

- **Projeto**: a residência como dado estruturado. Contém identificador, nome, versão do schema, unidade e as
  coleções de paredes, ambientes, aberturas, limites virtuais e cotas de um pavimento.
- **Parede**: elemento reto com segmento de referência, espessura e altura. Tem duas faces, delimita zero ou
  mais ambientes e recebe zero ou mais aberturas.
- **Face, trecho de face e extremidade livre**: superfícies verticais de uma parede voltadas para um ambiente ou
  para o exterior. São derivadas, não armazenadas.
- **Junção**: encontro válido entre paredes, em L, T ou cruz.
- **Ambiente**: espaço nomeado, com limite formado por paredes e limites virtuais, do qual derivam perímetro
  interno e área útil.
- **Limite virtual**: divisa sem existência física entre dois ambientes integrados.
- **Abertura**: vão retangular, do tipo porta, janela ou passagem, pertencente a uma única parede.
- **Medida**: valor dimensional com unidade, origem e estado de confirmação, ou desconhecida e sem valor.
- **Cota**: comprimento declarado entre referências geométricas, com unidade, origem e confirmação. Sua medida
  calculada e sua divergência são derivadas.
- **Rascunho**: documento serializável com as mesmas coleções do projeto, que aceita dados incompletos ou
  inconsistentes e não pode ser usado como projeto válido.
- **Erro de validação**: inconsistência com código, categoria, entidade, campo e dados para correção.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: O Geometry Core e 100% de seus testes funcionam sem nenhuma das tecnologias proibidas, e uma
  verificação automática falha se uma delas for introduzida.
- **SC-002**: 100% dos valores esperados das fixtures válidas (A a F e H a K) são obtidos dentro do NFR-001.
- **SC-003**: 100% dos casos da Fixture G são rejeitados com o código e a categoria esperados, e nenhum
  projeto válido é rejeitado.
- **SC-004**: Converter entre milímetros, centímetros e metros e voltar preserva o valor na precisão
  documentada, em toda a faixa de dimensões aceita.
- **SC-005**: Na Fixture B e na Fixture F, cada parede física aparece exatamente uma vez.
- **SC-006**: Áreas úteis, perímetros e superfícies conferem com os cálculos manuais, e a soma dos trechos de
  face, das extremidades livres e dos limites virtuais de cada ambiente é igual ao seu perímetro interno.
- **SC-007**: 100% das aberturas válidas são aceitas e 100% das inválidas rejeitadas, incluindo os casos EC-23
  a EC-27.
- **SC-008**: As fixtures válidas são equivalentes às originais depois de serializadas e reconstruídas, com
  todas as medidas iguais.
- **SC-009**: Para cada limite definido, uma entrada no limite é aceita e uma logo acima é rejeitada com erro
  estruturado, sem travar nem encerrar o processo.
- **SC-010**: A residência de referência, com os cinco ambientes e todos os elementos do FR-131, passa em todas as
  validações e tem a tabela de medidas publicada.
- **SC-011**: 100% dos testes do Geometry Core passam, com registro da execução, e todos os casos EC-01 a
  EC-62 têm teste.
- **SC-012**: 100% das verificações da SPEC-001 continuam aprovadas, sem mudança na página de diagnóstico.
- **SC-013**: Formatação, lint, tipos, testes, build e os três jobs da CI passam sem avisos.
- **SC-014**: As decisões D-01 a D-06, D-12 e o versionamento do schema estão em ADRs aceitas antes do código que
  depende delas.
- **SC-015**: Há medição de desempenho repetível para a Fixture F e para um projeto no limite máximo, com
  ambiente, método e resultado registrados.
- **SC-016**: Nenhum item de "Fora do Escopo" está presente na entrega.
- **SC-017**: Na Fixture H, os dois ambientes têm as áreas e os perímetros esperados, o limite virtual gera zero
  superfícies, e 100% dos casos EC-36 a EC-42 têm o comportamento definido. Nenhum limite virtual é criado sem
  declaração.
- **SC-018**: Na Fixture I, 100% das divergências são identificadas com os valores esperados, a geometria
  permanece válida e inalterada, e nenhum valor derivado aparece nos dados serializados. Só a distância com cota
  correspondente é considerada confirmada.
- **SC-019**: A Fixture L é salva e lida com 100% das entidades e valores preservados, e em nenhum caso um
  rascunho é aceito como projeto válido sem validação.
- **SC-020**: Na Fixture J, área, perímetro e superfícies têm os valores esperados, e 100% dos casos com parede ou
  pilar isolado dentro de um ambiente são informados como não suportados.
- **SC-021**: Na Fixture K, as áreas têm os valores esperados, e nenhuma passagem é contada como porta em
  consulta, erro ou dado serializado.
- **SC-022**: Cada um dos três pull requests é integrado com CI verde, testes próprios, testes anteriores
  aprovados e evidência registrada, e a SPEC-003 não começa antes da aprovação formal desta spec.

## Assumptions

- Uma abertura atravessa toda a parede. Nichos ficam fora.
- A área útil vai de face a face das paredes, sem descontar revestimento, rodapé ou móveis, e não inclui a
  espessura das paredes nos vãos de portas e passagens.
- A altura é da parede. O ambiente não tem altura própria, e forro ou rebaixo não são representados.
- Paredes isoladas fora de ambientes e construções separadas no mesmo projeto são válidas.
- As medidas das Fixtures B, C e D foram escolhidas nesta spec e aprovadas pelo responsável. As das Fixtures H a
  K foram acrescentadas para cobrir limites virtuais, cotas, divisórias e passagens. Todas têm a memória de cálculo em FR-130.
- Um limite virtual sempre separa dois ambientes. Uma varanda aberta para o exterior, sem parede, não é
  representável como ambiente nesta etapa.
- A confirmação de uma cota vale só para ela. Comprovar que um conjunto de cotas confirma toda a geometria
  exigiria analisar restrições, o que está fora do escopo.
- O idioma das descrições segue a convenção do projeto: código em inglês e textos em português. Os
  consumidores traduzem pelo código do erro.
- A revisão segue o modelo da SPEC-001: auto-revisão assistida e CI obrigatória.
- A SPEC-003 usará a Fixture F, e a SPEC-007, as áreas de superfície.
