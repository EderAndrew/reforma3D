# Feature Specification: SPEC-007 — Materials & Budget Engine

**Feature Branch**: `007-materials-budget-engine`

**Created**: 2026-12-26

**Status**: Especificação aprovada e clarificação concluída pelo responsável em 2026-12-26, com P-01 a P-24 decididos conforme as recomendações. Plano aprovado na mesma data. Tarefas em [tasks.md](tasks.md).

**Input**: User description: "SPEC-007 — Materials & Budget Engine: permitir que a pessoa estime os materiais necessários e os custos do projeto residencial, com materiais, consumos e preços informados por ela e medidas do Geometry Core." (descrição completa, seções 1–38, fornecida via `/speckit-specify`)

> **Princípio funcional.** A geometria mede. A pessoa informa materiais, consumos e preços. O sistema calcula. A tela mostra o resultado e o que falta.
>
> **Natureza desta especificação.** A spec define o que a pessoa consegue saber e o que o sistema precisa garantir. Nomes de contratos e tecnologias aparecem só em "Estado Verificado do Repositório", "Restrições Tecnológicas Impostas", "Contratos Atuais e o que Muda" e "Possíveis Extensões".
>
> **Decisões.** Os requisitos que citam um `P-nn` seguem a decisão registrada em "Decisões de Produto" (P-01 a P-24, 2026-12-26).
>
> **Atores.** _Usuário_ (pessoa sem formação técnica que planeja a casa), _Desenvolvedor_ (evolui o projeto) e _Responsável pelo produto_ (aprova escopo, riscos e decisões).

## Clarifications

### Session 2026-12-26

O responsável aprovou a especificação e adotou as recomendações de P-01 a P-24. As três perguntas feitas:

- Q: Quais materiais entram, e com que prioridade (P-01)? → A: B. Tinta e piso em P1. Revestimento, rodapé e auxiliar em P2, na mesma spec.
- Q: Um revestimento pode ocupar só parte de uma parede (P-04)? → A: B. Sim, por uma área em m² que a pessoa informa. A tinta do trecho usa o resto.
- Q: Onde fica o orçamento na tela (P-14)? → A: B. O painel da direita alterna entre "Casa" e "Orçamento". Aplicar material e informar preço ficam no elemento.

Revisão do plano (mesma data): o P-21 passou de 5.000 para 3.000 aplicações e ganhou o limite de 200 ligações de auxiliares. A conta está em [limits.md](contracts/limits.md). O FR-062 passou a pedir ao menos uma embalagem quando há consumo.

Rodada de decisões antes da implementação (mesma data): piso e revestimento aceitam também preço por m² (P-10, FR-076); os campos dizem onde achar cada dado (FR-019); um teste curto com uma pessoa vem depois da primeira tela.

As outras 21 decisões estão em "Decisões de Produto". Na revisão, a RC-09 passou a dizer a posição do lado de fora no desempate e o caso de consumo zero, que faltavam.

## Contexto e Valor

| Pergunta da Constitution           | Resposta                                                                                                                                                                           |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Qual problema resolve              | A pessoa já pinta paredes, mobilia a casa e confere o espaço, mas não sabe quanto comprar nem quanto vai gastar. "Planeje sua casa antes de gastar" ainda não tem a parte do gasto |
| Qual valor entrega                 | Quantidades de compra e custos que acompanham a casa, com o que falta informar dito com clareza                                                                                    |
| Qual complexidade e risco introduz | Dados novos na casa gravada, dinheiro no produto e uma tela nova. O maior risco é um total parcial ser lido como o custo da reforma                                                |
| Como será testado                  | Regras conferidas sem navegador, com valores feitos à mão, propriedades geradas e arquivos hostis. Fluxos completos em navegador                                                   |
| Existe solução mais simples        | Sim: só um campo de preço por objeto e uma soma. Ela não responde quanto comprar de tinta ou piso, que é a pergunta que depende das medidas da casa                                |

### Objetivos

1. Dizer quanto comprar de cada material, a partir das medidas da casa e dos parâmetros da pessoa.
2. Dizer quanto custa o que tem preço, por material, por ambiente e no total.
3. Nunca esconder o que falta: preço ausente não é zero, e total parcial não é custo final.
4. Explicar cada número: superfície, medida, rendimento, margem, embalagem e preço.
5. Manter tudo coerente com a casa, sem impedir nenhuma edição.

## Estado Verificado do Repositório

Conferido em 2026-12-26, na implementação e não só na documentação.

**Entrega anterior**

- A SPEC-006 está integrada: `origin/main` em `470dbdf` (PR #84), com as três verificações da CI aprovadas. Esta branch parte daí. A `main` **local** está atrasada, em `6c4b65e`.
- Pendências herdadas em "Dependências". Nenhuma bloqueia esta spec.

**O que já existe e serve a esta spec**

- **Áreas de parede** (`@repo/geometry`): cada trecho de face traz comprimento, área bruta, área das aberturas e área líquida, ligado à parede, ao lado e ao espaço (ambiente, lado de fora ou não atribuído). As aberturas já vêm descontadas dos dois lados. Cada medida diz se depende só de entradas confirmadas.
- **Piso**: área útil de cada ambiente, inclusive não convexo e integrado por limite virtual, sem a espessura das paredes nem a dos vãos.
- **Rodapé**: o comprimento de cada trecho exclui limites virtuais, e cada abertura informa onde começa e termina sobre a face. Isso basta para descontar portas e passagens **sem mudar o Geometry Core**.
- **Referência estável de superfície** (`@repo/editor`): a cor de parede já é gravada por parede, lado e ambiente (ou lado de fora), e a do piso, por ambiente.
- **Editor**: alterações por candidato, histórico por cópias (100 passos), gravação automática, arquivo e importação que só troca a casa depois de validar e gravar.
- **Objetos**: até 200, com identidade, tipo, medidas e origem de cada medida. O ambiente de cada um vem do ponto de referência, com "Fora dos ambientes" como grupo próprio.
- **Ciclo de resultados derivados** (SPEC-006): cálculo depois da alteração confirmada, nunca durante um arraste, fora do histórico e do arquivo, com os estados "em andamento", "completa", "incompleta" e "indisponível".

**O que não existe**

- Material, rendimento, preço, moeda ou orçamento em qualquer pacote. As specs 004 e 005 os deixaram fora de propósito.
- Leitura de número decimal que não seja medida em metros.
- Teto, área de soleira, área ocupada por paredes, contorno externo e região dentro de uma face.
- Identidade gravável para a ponta livre de uma divisória.
- Categorias "Móveis" e "Eletrodomésticos": o catálogo agrupa por Sala, Quarto, Cozinha, Banheiro e lavanderia, e Decoração.
- Impressão, CSV ou PDF.
- Exportar o projeto sem as informações financeiras. É uma ideia para o futuro; nesta versão há só o aviso.

**Diferenças entre documentação e implementação**

| #   | Onde                    | O que diz                                        | O que é                                                                                        |
| --- | ----------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| D1  | README do Geometry Core | "Nenhuma parte do produto o usa ainda"           | É usado por renderer, editor, validação espacial e aplicação. Texto antigo, não corrigido aqui |
| D2  | Solicitação, seção 16   | Exemplo com Móveis, Eletrodomésticos e Decoração | O catálogo não tem essa divisão (P-15)                                                         |
| D3  | Design system, layout   | O orçamento da captura "não entra na tela"       | Era verdade até aqui. Esta spec muda isso, e o texto é atualizado na entrega                   |

**Sondagem.** Um script descartável, fora do repositório, leu a Casa F pelos contratos atuais. Não é teste nem benchmark. Os valores batem com as contas à mão do contrato de fixtures da SPEC-002.

| Ambiente   | Área líquida das paredes | Piso     | Parede no perímetro | Vãos no chão | Rodapé (conta: parede − vãos) |
| ---------- | ------------------------ | -------- | ------------------- | ------------ | ----------------------------- |
| Sala       | 36,96 m²                 | 22,30 m² | 15,90 m             | 1,70 m       | 14,20 m                       |
| Cozinha    | 25,26 m²                 | 13,57 m² | 10,50 m             | 0,90 m       | 9,60 m                        |
| Quarto     | 35,55 m²                 | 14,00 m² | 15,00 m             | 1,50 m       | 13,50 m                       |
| Banheiro   | 22,47 m²                 | 5,00 m²  | 9,00 m              | 0,70 m       | 8,30 m                        |
| Lavanderia | 20,19 m²                 | 4,75 m²  | 8,80 m              | 1,70 m       | 7,10 m                        |

Três conclusões:

1. **A face sul da sala são dois trechos**, separados pela divisória, com a mesma referência gravável. A área de uma referência é a **soma** dos trechos dela.
2. **A ponta livre da divisória** (0,27 m²) entra na área da sala, mas não tem referência gravável. Precisa de regra (P-05).
3. **A conta comum de computador erra embalagens.** Em 24.276 combinações de área, margem e cobertura, 236 deram **uma embalagem a mais**. Exemplo: 3 m² com 10% e caixa de 1,65 m² são exatamente 2 caixas, e a conta comum dá 3.

## Vocabulário

| Termo                 | Significado                                                                                                                        |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Material              | O que a pessoa cadastra para comprar, com tipo, nome, consumo, embalagem, margem e preço. Não é a cor da cena                      |
| Aplicação             | A indicação de que um material vai em uma superfície                                                                               |
| Trecho de parede      | Um lado de uma parede voltado para um ambiente ou para fora. A mesma referência da cor                                             |
| Base de cálculo       | A área ou o comprimento que o Geometry Core dá para as superfícies com aquele material                                             |
| Rendimento, cobertura | Quanto uma unidade ou embalagem cobre, como a pessoa leu no produto                                                                |
| Consumo               | O que a base pede, **antes** da margem                                                                                             |
| Quantidade necessária | Consumo com a margem                                                                                                               |
| Quantidade de compra  | Número inteiro de embalagens                                                                                                       |
| Sobra estimada        | O que se compra a mais que a quantidade necessária                                                                                 |
| Pendência             | Informação que falta para um item ter quantidade ou custo                                                                          |
| Total conhecido       | Soma dos custos que puderam ser calculados. Nunca é chamado de custo da reforma                                                    |
| Medida revisada       | A medida `confirmed` do Geometry Core, com o nome usado na tela. **Não** quer dizer medida no local (risco registrado na SPEC-004) |

## Escopo

**Dentro**: materiais cadastrados pela pessoa; aplicação em paredes e pisos; quantidades e embalagens; preços de materiais e objetos; orçamento por categoria, material, ambiente e total; pendências; explicação das contas; atualização com as edições; histórico, gravação e arquivo.

**Fora do Escopo**

- **Inteligência artificial**: qualquer uso, inclusive importação de plantas e reconhecimento de materiais.
- **Comércio**: busca ou atualização de preços, lojas, marketplaces, fornecedores, comparação, recomendação, SKU, estoque, disponibilidade e entregas.
- **Otimização**: vários tamanhos de embalagem, compras entre fornecedores, cortes, paginação, assentamento e juntas.
- **Obra**: mão de obra (proibida pela Constitution III), frete, impostos, instalação, cronograma, contratação, pagamentos, nota fiscal, financiamento, estrutura, fundações, elétrica e hidráulica.
- **Dinheiro**: outras moedas e câmbio.
- **Garantia**: certificação de quantitativos e recomendação técnica de instalação.
- **Plataforma**: backend, banco de dados, filas, armazenamento remoto, autenticação, nuvem, colaboração, cobrança e entitlements.
- **Comparação** entre a situação atual e a proposta, e orçamento diferencial (já fora na SPEC-004).

## User Scenarios & Testing _(mandatory)_

As histórias mantêm os números da solicitação. Ajustes: a **US-003** foi dividida em piso (P1) e revestimento (P2), e a **US-012** foi reunida à US-006, porque a lista de compras é a própria consolidação mostrada em lista. Nenhuma história é P3. As prioridades dependem do P-01.

**Fluxo vertical mínimo**: US-001 + US-002 + US-009, com uma tinta em uma parede, quantidade, embalagens e custo.

Os valores abaixo são da Casa F, feitos à mão. "Tinta A": 10 m² por litro por demão, 2 demãos, margem de 10%, lata de 3,6 L a R$ 95,00. "Piso A": caixa de 2,2 m² a R$ 85,00, margem de 10%. São ilustrativos, e não recomendações.

### User Story 1 — Cadastrar materiais (Priority: P1) · US-001

Como usuário, quero cadastrar materiais e seus parâmetros, para usá-los no planejamento da reforma.

**Why this priority**: sem material não há cálculo.

**Independent Test**: cadastrar uma tinta, corrigir um valor, desfazer e conferir que nada foi preenchido pelo sistema.

**Acceptance Scenarios**:

1. **Given** uma casa sem materiais, **When** a pessoa cadastra "Tinta A" com todos os parâmetros, **Then** o material aparece na lista, sem aplicação e sem custo.
2. **Given** o cadastro aberto, **When** nenhum valor foi digitado, **Then** rendimento, demãos, margem, embalagem e preço estão vazios, e nenhum valor é sugerido (P-09).
3. **Given** uma tinta só com nome e tipo, **When** a pessoa salva, **Then** ela é aceita, e as informações que faltam são listadas.
4. **Given** um rendimento "0", "-5" ou "abc", **When** a pessoa confirma, **Then** o valor é recusado com explicação, o texto continua no campo e o material fica como estava.
5. **Given** dois materiais chamados "Branco", **When** a pessoa consulta a lista, **Then** eles são dois itens, com quantidades separadas e distinguíveis.

---

### User Story 2 — Estimar pintura (Priority: P1) · US-002

Como usuário, quero saber quanta tinta comprar para as paredes que escolhi.

**Why this priority**: é o cálculo mais comum e o que melhor usa a geometria.

**Independent Test**: aplicar a Tinta A às paredes da sala e da cozinha e conferir litros, latas e custo com a conta à mão.

**Acceptance Scenarios**:

1. **Given** a Tinta A nas paredes da sala, **When** o cálculo termina, **Then** a base é 36,96 m², o consumo, 7,392 L, a quantidade necessária, 8,1312 L, e a compra, 3 latas.
2. **Given** a mesma tinta também na cozinha, **Then** a base é 62,22 m², a quantidade necessária, 13,6884 L, e a compra, **4** latas (14,4 L), por R$ 380,00.
3. **Given** a parede entre a sala e o quarto, **When** a tinta é aplicada só no lado da sala, **Then** o lado do quarto não entra na conta, e a porta é descontada uma vez do lado da sala.
4. **Given** uma tinta com rendimento de pintura acabada de 35 m² por lata, **When** é aplicada a 62,22 m² com margem de 10%, **Then** a compra é de 2 latas, e as demãos não são pedidas nem multiplicadas.
5. **Given** uma parede pintada de azul na cena, **When** nenhuma tinta foi aplicada, **Then** nenhum material nem custo é criado (P-03).

---

### User Story 3 — Estimar pisos (P1) e revestimentos de parede (P2) · US-003

Como usuário, quero saber quantas caixas de piso e de revestimento comprar.

**Why this priority**: o piso usa uma área já pronta e tem alto valor. O revestimento depende do P-04.

**Independent Test**: aplicar o Piso A ao quarto e conferir as 7 caixas exatas.

**Acceptance Scenarios**:

1. **Given** o Piso A no quarto (14,00 m²), **Then** a área necessária é 15,4 m², e a compra, exatamente 7 caixas, por R$ 595,00.
2. **Given** um piso com caixa de 1,65 m² e margem de 10% em uma área de 3 m², **Then** são **2** caixas, e não 3.
3. **Given** sala e cozinha integradas por limite virtual, com o mesmo piso, **Then** a base é 35,87 m², sem falta nem repetição na divisa.
4. **Given** um sofá e um tapete na sala, **Then** a área do piso é a mesma que sem eles, e a explicação diz isso.
5. **Given** um revestimento informado para 6 m² de um trecho de parede com 10 m² líquidos, e uma tinta no mesmo trecho, **Then** o revestimento usa 6 m² e a tinta, 4 m² (P-04).
6. **Given** um piso com caixa de 2,2 m², **When** a pessoa informa R$ 39,90 por m², **Then** a tela mostra "R$ 39,90 × 2,2 m² = R$ 87,78 por caixa" antes de salvar, e guarda R$ 87,78 (FR-076).
7. **Given** esse piso salvo, **When** a pessoa muda a caixa para 2,5 m², **Then** o preço continua R$ 87,78, e a tela pede para conferi-lo.

---

### User Story 5 — Informar preços de móveis e decoração (Priority: P1) · US-005

Como usuário, quero informar o preço dos objetos do meu projeto.

**Why this priority**: é o maior gasto de quem só decora, e não depende de materiais.

**Independent Test**: dar preço ao sofá, duplicar, mudar a medida, remover e desfazer, conferindo o total em cada passo.

**Acceptance Scenarios**:

1. **Given** um sofá sem preço, **When** a pessoa informa R$ 2.500,00, **Then** o total conhecido sobe R$ 2.500,00, e medida, posição e cor não mudam.
2. **Given** um objeto sem preço, **Then** ele é pendência, e nunca R$ 0,00. **Given** o preço "0", **Then** ele tem custo zero conhecido e não é pendência.
3. **Given** um sofá com preço, **When** é duplicado, **Then** a cópia tem o mesmo preço, e o anúncio diz que o preço foi copiado (P-12).
4. **Given** um guarda-roupa com preço, **When** a largura muda, **Then** o preço continua o mesmo, marcado "confira o preço", e continua no total (P-12).
5. **Given** um objeto fora dos ambientes ou com conflito de espaço, **Then** ele continua no orçamento, no grupo do lugar onde está.
6. **Given** um sofá que a pessoa já tem, **When** ela marca "Não vou comprar", **Then** ele sai dos custos e das pendências, e a quantidade de itens assim aparece (P-13).

---

### User Story 6 — Consolidar materiais e ver a lista de compras (Priority: P1) · US-006 e US-012

Como usuário, quero uma lista do que comprar, somando o mesmo material usado em vários ambientes.

**Why this priority**: arredondar por ambiente faz a pessoa comprar a mais.

**Independent Test**: usar a Tinta A na sala e na cozinha e conferir 4 latas, e não 3 + 2.

**Acceptance Scenarios**:

1. **Given** a Tinta A na sala (sozinha, 3 latas) e na cozinha (sozinha, 2 latas), **Then** a lista mostra uma linha com 4 latas, 14,4 L comprados, 13,6884 L necessários e 0,7116 L de sobra, no arredondamento da tela.
2. **Given** duas tintas de mesmo nome, cor e preço, cadastradas à parte, **Then** há duas linhas, cada uma com seu arredondamento.
3. **Given** a lista, **Then** cada material mostra quantidade necessária, embalagens, preço, custo, ambientes e o que falta, e cada objeto mostra nome, ambiente e preço.
4. **Given** nenhum material nem objeto, **Then** a lista diz que está vazia e como começar, sem mostrar R$ 0,00 como resultado.

---

### User Story 7 — Consultar o orçamento (Priority: P1) · US-007

Como usuário, quero ver os custos por categoria e por ambiente, para saber onde vai o dinheiro.

**Why this priority**: é a pergunta central da spec.

**Independent Test**: Tinta A na sala e na cozinha, Piso A no quarto e um sofá na sala; conferir que as duas divisões somam o mesmo total.

**Acceptance Scenarios**:

1. **Given** tinta (R$ 380,00), piso (R$ 595,00) e sofá (R$ 2.500,00), **Then** o total conhecido é R$ 3.475,00, por categoria e por ambiente.
2. **Given** o mesmo caso, **Then** a tinta custa R$ 225,73 na sala e R$ 154,27 na cozinha, e a explicação diz que a compra é uma só e que o valor por ambiente é uma divisão (P-11).
3. **Given** três itens sem preço, **Then** o total aparece como "Total conhecido", com "3 itens sem preço" ao lado, no mesmo destaque de leitura.
4. **Given** todos os itens com preço, **Then** a tela diz que os itens **listados** têm preço, e que serviços e itens não cadastrados não estão incluídos. Nunca diz "orçamento completo" sem essa ressalva.

---

### User Story 8 — Ver o que falta (Priority: P1) · US-008

Como usuário, quero saber o que ainda preciso informar.

**Why this priority**: evita que um total parcial engane.

**Independent Test**: criar um material sem rendimento, outro sem preço e um objeto sem preço; ir de cada pendência ao campo certo.

**Acceptance Scenarios**:

1. **Given** uma tinta aplicada sem rendimento, **Then** a pendência diz "falta o rendimento", e quantidade e custo aparecem como "não calculado".
2. **Given** um piso aplicado sem preço, **Then** as caixas são calculadas, e só o custo está pendente.
3. **Given** uma pendência, **When** a pessoa a escolhe, **Then** chega ao campo que falta, com o foco nele.
4. **Given** paredes sem material, **Then** elas não são pendência, e a tela informa quantas superfícies estão sem material (P-16).

---

### User Story 9 — Entender os cálculos (Priority: P1) · US-009

Como usuário, quero ver de onde veio cada número.

**Why this priority**: um número sem explicação não serve para decidir uma compra.

**Independent Test**: abrir a conta da Tinta A e refazê-la numa calculadora só com o que está na tela.

**Acceptance Scenarios**:

1. **Given** a Tinta A na sala e na cozinha, **When** a pessoa abre "Como foi calculado", **Then** vê cada superfície com sua área, a soma, o rendimento, as demãos, a margem, a embalagem, as latas e o custo, em linguagem comum.
2. **Given** a face sul da sala, **Then** a explicação mostra a área antes e depois de descontar a porta e a janela.
3. **Given** um valor arredondado na tela, **Then** as contas usam o valor sem arredondar, e a explicação avisa disso.

---

### User Story 10 — Orçamento que acompanha a edição (Priority: P1) · US-010

Como usuário, quero que o orçamento mude junto com a casa.

**Why this priority**: um número antigo é pior que nenhum.

**Independent Test**: mudar a altura de todas as paredes, desfazer e refazer, conferindo latas e custo.

**Acceptance Scenarios**:

1. **Given** a Tinta A na sala e na cozinha com 4 latas, **When** a altura de todas as paredes passa de 2,70 m para 2,90 m, **Then** a base vira 67,50 m², e a compra, 5 latas, por R$ 475,00. **When** a pessoa desfaz, **Then** voltam 4 latas e R$ 380,00.
2. **Given** um arraste em andamento, **Then** o orçamento diz que há uma edição em andamento, e não mostra os números antigos como atuais.
3. **Given** uma mudança de preço, **Then** a cena, a câmera, a seleção e a "Conferência do espaço" não são refeitas nem mudam.
4. **Given** uma mudança de câmera, seleção ou cor da cena, **Then** nenhuma quantidade ou custo muda.

---

### User Story 11 — Guardar as informações (Priority: P1) · US-011

Como usuário, quero salvar, exportar e importar o projeto sem perder materiais e preços.

**Why this priority**: são dados digitados à mão.

**Independent Test**: exportar, apagar, importar e comparar; abrir uma casa antiga e conferir que nada foi gravado.

**Acceptance Scenarios**:

1. **Given** uma casa com materiais e preços, **When** é exportada e importada, **Then** todos os dados informados voltam iguais, e os resultados são os mesmos.
2. **Given** uma gravação de versão anterior, **When** é aberta, **Then** funciona como antes, com orçamento vazio, e nada é gravado até a primeira alteração (P-20).
3. **Given** um arquivo com preço negativo ou material inexistente, **When** é importado, **Then** é recusado inteiro, com explicação, e a casa atual não muda.
4. **Given** o cadastro de um material, **When** a pessoa desfaz, **Then** o material some em um passo, e refazer o traz de volta igual.

---

### User Story 13 — Entender as limitações (Priority: P1) · US-013

Como usuário, quero saber quando uma estimativa depende de medida não revisada ou de cota que não bate.

**Why this priority**: precisão matemática não é precisão da medida (Constitution III).

**Independent Test**: aplicar piso em um ambiente com medida não revisada e outro com cota divergente, e ler os avisos.

**Acceptance Scenarios**:

1. **Given** um ambiente com medidas não revisadas, **Then** a quantidade é calculada e traz "depende de medidas não revisadas", com o ambiente.
2. **Given** uma cota de 5,05 m em um ambiente que o desenho dá com 5,00 m, **Then** o cálculo usa o desenho, e o aviso mostra os dois valores (P-24).
3. **Given** todas as medidas revisadas, **Then** nenhum texto diz que elas foram medidas no local.
4. **Given** qualquer consulta ao orçamento, **Then** a explicação de que são estimativas está visível, sem precisar abrir nada.

---

### User Story 4 — Estimar rodapés e materiais auxiliares (Priority: P2) · US-004

Como usuário, quero saber quanto rodapé, argamassa e rejunte comprar.

**Why this priority**: completa o piso, mas o orçamento já é útil sem isso.

**Independent Test**: rodapé no quarto e argamassa ligada ao piso, conferidos com a conta à mão.

**Acceptance Scenarios**:

1. **Given** um rodapé com peça de 2,40 m e margem de 10% no quarto, **Then** o comprimento é 13,50 m (15,00 m menos portas de 0,80 m e 0,70 m), o necessário, 14,85 m, e a compra, 7 peças.
2. **Given** a sala integrada à cozinha, **Then** o limite virtual não conta, a divisória conta nas duas faces e na ponta, e o comprimento da sala é 14,20 m.
3. **Given** uma janela com peitoril de 0,90 m, **Then** o rodapé passa por baixo sem desconto.
4. **Given** argamassa de 5 kg/m², margem de 10% e saco de 20 kg, ligada ao Piso A no quarto, **Then** são 77 kg e 4 sacos.
5. **Given** um piso sem material auxiliar ligado, **Then** nada é acrescentado nem sugerido.

### Edge Cases

**Superfícies e medidas**

| #     | Caso                                                           | Comportamento                                                                                   |
| ----- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| EC-01 | Trecho com área líquida zero (vão do tamanho da parede)        | Consumo zero, dito como "nada a cobrir". Não é pendência                                        |
| EC-02 | Superfície sem medida disponível                               | "Não calculado", com a causa. As outras são calculadas, e o material fica com resultado parcial |
| EC-03 | Um lado de parede dividido em vários trechos por uma divisória | Uma aplicação soma os trechos com a mesma referência                                            |
| EC-04 | Parede compartilhada com materiais diferentes em cada lado     | Dois consumos independentes. A abertura é descontada uma vez de cada lado                       |
| EC-05 | Ambientes integrados por limite virtual                        | O limite não tem área nem comprimento. Cada ambiente usa a própria área                         |
| EC-06 | Ambiente não convexo                                           | Área do Geometry Core, sem retângulo envolvente                                                 |
| EC-07 | Paredes de alturas diferentes no mesmo ambiente                | Cada trecho usa a altura da própria parede                                                      |
| EC-08 | Ponta livre de divisória                                       | Regra do FR-027                                                                                 |
| EC-09 | Espaço fechado sem ambiente declarado                          | Não recebe material. É dito como não incluído                                                   |
| EC-10 | Parede diagonal, com área de infinitas casas decimais          | Mesmo resultado em qualquer ordem de soma. Sem embalagem a mais por resíduo da conta (FR-062)   |
| EC-11 | Janela com elevação zero, até o chão                           | Interrompe o rodapé, como uma porta                                                             |
| EC-12 | Parede com base acima do piso                                  | Não recebe rodapé                                                                               |
| EC-13 | Edição que faz um trecho externo deixar de existir             | A edição é aceita. A aplicação sai no mesmo passo, com anúncio, e volta ao desfazer (P-17)      |
| EC-14 | Área parcial de revestimento maior que a área líquida atual    | O material fica sem cálculo naquele trecho, com aviso. A área informada não é reduzida          |

**Materiais e parâmetros**

| #     | Caso                                                       | Comportamento                                                                                  |
| ----- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| EC-15 | Rendimento, consumo ou embalagem zero                      | Recusado. Nunca chega a uma divisão                                                            |
| EC-16 | Demãos zero, fracionárias ou acima do limite               | Recusado, com a faixa aceita                                                                   |
| EC-17 | Margem zero                                                | Aceita, e dita como "sem margem". Diferente de margem não informada                            |
| EC-18 | Margem negativa ou acima do limite                         | Recusada                                                                                       |
| EC-19 | Mais casas decimais que o aceito                           | Recusado com explicação, sem arredondar                                                        |
| EC-20 | "1.234,56", "1,234.56" ou "R$ 95"                          | FR-073: ponto de milhar e "R$" em preço são aceitos só na forma brasileira. O resto é recusado |
| EC-21 | Materiais com nomes iguais                                 | Continuam separados                                                                            |
| EC-22 | Mudar um material usado em vários ambientes                | Todos mudam em um passo, e a tela diz em quantos lugares ele é usado antes da mudança          |
| EC-23 | Remover material em uso                                    | P-17                                                                                           |
| EC-24 | Trocar o acabamento de um trecho que já tem um             | O novo substitui, e a tela diz qual saiu. Um passo no histórico                                |
| EC-25 | Aplicar a um ambiente em que parte já tem o mesmo material | Só o que falta muda. Se nada muda, nada entra no histórico                                     |
| EC-26 | Quantidade exatamente múltipla da embalagem                | Sem embalagem a mais                                                                           |
| EC-27 | Quantidade logo acima do múltiplo (7,001 embalagens)       | Uma embalagem a mais                                                                           |
| EC-28 | Quantidade muito pequena (0,01 L)                          | Uma embalagem. Na tela, "menos de 0,01" quando arredondaria para zero                          |
| EC-29 | Mais embalagens que o limite                               | "Quantidade grande demais para calcular", sem número errado                                    |

**Dinheiro e objetos**

| #     | Caso                                                               | Comportamento                                                                 |
| ----- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| EC-30 | Preço ausente                                                      | Pendência. Nunca zero, nem na soma nem na tela                                |
| EC-31 | Preço zero                                                         | Custo zero conhecido                                                          |
| EC-32 | Preço negativo ou acima do limite                                  | Recusado                                                                      |
| EC-33 | Custo de uma embalagem dividido entre três ambientes iguais        | Os centavos somam o total (R$ 100,00 → 33,34 + 33,33 + 33,33), com ordem fixa |
| EC-34 | Objeto com preço removido, e outro inserido com a identidade livre | O novo não herda o preço (FR-083)                                             |
| EC-35 | Medida mudada de um objeto com preço                               | FR-085. Desfazer volta à medida e ao estado do preço                          |
| EC-36 | Mover, girar, elevar, pintar ou renomear objeto com preço          | O preço não muda e não pede conferência. Mover pode mudar o ambiente do custo |
| EC-37 | Objeto fora dos ambientes                                          | Grupo "Fora dos ambientes", dentro do total                                   |
| EC-38 | Objeto com conflito de espaço                                      | Sem efeito no orçamento                                                       |
| EC-39 | 200 objetos com preço máximo e materiais no limite                 | Total exato, sem perda de centavos                                            |

**Orçamento, edição e arquivo**

| #     | Caso                                                                                                 | Comportamento                                                                                                                                              |
| ----- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-40 | Casa sem materiais e sem objetos                                                                     | "Nada no orçamento ainda", e não "R$ 0,00"                                                                                                                 |
| EC-41 | Só itens sem preço                                                                                   | "Nenhum custo conhecido", com a quantidade de pendências                                                                                                   |
| EC-42 | Ambiente sem materiais nem objetos                                                                   | Aparece sem custo, dito como "nada informado"                                                                                                              |
| EC-43 | Material sem nenhuma aplicação                                                                       | Fica na lista de materiais, fora das compras e das pendências                                                                                              |
| EC-44 | Arraste ou prévia cancelada                                                                          | O orçamento confirmado volta, sem cálculo novo                                                                                                             |
| EC-45 | Operação recusada                                                                                    | Casa, orçamento e histórico ficam iguais                                                                                                                   |
| EC-46 | Campo digitado e não aplicado                                                                        | Dito como não aplicado. O orçamento usa o último valor aplicado                                                                                            |
| EC-47 | Desfazer além da criação de um material                                                              | Material e aplicações somem juntos, sem referência solta                                                                                                   |
| EC-48 | Voltar ao exemplo ou trocar de casa                                                                  | Materiais e preços da anterior não passam para a nova. Vale a confirmação que já existe                                                                    |
| EC-49 | Casa gravada nas versões 1 ou 2                                                                      | FR-161 e FR-162                                                                                                                                            |
| EC-50 | Arquivo com material repetido, aplicação repetida ou referência inexistente                          | Recusado inteiro                                                                                                                                           |
| EC-51 | Versão do arquivo que o app não conhece                                                              | Recusado sem apagar nada, como hoje                                                                                                                        |
| EC-52 | Falha ao gravar                                                                                      | Situação "Não foi possível salvar" que já existe. O orçamento continua na tela                                                                             |
| EC-53 | Falha no cálculo                                                                                     | "Orçamento indisponível", com "Tentar de novo". Edição, gravação e exportação continuam                                                                    |
| EC-54 | Materiais, aplicações ou texto acima do limite                                                       | Recusado antes do cálculo, com explicação                                                                                                                  |
| EC-55 | Nome de material com marcação, controle ou direção de texto                                          | Marcação aparece como texto. Controle e direção são recusados, como nos objetos                                                                            |
| EC-56 | Nome que imita aviso ("Total: R$ 0,00")                                                              | Delimitado e com o tipo do item                                                                                                                            |
| EC-57 | Soma das partes diferente do total                                                                   | Não pode acontecer (FR-075). Se a conferência falhar, vale o EC-53, e nenhum total aparece                                                                 |
| EC-58 | Operação de orçamento que deixaria a casa grande demais para gravar, ou casa que já passou do máximo | Recusada inteira (FR-152). Numa casa já acima do máximo, a que diminui é aceita, e a tela diz que nada está sendo salvo ([limits.md](contracts/limits.md)) |
| EC-59 | Preço por m² sem os m² da caixa                                                                      | Não converte. A tela pede os m² da caixa e mantém o texto digitado                                                                                         |
| EC-60 | Preço por m² positivo que daria menos de meio centavo por caixa, ou acima do limite de preço         | Recusado com explicação. Nunca vira preço zero                                                                                                             |
| EC-61 | Mudar os m² da caixa de um material que já tem preço                                                 | O preço fica igual. Antes de salvar, a tela diz: "Confira o preço da caixa". O aviso não é guardado                                                        |

## Requirements _(mandatory)_

Requisitos com `P-nn` seguem a decisão registrada.

### Functional Requirements

**Princípios**

- **FR-001**: Toda área e todo comprimento DEVEM vir da análise do Geometry Core da casa atual. A malha 3D, a cor da cena e o texto da tela NÃO DEVEM ser fonte de medida. (US-002, US-003, US-004)
- **FR-002**: Calcular ou consultar o orçamento NÃO DEVE mudar geometria, objetos, aparência nem a situação de nenhuma medida. (US-010, US-013)
- **FR-003**: Nenhuma edição aceita hoje DEVE passar a ser recusada por causa de materiais, preços ou pendências. (US-010)
- **FR-004**: Os resultados da "Conferência do espaço" NÃO DEVEM mudar, excluir nem bloquear itens do orçamento. (US-005)
- **FR-005**: O sistema NÃO DEVE sugerir, preencher nem estimar rendimento, consumo, margem, demãos, embalagem ou preço. (US-001)
- **FR-006**: Os cálculos DEVEM funcionar sem rede, sem serviço externo e sem inteligência artificial. (US-001)

**Materiais**

- **FR-010**: A pessoa DEVE poder cadastrar, editar e remover materiais dos tipos: tinta, piso, revestimento de parede, rodapé e auxiliar (P-01, P-02). (US-001)
- **FR-011**: Cada tipo DEVE ter só os parâmetros da tabela "Parâmetros por Tipo". (US-001)
- **FR-012**: Só tipo e nome DEVEM ser obrigatórios para salvar. Cada parâmetro ausente DEVE continuar ausente, e nunca virar zero ou padrão. (US-001, US-008)
- **FR-013**: O nome DEVE seguir a regra dos objetos: de 1 a 100 caracteres, sem controle nem direção de texto. Nomes repetidos DEVEM ser aceitos. (US-001)
- **FR-014**: Cada material DEVE ter identidade própria e estável, que não muda ao editar. Só ela DEVE definir o que é o mesmo material: nome, cor ou preço iguais NÃO DEVEM juntar dois. (US-001, US-006)
- **FR-015**: Um material DEVE poder ser usado em vários ambientes. Editá-lo DEVE atualizar todos os usos em um passo. (US-001, US-006)
- **FR-016**: O tipo NÃO DEVE mudar depois da criação. (US-001)
- **FR-017**: Um material DEVE poder ter uma observação opcional, em texto simples de até 200 caracteres. Um endereço nela NÃO DEVE virar link (P-02). (US-001)
- **FR-018**: Remover um material em uso DEVE pedir confirmação, dizendo quantas aplicações e ligações saem juntas, e DEVE ser um só passo, reversível (P-17). (US-001)
- **FR-019**: Cada campo de material DEVE ter uma ajuda curta com o que significa e onde achar o dado (rótulo, embalagem, loja ou fabricante), distinguindo rendimento por demão e pintura acabada. A ajuda NÃO DEVE ter valor sugerido nem exemplo com número de produto. (US-001)

**Aplicação às superfícies**

- **FR-020**: A pessoa DEVE poder aplicar tinta e revestimento a um trecho de parede ou às paredes de um ambiente, e piso e rodapé a um ambiente. O lado de fora DEVE poder ser escolhido por trecho e nunca entrar sozinho (P-05). (US-002, US-003, US-004)
- **FR-021**: Aplicar a várias superfícies de uma vez DEVE ser atômico: um passo no histórico, e tudo ou nada. (US-002)
- **FR-022**: Cada trecho DEVE ter no máximo uma tinta e um revestimento. Cada ambiente DEVE ter no máximo um piso e um rodapé. Aplicar outro do mesmo tipo DEVE substituir, dizendo o que saiu. (US-002, US-003)
- **FR-023**: Um revestimento DEVE poder ocupar o trecho inteiro ou uma área informada pela pessoa, em m². A tinta do mesmo trecho DEVE usar a área líquida menos a do revestimento, e zero quando ele ocupa tudo (P-04). (US-003)
- **FR-024**: A área informada DEVE ser dita como informada pela pessoa, e NÃO DEVE ser ajustada quando a parede muda. Se passar da área líquida, revestimento e tinta daquele trecho DEVEM ficar sem cálculo, com aviso. (US-003, US-013)
- **FR-025**: Material e cor da cena DEVEM ser independentes: pintar na cena NÃO DEVE criar material, e aplicar, editar ou remover material NÃO DEVE mudar a cor (P-03). (US-002)
- **FR-026**: A pessoa DEVE poder remover uma aplicação sem remover o material. (US-002)
- **FR-027**: A ponta livre de uma parede DEVE entrar na conta quando os dois lados dessa parede têm o mesmo material, no trecho inteiro. Senão, DEVE ficar fora, e a explicação DEVE dizer a área não contada (P-05). (US-002)
- **FR-028**: Se uma edição fizer uma superfície deixar de existir, a aplicação DEVE sair no mesmo passo, com anúncio, e voltar ao desfazer. Nenhuma referência solta DEVE restar (P-17). (US-010)

**Superfícies**

- **FR-030**: A base de tinta e revestimento DEVE ser a área **líquida** já calculada, sem novo desconto de aberturas. (US-002, US-003)
- **FR-031**: Cada lado de uma parede compartilhada DEVE ser uma superfície própria, e nenhuma superfície DEVE contar duas vezes no mesmo material. (US-002)
- **FR-032**: A base do piso DEVE ser a área útil do ambiente, sem descontar móveis. (US-003)
- **FR-033**: Tetos, soleiras, topos de parede, espessura dos vãos, molduras e espaços sem ambiente NÃO DEVEM ser calculados. A tela DEVE listá-los como não incluídos (P-05). (US-002, US-003, US-013)
- **FR-034**: Uma superfície sem medida DEVE deixar o resultado do material **parcial**, com a causa, sem impedir as outras. Um resultado parcial NÃO DEVE ter custo no total. (US-008)

**Pintura**

- **FR-040**: O rendimento da tinta DEVE dizer a que se refere (litro ou embalagem) e se vale por demão ou para a pintura acabada (P-08). (US-002)
- **FR-041**: Com rendimento por demão, as demãos DEVEM ser obrigatórias para calcular e multiplicar a área. Com pintura acabada, NÃO DEVEM ser pedidas nem aplicadas. (US-002)
- **FR-042**: Com rendimento por embalagem, o volume DEVE ser opcional. Sem ele, a tela DEVE mostrar só embalagens, e não litros. (US-002)

**Pisos, revestimentos, rodapés e auxiliares**

- **FR-045**: Pisos e revestimentos DEVEM usar a cobertura por embalagem, em m². (US-003)
- **FR-050**: O comprimento de rodapé de um ambiente DEVE ser a soma dos trechos de parede e pontas livres voltados para ele, com base no piso, menos a largura de cada vão que chega ao chão: portas, passagens e janelas com elevação zero (P-06). (US-004)
- **FR-051**: Limites virtuais NÃO DEVEM contar, e janelas elevadas NÃO DEVEM ser descontadas. (US-004)
- **FR-052**: A compra de rodapé DEVE ser em peças inteiras, pelo comprimento total e sem simular cortes. A tela DEVE dizer isso. (US-004)
- **FR-055**: Um auxiliar DEVE ser ligado pela pessoa a um ou mais pisos ou revestimentos, com consumo em kg por m² (P-07). (US-004)
- **FR-056**: A base do auxiliar DEVE ser a área em que o material principal foi aplicado, **antes** da margem do principal. Só a margem do auxiliar DEVE valer. (US-004)
- **FR-057**: Um auxiliar NÃO DEVE ser ligado a outro auxiliar, a tinta ou a rodapé. O sistema NÃO DEVE sugerir ligações. (US-004)

**Consolidação**

- **FR-060**: As bases de todas as superfícies com o mesmo material DEVEM ser somadas **antes** da margem e do arredondamento para embalagens (P-10). (US-006)
- **FR-061**: Cada material DEVE ter uma só embalagem, uma só margem e, na tinta, uma só quantidade de demãos (P-08 a P-10). (US-006)
- **FR-062**: A compra DEVE ser o menor número inteiro de embalagens que cobre a quantidade necessária. Consumo zero DEVE dar zero embalagens, e consumo positivo, ao menos uma. Um resíduo de conta equivalente a até 1 mm² ou 0,001 mm na base **total** do material NÃO DEVE acrescentar embalagem além da primeira, e uma diferença maior DEVE acrescentar. Zero é medido na grade de 0,001 mm² ou 0,000001 mm. (US-002, US-003, US-006)
- **FR-063**: A ordem das superfícies NÃO DEVE mudar nenhum resultado. (US-006)
- **FR-064**: A tela DEVE distinguir consumo, quantidade necessária, quantidade de compra e sobra estimada. (US-006, US-009)

**Dinheiro**

- **FR-070**: Todo valor monetário DEVE ser em reais e representado sem erro de ponto flutuante, com exatidão de centavos (P-19). (US-005, US-007)
- **FR-071**: O preço de um material DEVE ser por embalagem ou peça (P-10). O custo DEVE ser embalagens × preço, sem arredondamento. (US-006)
- **FR-076**: Em piso e revestimento, a pessoa DEVE poder informar o preço por caixa ou por m². Por m², o preço da caixa é `preço por m² × m² da caixa`, em conta exata com **um** arredondamento, ao centavo mais próximo, com meio centavo para cima. A tela DEVE mostrar a conta antes de salvar, e só o preço da caixa DEVE ser guardado. Mudar depois os m² da caixa NÃO DEVE mudar o preço guardado, e a tela DEVE pedir que a pessoa o confira. (US-003)
- **FR-072**: Preço ausente e preço zero DEVEM ser estados distintos nos dados, nas somas e na tela. (US-005, US-008)
- **FR-073**: Campos numéricos DEVEM aceitar vírgula ou ponto decimal, como os campos de medida. O preço DEVE aceitar também "R$" e ponto de milhar na forma brasileira ("1.234,56"). Uma entrada ambígua, como "1.234", DEVE ser recusada com explicação. (US-001, US-005)
- **FR-074**: O custo por ambiente DEVE dividir o custo da compra consolidada na proporção do consumo, em centavos inteiros que somam o custo do material (RC-09, P-11). (US-007)
- **FR-075**: A soma por categoria, a soma por ambiente e o total conhecido DEVEM ser sempre iguais, até o centavo. (US-007)

**Objetos**

- **FR-080**: A pessoa DEVE poder informar, mudar e remover o preço de cada objeto. Isso NÃO DEVE mudar nenhum dado da SPEC-005. (US-005)
- **FR-081**: Inserir um objeto NÃO DEVE lhe dar preço. (US-005)
- **FR-082**: Duplicar DEVE copiar o preço e a situação dele, dizendo isso no anúncio (P-12). (US-005)
- **FR-083**: Remover um objeto DEVE remover o preço no mesmo passo. Um objeto novo NÃO DEVE herdar o preço de outro que teve a mesma identidade. (US-005)
- **FR-084**: Mover, girar, elevar, pintar ou renomear NÃO DEVE mudar o preço nem pedir conferência. (US-005)
- **FR-085**: Mudar uma medida DEVE manter o preço e marcá-lo "confira o preço" até a pessoa confirmar ou informar outro. O valor DEVE continuar no total, com a marca à vista. O sistema NÃO DEVE calcular preço pela medida (P-12). (US-005, US-008)
- **FR-086**: A pessoa DEVE poder marcar um objeto como "Não vou comprar". Ele DEVE sair dos custos e das pendências, e a quantidade de itens assim DEVE aparecer (P-13). (US-005, US-007)
- **FR-087**: Objetos DEVEM ser agrupados no orçamento em Móveis, Eletrodomésticos, Louças e Decoração, conforme a tabela do P-15, sem mudar o catálogo. (US-007)
- **FR-088**: O ambiente do custo DEVE ser o do ponto de referência (SPEC-005). Objetos fora dos ambientes DEVEM ter grupo próprio e contar no total. (US-005, US-007)

**Orçamento**

- **FR-090**: O orçamento DEVE mostrar o total conhecido e os custos por categoria, por material ou objeto e por ambiente, com "Lado de fora" e "Fora dos ambientes" quando houver. (US-007)
- **FR-091**: A soma DEVE se chamar "Total conhecido". Com pendências, a quantidade delas DEVE aparecer junto, na mesma região e no mesmo anúncio. (US-007, US-008)
- **FR-092**: O orçamento DEVE ter uma situação: vazio, com pendências, ou com preço em todos os itens listados. Nenhuma DEVE afirmar que o custo da reforma está completo (P-16). (US-007, US-008)
- **FR-093**: São pendências: parâmetro que falta em material aplicado, preço que falta em material aplicado ou objeto, superfície sem medida, área informada maior que a parede e quantidade acima do limite. "Confira o preço" DEVE ser um aviso à parte. (US-008)
- **FR-094**: Superfícies sem material NÃO DEVEM ser pendência. A tela DEVE informar quantas são (P-16). (US-008)
- **FR-095**: Cada pendência DEVE dizer o item e o que falta, e levar ao campo que a resolve. (US-008)
- **FR-096**: O orçamento DEVE dizer que mão de obra, frete, impostos, instalação e itens não cadastrados não estão incluídos. (US-007, US-013)

**Transparência**

- **FR-100**: Cada quantidade e custo DEVE ter uma explicação com: superfícies e medida de cada uma, soma, rendimento, demãos, margem, embalagem, conta da compra, sobra, preço e custo. (US-009)
- **FR-101**: Valores da tela DEVEM ser arredondados só na apresentação, conforme "Unidades e Precisão". A explicação DEVE dizer que as contas usam o valor completo. (US-009)
- **FR-102**: Cada superfície citada DEVE poder ser selecionada pela seleção que já existe. (US-009)

**Medidas não revisadas e divergências**

- **FR-110**: O cálculo DEVE usar sempre a geometria atual, revisada ou não (P-24). (US-013)
- **FR-111**: Cada quantidade DEVE dizer quando depende de medida não revisada, com a superfície ou o ambiente. (US-013)
- **FR-112**: Quando uma cota divergente mede um ambiente usado na conta, o aviso DEVE mostrar o valor da cota e o do desenho, e dizer que a conta usa o desenho. (US-013)
- **FR-113**: Nenhum texto DEVE dizer que uma medida revisada foi medida no local, nem que a medida padrão de um objeto é a do produto. (US-013)
- **FR-114**: O orçamento NÃO DEVE confirmar medida nem corrigir divergência. (US-013)

**Atualização**

- **FR-120**: Os resultados DEVEM ser refeitos depois de cada alteração confirmada que mude geometria, situação de medida, materiais, aplicações, objetos ou preços, e depois de desfazer, refazer, abrir, importar ou restaurar. (US-010)
- **FR-121**: Câmera, seleção, cor, filtros e detalhes abertos NÃO DEVEM mudar nenhum resultado. Nomes mudados DEVEM aparecer. (US-010)
- **FR-122**: Uma alteração só de material ou preço NÃO DEVE validar nem analisar a casa de novo, refazer a cena ou os móveis, mover a câmera nem refazer a análise espacial. (US-010)
- **FR-123**: Durante arraste ou prévia, o cálculo NÃO DEVE rodar, e a tela DEVE dizer que os números são de antes da edição. Cancelar DEVE devolver a apresentação confirmada. (US-010)
- **FR-124**: Um resultado de um estado anterior NÃO DEVE ser mostrado como atual. (US-010)
- **FR-125**: Se o cálculo for feito só em parte por desempenho, o resultado DEVE ser idêntico ao completo. (US-010)

**Interface**

- **FR-130**: O orçamento DEVE ser uma visualização do painel que já existe, alternada com a da casa, sem coluna nova e sem reduzir a cena (P-14). (US-007)
- **FR-131**: O painel de um trecho de parede ou ambiente DEVE mostrar os materiais aplicados e permitir aplicar, trocar e remover. O de um objeto DEVE mostrar o preço. (US-002, US-003, US-005)
- **FR-132**: Alternar a visualização NÃO DEVE mudar seleção, câmera nem histórico. Um valor digitado e não aplicado DEVE seguir a regra que já existe. (US-007)
- **FR-133**: Aplicar material DEVE ser possível pela lista de elementos, sem a cena. (US-002, US-003)
- **FR-134**: A lista de compras DEVE ser derivada da casa atual, só para consulta. Impressão, CSV e PDF ficam fora desta versão (P-18). (US-006)

**Histórico**

- **FR-150**: Cadastrar, editar e remover material, aplicar, trocar e retirar aplicação, ligar auxiliar e mudar preço ou situação de objeto DEVEM ser passos do histórico que já existe, cada um atômico e com nome. (US-010, US-011)
- **FR-151**: Consultar, filtrar, abrir detalhes, selecionar e recalcular NÃO DEVEM criar passo. (US-010)
- **FR-152**: Uma alteração sem efeito NÃO DEVE criar passo, e uma recusada DEVE deixar tudo como estava. (US-010)

**Gravação e arquivo**

- **FR-160**: Só os dados informados DEVEM ser gravados e exportados: materiais, aplicações, ligações, preços e situações. Quantidades, custos e pendências NÃO DEVEM. (US-011)
- **FR-161**: Casas e arquivos das versões 1 e 2 DEVEM abrir como hoje, com orçamento vazio e sem nenhum material ou preço inventado (P-20). (US-011)
- **FR-162**: Abrir uma casa antiga ou consultar o orçamento NÃO DEVE gravar nada. (US-011)
- **FR-163**: Ler o que foi gravado DEVE devolver os mesmos dados, e gravar de novo, o mesmo texto. (US-011)
- **FR-164**: Um dado de orçamento inválido DEVE recusar o arquivo inteiro, sem corrigir nem aproveitar parte, e sem mudar a casa atual. (US-011)
- **FR-165**: A troca de casa DEVE seguir a regra atual: validar, confirmar, gravar e só então trocar. (US-011)

**Falhas e textos**

- **FR-170**: O cálculo DEVE distinguir: em andamento, atual, com partes não calculadas e indisponível. Uma falha NÃO DEVE afetar edição, histórico, gravação nem exportação, e DEVE oferecer "Tentar de novo". (US-010, US-011)
- **FR-171**: O sistema DEVE distinguir em texto: não informado, inválido, não calculado, zero e parcial. (US-008)
- **FR-180**: A explicação de que os valores são estimativas DEVE estar sempre visível no orçamento, com o texto do P-22. (US-013)
- **FR-181**: Nenhum texto DEVE garantir que a quantidade basta, que o custo é final, que um produto serve ou que há certificação. A margem DEVE ser dita como escolha da pessoa. (US-013)

**Organização da entrega**

- **FR-190**: A entrega DEVE ser em etapas e PRs incrementais, cada um funcional, com testes, segurança, acessibilidade e documentação. A divisão é do plano.
- **FR-191**: Extensão de contrato existente DEVE vir com justificativa, aprovação explícita do responsável e testes de regressão.
- **FR-192**: Os comportamentos das SPECs 001 a 006 DEVEM continuar iguais. (US-010)

### Parâmetros por Tipo

**O** = necessário para calcular a quantidade. **C** = necessário só para o custo. **—** = não existe naquele tipo. Tudo é editável.

| Parâmetro             | Tinta                                 | Piso            | Revestimento    | Rodapé        | Auxiliar              |
| --------------------- | ------------------------------------- | --------------- | --------------- | ------------- | --------------------- |
| Rendimento ou consumo | O: m² por L ou por embalagem          | —               | —               | —             | O: kg por m²          |
| Por demão ou acabada  | O                                     | —               | —               | —             | —                     |
| Demãos                | O, se por demão                       | —               | —               | —             | —                     |
| Conteúdo da embalagem | O em L, se o rendimento for por litro | O: m² por caixa | O: m² por caixa | O: m por peça | O: kg por saco        |
| Margem (%)            | O (0 é aceito)                        | O               | O               | O             | O                     |
| Preço por embalagem   | C                                     | C               | C               | C             | C                     |
| Onde se aplica        | Trechos de parede                     | Ambientes       | Trechos         | Ambientes     | Pisos e revestimentos |
| Observação            | Opcional                              | Opcional        | Opcional        | Opcional      | Opcional              |

**Derivados**, nunca gravados: base, consumo, quantidade necessária, embalagens, quantidade comprada, sobra, custo e divisão por ambiente.

### Regras de Cálculo

Condição geral: todos os parâmetros necessários informados e válidos, e todas as bases disponíveis. Senão, o resultado é "não calculado" ou parcial (FR-034). `⌈x⌉` é o arredondamento do FR-062.

| #     | Regra                               | Fórmula e unidades                                                                                                                                                                                                                                             |
| ----- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RC-01 | Base de parede (m²)                 | Tinta: Σ (área líquida − área do revestimento no trecho). Revestimento: Σ área líquida, ou a área informada. Pontas livres pelo FR-027                                                                                                                         |
| RC-02 | Consumo de tinta                    | Por demão: `base × demãos ÷ rendimento`. Acabada: `base ÷ rendimento`. Em litros ou em embalagens, conforme o rendimento                                                                                                                                       |
| RC-03 | Consumo de piso e revestimento (m²) | A própria base. Piso: Σ área útil dos ambientes                                                                                                                                                                                                                |
| RC-04 | Consumo de rodapé (m)               | Σ comprimento dos trechos e pontas livres com base no piso − Σ largura, na face, dos vãos com elevação zero                                                                                                                                                    |
| RC-05 | Consumo de auxiliar (kg)            | `Σ base dos materiais ligados (m²) × consumo (kg/m²)`                                                                                                                                                                                                          |
| RC-06 | Quantidade necessária               | `consumo × (1 + margem ÷ 100)`                                                                                                                                                                                                                                 |
| RC-07 | Embalagens                          | `⌈quantidade necessária ÷ conteúdo⌉`. Se o consumo já está em embalagens, `⌈quantidade necessária⌉`. Base zero dá zero                                                                                                                                         |
| RC-08 | Compra, sobra e custo               | Comprado: `embalagens × conteúdo`. Sobra: `comprado − necessário`, nunca negativa. Custo, em centavos: `embalagens × preço`                                                                                                                                    |
| RC-09 | Custo por ambiente                  | `custo × consumo do ambiente ÷ consumo total`, em centavos para baixo. Os centavos que faltam vão, um a um, para as maiores frações e, no empate, pela ordem de identidade do ambiente, com o lado de fora por último. Consumo zero dá custo zero, sem divisão |
| RC-10 | Total conhecido                     | Σ custo dos materiais calculados por inteiro + Σ preço dos objetos a comprar que têm preço                                                                                                                                                                     |

**Exemplos feitos à mão**, conferidos com frações exatas e sem código do produto:

| Caso                                                                         | Conta                                                                | Resultado                                   |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------- |
| M-01 Tinta, 32 m², 2 demãos, 10 m²/L, 10%, 3,6 L, R$ 95,00                   | 32 × 2 ÷ 10 = 6,4; × 1,1 = 7,04; ÷ 3,6 = 1,96                        | 2 latas, 7,2 L, sobra 0,16 L, R$ 190,00     |
| M-02 Tinta A, sala e cozinha juntas                                          | (36,96 + 25,26) × 2 ÷ 10 × 1,1 = 13,6884; ÷ 3,6 = 3,80               | 4 latas, sobra 0,7116 L, R$ 380,00          |
| M-03 Os mesmos, sem consolidar                                               | 8,1312 ÷ 3,6 = 2,26 → 3; 5,5572 ÷ 3,6 = 1,54 → 2                     | 5 latas: o que a RC-07 evita                |
| M-04 Divisão de M-02                                                         | 38.000 × 36,96 ÷ 62,22 = 22.572,81; × 25,26 ÷ 62,22 = 15.427,19      | R$ 225,73 + R$ 154,27 = R$ 380,00           |
| M-05 Tinta acabada, 35 m² por lata, 62,22 m², 10%                            | 62,22 ÷ 35 × 1,1 = 1,96                                              | 2 latas, sem multiplicar demãos             |
| M-06 Piso, 12 m², 10%, 2,2 m², R$ 85,00                                      | 13,2 ÷ 2,2 = 6 exatos                                                | 6 caixas, sobra 0, R$ 510,00                |
| M-07 Piso, 3 m², 10%, 1,65 m²                                                | 3,3 ÷ 1,65 = 2 exatos                                                | 2 caixas (a conta comum de computador dá 3) |
| M-08 Rodapé no quarto, 10%, peça de 2,40 m                                   | 2 × (4,00 + 3,50) − 0,80 − 0,70 = 13,50; × 1,1 = 14,85; ÷ 2,4 = 6,19 | 7 peças, 16,80 m, sobra 1,95 m              |
| M-09 Argamassa, 14 m², 5 kg/m², 10%, 20 kg, R$ 30,00                         | 70 × 1,1 = 77; ÷ 20 = 3,85                                           | 4 sacos, sobra 3 kg, R$ 120,00              |
| M-10 A e B da solicitação: 2 L e 1 L já com margem, lata de 3,6 L a R$ 95,00 | 3 ÷ 3,6 → 1; 9.500 × ⅔ = 6.333,33; × ⅓ = 3.166,67                    | 1 lata; R$ 63,33 + R$ 31,67 = R$ 95,00      |
| M-11 Soma da solicitação                                                     | 850 + 2.450 + 9.800 + 4.200 + 650 + 500                              | R$ 18.450,00 de total conhecido             |

### Unidades e Precisão

| Grandeza               | Na tela            | Entrada: faixa e casas (P-21)              | Apresentação           |
| ---------------------- | ------------------ | ------------------------------------------ | ---------------------- |
| Área                   | m²                 | Área informada: 0,01 a 10.000, até 2 casas | 2 casas, como hoje     |
| Comprimento            | m                  | Peça: 0,01 a 100, até 3 casas              | 2 a 3 casas, como hoje |
| Volume                 | L                  | 0,01 a 1.000, até 3 casas                  | Até 2 casas            |
| Massa                  | kg                 | 0,01 a 1.000, até 3 casas                  | Até 2 casas            |
| Rendimento e cobertura | m²/L, m²/embalagem | 0,01 a 1.000, até 3 casas                  | Como informado         |
| Consumo de auxiliar    | kg/m²              | 0,001 a 1.000, até 3 casas                 | Como informado         |
| Demãos                 | Número             | Inteiro de 1 a 10                          | Como informado         |
| Margem                 | %                  | 0 a 100, até 1 casa                        | Como informado         |
| Dinheiro               | R$                 | 0 a 999.999,99, até 2 casas                | Sempre 2 casas         |

- **UN-01**: As medidas da casa continuam em milímetros e mm². A conversão para m e m² DEVE ser a do Geometry Core. (US-009)
- **UN-02**: Área, comprimento, volume, massa, contagem e dinheiro NÃO DEVEM ser somados nem comparados entre si. Não há conversão entre massa e volume. (US-009)
- **UN-03**: "Lata", "caixa", "saco" e "peça" são nomes da embalagem de cada tipo, e não unidades de consumo. (US-006)
- **UN-04**: Nenhum valor intermediário DEVE ser arredondado, salvo o resíduo do FR-062. Só embalagens (para cima) e centavos (RC-09) são arredondados. (US-009)
- **UN-05**: Um valor válido que a tela arredondaria para zero DEVE aparecer como "menos de 0,01". (US-009)
- **UN-06**: Valor não finito, negativo ou fora da faixa DEVE ser recusado, e nunca corrigido. (US-001)

### Security & Privacy Requirements

> Não há rede nem backend. O risco novo é o arquivo com dados financeiros hostis, a conta errada apresentada com confiança e a exposição do que a pessoa pretende gastar.

- **SEC-001**: Todo dado de orçamento vindo de arquivo, gravação ou digitação DEVE ser validado por estrutura, significado e referências antes de ser usado.
- **SEC-002**: Quantidade de materiais, aplicações e ligações e tamanho dos textos DEVEM ter limite, conferido antes do trabalho custoso (P-21).
- **SEC-003**: Campo desconhecido, tipo desconhecido, unidade incompatível, identidade repetida, aplicação repetida e referência inexistente DEVEM recusar o arquivo.
- **SEC-004**: Chaves como `__proto__` e `constructor` NÃO DEVEM mudar nenhum objeto fora da casa.
- **SEC-005**: Nenhum divisor zero, valor não finito, negativo, com casas demais ou extremo DEVE chegar a uma conta. Nenhuma entrada DEVE gerar exceção sem tratamento.
- **SEC-006**: Os limites DEVEM garantir que todo valor em centavos, inclusive a soma máxima, seja exato. Acima do limite de embalagens, o resultado DEVE ser "não calculado", e nunca um número truncado.
- **SEC-007**: Nomes e observações DEVEM aparecer só como texto. Nenhuma fórmula, expressão, link ou código da pessoa ou do arquivo DEVE ser interpretado.
- **SEC-008**: Um nome NÃO DEVE poder se passar por aviso ou total: DEVE aparecer delimitado e com o tipo do item, também para leitor de tela.
- **SEC-009**: Materiais, preços e totais NÃO DEVEM ir para console, endereço da página, rede ou mensagens de falha. O aviso ao exportar DEVE dizer que o arquivo contém também os preços.
- **SEC-010**: Uma falha de cálculo ou importação NÃO DEVE corromper, apagar nem impedir de gravar a casa.
- **SEC-011**: A representação NÃO DEVE permitir ciclo entre materiais (FR-057).
- **SEC-012**: Tempo e memória do cálculo DEVEM ter teto conhecido no pior caso dos limites, com teste, e somados ao que já bloqueia a página.
- **SEC-013**: A CSP e os controles existentes NÃO DEVEM ser enfraquecidos, e nenhuma dependência DEVE entrar sem justificativa.
- **SEC-014**: O plano DEVE atualizar a análise de ameaças do `SECURITY.md` com as ameaças abaixo.

**Ameaças a tratar no plano**: arquivo financeiro hostil (SEC-001 a SEC-006); exaustão por quantidade (SEC-002, SEC-012); texto malicioso ou que imita aviso (SEC-007, SEC-008); vazamento de gastos (SEC-009); perda ou corrupção na migração (SEC-010, FR-161 a FR-165); resultado inconsistente mostrado como certo (FR-075, FR-124). Injeção de fórmula em CSV só existe se o P-18 aprovar a exportação.

### Non-Functional Requirements

- **NFR-001 (Precisão)**: Embalagens e centavos DEVEM ser iguais ao valor feito à mão. Consumos e áreas DEVEM diferir em no máximo uma parte em um milhão.
- **NFR-002 (Determinismo)**: A mesma casa DEVE dar os mesmos resultados, na mesma ordem, sem relógio, acaso, idioma do navegador ou ordem de listas.
- **NFR-003 (Desempenho)**: As metas das SPECs 003 a 006 DEVEM continuar atendidas com o orçamento ligado. As novas estão nos SC-015 a SC-017.
- **NFR-004 (Memória)**: Cem alterações seguidas NÃO DEVEM aumentar de forma contínua a memória nem os recursos gráficos.
- **NFR-005 (Simplicidade)**: Workers, caches complexos, biblioteca decimal ou dependência nova só com necessidade medida ou demonstrada.
- **NFR-006 (Telas estreitas)**: A partir de 360 px, por toque, DEVE ser possível consultar orçamento e lista e informar um preço, sem rolagem lateral.
- **NFR-007 (Linguagem)**: Textos em português comum. Termos como "consolidação", "face" ou "área líquida" só com explicação.

**Acessibilidade**

- **NFR-010**: Todo o orçamento DEVE atender à WCAG 2.2 AA e funcionar só com teclado, com foco visível e previsível.
- **NFR-011**: Todo campo DEVE ter rótulo com a unidade. Um erro DEVE ser ligado ao campo e dizer o que é aceito.
- **NFR-012**: Valores DEVEM ser lidos com a unidade ou a moeda ("R$ 380,00", "4 latas"), em formato brasileiro.
- **NFR-013**: Pendência, aviso e situação DEVEM ser ditos em palavras, e nunca só por cor ou ícone.
- **NFR-014**: Depois de uma alteração confirmada, DEVE haver no máximo **um** anúncio do orçamento, só se o total ou as pendências mudaram, junto do anúncio da operação e do da "Conferência do espaço" sem interrompê-los. Digitar NÃO DEVE anunciar.
- **NFR-015**: Atualizar resultados NÃO DEVE tirar o foco de onde a pessoa está.
- **NFR-016**: Tabelas DEVEM ter cabeçalhos associados e continuar legíveis em uma coluna.

### Restrições Tecnológicas Impostas

- Domínio sem React, Next.js, Three.js, Zustand ou navegador (Constitution II). Validação de dados externos com Zod.
- Dinheiro em centavos inteiros ou biblioteca decimal, por **ADR obrigatória** (Constitution III).
- Persistência só local. Sem backend, rede ou conta.
- Tailwind CSS, shadcn/ui, tokens do design system e Lucide.
- TypeScript 6 e React abaixo de 19.4. Sem dependência nova sem justificativa.

### Contratos Atuais e o que Muda

| #    | Contrato atual                                                                                                          | Efeito nesta spec                                                                                  |
| ---- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| C-01 | FR-098 da SPEC-004: cores não são tinta, marca nem quantidade de material                                               | Continua. Sustenta o P-03                                                                          |
| C-02 | FR-015 da SPEC-005: o catálogo não tem preço nem marca                                                                  | Continua. O preço é da casa, e não do catálogo                                                     |
| C-03 | SPEC-004 e SPEC-005: o orçamento não pode tratar "revisada" como medida no local, nem a medida padrão como a do produto | FR-113                                                                                             |
| C-04 | ADR-0012: "uma futura camada exigirá a versão 3 e a leitura da 1 e da 2"                                                | É este caso (P-20)                                                                                 |
| C-05 | O formato da casa recusa campo desconhecido, na casa e em cada objeto                                                   | Não há como guardar materiais ou preços na versão 2                                                |
| C-06 | A identidade de um objeto removido é reutilizada pelo próximo                                                           | O preço precisa sair com o objeto (FR-083)                                                         |
| C-07 | A análise espacial trata qualquer campo novo do objeto como motivo para refazer a conta                                 | Preço dentro do objeto a refaria a cada mudança, contra o FR-122. Favorece guardar o preço à parte |
| C-08 | Uma edição que invalida uma referência de **cor** é recusada como projeto inválido                                      | Copiar esse comportamento violaria o FR-003. Por isso o FR-028                                     |
| C-09 | Geometry Core: cada tolerância tem um só uso                                                                            | O resíduo do FR-062 tem constante própria                                                          |
| C-10 | O editor só importa Geometry Core, mobília e Zod, com barreira de lint                                                  | Conferir materiais na casa pede uma dependência nova do editor, a decidir no plano (D-01)          |

### Possíveis Extensões de Contratos

E-01 e E-02 foram **aceitas em princípio** com o P-20 (2026-12-26): a casa ganha uma parte de orçamento, e o arquivo, a versão 3. O contrato exato vai no plano e na ADR, com nova aprovação (FR-191). **Nenhuma outra está autorizada** nem é necessária com as decisões tomadas.

| #    | Problema e requisito                                    | Contrato atual                           | Extensão proposta                                                       | Responsável   | Alternativas                                                             | Impacto e riscos                                                                                              | Necessária? |
| ---- | ------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ----------- |
| E-01 | A casa não guarda materiais nem preços (FR-080, FR-150) | Casa com projeto, aparência e objetos    | Uma quarta parte, de orçamento, com operações e histórico próprios dela | Editor        | Estado só da tela: perde histórico e gravação                            | Tipo da casa, operações, conferência de intenção e custo do histórico. Risco de regressão nas specs 004 e 005 | **Sim**     |
| E-02 | O arquivo não aceita dado novo (FR-160 a FR-164)        | Versão 2, lendo a 1                      | Versão 3, lendo 1 e 2                                                   | Editor        | Registro à parte: pode divergir da casa (rejeitado nas ADRs 0010 e 0012) | Versão anterior do app recusa o arquivo novo, sem apagar                                                      | **Sim**     |
| E-03 | Preço por objeto (FR-080)                               | Objeto sem preço, formato fechado        | Nenhuma: guardar em E-01, pela identidade                               | —             | Campo no objeto: mais simples de remover e duplicar, mas C-05 e C-07     | Remover e duplicar precisam cuidar do preço (FR-082, FR-083)                                                  | Não         |
| E-04 | Grupos do orçamento (FR-087)                            | Categorias por cômodo                    | Nenhuma: tabela no domínio novo                                         | —             | Campo no catálogo                                                        | Um tipo novo no catálogo precisa entrar na tabela, com teste que acuse a falta                                | Não         |
| E-05 | Ponta livre sem identidade (FR-027)                     | Superfície sem referência gravável       | Nenhuma: seguir os lados da parede                                      | —             | Identidade no Geometry Core                                              | —                                                                                                             | Não         |
| E-06 | Comprimento de rodapé (FR-050)                          | Trechos e vãos sobre a face, já públicos | Nenhuma: compor o que existe                                            | —             | Função pronta no Geometry Core                                           | Se o plano achar que isso duplica geometria, E-06 volta ao responsável                                        | Não         |
| E-07 | Área de soleira e teto                                  | Não calculadas                           | Nenhuma, pela decisão do P-05                                           | Geometry Core | Expor a área do vão em planta                                            | Fora do escopo                                                                                                | Não         |
| E-08 | Regiões dentro de uma face                              | Não existem                              | Nenhuma, pela decisão do P-04                                           | Geometry Core | Modelo de regiões, com edição e cena                                     | Muito grande: seria outra spec                                                                                | Não         |

**Renderer**: nenhuma necessidade. **Validação espacial**: nenhuma mudança.

### Decisões de Produto

Todas foram decididas pelo responsável em 2026-12-26, conforme a recomendação. As alternativas ficam registradas. **[E]** marca as que mudam muito o escopo.

| #    | Assunto                              | Decisão                                              | Itens da seção 35 |
| ---- | ------------------------------------ | ---------------------------------------------------- | ----------------- |
| P-01 | Materiais e prioridades **[E]**      | B: cinco tipos, tinta e piso primeiro                | 1, 19, 20, 39     |
| P-02 | Definição e referências              | B: tipos do sistema, materiais da pessoa, observação | 2, 3              |
| P-03 | Cor da cena e material               | A: independentes                                     | 4                 |
| P-04 | Aplicação parcial **[E]**            | B: área informada para revestimento                  | 9                 |
| P-05 | Superfícies contadas **[E]**         | A: sem teto nem soleira                              | 5, 6, 7, 8        |
| P-06 | Alcance do rodapé                    | A: ambiente inteiro                                  | 19                |
| P-07 | Ligação dos auxiliares               | A: ao material principal                             | 20                |
| P-08 | Rendimento e demãos                  | B: quatro formas, demãos no material                 | 10, 11            |
| P-09 | Margem e valores iniciais            | A: tudo vazio, margem obrigatória                    | 12, 13            |
| P-10 | Embalagem, preço e consolidação      | A: uma embalagem, somar antes                        | 14, 15, 16, 18    |
| P-11 | Custo por ambiente                   | A: divisão proporcional                              | 17, 18            |
| P-12 | Preço ao duplicar e ao medir         | A: copiar; manter com aviso                          | 21, 22, 23        |
| P-13 | Objeto que a pessoa já tem           | B: "Não vou comprar"                                 | 21                |
| P-14 | Lugar na tela **[E]**                | B: visualização no painel                            | 29                |
| P-15 | Grupos de objetos                    | B: quatro grupos                                     | 21                |
| P-16 | Quando há pendência                  | A: só o que a pessoa incluiu                         | 27                |
| P-17 | Remover material; superfície perdida | B: confirmar e remover junto                         | 33                |
| P-18 | Lista e exportação **[E]**           | A: só na tela                                        | 30, 31            |
| P-19 | Moeda e centavos                     | A: BRL, exato, um arredondamento                     | 28                |
| P-20 | Formato do arquivo **[E]**           | A: versão 3                                          | 34, 35            |
| P-21 | Limites e metas                      | A: os da tabela                                      | 36                |
| P-22 | Textos                               | B: texto da solicitação com dois acréscimos          | 38                |
| P-23 | Sessão de uso                        | B: sessão única com as pendentes                     | 40                |
| P-24 | Medidas não revisadas e divergentes  | A: calcular e avisar                                 | 25, 26            |

**Já resolvidas pelos contratos existentes**, sem pergunta: identidade de superfícies e faces compartilhadas (7), objetos fora dos ambientes (24), histórico único (32) e momento da atualização (37, pelo P-13 da SPEC-006).

**P-01 — Materiais e prioridades [E]** (FR-010, US-003, US-004)

| Opção                                                                       | Vantagens                                                      | Desvantagens e consequências                                    |
| --------------------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------- |
| A) Só tinta e piso                                                          | Menor entrega                                                  | Não responde sobre revestimento, rodapé e argamassa             |
| **B) Tinta e piso em P1; revestimento, rodapé e auxiliar em P2** (aprovada) | O valor principal sai cedo. O resto reutiliza as mesmas regras | Cinco tipos de cadastro. O revestimento depende do P-04         |
| C) Tudo em P1                                                               | Entrega única mais completa                                    | Atrasa a primeira validação e repete os PRs grandes da SPEC-006 |

Cerâmica, porcelanato, laminado e vinílico são o **mesmo** tipo, piso: a conta é igual, e o nome diz qual é.

**P-02 — Definição e referências** (FR-010 a FR-017)

| Opção                                                                    | Vantagens                                  | Desvantagens e consequências                                 |
| ------------------------------------------------------------------------ | ------------------------------------------ | ------------------------------------------------------------ |
| A) Só os campos do cálculo                                               | Mínimo                                     | A pessoa põe marca e cor no nome                             |
| **B) Tipos do sistema, materiais da pessoa e uma observação** (aprovada) | Marca, modelo ou loja cabem no texto livre | Texto a mais para validar                                    |
| C) Campos de marca, modelo e endereço                                    | Mais organizado                            | Aproxima de catálogo comercial. Link pede tratamento próprio |

**P-03 — Cor da cena e material** (FR-025)

| Opção                           | Vantagens                            | Desvantagens e consequências                               |
| ------------------------------- | ------------------------------------ | ---------------------------------------------------------- |
| **A) Independentes** (aprovada) | Mantém a SPEC-004. Nada muda sozinho | A cena pode mostrar azul onde o orçamento tem tinta branca |
| B) Ação "Usar esta cor na cena" | Aproxima os dois, por escolha        | Material ganha cor, e a pessoa pode esperar sincronia      |
| C) Aplicar muda a cor           | Um gesto só                          | Mudança não pedida. Contraria a solicitação                |

**P-04 — Aplicação parcial [E]** (FR-022 a FR-024)

| Opção                                                    | Vantagens                                                        | Desvantagens e consequências                                                       |
| -------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| A) Só o trecho inteiro                                   | Mais simples. Toda área vem da geometria                         | Azulejo até meia altura e faixa sobre a pia, casos comuns, não podem ser estimados |
| **B) Trecho inteiro ou área informada em m²** (aprovada) | Cobre os casos comuns sem mudar a geometria. A tinta usa o resto | Uma área que não acompanha a casa e precisa de aviso (FR-024). Não aparece na cena |
| C) Regiões desenhadas na parede                          | Medida e cena coerentes                                          | Exige E-08: Geometry Core, renderer, editor e formato                              |

Áreas parciais de **piso** e exclusão de regiões ficam fora em qualquer opção. Para excluir uma parede, basta não aplicar.

**P-05 — Superfícies contadas [E]** (FR-020, FR-027, FR-033)

| Opção                                                                                                          | Vantagens                  | Desvantagens e consequências                                                            |
| -------------------------------------------------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------- |
| **A) Lados internos; externos por escolha; ponta livre pela regra do FR-027; sem teto nem soleira** (aprovada) | Só usa medidas que existem | Quem vai pintar o teto precisa calcular à parte. A tela diz isso                        |
| B) A, mais teto por escolha, com área igual à do piso                                                          | Pintar o teto é comum      | Supõe teto plano, que a casa não representa. Contraria "não incluir tetos inexistentes" |
| C) B, mais soleiras                                                                                            | Piso mais completo         | Exige E-07 e decidir de que ambiente é a soleira. Na Casa F, uma passagem tem 0,09 m²   |

**P-06 — Alcance do rodapé** (FR-050)

| Opção                                                    | Vantagens                    | Desvantagens e consequências                         |
| -------------------------------------------------------- | ---------------------------- | ---------------------------------------------------- |
| **A) O ambiente inteiro, menos vãos no chão** (aprovada) | Um gesto, conta fácil de ver | Conta atrás de armários fixos. A explicação diz isso |
| B) Por trecho de parede                                  | Mais controle                | Muitos gestos. A ponta livre precisa de outra regra  |

**P-07 — Ligação dos auxiliares** (FR-055 a FR-057)

| Opção                                     | Vantagens                                       | Desvantagens e consequências                                 |
| ----------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------ |
| **A) Ao piso ou revestimento** (aprovada) | Acompanha o principal em todo lugar. Sem ciclos | Não serve a um ambiente só, a menos que haja dois principais |
| B) Direto à superfície                    | Mais flexível                                   | A pessoa repete a aplicação e pode esquecer uma              |

Consumo sempre em kg/m², informado pela pessoa. Calcular rejunte por junta e peça fica fora.

**P-08 — Rendimento e demãos** (FR-040 a FR-042, FR-061)

| Opção                                                                                | Vantagens                                                 | Desvantagens e consequências                                                       |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| A) Só m² por litro por demão                                                         | Uma fórmula                                               | A pessoa converte o rótulo sozinha, e erra                                         |
| **B) Por litro ou embalagem, e por demão ou acabada; demãos no material** (aprovada) | Aceita o que está no rótulo. Evita multiplicar duas vezes | Duas perguntas no cadastro. Demãos diferentes pedem dois materiais, sem consolidar |
| C) B, com demãos por aplicação                                                       | Sala com 2 e cozinha com 3 na mesma compra                | Mais um dado por superfície                                                        |

**P-09 — Margem e valores iniciais** (FR-005, FR-012)

| Opção                                                              | Vantagens                              | Desvantagens e consequências                         |
| ------------------------------------------------------------------ | -------------------------------------- | ---------------------------------------------------- |
| **A) Tudo vazio; sem margem não calcula, e 0 é aceito** (aprovada) | Nada inventado. Ausência não vira zero | Um campo a mais antes do primeiro resultado          |
| B) Margem ausente calcula como 0%, com aviso                       | Resultado mais cedo                    | Trata ausência como zero, o que a solicitação proíbe |
| C) 10% e 2 demãos preenchidos                                      | Mais rápido                            | Vira recomendação do sistema                         |

**P-10 — Embalagem, preço e consolidação** (FR-060 a FR-062, FR-071)

| Opção                                                                                                                                         | Vantagens                                                 | Desvantagens e consequências                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **A) Uma embalagem por material, preço por embalagem, soma antes de arredondar** (aprovada, com a parte da B para piso e revestimento por m²) | Uma regra. A conta da caixa é do sistema, e não da pessoa | Mais um arredondamento, ao centavo, só na conversão                             |
| B) A, aceitando também preço por m², L ou kg                                                                                                  | Igual à etiqueta de muitas lojas                          | Preço da embalagem com fração de centavo: mais um arredondamento e uma pergunta |
| C) Arredondar por ambiente                                                                                                                    | Cada ambiente fecha sozinho                               | Compra a mais: 5 latas em vez de 4 (M-03)                                       |

**P-11 — Custo por ambiente** (FR-074, RC-09)

| Opção                                             | Vantagens                                      | Desvantagens e consequências                                |
| ------------------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------- |
| **A) Dividir o custo pelo consumo** (aprovada)    | Os ambientes somam o total. A sobra é dividida | O valor muda quando **outro** ambiente muda. A tela explica |
| B) Mostrar só o consumido, com uma linha "Sobras" | Mostra a sobra em dinheiro                     | Uma linha difícil de entender, e fração de centavo          |
| C) Cada ambiente com sua compra                   | Independente dos outros                        | A soma dos ambientes não bate com o total                   |

**P-12 — Preço ao duplicar e ao mudar medida** (FR-082, FR-085)

| Opção                                                             | Vantagens                                     | Desvantagens e consequências                             |
| ----------------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------- |
| **A) Duplicar copia; medir mantém e pede conferência** (aprovada) | Seis cadeiras iguais sem redigitar. Nada some | Um dado a mais, e um aviso que a pessoa precisa resolver |
| B) Duplicar copia; medir mantém sem aviso                         | Mais simples                                  | Um preço de outro tamanho passa despercebido             |
| C) Duplicar sem preço; medir apaga                                | Nunca há preço duvidoso                       | Apaga dado digitado sem a pessoa pedir                   |

**P-13 — Objeto que a pessoa já tem** (FR-086)

| Opção                                     | Vantagens                                                     | Desvantagens e consequências           |
| ----------------------------------------- | ------------------------------------------------------------- | -------------------------------------- |
| A) Informar preço zero                    | Sem recurso novo                                              | "Custa zero" e "já tenho" ficam iguais |
| **B) Marca "Não vou comprar"** (aprovada) | Numa reforma, parte dos móveis já existe. Limpa as pendências | Um controle a mais por objeto          |

Este ponto não estava na solicitação. Sem ele, quem aproveita os móveis atuais nunca resolve as pendências.

**P-14 — Lugar na tela [E]** (FR-130 a FR-133)

Hoje, a partir de 1280 × 704 px, há três colunas: controles, cena e painel de 24rem, com o resumo da conferência fixo no topo do painel.

| Opção                                                                                                | Vantagens                                              | Desvantagens e consequências                                                             |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| A) Mais uma seção no painel                                                                          | Sem navegação nova                                     | O painel já tem elemento, resultados, medidas, catálogo e lista. O total some na rolagem |
| **B) O painel alterna entre "Casa" e "Orçamento"; aplicar e dar preço ficam no elemento** (aprovada) | A cena fica à vista e do mesmo tamanho. Cabe em 360 px | Tabelas estreitas. É preciso alternar para ver o total                                   |
| C) Uma página só do orçamento                                                                        | Espaço para tabelas                                    | Perde a cena e a ligação com as superfícies. Rota e estado compartilhado novos           |
| D) Quarta coluna                                                                                     | Tudo à vista                                           | Reduz a cena, o que a solicitação evita                                                  |

**P-15 — Grupos de objetos** (FR-087)

| Opção                                 | Vantagens                       | Desvantagens e consequências                     |
| ------------------------------------- | ------------------------------- | ------------------------------------------------ |
| A) Categorias do catálogo             | Nada novo                       | São cômodos: "Cozinha" juntaria mesa e geladeira |
| **B) Quatro grupos fixos** (aprovada) | O que a solicitação exemplifica | Uma tabela a manter                              |

| Grupo            | Tipos do catálogo (20)                                                                                                       |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Móveis           | Sofá, poltrona, rack, mesa de centro, cama, guarda-roupa, criado-mudo, cômoda, armário, mesa, cadeira, gabinete com pia (12) |
| Eletrodomésticos | Televisão, geladeira, fogão, máquina de lavar (4)                                                                            |
| Louças           | Vaso sanitário (1)                                                                                                           |
| Decoração        | Tapete, planta, quadro (3)                                                                                                   |

**P-16 — Quando há pendência** (FR-092 a FR-094)

| Opção                                                                      | Vantagens                             | Desvantagens e consequências                           |
| -------------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------ |
| **A) Só o que a pessoa incluiu; superfície vazia é informação** (aprovada) | Quem só pinta a sala não vê 20 avisos | Uma parede esquecida aparece só na contagem            |
| B) Toda superfície sem material                                            | Nada é esquecido                      | Supõe que a casa inteira será reformada. Avisos demais |

**P-17 — Remover material em uso e superfície que deixa de existir** (FR-018, FR-028)

| Opção                                                                    | Vantagens           | Desvantagens e consequências                                                               |
| ------------------------------------------------------------------------ | ------------------- | ------------------------------------------------------------------------------------------ |
| A) Recusar enquanto houver uso                                           | Nenhuma cascata     | Tirar de cada ambiente antes. E uma edição da casa não pode ser recusada por isso (FR-003) |
| **B) Confirmar dizendo o que sai, em um passo que se desfaz** (aprovada) | Direto e reversível | É uma remoção em cascata, e por isso precisava de aprovação explícita, dada nesta decisão  |
| C) Manter aplicações sem material                                        | Nada some           | Referências soltas, que a solicitação proíbe                                               |

**P-18 — Lista e exportação [E]** (FR-134)

| Opção                            | Vantagens                    | Desvantagens e consequências                                              |
| -------------------------------- | ---------------------------- | ------------------------------------------------------------------------- |
| **A) Só na tela** (aprovada)     | Valida o conteúdo antes      | Para levar à loja, só o celular ou uma captura                            |
| B) Mais impressão pelo navegador | Papel ou PDF sem dependência | Leiaute e testes próprios. O papel perde os avisos se não forem impressos |
| C) Mais CSV                      | Planilha                     | Injeção de fórmula e formato regional a tratar                            |

**P-19 — Moeda e centavos** (FR-070 a FR-075)

| Opção                                                                               | Vantagens                    | Desvantagens e consequências    |
| ----------------------------------------------------------------------------------- | ---------------------------- | ------------------------------- |
| **A) Só BRL; valores exatos; arredondamento só na divisão por ambiente** (aprovada) | Total e partes sempre batem  | Outra moeda exigirá versão nova |
| B) Moeda como dado da casa                                                          | Preparado para outros países | Sem necessidade demonstrada     |

Centavos inteiros ou biblioteca decimal é decisão da ADR, no plano.

**P-20 — Formato do arquivo [E]** (FR-160 a FR-165)

| Opção                                                                  | Vantagens                                   | Desvantagens e consequências                                    |
| ---------------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------- |
| **A) Versão 3 com uma parte de orçamento, lendo a 1 e a 2** (aprovada) | O caminho previsto na ADR-0012. Um texto só | Uma versão antiga do app não abre o arquivo novo, e não o apaga |
| B) Orçamento em registro e arquivo separados                           | A casa continua na versão 2                 | Os dois podem divergir. Exportar perderia os preços             |
| C) Só na sessão                                                        | Sem formato novo                            | Contraria a US-011                                              |

**P-21 — Limites e metas** (SEC-002, SEC-006, SC-015 a SC-017)

| Opção                      | Vantagens                                                                                                                                                                                                                                | Desvantagens e consequências                |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **A) Proposta** (aprovada) | Até 100 materiais, 3.000 aplicações (eram 5.000; mudou na revisão do plano), 200 ligações de auxiliares, 100.000 embalagens por material e R$ 999.999,99 por preço. A soma máxima, perto de R$ 10 trilhões, é exata em centavos inteiros | São limites de segurança, ainda sem medição |
| B) Definir só no plano     | Decide com medição                                                                                                                                                                                                                       | A spec fica sem número para testar          |

Os 200 objetos, 200 paredes, 200 aberturas e 50 ambientes não mudam.

**P-22 — Textos** (FR-180, FR-181)

| Opção                                  | Vantagens             | Desvantagens e consequências |
| -------------------------------------- | --------------------- | ---------------------------- |
| A) O texto da solicitação, sem mudança | Já redigido           | Não diz o que fica fora      |
| **B) Com dois acréscimos** (aprovada)  | Completo num só lugar | Mais longo                   |

Texto B: "Os quantitativos e custos são estimativas calculadas com base nas medidas do projeto e nas informações fornecidas por você. As quantidades reais, os rendimentos e os preços podem variar. **O total considera só os itens que você incluiu e não inclui mão de obra, frete, impostos nem instalação.** Confira as medidas **no local** e as orientações dos fabricantes antes de comprar."

Mensagens propostas:

| Situação                 | Texto                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| Medidas não revisadas    | "Depende de medidas não revisadas: {ambientes}."                                           |
| Divergência              | "A cota diz {a} e o desenho dá {b}. A conta usa o desenho."                                |
| Preço ausente            | "Sem preço. Não entra no total."                                                           |
| Parâmetro ausente        | "Não calculado: falta {parâmetro}."                                                        |
| Total com pendências     | "Total conhecido: {valor}. {n} itens ainda não entram na soma."                            |
| Todos com preço          | "Todos os itens da lista têm preço. Serviços e itens não cadastrados não estão incluídos." |
| Superfícies não contadas | "Tetos, soleiras e molduras não são calculados."                                           |
| Falha                    | "Não foi possível calcular o orçamento. Sua casa e seus dados não foram alterados."        |

**P-23 — Sessão de uso** (SC-022)

| Opção                                                                                             | Vantagens                              | Desvantagens e consequências     |
| ------------------------------------------------------------------------------------------------- | -------------------------------------- | -------------------------------- |
| A) Sessão própria                                                                                 | Mais foco                              | Mais um participante a encontrar |
| **B) Junto das sessões pendentes, com tarefas e evidências separadas, até 15 minutos** (aprovada) | Resolve pendências das SPECs 004 a 006 | Sessão mais longa                |

**P-24 — Medidas não revisadas e divergentes** (FR-110 a FR-114)

| Opção                                                                                  | Vantagens                              | Desvantagens e consequências                               |
| -------------------------------------------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------- |
| **A) Calcular pela geometria atual e avisar** (aprovada, e preferência da solicitação) | Sempre há estimativa. A fonte é uma só | O aviso pode ser ignorado                                  |
| B) Só calcular com tudo revisado                                                       | Mais rigoroso                          | A maioria das casas ficaria sem orçamento                  |
| C) Perguntar qual valor usar em cada divergência                                       | Explícito                              | Duas geometrias. Contraria a fonte única (Constitution II) |

### Decisões Delegadas ao Planejamento

| #    | Decisão                                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| D-01 | Onde vive o domínio (nome preliminar `@repo/materials-budget`), sua interface e como o editor confere dados dele sem dependência circular (C-10) |
| D-02 | Representação do dinheiro, por ADR, e método exato do FR-062                                                                                     |
| D-03 | Formato da parte de orçamento, contrato da versão 3 e ADR do arquivo                                                                             |
| D-04 | Como o preço acompanha inserir, duplicar e remover objeto (E-03)                                                                                 |
| D-05 | Leitura dos números digitados (FR-073) e onde ela vive                                                                                           |
| D-06 | Cálculo completo ou só do que mudou, por medição. Ponto de partida: completo                                                                     |
| D-07 | Onde os resultados ficam no estado da tela e como se ligam ao estado da casa                                                                     |
| D-08 | Desenho do painel, das tabelas em 24rem e do anúncio único                                                                                       |
| D-09 | Divisão em PRs                                                                                                                                   |

### Condições a Verificar

| #    | Condição                                                                                                  | Se não for cumprida                                                                                                            |
| ---- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| V-01 | Desempenho com 200 objetos, 200 paredes e o máximo de aplicações, com a análise espacial ligada           | Registrar, achar a causa e pedir decisão. Nenhum limite existente é reduzido                                                   |
| V-02 | Valores esperados feitos à mão antes do código                                                            | Bloqueia a etapa                                                                                                               |
| V-03 | Se alguma edição atual pode fazer um trecho externo deixar de existir (EC-13). Não foi verificado         | Se não puder, o FR-028 vira só proteção, com teste                                                                             |
| V-04 | Casa no limite com cores, 3.000 aplicações, 200 ligações e 200 objetos cabe no texto máximo atual da casa | Medida no plano, em [limits.md](contracts/limits.md). Levar ao responsável o que não couber, sem reduzir os limites anteriores |
| V-05 | ADR do dinheiro e ADR do arquivo aceitas antes do código que depende delas                                | Bloqueia a etapa                                                                                                               |
| V-06 | Análise de ameaças atualizada                                                                             | Bloqueia a publicação                                                                                                          |

### Fixtures Previstas

As fixtures das SPECs 002 a 006 ficam sem mudança. Nomes e valores finais são do plano, com a memória de cálculo em contrato próprio. Se um teste divergir, primeiro se confere a conta à mão, e uma correção exige justificativa registrada, como nas SPECs 002 e 006.

| Grupo                     | Origem                                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------------------- |
| A. Pintura simples        | Reaproveita os ambientes da SPEC-002. Nova: M-01, M-05, margens 0 e positiva                   |
| B. Pintura com aberturas  | Reaproveita Fixtures E, K e F (parede `middle`, com dois lados)                                |
| C. Pisos e revestimentos  | Reaproveita F, H e o ambiente não convexo. Nova: M-06, M-07, área informada                    |
| D. Rodapés                | Reaproveita F, H e J. Nova: M-08, janela no chão, base elevada                                 |
| E. Consolidação           | Nova: M-02 a M-04, M-10, nomes iguais, EC-33                                                   |
| F. Objetos                | Reaproveita `furnishedHouse` e `outsideRooms`. Nova: preço zero, cópia, identidade reutilizada |
| G. Edição integrada       | Nova: altura de 2,90 m, desfazer, refazer, troca de acabamento                                 |
| H. Medidas e divergências | Reaproveita a Fixture I                                                                        |
| I. Persistência           | Reaproveita os arquivos das versões 1 e 2. Nova: versão 3 válida e inválida                    |
| J. Precisão               | Nova: múltiplos exatos, logo acima e logo abaixo, diagonais, soma máxima                       |
| K. Desempenho             | Reaproveita K1 e K2 da SPEC-006. Nova: limites do P-21                                         |
| L. Segurança              | Reaproveita as casas hostis. Nova: dados financeiros hostis                                    |

### Estratégia de Testes

- **Sem navegador**: cada regra contra valores feitos à mão, os dois lados de cada limite e entradas hostis.
- **Propriedades**, com a biblioteca que já existe: determinismo, resultados não negativos, compra ≥ necessário (salvo o resíduo do FR-062), uma embalagem a menos nunca basta, partes = total, ordem indiferente, nenhuma superfície contada duas vezes e entrada sem alteração.
- **Integração**: cada operação, desfazer, refazer, importar, exportar e restaurar, comparando com um cálculo completo.
- **Navegador**: fluxo do SC-022, teclado, 360 px, anúncios, câmera e seleção preservadas e falhas.
- **Regressão**: todos os testes das SPECs 001 a 006 sem mudar valor esperado. Os que usam a versão 3 como desconhecida passam a usar a 4.
- **Desempenho**: o método da SPEC-006, com ambiente, amostras e execuções registrados.

### Rastreabilidade

| História          | Requisitos principais                                                                                     | Regras                     | Casos de borda                                   | Critérios de sucesso             |
| ----------------- | --------------------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------ | -------------------------------- |
| US-001            | FR-005, FR-006, FR-010 a FR-019, FR-073, UN-06                                                            | —                          | EC-15 a EC-23, EC-43, EC-54 a EC-56              | SC-008, SC-019                   |
| US-002            | FR-001, FR-020 a FR-022, FR-025 a FR-027, FR-030, FR-031, FR-033, FR-040 a FR-042, FR-062, FR-131, FR-133 | RC-01, RC-02, RC-06, RC-07 | EC-01 a EC-04, EC-07 a EC-10, EC-24 a EC-28      | SC-001 a SC-003                  |
| US-003            | FR-001, FR-020, FR-022 a FR-024, FR-030, FR-032, FR-033, FR-045, FR-062, FR-076, FR-131, FR-133           | RC-01, RC-03, RC-06, RC-07 | EC-05, EC-06, EC-14, EC-26, EC-27, EC-59 a EC-61 | SC-001 a SC-003                  |
| US-004            | FR-001, FR-020, FR-050 a FR-057                                                                           | RC-04, RC-05               | EC-05, EC-11, EC-12                              | SC-001, SC-004                   |
| US-005            | FR-004, FR-070, FR-072, FR-073, FR-080 a FR-086, FR-088, FR-131                                           | RC-10                      | EC-30 a EC-32, EC-34 a EC-39                     | SC-006, SC-007                   |
| US-006 (e US-012) | FR-014, FR-015, FR-060 a FR-064, FR-071, FR-134, UN-03                                                    | RC-06 a RC-08              | EC-21, EC-22, EC-26 a EC-29, EC-43               | SC-002, SC-003, SC-005           |
| US-007            | FR-070, FR-074, FR-075, FR-086 a FR-092, FR-096, FR-130, FR-132                                           | RC-09, RC-10               | EC-33, EC-37, EC-39 a EC-42, EC-57               | SC-005, SC-006, SC-020           |
| US-008            | FR-012, FR-034, FR-072, FR-085, FR-091 a FR-095, FR-171                                                   | —                          | EC-02, EC-14, EC-29, EC-30, EC-41                | SC-007, SC-019, SC-020           |
| US-009            | FR-064, FR-100 a FR-102, UN-01, UN-02, UN-04, UN-05                                                       | RC-01 a RC-09              | EC-08, EC-28                                     | SC-009                           |
| US-010            | FR-002, FR-003, FR-028, FR-120 a FR-125, FR-150 a FR-152, FR-170, FR-192                                  | —                          | EC-13, EC-35, EC-36, EC-44 a EC-47, EC-53        | SC-010 a SC-012, SC-015 a SC-018 |
| US-011            | FR-150, FR-160 a FR-165, FR-170                                                                           | —                          | EC-48 a EC-52, EC-54, EC-58                      | SC-013, SC-014                   |
| US-013            | FR-002, FR-024, FR-033, FR-096, FR-110 a FR-114, FR-180, FR-181                                           | —                          | EC-02, EC-09, EC-14                              | SC-020 a SC-022                  |

FR-190 e FR-191 tratam da entrega e são conferidos pela Definition of Done. SEC e NFR valem para todas as histórias (SC-014 a SC-019).

### Conformidade com a Constitution

| Princípio                | Como esta spec atende                                                                                      |
| ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| I. Simplicidade          | Uma embalagem, uma moeda, sem otimização, cache ou dependência. Extensões só as indispensáveis             |
| II. Domínio independente | Orçamento derivado da casa. Só o que a pessoa informou é gravado                                           |
| III. Precisão            | Contas determinísticas, dinheiro exato, preço ausente ≠ zero, sem mão de obra, medida não revisada avisada |
| IV. IA                   | Não se aplica                                                                                              |
| V. Segurança             | SEC-001 a SEC-014. O arquivo importado continua a única fronteira                                          |
| VI. Privacidade          | Nada sai do navegador                                                                                      |
| VII. UX e acessibilidade | Tudo em texto e por teclado, fora da cena 3D                                                               |
| VIII. Contratos          | Dados validados e versionados                                                                              |
| IX. Testabilidade        | Valores feitos à mão antes do código e propriedades                                                        |
| X. Spec-driven           | Decisões pendentes explícitas. ADRs do dinheiro e do arquivo previstas                                     |

"Valores conhecidos, **estimados** e incompletos" (Princípio III): aqui, todo custo de material é estimado, o preço de objeto é conhecido, e o que falta é incompleto. Nenhum conflito identificado.

### Dependências

- SPECs 002 a 006 integradas (atendida).
- **Pendências herdadas**, todas abertas e sem evidência inventada:

| Pendência                              | Origem                                              | Afeta a SPEC-007?                            |
| -------------------------------------- | --------------------------------------------------- | -------------------------------------------- |
| Sessão com pessoa de fora              | SPEC-004 (T107), SPEC-005 (SC-022), SPEC-006 (T104) | Sim: o SC-022 precisa de participante (P-23) |
| Teclado em Firefox e Safari reais      | SPEC-004 (T108), SPEC-006 (V-06)                    | Sim, pelos muitos campos. Não bloqueia       |
| Microsoft Edge                         | SPEC-004 (T113)                                     | Pouco                                        |
| Toque em aparelho real, leitor de tela | SPEC-005, SPEC-006 (V-06)                           | Sim: NFR-006 e NFR-012. Não bloqueia         |

### Organização da Entrega

As etapas 007.0 a 007.9 são viáveis como lista de assuntos, mas não como ordem. Sugestões ao plano:

| #   | Ajuste                                                                                                           | Motivo                                                                                         |
| --- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| A1  | Primeira entrega vertical: uma tinta, um trecho, latas, custo e explicação, já com histórico e gravação          | Valida regra, contrato e tela juntos                                                           |
| A2  | Trazer a versão 3 e as ADRs (007.8) para o começo                                                                | Um orçamento visível que some ao recarregar é perda de dado. Mudar o formato duas vezes é pior |
| A3  | Consolidação e orçamento (007.6) logo após a tinta, com os objetos (007.5) em paralelo                           | São P1, e o piso só reutiliza as regras                                                        |
| A4  | Rodapé, auxiliares e revestimento por último                                                                     | São P2                                                                                         |
| A5  | PRs menores que os da SPEC-006, cujos PRs de funcionalidade tiveram de cerca de 670 a 1.500 linhas acrescentadas | Revisão mais segura                                                                            |
| A6  | Medir abertura e operação já na primeira entrega                                                                 | A folga atual da operação com 200 objetos é pequena, cerca de 15 ms                            |

### Riscos

| Risco                                                  | Tipo    | Tratamento                                      |
| ------------------------------------------------------ | ------- | ----------------------------------------------- |
| Total parcial lido como custo da reforma               | Produto | FR-091, FR-092, FR-096, P-22, SC-020            |
| Compra insuficiente por rendimento ou medida errados   | Produto | FR-111, FR-180, FR-181                          |
| Cadastro longo, e a pessoa desiste antes do resultado  | Produto | FR-012, P-09, primeira entrega vertical, SC-022 |
| Cor da cena confundida com a tinta comprada            | Produto | FR-025, P-03                                    |
| Custo do ambiente muda sem ela mexer nele              | Produto | P-11, explicação do FR-100                      |
| "Revisada" lida como medida no local                   | Produto | FR-113                                          |
| Escopo crescer para gestão de obra ou loja             | Produto | "Fora do Escopo"                                |
| Embalagem a mais ou a menos por erro de conta          | Técnico | FR-062, D-02, fixture J                         |
| Contagem dupla de superfície                           | Técnico | FR-022, FR-031, propriedades                    |
| Preço herdado por objeto com identidade reutilizada    | Técnico | FR-083, EC-34                                   |
| Formato novo quebrar casas gravadas                    | Técnico | FR-161 a FR-165, SC-013                         |
| Orçamento consumir a folga da operação com 200 objetos | Técnico | NFR-003, V-01                                   |
| Regressão no editor ao acrescentar uma parte à casa    | Técnico | E-01, FR-192                                    |

### Limitações Conhecidas

- Não calcula teto, soleiras, topos, espessura de vãos, molduras nem espaços sem ambiente.
- Onde paredes de alturas diferentes se encontram, a sobra da mais alta acima do contato não entra na área (limitação do Geometry Core).
- Não simula cortes, juntas, peças quebradas nem reaproveitamento: a margem é a única folga, e quem a escolhe é a pessoa.
- O rodapé conta trechos atrás de móveis fixos, e o piso, a área sob móveis.
- Uma embalagem por material. Latas de tamanhos diferentes não são combinadas.
- A área parcial de revestimento não acompanha a casa nem aparece na cena.
- Preços valem para quando foram informados. O sistema não sabe se mudaram.
- Sem exportação da lista nesta versão.

### Key Entities

**Informados e gravados**

- **Material**: identidade, tipo, nome, parâmetros do tipo, margem, preço e observação. Cada parâmetro pode estar ausente.
- **Aplicação**: um material em um trecho de parede (com área inteira ou informada) ou em um ambiente.
- **Ligação de auxiliar**: um auxiliar e um piso ou revestimento.
- **Preço de objeto**: objeto, valor, "confira o preço" e "não vou comprar".

**Derivados, nunca gravados**

- **Base por superfície**: superfície, medida, situação da medida e avisos.
- **Resultado do material**: consumo, quantidade necessária, embalagens, sobra, custo e situação (calculado, parcial ou não calculado).
- **Item de compra**: material ou objeto, quantidade, preço, custo, ambientes e pendências.
- **Orçamento**: total conhecido, grupos por categoria e ambiente, pendências e situação.
- **Pendência**: item, o que falta e onde resolver.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Em 100% das fixtures, áreas e comprimentos usados são os feitos à mão, inclusive com aberturas, parede compartilhada, divisória, ambiente não convexo e ambientes integrados.
- **SC-002**: Em 100% das fixtures e dos exemplos M-01 a M-11, consumo, margem, embalagens, sobra e custo são iguais aos feitos à mão.
- **SC-003**: Em ao menos 10.000 combinações geradas, a quantidade de embalagens é igual à da conta exata, com o resíduo e o mínimo do FR-062, e com zero embalagens a mais nos múltiplos exatos.
- **SC-004**: Zero rodapé em limites virtuais e em vãos que chegam ao chão, e zero desconto por janelas elevadas.
- **SC-005**: Em 100% das casas geradas, a soma por categoria, a soma por ambiente e o total são iguais até o centavo, e a ordem dos dados não muda nada.
- **SC-006**: Preço, cópia, medida, remoção e reinserção de objetos dão o total feito à mão em 100% dos casos, e nenhum objeto novo herda preço.
- **SC-007**: 100% dos itens sem preço aparecem como pendência e nenhum como R$ 0,00. 100% dos itens com preço zero aparecem como R$ 0,00 e nenhum como pendência.
- **SC-008**: Zero valores preenchidos ou sugeridos pelo sistema em um cadastro novo.
- **SC-009**: Para 100% dos resultados das fixtures, a explicação traz todos os números para refazer a conta à mão e chegar ao mesmo resultado.
- **SC-010**: Em 100% das sequências geradas de edição, desfazer e refazer, o orçamento é igual ao de um cálculo completo do estado atual.
- **SC-011**: Uma alteração só de material ou preço causa zero reconstruções da cena, zero mudanças de câmera ou seleção e zero análises da casa ou do espaço.
- **SC-012**: 100% das edições aceitas hoje continuam aceitas com qualquer orçamento, e as recusas são as mesmas.
- **SC-013**: 100% das gravações e arquivos de teste das versões 1 e 2 abrem como hoje. Abrir e consultar deixam o armazenamento igual, byte a byte. Exportar e importar preserva 100% dos dados informados.
- **SC-014**: 100% dos arquivos hostis ou inválidos são recusados sem mudar casa, histórico ou gravação.
- **SC-015**: Na máquina de referência, com 200 objetos e a análise espacial ligada, uma alteração de preço, material ou aplicação mostra o orçamento novo em até 100 ms, e as operações da SPEC-006 continuam em até 100 ms.
- **SC-016**: O cálculo completo leva até 16 ms (percentil 95) na casa mobiliada de referência e até 50 ms no pior caso dos limites.
- **SC-017**: Abrir o editor não fica mais de 15 ms acima da `main`, pelo método da SPEC-005, e a alteração de preço não gera tarefa acima de 50 ms.
- **SC-018**: Depois de 100 alterações de orçamento, os recursos gráficos voltam ao início e os dados da aplicação ficam em ± 5%.
- **SC-019**: 100% das tarefas de cadastro, aplicação, preço e consulta podem ser feitas só com teclado e, por toque, a 360 px, sem violação automática da WCAG 2.2 AA.
- **SC-020**: Em 100% dos estados com pendências, o total aparece com a quantidade delas, e zero textos dizem que o custo da reforma está completo.
- **SC-021**: 100% das quantidades que dependem de medida não revisada ou de cota divergente trazem o aviso, e zero textos falam em medida no local, garantia ou certificação como fato.
- **SC-022**: Uma pessoa sem formação técnica, sem ajuda e em até 15 minutos: escolhe um ambiente, aplica tinta às paredes, informa rendimento e preço, diz quantas latas comprar, dá preço a um móvel, encontra uma pendência, muda uma medida e explica com as próprias palavras por que o orçamento mudou e uma coisa que ele não inclui. Sem participante, fica pendente, sem evidência inventada (P-23).

As metas SC-015 a SC-017 foram aprovadas com o P-21 e só valem para a máquina de referência.

### Definition of Done

1. V-01 a V-06 cumpridas ou levadas ao responsável.
2. Requisitos e critérios com teste ou evidência, e rastreabilidade completa.
3. Formatação, lint, tipos, testes, build, testes de ponta a ponta, auditoria e licenças aprovados, com CI verde em cada PR.
4. Valores esperados feitos à mão antes do código, e os das specs anteriores sem mudança.
5. ADRs do dinheiro e do arquivo aceitas, e análise de ameaças atualizada, sem vulnerabilidade alta ou crítica aplicável.
6. Acessibilidade e as três verificações de design registradas em `validation/`.
7. Medições reproduzíveis registradas, sem promessa além do medido.
8. Arquitetura, design system, segurança e READMEs atualizados.
9. Limitações e pendências registradas. O que não foi conferido é dito como não conferido.
10. `/speckit-converge` sem achados abertos e aprovação formal do responsável.

## Assumptions

- Uma pessoa, uma casa e um orçamento por casa, em desktop, com telas a partir de 360 px atendidas.
- Toda casa aberta no editor é um projeto válido, com medidas completas. Rascunhos não têm orçamento.
- Ambientes, paredes e aberturas não são criados nem removidos no editor: só mudam de medida, posição ou nome. As referências de superfície interna são estáveis por isso.
- A pessoa tem o rótulo ou a ficha do produto para informar rendimento e embalagem.
- O preço de um objeto é por unidade e inclui tudo o que a pessoa quis incluir.
- A máquina de referência continua um Apple M4 com Chrome.
- Interface em português e tema claro.
