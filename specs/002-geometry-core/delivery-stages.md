# Etapas técnicas da SPEC-002

**Data**: 2026-12-12 · **Status**: Aprovado com os ajustes A1 a A8 em 2026-12-12

Avalia a divisão da implementação em nove etapas, dentro de uma só [spec](spec.md) e dos três pull requests já
aprovados. É insumo para o `/speckit-plan`, que pode ajustar a ordem das tarefas, mas não perder requisitos.

## Parecer

**Viável, com oito ajustes.** Não há dependência circular sem solução. A ordem proposta é correta, e os ajustes
evitam retrabalho, duas responsabilidades duplicadas e verificações que só aconteceriam tarde demais.

## Ajustes aprovados

| #   | Problema                                                                                                                                | Ajuste                                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| A1  | **Falta a criação do pacote.** Nenhuma etapa cita integração ao monorepo, interface pública nem a barreira contra tecnologias proibidas | Incluir na 002.1                                                                                                          |
| A2  | **Origem e confirmação só na 002.6** mudariam a forma das paredes e aberturas prontas desde a 002.2                                     | Definir a forma da medida na 002.2. A 002.6 fica com cotas, comparação e regras de confirmação                            |
| A3  | **Erros e limites só na 002.7**, mas a 002.1 já precisa rejeitar valores                                                                | Formato do erro e limites numéricos na 002.1. Cada etapa acrescenta os seus. A 002.7 só ordena os níveis e reúne os erros |
| A4  | **002.3 e 002.5 se sobrepõem.** Validar um ambiente exige o limite interno, que já fornece área e perímetro                             | Área e perímetro de cada ambiente na 002.3. A 002.5 fica com superfícies, aberturas e totais                              |
| A5  | **Validação geométrica em dois lugares**: nas etapas do PR 2 e na 002.7                                                                 | As regras ficam no PR 2. A 002.7 as executa em conjunto, sem reescrevê-las                                                |
| A6  | **002.3 e 002.7 são grandes demais** e concentram o maior risco                                                                         | Dois checkpoints em cada: 3a e 3b, 7a e 7b. A numeração não muda                                                          |
| A7  | **Desempenho só na 002.9** revelaria tarde um algoritmo inadequado                                                                      | Primeira medição no fim da 002.5. A final continua na 002.9                                                               |
| A8  | **Decisões tardias.** O rascunho (D-08) e as cotas (D-12) influenciam o modelo da 002.2                                                 | Decidir todas no plano, antes da 002.1. Nenhuma ADR fica para o meio da implementação                                     |

## Dependências

```text
002.1 ─► 002.2 ─┬─► 002.3 (3a ► 3b) ─┬─► 002.5 ─► [PR 2]
                └─► 002.4 ───────────┘
[PR 2] ─► 002.6 ─► 002.7 (7a ► 7b) ─► 002.8 ─► 002.9 ─► [PR 3]
```

**Ciclos.** Os dois aparentes somem com os ajustes: medidas × paredes (A2) e ambientes × áreas (A4).

**Em paralelo.** 002.3 e 002.4, depois da 002.2. Unidades e relações geométricas, dentro da 002.1. A tabela manual da
Fixture F, a qualquer momento depois do plano, e de preferência antes do código que ela vai conferir. Com uma só
pessoa no projeto, o ganho real é reduzir bloqueios, não o prazo.

## Distribuição entre os pull requests

| PR  | Etapas                     | FR encerrados | Casos de borda encerrados |
| --- | -------------------------- | ------------- | ------------------------- |
| 1   | 002.1                      | 12            | 8                         |
| 2   | 002.2, 002.3, 002.4, 002.5 | 36            | 32                        |
| 3   | 002.6, 002.7, 002.8, 002.9 | 54            | 22                        |

A contagem mostra onde cada item é **encerrado**, e não o esforço. O PR 3 encerra muitos requisitos transversais que
já estarão em vigor desde os anteriores. O **PR 2 tem o maior risco técnico**, por concentrar a topologia. Os três
pull requests continuam adequados. Se, ao fim da 002.3, a revisão do PR 2 ficar inviável, a divisão dele deve voltar
ao responsável para decisão, e não ser feita por conta própria.

## Etapas

Encerramento comum a todas: formatação, lint, tipos e testes aprovados, testes anteriores intactos, documentação da
etapa escrita e evidência registrada em `validation/`. A etapa seguinte só começa com a atual encerrada, exceto nas
que podem correr em paralelo.

### 002.1 — Primitivas, coordenadas, unidades e precisão · PR 1

| Item                     | Conteúdo                                                                                                                                     |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Objetivo                 | Ter o pacote integrado ao monorepo e a matemática comprovada                                                                                 |
| Depende de               | Plano e ADRs aceitos                                                                                                                         |
| Requisitos encerrados    | D: 01 a 03, 09 a 11. FR: 010 a 013, 020, 023, 030 a 034, 150. EC: 02 a 08, 17. SC: 004                                                       |
| Escopo                   | Pacote, interface pública, barreira automática contra imports proibidos, formato do erro, limites numéricos, unidades, primitivas e relações |
| Testes                   | Distâncias, áreas e interseções com resultado manual. Propriedades de simetria, translação e rotação. Conversões em toda a faixa             |
| Segurança                | Valores não finitos e extremos rejeitados. Dependências avaliadas                                                                            |
| Aceitação e encerramento | Todos os comandos da raiz e a CI executam o pacote. Um import proibido de teste reprova a verificação                                        |
| Evidência                | `validation/stage-1.md`, com comandos, saídas e casos conferidos                                                                             |

### 002.2 — Paredes, faces e junções · PR 2

| Item                     | Conteúdo                                                                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Objetivo                 | Representar paredes e seus encontros sem duplicar geometria                                                                              |
| Depende de               | 002.1                                                                                                                                    |
| Requisitos encerrados    | D: 04 a 06, 08. FR: 044, 050, 051, 053 a 055. EC: 10 a 12, 14                                                                            |
| Escopo                   | Paredes com a forma definitiva das medidas de entrada (valor, origem e confirmação), duas faces, espessuras, junções e validações locais |
| Testes                   | L, T e cruz, espessuras diferentes, diagonais, sentido invertido, paredes duplicadas e sobrepostas                                       |
| Segurança                | Limite de paredes verificado antes das comparações entre pares. Nenhum dado de entrada alterado                                          |
| Aceitação e encerramento | Comprimentos efetivos iguais aos manuais em cada tipo de junção                                                                          |
| Evidência                | `validation/stage-2.md`, com comandos, saídas e casos conferidos                                                                         |

### 002.3 — Ambientes, limites virtuais e topologia · PR 2

| Item                     | Conteúdo                                                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Objetivo                 | Obter o limite interno correto de cada ambiente                                                                                                     |
| Depende de               | 002.2                                                                                                                                               |
| Requisitos encerrados    | FR: 052, 056, 058, 060 a 066, 068, 069, 081. EC: 13, 15, 18 a 22, 36 a 39, 42, 49 a 52. SC: 005. US: 002, 004                                       |
| Escopo                   | **3a**: ambientes só com paredes, parede compartilhada, área e perímetro. **3b**: limites virtuais, divisórias parciais e geometrias não suportadas |
| Testes                   | 3a: Fixtures A a D. 3b: Fixtures H e J e casos de rejeição                                                                                          |
| Segurança                | Limites de ambientes, vértices e limites virtuais. Custo da detecção de sobreposição documentado                                                    |
| Aceitação e encerramento | 3a encerrada antes de 3b. Soma dos trechos igual ao perímetro em todas as fixtures                                                                  |
| Evidência                | `validation/stage-3.md`, com comandos, saídas e casos conferidos                                                                                    |

### 002.4 — Portas, janelas e passagens · PR 2

| Item                     | Conteúdo                                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------- |
| Objetivo                 | Posicionar e validar aberturas em uma parede                                                              |
| Depende de               | 002.2. Independe de 002.3, exceto na inversão de parede e no EC-40, que usa o limite virtual              |
| Requisitos encerrados    | D: 07. FR: 070, 071, 073 a 077. EC: 23 a 27, 40, 53 a 55, 62. SC: 007                                     |
| Escopo                   | Três tipos, posição, dimensões, elevação, sobreposição e invasão de junção                                |
| Testes                   | Aberturas das Fixtures E e K, toque nos limites, sentido invertido, tipo desconhecido e elevação da porta |
| Segurança                | Limite de aberturas por projeto                                                                           |
| Aceitação e encerramento | EC-23 a EC-27 e EC-62 com o resultado esperado                                                            |
| Evidência                | `validation/stage-4.md`, com comandos, saídas e casos conferidos                                          |

### 002.5 — Superfícies, aberturas descontadas e totais · PR 2

| Item                     | Conteúdo                                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Objetivo                 | Calcular superfícies e totais confiáveis                                                                                     |
| Depende de               | 002.3 e 002.4                                                                                                                |
| Requisitos encerrados    | FR: 002, 057, 067, 072, 080, 082 a 086. EC: 16, 41. SC: 006, 017, 020. US: 003, 005, 006                                     |
| Escopo                   | Áreas bruta, de aberturas e líquida por trecho, extremidades livres, abertura que atravessa dois ambientes e área útil total |
| Testes                   | Exemplo de 7,92 m², Fixtures E, H, J e K e área líquida nunca negativa                                                       |
| Segurança                | Medida de ambiente inválido não é apresentada                                                                                |
| Aceitação e encerramento | Valores manuais reproduzidos. **Primeira medição de desempenho** registrada                                                  |
| Evidência                | `validation/stage-5.md`, com comandos, saídas e casos conferidos                                                             |

### 002.6 — Cotas e confirmação de medidas · PR 3

| Item                     | Conteúdo                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| Objetivo                 | Comparar o que foi medido com o que foi desenhado                                          |
| Depende de               | 002.3, pelas distâncias entre faces. 002.2, pela forma das medidas                         |
| Requisitos encerrados    | D: 12. FR: 021, 024, 090 a 093, 095 a 099. EC: 43 a 48, 59 a 61                            |
| Escopo                   | Cotas, divergência, limite de 1 cm, confirmação explícita e confiabilidade                 |
| Testes                   | Fixture I, diferenças de 0,003, 0,01 e 0,011 m, cotas em conflito e ausência de propagação |
| Segurança                | Limite de cotas. Nenhuma correção automática                                               |
| Aceitação e encerramento | EC-43 a EC-48 e EC-59 a EC-61 com o resultado esperado                                     |
| Evidência                | `validation/stage-6.md`, com comandos, saídas e casos conferidos                           |

### 002.7 — Schemas, validação e serialização · PR 3

| Item                     | Conteúdo                                                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Objetivo                 | Gravar e ler projetos e rascunhos sem perda nem confiança indevida                                                                                                      |
| Depende de               | 002.2 a 002.6                                                                                                                                                           |
| Requisitos encerrados    | FR: 003, 004, 014, 022, 040 a 043, 094, 100 a 108, 110 a 113. SEC: 001, 003, 004, 006. EC: 01, 09, 28 a 35, 56 a 58. SC: 014, 018, 019, 021. US: 001, 009               |
| Escopo                   | **7a**: schema versionado, ordem dos níveis, agregação de erros e ida e volta do projeto. **7b**: rascunho, estrutura mínima e passagem explícita de rascunho a projeto |
| Testes                   | 7a: versões, referências, erros múltiplos e lista truncada. 7b: Fixture L, identificadores repetidos e marca falsa de projeto                                           |
| Segurança                | Entrada hostil: protótipo, profundidade, tamanho, referência circular e `1e999`. Limites antes das operações custosas                                                   |
| Aceitação e encerramento | 7a encerrada antes de 7b. Nenhum dado inválido lido como projeto                                                                                                        |
| Evidência                | `validation/stage-7.md`, com comandos, saídas e casos conferidos                                                                                                        |

### 002.8 — Fixture F e validação integrada · PR 3

| Item                     | Conteúdo                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Objetivo                 | Comprovar o conjunto em uma casa realista                                                                    |
| Depende de               | 002.7                                                                                                        |
| Requisitos encerrados    | FR: 130 a 134. SC: 002, 003, 008, 010. NFR: 001. US: 007, 008, 010                                           |
| Escopo                   | Fixture F exposta a outros módulos, execução conjunta de todas as fixtures e contrato de consumo da SPEC-003 |
| Testes                   | Tabela manual da Fixture F, ida e volta, e Fixture G completa                                                |
| Segurança                | Fixture fictícia                                                                                             |
| Aceitação e encerramento | 100% dos valores manuais e dos erros esperados                                                               |
| Evidência                | `validation/stage-8.md`, com comandos, saídas e casos conferidos                                             |

### 002.9 — Segurança, desempenho e convergência final · PR 3

| Item                     | Conteúdo                                                                                                                                        |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Objetivo                 | Encerrar a spec com evidência                                                                                                                   |
| Depende de               | 002.8                                                                                                                                           |
| Requisitos encerrados    | FR: 001, 120, 121, 140 a 143, 151 a 153, 160 a 162, 170 a 172. SEC: 002, 005, 007 a 010. SC: 001, 009, 011 a 013, 015, 016, 022. NFR: 002 a 005 |
| Escopo                   | Testes de limite máximo, medições finais, revisão de segurança, documentação consolidada e `/speckit-converge`                                  |
| Testes                   | Cada limite no valor máximo e logo acima. Regressão completa                                                                                    |
| Segurança                | Revisão **consolidada** dos controles já implementados                                                                                          |
| Aceitação e encerramento | Todos os SC com evidência. Aprovação formal do responsável                                                                                      |
| Evidência                | `validation/stage-9.md`, com comandos, saídas e casos conferidos                                                                                |

As decisões (D) de todas as etapas são tomadas no plano. Elas aparecem na primeira etapa que depende delas.

## Requisitos transversais

Aplicados desde a etapa indicada e encerrados na etapa do mapa acima, quando tudo o que eles alcançam já existe.

| Desde | Requisitos                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 002.1 | FR: 001, 014, 021, 022, 110 a 113, 120, 121, 140 a 143, 151 a 153, 160 a 162, 170, 171. SEC: 001 a 003, 005 a 007, 010. NFR: 001 a 003, 005 |
| 002.2 | FR: 003, 004, 041 a 043, 093, 130, 132, 133. SEC: 004, 009. EC: 29, 30                                                                      |
| 002.3 | FR: 067, 083. NFR: 004                                                                                                                      |

## Cobertura

Conferida por script em 2026-12-12 contra a spec: 102 FR, 10 SEC, 5 NFR, 22 SC, 62 casos de borda, 10 histórias e 12
decisões. Cada um é encerrado em exatamente uma etapa, e nenhum ficou de fora. Se a spec mudar, o mapa precisa ser
conferido de novo.
