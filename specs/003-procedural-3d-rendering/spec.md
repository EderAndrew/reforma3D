# Feature Specification: SPEC-003 — Procedural 3D Rendering

**Feature Branch**: `003-procedural-3d-rendering`

**Created**: 2026-12-13

**Status**: Aprovada e concluída em 2026-12-13

**Input**: User description: "SPEC-003 — Procedural 3D Rendering: camada de renderização tridimensional procedural que transforma projetos residenciais geometricamente válidos, vindos do Geometry Core, em ambientes 3D compreensíveis, dimensionalmente fiéis e eficientes, sem modelos externos, IA ou serviços remotos, com a casa de referência visualizável por inteiro em um navegador." (descrição completa, seções 1–50, fornecida via `/speckit-specify`)

> **Natureza desta especificação.** A spec define o que a pessoa vê e o que a visualização precisa garantir. As
> tecnologias são restrições impostas pela Constitution e pela solicitação, isoladas em "Restrições Tecnológicas
> Impostas". O como fica em "Decisões Delegadas ao Planejamento". O que dependia do responsável pelo produto
> está em "Pontos para o Clarify", já com as decisões confirmadas.
>
> **Atores.** _Usuário_ (pessoa sem formação técnica que visualiza a casa), _Desenvolvedor_ (evolui o projeto e
> consome a camada gráfica) e _Responsável pelo produto_ (aprova escopo, riscos e decisões).

## Clarifications

### Session 2026-12-13

- Q: Como reduzir as obstruções das paredes? → A: Ocultando automaticamente as paredes externas entre a câmera e a casa. A ocultação acompanha a
  câmera, preserva as paredes internas e as externas do lado oposto, leva junto os elementos gráficos da parede, não oscila e pode ser
  desativada. Não vale na visão interna. Não há rebaixamento de paredes nesta spec.
- Q: O que mostrar em portas e janelas, além do vão? → A: Moldura simples nas duas, e vidro translúcido na janela. Porta sem folha. Passagem sem
  esquadria. São representações esquemáticas: não mudam dimensões nem áreas e não sugerem sentido de abertura.
- Q: Como funciona a visão interna? → A: Um ponto de observação por ambiente, sempre o mesmo, dentro da área útil e fora de paredes e
  divisórias, com giro horizontal, inclinação limitada e escolha do ambiente por lista, também pelo teclado. O centroide não é presumido
  válido. Sem ponto válido, há uma mensagem.
- Q: O Geometry Core pode ser estendido? → A: O plano deve avaliar extensões mínimas da interface pública para contornos físicos, junções e
  superfícies expostas. Nenhuma mudança sem justificativa técnica, aprovação explícita e testes de regressão.
- Q: O que aparece no chão sob portas e passagens? → A: Uma superfície de transição derivada, a avaliar no plano, sem alterar as áreas úteis.
- Q: As cinco fixtures adicionais são aceitas? → A: Sim.
- Q: O que acontece com a página de diagnóstico? → A: É preservada, e seu tratamento de falhas gráficas vira componente reutilizável.
- Q: Como organizar a entrega? → A: Em pull requests incrementais, com paredes, junções e aberturas planejadas em conjunto. Inicialmente quatro, depois
  cinco (sessão seguinte).
- Q: As suposições P-05 a P-10, P-12 e P-13 são aceitas? → A: Sim, as oito, como estão em "Pontos para o Clarify".

### Session 2026-12-13 (revisão das decisões)

- Q: Para que serve `/visualizacao`? → A: É o embrião da interface do produto. Visualização, controles, câmera, escolha de ambiente, avisos de medidas e
  tratamento de falhas são preparados para reuso. A região de verificação e a carga fixa da Fixture F são temporárias e isoladas. Nada da SPEC-004 é
  antecipado.
- Q: Aceitar que a lavanderia e o banheiro apareçam pouco ao abrir? → A: Sim. Ângulo inicial de 55°, sem ajuste automático por projeto. Na Fixture F,
  15% do piso da lavanderia e 48% do banheiro ficam visíveis ao abrir, registrados como limitação conhecida. Girar, a vista superior e a visão interna
  são as alternativas.
- Q: Qual a folga mínima do ponto de observação? → A: 300 mm. É uma restrição de câmera, e não de circulação, acessibilidade ou colisão. Um ambiente
  sem ponto válido continua na lista, com a visão interna indisponível e explicação acessível, e isso não é erro geométrico.
- Q: Aceitar o corte diagonal no canto de uma parede vizinha à oculta? → A: Sim, conforme a ADR-0008, sem versões alternativas dos cantos. A ocultação
  muda só a visibilidade, e a marca no chão é só visual.
- Q: Calcular fora da thread principal? → A: Não por enquanto. O processamento continua síncrono, sem Web Workers preventivos. A etapa 003.5 tem um
  ponto de verificação obrigatório de desempenho, e uma meta não atingida volta ao responsável antes de prosseguir.
- Q: Separar a extensão do Geometry Core? → A: Sim. São cinco pull requests. O PR 0 traz só a extensão, com Definition of Done própria, e é integrado
  antes dos demais. A extensão continua no escopo da SPEC-003.

## Vocabulário

Os termos do [Vocabulário da SPEC-002](../002-geometry-core/spec.md#vocabulário) continuam valendo. Aqui se acrescentam:

| Termo                    | Significado                                                                                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Renderer                 | A camada gráfica desta spec. Deriva tudo do Geometry Core e não guarda medidas próprias                                                                                   |
| Representação gráfica    | O que é desenhado: superfícies, cores, luz. Pode ser descartada e refeita a partir do projeto                                                                             |
| Vão                      | O espaço vazio que uma abertura deixa na parede                                                                                                                           |
| Superfície do vão        | Cada face interna do vão: as duas laterais, a de cima e, em janelas, a de baixo. Tem a espessura da parede                                                                |
| Topo                     | Superfície superior de uma parede                                                                                                                                         |
| Soleira                  | Superfície de transição no chão, sob uma porta ou passagem, com a espessura da parede. Não pertence à área útil de nenhum ambiente                                        |
| Moldura                  | Contorno esquemático dentro do vão de uma porta ou janela. Só gráfico: não muda o vão                                                                                     |
| Parede externa           | Parede com um lado voltado para o exterior e o outro para um espaço fechado, declarado ou não como ambiente. Uma parede que também separa dois ambientes é interna (P-13) |
| Ponto de observação      | Posição fixa, dentro de um ambiente, de onde parte a visão interna                                                                                                        |
| Visão 3D                 | Modo oblíquo, visto de fora e de cima, com rotação. Só se chama "isométrica" se a projeção for de fato isométrica                                                         |
| Vista superior           | Modo visto de cima, sem perspectiva e com orientação fixa                                                                                                                 |
| Visão interna            | Modo visto de dentro de um ambiente, na altura dos olhos                                                                                                                  |
| Estado de visualização   | Modo, câmera, ocultação das paredes e preferências gráficas. Nunca faz parte do projeto                                                                                   |
| Projeto não apresentável | Entrada que não passou pela validação completa: inválida, incompleta, não suportada ou rascunho                                                                           |

## User Scenarios & Testing _(mandatory)_

A prioridade indica a ordem de valor. **Todas as histórias são necessárias para concluir a spec**.

| Prioridade | Histórias                                              | Motivo                                                                                          |
| ---------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| P1         | US-001, US-002, US-003, US-004, US-008, US-009, US-010 | Sem elas não há uma casa fiel na tela, ou a tela engana quem a vê                               |
| P2         | US-005, US-006, US-007, US-011                         | Ampliam a compreensão de uma casa que já aparece corretamente                                   |
| P3         | US-012                                                 | O valor aparece na SPEC-004. As fronteiras que ela exige são respeitadas desde a primeira etapa |

Dependências: a US-001 só precisa da estrutura mínima. US-002, US-003 e US-004 são independentes entre si nas
fixtures A a E, H, J e K. A US-010 reúne as quatro. US-005 a US-007 dependem da US-001.

### User Story 1 — Visualizar uma residência válida (Priority: P1) · US-001

Como usuário, quero visualizar uma residência tridimensional gerada a partir de seus dados geométricos, para
compreender a distribuição dos ambientes.

**Why this priority**: é a razão de existir da spec e o primeiro uso real do Geometry Core.

**Independent Test**: abrir a Fixture A e conferir, pelos dados gerados e por imagem real, um ambiente de 4,00 × 5,00 m
internos, com 2,70 m de altura, inteiro no enquadramento.

**Acceptance Scenarios**:

1. **Given** um projeto válido, **When** a visualização abre, **Then** a casa aparece com todos os pisos e paredes,
   exceto as paredes ocultadas pelo FR-120, sem ação da pessoa e sem rede externa.
2. **Given** projetos de tamanhos diferentes, de um cômodo a um no limite aceito, **When** cada um é aberto, **Then**
   todos ficam inteiros no enquadramento inicial, sem cortes.
3. **Given** o mesmo projeto aberto duas vezes, **When** as representações são comparadas, **Then** são iguais.
4. **Given** um projeto visualizado, **When** seus dados são comparados com os de antes, **Then** não mudaram.
5. **Given** a visualização aberta, **When** a pessoa lê a página sem olhar a cena, **Then** encontra nome, quantidade
   de ambientes, área útil total e situação das medidas.

---

### User Story 2 — Visualizar paredes e junções (Priority: P1) · US-002

Como usuário, quero que as paredes respeitem suas dimensões e conexões, para que a residência represente corretamente
a geometria disponível.

**Why this priority**: precisão é um pilar do produto. Uma parede fora da medida engana quem decide por ela.

**Independent Test**: gerar a representação das Fixtures B, D e J e de um caso com junção em cruz e alturas diferentes,
e comparar posições, comprimentos e superfícies com os do Geometry Core.

**Acceptance Scenarios**:

1. **Given** paredes de comprimentos, espessuras, alturas e ângulos diferentes, **When** são geradas, **Then** cada
   dimensão confere com a do Geometry Core dentro do NFR-001.
2. **Given** a Fixture B, **When** é gerada, **Then** a parede compartilhada existe uma única vez.
3. **Given** junções em L, T, cruz e diagonal, com espessuras iguais ou diferentes, **When** são geradas, **Then** não há
   fresta, volume sobreposto nem superfícies duplicadas no mesmo lugar.
4. **Given** uma parede alta que encosta em uma mais baixa, **When** é gerada, **Then** a parte que sobra acima do
   contato aparece fechada, e não como um buraco.
5. **Given** a Fixture J, **When** é gerada, **Then** a divisória mostra as duas faces e a extremidade livre, com 2,00 m de
   avanço e 0,10 m de espessura.
6. **Given** um pilar representado como parede curta ligada a outra, **When** é gerado, **Then** usa o mesmo mecanismo
   das paredes.

---

### User Story 3 — Visualizar pisos e ambientes (Priority: P1) · US-003

Como usuário, quero distinguir os ambientes e seus limites, inclusive quando não houver paredes físicas entre eles.

**Why this priority**: as pessoas pensam a casa por ambientes, e sala e cozinha integradas são comuns.

**Independent Test**: gerar os pisos das Fixtures A, C, D, H e J e comparar contorno e área com os valores feitos à mão.

**Acceptance Scenarios**:

1. **Given** a Fixture C, em L, **When** o piso é gerado, **Then** cobre 16,00 m² e deixa vazio o canto recortado.
2. **Given** a Fixture D, com diagonal, **When** o piso é gerado, **Then** cobre 24,00 m² e segue a diagonal.
3. **Given** a Fixture J, **When** o piso é gerado, **Then** cobre 19,80 m², sem passar por baixo da divisória.
4. **Given** a Fixture H, **When** é gerada, **Then** sala e cozinha têm pisos distintos e encostados, sem parede, degrau ou
   objeto vertical entre eles.
5. **Given** qualquer projeto com mais de um ambiente, **When** os pisos são comparados, **Then** nenhum se sobrepõe a outro.
6. **Given** ambientes vizinhos, **When** a pessoa procura saber qual é qual, **Then** consegue sem depender só da cor.

---

### User Story 4 — Visualizar aberturas (Priority: P1) · US-004

Como usuário, quero visualizar portas, janelas e passagens como aberturas reais nas paredes.

**Why this priority**: sem vãos, a casa parece fechada, e a ligação entre os ambientes não é compreendida.

**Independent Test**: gerar as Fixtures E e K e conferir que uma linha reta atravessa cada vão sem tocar superfície
nenhuma e toca a parede logo ao lado dele.

**Acceptance Scenarios**:

1. **Given** a Fixture E, **When** é gerada, **Then** a porta de 0,80 × 2,10 m e a janela de 1,20 × 1,00 m são vãos reais, na
   posição e na elevação do projeto.
2. **Given** um vão, **When** é observado em diagonal, **Then** a espessura da parede aparece em suas superfícies internas.
3. **Given** a Fixture K, **When** é gerada, **Then** a passagem é um vão livre até o piso,
   sem moldura, e não é apresentada como porta.
4. **Given** duas aberturas na mesma faixa horizontal e em alturas diferentes, **When** são geradas, **Then** as duas aparecem,
   com parede entre elas.
5. **Given** uma passagem com a altura total da parede, **When** é gerada, **Then** não sobra faixa de parede acima dela.
6. **Given** uma abertura que toca a extremidade da parede, outra abertura, a base ou o topo, **When** é gerada, **Then** não aparece lâmina de parede sem espessura.
7. **Given** uma porta e uma janela, **When** são observadas, **Then** as duas têm moldura, só a janela tem vidro translúcido, através do qual
   se vê o outro lado, e a porta não tem folha nem indicação de sentido de abertura.
8. **Given** as molduras e os vidros, **When** as dimensões dos vãos e as áreas são consultadas, **Then** são as mesmas do Geometry Core.

---

### User Story 5 — Visualizar diferentes perspectivas (Priority: P2) · US-005

Como usuário, quero alternar entre os modos de visualização disponíveis, para compreender a residência por diferentes
ângulos.

**Why this priority**: cada modo responde a uma pergunta diferente, mas a visão 3D já entrega valor sozinha.

**Independent Test**: com a casa de referência, passar pelos três modos só pelo teclado e conferir modo anunciado,
enquadramento e proporção.

**Acceptance Scenarios**:

1. **Given** a visualização aberta, **When** nenhum modo foi escolhido, **Then** o modo é a visão 3D.
2. **Given** a vista superior, **When** é aberta, **Then** a planta aparece sem perspectiva, com X para a direita e Y para
   cima, como no projeto, e duas paredes de mesmo comprimento têm o mesmo tamanho na tela.
3. **Given** a vista superior, **When** é observada, **Then** paredes, vãos e ambientes integrados são distinguíveis.
4. **Given** a visão interna, **When** um ambiente é escolhido, **Then** a câmera fica dentro dele, na altura dos olhos e fora
   das paredes, inclusive em ambientes em L ou com divisória. Abrir de novo leva ao mesmo ponto.
5. **Given** a visão interna, **When** a pessoa usa o ponteiro ou o teclado, **Then** gira na horizontal em volta completa e inclina o olhar
   dentro de um limite, sem sair do ponto.
6. **Given** um ambiente sem ponto de observação válido, **When** é escolhido, **Then** uma mensagem explica que ele não pode ser visto por
   dentro, e os outros ambientes e modos continuam disponíveis.
7. **Given** qualquer troca de modo, **When** ela termina, **Then** o modo atual está indicado em texto, e o projeto não mudou.

---

### User Story 6 — Controlar a câmera (Priority: P2) · US-006

Como usuário, quero aproximar, afastar, rotacionar e restaurar a visualização.

**Why this priority**: explorar a casa exige controle, mas o enquadramento automático já mostra o essencial.

**Independent Test**: em cada modo, usar os movimentos que ele permite por ponteiro e por controles convencionais, restaurar e comparar os
parâmetros da câmera com os iniciais.

**Acceptance Scenarios**:

1. **Given** a visão 3D, **When** a pessoa arrasta, usa a roda ou o gesto de pinça, **Then** a câmera gira em torno da casa e
   se aproxima ou afasta dentro de limites que nunca a perdem de vista.
2. **Given** somente um teclado, **When** a pessoa usa os controles convencionais, **Then** consegue girar, aproximar, afastar,
   trocar de modo e restaurar.
3. **Given** a câmera alterada, **When** a pessoa restaura, **Then** posição, alvo, aproximação, orientação e limites voltam ao
   enquadramento inicial do modo atual.
4. **Given** uma troca de modo, **When** a pessoa restaura em seguida, **Then** o enquadramento é o do modo novo, e não o do
   anterior.
5. **Given** a câmera em movimento, **When** a interface convencional é observada, **Then** ela não é redesenhada a cada quadro.

---

### User Story 7 — Visualizar ambientes internos (Priority: P2) · US-007

Como usuário, quero reduzir obstruções visuais provocadas pelas paredes, sem alterar a geometria do projeto.

**Why this priority**: com paredes de 2,70 m, a visão oblíqua esconde parte dos ambientes.

**Independent Test**: com a casa de referência, dar uma volta completa com a câmera, conferir quais paredes somem em cada lado, desativar a
ocultação e comparar o projeto, as medidas e a representação com os de antes.

**Acceptance Scenarios**:

1. **Given** a casa de referência na visão 3D, **When** ela é aberta, **Then** as paredes externas entre a câmera e a casa estão ocultas, e ao
   menos parte do piso de cada um dos cinco ambientes fica visível.
2. **Given** a ocultação ativa, **When** a câmera gira em volta da casa, **Then** as paredes ocultas acompanham a posição dela, e as internas e as
   externas do lado oposto nunca somem.
3. **Given** uma parede oculta com porta ou janela, **When** a cena é observada, **Then** moldura, vidro e sombra dela também não aparecem.
4. **Given** a câmera perto da posição em que uma parede some, **When** faz pequenos movimentos de ida e volta, **Then** a parede não pisca.
5. **Given** a ocultação ativa, **When** a pessoa a desativa, **Then** todas as paredes aparecem e continuam visíveis com a câmera em qualquer
   posição.
6. **Given** paredes ocultas, **When** a pessoa consulta área, medidas e quantidade de paredes, **Then** nada mudou.
7. **Given** paredes ocultas, **When** a cena é observada, **Then** o lugar delas na planta continua perceptível, e as vizinhas não mostram
   buracos onde as encontravam.
8. **Given** a visão interna, **When** é aberta, **Then** todas as paredes estão visíveis, e a escolha da pessoa volta a valer na visão 3D.

---

### User Story 8 — Compreender a confiabilidade dimensional (Priority: P1) · US-008

Como usuário, quero identificar quando a residência possui medidas não confirmadas ou inconsistências dimensionais.

**Why this priority**: a Constitution proíbe apresentar medidas inferidas como confirmadas. Uma imagem convincente torna o
engano mais fácil.

**Independent Test**: abrir a Fixture F, a Fixture I e um projeto com medidas não confirmadas e comparar os avisos.

**Acceptance Scenarios**:

1. **Given** a Fixture F, com todas as medidas confirmadas, **When** é aberta, **Then** a página informa isso e não há aviso.
2. **Given** um projeto válido com medidas não confirmadas, **When** é aberto, **Then** é desenhado por inteiro, com aviso em
   texto, e a área útil não aparece como confirmada.
3. **Given** a Fixture I, com uma cota de 5,05 m sobre 5,00 m, **When** é aberta, **Then** é desenhada com 5,00 m, e o aviso traz
   a medida declarada, a calculada e a diferença de 0,05 m.
4. **Given** um projeto com cotas confirmadas em conflito entre si, **When** é aberto, **Then** é desenhado, e o conflito é
   informado.
5. **Given** qualquer aviso dimensional, **When** é lido, **Then** não chama o projeto de inválido nem altera o desenho.

---

### User Story 9 — Receber feedback de falhas (Priority: P1) · US-009

Como usuário, quero receber informações compreensíveis quando a residência não puder ser renderizada.

**Why this priority**: entradas inválidas e dispositivos sem 3D vão existir. Uma tela em branco ou uma casa errada são piores
que uma mensagem.

**Independent Test**: abrir cada projeto inválido da Fixture G, a Fixture L e um navegador sem suporte gráfico, e conferir mensagem, ausência
de desenho e página utilizável.

**Acceptance Scenarios**:

1. **Given** um projeto inválido, **When** é aberto, **Then** nenhuma casa é desenhada, e a mensagem diz que o projeto tem
   problemas e quais, em linguagem comum.
2. **Given** um projeto com geometria não suportada, **When** é aberto, **Then** a mensagem diz que o recurso ainda não é
   suportado, e não que a pessoa errou.
3. **Given** um rascunho, mesmo sem erros, **When** é aberto, **Then** é informado que se trata de um rascunho e que ele precisa ser
   validado. Nada é desenhado, corrigido ou descartado.
4. **Given** um navegador sem suporte gráfico, **When** a página abre, **Then** as informações em texto e os avisos continuam
   disponíveis no lugar da cena.
5. **Given** uma falha ao gerar ou desenhar a cena, **When** ela ocorre, **Then** fica contida na região da cena, com opção de tentar
   de novo e sem detalhe interno.
6. **Given** uma casa na tela, **When** um projeto não apresentável é aberto em seguida, **Then** a casa anterior não permanece como se
   fosse a nova.

---

### User Story 10 — Visualizar a residência de referência (Priority: P1) · US-010

Como desenvolvedor, quero utilizar a Fixture F para validar a integração completa entre o Geometry Core e o renderer.

**Why this priority**: é a prova de que paredes, pisos, limites virtuais e aberturas funcionam juntos em uma casa inteira.

**Independent Test**: gerar a Fixture F a partir do contrato público e comparar com a
[tabela feita à mão](../002-geometry-core/contracts/fixtures.md).

**Acceptance Scenarios**:

1. **Given** a Fixture F, **When** é gerada, **Then** contém as 8 paredes, os 5 pisos, as 4 portas, as 4 janelas e a passagem, e nenhum
   objeto para o limite virtual.
2. **Given** a Fixture F, **When** os pisos são somados, **Then** o total é 59,62 m², com cada ambiente igual ao da tabela.
3. **Given** a Fixture F, **When** suas dimensões externas são medidas, **Then** são 10,30 × 6,40 × 2,70 m.
4. **Given** a Fixture F, **When** a área desenhada de cada face e extremidade livre é medida, **Then** é igual à líquida informada pelo
   Geometry Core.
5. **Given** o código da cena, **When** é revisado, **Then** nenhuma medida da casa está escrita nele.

---

### User Story 11 — Preservar a estabilidade da aplicação (Priority: P2) · US-011

Como usuário, quero que a visualização permaneça estável durante operações de câmera, redimensionamento e reconstrução.

**Why this priority**: o uso real alterna projetos, redimensiona e volta à página. Vazamentos só aparecem com o tempo.

**Independent Test**: trocar de projeto, sair e voltar à página dez vezes e comparar os recursos gráficos em uso com os do
primeiro ciclo.

**Acceptance Scenarios**:

1. **Given** dez trocas de projeto ou dez saídas e voltas, **When** os recursos gráficos são contados, **Then** não cresceram.
2. **Given** um arraste em andamento, **When** a janela muda de tamanho, **Then** a cena se ajusta sem distorção e o controle continua
   funcionando.
3. **Given** a perda do contexto gráfico, **When** ele volta, **Then** a mesma casa reaparece. Se não voltar, a alternativa é exibida.
4. **Given** a cena parada por 5 segundos, **When** os quadros são contados, **Then** nenhum novo foi desenhado.

---

### User Story 12 — Consumir o renderer de forma extensível (Priority: P3) · US-012

Como desenvolvedor, quero uma camada gráfica documentada e independente do domínio, para evoluir futuramente o editor
residencial.

**Why this priority**: prepara a SPEC-004, mas não muda o que a pessoa vê agora.

**Independent Test**: seguindo só a documentação, gerar e testar a representação da Fixture A sem navegador nem GPU.

**Acceptance Scenarios**:

1. **Given** um elemento gráfico, **When** sua origem é consultada, **Then** informa parede, lado, ambiente ou abertura, conforme o caso.
2. **Given** a cena refeita para o mesmo projeto, **When** as origens são consultadas de novo, **Then** são as mesmas.
3. **Given** o Geometry Core, **When** suas dependências são verificadas, **Then** nenhuma é gráfica.
4. **Given** uma futura troca de cor de uma face ou de um piso, **When** o desenho atual é avaliado, **Then** é possível sem refazer a
   geometria nem afetar as outras superfícies.

---

### Edge Cases

**Entrada**

| #     | Situação                                                               | Comportamento esperado                                                                                                           |
| ----- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| EC-01 | Projeto válido sem paredes nem ambientes                               | Estado vazio em texto, sem cena quebrada. Não é anunciado como "medidas confirmadas", embora o Geometry Core o classifique assim |
| EC-02 | Projeto válido com paredes e sem ambientes                             | Paredes desenhadas, sem piso. O texto informa zero ambientes                                                                     |
| EC-03 | Projeto geometricamente inválido                                       | Nada é desenhado. Mensagem com os problemas                                                                                      |
| EC-04 | Projeto incompleto, só com medidas desconhecidas                       | Nada é desenhado. A mensagem diz que faltam medidas, distinta da de inválido                                                     |
| EC-05 | Rascunho, com ou sem problemas                                         | Nada é desenhado. Identificado como rascunho                                                                                     |
| EC-06 | Referência inexistente                                                 | Como EC-03                                                                                                                       |
| EC-07 | Parede ou pilar isolado dentro de um ambiente, ou ângulo não suportado | Nada é desenhado. Mensagem de recurso não suportado                                                                              |
| EC-08 | Valor não finito, versão desconhecida ou limite excedido               | Recusado antes de qualquer geração                                                                                               |
| EC-09 | Medidas não confirmadas                                                | Desenho completo, com aviso                                                                                                      |
| EC-10 | Cota divergente, ou cotas em conflito                                  | Desenho pela geometria, com aviso. Nenhuma medida é ajustada                                                                     |
| EC-11 | Espaço fechado que nenhum ambiente declara                             | Paredes desenhadas. Sem piso, porque não há polígono nem nome (P-09)                                                             |

**Geometria**

| #     | Situação                                                     | Comportamento esperado                                                                                   |
| ----- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| EC-12 | Coordenadas negativas                                        | Mesmo resultado da casa equivalente em coordenadas positivas                                             |
| EC-13 | Casa a até 100 m da origem                                   | Mesma forma e mesmo enquadramento da casa na origem, dentro do NFR-001, sem tremor ao girar              |
| EC-14 | Projeto que ocupa toda a faixa aceita, de 200 m              | Enquadrado por inteiro, sem corte pelos limites da câmera                                                |
| EC-15 | Dois conjuntos de paredes distantes entre si                 | Os dois cabem no enquadramento                                                                           |
| EC-16 | Parede de 10 mm de comprimento ou de espessura               | Desenhada com a medida real, sem ser engrossada                                                          |
| EC-17 | Parede diagonal                                              | Comprimento, espessura e vãos medidos ao longo da parede, e não dos eixos                                |
| EC-18 | Espessuras diferentes em L, T ou continuação                 | Encontro fechado. O degrau aparece como extremidade livre da parede mais grossa                          |
| EC-19 | Cruz, e encontro de três ou mais paredes no mesmo ponto      | O miolo comum é desenhado uma vez, sem volume repetido                                                   |
| EC-20 | Alturas ou bases diferentes no mesmo encontro                | As partes expostas acima ou abaixo do contato aparecem fechadas, cada uma com a altura da própria parede |
| EC-21 | Parede com base acima do piso                                | Desenhada na elevação informada. O piso não sobe. Portas dela partem da base da parede                   |
| EC-22 | Duas paredes que só se encostam                              | Sem cintilação na face em comum                                                                          |
| EC-23 | Divisória parcial, inclusive em L                            | Uma extremidade livre no fim. Sem piso sob ela                                                           |
| EC-24 | Limite virtual que termina na ponta de uma divisória         | Pisos encostados ao longo dele, sem objeto vertical                                                      |
| EC-25 | Polígono em L, com muitos vértices ou vértices alinhados     | Piso com a área exata, sem triângulos fora do contorno                                                   |
| EC-26 | Piso que não pode ser gerado a partir de um polígono válido  | Falha da visualização inteira, contida e informada. Nunca uma casa sem um dos pisos, em silêncio         |
| EC-27 | Abertura que toca extremidade, junção, base, topo ou outra   | Vão completo, sem lâmina nem resto de parede. Molduras de vãos encostados não se sobrepõem               |
| EC-28 | Aberturas uma acima da outra                                 | Dois vãos, com parede entre eles quando houver distância                                                 |
| EC-29 | Parede inteira ocupada por uma abertura                      | Só o vão. O topo some onde não há parede                                                                 |
| EC-30 | Abertura diante de um ponto em que um limite virtual encosta | Um só vão, visto dos dois ambientes                                                                      |
| EC-31 | Passagem                                                     | Vão livre até o piso, identificado como passagem, sem moldura                                            |

**Visualização**

| #     | Situação                                                           | Comportamento esperado                                                                           |
| ----- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| EC-32 | Superfícies no mesmo plano, como soleira e piso                    | Sem cintilação em nenhum modo ou distância permitida                                             |
| EC-33 | Viewport muito pequeno, ou de altura zero durante a montagem       | Sem erro. Ao ganhar tamanho, a casa é enquadrada. Os controles continuam utilizáveis             |
| EC-34 | Redimensionamento durante um arraste                               | Proporção preservada e interação concluída normalmente                                           |
| EC-35 | Restaurar logo após trocar de modo ou de projeto                   | Enquadramento inicial do modo e do projeto atuais                                                |
| EC-36 | Visão interna em ambiente em L, estreito ou com divisória          | Ponto dentro da área útil e fora de paredes e divisórias, mesmo quando o centroide cai fora dela |
| EC-37 | Projeto substituído com a ocultação desativada ou na visão interna | O novo abre na configuração inicial. Nenhuma referência ao anterior                              |
| EC-38 | Substituições rápidas e repetidas                                  | Vale a última. Nenhuma mistura de duas casas                                                     |
| EC-39 | Movimento reduzido                                                 | Nenhuma transição de câmera animada                                                              |

**Ambiente gráfico**

| #     | Situação                                                  | Comportamento esperado                                                                    |
| ----- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| EC-40 | Sem suporte gráfico, ou falha ao iniciar                  | Alternativa em texto, com as informações do projeto                                       |
| EC-41 | Perda de contexto                                         | Aviso, recuperação quando possível e alternativa quando não. Modo e ocultação preservados |
| EC-42 | Desmontagem e remontagem                                  | Tudo liberado e refeito, sem ouvintes ou tarefas pendentes                                |
| EC-43 | Descarte com recurso compartilhado ainda em uso           | O recurso continua disponível até o último uso                                            |
| EC-44 | Projeto dentro dos limites, mas pesado para o dispositivo | A interface convencional continua respondendo. Sombras podem ser desligadas               |

**Esquadrias, ocultação e visão interna**

| #     | Situação                                                                       | Comportamento esperado                                                                                                                                                                                                                      |
| ----- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-45 | Vão pequeno demais, ou parede fina demais, para a moldura                      | A moldura diminui ou é omitida. O vão nunca muda. O tipo continua consultável                                                                                                                                                               |
| EC-46 | Porta ou janela com a altura total da parede                                   | A moldura fica dentro do vão e não passa do topo                                                                                                                                                                                            |
| EC-47 | Janela vista através de outra, ou vidro diante de um piso                      | O que está atrás continua visível, sem sumir nem cintilar conforme o ângulo                                                                                                                                                                 |
| EC-48 | Câmera alinhada com uma parede, sobre um canto ou no limite da ocultação       | Visibilidade estável. Com a câmera parada, nada muda                                                                                                                                                                                        |
| EC-49 | Parede em parte externa e em parte entre dois ambientes, como em uma casa em L | Tratada como interna: continua visível (P-13)                                                                                                                                                                                               |
| EC-50 | Parede isolada ou voltada dos dois lados para o exterior                       | Não delimita a casa e continua visível                                                                                                                                                                                                      |
| EC-51 | Casa côncava, com mais de uma parede externa na frente do mesmo ambiente       | Todas as que ficam entre a câmera e a casa somem. As do lado oposto permanecem                                                                                                                                                              |
| EC-52 | Ambiente sem ponto de observação válido, por ser estreito demais               | Continua na lista, com a visão interna indisponível e explicação acessível, sem ser apresentado como erro geométrico. Nenhum ponto aproximado é usado. Sem nenhum ponto válido na casa, ou sem ambientes, a visão interna fica desabilitada |

## Requirements _(mandatory)_

Convenção: **DEVE** = obrigatório; **DEVERIA** = recomendação forte, com desvio justificado no plano. Identificadores:
`FR` (funcional), `SEC` (segurança e privacidade), `NFR` (não funcional), `D` (decisão do plano), `P` (ponto para o clarify),
`L` (limitação do contrato atual), `C` (conflito identificado).

### Functional Requirements

**Independência e fonte única da verdade**

- **FR-001**: O renderer DEVE consumir só a interface pública do Geometry Core, e o Geometry Core NÃO DEVE depender dele nem de
  nenhuma tecnologia gráfica, de interface ou do navegador.
- **FR-002**: Toda posição, dimensão, área, identificação e classificação DEVE vir do Geometry Core. O renderer NÃO DEVE conter
  regra de validade nem recalcular junções, contornos, áreas ou perímetros por conta própria.
- **FR-003**: Quando o contrato atual não bastar, a falta DEVE ser registrada e resolvida por extensão mínima e compatível da interface pública do
  Geometry Core, e nunca contornada em silêncio no renderer (L-01 a L-07). Nenhuma mudança no Geometry Core DEVE ocorrer sem justificativa
  técnica, aprovação explícita do responsável pelo produto e testes de regressão.
- **FR-004**: O renderer NÃO DEVE alterar o projeto recebido. A representação gráfica DEVE poder ser descartada e refeita só a partir
  dele.
- **FR-005**: A geração da geometria DEVE ser separada do desenho, para ser testada sem navegador nem GPU.

**Entrada**

- **FR-010**: O renderer DEVE distinguir e tratar cada situação abaixo:

| Situação                            | Desenha? | O que informa                            |
| ----------------------------------- | -------- | ---------------------------------------- |
| Válido e todo confirmado            | Sim      | Medidas confirmadas                      |
| Válido, com medida não confirmada   | Sim      | Aviso de medidas não confirmadas         |
| Válido, com divergência ou conflito | Sim      | Aviso com as cotas afetadas e os valores |
| Incompleto                          | Não      | Faltam medidas                           |
| Inválido                            | Não      | Problemas encontrados                    |
| Não suportado                       | Não      | Recurso ainda não suportado              |
| Rascunho                            | Não      | É um rascunho e precisa ser validado     |

Uma casa pode ter medidas não confirmadas **e** divergência. Nesse caso, os dois avisos DEVEM aparecer.

- **FR-011**: A situação DEVE ser decidida pela validação do Geometry Core. O tipo ou a marca dos dados NÃO DEVE ser aceito como
  prova de validade.
- **FR-012**: Divergência dimensional NÃO DEVE impedir o desenho nem ser apresentada como invalidez.
- **FR-013**: Um projeto não apresentável NÃO DEVE gerar desenho parcial, corrigido ou com aparência de válido.
- **FR-014**: A renderização parcial de rascunhos está fora do escopo.

**Coordenadas e unidades**

- **FR-020**: DEVE existir uma única transformação, explícita e documentada, do sistema do Geometry Core para o da cena, conforme a
  [ADR-0004](../../docs/adr/0004-coordenadas-unidade-e-precisao.md). Ela é uma rotação com mudança de escala e NÃO DEVE espelhar
  a planta.
- **FR-021**: A transformação DEVE ser determinística e reversível, e preservar distâncias, ângulos, elevação e o lado de cada face.
- **FR-022**: A centralização, se existir, DEVE ser um deslocamento único da casa inteira, só visual e reversível.
- **FR-023**: NÃO DEVE haver escala por elemento nem arredondamento de posições para corrigir aparência.

**Paredes e junções**

- **FR-030**: Cada parede DEVE ser gerada pela convenção do Geometry Core, com segmento no eixo central e faces a meia espessura, e
  com a própria altura e elevação de base.
- **FR-031**: Cada parede física DEVE ser representada uma única vez, qualquer que seja o número de ambientes que a usam.
- **FR-032**: DEVEM ser suportadas todas as paredes que o Geometry Core aceita: horizontais, verticais, diagonais, externas, internas,
  compartilhadas, divisórias, isoladas fora de ambientes e pilares como paredes curtas.
- **FR-033**: Junções em L, T, cruz, diagonais, com mais de duas paredes e entre espessuras diferentes DEVEM ser geradas sem fresta,
  volume sobreposto, superfície interna visível ou superfícies duplicadas no mesmo plano.
- **FR-034**: O topo de cada parede DEVE ser fechado, inclusive na região dos encontros, e cada região DEVE ser coberta uma só vez.
- **FR-035**: Onde paredes de alturas ou bases diferentes se encontram, a parte exposta DEVE ser fechada (L-02).
- **FR-036**: Cantos e arestas DEVEM ter a posição exata. Arredondamento ou chanfro que mude uma dimensão NÃO DEVE ser aplicado às
  paredes (C-1).

**Pisos**

- **FR-040**: Cada ambiente DEVE ter um piso com exatamente o polígono interno informado pelo Geometry Core, sem caixas aproximadas.
- **FR-041**: Pisos NÃO DEVEM se sobrepor entre si, passar por baixo de paredes nem preencher regiões fora de ambientes.
- **FR-042**: O piso DEVE ficar na elevação zero do projeto. Uma espessura visual DEVE crescer para baixo e ser documentada como
  decisão de apresentação.
- **FR-043**: Ambientes vizinhos DEVEM ser distinguíveis, inclusive sem parede entre eles, e identificáveis pelo nome sem depender só
  da cor (P-10).
- **FR-044**: O chão sob portas e passagens DEVE ser preenchido por uma superfície de transição derivada do vão e da espessura da parede, para não
  ficar um buraco. Ela DEVE ser identificada como soleira, NÃO DEVE alterar nem compor a área útil de nenhum ambiente, e NÃO DEVE se sobrepor
  aos pisos. A forma de obtê-la é avaliada no plano (D-05).

**Limites virtuais**

- **FR-050**: Um limite virtual NÃO DEVE gerar parede, espessura, altura, superfície vertical ou obstáculo. Sua presença só se percebe
  pela diferença entre os pisos.

**Aberturas**

- **FR-060**: Cada porta, janela e passagem DEVE ser um vão real, que atravessa toda a espessura da parede, com a posição, a largura, a
  altura e a elevação do projeto.
- **FR-061**: As superfícies internas do vão DEVEM ser geradas e ter a espessura da parede. Nenhuma parte da parede DEVE ocupar o vão. Só a moldura
  e o vidro do FR-064 podem ficar dentro dele.
- **FR-062**: Aberturas na mesma parede, inclusive uma acima da outra ou encostadas, DEVEM ser suportadas.
- **FR-063**: O tipo de cada abertura DEVE ser preservado e consultável. Uma passagem NÃO DEVE ser apresentada como porta.
- **FR-064**: Portas DEVEM ter moldura simples, sem folha. Janelas DEVEM ter moldura simples e vidro translúcido. Passagens DEVEM ficar sem
  esquadria.
- **FR-065**: Paredes, junções e aberturas DEVEM ser planejadas em conjunto, para que incluir as aberturas não exija refazer as paredes.
- **FR-066**: Molduras e vidros DEVEM ser procedurais, caber inteiros no vão e na espessura da parede e indicar a abertura de origem. NÃO DEVEM
  alterar dimensões, áreas ou a posição do vão, nem sugerir sentido de abertura, material ou produto.
- **FR-067**: As medidas da moldura e do vidro são decisão de apresentação, documentada no plano (D-07), e a interface NÃO DEVE apresentá-las
  como medidas da casa.

**Identificação**

- **FR-070**: Todo elemento gráfico derivado do projeto DEVE indicar sua origem: parede, lado, ambiente ou espaço voltado para ele e
  abertura, conforme o caso.
- **FR-071**: As superfícies DEVEM ser distinguíveis por papel: face, extremidade livre, topo, superfície do vão e piso.
- **FR-072**: A origem DEVE ser a mesma após refazer a cena do mesmo projeto. O renderer NÃO DEVE criar identificador persistente
  próprio. Trechos de face não têm identificador no domínio: são indicados por parede, lado, espaço e posição (L-05).
- **FR-073**: Seleção, realce e edição NÃO DEVEM ser implementados.

**Materiais e identidade visual**

- **FR-080**: A cena DEVE usar cores sólidas e foscas, coerentes com o [design system](../../docs/design-system.md), sem texturas nem
  arquivos externos.
- **FR-081**: A aparência DEVE ser separada da geometria, e permitir no futuro uma cor por face e por piso sem refazer a geometria.
- **FR-082**: Paredes, topos, pisos e fundo DEVEM ser distinguíveis nos três modos. O que desenha a planta, que é o topo das
  paredes ou a marca no chão das ocultas, DEVE ter contraste mínimo de 3:1 com as faces, os pisos e o fundo. Face e piso vizinhos, e pisos de ambientes
  vizinhos, DEVEM ter cores ou luz visivelmente diferentes, sem exigência de 3:1, porque o topo e os nomes já trazem a informação.
- **FR-083**: A quantidade de materiais NÃO DEVE crescer com a de paredes.
- **FR-084**: A aparência NÃO DEVE lembrar software técnico de projeto nem buscar fotorrealismo.

**Iluminação**

- **FR-090**: A iluminação DEVE tornar perceptíveis volumes, vãos, junções e divisórias de qualquer ângulo, inclusive na visão interna,
  sem recurso externo.
- **FR-091**: As sombras DEVEM poder ser desligadas pela pessoa, sem perda de informação sobre a planta.

**Cena e enquadramento**

- **FR-100**: O enquadramento inicial de cada modo DEVE ser calculado pelos limites do projeto e pelo tamanho da área de desenho, para
  toda a faixa de dimensões aceita.
- **FR-101**: Redimensionar DEVE preservar a proporção e o que a pessoa está vendo.
- **FR-102**: A casa NÃO DEVE ser cortada pelos limites de alcance da câmera em nenhuma posição permitida.

**Modos de visualização**

- **FR-110**: DEVEM existir três modos: visão 3D, que é o inicial, vista superior e visão interna.
- **FR-111**: A visão 3D DEVE mostrar a casa inteira de um ponto oblíquo, com rotação, aproximação, afastamento e centralização, sem
  passar para baixo do piso. Se usar perspectiva, NÃO DEVE ser chamada de isométrica (P-05).
- **FR-112**: A vista superior DEVE usar projeção sem perspectiva, com X para a direita e Y para cima, sem rotação, e permitir
  aproximar, afastar e deslocar (P-06).
- **FR-113**: A visão interna DEVE ter um ponto de observação por ambiente, na altura dos olhos (1,60 m do piso), dentro da área útil e
  fora de paredes e divisórias, com folga documentada (D-06). O ponto DEVE ser sempre o mesmo para o mesmo projeto, e o centroide NÃO DEVE ser
  presumido válido.
- **FR-114**: A visão interna NÃO DEVE ter navegação livre, física, gravidade ou colisão, e a interface NÃO DEVE sugerir que ela valida circulação ou
  acessibilidade física.
- **FR-118**: Na visão interna, a pessoa DEVE poder girar na horizontal em volta completa, inclinar o olhar dentro de um limite e escolher o
  ambiente em uma lista, tudo também pelo teclado. O ambiente atual DEVE ser informado em texto. A posição não muda, e por isso não há
  aproximação nesse modo.
- **FR-119**: Um ambiente sem ponto válido DEVE continuar identificável na lista, com a visão interna indisponível e uma explicação acessível,
  sem usar um ponto aproximado e sem impedir os demais
  ambientes e modos. Se a casa não tiver ambientes, ou nenhum tiver ponto válido, a visão interna DEVE ficar desabilitada, com o motivo em texto. A
  indisponibilidade NÃO DEVE ser apresentada como erro geométrico: a folga de 300 mm é uma restrição de câmera, e não de circulação,
  acessibilidade ou colisão.
- **FR-115**: Restaurar DEVE recuperar todos os parâmetros da câmera e dos controles do modo atual: posição, alvo, aproximação,
  orientação e limites. O estado inicial DEVE ser registrado depois de aplicada a configuração do modo, conforme o erro corrigido
  na SPEC-001 (T083).
- **FR-116**: Restaurar a câmera NÃO DEVE trocar de modo nem a escolha de ocultar ou não as paredes. Com a ocultação ativa, as paredes ocultas depois de
  restaurar DEVEM ser as mesmas da abertura.
- **FR-117**: Trocas de modo e restaurações DEVEM ser imediatas, sem animação.

**Ocultação das paredes**

- **FR-120**: Na visão 3D, as paredes externas entre a câmera e a casa DEVEM ser ocultadas automaticamente, acompanhando a câmera. Paredes internas e
  as externas do lado oposto NÃO DEVEM ser ocultadas.
- **FR-121**: A ocultação DEVE ser só gráfica e reversível. Projeto, medidas, áreas e validade NÃO DEVEM mudar.
- **FR-122**: Ao ocultar uma parede, os elementos gráficos dela, como molduras, vidros e sombra, DEVEM sumir junto. O lugar dela na planta DEVE
  continuar perceptível, as soleiras e os pisos DEVEM permanecer, e as superfícies reveladas nas vizinhas DEVEM aparecer fechadas.
  O canto da vizinha segue a divisão da ADR-0008, inclusive em corte diagonal, sem versões alternativas dos cantos. A marca no chão é só visual.
- **FR-123**: A pessoa DEVE poder desativar e reativar a ocultação por um controle convencional. Ela começa ativa. O estado do controle DEVE ser
  informado em texto, sem anunciar cada parede que some.
- **FR-124**: A ocultação NÃO DEVE oscilar: com a câmera parada nada muda, e pequenos movimentos de ida e volta perto do limite NÃO DEVEM fazer
  uma parede alternar repetidamente. A margem é definida no plano (D-06).
- **FR-125**: A ocultação NÃO DEVE ser aplicada na visão interna nem na vista superior. Rebaixar paredes está fora do escopo.

**Estado de visualização e ciclo de vida**

- **FR-130**: O estado de visualização DEVE ser separado do projeto e NÃO DEVE ser persistido.
- **FR-131**: Mover a câmera NÃO DEVE redesenhar a interface convencional. Estado só DEVE ser compartilhado quando mais de uma parte da
  interface precisar dele.
- **FR-132**: O ciclo de vida DEVE cobrir construção, substituição do projeto, redimensionamento, perda de contexto, desmontagem e
  remontagem.
- **FR-133**: Ao substituir o projeto, a cena DEVE ser refeita por inteiro. Atualização incremental está fora do escopo.
- **FR-134**: Trocar modo, ocultação, sombras ou câmera NÃO DEVE exigir nova validação, nova análise nem nova geração da geometria. Só a troca de
  projeto refaz a geometria.
- **FR-135**: Recursos gráficos, ouvintes e tarefas DEVEM ser liberados ao deixar de ser usados. Recursos compartilhados só DEVEM ser
  liberados após o último uso. A responsabilidade por cada um DEVE ser documentada.
- **FR-136**: NÃO DEVEM existir histórico, desfazer e refazer, persistência, sincronização ou seleção.

**Compatibilidade**

- **FR-140**: DEVE ser mantida a matriz da SPEC-001: as duas últimas versões estáveis de Chrome, Edge e Firefox, e Safari 17 ou mais
  recente. Cada navegador só DEVE ser declarado verificado com evidência desta spec.
- **FR-141**: Falta de suporte, falha ao iniciar e perda de contexto DEVEM ser tratadas na região da cena, com mensagem, nova tentativa
  quando possível e o restante da página utilizável.

**Desempenho**

- **FR-150**: Com a cena parada, nenhum quadro novo DEVE ser desenhado.
- **FR-151**: A quantidade de objetos, superfícies, materiais e operações de desenho DEVE ser medida e registrada, e a resolução de
  desenho DEVE ter um teto.
- **FR-152**: DEVE haver medição reproduzível com a Fixture F e com um projeto no limite do Geometry Core, registrando hardware,
  sistema, navegador, viewport, configuração gráfica, complexidade, método e resultado.
- **FR-153**: A medição DEVE separar validação e análise, geração da geometria, bloqueio total da thread principal, primeiro desenho, reconstrução
  ao trocar de projeto e memória, com a Fixture F, o projeto no limite e entradas hostis. Nenhuma capacidade ou taxa de quadros DEVE ser prometida
  sem ela.
- **FR-155**: O processamento DEVE continuar síncrono, sem Web Workers preventivos. A etapa 003.5 DEVE ter um ponto de verificação obrigatório de
  desempenho. Se uma meta não for atingida, o trabalho DEVE parar até a decisão do responsável pelo produto.
- **FR-154**: O código 3D DEVE continuar sendo carregado só quando necessário e suportado.

**Interface de visualização**

- **FR-160**: A aplicação web DEVE ter a página `/visualizacao`, embrião da interface do produto, que abra a casa de referência e permita usar os três modos, escolher o ambiente da
  visão interna, aproximar e afastar onde o modo permite, restaurar, controlar a ocultação das paredes e as sombras.
- **FR-161**: A página DEVE apresentar em texto: nome do projeto, ambientes com nome e área útil, área útil total, situação de validade,
  situação das medidas, avisos, modo atual e ocultação das paredes. A área útil NÃO DEVE ser chamada de área total ou construída.
- **FR-162**: A página DEVE permitir abrir também as demais fixtures, incluídas as que falham, como recurso de verificação e não como
  função do produto (P-07).
- **FR-163**: A página de diagnóstico da SPEC-001 e todos os seus testes DEVEM ser preservados, sem enfraquecimento. O tratamento de falhas gráficas
  dela DEVE ser extraído para componentes reutilizáveis, usados pelas duas páginas, sem mudar o comportamento atual.
- **FR-164**: A página NÃO DEVE ter edição, catálogo, orçamento, contas, importação ou lista de projetos.
- **FR-165**: Visualização, controles, câmeras, escolha de ambiente, avisos de medidas e tratamento de falhas DEVEM receber o projeto por
  propriedade, sem depender da Fixture F nem da região de verificação, para serem reaproveitados. A região de verificação e a carga fixa da
  Fixture F DEVEM ficar isoladas e marcadas como temporárias. Funcionalidades da SPEC-004 NÃO DEVEM ser antecipadas.

**Fixtures e testes**

- **FR-170**: As fixtures da SPEC-002 DEVEM ser reutilizadas pelo contrato público. Seus valores esperados NÃO DEVEM ser alterados nem
  copiados para a cena.
- **FR-171**: DEVEM ser criadas só as fixtures que faltam para comportamentos gráficos. Foram aprovadas cinco:
  junção em cruz, paredes de alturas diferentes em um encontro, parede com base elevada, projeto com medidas não confirmadas e aberturas
  uma acima da outra. Seus valores esperados DEVEM ser feitos à mão.
- **FR-172**: Testes automatizados, sem GPU nem navegador, DEVEM cobrir: transformação e sua inversa, dimensões, posição dos vértices,
  volumes e superfícies das paredes, junções, pisos, vãos, origem dos elementos, ausência de duplicação, determinismo, ausência de
  mutação, recusa de entradas e limites.
- **FR-173**: Uma caixa envolvente correta NÃO DEVE bastar como prova de fidelidade. Para cada fixture DEVEM ser comparadas a área
  desenhada por superfície e a posição dos cantos.
- **FR-174**: Testes de integração DEVEM cobrir carga, substituição, troca de modo e de ocultação, restauração, erros e liberação de
  recursos.
- **FR-175**: Testes de ponta a ponta DEVEM cobrir a página `/visualizacao`, o teclado, o redimensionamento, as falhas e a falta de suporte
  gráfico. A presença de um elemento de desenho na página NÃO DEVE contar como prova de renderização.
- **FR-176**: A aparência DEVE ter evidência em navegador com GPU. Comparação de imagens, se adotada, NÃO DEVE exigir igualdade absoluta
  entre plataformas.
- **FR-177**: Os testes anteriores DEVEM continuar aprovados, sem alteração que os enfraqueça.

**Documentação**

- **FR-180**: DEVE existir documentação do renderer com: responsabilidades, fronteiras, interface pública, entradas aceitas, transformação,
  geração de paredes, junções, pisos, vãos e esquadrias, ocultação, identificação, materiais, modos, estado, ciclo de vida, recursos, segurança, acessibilidade,
  compatibilidade, medições, limitações e exemplo de uso.
- **FR-181**: DEVEM ser registradas em ADR as decisões arquiteturais relevantes, agrupadas quando relacionadas: no mínimo, fronteira e
  local do renderer, estratégia de geração de paredes e vãos, e qualquer extensão do Geometry Core.
- **FR-182**: `docs/architecture.md`, `docs/design-system.md` e `SECURITY.md` DEVEM ser atualizados.

### Security & Privacy Requirements

> Referências: OWASP Top 10, ASVS e Cheat Sheet Series, nas versões vigentes no planejamento. Não há rede, upload nem persistência. O
> risco novo é um projeto, ainda que aceito, consumir CPU, memória ou GPU demais, ou enganar quem o vê.

- **SEC-001**: Todo projeto DEVE ser tratado como não confiável até passar pela validação completa do Geometry Core, cujos controles
  DEVEM ser reutilizados e não duplicados.
- **SEC-002**: DEVE existir um limite documentado e testado para a geometria gerada, derivado dos limites de entidades do Geometry Core e
  conferido antes de alocar recursos gráficos.
- **SEC-003**: O trabalho de gerar a cena DEVE ser proporcional ao tamanho do projeto. O pior caso aceito DEVE ser medido, porque a geração
  se soma à análise, que já levou 161 ms em um caso feito para ser lento.
- **SEC-004**: Nenhum valor não finito DEVE chegar ao desenho. Se surgir um, a geração DEVE falhar de forma contida.
- **SEC-005**: Textos do projeto DEVEM ser exibidos só como texto. NÃO DEVEM ser interpretados como código, marcação, expressão gráfica,
  endereço ou caminho de arquivo. `eval` e equivalentes continuam proibidos.
- **SEC-006**: A CSP, os cabeçalhos e as verificações existentes NÃO DEVEM ser enfraquecidos. A cena DEVE funcionar sem exceção nova.
- **SEC-007**: A renderização DEVE ser local. NÃO DEVE haver requisição a terceiros, telemetria, captura automática da casa ou envio e
  gravação de dados do projeto.
- **SEC-008**: Mensagens e registros NÃO DEVEM conter detalhes internos nem dados da planta além do necessário para a própria pessoa
  entender o problema. Nada da planta DEVE ir para o console.
- **SEC-009**: O plano DEVE conter análise de ameaças proporcional, com controles e riscos residuais.
- **SEC-010**: Dependência nova DEVE ter necessidade comprovada e passar pela avaliação da SPEC-001. Recursos das bibliotecas atuais que
  baixam arquivos de terceiros NÃO DEVEM ser usados.

### Non-Functional Requirements

- **NFR-001 (Fidelidade)**: A posição de cada canto gerado, convertida de volta para milímetros, DEVE diferir da do Geometry Core em no
  máximo 0,1 mm, em toda a faixa de coordenadas. É um teto de comparação, sujeito a justificativa no plano (D-04). As tolerâncias de 1 mm e
  de 1 cm da SPEC-002 NÃO DEVEM ser reaproveitadas. A área de cada piso DEVE diferir em no máximo 0,001 m².
- **NFR-002 (Determinismo)**: O mesmo projeto DEVE gerar a mesma geometria, sem depender da ordem das listas, de relógio ou de acaso.
- **NFR-003 (Acessibilidade)**: A interface convencional DEVE atender ao WCAG 2.2 AA: teclado, foco visível, rótulos, estados, contraste,
  avisos anunciados e movimento reduzido. Toda ação sobre a câmera DEVE ter alternativa sem gesto de arrastar. As limitações da cena para
  quem não a vê DEVEM ser documentadas, com as alternativas oferecidas.
- **NFR-004 (Desktop-first)**: A experiência prioriza desktop. Em telas pequenas e por toque, visualizar e consultar as informações DEVE
  continuar possível.
- **NFR-005 (Desempenho)**: Os limites numéricos são definidos no plano, a partir de medição (D-08). A interface convencional DEVE continuar
  respondendo durante a interação.
- **NFR-006 (Memória)**: Trocas e remontagens repetidas NÃO DEVEM aumentar de forma contínua os recursos gráficos em uso.
- **NFR-007 (Manutenibilidade)**: Sem segunda engine matemática e sem abstração além do uso concreto. Cada parte tem uma responsabilidade.
- **NFR-008 (Linguagem)**: Interface em português, sem termos técnicos de computação gráfica ou arquitetura sem explicação.

### Restrições Tecnológicas Impostas

| Área           | Restrição                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Fundação       | Monorepo, ferramentas, versões e configurações existentes. Mudança de dependência só com justificativa no plano           |
| Aplicação      | Next.js, React, Tailwind CSS, shadcn/ui. Zustand só para estado de visualização compartilhado. Zod só nas fronteiras      |
| 3D             | Three.js, React Three Fiber e Drei, com geometria procedural. Outra engine gráfica é proibida                             |
| Testes e CI    | Vitest, Playwright e GitHub Actions                                                                                       |
| Padrão de cena | [ADR-0002](../../docs/adr/0002-integracao-da-stack-3d.md): só no cliente, sob demanda, uma cena por tela, com alternativa |
| Proibidos      | Backend, WebGPU obrigatório, modelos e texturas externos, LOD, streaming, Web Workers e instancing sem necessidade medida |

### Limitações do Contrato Atual do Geometry Core

Levantamento feito em 2026-12-13, lendo `packages/geometry` e executando a análise com a Fixture F e casos de prova.

**O que já basta.** Para a Fixture F, a análise devolve 5 polígonos de piso, 26 superfícies verticais com início e fim em planta, 11 junções,
9 aberturas com posição no eixo e os limites espaciais (10,30 × 6,40 × 2,70 m). Cada superfície informa parede, lado e espaço para onde dá.

| #    | Limitação                                                                                                                                                                                                       | Efeito                                                                                       | Encaminhamento                                                                                                 |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| L-01 | Não há a forma em planta do corpo de cada parede. Uma junção traz só o ponto do eixo e as paredes, sem os cantos. Em uma cruz, o miolo comum não é atribuído a nenhuma parede                                   | Topos, e a ocultação de uma parede sem deixar buraco na vizinha, não saem direto do contrato | **Provável extensão**. D-02 compara com a alternativa de derivar dos dados atuais sem repetir regra de domínio |
| L-02 | Onde alturas ou bases diferem, a parte que sobra acima do contato não é informada. É limitação conhecida da SPEC-002. Conferido: em um T de 2,70 m sobre 1,00 m, a parede alta não tem superfície naquela ponta | A parede alta apareceria aberta                                                              | Como L-01. Não ocorre na Fixture F                                                                             |
| L-03 | Uma abertura traz a posição no eixo e a área descontada de cada trecho, mas não os cantos do vão em planta                                                                                                      | Os cantos saem do eixo, da posição e da espessura, com as primitivas públicas                | Conferir em D-02 se isso é só conversão ou repete regra                                                        |
| L-04 | O projeto não tem elevação de piso. Só a parede tem base, de 0 a 10 m                                                                                                                                           | Piso sempre em zero (FR-042)                                                                 | Suposição registrada                                                                                           |
| L-05 | Trechos de face não têm identificador, porque mudam com a geometria                                                                                                                                             | Basta para esta spec                                                                         | Risco para a SPEC-004, que precisará gravar a cor de uma face                                                  |
| L-06 | Espaços fechados sem ambiente declarado são marcados, mas não têm polígono                                                                                                                                      | Sem piso (EC-11)                                                                             | P-09                                                                                                           |
| L-07 | Não há um ponto garantidamente interno por ambiente, e o centroide pode cair fora dele                                                                                                                          | Necessário à visão interna (FR-113)                                                          | D-06. A classificação de ponto e polígono já é pública. Falta a folga até as paredes                           |

### Decisões Delegadas ao Planejamento

| #    | Decisão                                                                                                                      | O que a escolha precisa garantir                                                                                             |
| ---- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| D-01 | Local do renderer: pacote dedicado ou parte da aplicação, e o que fica de cada lado                                          | FR-001, FR-005 e a regra de só criar pacote por necessidade concreta                                                         |
| D-02 | Como obter contornos físicos, junções e superfícies expostas: extensão mínima do Geometry Core ou derivação dos dados atuais | FR-002, FR-003, FR-033 a FR-035 e FR-122. Extensão com justificativa, testes de regressão e **aprovação antes do código**    |
| D-03 | Técnica para os vãos, decidida junto com D-02: dividir a parede, construir as superfícies, extrusão ou operação booleana     | FR-060 a FR-067. Alternativas simples avaliadas antes de operações booleanas                                                 |
| D-04 | Precisão numérica na cena e centralização                                                                                    | NFR-001 nos extremos de 100 m, com justificativa do teto de 0,1 mm                                                           |
| D-05 | Triangulação dos pisos e superfície de transição sob portas e passagens                                                      | FR-040, FR-044, EC-25 e EC-26                                                                                                |
| D-06 | Parâmetros das câmeras, ponto de observação e folga dele, e critério e margem da ocultação                                   | FR-100 a FR-125, EC-36, EC-48 a EC-52, conforme P-05, P-06 e P-13. Se o ponto interno exigir regra geométrica, vale o FR-003 |
| D-07 | Cores, luzes, sombras, resolução de desenho e medidas de molduras e vidro                                                    | FR-064 a FR-067, FR-080 a FR-091 e a verificação de design exigida pelo projeto                                              |
| D-08 | Orçamento de complexidade e metas de desempenho                                                                              | FR-150 a FR-153 e SEC-002, com cenários de medição definidos antes das metas                                                 |
| D-09 | Onde vive o estado de visualização                                                                                           | FR-130, FR-131 e a solução mais simples                                                                                      |
| D-10 | Criação, compartilhamento e descarte de recursos                                                                             | FR-135, EC-42 e EC-43                                                                                                        |
| D-11 | Consumo do pacote de geometria, que não tem build, pela aplicação                                                            | Build, tipos e CSP sem exceção. É a primeira vez que o pacote roda dentro do Next.js                                         |
| D-12 | Extração do tratamento de falhas gráficas da página de diagnóstico para componentes reutilizáveis                            | FR-163 e C-4, sem dependência da feature temporária                                                                          |
| D-13 | Como provar a ausência de frestas e duplicações, e evidência visual na CI, que não tem GPU                                   | FR-172 a FR-176                                                                                                              |

### Pontos para o Clarify

P-01 a P-04 e P-11 foram respondidos, e as decisões estão em "Clarifications". Os oito pontos abaixo foram **confirmados** pelo responsável pelo
produto em 2026-12-13. Não há ponto de produto em aberto.

| #    | Pergunta                                                                           | Decisão confirmada                                                                                                           | Afeta          |
| ---- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------- |
| P-05 | A visão 3D usa perspectiva ou projeção isométrica?                                 | Perspectiva, com o nome "Visão 3D", por ser mais natural para leigos                                                         | FR-111         |
| P-06 | A vista superior pode girar?                                                       | Não. Orientação fixa, com paredes vistas por cima e vãos legíveis                                                            | FR-112         |
| P-07 | Em que endereço fica a demonstração?                                               | Em endereço próprio. A página de diagnóstico continua no início, e as demais fixtures ficam só na demonstração               | FR-160, FR-162 |
| P-08 | Quanto detalhe mostrar nos avisos dimensionais?                                    | Resumo sempre visível e detalhe por cota sob demanda, sem marca na cena                                                      | FR-010, US-008 |
| P-09 | Um espaço fechado sem ambiente declarado recebe piso?                              | Não                                                                                                                          | EC-11          |
| P-10 | Como ligar cada piso ao nome do ambiente?                                          | Nomes sobre os ambientes na visão 3D e na vista superior, além da lista fora da cena                                         | FR-043         |
| P-12 | Qual é o dispositivo mínimo de referência para as metas de desempenho?             | Notebook com GPU integrada. As metas saem da medição, no plano                                                               | NFR-005, D-08  |
| P-13 | Uma parede que é externa em um trecho e separa dois ambientes em outro deve sumir? | Não. Vale a regra de preservar as internas. O custo é alguma obstrução em casas em L. A casa de referência não tem esse caso | FR-120, EC-49  |

### Conformidade com a Constitution e Conflitos Identificados

- **C-1 — Bordas suavizadas × fidelidade.** O Princípio VII cita "bordas suavizadas" na estética, e o Princípio III proíbe alterar dimensões
  na tela. Nas paredes vale a precisão (FR-036). A suavidade vem de cor e luz. Não exige emenda.
- **C-2 — "Sem recalcular junções".** O contrato da SPEC-002 afirma que a análise basta para esta spec. Isso se confirma para pisos e superfícies
  verticais, e não para topos e encontros de alturas diferentes (L-01, L-02).
- **C-3 — Fixtures sem os casos gráficos.** A Fixture F tem tudo o que a solicitação lista. Mas todas as fixtures têm paredes de 2,70 m, base
  zero e medidas confirmadas, e nenhuma tem junção em cruz. Por isso o FR-171 acrescenta cinco.
- **C-4 — Diagnóstico temporário e na página inicial.** A SPEC-001 previa substituí-lo, e o responsável decidiu preservá-lo. O
  tratamento de falhas gráficas vive dentro dele, e uma feature não pode importar de outra. Por isso ele é extraído (FR-163, D-12).
- **C-5 — Prioridades.** A SPEC-001 e a SPEC-002 tinham todas as histórias como P1. Aqui elas são diferenciadas, como pede a solicitação.
- **C-6 — Projeto vazio "confirmado".** O Geometry Core considera confirmado um projeto sem medidas. É correto no domínio e enganoso na tela
  (EC-01).
- **C-7 — "Isométrica".** A solicitação usa o termo no título da câmera e proíbe aplicá-lo a uma perspectiva. O nome do modo é "Visão 3D".
- **C-8 — Nome da área.** O protótipo do Figma mostra "Área total". O nome correto é área útil (SPEC-002, FR-084).
- **C-9 — Moldura × vão livre.** Uma moldura ocupa parte do vão na tela. Não há conflito com a fidelidade porque o vão da parede continua exato e a
  moldura é um elemento à parte, sem efeito em medidas (FR-066). Os testes de vão medem a parede sem as esquadrias.
- **C-10 — Template sem seção de segurança.** Tratado em "Security & Privacy Requirements".

### Pendências Herdadas

| Pendência                                                            | Origem   | Efeito aqui                         |
| -------------------------------------------------------------------- | -------- | ----------------------------------- |
| Edge nunca conferido                                                 | SPEC-001 | Passa a importar: FR-140            |
| Restaurar a câmera no Safari não reconferido após a correção         | SPEC-001 | Passa a importar: FR-115 e FR-140   |
| Pacote de geometria conferido só no Chrome e nunca dentro do Next.js | SPEC-002 | D-11, na primeira etapa             |
| Tolerância de 1 cm das cotas sem medição de campo                    | SPEC-002 | Nenhum. A spec só exibe o resultado |
| SC-001: pessoa de fora seguir o README                               | SPEC-001 | Nenhum. Continua aberta             |

A SPEC-002 foi aprovada em 2026-12-13, e por isso esta spec está liberada. Nenhum impedimento para o plano foi encontrado. L-01 e L-02 precisam de decisão **antes** da etapa de paredes.

### Organização da Entrega

- **FR-190**: A SPEC-003 DEVE ser uma só, entregue em etapas e pull requests incrementais, cada um com escopo delimitado, critérios de
  aceitação, testes próprios, testes anteriores preservados, controles de segurança, documentação, evidência real e CI verde.
- **FR-191**: Cada etapa DEVE ter objetivo, requisitos, dependências, escopo, critérios de aceitação, testes, controles, evidências e
  critérios de encerramento. Uma falha relevante DEVE impedir o avanço.
- **FR-192**: Segurança, acessibilidade, desempenho, recursos, testes e documentação DEVEM acompanhar todas as etapas. A última só revisa.
- **FR-193**: A SPEC-004 só DEVE começar após o encerramento formal desta spec.

**Avaliação das nove etapas propostas.** A divisão é viável, e a extensão do Geometry Core virou a etapa 003.0 (A1). O A2 foi aprovado. Os demais são recomendações ao plano:

| #   | Ajuste                                                                                           | Motivo                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| A1  | Entregar a extensão do Geometry Core em separado, como etapa 003.0 e PR 0, com aprovação própria | Todas as etapas de parede dependem dela, e ela altera um pacote já aprovado                                                |
| A2  | Decidir paredes e vãos juntos, e entregar a 003.3 já apta a receber aberturas                    | FR-065. Separar as decisões arrisca refazer as paredes na 003.5                                                            |
| A3  | Fazer a 003.4 em paralelo à 003.3                                                                | Os pisos só dependem da transformação                                                                                      |
| A4  | Antecipar para o PR 1, na 003.2, uma cena mínima, com luz e câmera provisórias                   | Sem ela, ninguém vê paredes e pisos antes da 003.6, e a integração com o Next.js fica tardia. Ela precisa da transformação |
| A5  | Iniciar a medição na 003.5, com a Fixture F completa, e deixar para a 003.9 só a consolidação    | Um problema de desempenho descoberto no fim custaria refazer a geração                                                     |

- **FR-194**: A entrega DEVE ocorrer em cinco pull requests, aprovados em 2026-12-13. O PR 0 DEVE ser integrado antes dos demais:

| PR                                        | Etapas               | Resultado verificável                                                                                  |
| ----------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------ |
| 0 — Geometry Core Extension               | 003.0                | E1 a E3 integradas, com a regressão completa da SPEC-002 aprovada e o Geometry Core ainda independente |
| 1 — Rendering Foundation                  | 003.1 e 003.2        | Geometry Core em uso na aplicação, transformação comprovada e falhas gráficas reutilizáveis            |
| 2 — Procedural Residential Geometry       | 003.3, 003.4 e 003.5 | Fixtures A a F, H, J e K e as cinco novas geradas e conferidas sem GPU                                 |
| 3 — Residential Visualization             | 003.6 e 003.7        | Aparência, esquadrias, três modos, restauração e ocultação                                             |
| 4 — Residential Integration & Convergence | 003.8 e 003.9        | Página `/visualizacao`, medições, revisões e encerramento                                              |

### Riscos

| Risco                                                             | Tratamento                                                       |
| ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| O renderer virar uma segunda engine para resolver junções         | FR-002, FR-003 e D-02 antes do código                            |
| Defeitos visuais que só aparecem com GPU real, e a CI não tem uma | FR-173 e FR-176, com conferência em navegador com GPU em cada PR |
| Ocultar paredes expor buracos nos encontros                       | FR-122, considerado ao decidir D-02                              |
| Esquadria esquemática ser lida como produto ou medida real        | FR-066 e FR-067                                                  |
| Uma parede entrar e sair da ocultação a cada movimento            | FR-124, com teste de volta completa e de ida e volta             |
| Imagem convincente dar falsa confiança nas medidas                | US-008 como P1 e avisos fora da cena                             |
| Análise e geração travarem a página em projetos grandes           | SEC-003, FR-155 e ponto de verificação obrigatório na 003.5      |
| Escopo crescer para o editor                                      | FR-073, FR-136, FR-164 e SC-023                                  |

### Limitações Conhecidas

- **Visibilidade inicial**: na Fixture F, com o ângulo inicial de 55° e as paredes da frente ocultas, aparecem 15% do piso da lavanderia e 48% do
  banheiro. As paredes internas escondem o resto. Girar, a vista superior e a visão interna mostram os dois ambientes.
- **Canto cortado**: a parede vizinha de uma parede oculta termina em corte diagonal no canto (ADR-0008).
- **Ambientes estreitos**: com menos de 60 cm de largura útil, não há visão interna.
- **Processamento síncrono**: projetos grandes congelam a página por um instante. O valor é medido na 003.5.

### Fora do Escopo

- **Edição**: editor, desenho de plantas, criar, mover ou remover paredes, mudar dimensões, selecionar faces, pintar, histórico.
- **Objetos e acabamentos**: móveis, eletrodomésticos, cortinas, decoração, catálogos, texturas, modelos externos, folhas e animação de portas,
  dobradiças e fechaduras.
- **Geometria**: o que o Geometry Core não suporta, como paredes curvas, vários pavimentos, escadas e vazios internos. Também forros, telhados, rebaixamento de paredes, ajuste automático da câmera por projeto e
  renderização parcial de rascunhos.
- **Simulação**: navegação livre, colisão, física, validação de encaixe, análise estrutural, instalações, iluminação solar, fotorrealismo,
  ray tracing, realidade virtual e aumentada.
- **Custos**: quantidades, preços e orçamento.
- **Plataforma**: importação de plantas, OpenCV, IA, backend, bancos de dados, filas, armazenamento, IndexedDB, autenticação, nuvem,
  pagamentos, marketplace e infraestrutura de produção.

### Key Entities

- **Projeto**: a residência validada pelo Geometry Core. É a única entrada, só lida.
- **Situação do projeto**: classificação do FR-010, que decide se há desenho e o que é informado.
- **Transformação de cena**: regra única e reversível entre as coordenadas do projeto e as da cena.
- **Representação da parede**: superfícies de uma parede física, com faces, extremidades, topo e vãos, e a origem de cada uma.
- **Representação do piso**: superfície de um ambiente, com o polígono do Geometry Core.
- **Soleira**: superfície de transição, só gráfica, sob portas e passagens.
- **Esquadria**: moldura de porta ou janela e vidro de janela. Só gráfica, ligada à abertura.
- **Ponto de observação**: posição fixa e calculada de onde um ambiente é visto por dentro, ou a informação de que não existe.
- **Origem**: ligação de um elemento gráfico com parede, lado, espaço ou abertura.
- **Modo de visualização**: visão 3D, vista superior ou visão interna, com enquadramento inicial e limites.
- **Estado de visualização**: modo, ambiente da visão interna, câmera, ocultação das paredes e sombras. Não é persistido.

## Success Criteria _(mandatory)_

### Measurable Outcomes

Os números SC-001 a SC-023 são os da solicitação, com evidência objetiva. SC-024 a SC-030 foram acrescentados.

- **SC-001**: Zero dependências gráficas no Geometry Core, e uma verificação automática falha se alguma for introduzida. O renderer só usa
  a interface pública.
- **SC-002**: A transformação está documentada, e ida e volta preservam qualquer ponto da faixa aceita dentro do NFR-001, sem espelhar.
- **SC-003**: Em 100% das paredes das fixtures, comprimento, espessura, altura, base e orientação conferem dentro do NFR-001.
- **SC-004**: Nas Fixtures B e F, cada parede física aparece exatamente uma vez.
- **SC-005**: Em L, T, cruz, diagonal, espessuras e alturas diferentes, há zero frestas, zero volumes sobrepostos e zero superfícies
  duplicadas, por teste automatizado.
- **SC-006**: 100% dos pisos têm o contorno e a área do Geometry Core, com diferença de até 0,001 m², e zero sobreposições.
- **SC-007**: Nas Fixtures F e H, os limites virtuais geram zero elementos verticais.
- **SC-008**: Na Fixture J, a divisória tem duas faces e uma extremidade livre com as medidas esperadas. Um pilar ligado a uma parede é gerado
  pelo mesmo mecanismo.
- **SC-009**: Em 100% das aberturas das Fixtures E, F e K, o vão da parede está livre em toda a largura, altura e espessura, sem contar
  as esquadrias, e a área desenhada de cada
  face é igual à líquida do Geometry Core.
- **SC-010**: Os três modos cumprem seus cenários de aceitação, por ponteiro e por teclado.
- **SC-011**: Após restaurar, 100% dos parâmetros do FR-115 são iguais aos iniciais, em cada modo e depois de trocas de modo e de projeto.
- **SC-012**: Girar a câmera e ativar ou desativar a ocultação em qualquer sequência deixa o projeto e todas as medidas iguais.
- **SC-013**: 100% dos elementos derivados do projeto informam a origem correta, e ela é a mesma depois de refazer a cena.
- **SC-014**: A Fixture F é gerada por inteiro só a partir do contrato público: 8 paredes, 5 pisos com 59,62 m² no total e 9 vãos.
- **SC-015**: As 20 entradas da Fixture G que são projetos (19 em memória e 1 em texto JSON) e a Fixture L são recusadas com a situação certa, mensagem compreensível, zero desenho e zero
  erro não tratado.
- **SC-016**: Após 10 trocas de projeto e 10 remontagens, a quantidade de recursos gráficos em uso é igual à do primeiro ciclo.
- **SC-017**: Há medição repetível para a Fixture F e para o projeto no limite, com todos os dados do FR-152.
- **SC-018**: Todos os requisitos SEC têm controle e evidência, com zero exceções novas na CSP e zero requisições a terceiros.
- **SC-019**: Zero violações automáticas de WCAG 2.2 AA na página `/visualizacao`, e 100% das ações possíveis só com o teclado.
- **SC-020**: 100% dos testes da SPEC-001 e da SPEC-002 continuam aprovados, sem enfraquecimento.
- **SC-021**: Formatação, lint, tipos, testes, build e os três jobs da CI passam sem avisos em cada pull request.
- **SC-022**: As decisões do FR-181 estão em ADRs aceitas antes do código que depende delas.
- **SC-023**: Nenhum item de "Fora do Escopo" está presente na entrega.
- **SC-024**: Em 100% dos projetos com medida não confirmada, divergência ou conflito, o aviso de cada situação presente aparece em texto, e nenhum é apresentado como
  confirmado ou como inválido.
- **SC-025**: Com a cena parada por 5 segundos, zero quadros novos são desenhados.
- **SC-026**: Uma pessoa que não participou do desenvolvimento, vendo só a visualização da casa de referência, identifica os cinco ambientes, a
  integração entre sala e cozinha e a porta de entrada, sem ajuda.
- **SC-027**: Cada navegador declarado como verificado tem evidência desta spec. Os demais constam como não verificados.
- **SC-028**: Em uma volta completa em torno da casa de referência, zero paredes internas e zero externas do lado oposto são ocultadas, nenhuma
  moldura ou vidro fica sem a sua parede, e cada parede externa some e reaparece no máximo uma vez. Com a ocultação desativada, zero paredes somem.
- **SC-029**: Em 100% dos ambientes das fixtures válidas, inclusive os das Fixtures C e J, o ponto de observação fica dentro da área útil e fora das
  paredes, é o mesmo em execuções repetidas, ou a falta dele é informada.
- **SC-030**: Nas Fixtures E, F e K, 100% das portas têm moldura sem folha, 100% das janelas têm moldura e vidro, e zero passagens têm esquadria.
  Nenhuma dimensão ou área muda por causa delas.

## Assumptions

- A casa tem um pavimento, sem forro nem telhado, e por isso é vista por cima em todos os modos externos.
- O projeto chega pronto à visualização. Nesta spec, vem das fixtures do repositório: não há importação, criação nem gravação.
- A altura dos olhos na visão interna é 1,60 m. Ela não é configurável nesta spec.
- A ocultação de paredes começa ativa, porque a decisão pede que ela seja automática e possa ser desativada.
- Na vista superior, as paredes não escondem os pisos, e por isso não há ocultação.
- A visão interna abre no primeiro ambiente da lista que tenha ponto válido.
- Não há norte geográfico no modelo. "Para cima" na vista superior é o eixo Y do projeto.
- A pessoa usa a página em português e em tema claro.
- As cores dos ambientes são de apresentação e não fazem parte do projeto.
- A revisão segue o modelo anterior: auto-revisão assistida, CI obrigatória e aprovação do responsável pelo produto.
- O SC-026 depende de uma pessoa de fora. Se não houver uma, fica registrado como pendente, e não como aprovado.
