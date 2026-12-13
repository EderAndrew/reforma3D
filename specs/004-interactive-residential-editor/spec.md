# Feature Specification: SPEC-004 — Interactive Residential Editor

**Feature Branch**: `004-interactive-residential-editor`

**Created**: 2026-12-13

**Status**: Draft. Pontos de produto P-01 a P-39 decididos em 2026-12-13. Clarificação encerrada formalmente pelo responsável em 2026-12-13. Plano aprovado em 2026-12-13

**Input**: User description: "SPEC-004 — Interactive Residential Editor: transformar a visualização residencial 3D existente em um editor interativo, em que a pessoa seleciona, inspeciona, modifica e personaliza elementos da residência de maneira simples, segura, determinística e dimensionalmente consistente." (descrição completa, seções 1–23, fornecida via `/speckit-specify`)

> **Natureza desta especificação.** A spec define o que a pessoa consegue fazer e o que o editor precisa garantir. As tecnologias são
> restrições da Constitution e da solicitação, isoladas em "Restrições Tecnológicas Impostas". O como fica em "Decisões Delegadas ao
> Planejamento".
>
> **Decisões.** Os pontos de produto foram decididos pelo responsável. O histórico está em "Clarifications", e a lista por ponto, em "Decisões de Produto".
>
> **Atores.** _Usuário_ (pessoa sem formação técnica que planeja a casa), _Desenvolvedor_ (evolui o projeto e consome a base de edição) e
> _Responsável pelo produto_ (aprova escopo, riscos e decisões).

## Clarifications

### Session 2026-12-13

- Q: Deslocar paredes entra nesta spec (P-01)? → A: Sim, em paralelo, para paredes ortogonais em configurações suportadas, com orientação preservada e
  regras determinísticas para o que está ligado. Sem solucionador genérico, paredes diagonais nem divisórias parciais. Uma operação geometricamente válida
  pode ser rejeitada se não respeitar a intenção da pessoa.
- Q: A gravação local entra (P-02)? → A: Sim, automática, só de estados confirmados, com a situação visível. Grava geometria, aparência, propriedades
  editáveis, cotas e versão do formato. O histórico vale só na sessão. Nada remoto. IndexedDB é avaliado no plano.
- Q: Até onde vai uma cor (P-03)? → A: Até o trecho de face voltado para cada ambiente. A parede continua uma só. Cores não ficam no Geometry Core.
- Q: Criar e remover paredes, ambientes e aberturas (P-11)? → A: Não.
- Q: Exportar e importar (P-15)? → A: Os dois entram, em formato versionado, com geometria, aparência, cotas e o necessário para restaurar. Um arquivo é
  validado por inteiro antes de substituir o projeto.
- Q: A pessoa pode confirmar medidas (P-09)? → A: Sim, por ação explícita. Editar não confirma. Mudar o valor de uma cota confirmada exige nova confirmação.
  Cotas anteriores são preservadas, e divergências, apresentadas. Desfazer e refazer restauram também a confirmação.
- Q: O que fica parado ao mudar a largura de uma abertura (P-07)? → A: O início dela, no sentido da parede. A posição é editada à parte. Uma mudança
  incompatível é rejeitada, sem deslocar outras aberturas.
- Q: Que limites valem para desempenho? → A: Benchmarks próprios para edição geométrica. Nenhuma reconstrução da geometria por seleção, câmera ou cor.
  Nenhuma validação ou reconstrução a cada caractere. Câmera e modo preservados quando possível. Web Workers só com avaliação fundamentada.
- Q: Como tratar extensões do Geometry Core? → A: Avaliar a etapa 004.0, Geometry Editing Extension, em um PR 0 isolado.

### Session 2026-12-13 (revisão dos pontos abertos)

- Q: O que significa confirmar a posição de uma parede (P-23)? → A: Que a pessoa revisou os **valores atuais**, e não que aceitou uma operação. Ela vê a lista do que será confirmado,
  marca itens ou todos e confirma em uma só ação explícita. A lista é a mesma depois de recarregar, e uma lista desatualizada é recusada. A origem é preservada, e a
  confirmação pode ser desfeita sozinha.
- Q: E uma ponta que depende de duas paredes (P-23)? → A: Pode ser confirmada de uma vez, com as duas distâncias visíveis. Ela sempre começa desmarcada, mesmo que
  a outra parede não tenha outra ponta pendente.
- Q: Como descrever a posição para quem só tem uma trena (P-23)? → A: Pela distância livre entre paredes, como "largura do Quarto: 3,90 m".
- Q: A pessoa pode editar cotas (P-24)? → A: Sim, o valor das existentes, à mão e sem mover a geometria. Adotar o valor calculado fica fora desta versão.
- Q: Uma cota divergente e não confirmada aparece onde (P-24)? → A: No aviso principal, com texto próprio.
- Q: O que perde a confirmação em um deslocamento (P-21)? → A: Só o que mudou. Aberturas de paredes ligadas ficam paradas na casa.
- Q: As regras R-01 a R-09 são aceitas (P-22)? → A: Sim, e os quatro casos do SC-019 precisam ser recusados com motivo específico.
- Q: Como informar o deslocamento (P-28)? → A: Distância e lado, com a direção na cena e em texto. Ao redimensionar uma abertura, a ponta fixa é destacada.
- Q: Quantos passos tem o histórico (P-14)? → A: 100, sujeitos ao teto de memória. Os testes dentro e além da capacidade são separados.
- Q: Como importar e restaurar a casa original (P-17, P-20)? → A: Com confirmação e sugestão de exportar. Falha ou cancelamento preserva casa, histórico e gravação. Só se a
  gravação falhar depois da validação a pessoa pode continuar sem salvar, com uma segunda confirmação sobre perder o histórico e o risco de perder a nova casa.
- Q: O que acontece com um valor pendente (P-06)? → A: A pessoa escolhe aplicar, descartar ou continuar editando.
- Q: E no celular (P-16)? → A: A edição funciona a partir de 360 px de largura.
- Q: Unidade e valores incomuns (P-05, P-19)? → A: Metros. Sem avisos de valores incomuns nesta versão.
- Q: E os demais (P-04, P-08, P-10, P-12, P-13, P-18, P-25, P-26, P-27)? → A: Valem as recomendações originais, registradas em "Decisões de Produto".

### Session 2026-12-13 (encerramento)

- Q: Os itens não compartilhados da lista de confirmação começam marcados (FR-086)? → A: Sim. As pontas compartilhadas começam sempre desmarcadas.
- Q: O que acontece ao aplicar um valor pendente quando a pessoa pediu para desfazer (EC-44)? → A: O valor é aplicado, e nada é desfeito sem novo pedido.
- Q: O que aparece depois de apagar os dados salvos (FR-137)? → A: A casa original, com o histórico limpo e sem nova gravação até a próxima alteração.
- Q: O que acontece com a casa anterior ao continuar sem salvar (EC-71)? → A: Continua gravada até uma gravação posterior dar certo.
- **Clarificação encerrada** pelo responsável pelo produto, sem ponto de produto em aberto.

### Session 2026-12-13 (aprovação do plano)

- Q: O que acontece com a câmera da visão interna se uma edição deixar uma parede a menos de 300 mm dela? → A: Ela vai ao novo ponto de observação do mesmo ambiente, com aviso. É uma
  exceção à regra de manter a câmera parada.
- **Plano aprovado** pelo responsável, com a extensão do Geometry Core, o pacote de edição, os acréscimos ao renderer, as ADRs 0009 a 0011, os limites e as metas.

### Session 2026-12-13 (correções do `/speckit-analyze`)

- Q: Alargar uma abertura pode fazê-la alcançar outro ambiente? → A: Sim, só diante de um limite virtual, e a pessoa é informada. A regra de manter os ambientes vale para deslocamento e posição.
- Q: O que acontece com um dado danificado se a pessoa continuar? → A: A gravação fica desligada, e o dado, intacto (EC-73).
- Q: E com vários campos digitados? → A: Cada um mantém o seu valor (EC-13).

### Session 2026-12-13 (revisão do entendimento, três rodadas)

- Q: Uma edição corrige a casa ou planeja uma mudança? → A: O editor guarda **um só estado**. Não compara a situação atual com a proposta, e diz isso. Aplicar uma hipótese não a revisa, e é
  possível explorar e salvar com medidas pendentes. Comparação e orçamento diferencial ficam para outra spec.
- Q: Para quem é esta versão? → A: É fundação e demonstração. A Fixture F aparece como "Casa de exemplo", sempre visível, e a tela fala em "este projeto". Abrir um arquivo é reabrir um projeto do
  editor, e não ler uma planta. Gravação, arquivos e análise de ameaças continuam.
- Q: Há aviso ao mover paredes? → A: Sim, fixo, acessível e sem bloquear: "O editor não verifica se a parede pode ser movida na obra. Consulte um profissional habilitado."
- Q: A pessoa vê o resultado antes de mover? → A: Sim, em texto, com as distâncias livres antes e depois, pelas mesmas regras de aplicar e sem efeito no projeto. O cálculo ocorre 500 ms depois da última
  tecla ou ao sair do campo, uma vez por combinação. Se o último passou de 100 ms, só ao sair do campo ou ao aplicar.
- Q: E mudar a altura da casa toda? → A: Ação separada, "Aplicar esta altura a todas as paredes", sem janela, tudo ou nada, em um passo.
- Q: Como a tela chama "confirmar"? → A: "Marcar como revisada", "Revisar posição" e "Medidas do modelo revisadas", sem "por você". Os dados continuam com `confirmed`. Revisar não substitui medir no local.
- Q: E a cota que diverge por uma hipótese? → A: Aviso neutro, que cobre mudança em teste e medida a corrigir. Revisar não o apaga.
- Q: Como reconhecer um projeto? → A: O nome do projeto é editável. Ao trocar, a tela identifica "Projeto atual" e "Projeto do arquivo" e mostra o nome do arquivo.
- Q: Como mostrar a origem de uma medida? → A: "Informada no projeto", "Recalculada pelo editor", "Lida da planta" e "Estimada". "Restaurar a casa original" vira "Voltar ao exemplo original".
- Q: Qual o nome do arquivo exportado? → A: `casa-reforma3d-AAAA-MM-DD-HHmm.json`, em horário local, sem dado do projeto e sem garantia de ser único no mesmo minuto.
- Q: Quando ouvir alguém de fora? → A: Em 15 minutos, depois do PR 2, com quatro critérios. Sem participante, fica pendente, sem bloquear e sem declarar sucesso. O SC-014 continua à parte.
- Q: Como entregar? → A: Nos PRs já aprovados, com revisão de tamanho também no PR 2.

## Contexto e Valor

| Pergunta da Constitution           | Resposta                                                                                                                                                        |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Qual problema resolve              | Hoje a pessoa só olha a casa. Não consegue corrigir uma medida nem testar uma cor                                                                               |
| Qual valor entrega                 | Experimentar mudanças e ver o efeito nas medidas antes de gastar                                                                                                |
| Qual complexidade e risco introduz | Primeiro estado que a pessoa altera, primeiro histórico, primeira gravação e primeiro arquivo vindo de fora. O maior risco é uma mudança válida, mas indesejada |
| Como será testado                  | Edição e histórico sem navegador, com valores feitos à mão, e os fluxos completos em navegador                                                                  |
| Existe solução mais simples        | Sim, só medidas que não movem paredes. O responsável preferiu incluir o deslocamento, com regras fechadas                                                       |

## Vocabulário

Continuam valendo os termos da [SPEC-002](../002-geometry-core/spec.md#vocabulário) e da [SPEC-003](../003-procedural-3d-rendering/spec.md#vocabulário). Aqui se acrescentam:

| Termo                  | Significado                                                                                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Elemento               | O que pode ser selecionado: parede, lado de parede no trecho voltado para um ambiente ou para fora, ambiente (com o piso), porta, janela ou passagem                                 |
| Face                   | Um dos dois lados de uma parede. Um lado pode dar para vários ambientes                                                                                                              |
| Trecho de face         | A parte de uma face voltada para um só ambiente ou para o exterior                                                                                                                   |
| Alteração              | Mudança no projeto pedida pela pessoa. Está **pendente** enquanto é digitada, e depois é **confirmada** ou **rejeitada**                                                             |
| Estado candidato       | Cópia do projeto com a alteração aplicada, ainda não aceita                                                                                                                          |
| Alteração confirmada   | Aceita pela validação completa. Substitui o projeto atual e entra no histórico. **Não** quer dizer que a medida foi confirmada                                                       |
| Medida confirmada      | Medida cujo valor atual alguém declarou ter revisado (SPEC-002, `confirmed`). **Na tela, chama-se "revisada"**. Não quer dizer que foi medida no local, nem que combina com as cotas |
| Revisar                | Na tela, o ato de confirmar uma medida: registra a revisão do valor atual, sem mudá-lo                                                                                               |
| Prévia do deslocamento | Texto com as distâncias livres antes e depois, calculado sem mudar o projeto                                                                                                         |
| Casa de exemplo        | A Fixture F e tudo o que se edita a partir dela nesta versão                                                                                                                         |
| Cota                   | Distância informada entre duas faces do mesmo ambiente. Serve para conferir o desenho e nunca o altera (SPEC-002)                                                                    |
| Distância livre        | Distância entre as faces de duas paredes, como uma trena mediria. Descreve a posição de uma parede                                                                                   |
| Posição pendente       | Ponta de parede ou de limite virtual, ou posição de abertura, ainda não confirmada                                                                                                   |
| Ponta compartilhada    | Ponta de parede em um encontro com outra parede. A posição dela depende das duas                                                                                                     |
| Operação simples       | Muda uma propriedade de um elemento sem mover a ponta de nenhuma parede: altura, espessura, medidas e posição de uma abertura, nome e cor                                            |
| Operação de planta     | Move pontas de paredes, e com isso ambientes, encontros, limites virtuais e aberturas                                                                                                |
| Mudança de topologia   | Cria, remove, une ou divide paredes, ambientes ou aberturas, ou muda que paredes limitam um ambiente                                                                                 |
| Aparência              | Cores escolhidas pela pessoa. Faz parte do projeto, separada da geometria                                                                                                            |
| Intenção               | O que uma operação declara que muda. Um resultado válido que mude outra coisa não corresponde à intenção e é rejeitado                                                               |
| Parede ligada          | Parede com uma ponta apoiada na parede que se desloca                                                                                                                                |
| Histórico              | Sequência de alterações confirmadas que podem ser desfeitas e refeitas                                                                                                               |

## User Scenarios & Testing _(mandatory)_

| Prioridade | Histórias                                      | Motivo                                                                 |
| ---------- | ---------------------------------------------- | ---------------------------------------------------------------------- |
| P1         | US-001, US-002, US-003, US-004, US-005, US-006 | Formam o menor editor útil: escolher, entender, mudar, pintar e voltar |
| P2         | US-007, US-008, US-009, US-010                 | Ampliam o que pode ser mudado e protegem o trabalho feito              |
| P3         | US-011                                         | Serve às próximas specs. Suas fronteiras valem desde a primeira etapa  |

Dependências: a US-002 depende da US-001, e as demais, das duas. A US-006 pode ser demonstrada só com a US-003, mas a edição já nasce preparada para o
histórico.

### User Story 1 — Selecionar um elemento da casa (Priority: P1) · US-001

Como usuário, quero escolher uma parede, um lado dela, um ambiente ou uma abertura, para saber o que é e o que posso mudar.

**Why this priority**: todas as outras ações partem de um elemento escolhido.

**Independent Test**: na Fixture F, selecionar cada tipo de elemento pela cena e pela lista, e conferir o que o painel identifica.

**Acceptance Scenarios**:

1. **Given** a visão 3D, **When** a pessoa clica no lado de uma parede voltado para o quarto, **Then** esse lado fica destacado, e o painel diz que é a
   parede, qual é o lado e para que ambiente dá, sem mostrar identificadores internos.
2. **Given** a parede entre a sala e o quarto, **When** a pessoa seleciona um lado e depois o outro, **Then** o painel mostra a mesma parede com lados
   diferentes, e a casa continua a ter uma só parede ali.
3. **Given** um lado selecionado, **When** a pessoa escolhe a parede inteira, **Then** a parede passa a ser a seleção, e voltar ao lado é possível.
4. **Given** a visualização em qualquer modo, **When** a pessoa usa só o teclado e a lista de elementos, **Then** seleciona qualquer elemento da casa,
   com o mesmo resultado do clique.
5. **Given** um elemento selecionado, **When** a pessoa cancela a seleção, **Then** o destaque some e o painel volta ao resumo da casa.
6. **Given** a visão 3D, **When** a pessoa arrasta para girar, começando e terminando sobre uma parede, **Then** a câmera gira e a seleção não muda.
7. **Given** uma parede oculta na frente da casa, **When** a pessoa clica onde ela estaria, **Then** seleciona o que está visível atrás, e nunca a parede
   que não aparece.
8. **Given** qualquer sequência de seleções, **When** os dados do projeto são comparados com os de antes, **Then** são iguais, e o histórico está vazio.

---

### User Story 2 — Entender as medidas do que selecionei (Priority: P1) · US-002

Como usuário, quero ver as medidas do elemento selecionado em unidades que conheço, para entender o que ele é e em que posso confiar.

**Why this priority**: entrega valor mesmo sem edição e evita mudanças às cegas.

**Independent Test**: selecionar cada elemento da Fixture F e comparar os valores do painel com a análise do Geometry Core.

**Acceptance Scenarios**:

1. **Given** uma parede selecionada, **When** a pessoa lê o painel, **Then** encontra altura, espessura e comprimento, e os ambientes de cada lado.
2. **Given** o quarto selecionado, **When** a pessoa lê o painel, **Then** encontra nome, área útil de 14,00 m², perímetro de 15,00 m e as aberturas dele.
3. **Given** uma janela selecionada, **When** a pessoa lê o painel, **Then** encontra tipo, largura, altura, distância do chão e área do vão.
4. **Given** qualquer elemento, **When** a pessoa compara os campos, **Then** distingue, sem depender só da cor, o que pode mudar do que é calculado.
5. **Given** uma medida não confirmada, **When** ela aparece no painel, **Then** isso está dito em texto.
6. **Given** uma passagem selecionada, **When** a pessoa lê o painel, **Then** o nome é "Passagem", e não "Porta".

---

### User Story 3 — Mudar uma medida com segurança (Priority: P1) · US-003

Como usuário, quero mudar uma medida e ver a casa atualizada, para testar uma ideia ou corrigir um erro.

**Why this priority**: é a essência do editor.

**Independent Test**: na Fixture F, mudar a altura de uma parede e a largura de uma porta, e conferir cena, medidas e dados gravados com valores feitos à mão.

**Acceptance Scenarios**:

1. **Given** uma parede interna de 2,70 m de altura, **When** a pessoa informa 3,00 m e aplica, **Then** só a altura dela muda, a cena mostra a nova altura,
   e as áreas úteis dos ambientes não mudam.
2. **Given** a porta do quarto com 0,80 m, **When** a pessoa informa 0,90 m e aplica, **Then** a largura muda, o início da porta continua no lugar, e a
   interface mostrou antes, na cena e em texto, a ponta fixa e o lado para onde ela cresceria.
3. **Given** um valor digitado e ainda não aplicado, **When** a pessoa desiste, **Then** o campo volta ao valor atual e a casa nunca mudou.
4. **Given** uma alteração confirmada, **When** a cena é atualizada, **Then** câmera, modo, seleção, ocultação e sombras continuam como estavam.
5. **Given** uma alteração que muda outros elementos, **When** ela é aplicada, **Then** a pessoa lê quais foram afetados.
6. **Given** uma medida editada e aplicada, **When** a pessoa a confirma em uma ação separada, **Then** ela passa a confirmada, com valor e origem iguais, e
   desfazer devolve o estado não confirmado.
7. **Given** duas aberturas na mesma parede, **When** alargar uma invadiria a outra, **Then** a mudança é rejeitada e nenhuma das duas se move.
8. **Given** um valor digitado e não aplicado, **When** a pessoa seleciona outro elemento, **Then** escolhe entre aplicar, descartar e continuar editando, e nada é perdido em
   silêncio.
9. **Given** uma cota confirmada de 4,00 m e 3,90 m no desenho, **When** a pessoa muda a cota para 4,05 m, **Then** nenhuma parede se move, a cota passa a não confirmada, e o
   aviso principal continua a dizer que ela difere do desenho, agora em 0,15 m.
10. **Given** oito paredes de 2,70 m, **When** a pessoa digita 3,00 m na altura de uma delas e escolhe "Aplicar esta altura a todas as paredes", **Then** lê antes quantas mudam, as oito
    mudam em um só passo, e só as alturas mudadas deixam de ser revisadas.
11. **Given** a mesma altura digitada, **When** a pessoa tecla `Enter` no campo, **Then** só a parede selecionada muda.

---

### User Story 4 — Entender por que uma mudança não foi aceita (Priority: P1) · US-004

Como usuário, quero saber por que uma mudança não é possível, para corrigir o valor sem estragar o projeto.

**Why this priority**: sem isso, o editor ou aceita casas impossíveis ou recusa sem explicação.

**Independent Test**: tentar cada alteração inválida da tabela "Operações e o Contrato Atual" e conferir mensagem, projeto e histórico.

**Acceptance Scenarios**:

1. **Given** a parede sul, com uma porta de 2,10 m, **When** a pessoa pede altura de 2,00 m, **Then** a mudança é recusada, a mensagem cita a porta e a janela que
   não cabem e o limite em metros, e a casa continua igual.
2. **Given** a porta do quarto, **When** a pessoa a desloca até o encontro com outra parede, **Then** a mudança é recusada, com o motivo em linguagem comum.
3. **Given** um campo de medida, **When** a pessoa digita letras, deixa vazio, usa zero, um valor negativo ou um número enorme, **Then** o erro aparece junto
   ao campo, e nada é aplicado.
4. **Given** uma mudança recusada, **When** a pessoa consulta o histórico, **Then** ela não está lá, e desfazer volta à última mudança aceita.
5. **Given** uma mudança recusada, **When** a pessoa corrige o valor, **Then** não precisa digitar de novo o que já estava certo.

---

### User Story 5 — Pintar paredes e pisos (Priority: P1) · US-005

Como usuário, quero escolher a cor de cada lado de uma parede e do piso, para ver como a casa ficaria.

**Why this priority**: é o uso mais frequente para quem reforma, e o de menor risco para as medidas.

**Independent Test**: pintar os dois lados da parede entre sala e quarto com cores diferentes, e conferir que nenhuma medida mudou.

**Acceptance Scenarios**:

1. **Given** uma parede compartilhada, **When** a pessoa pinta um lado de verde e o outro de branco, **Then** cada lado aparece com a sua cor.
2. **Given** um lado selecionado, **When** a pessoa escolhe uma cor da paleta ou informa uma própria, **Then** a cor aparece na cena e no painel, com nome
   ou código em texto.
3. **Given** um lado pintado, **When** a pessoa restaura a aparência padrão, **Then** a cor original volta, e isso pode ser desfeito.
4. **Given** um ambiente selecionado, **When** a pessoa pinta todas as paredes dele, **Then** só os trechos voltados para ele mudam, em uma única ação do
   histórico.
5. **Given** qualquer mudança de cor, **When** medidas, áreas e perímetros são comparados com os de antes, **Then** são idênticos.

---

### User Story 6 — Desfazer e refazer (Priority: P1) · US-006

Como usuário, quero voltar atrás e refazer, para experimentar sem medo.

**Why this priority**: a Constitution exige ações corrigíveis, e mudanças válidas também podem ser indesejadas.

**Independent Test**: fazer dez alterações misturadas, desfazer todas e refazer todas, comparando o projeto em cada passo.

**Acceptance Scenarios**:

1. **Given** três alterações, de medida, de cor e de nome, **When** a pessoa desfaz três vezes, **Then** elas saem na ordem inversa, e o projeto fica igual ao
   inicial.
2. **Given** duas alterações desfeitas, **When** a pessoa refaz, **Then** voltam na ordem original.
3. **Given** uma alteração desfeita, **When** a pessoa faz outra mudança, **Then** não há mais o que refazer.
4. **Given** nada a desfazer ou refazer, **When** a pessoa olha os botões, **Then** estão indisponíveis.
5. **Given** mudanças de câmera, modo e seleção entre duas alterações, **When** a pessoa desfaz, **Then** só a alteração do projeto volta.
6. **Given** uma alteração a desfazer, **When** a pessoa lê o botão ou o aviso, **Then** sabe qual mudança será ou foi desfeita.
7. **Given** mais alterações do que o histórico comporta, **When** a pessoa desfaz até o fim, **Then** volta até a mais antiga ainda disponível, e os botões dizem que não há
   mais o que desfazer.

---

### User Story 7 — Ajustar portas, janelas, passagens e nomes (Priority: P2) · US-007

Como usuário, quero mudar a posição e o tamanho de uma abertura e o nome de um ambiente, para a casa ficar como a minha.

**Why this priority**: amplia a US-003 com o mesmo mecanismo.

**Independent Test**: mover uma janela, mudar a distância dela do chão e renomear um ambiente da Fixture F.

**Acceptance Scenarios**:

1. **Given** uma janela, **When** a pessoa muda a distância do chão, **Then** ela sobe ou desce com o mesmo tamanho, dentro da altura da parede.
2. **Given** uma porta ou passagem, **When** a pessoa abre o painel, **Then** não há campo de distância do chão, porque ela sempre parte da base da parede.
3. **Given** uma abertura, **When** a pessoa muda a posição, **Then** a medida é contada a partir de uma referência visível e nomeada, e não do "início" da
   parede, que a pessoa não conhece.
4. **Given** um ambiente, **When** a pessoa o renomeia, **Then** o novo nome aparece na cena, na lista e nos avisos, e é o mesmo ambiente, com cores e
   medidas preservadas.
5. **Given** um nome vazio, só com espaços ou longo demais, **When** a pessoa aplica, **Then** é recusado com o motivo.
6. **Given** o projeto aberto, **When** a pessoa muda o nome dele, **Then** o novo nome aparece na barra, na gravação e no arquivo, em um passo que pode ser desfeito, e o rótulo "Casa de
   exemplo" continua.

---

### User Story 8 — Mudar a posição de uma parede (Priority: P2) · US-008

Como usuário, quero deslocar uma parede para deixar um ambiente maior ou menor, e ver o que acontece com os vizinhos.

**Why this priority**: é a mudança mais desejada em uma reforma e a mais arriscada.

**Independent Test**: deslocar a parede entre sala e quarto da Fixture F em 0,10 m e conferir áreas, junções, limite virtual, aberturas
e aviso de cota.

**Acceptance Scenarios**:

1. **Given** a parede entre sala e quarto, **When** a pessoa informa 0,10 m, escolhe o lado do quarto, vê a direção na cena e em texto e aplica, **Then** sala e cozinha crescem, quarto e lavanderia
   diminuem, nenhum encontro se abre, e a pessoa lê quais ambientes mudaram.
2. **Given** a mesma mudança, **When** há uma medida informada de 4,00 m para a largura do quarto, **Then** ela continua no projeto, e a interface avisa que não
   combina mais com o desenho.
3. **Given** uma parede deslocada até encostar em outra ou deixar uma porta sem espaço, **When** a pessoa aplica, **Then** a mudança inteira é recusada.
4. **Given** portas e janelas em paredes ligadas à que se move, **When** a mudança é aplicada, **Then** elas ficam no mesmo lugar da casa,
   e só a posição que precisou ser recalculada deixa de ser confirmada.
5. **Given** a parede entre a lavanderia e o banheiro, **When** a pessoa a desloca 1,50 m para o lado do banheiro, e a porta do banheiro passaria a
   abrir para outro ambiente, **Then** a mudança é rejeitada com esse motivo, embora a planta resultante seja geometricamente válida.
6. **Given** uma divisória parcial, uma parede diagonal ou uma parede com vizinha fora das regras, **When** a pessoa a seleciona, **Then** o painel diz que ela
   não pode ser deslocada e por quê, sem oferecer o campo.
7. **Given** um deslocamento confirmado, **When** a pessoa desfaz, **Then** paredes, limites virtuais, aberturas, cotas e confirmações voltam juntos.
8. **Given** a parede deslocada, **When** a pessoa abre "Revisar posição", **Then** vê cada medida pendente com valor atual e origem, em distâncias livres, ajusta
   a seleção e confirma as que revisou em uma só ação. O que não marcou continua pendente.
9. **Given** só a parede central deslocada, sem outra ponta pendente nas paredes que ela encontra, **When** a pessoa abre "Revisar posição", **Then** toda ponta compartilhada
   aparece desmarcada, com as distâncias às duas paredes, e só é confirmada se a pessoa a marcar.
10. **Given** a parede central deslocada e, depois, a parede acima do quarto, **When** a pessoa recarrega a página e abre "Revisar posição" da central, **Then** a ponta comum às
    duas também aparece desmarcada, com as duas distâncias e o aviso de que a outra parede tem outra ponta pendente.
11. **Given** uma confirmação de posição, **When** a pessoa a desfaz, **Then** as medidas voltam a pendentes, e a parede continua onde está.
12. **Given** a parede central selecionada, **When** a pessoa digita 0,10 m, escolhe o lado do quarto e para de digitar, **Then** lê "Quarto: 4,00 → 3,90 m" e as demais distâncias, e projeto,
    cena, histórico e gravação não mudam.
13. **Given** uma prévia à vista, **When** a pessoa muda o valor ou o lado, **Then** ela some na hora. Se o novo deslocamento não for possível, aparece o motivo.
14. **Given** o campo de mover parede, **When** ele aparece, **Then** o aviso de consultar um profissional habilitado está ao lado dele e é lido por leitor de tela, sem impedir a ação.

---

### User Story 9 — Guardar, reabrir, exportar e importar a casa (Priority: P2) · US-009

Como usuário, quero fechar o navegador e encontrar minhas mudanças depois, para continuar de onde parei.

**Why this priority**: evita perda de trabalho, que a Constitution manda prevenir. Exportar é a única cópia que não depende do navegador.

**Independent Test**: editar, fechar, reabrir e comparar geometria, nomes e cores. Depois, danificar o dado gravado e reabrir. Exportar,
voltar ao exemplo original e importar o arquivo.

**Acceptance Scenarios**:

1. **Given** uma casa editada e salva, **When** a pessoa reabre a página no mesmo navegador, **Then** encontra a mesma casa, sem nenhuma diferença.
2. **Given** a página aberta, **When** a pessoa procura a situação da gravação, **Then** lê se está salva, salvando, com mudanças ainda não salvas ou com falha, e que os dados ficam só neste
   navegador e podem ser perdidos se ele for limpo.
3. **Given** um dado gravado danificado ou de versão desconhecida, **When** a página abre, **Then** nada é apresentado como a casa da pessoa, o dado não é
   apagado nem corrigido em silêncio, e ela escolhe o que fazer.
4. **Given** falta de espaço ou armazenamento bloqueado, **When** a gravação falha, **Then** a pessoa é avisada e continua editando.
5. **Given** uma casa salva, **When** a pessoa pede para apagá-la, **Then** confirma antes, e nada resta no navegador.
6. **Given** uma casa editada, **When** a pessoa a exporta e importa o arquivo, **Then** recebe a mesma casa, com geometria, cores, nomes, cotas e confirmações.
7. **Given** um arquivo inválido, grande demais, de outra versão ou de outro tipo, **When** a pessoa o importa, **Then** ele é recusado com o motivo, e a casa
   atual continua intacta, na tela e no navegador.
8. **Given** um arquivo válido, **When** a pessoa o importa, **Then** lê que casa será trocada e que o histórico será limpo, recebe
   a sugestão de exportar a atual e confirma antes da substituição.
9. **Given** a página recarregada, **When** a pessoa olha desfazer e refazer, **Then** estão indisponíveis, e a casa é a última salva.
10. **Given** uma importação ou restauração confirmada, **When** a gravação falha, **Then** a casa, o histórico e a gravação anteriores continuam, e a pessoa só segue com a nova
    casa sem salvar depois de uma segunda confirmação explícita.
11. **Given** um arquivo cujo projeto tem o mesmo nome do atual, **When** a pessoa o abre, **Then** distingue "Projeto atual" de "Projeto do arquivo", lê o nome do arquivo e é avisada da
    substituição do mesmo jeito.

---

### User Story 10 — Editar sem mouse e sem ver a cena (Priority: P2) · US-010

Como usuário que usa teclado ou leitor de tela, quero fazer as mesmas mudanças, para planejar a casa sem depender da imagem.

**Why this priority**: os requisitos valem desde a primeira etapa. A história reúne a conferência do fluxo completo.

**Independent Test**: só com o teclado, selecionar uma parede, mudar a altura, pintar um lado, desfazer e refazer.

**Acceptance Scenarios**:

1. **Given** a página aberta, **When** a pessoa usa só o teclado, **Then** conclui todas as ações de edição, com foco sempre visível e ordem lógica.
2. **Given** uma alteração aceita ou recusada, **When** o resultado aparece, **Then** é anunciado uma vez, sem tirar o foco do campo.
3. **Given** um dispositivo sem suporte à cena 3D, **When** a pessoa seleciona pela lista e edita, **Then** as medidas e os avisos são atualizados em texto.

---

### User Story 11 — Construir sobre a base de edição (Priority: P3) · US-011

Como desenvolvedor, quero um contrato de edição independente da interface, para que móveis, decoração, validação espacial e orçamento usem o mesmo caminho.

**Why this priority**: o valor aparece nas próximas specs.

**Independent Test**: sem navegador, aplicar, recusar, desfazer e refazer alterações, só pela interface pública.

**Acceptance Scenarios**:

1. **Given** um projeto válido, **When** a mesma sequência de alterações é aplicada duas vezes, **Then** os resultados são iguais.
2. **Given** um projeto editado, **When** é gravado em texto e lido pelo Geometry Core, **Then** continua válido e equivalente.
3. **Given** o código da base de edição, **When** as verificações automáticas rodam, **Then** nenhuma regra geométrica depende de interface ou de cena.

### Edge Cases

**Seleção**

| #     | Situação                                                                                                   | Comportamento esperado                                                                                                                                                                                                                                                                                                                                |
| ----- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-01 | Vários elementos sob o ponteiro                                                                            | Vale o visível mais próximo                                                                                                                                                                                                                                                                                                                           |
| EC-02 | Clique no vidro ou na moldura                                                                              | Seleciona a janela ou a porta, e não o que está atrás                                                                                                                                                                                                                                                                                                 |
| EC-03 | Passagem, que não tem moldura                                                                              | Selecionável pelas superfícies do vão, pela soleira e pela lista                                                                                                                                                                                                                                                                                      |
| EC-04 | Clique no topo de uma parede ou na marca de uma parede oculta                                              | Seleciona a parede inteira                                                                                                                                                                                                                                                                                                                            |
| EC-05 | Parede oculta escolhida na lista                                                                           | Selecionada. A marca no chão é destacada, e o painel diz que ela está oculta e como mostrá-la                                                                                                                                                                                                                                                         |
| EC-06 | Parede selecionada que some ao girar a câmera                                                              | Continua selecionada, como no EC-05                                                                                                                                                                                                                                                                                                                   |
| EC-07 | Elemento fora do ambiente atual, na visão interna                                                          | Selecionável pela lista. A câmera não muda sozinha, e o painel diz que ele pode não estar à vista                                                                                                                                                                                                                                                     |
| EC-08 | Clique fora da casa                                                                                        | Cancela a seleção                                                                                                                                                                                                                                                                                                                                     |
| EC-09 | Divisória parcial, com os dois lados no mesmo ambiente                                                     | Os dois lados são distinguíveis na lista e na cena, apesar do mesmo ambiente                                                                                                                                                                                                                                                                          |
| EC-10 | Parede com lado voltado para espaço fechado sem ambiente declarado                                         | O lado é descrito assim, sem inventar nome, e mantém a cor padrão                                                                                                                                                                                                                                                                                     |
| EC-11 | Elementos com a mesma descrição, como duas janelas do mesmo quarto                                         | Diferenciados em texto, sempre na mesma ordem                                                                                                                                                                                                                                                                                                         |
| EC-12 | Ambientes com o mesmo nome                                                                                 | Aceito. São diferenciados na lista                                                                                                                                                                                                                                                                                                                    |
| EC-13 | Ação que perderia valores pendentes: trocar ou cancelar a seleção, exportar, importar, restaurar ou apagar | A pessoa escolhe aplicar, descartar ou continuar editando. Vale também para o nome do projeto e para as cotas. Passar de um campo a outro que continue na tela e mover a câmera não perguntam nada, e cada campo mantém o seu valor. Com mais de um, "Aplicar" segue a ordem da tela, primeiro a barra e depois o painel, e para no primeiro recusado |

**Valores digitados**

| #     | Situação                                                    | Comportamento esperado                                               |
| ----- | ----------------------------------------------------------- | -------------------------------------------------------------------- |
| EC-14 | `2,75` ou `2.75`                                            | O mesmo valor: 2,75 m                                                |
| EC-15 | `1.500` ou `1,500`                                          | Ambos são 1,5 m, e nunca 1.500 m. O valor entendido é mostrado       |
| EC-16 | `1.234,5`, dois separadores, letras, `1e3`, `NaN`, infinito | Recusado junto ao campo                                              |
| EC-17 | Mais precisão que o milímetro, como `2,7005`                | Recusado, com a explicação. Não é arredondado em silêncio            |
| EC-18 | Medida atual com fração de milímetro, como em uma diagonal  | Exibida arredondada. Abrir e sair do campo não muda o valor guardado |
| EC-19 | Valor igual ao atual                                        | Nenhuma alteração e nenhum item no histórico                         |
| EC-20 | Valor aceito pelo formato, mas incomum, como parede de 1 cm | Aceito, sem aviso. O editor não afirma que é adequado para obra      |

**Geometria**

| #     | Situação                                                                                                          | Comportamento esperado                                                                                                                                                                                                           |
| ----- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-21 | Espessura de uma parede compartilhada                                                                             | Cresce metade para cada lado, e os dois ambientes perdem área. A pessoa é informada                                                                                                                                              |
| EC-22 | Altura menor que uma abertura da parede                                                                           | Recusada, com as aberturas em conflito. Nenhuma é reduzida                                                                                                                                                                       |
| EC-23 | Altura diferente da vizinha                                                                                       | Aceita. A parte exposta aparece fechada, como já faz a SPEC-003                                                                                                                                                                  |
| EC-24 | Comprimento de uma parede                                                                                         | É só leitura. Na Fixture F, esticar só a parede sul é **aceito** pelo Geometry Core e deixa um pedaço sobrando para fora                                                                                                         |
| EC-25 | Divisória parcial                                                                                                 | Não se desloca nem muda de comprimento por ação direta. Se a parede em que se apoia se desloca, a ponta apoiada acompanha                                                                                                        |
| EC-26 | Parede deslocada com aberturas em paredes ligadas                                                                 | As aberturas ficam no mesmo lugar da casa. Se só o fim da parede ligada mudou, a posição mantém valor, origem e confirmação. Se o início recuou 0,20 m, a posição passa de 1,00 m a 1,20 m, com origem derivada e não confirmada |
| EC-27 | Parede deslocada com vizinha diagonal ou em linha reta                                                            | Rejeitado: levar a ponta mudaria o ângulo da vizinha                                                                                                                                                                             |
| EC-28 | Parede deslocada para além de outra parede, encontro ou abertura                                                  | Rejeitado inteiro, com um motivo principal, mesmo que o resultado seja geometricamente válido                                                                                                                                    |
| EC-29 | Ambiente em L, com duas paredes no mesmo lado                                                                     | Só a parede escolhida se desloca. As ligadas a ela crescem ou encolhem                                                                                                                                                           |
| EC-30 | Uma alteração junta várias entidades, e uma delas falha                                                           | Nenhuma é aplicada                                                                                                                                                                                                               |
| EC-31 | Alteração que aproxima o projeto de um limite de complexidade                                                     | Vale a recusa do Geometry Core ou da cena. Um projeto que não pode ser desenhado não é confirmado                                                                                                                                |
| EC-32 | Ambiente que perde o ponto da visão interna enquanto é visto por dentro                                           | Volta à visão 3D, com a explicação. A alteração continua válida                                                                                                                                                                  |
| EC-54 | Abertura alargada até uma junção, outra abertura ou o fim da parede                                               | Rejeitado. Nenhuma abertura é deslocada ou reduzida. O início da abertura editada não muda                                                                                                                                       |
| EC-55 | Posição de uma porta mudada para outro trecho da mesma parede                                                     | Rejeitado se ela passar a ligar outros ambientes, mesmo com planta válida. Na Fixture F, a porta do quarto poderia ir parar entre cozinha e lavanderia                                                                           |
| EC-56 | Parede externa deslocada                                                                                          | Aceito pelas mesmas regras. A casa muda de tamanho, e a câmera não salta                                                                                                                                                         |
| EC-57 | Parede ligada que encolheria até sumir ou inverter o sentido                                                      | Rejeitado                                                                                                                                                                                                                        |
| EC-74 | Altura para todas em que uma abertura não cabe                                                                    | Nenhuma parede muda. A recusa cita a parede e a abertura que impedem                                                                                                                                                             |
| EC-75 | Altura para todas, com paredes de alturas diferentes                                                              | O resumo destaca o intervalo atual e que pode haver uma mureta. Não há janela de confirmação                                                                                                                                     |
| EC-76 | Altura para todas igual à atual de todas                                                                          | Ação indisponível, com o motivo. Nenhum passo                                                                                                                                                                                    |
| EC-77 | Prévia de um deslocamento recusado                                                                                | Mostra o mesmo motivo que aplicar mostraria. Nenhuma distância anterior fica à vista                                                                                                                                             |
| EC-78 | Valor, lado, parede ou projeto muda com uma prévia à espera ou à vista                                            | Ela é cancelada ou apagada na hora. Um resultado de outra combinação nunca aparece                                                                                                                                               |
| EC-79 | Projeto pesado, com o último cálculo acima de 100 ms                                                              | A prévia só ocorre ao sair do campo ou ao aplicar. O primeiro cálculo e a saída do campo ainda podem parar a página por um instante                                                                                              |
| EC-80 | Aplicar com a prévia da mesma combinação pronta                                                                   | O resultado é aproveitado, e há uma só aplicação. Sair do campo nunca aplica                                                                                                                                                     |
| EC-72 | Edição que deixa uma parede a menos de 300 mm da câmera da visão interna, com o ambiente ainda visível por dentro | A câmera vai ao novo ponto de observação do mesmo ambiente, e a pessoa é avisada. O modo e o ambiente não mudam. Com 300 mm ou mais, a câmera não se move                                                                        |

**Medidas confirmadas**

| #     | Situação                                                                                   | Comportamento esperado                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-33 | Medida confirmada é editada                                                                | Passa a não confirmada, com origem "usuário". Desfazer devolve valor, origem e confirmação                                                   |
| EC-34 | Edição muda a distância de uma cota confirmada em até 1 cm                                 | A cota continua compatível, e a medida editada aparece como não confirmada. A tolerância não esconde a edição                                |
| EC-35 | Edição deixa uma cota, confirmada ou não, a mais de 1 cm                                   | Aceita, com aviso. A cota não é mudada nem removida                                                                                          |
| EC-36 | Edição geométrica ou da cota faz a diferença voltar a até 1 cm                             | O aviso de divergência some. Nenhuma medida é confirmada por isso                                                                            |
| EC-58 | Parede deslocada em uma casa toda confirmada                                               | Na Fixture F, deslocar a parede central deixa os cinco ambientes com medidas não confirmadas, porque as pontas mudaram. A interface diz isso |
| EC-59 | Medida confirmada e depois desfeita e refeita                                              | A confirmação acompanha o passo do histórico                                                                                                 |
| EC-66 | Valor muda enquanto a lista de confirmação está aberta, como por desfazer ou por outra aba | A confirmação é recusada inteira, com explicação, e a lista é refeita                                                                        |
| EC-67 | Pendência anterior ao deslocamento, na mesma parede                                        | Aparece na lista como as demais, com valor e origem. O editor não diz que operação a causou                                                  |
| EC-68 | Distância livre que depende de uma espessura não confirmada                                | A lista diz isso. Confirmar a posição não confirma a espessura                                                                               |
| EC-69 | Cota editada que passa a contradizer outra do mesmo trecho                                 | Aceita. As duas são mostradas, e a outra não muda                                                                                            |
| EC-70 | Cotas divergentes confirmadas e não confirmadas ao mesmo tempo                             | Os dois avisos principais aparecem, cada um com o seu texto                                                                                  |
| EC-81 | Cota que difere do desenho por uma mudança em teste                                        | Aviso neutro, com trecho, valores, diferença e se foi revisada. Revisar a cota não o apaga                                                   |
| EC-82 | Casa de exemplo recém-aberta, com tudo revisado nos dados                                  | "Medidas do modelo revisadas", sem dizer por quem                                                                                            |

**Aparência e histórico**

| #     | Situação                                                             | Comportamento esperado                                                                                                                                                                                                                      |
| ----- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-37 | Parede pintada é deslocada ou muda de medida                         | A cor continua no mesmo lado e voltada para o mesmo ambiente                                                                                                                                                                                |
| EC-38 | Trecho dividido por uma divisória, como o lado da sala na parede sul | Os dois pedaços têm a mesma cor: não há no domínio como distingui-los de forma estável (L-05)                                                                                                                                               |
| EC-39 | Cor igual à do topo ou do fundo                                      | Aceita. A planta continua legível pelo topo, pelos nomes e pelo destaque                                                                                                                                                                    |
| EC-40 | Piso pintado da mesma cor do ambiente vizinho sem parede             | Aceito. Os nomes e a lista continuam a distinguir os dois                                                                                                                                                                                   |
| EC-41 | Arraste contínuo no seletor de cor                                   | Uma só alteração no histórico                                                                                                                                                                                                               |
| EC-42 | Histórico cheio, por passos ou por memória                           | Só as alterações mais antigas saem, na ordem. O projeto atual não muda, e desfazer para na mais antiga disponível                                                                                                                           |
| EC-43 | Desfazer com um elemento selecionado                                 | A seleção continua. O painel mostra os valores restaurados                                                                                                                                                                                  |
| EC-44 | Desfazer ou refazer, pelo botão, com um valor pendente               | A pessoa escolhe primeiro o que fazer com o valor. Se descartar, a ação pedida acontece. Se aplicar, o valor vira a alteração mais recente, e nada é desfeito sem novo pedido. Se continuar editando, ou se o valor for recusado, nada muda |
| EC-45 | Atalho de desfazer dentro de um campo de texto                       | Vale para o texto do campo, como a pessoa espera                                                                                                                                                                                            |
| EC-60 | Parede com o sentido invertido                                       | As cores continuam voltadas para os mesmos ambientes. Nenhuma operação do editor inverte paredes, mas o contrato precisa garantir                                                                                                           |

**Gravação, arquivos e ambiente**

| #     | Situação                                                                  | Comportamento esperado                                                                                                                                                                                                                      |
| ----- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-46 | A mesma casa aberta em duas abas                                          | Nenhuma aba sobrescreve a outra em silêncio                                                                                                                                                                                                 |
| EC-47 | Página fechada durante a gravação                                         | Fica a versão anterior ou a nova, nunca uma mistura                                                                                                                                                                                         |
| EC-48 | Navegação privada, armazenamento bloqueado ou cheio                       | Edição continua, com aviso persistente de que nada será guardado                                                                                                                                                                            |
| EC-49 | Dado gravado com geometria válida e cores inválidas, ou o contrário       | Tratado como danificado. Nada é descartado em silêncio                                                                                                                                                                                      |
| EC-50 | Cor gravada para parede ou ambiente inexistente                           | Como EC-49                                                                                                                                                                                                                                  |
| EC-51 | Perda do contexto gráfico durante a edição                                | Projeto, seleção e histórico preservados. A cena volta com as cores                                                                                                                                                                         |
| EC-52 | Projeto vazio, inválido, incompleto ou rascunho                           | Vale a SPEC-003. Não há edição                                                                                                                                                                                                              |
| EC-53 | Dezenas de alterações seguidas                                            | Nenhum crescimento contínuo de memória ou de recursos gráficos                                                                                                                                                                              |
| EC-61 | Importação ou restauração cancelada, recusada ou com falha de gravação    | Nada muda: projeto, histórico, seleção e gravação, salvo a segunda confirmação do EC-71                                                                                                                                                     |
| EC-62 | Arquivo com milhares de itens, muito grande ou feito para travar a página | Recusado pelo tamanho e pelos limites antes de ser interpretado por inteiro                                                                                                                                                                 |
| EC-63 | Arquivo com campo desconhecido, nome com marcação ou cor fora do formato  | Recusado, ou mostrado só como texto no caso do nome. Nada é executado nem descartado em silêncio                                                                                                                                            |
| EC-64 | Exportar com um valor pendente                                            | Vale a escolha do EC-13. O arquivo traz só o último estado confirmado                                                                                                                                                                       |
| EC-65 | Exportar quando a gravação local falhou                                   | Funciona, e é a saída sugerida no aviso de falha                                                                                                                                                                                            |
| EC-71 | Casa nova validada, mas o navegador não consegue gravar                   | Por padrão, fica tudo como estava. Com a segunda confirmação, a casa nova abre sem salvar, o histórico é limpo, e o aviso de falha permanece. A casa anterior continua gravada até uma gravação posterior dar certo, e a pessoa é informada |
| EC-73 | Dado gravado danificado, e a pessoa escolhe continuar sem salvar          | Nenhuma alteração é gravada, e o dado danificado fica intacto. Importar ou restaurar avisa, na confirmação, que ele será substituído. É diferente do EC-71, em que a próxima gravação substitui a casa anterior                             |
| EC-83 | Dois arquivos exportados no mesmo minuto                                  | Podem ter o mesmo nome. Quem os separa é o navegador ou a pessoa                                                                                                                                                                            |
| EC-84 | Nome de arquivo longo ou com marcação                                     | Aparece só como texto, cortado se preciso. Não é prova do conteúdo                                                                                                                                                                          |

## Requirements _(mandatory)_

Convenção: **DEVE** = obrigatório; **DEVERIA** = recomendação forte, com desvio justificado no plano. Identificadores: `FR` (funcional), `SEC`
(segurança e privacidade), `NFR` (não funcional), `D` (decisão do plano), `P` (decisão de produto), `L` (limitação do contrato atual), `C`
(conflito identificado). Histórias entre parênteses dão o critério de aceitação.

### Functional Requirements

**Fonte única da verdade**

- **FR-001**: O projeto validado pelo Geometry Core DEVE continuar a única fonte das medidas. Cena, painel e histórico DEVEM derivar dele, e nenhuma medida
  DEVE ser lida da cena. (US-011)
- **FR-002**: Toda regra geométrica DEVE vir do Geometry Core. O que faltar DEVE ser resolvido por extensão mínima, com justificativa, aprovação explícita
  do responsável e testes de regressão, e nunca duplicado no editor ou no renderer. (US-011)
- **FR-003**: As alterações DEVEM poder ser aplicadas, recusadas, desfeitas e refeitas sem interface, cena ou navegador. (US-011)
- **FR-004**: Valores calculados, como área, perímetro e comprimento de face, NÃO DEVEM ser gravados nem editados como se fossem entradas. (US-002)

**Interface**

- **FR-010**: O editor DEVE evoluir `/visualizacao`, com os três modos, a câmera, a ocultação, as sombras, a escolha de ambiente, os avisos de medidas e o
  tratamento de falhas já existentes. Componentes concluídos só DEVEM ser refeitos com necessidade registrada. (US-001)
- **FR-011**: A cena DEVE ser a maior região da tela em desktop, e as ferramentas DEVEM aparecer conforme a seleção. (US-001)
- **FR-012**: A região "Verificação" DEVE sair do editor e ficar em endereço próprio, só para testes, sem gravar nada no navegador. (US-001)
- **FR-013**: A página de diagnóstico DEVE continuar funcionando sem mudança.
- **FR-014**: A identidade visual DEVE seguir a SPEC-003 e o [design system](../../docs/design-system.md). O protótipo do Figma é direção, e não requisito (C-6).
- **FR-015**: O rótulo "Casa de exemplo" DEVE ficar sempre visível nesta versão, inclusive depois de editar, reabrir ou abrir um arquivo. Os textos DEVEM falar em "este projeto", e não na casa da
  pessoa. (US-001, US-009)
- **FR-016**: A interface DEVE dizer que há uma só versão do projeto, sem comparação entre a situação atual e a proposta. Nada DEVE impedir ou desencorajar explorar e salvar com medidas
  pendentes. (US-003)

**Seleção**

- **FR-020**: A pessoa DEVE poder selecionar paredes, lados de paredes, ambientes com seus pisos, portas, janelas e passagens, pela cena e por uma lista em
  texto. DEVE haver no máximo um elemento selecionado. (US-001)
- **FR-021**: Clicar em uma parede DEVE selecionar o lado clicado, no trecho voltado para aquele ambiente ou para fora. Uma ação visível DEVE levar à parede inteira, e
  outra, de volta ao lado. Clicar no piso DEVE selecionar o ambiente. Os dois estados DEVEM ser sempre identificados. (US-001)
- **FR-022**: A seleção DEVE usar a identidade dos elementos no domínio. Uma parede compartilhada DEVE ser a mesma, qualquer que seja o lado. (US-001)
- **FR-023**: A seleção DEVE poder ser cancelada pela cena, pelo teclado e por um controle visível. (US-001)
- **FR-024**: Um elemento oculto na cena NÃO DEVE ser selecionável por clique nem impedir a seleção do que está atrás. Pela lista, DEVE continuar
  selecionável. (US-001, EC-05)
- **FR-025**: Mover a câmera NÃO DEVE selecionar nem cancelar a seleção. (US-001)
- **FR-026**: Selecionar NÃO DEVE alterar o projeto nem entrar no histórico. (US-001)
- **FR-027**: Cada elemento DEVE ter uma descrição compreensível, única e estável, montada a partir do projeto, como "Parede entre Sala de estar e Quarto".
  Identificadores internos NÃO DEVEM aparecer. (US-001, EC-11)
- **FR-028**: Depois de uma alteração, a seleção DEVE ser mantida se o elemento ainda existir. (US-003)

**Destaque**

- **FR-030**: O elemento selecionado DEVE ter destaque claro nos três modos, com qualquer cor de parede ou piso, e sem depender só de mudança de
  cor. (US-001)
- **FR-031**: O elemento sob o ponteiro DEVERIA ter um destaque mais discreto que o da seleção. Nenhuma informação DEVE depender dele. (US-001)
- **FR-032**: O destaque DEVE ser só visual: NÃO DEVE mudar geometria, medidas ou cores do projeto, nem refazer a geometria, e DEVE sumir com a seleção. (US-001)

**Painel de propriedades**

- **FR-040**: O painel DEVE mostrar, para o elemento selecionado: (US-002)

| Elemento | Editáveis                                                                         | Só leitura                                                                                     |
| -------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Parede   | Altura, também para todas as paredes, e espessura. Deslocamento, quando suportado | Comprimento, ambientes de cada lado, aberturas, situação de confirmação                        |
| Lado     | Cor, se der para um ambiente ou para fora                                         | Parede a que pertence, ambiente para onde dá, comprimento e área bruta, de aberturas e líquida |
| Ambiente | Nome, cor do piso, cor de todas as paredes                                        | Área útil, perímetro com a parte de parede e a virtual, aberturas, situação de confirmação     |
| Porta    | Largura, altura, posição                                                          | Tipo, parede, ambientes que liga, área do vão                                                  |
| Janela   | Largura, altura, posição, distância do chão                                       | Tipo, parede, ambientes de cada lado, área do vão                                              |
| Passagem | Largura, altura, posição                                                          | Tipo, parede, ambientes que liga, área do vão                                                  |

Cada medida de entrada da tabela também DEVE mostrar origem e confirmação e oferecer a ação de confirmar. A parede oferece ainda "Revisar posição" (FR-078).

- **FR-041**: Campos editáveis e valores só de leitura DEVEM ser distinguíveis pela forma e pelo nome acessível, e não só pela cor. (US-002)
- **FR-042**: Cada medida DEVE ter nome em linguagem comum e unidade visível. Áreas DEVEM usar m². Comprimentos DEVEM ser lidos e digitados em
  metros, inclusive espessuras. (US-002)
- **FR-043**: Um valor que não pôde ser calculado DEVE aparecer como "Não calculado", e nunca como zero. (US-002)
- **FR-044**: A conversão de unidades DEVE ser a do Geometry Core. Arredondar DEVE valer só para o texto exibido, e abrir um campo sem mudar o valor NÃO DEVE
  alterar o projeto. (EC-18, EC-19)
- **FR-045**: A entrada DEVE aceitar vírgula ou ponto como separador decimal, um só, sem separador de milhar e com precisão de até 1 mm. O que não puder ser
  entendido sem dúvida DEVE ser recusado, e não adivinhado. (EC-14 a EC-17)
- **FR-046**: Os limites de cada campo DEVEM vir dos limites do Geometry Core e aparecer na mensagem, na unidade do campo. (US-004)
- **FR-047**: Sem seleção, o painel DEVE mostrar o resumo da casa e os avisos de medidas que já existem. (US-001)

**Alteração e validação**

- **FR-050**: Toda alteração DEVE produzir um estado candidato completo, inclusive a aparência, e ser validada antes de substituir o projeto. Mudanças de geometria, cotas, nomes
  e confirmações DEVEM passar pela validação integral do Geometry Core. Mudanças só de cor DEVEM passar pela validação da aparência. (US-003)
- **FR-051**: Uma alteração DEVE ser confirmada inteira ou rejeitada inteira. A rejeição DEVE preservar projeto, histórico e cena. (US-004)
- **FR-052**: O editor NÃO DEVE corrigir, aproximar ou completar valores em silêncio, nem mudar um elemento além do pedido sem uma regra aprovada. (US-004)
- **FR-053**: Cada operação DEVE declarar sua intenção: o que muda, o que acompanha e o que fica igual. O resultado DEVE passar por duas conferências
  separadas: a validade geométrica, do Geometry Core, e a correspondência com a intenção. Falhar em qualquer uma DEVE rejeitar a alteração, e a mensagem DEVE
  dizer o motivo certo. (US-003, US-008, EC-24, EC-28)
- **FR-054**: Nenhuma operação DEVE mudar a topologia: os mesmos elementos, com as mesmas identidades e as mesmas paredes em cada ambiente, DEVEM existir
  antes e depois. Criar e remover elementos está fora do escopo. (US-003)
- **FR-055**: Alterações pendentes, confirmadas e rejeitadas DEVEM ser distinguíveis. Digitar NÃO DEVE mudar o projeto: só Enter ou o botão "Aplicar" aplica, e nenhuma
  validação completa nem reconstrução da cena DEVE ocorrer a cada caractere. Medidas NÃO têm prévia na geometria da cena. Só cores têm. (US-003)
- **FR-059**: Uma ação que perderia um valor pendente DEVE antes oferecer aplicar, descartar ou continuar editando. (US-003, EC-13, EC-44)
- **FR-056**: A rejeição DEVE explicar, em linguagem comum, o que impede, qual elemento está envolvido e, quando o Geometry Core informar, o limite. Com
  vários problemas, DEVE mostrar primeiro o que a pessoa pode resolver. (US-004)
- **FR-057**: Os diagnósticos completos DEVEM continuar disponíveis para testes e desenvolvimento, sem aparecer na tela nem no console em produção. (US-004)
- **FR-058**: Depois de confirmar, a pessoa DEVE ser informada do que mudou além do elemento editado, como a área dos ambientes vizinhos. (US-003)

**Operações geométricas**

- **FR-060**: DEVEM ser editáveis as operações simples: altura e espessura de parede, e largura, altura e posição de aberturas, além da elevação de janelas.
  (US-003, US-007)
- **FR-061**: DEVE ser possível deslocar uma parede ortogonal em paralelo, com orientação, espessura e altura preservadas, só nas configurações das "Regras de
  Deslocamento". Fora delas, o deslocamento NÃO DEVE ser oferecido ou DEVE ser rejeitado com o motivo específico,
  que cita a parede, o encontro ou a abertura que impede. Paredes diagonais e divisórias parciais NÃO DEVEM ser
  deslocadas. (US-008)
- **FR-067**: Um deslocamento ou uma mudança de posição DEVE preservar a ligação de cada abertura: o mesmo tipo, na mesma parede, entre os mesmos ambientes. Mudar a largura não segue esta regra: diante de
  um limite virtual, o vão pode alcançar o ambiente integrado vizinho, e a pessoa é informada. (US-008, EC-28,
  EC-55)
- **FR-068**: Paredes, limites virtuais e aberturas mudados por um deslocamento DEVEM formar uma só alteração, confirmada e desfeita em conjunto. (US-008)
- **FR-088**: O deslocamento DEVE ser informado por distância e lado, com o lado em termos da casa, como "0,10 m para o lado do Quarto" ou "para fora". Antes de aplicar, a direção
  DEVE aparecer na cena e em texto, com os ambientes que mudam. Arrastar na cena e digitar a largura final do ambiente NÃO DEVEM ser oferecidos. (US-008)
- **FR-089**: Se o limite de deslocamento de um lado for mostrado, DEVE vir do Geometry Core e ser exato: até ele é aceito, e além é recusado. Mostrá-lo é opcional (P-28). (US-008)
- **FR-106**: Antes de aplicar um deslocamento, a interface DEVE mostrar em texto as distâncias livres da parede antes e depois, por ambiente, e os trechos ou a parede oposta quando houver dúvida. O
  resultado DEVE ser o mesmo que aplicar daria, inclusive a recusa. Única exceção: a prévia não
  gera a cena, e uma falha só dela (FR-085) aparece ao aplicar. (US-008, EC-77)
- **FR-107**: A prévia DEVE ser calculada com valor e lado válidos, 500 ms depois da última tecla ou ao sair do campo, o que vier primeiro, e uma só vez por projeto, parede, lado e valor. Se o último cálculo de
  deslocamento daquele projeto passou de 100 ms, DEVE ocorrer só ao sair do campo ou ao aplicar. NÃO DEVE mudar projeto, cena, histórico ou gravação. (US-008, EC-78 a EC-80)
- **FR-108**: Junto a "Mover parede" DEVE haver o aviso fixo e não bloqueante "O editor não verifica se a parede pode ser movida na obra. Consulte um profissional habilitado." (US-008)
- **FR-062**: O comprimento de uma parede DEVE ser só leitura. Ele muda apenas como consequência do deslocamento de outra. (EC-24)
- **FR-063**: Ao mudar a largura, o início da abertura, no sentido próprio da parede, DEVE ficar parado. Ao mudar a altura, a parte de baixo DEVE ficar parada. Antes de aplicar, a
  interface DEVE destacar na cena a ponta fixa e o sentido de crescimento, e dizê-los em texto, em termos da casa. (US-003)
- **FR-069**: Uma alteração de abertura que não caiba DEVE ser rejeitada, sem deslocar nem reduzir outras. (US-003, EC-54)
- **FR-105**: DEVE existir a ação "Aplicar esta altura a todas as paredes", junto ao campo de altura e separada da edição individual, com a altura de destino, quantas paredes mudam e o intervalo atual.
  Ela DEVE ser tudo ou nada, em um passo, e só as alturas mudadas DEVEM deixar de ser confirmadas. NÃO DEVE abrir janela de confirmação. (US-003, EC-74 a EC-76)
- **FR-064**: A posição de uma abertura DEVE ser informada a partir de uma referência que a pessoa reconhece na casa, sem coordenadas nem "início da
  parede". (US-007)
- **FR-065**: Portas e passagens DEVEM continuar na base da parede. O tipo de uma abertura NÃO DEVE mudar por edição. Sentido de abertura, folha e outras
  informações inexistentes no projeto NÃO DEVEM ser sugeridos. (US-007)
- **FR-066**: Tolerâncias de cálculo, de encontro e de cota NÃO DEVEM ser usadas como folga de edição nem para encaixar valores. (US-003)

**Medidas confirmadas e cotas**

- **FR-070**: Toda medida de entrada alterada, pedida ou por consequência, DEVE deixar de ser confirmada, com a origem que corresponda a quem a produziu.
  O status anterior NÃO DEVE ser mantido. Medidas mudadas por consequência DEVEM ter origem derivada. Vale também para o valor de uma cota, que passa a ter origem
  "usuário". (US-003, EC-26, EC-33)
- **FR-071**: O editor NÃO DEVE confirmar nenhuma medida por conta própria. A pessoa DEVE poder confirmar por uma ação explícita, separada de aplicar, sem mudar
  valor nem origem. (US-003)
- **FR-077**: Confirmar DEVE significar que a pessoa revisou o valor atual. Altura, espessura, medidas de aberturas e cotas DEVEM ser confirmadas uma a uma. (US-003)
- **FR-078**: "Revisar posição" DEVE listar, antes de confirmar, todas as posições pendentes ligadas à parede: as pontas dela, as pontas de paredes e limites virtuais apoiadas
  nela e as posições das aberturas contadas a partir dessas pontas, mesmo que a ponta já esteja confirmada. Cada item DEVE mostrar valor atual e origem, em distâncias livres e linguagem comum. (US-008)
- **FR-079**: A pessoa DEVE poder marcar itens um a um ou todos, e confirmar os marcados em uma só ação explícita. Nada fora da lista, ou não marcado, DEVE ser confirmado. (US-008)
- **FR-086**: Toda ponta compartilhada DEVE começar desmarcada e mostrar as distâncias às duas paredes, mesmo quando a outra parede não tiver outra ponta pendente. Se tiver, a lista
  DEVE avisar também. Os demais itens DEVEM começar marcados. (US-008)
- **FR-087**: A lista DEVE ser calculada só do projeto, e por isso ser a mesma depois de recarregar, exportar e importar. Se algum valor mudar depois de listado, a
  confirmação DEVE ser recusada inteira e a lista, refeita. A lista NÃO DEVE dizer que operação causou cada pendência. (US-008, EC-66, EC-67)
- **FR-076**: Cada confirmação DEVE ser um passo próprio do histórico. Desfazê-la DEVE restaurar só os estados de confirmação, sem mudar valores, e desfazer um deslocamento
  DEVE restaurar também as confirmações que ele retirou. (US-008, EC-59)
- **FR-072**: Medidas não alteradas DEVEM manter valor, origem e confirmação. (US-003)
- **FR-073**: Cotas declaradas NÃO DEVEM ser alteradas nem removidas por uma edição geométrica. Divergência NÃO DEVE impedir a alteração e DEVE ser
  apresentada. (US-008, EC-35)
- **FR-102**: A pessoa DEVE poder ver todas as cotas e mudar à mão o valor das existentes, com valor informado, valor no desenho, diferença e confirmação visíveis. Mudar uma cota NÃO
  DEVE mover a geometria nem alterar outra cota. Criar, remover e adotar o valor calculado com um comando NÃO DEVEM ser oferecidos. (US-003, EC-69)
- **FR-103**: Uma cota divergente DEVE aparecer no aviso principal, revisada ou não, com texto neutro, que cubra uma mudança em teste e uma medida a corrigir, e com trecho, valores, diferença e
  situação de revisão. Revisar NÃO DEVE apagá-lo. A divergência DEVE vir da classificação da cota, e não só dos problemas que o Geometry Core aponta, que se limitam às confirmadas (L-16). (US-003,
  EC-70, EC-81)
- **FR-074**: Os avisos de medidas DEVEM ser atualizados a cada alteração, e a pessoa DEVE ser avisada quando uma alteração criar uma divergência
  nova. (US-008)
- **FR-075**: Os textos DEVEM tratar "alteração aplicada", "medida revisada" e "difere do desenho" como três informações separadas. (US-003)
- **FR-104**: A tela DEVE usar "revisada", "Marcar como revisada", "Revisar posição" e "Medidas do modelo revisadas", também nos nomes acessíveis e anúncios, sem dizer quem revisou. DEVE explicar que a
  revisão não substitui a medição no local. O formato e as regras do Geometry Core NÃO DEVEM mudar. (US-003, EC-82)

**Cena**

- **FR-080**: Depois de uma alteração confirmada, a cena DEVE corresponder ao projeto novo, por inteiro. Nunca DEVE misturar o estado anterior e o novo. (US-003)
- **FR-081**: Editar, desfazer e refazer DEVEM preservar posição e direção da câmera, modo, ambiente da visão interna, ocultação e sombras. O enquadramento só
  DEVE mudar a pedido da pessoa, mesmo que a casa cresça (C-3). Na visão interna, valem as exceções do EC-32 e do EC-72. (US-003)
- **FR-082**: Se a visão interna do ambiente atual deixar de ser possível, vale o EC-32. (EC-32)
- **FR-083**: Selecionar, destacar, mover a câmera, digitar, mudar cores, renomear, confirmar medidas e editar cotas NÃO DEVEM reconstruir a geometria da cena. (US-005, SC-022)
- **FR-084**: Recursos gráficos substituídos DEVEM ser liberados. (EC-53)
- **FR-085**: Um projeto cuja cena não puder ser gerada NÃO DEVE ser confirmado. (EC-31)

**Cores**

- **FR-090**: A cor DEVE valer para o trecho de face voltado para um ambiente. Na Fixture F, 7 dos 16 lados de parede dão para mais de um ambiente, e cada ambiente
  DEVE poder ter a própria cor. A parede DEVE continuar uma só. Cada lado externo DEVE ser personalizável, como um só trecho por lado. Uma parede isolada tem dois. Topos, pontas
  livres, interior dos vãos, molduras, vidros e lados voltados para espaços sem ambiente DEVEM manter a cor padrão. (US-005)
- **FR-099**: A cor DEVE ser ligada a parede, lado e ambiente, ou a parede e lado externo, e nunca a posição, ordem ou elemento da cena. Referência inexistente DEVE ser tratada como dado
  inválido. (EC-37, EC-50)
- **FR-091**: DEVEM existir uma paleta básica, a escolha de uma cor própria e a restauração da aparência padrão. Cada cor DEVE ter nome ou código em
  texto. (US-005)
- **FR-092**: A pessoa DEVE poder escolher a cor do piso de cada ambiente. O polígono do piso NÃO DEVE mudar. (US-005)
- **FR-093**: Pintar todas as paredes de um ambiente DEVE ser uma só alteração e atingir só o que está voltado para ele. (US-005)
- **FR-094**: A soleira sob portas e passagens DEVE manter a cor neutra atual, qualquer que seja a cor dos pisos vizinhos. (US-005)
- **FR-095**: A aparência DEVE ser separada da geometria e da representação gráfica, ficar fora do Geometry Core e guardar só o que foi escolhido. O que não foi
  personalizado DEVE seguir o padrão. (US-005)
- **FR-096**: Mudar cores NÃO DEVE alterar medida, área, perímetro, cota, confirmação ou topologia. (US-005)
- **FR-097**: A cor escolhida DEVE continuar voltada para o mesmo ambiente depois de qualquer alteração geométrica aceita, de uma inversão de parede e de desfazer e
  refazer. (EC-37, EC-60)
- **FR-098**: As cores NÃO DEVEM ser apresentadas como tinta, marca, produto ou quantidade de material. (US-005)

**Nomes**

- **FR-100**: A pessoa DEVE poder mudar o nome de um ambiente, de 1 a 100 caracteres, com ao menos um que não seja espaço. Nomes repetidos são aceitos. (US-007)
- **FR-101**: Renomear DEVE preservar a identidade do ambiente e tudo o que está ligado a ele. (US-007)
- **FR-109**: A pessoa DEVE poder mudar o nome do projeto, com as regras do FR-100. Só uma mudança real DEVE virar passo do histórico. (US-007)

**Histórico**

- **FR-110**: A pessoa DEVE poder desfazer e refazer alterações confirmadas de geometria, aparência, nome, cota e confirmação, em uma única sequência, por botões e
  teclado. (US-006)
- **FR-111**: Desfazer DEVE restaurar exatamente o projeto anterior, inclusive origem e confirmação das medidas, e refazer, o seguinte. (US-006)
- **FR-112**: Uma nova alteração depois de desfazer DEVE descartar o que havia para refazer. (US-006)
- **FR-113**: NÃO DEVEM entrar no histórico: alterações rejeitadas, pendentes ou sem efeito, seleção, destaque, câmera, modo, ambiente da visão interna,
  ocultação, sombras e estado dos painéis. (US-006)
- **FR-114**: Alterações que formam um só gesto ou uma só intenção DEVEM ocupar um só passo. (EC-41, US-005)
- **FR-115**: O histórico DEVE guardar até 100 passos, sujeitos a um teto de memória definido por medição no plano e documentado. Ao atingir o primeiro dos dois limites, DEVEM sair
  só os passos mais antigos. (US-006, EC-42)
- **FR-116**: O contrato de edição DEVE suportar o histórico desde a primeira etapa, ainda que os botões venham depois. (US-011)
- **FR-117**: Cada passo DEVE ter uma descrição compreensível, usada no botão e no anúncio. (US-006)

**Estado do editor**

- **FR-120**: DEVEM ser distintos, cada um com um só dono:

| Estado            | Conteúdo                                                                     | Faz parte do projeto | No histórico |
| ----------------- | ---------------------------------------------------------------------------- | -------------------- | ------------ |
| Geometria         | Paredes, ambientes, aberturas, limites e cotas                               | Sim                  | Sim          |
| Aparência         | Cores escolhidas                                                             | Sim                  | Sim          |
| Projeto           | Geometria, nomes e aparência, como um conjunto coerente                      | —                    | Sim          |
| Edição temporária | Valor digitado, erro do campo, cor em escolha, itens marcados para confirmar | Não                  | Não          |
| Seleção           | Elemento selecionado e sob o ponteiro                                        | Não                  | Não          |
| Visualização      | Modo, ambiente, ocultação e sombras                                          | Não                  | Não          |
| Câmera            | Posição e direção                                                            | Não                  | Não          |
| Histórico         | Passos para desfazer e refazer, só nesta sessão                              | Não                  | —            |

- **FR-121**: Medidas, descrições e avisos DEVEM ser derivados, e não guardados em paralelo. (FR-001)
- **FR-122**: Mover a câmera e passar o ponteiro pela cena NÃO DEVEM atualizar a interface fora dela. (NFR-005)

**Gravação local e arquivos**

- **FR-130**: Cada estado confirmado, inclusive por desfazer e refazer, DEVE ser salvo automaticamente neste navegador. Valores pendentes e estados inválidos
  NÃO DEVEM ser salvos. (US-009)
- **FR-131**: O que é gravado DEVE conter geometria, nomes, aparência, cotas, origem e confirmação das medidas, e versão de formato própria. Medidas calculadas,
  seleção, câmera e histórico NÃO DEVEM ser gravados. (US-009)
- **FR-132**: Ao abrir, o dado gravado DEVE ser tratado como não confiável e passar por toda a validação. Só um projeto válido por inteiro DEVE ser
  apresentado como a casa da pessoa. (US-009)
- **FR-133**: Dado danificado, incompatível ou de versão desconhecida NÃO DEVE ser apagado, sobrescrito ou corrigido sem uma escolha da pessoa. Se
  ela continuar sem resolver, a gravação automática DEVE ficar desligada, com aviso fixo, até apagar ou substituir esse dado por escolha explícita. (US-009, EC-73)
- **FR-134**: Salvar DEVE ser atômico. A situação DEVE estar sempre visível em texto: salvo, salvando, com mudanças ainda não salvas ou falha. (US-009, EC-47)
- **FR-135**: Uma falha de gravação NÃO DEVE interromper a edição nem ser silenciosa, e DEVE permitir tentar de novo ou exportar. (US-009, EC-48, EC-65)
- **FR-136**: A pessoa DEVE ser informada de que os dados ficam só neste navegador e podem ser perdidos. Nenhum texto DEVE prometer recuperação. (US-009)
- **FR-137**: A pessoa DEVE poder apagar o que foi gravado, com confirmação. Depois disso, a tela DEVE voltar ao exemplo original com o histórico limpo, e nada DEVE ser gravado de novo
  até a próxima alteração. (US-009)
- **FR-138**: Uma aba NÃO DEVE sobrescrever em silêncio o que outra gravou. (EC-46)
- **FR-139**: Versões futuras do formato DEVEM poder ler ou recusar com clareza as anteriores. (US-009)
- **FR-140**: A pessoa DEVE poder exportar o projeto para um arquivo versionado com o mesmo conteúdo do FR-131, com o nome `casa-reforma3d-AAAA-MM-DD-HHmm.json`, em horário local de 24 horas e
  sem dado do projeto. (US-009, EC-83)
- **FR-141**: A pessoa DEVE poder importar um arquivo exportado. Ele DEVE ser validado por inteiro, geometria, aparência e referências, antes de qualquer mudança no
  projeto atual. (US-009)
- **FR-142**: Importar DEVE seguir esta ordem: validar por inteiro, mostrar que casa será trocada e que o histórico será limpo, sugerir exportar a atual, pedir confirmação, gravar, e
  só então trocar a casa e limpar o histórico. Uma recusa, um cancelamento ou uma falha DEVE preservar casa, histórico e gravação. Se outra aba tiver gravado, a troca DEVE parar
  com o aviso dela, sem oferecer o FR-145. (US-009, EC-46, EC-61)
- **FR-144**: Na primeira visita, a casa DEVE ser uma cópia da Fixture F, e depois, a última salva. "Voltar ao exemplo original" DEVE seguir a ordem do FR-142. Há uma só
  casa, sem lista de projetos. (US-009)
- **FR-145**: Só quando a casa nova for válida e a gravação falhar, a interface DEVE oferecer continuar sem salvar, com uma segunda confirmação explícita de que o histórico será
  perdido e a nova casa pode ser perdida. (US-009, EC-71)
- **FR-143**: Exportar e importar em seguida DEVE devolver um projeto idêntico. (US-009)
- **FR-146**: A ação de importar DEVE se chamar "Abrir projeto salvo em arquivo" e dizer que não lê plantas, imagens nem PDF. Ela DEVE ser distinta da gravação neste navegador. (US-009)
- **FR-147**: A confirmação de troca DEVE identificar "Projeto atual" e "Projeto do arquivo" e mostrar o nome do arquivo como texto, mesmo quando os nomes dos projetos forem iguais. (US-009, EC-84)

**Fixtures, testes e documentação**

- **FR-150**: A Fixture F DEVE ser a casa principal. Fixtures anteriores DEVEM ser reaproveitadas, e seus valores esperados NÃO DEVEM mudar.
- **FR-151**: DEVEM existir casos de edição para: parede compartilhada, ambiente em L, divisória parcial, vizinha diagonal, conflito com abertura, ambiente
  invalidado, cota que passa a divergir, trechos com cores diferentes, inversão de parede pintada, deslocamento válido que contraria a intenção, desfazer
  e refazer geometria, aparência e confirmação, histórico dentro e além da capacidade, ponta compartilhada com e sem outra ponta pendente na outra parede,
  lista de confirmação desatualizada, cota editada, limites de complexidade, gravação, exportação e importação.
- **FR-152**: Os resultados esperados DEVEM ser feitos à mão, antes da implementação, em um contrato da spec. As saídas da tabela "Operações e o Contrato Atual"
  são levantamento, e NÃO DEVEM ser copiadas como valor esperado.
- **FR-153**: Testes DEVEM provar, para sequências variadas de alterações, que o projeto continua válido. Testes separados DEVEM provar que, dentro da capacidade do histórico, desfazer
  tudo devolve o inicial e que, além dela, só os passos mais antigos saem.
- **FR-154**: Os testes anteriores DEVEM continuar aprovados. Um que contrarie um requisito novo, como a ausência de seleção (SPEC-003, FR-073), só DEVE mudar com
  registro do requisito que o substitui.
- **FR-155**: A aparência DEVE ter evidência em navegador com GPU e passar pela verificação de design exigida em `CLAUDE.md`.
- **FR-156**: DEVEM ser atualizados `docs/architecture.md`, `docs/design-system.md`, `SECURITY.md` e os README dos pacotes afetados. Decisões relevantes DEVEM ter
  ADR: no mínimo, contrato de edição e histórico, formato da aparência, e persistência com exportação e importação.

### Security & Privacy Requirements

> Referências: OWASP Top 10, ASVS e Cheat Sheet Series, nas versões vigentes no planejamento. Não há rede nem backend. Os riscos novos são valores
> digitados, dados lidos do navegador, arquivos importados e repetição sem limite.

- **SEC-001**: Todo valor digitado DEVE ser tratado como não confiável. `NaN`, infinito, texto e valores fora dos limites DEVEM ser recusados antes de
  compor um estado candidato.
- **SEC-002**: Nenhum caminho DEVE levar um projeto não validado à cena, ao histórico ou à gravação. O tipo ou a marca dos dados NÃO DEVE ser prova.
- **SEC-003**: Os limites de segurança do Geometry Core e da cena DEVEM valer para estados candidatos e NÃO DEVEM ser elevados.
- **SEC-004**: Histórico, dados gravados e recursos gráficos DEVEM ter teto. Repetir alterações NÃO DEVE consumir memória sem limite.
- **SEC-005**: Uma cor DEVE ser aceita só em um formato fechado e validado. Texto livre NÃO DEVE chegar a estilo, marcação ou cena.
- **SEC-006**: Nomes de ambientes, agora digitados pela pessoa, DEVEM ser exibidos só como texto, em todas as regiões.
- **SEC-007**: A CSP, os cabeçalhos e as verificações existentes NÃO DEVEM ser enfraquecidos. Exceção nova exige registro e aprovação.
- **SEC-008**: Nada da planta, dos nomes ou das alterações DEVE sair do navegador, ir para o console ou aparecer em endereço de página.
- **SEC-009**: O plano DEVE conter análise de ameaças da gravação local e da importação de arquivos, que é uma fronteira de confiança nova.
- **SEC-013**: Um arquivo importado DEVE ter o tamanho conferido antes da leitura e respeitar limites de itens, profundidade e formato. Só o formato próprio DEVE ser
  aceito. O nome e o tipo declarados NÃO DEVEM ser prova do conteúdo.
- **SEC-014**: O arquivo DEVE ser lido só no navegador. A interface DEVE dizer que o arquivo exportado contém a planta da casa e não tem proteção própria.
- **SEC-010**: A gravação DEVE se limitar ao necessário para reabrir a casa, e a interface DEVE dizer onde os dados ficam e como apagá-los, inclusive em
  computador compartilhado.
- **SEC-011**: Dependência nova DEVE ter necessidade demonstrada e passar pela avaliação da SPEC-001.
- **SEC-012**: Atalhos e ações rápidas NÃO DEVEM permitir apagar dados gravados sem confirmação.

### Non-Functional Requirements

- **NFR-001 (Precisão)**: Um valor digitado DEVE chegar ao projeto sem erro maior que o da conversão de unidades do Geometry Core, e a fidelidade da cena DEVE
  continuar a da SPEC-003 (NFR-001).
- **NFR-002 (Determinismo)**: O mesmo projeto e a mesma sequência de alterações DEVEM dar o mesmo resultado, sem depender de relógio, acaso ou ordem das listas.
- **NFR-003 (Acessibilidade)**: A interface DEVE atender ao WCAG 2.2 AA: teclado, foco visível, rótulos, erros associados ao campo, contraste, alvos,
  anúncios e movimento reduzido. Toda edição DEVE ser possível sem a cena.
- **NFR-004 (Desktop-first)**: O layout prioriza desktop. A partir de 360 px de largura, inclusive por toque, DEVE ser possível ver, selecionar pela lista, consultar, pintar, mudar uma
  medida, ler o erro e desfazer, sem rolagem lateral da página e sem o teclado do aparelho cobrir o campo em uso. (SC-025)
- **NFR-005 (Desempenho)**: As metas da SPEC-003 DEVEM ser preservadas. As novas, para seleção, validação, aplicação e atualização da cena, DEVEM ser
  fixadas no plano a partir de benchmarks próprios de edição, inclusive no projeto no limite e na grade de 1.000 junções. Os tetos de percepção estão nos SC-011 e SC-012.
- **NFR-006 (Memória)**: Cem alterações seguidas NÃO DEVEM aumentar de forma contínua memória ou recursos gráficos.
- **NFR-007 (Manutenibilidade)**: Sem solucionador de restrições, sem abstração para operações futuras e sem padrão de projeto imposto sem motivo registrado.
- **NFR-008 (Linguagem)**: Textos em português, sem coordenadas, "eixo", "topologia", "offset" ou nome de biblioteca.

### Restrições Tecnológicas Impostas

| Área         | Restrição                                                                                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Fundação     | Monorepo, ferramentas e versões existentes. Nenhuma dependência instalada nesta etapa                                                           |
| Fronteiras   | `apps/web → renderer → geometry`, num só sentido. O renderer só representa                                                                      |
| Estado       | Zustand só se o estado compartilhado justificar. Zod nas fronteiras                                                                             |
| 3D           | Three.js, React Three Fiber e Drei, com geometria procedural                                                                                    |
| Persistência | IndexedDB é a opção da Constitution, a avaliar no plano, com ADR                                                                                |
| Proibidos    | Backend, banco remoto, autenticação, nuvem. Web Workers, operações booleanas e novas dependências sem necessidade medida e avaliação registrada |

### Operações e o Contrato Atual do Geometry Core

Levantamento de 2026-12-13, aplicando cada edição em memória à Fixture F e chamando a validação e a análise reais. O repositório não foi alterado.

| Operação                                   | Tipo             | Resposta do contrato atual                                                                                                                                                   |
| ------------------------------------------ | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Altura de uma parede                       | Simples          | **Suportada**. Recusa quando uma abertura não cabe, e informa quais e o limite                                                                                               |
| Espessura                                  | Simples          | **Suportada**, sempre simétrica no eixo. `middle` de 100 para 150 mm reduz os quatro ambientes vizinhos e leva a cota do quarto de 4.000 a 3.975 mm, agora divergente        |
| Largura, altura e posição de abertura      | Simples          | **Suportada**. Recusa junção, sobreposição, fim da parede e topo                                                                                                             |
| Elevação de janela                         | Simples          | **Suportada**. Em porta e passagem, qualquer elevação é recusada                                                                                                             |
| Nome de ambiente                           | Simples          | **Suportada**. Vazio é recusado. **Só espaços é aceito**, e o editor precisa tratar                                                                                          |
| Comprimento, mudando só uma ponta ligada   | De planta        | **Aceita o indesejado**: a parede sul 500 mm mais longa é válida, sem aviso, com um pedaço sobrando para fora                                                                |
| Comprimento de divisória, pela ponta livre | De planta        | **Suportada** até encontrar um limite virtual, quando é recusada                                                                                                             |
| Deslocar parede, sem levar nada            | De planta        | **Recusada** na maioria dos casos: `middle` solta o limite virtual, e `bedroom-north` abre o quarto. Aceita quando as duas pontas deslizam, como em `bath-west`              |
| Deslocar parede, levando as pontas ligadas | De planta        | **Aceita o resultado, mas não há operação pronta**. `middle` em 100 mm muda quatro ambientes e deixa a cota em 3.900 mm, divergente. Em 1.500 mm, recusa a porta do banheiro |
| Dimensão de ambiente                       | De planta        | **Sem operação**. Equivale a deslocar uma parede, e a pessoa escolhe qual (P-28)                                                                                             |
| Mudar o tipo de abertura                   | Simples          | Aceita de porta para passagem. Fora do escopo (P-12)                                                                                                                         |
| Mudar o valor de uma cota                  | Medida declarada | **Suportada**, sem efeito na geometria. Aceita só as origens planta, usuário e inferida                                                                                      |
| Criar ou remover elementos                 | Topologia        | **Sem operação**. Só por um projeto novo, inteiro e válido                                                                                                                   |

### Regras de Deslocamento

Aprovadas em 2026-12-13 (P-01, P-21, P-22, P-26 e P-27). Nenhuma regra procura uma solução: ou a configuração se encaixa, ou o deslocamento é rejeitado.

| #    | Regra                                                                                                                                                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-01 | Só se desloca parede horizontal ou vertical na planta, sem ponta livre, na direção perpendicular a ela                                                                                           |
| R-02 | A ponta de outra parede apoiada nela acompanha. A parede ligada cresce ou encolhe, sem mudar de direção                                                                                          |
| R-03 | Toda parede ligada precisa ser perpendicular. Uma vizinha diagonal, ou que continue em linha reta, torna a configuração não suportada                                                            |
| R-04 | A ponta da parede deslocada que se apoia no meio de outra desliza sobre ela, e não pode sair dela                                                                                                |
| R-05 | A ponta de um limite virtual apoiada nela acompanha. Ele também precisa ser perpendicular                                                                                                        |
| R-06 | Aberturas da parede deslocada vão com ela, com a mesma posição. Aberturas das paredes ligadas ficam paradas na casa. A posição só é recalculada quando a ponta que se moveu é o início da parede |
| R-07 | A parede não ultrapassa outro encontro, outra parede nem outra abertura, e nenhuma parede ligada some ou se inverte                                                                              |
| R-08 | Cada ambiente continua com as mesmas paredes e lados, e cada abertura, entre os mesmos ambientes                                                                                                 |
| R-09 | Nada além do previsto em R-02, R-05 e R-06 muda, e só o que muda perde a confirmação. Cotas ficam como estão                                                                                     |

**Por que a R-07 e a R-08 são necessárias.** Na Fixture F, com uma versão de prova destas regras, o Geometry Core aceitou deslocamentos que trocam ligações:

| Parede          | Deslocamento aceito pela validação         | O que mudaria sem a pessoa pedir                                                   |
| --------------- | ------------------------------------------ | ---------------------------------------------------------------------------------- |
| `bath-west`     | De 1,30 a 1,95 m para o lado do banheiro   | A porta do banheiro passa a ligar quarto e lavanderia, e o banheiro fica sem porta |
| `bath-west`     | De 1,50 a 1,85 m para o lado da lavanderia | A porta de serviço passa para o banheiro                                           |
| `middle`        | De 1,40 a 1,85 m para o lado do quarto     | A porta de serviço passa da lavanderia para a cozinha                              |
| `bedroom-north` | De 3,10 a 3,45 m para o lado do quarto     | A porta do quarto passa para a lavanderia, e a janela do quarto, para o banheiro   |

As quatro paredes externas, `middle`, `bedroom-north` e `bath-west` se encaixam nas regras. Só `partition` fica de fora. O levantamento variou o deslocamento de 5 em 5 cm e não
substitui os valores feitos à mão do FR-152.

### Limitações do Contrato Atual

| #    | Limitação                                                                                                                                                                                                                   | Efeito                                                                                                                                                                                                                                         | Encaminhamento                                                         |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| L-01 | A única operação pronta que altera um projeto é inverter uma parede                                                                                                                                                         | As alterações precisam ser criadas                                                                                                                                                                                                             | D-01. Regra geométrica que faltar é extensão do Geometry Core, no PR 0 |
| L-02 | Não há consulta pronta de "o que está ligado a esta parede". A análise traz os encontros entre paredes, e não as pontas dos limites virtuais                                                                                | Necessária para deslocar paredes                                                                                                                                                                                                               | Candidata à etapa 004.0. Aprovação antes do código                     |
| L-03 | A posição de uma abertura é contada do início da parede. Mover essa ponta desloca a abertura na casa                                                                                                                        | Uma porta mudaria de lugar sem aviso                                                                                                                                                                                                           | R-06                                                                   |
| L-04 | O formato do projeto é fechado e não tem cor. Um campo a mais reprova o projeto                                                                                                                                             | Compatível com a decisão de não guardar cores no Geometry Core: a aparência precisa de lugar próprio                                                                                                                                           | D-03 e D-11, com ADR                                                   |
| L-05 | Trechos de face não têm identificador                                                                                                                                                                                       | Parede, lado e ambiente bastam como referência: na Fixture F, os 20 trechos voltados para ambientes correspondem, um a um, aos lados que os ambientes citam, e o FR-054 os mantém. Só não separam dois pedaços do mesmo lado no mesmo ambiente | FR-099 e EC-38                                                         |
| L-06 | Paredes e aberturas não têm nome                                                                                                                                                                                            | A descrição precisa ser montada                                                                                                                                                                                                                | FR-027, D-05                                                           |
| L-07 | As mensagens são fixas e genéricas. Elementos e limites vêm à parte                                                                                                                                                         | Mostrar só a mensagem não ajuda a corrigir                                                                                                                                                                                                     | FR-056                                                                 |
| L-08 | Válido não é o mesmo que pretendido. Nenhuma consulta compara antes e depois                                                                                                                                                | Validação sozinha não protege a pessoa                                                                                                                                                                                                         | FR-053, FR-067 e D-01                                                  |
| L-09 | O Geometry Core não muda a confirmação. Trocar só o valor mantém "confirmada"                                                                                                                                               | A casa continuaria "Medidas do modelo revisadas" depois de editada                                                                                                                                                                             | FR-070                                                                 |
| L-10 | Uma cota confirmada a até 1 cm mantém confirmada a distância, mesmo com a espessura editada e não confirmada                                                                                                                | Comportamento correto do domínio, mas que pode parecer contraditório                                                                                                                                                                           | EC-34 e textos do painel                                               |
| L-11 | Hoje, qualquer projeto novo refaz a cena inteira e devolve modo e câmera ao início                                                                                                                                          | Contraria o FR-081                                                                                                                                                                                                                             | D-04 e C-3                                                             |
| L-12 | O centro da casa é a origem da cena. Mover uma parede externa muda esse centro                                                                                                                                              | A imagem pode saltar sob a câmera parada                                                                                                                                                                                                       | D-04                                                                   |
| L-13 | Não há migração de formato                                                                                                                                                                                                  | Necessária quando houver dados gravados e uma versão 2                                                                                                                                                                                         | FR-139                                                                 |
| L-14 | A confirmação de um ambiente depende das pontas e da espessura das paredes. Confirmar uma cota confirma só aquela distância                                                                                                 | Depois de um deslocamento, confirmar a largura do quarto não confirma a área dele                                                                                                                                                              | FR-078                                                                 |
| L-15 | O sentido de uma parede não aparece em lugar nenhum da interface                                                                                                                                                            | "Início da abertura" não significa nada para a pessoa                                                                                                                                                                                          | FR-063 e D-05                                                          |
| L-16 | O Geometry Core só aponta como problema a divergência de cotas **confirmadas**. Conferido: trocar 4,00 m por 4,05 m, sem confirmar, com 3,90 m no desenho, faz o problema sumir, embora a classificação continue divergente | O aviso principal de hoje desapareceria                                                                                                                                                                                                        | FR-103                                                                 |
| L-17 | Uma cota não aceita origem derivada                                                                                                                                                                                         | Adotar o valor calculado exigiria mudar o formato ou registrar uma origem imprecisa                                                                                                                                                            | Fora desta versão (P-24)                                               |
| L-18 | Uma ponta tem duas coordenadas e uma só confirmação, e nada registra que operação mudou uma medida                                                                                                                          | Não dá para confirmar só a parte de uma das paredes. Conferido com duas paredes ligadas e recarga                                                                                                                                              | FR-086 e FR-087                                                        |
| L-19 | Não há consulta pronta da distância livre entre uma parede e a oposta, nem do limite de deslocamento                                                                                                                        | A análise traz o comprimento dos trechos de face, que pode bastar para a primeira                                                                                                                                                              | D-14 e FR-089                                                          |

### Decisões Delegadas ao Planejamento

| #    | Decisão                                                                                                    | O que a escolha precisa garantir                                                                                 |
| ---- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| D-01 | Onde vivem as alterações: Geometry Core, pacote próprio ou aplicação, e o conteúdo da etapa 004.0          | FR-002, FR-003, FR-053 e pacote novo só com necessidade concreta. O Geometry Core continua independente          |
| D-02 | Representação do histórico: comandos, cópias do projeto ou combinação                                      | FR-110 a FR-117 e SEC-004, com justificativa e medição de memória                                                |
| D-03 | Forma da aparência e sua ligação com o projeto                                                             | FR-095 a FR-097, FR-131 e L-04                                                                                   |
| D-04 | Atualizar a cena em parte ou inteira, e como manter a câmera estável                                       | FR-080 a FR-085, L-11 e L-12. Começar pela solução inteira e só otimizar com medição                             |
| D-05 | Regra das descrições dos elementos e dos lados                                                             | FR-027, FR-063, FR-088 e EC-09 a EC-12                                                                           |
| D-06 | Como o ponteiro encontra o elemento, ignora os ocultos e se separa do arraste                              | FR-020 a FR-025. Um objeto invisível pode continuar a receber o ponteiro: conferir                               |
| D-07 | Forma do destaque                                                                                          | FR-030 a FR-032, com qualquer cor escolhida                                                                      |
| D-08 | Estrutura do estado do editor e quanto da infraestrutura atual reaproveitar                                | FR-120 a FR-122 e a solução mais simples                                                                         |
| D-09 | Paleta, contraste e seletor de cor                                                                         | FR-090 a FR-094 e SEC-005                                                                                        |
| D-10 | Metas de desempenho e benchmarks de edição: validar, conferir a intenção, aplicar, refazer a cena e salvar | NFR-005, SC-011 e SC-012, no mesmo método da SPEC-003. Avaliar a meta de abertura, que está sem folga            |
| D-11 | Formato comum à gravação e aos arquivos, versões, atomicidade, abas e limites de espaço e de tamanho       | FR-130 a FR-145, SEC-013 e ADR de persistência                                                                   |
| D-12 | Tradução dos diagnósticos em mensagens                                                                     | FR-056 e FR-057                                                                                                  |
| D-13 | Como reconhecer que uma lista de confirmação ficou desatualizada                                           | FR-087 e EC-66, inclusive com outra aba                                                                          |
| D-14 | Como obter as distâncias livres de cada item da lista de confirmação                                       | FR-002, FR-078 e FR-086. Sem cálculo geométrico na interface. Se a análise não bastar, é candidata à etapa 004.0 |
| D-15 | Teto de memória do histórico                                                                               | FR-115 e SEC-004, medido na Fixture F e no projeto no limite                                                     |
| D-16 | Quando e onde calcular a prévia, e como reaproveitá-la ao aplicar                                          | FR-106, FR-107 e EC-77 a EC-80, sem segunda regra geométrica                                                     |

### Decisões de Produto

Todas foram tomadas pelo responsável em 2026-12-13.

| #    | Pergunta                                     | Decisão                                                                                                      | Onde está                       |
| ---- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| P-01 | Deslocar paredes                             | Sim, em paralelo, ortogonais e em configurações suportadas                                                   | FR-061, regras R-01 a R-09      |
| P-02 | Gravação local                               | Automática, só de estados confirmados, com situação visível                                                  | FR-130 a FR-138                 |
| P-03 | Alcance de uma cor                           | O trecho voltado para cada ambiente                                                                          | FR-090, FR-099                  |
| P-04 | O que um clique seleciona                    | O lado. Há ação para a parede inteira, e o piso seleciona o ambiente                                         | FR-021                          |
| P-05 | Unidade digitada                             | Metros em tudo. Centímetros são evolução futura                                                              | FR-042                          |
| P-06 | Aplicar e valor pendente                     | Enter ou "Aplicar". Ao perder o valor: aplicar, descartar ou continuar editando. Prévia só de cor            | FR-055, FR-059, EC-44           |
| P-07 | O que fica parado na largura                 | O início da abertura, no sentido da parede                                                                   | FR-063                          |
| P-08 | Para que lado a espessura cresce             | Metade para cada lado                                                                                        | EC-21                           |
| P-09 | Confirmar medidas                            | Sim, por ação explícita. Na tela, "Marcar como revisada" (P-35)                                              | FR-071, FR-077, FR-104          |
| P-10 | Pintar o ambiente inteiro                    | Sim, em um só passo                                                                                          | FR-093                          |
| P-11 | Criar e remover elementos                    | Não                                                                                                          | FR-054                          |
| P-12 | Transformar porta em passagem, e o contrário | Não                                                                                                          | FR-065                          |
| P-13 | Cor da soleira                               | Continua neutra                                                                                              | FR-094                          |
| P-14 | Tamanho do histórico                         | 100 passos, sujeitos ao teto de memória, só na sessão                                                        | FR-115, SC-006, SC-023          |
| P-15 | Exportar e importar                          | Os dois                                                                                                      | FR-140 a FR-143                 |
| P-16 | Celular                                      | Edição funcional a partir de 360 px                                                                          | NFR-004, SC-025                 |
| P-17 | Que casa é editada                           | Cópia da Fixture F, depois a última salva, com "Voltar ao exemplo original"                                  | FR-144                          |
| P-18 | Região "Verificação"                         | Endereço próprio, só para testes, sem gravar                                                                 | FR-012                          |
| P-19 | Avisos de valores incomuns                   | Não nesta versão                                                                                             | EC-20                           |
| P-20 | Histórico ao importar ou restaurar           | Limpo, só depois de gravar. Exceção com segunda confirmação                                                  | FR-142, FR-145                  |
| P-21 | Aberturas das paredes ligadas                | Paradas na casa. Só perde a confirmação o que mudou                                                          | R-06, EC-26, FR-072             |
| P-22 | Regras de deslocamento                       | R-01 a R-09 aceitas, inclusive esticar ou encolher uma divisória apoiada na parede que se move               | FR-061, SC-019                  |
| P-23 | O que se confirma em uma posição             | Os valores atuais listados e marcados, em distâncias livres                                                  | FR-077 a FR-079, FR-086, FR-087 |
| P-24 | Editar cotas                                 | Só o valor das existentes, à mão. Sem adotar o valor calculado. Divergência sempre no aviso principal        | FR-102, FR-103                  |
| P-25 | Superfícies sem ambiente                     | Lados externos personalizáveis, um trecho por lado. O resto, padrão                                          | FR-090                          |
| P-26 | Porta mudar de ambientes pela posição        | Não                                                                                                          | FR-067, EC-55                   |
| P-27 | O que é "ortogonal"                          | Alinhada aos eixos da planta                                                                                 | R-01                            |
| P-28 | Como informar o deslocamento                 | Distância e lado, com a direção na cena e em texto, e a prévia do P-32. Mostrar o limite por lado é opcional | FR-088, FR-089, FR-106          |
| P-29 | Corrigir ou planejar                         | Um só estado editável, sem comparação, dito na tela                                                          | FR-016                          |
| P-30 | Para quem é esta versão                      | Fundação e demonstração, com "Casa de exemplo" sempre visível                                                | FR-015                          |
| P-31 | Aviso ao mover paredes                       | Fixo, não bloqueante, com o texto aprovado                                                                   | FR-108                          |
| P-32 | Prévia do deslocamento                       | Distâncias antes e depois, por pausa de 500 ms ou saída do campo. Acima de 100 ms, só na saída ou ao aplicar | FR-106, FR-107                  |
| P-33 | Altura em todas as paredes                   | Ação separada, sem janela, tudo ou nada                                                                      | FR-105                          |
| P-34 | Sessão depois do PR 2                        | 15 minutos, quatro critérios, sem bloquear por falta de participante                                         | FR-163, SC-031                  |
| P-35 | Nome de "confirmar" na tela                  | "Revisada", sem dizer por quem. Dados sem mudança                                                            | FR-104                          |
| P-36 | Aviso de divergência                         | Neutro, e revisar não o apaga                                                                                | FR-103                          |
| P-37 | Reconhecer um projeto                        | Nome editável, e a troca distingue atual e arquivo                                                           | FR-109, FR-146, FR-147          |
| P-38 | Origem das medidas na tela                   | Quatro rótulos neutros, e "Voltar ao exemplo original"                                                       | FR-104, FR-144                  |
| P-39 | Nome do arquivo                              | Data, hora e minuto locais                                                                                   | FR-140                          |

**Opcionais ou futuras, e não requisitos desta versão**: limite de deslocamento por lado (opcional); cópia de recuperação ao importar ou restaurar, avisos de valores incomuns,
centímetros, outras pontas fixas e adoção do valor calculado (futuras).

### Consequências das Decisões

1. **Deslocar uma parede tira a confirmação de boa parte da casa.** Na Fixture F, mover `middle` deixa os cinco ambientes não confirmados. É o comportamento correto do domínio.
   "Revisar posição" é o caminho de volta (FR-078).
2. **Uma cota confirmada que diverge precisa de saída.** Cotas são preservadas, e o aviso permanece até a pessoa corrigir a cota,
   fazer outra edição geométrica que devolva a diferença a até 1 cm ou desfazer.
3. **O início fixo da abertura tem um lado invisível.** Duas portas de aparência igual podem crescer para lados opostos, conforme o sentido da parede. A interface precisa
   dizer o lado (FR-063).
4. **Desfazer também é salvo.** Como o histórico não é gravado, recarregar depois de desfazer perde o que poderia ser refeito.
5. **Cores fora do Geometry Core criam um conjunto de dois conteúdos** que precisam ser validados, gravados e trocados juntos, inclusive as referências entre eles.
6. **Importar traz a primeira entrada de arquivo do produto**, com análise de ameaças própria, já nesta spec.
7. **Confirmar é sobre valores, e não sobre operações.** O editor nunca sabe dizer que mudança causou uma pendência, e os textos não podem sugerir que sabe.
8. **A entrega cresceu** com deslocamento, exportação, importação e confirmação de posições. A divisão em PRs foi revista abaixo.

### Conformidade com a Constitution e Conflitos Identificados

- **C-1 — Medidas confirmadas × edição.** O Princípio III manda preservar medidas confirmadas. Uma edição pedida pela pessoa não viola isso, desde que a medida perca a
  confirmação e que nada mais mude em silêncio (FR-052, FR-070).
- **C-2 — Cores fora do projeto.** A SPEC-003 registra que as cores são de apresentação e não fazem parte do projeto. As cores **escolhidas** passam a fazer. As padrão
  continuam de apresentação. O README do renderer precisa refletir isso.
- **C-3 — Projeto novo volta ao início.** Pelo EC-37 da SPEC-003, outro projeto reinicia modo e câmera. Isso continua valendo para abrir **outra** casa, e não para
  editar a mesma.
- **C-4 — Gravação, exportação e importação.** A Constitution exige as três com exclusão. Resolvido: todas entram (P-15). Não há desvio.
- **C-5 — Seleção proibida na SPEC-003.** O FR-073 daquela spec proibia seleção, realce e edição para conter o escopo. Esta spec o substitui (FR-154).
- **C-6 — Protótipo do Figma.** Mostra "Área total", orçamento, catálogo, móveis, 2D e percentual de medidas confirmadas. O nome correto é área útil, e o resto está fora
  do escopo.
- **C-7 — "Confirmar" tem dois sentidos.** A solicitação chama de confirmada a alteração aceita, e a SPEC-002 chama de confirmada a medida conferida. Resolvido no
  Vocabulário e no FR-075.
- **C-8 — Template sem seção de segurança.** Tratado em "Security & Privacy Requirements".
- **C-9 — Início da abertura × sem "início da parede".** O P-07 usa o sentido da parede, e o FR-064 proíbe mostrá-lo. Resolvido no FR-063: a regra é a decidida, e o texto fala do
  lado em termos da casa.
- **C-10 — Aviso de divergência da SPEC-003.** Lá, o aviso principal só cita cotas confirmadas, e o painel só lista as que têm problema. O FR-102 e o FR-103 ampliam os dois. Os testes
  afetados seguem o FR-154.
- **C-11 — "Confirmar" × "revisar".** O domínio e as specs anteriores usam "confirmada", e a tela passa a usar "revisada", inclusive nos textos herdados da SPEC-003. O FR-104 substitui aqueles textos, e os
  testes seguem o FR-154. Nesta spec, "confirmada" continua a ser o termo do domínio.

### Dependências e Pendências Herdadas

A SPEC-003 está integrada à `main` (PRs #10 a #15) e aprovada em 2026-12-13, o que libera esta spec. Capacidades reaproveitadas: validação, análise, gravação em texto e
comparação do Geometry Core; origem de cada trecho da cena; cor por vértice; ocultação, câmeras, modos, avisos e tratamento de falhas.

| Pendência                                                                             | Origem   | Efeito aqui                                                 |
| ------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------- |
| Uma pessoa de fora descrever a casa só pela visualização (SC-026 da SPEC-003)         | SPEC-003 | Continua pendente. O SC-014 depende do mesmo tipo de pessoa |
| Abrir `/visualizacao` levou 495 ms, e 500,1 na pior vez, para meta de 500             | SPEC-003 | **Sem folga**. Código novo na abertura pode estourar a meta |
| Grade de 1.000 junções bloqueia a página por cerca de 0,5 s                           | SPEC-003 | Agora a **cada edição geométrica**, e não só ao abrir       |
| Edge, leitor de tela real, toque em aparelho real e máquina mais lenta não conferidos | SPEC-003 | Pesam mais em um editor                                     |
| Tolerância de 1 cm das cotas sem medição de campo                                     | SPEC-002 | Define quando a edição gera aviso                           |

Referência medida na SPEC-003, em um Apple M4: trocar de projeto até o desenho leva 28,1 ms na Fixture F e 87,3 ms no projeto no limite. Isso indica que refazer a cena
inteira **pode** bastar, o que o D-04 precisa confirmar.

### Organização da Entrega

- **FR-160**: A SPEC-004 DEVE ser uma só, entregue em etapas e pull requests incrementais, cada um funcional, com testes, segurança, acessibilidade, documentação, evidência e CI
  verde. A divisão definitiva é do plano.
- **FR-161**: Uma extensão do Geometry Core, se necessária, DEVE vir em um PR 0 isolado, aprovado antes do código e integrado antes dos demais.
- **FR-162**: A SPEC-005 só DEVE começar depois do encerramento formal desta.
- **FR-163**: Depois do PR 2 e antes do PR 3, DEVERIA haver uma sessão de 15 minutos com uma pessoa sem formação técnica, sem ajuda, conforme o SC-031. Uma falha DEVE levar a rever o fluxo e, quando possível,
  repetir. A falta de participante DEVE ficar registrada como pendência, sem bloquear e sem ser declarada sucesso. Não substitui o SC-014.

As etapas e os PRs propostos são viáveis. Recomendações ao plano:

| #   | Ajuste                                                                                                                                                 | Motivo                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| A1  | Juntar 004.4 e 004.5: editar sem validar e atualizar a cena não é demonstrável                                                                         | Cada incremento precisa funcionar                                                                                      |
| A2  | Entregar os botões de desfazer e refazer no PR 2, com a primeira edição                                                                                | O histórico existe desde a fundação, e mudanças válidas podem ser indesejadas                                          |
| A3  | Fazer cores antes de deslocar paredes                                                                                                                  | Valor alto e risco baixo. O deslocamento depende do PR 0                                                               |
| A4  | Medir na primeira etapa com edição, e não só na 004.11                                                                                                 | A meta de abertura está sem folga                                                                                      |
| A5  | Dividir o PR 4: histórico com a primeira edição (A2), e gravação, exportação e importação em um PR próprio                                             | Têm ameaças, ADR e fronteira de confiança próprias                                                                     |
| A6  | Etapa 004.0, Geometry Editing Extension, em PR 0: candidatas são a consulta do que está ligado a uma parede e o deslocamento com as regras R-01 a R-09 | O deslocamento é regra geométrica e não pode viver na interface. Se o plano provar que os contratos bastam, o PR 0 cai |

### Riscos

| Risco                                                              | Tratamento                                                                                  |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Mudança válida, mas não pretendida                                 | FR-053, FR-058 e desfazer                                                                   |
| Regras geométricas crescerem na interface                          | FR-002, D-01 e verificação automática de fronteiras                                         |
| Deslocar paredes virar um solucionador de restrições               | Regras R-01 a R-09 fechadas, e recusa fora delas                                            |
| Casa editada continuar "confirmada"                                | FR-070, com teste próprio                                                                   |
| Confirmar sem querer o que outra mudança alterou                   | FR-078, FR-086, FR-087 e SC-024                                                             |
| Divergência sumir do aviso ao editar a cota                        | FR-103 e SC-026                                                                             |
| Hipótese revisada ser lida como medida real                        | FR-016, FR-104 e SC-030. O orçamento futuro não pode tratar "revisada" como medida no local |
| Prévia e aplicação darem resultados diferentes                     | FR-106, com a mesma função nas duas, e SC-029                                               |
| PR 2 crescer demais                                                | Revisão de tamanho antes de abrir                                                           |
| Projeto, aparência, cena e histórico divergirem                    | FR-001, FR-120 e teste de desfazer tudo                                                     |
| Cores perdidas ou trocadas quando a geometria muda                 | FR-097, FR-099 e EC-37                                                                      |
| Vazamento de memória ou de recursos gráficos por edições repetidas | SEC-004, NFR-006 e a conferência de recursos da SPEC-003                                    |
| Perda de dados atribuída ao produto                                | FR-134 a FR-136 e exportação                                                                |
| Arquivo importado hostil ou danificado substituir a casa           | FR-141, FR-142, SEC-009 e SEC-013                                                           |
| Configurações não suportadas parecerem defeito                     | Cenário 6 da US-008: o painel diz por que a parede não se move                              |
| Clique e arraste se confundirem                                    | FR-025 e D-06, com mouse, trackpad e toque reais                                            |
| Escopo crescer para CAD, móveis ou orçamento                       | "Fora do Escopo"                                                                            |

### Limitações Conhecidas

- Dois pedaços do mesmo lado, no mesmo ambiente, não podem ter cores diferentes (EC-38).
- A parede sempre engrossa para os dois lados, sem manter uma das faces parada.
- Só paredes ortogonais em configurações suportadas se deslocam. Ambientes com paredes diagonais mudam de tamanho só pelas paredes que se encaixam nas regras.
- O histórico se perde ao recarregar a página.
- Há um só estado. O editor não sabe se uma edição corrige a casa ou testa uma mudança, e por isso nenhum valor dele prova como a casa é hoje.
- Só se edita a casa de exemplo, ou um projeto salvo a partir dela. Ninguém consegue ainda colocar a própria casa.
- A prévia do deslocamento é síncrona. Em projetos pesados, pode parar a página por até cerca de 0,5 s.
- O arquivo exportado não é cifrado.
- O editor não diz que operação deixou uma medida pendente.
- Não há cópia de recuperação da casa trocada por importação ou restauração. A exportação sugerida antes é a única.
- O editor não diz se uma mudança é segura ou permitida em obra. Remover ou deslocar paredes pode exigir um profissional.
- Projetos grandes continuam a bloquear a página por um instante, agora a cada edição.
- Continuam as limitações de visualização da SPEC-003, como o canto cortado ao lado de uma parede oculta.

### Fora do Escopo

- **Topologia**: criar, remover, unir ou dividir paredes, ambientes e aberturas. Deslocar paredes diagonais e divisórias parciais. Arrastar elementos na cena. CAD e solucionador genérico de restrições.
- **Objetos e acabamentos**: móveis, eletrodomésticos, cortinas, decoração, catálogos, texturas, paginação, catálogo de tintas, folhas e sentido de abertura de portas.
- **Simulação**: encaixe de móveis, física, gravidade, navegação livre com colisões, análise estrutural, instalações, fotorrealismo.
- **Custos**: quantidades de materiais, preços e orçamentos.
- **Geometria**: múltiplos pavimentos e o que o Geometry Core não suporta. Edição direta de limites virtuais. Criar e remover cotas, e adotar nelas o valor calculado. Elevação da base das paredes.
- **Comparação**: situação atual e proposta lado a lado, versões do projeto e orçamento diferencial.
- **Conveniências**: entrada em centímetros, outras pontas fixas ao redimensionar, avisos de valores incomuns e cópia de recuperação automática.
- **Plataforma**: IA, upload e interpretação de plantas, NestJS, PostgreSQL, Redis, BullMQ, S3, MinIO, autenticação, nuvem, colaboração, pagamentos e assinaturas.

### Key Entities

- **Projeto em edição**: geometria, nomes e aparência, sempre válidos em conjunto.
- **Aparência**: cores escolhidas para paredes e pisos, ligadas a elementos do projeto. O que falta segue o padrão.
- **Seleção**: nenhum ou um elemento, com tipo e identidade do domínio.
- **Alteração**: intenção da pessoa, com elemento, propriedade e valor novo. Termina confirmada ou rejeitada.
- **Estado candidato**: projeto com a alteração, antes da validação.
- **Rejeição**: motivo compreensível, elementos envolvidos e diagnóstico completo para desenvolvimento.
- **Lista de confirmação**: posições pendentes ligadas a uma parede, com valores atuais. Derivada do projeto e nunca gravada.
- **Passo do histórico**: uma alteração confirmada, com descrição, que pode ser desfeita e refeita.
- **Projeto gravado**: cópia local com versão de formato. Não confiável até ser validada.
- **Arquivo do projeto**: cópia exportada, com o mesmo conteúdo do projeto gravado. Não confiável ao ser importada.
- **Intenção**: o que uma operação declara que muda, acompanha ou fica igual. Serve de segunda conferência do estado candidato.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Na Fixture F, 100% das paredes, dos lados, dos ambientes e das aberturas podem ser selecionados pela lista, só com o teclado. Pela cena, 100% dos
  que estão visíveis.
- **SC-002**: Zero elementos ocultos são selecionados por clique, e zero arrastes de câmera mudam a seleção.
- **SC-003**: 100% dos valores do painel são iguais aos do Geometry Core, depois do arredondamento de exibição.
- **SC-004**: Cada operação aprovada, em cada caso do FR-151, dá o resultado feito à mão, e zero elementos mudam além do que a regra declara.
- **SC-005**: 100% das alterações inválidas previstas são rejeitadas com projeto, histórico e cena iguais aos de antes, e com uma mensagem que cita o elemento em
  conflito.
- **SC-006**: Em sequências geradas que cabem no histórico, de até 100 alterações, todo estado confirmado é válido, desfazer tudo devolve um projeto idêntico ao inicial, e refazer tudo,
  ao final.
- **SC-007**: Zero medidas editadas continuam como confirmadas sem ação da pessoa, e zero cotas são mudadas ou removidas por uma edição geométrica.
- **SC-008**: Os dois lados da parede entre sala e quarto têm cores diferentes, e mudanças de cor alteram zero medidas.
- **SC-009**: Depois de cada alteração, de desfazer e de refazer, câmera, modo, ocultação e sombras estão iguais em 100% dos casos, exceto a câmera no EC-72 e a câmera e o modo no EC-32.
- **SC-010**: Cem alterações seguidas, com desfazer e refazer, não aumentam os recursos gráficos em uso, e a memória se estabiliza dentro do teto do histórico.
- **SC-011**: Na Fixture F, no computador de referência da SPEC-003, a resposta a uma seleção ou mudança de cor aparece em até 100 ms, em 95% das vezes. Teto
  provisório, a confirmar por medição.
- **SC-012**: Na Fixture F, uma alteração geométrica aparece na cena e no painel em até 200 ms, em 95% das vezes. Teto provisório. As metas da SPEC-003
  continuam atingidas.
- **SC-013**: O fluxo completo, de selecionar a refazer, é concluído só com o teclado e sem a cena, com zero violações automáticas de acessibilidade AA.
- **SC-014**: Uma pessoa sem formação técnica muda a largura de uma porta, pinta uma parede e desfaz uma mudança, sem ajuda, em até 5 minutos.
- **SC-015**: 100% das casas salvas reabrem idênticas, e 100% dos dados danificados dos testes são recusados sem ser apagados.
- **SC-019**: 100% dos deslocamentos dos testes que contrariam a intenção são rejeitados, inclusive os quatro geometricamente válidos da tabela "Regras de Deslocamento", cada
  um com a abertura ou a parede que impede.
- **SC-020**: Exportar e importar devolve um projeto idêntico em 100% dos casos, e 100% dos arquivos inválidos ou hostis dos testes deixam a casa atual intacta.
- **SC-021**: Pintar um ambiente muda zero trechos de outros ambientes, e 100% das cores continuam voltadas para o mesmo ambiente depois de deslocar, inverter, desfazer e refazer.
- **SC-022**: Selecionar, mover a câmera, pintar, digitar, renomear, confirmar medidas e editar cotas causam zero reconstruções da geometria.
- **SC-016**: Zero requisições a outras origens, zero dados da planta no console e zero exceções novas de segurança.
- **SC-017**: Os três modos de visualização e a página de diagnóstico continuam com os comportamentos aprovados, e 100% dos testes anteriores passam, ressalvado o
  FR-154.
- **SC-018**: 100% dos requisitos têm ligação com teste ou evidência em um documento de rastreabilidade.
- **SC-023**: Em sequências que passam de 100 alterações, ou do teto de memória, saem só os passos mais antigos, o projeto atual não muda, e desfazer tudo devolve exatamente o estado do passo
  mais antigo disponível.
- **SC-024**: Com uma só parede deslocada, e com duas paredes ligadas e deslocadas, com recarga no meio, a lista é idêntica antes e depois, 100% das pontas compartilhadas começam desmarcadas e mostram as duas distâncias, zero medidas fora da seleção são
  confirmadas, e 100% das listas desatualizadas são recusadas. Desfazer a confirmação muda zero valores.
- **SC-025**: Em uma tela de 360 px, 100% das etapas do NFR-004 são concluídas, sem rolagem lateral da página.
- **SC-026**: 100% das cotas com mais de 1 cm de diferença aparecem no aviso principal, confirmadas ou não, e editar cotas move zero paredes.
- **SC-027**: Em 100% dos cancelamentos, recusas e falhas de importar ou restaurar, casa, histórico e gravação ficam idênticos, exceto com a segunda confirmação do FR-145.
- **SC-028**: A altura em todas as paredes muda 100% das que diferem ou nenhuma, em um passo, e zero alturas iguais perdem a confirmação.
- **SC-029**: Em 100% dos casos de teste, a prévia mostra as mesmas distâncias e a mesma recusa que aplicar produz, salvo a exceção do FR-106, com zero mudanças em projeto, cena, histórico e gravação, zero aplicações ao sair do campo e zero
  cálculos repetidos para a mesma combinação.
- **SC-030**: Zero textos da interface, visíveis ou acessíveis, dizem que uma medida foi "confirmada", "informada por você" ou que o projeto é a casa da pessoa, e "Casa de exemplo" aparece em 100% dos estados com um projeto aberto.
- **SC-031**: A sessão do FR-163 registra se a pessoa, sem ajuda: selecionou uma porta, mudou a largura, explicou a diferença entre aplicar e marcar como revisada, com palavras equivalentes, e desfez. Ou registra a
  pendência.

### Definition of Done

1. Todos os pontos P-01 a P-39 foram decididos pelo responsável e registrados, e a clarificação foi encerrada por ele.
2. Requisitos e critérios de aceitação aprovados têm teste ou evidência, e a rastreabilidade está completa.
3. Formatação, lint, tipos, testes, build, testes de ponta a ponta, auditoria e licenças aprovados, com CI verde em cada PR.
4. Valores esperados feitos à mão antes do código, e os das specs anteriores sem mudança.
5. Controles de segurança conferidos, sem vulnerabilidade alta ou crítica aplicável, e análise de ameaças atualizada.
6. Acessibilidade, aparência em navegador com GPU e as três verificações de design do projeto registradas.
7. Medições reproduzíveis registradas, sem promessa além do que foi medido.
8. ADRs, arquitetura, design system, segurança e README atualizados.
9. Limitações, pendências e riscos residuais registrados. O que não foi conferido é dito como não conferido.
10. `/speckit-converge` sem achados abertos e aprovação formal do responsável.

## Assumptions

- A pessoa edita uma casa que já existe e é válida. Nesta spec, ela parte da Fixture F ou de um arquivo exportado.
- Uma pessoa, uma casa e uma alteração por vez. Não há edição simultânea.
- Desktop com mouse ou trackpad e teclado é o ambiente principal, sem impedir a edição em telas a partir de 360 px. Os navegadores são os já previstos no README.
- A interface é em português e em tema claro.
- A seleção é de um só elemento. Pintar um ambiente inteiro é uma ação do ambiente, e não seleção múltipla.
- Editar a altura vale para uma parede, salvo pela ação explícita para todas (P-33).
- O computador de referência das medições é o mesmo da SPEC-003, um Apple M4, sem que isso prove desempenho em outras máquinas.
- O SC-014 depende de uma pessoa de fora. Sem ela, fica pendente, e não aprovado.
- A revisão segue o modelo anterior: auto-revisão assistida, CI obrigatória e aprovação do responsável pelo produto.
