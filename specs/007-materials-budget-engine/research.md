# Research: SPEC-007 — Materials & Budget Engine

**Data**: 2026-12-26 · Resolve D-01 a D-09, V-03 e V-04 da [spec](spec.md). Não restou item "NEEDS CLARIFICATION".

> **Sobre os números.** Vêm de sondagens descartáveis, fora do repositório, em Node 26 num Apple M4, sobre os contratos atuais. Não são benchmark nem teste. Servem para escolher o método. O que vale é a medição da implementação (V-01).

## R-01 — Pacote próprio `@repo/materials-budget` (D-01, C-10)

- **Decisão**: pacote novo, só com funções puras: formato, conferência, leitura de números digitados e cálculo. Importa `@repo/geometry` (tipos, limites, unidades), `@repo/furniture/catalog` (só os tipos, para os grupos do P-15) e `zod`. **Não importa o editor.**
- **Sem ciclo**: o editor importa dele o formato e a conferência, como já faz com a mobília. O que o cálculo precisa do editor, que é o ambiente de cada objeto, chega pronto na entrada (`roomId`), preenchido pela tela com `referenceRoomOf`.
- **Referências**: `checkBudget` recebe do editor os conjuntos de trechos, ambientes e objetos que existem. O editor já monta o de trechos para as cores; a função interna passa a servir aos dois. Nada é duplicado.
- **Alternativas**: dentro do editor (duas responsabilidades, e a conta ficaria presa a ele); em `apps/web` (sem a barreira contra React e navegador); cálculo num pacote e formato em outro (dois pacotes para um só assunto).

## R-02 — Tudo em inteiros (D-02, FR-070, UN-01, ADR-0014)

- **Decisão**: o que a pessoa informa é guardado como **inteiro na menor unidade que a entrada aceita**. Nenhum número com fração entra no arquivo.

| Informado                   | Guardado    | Exemplo            |
| --------------------------- | ----------- | ------------------ |
| Preço                       | centavos    | R$ 95,00 → 9500    |
| Rendimento, cobertura, área | mm²         | 10 m²/L → 10000000 |
| Conteúdo em litros          | mL          | 3,6 L → 3600       |
| Conteúdo em kg; consumo     | g; g por m² | 20 kg → 20000      |
| Peça de rodapé              | mm          | 2,40 m → 2400      |
| Margem                      | milésimos   | 12,5% → 125        |
| Demãos                      | inteiro     | 2                  |

- **Motivo**: a precisão da entrada (até 3 casas, margem com 1, preço com 2) cabe exata em inteiros. Conferir "é inteiro e está na faixa" basta, e o texto gravado é sempre o mesmo.
- **Alternativa**: biblioteca decimal. Resolveria o mesmo com dependência nova, texto decimal no arquivo e regra de forma canônica ("10,5" ou "10,50"). Sem ganho aqui (NFR-005).

## R-03 — Embalagens com conta exata (FR-062, FR-063, UN-04)

- **Problema medido**: a conta comum errou 236 de 24.276 combinações, sempre com uma embalagem a mais.
- **Decisão**: a base total, em mm² ou mm, vira um inteiro de milésimos. O resíduo aceito (1 mm² ou 0,001 mm) é subtraído, e a divisão para cima é feita em `BigInt`, que o alvo ES2024 do projeto já tem. As bases são somadas em ordem fixa de referência, para a ordem de entrada não importar.
- **Resultado da sondagem**: zero erros em 298.455 combinações comuns e em 40.000 casos extremos. Método, limites da evidência e regras em [precision.md](contracts/precision.md).
- **Constantes próprias** (`BASE_RESIDUE_MM2`, `BASE_RESIDUE_MM`): cada tolerância do repositório tem um só uso (C-09).
- **Consumo positivo pede ao menos 1 embalagem**, e zero, nenhuma (EC-01, A-11). O resíduo só evita uma embalagem a mais. Zero é medido depois da grade de milésimos, para um ruído não comprar nada.
- **Alternativas**: arredondar o quociente a N casas (esconde diferenças reais ou não esconde o ruído, conforme N); frações de ponta a ponta (as áreas diagonais são irracionais, e o ruído já vem do Geometry Core).
- **Valores só mostrados** (consumo, necessário, sobra) usam conta comum, com a tolerância do NFR-001. A sobra nunca é negativa.

## R-04 — Divisão do custo por ambiente (RC-09)

- **Decisão**: maior resto em `BigInt`, com o peso de cada ambiente igual à base dele em milésimos. Num mesmo material, dividir pela base ou pelo consumo dá o mesmo. Empate: ordem de identidade do ambiente, com o lado de fora por último.
- **Limite conferido**: 100 materiais × 100.000 embalagens × R$ 999.999,99, mais 200 objetos no máximo, somam cerca de 1,0 × 10¹⁵ centavos, abaixo de 2⁵³ (9,0 × 10¹⁵). Totais cabem em número comum, sem `BigInt` na interface pública.

## R-05 — Quarta parte da casa (D-03, D-04, E-01, E-03)

- **Decisão**: `House` ganha `budget`, ao lado de projeto, aparência e objetos. Preços ficam em `budget.objectPrices`, pela identidade do objeto, e não dentro dele: dentro, cada preço refaria a análise espacial (C-07) e mudaria um formato fechado (C-05).
- **Acoplamento em um só lugar**: as operações de objeto da SPEC-005 passam por uma função que ajusta o preço no **mesmo passo**. Remover tira o preço; duplicar copia; mudar medida marca "confira o preço". A conferência de intenção passa a cobrir o orçamento, então um preço solto ou herdado é recusado e reprovado em teste (FR-083).
- **Marca só com mudança real**: confirmar o mesmo valor de uma medida muda a origem, e não o tamanho. Não marca.
- **Operações do orçamento** não validam, não analisam nem refazem projeto, aparência ou objetos: são as mesmas referências antes e depois (FR-122).
- **Histórico**: mais uma parte na cópia de estado, medida inteira como a aparência. Sem mecanismo novo.

## R-06 — Trecho que deixa de existir (V-03, FR-028)

- **Procurado, e não encontrado.** Em 2.500 alterações geradas sobre 10 casas de teste, 2.297 foram aceitas e nenhuma fez um trecho externo sumir. No caso construído de propósito, um muro de fora que engrossa sobre uma parede curta, o trecho encolheu até 5 mm, e o Geometry Core recusou o passo seguinte (`junction.misaligned`).
- **Conclusão**: nenhum caso apareceu nas 2.297 edições aceitas. **Isso não demonstra que seja impossível.** O FR-028 fica como **proteção**: uma função pequena retira aplicações sem superfície na edição de geometria, e o efeito diz quantas saíram. É testada diretamente, com um conjunto de referências reduzido.
- **O que não muda**: a mesma situação com **cor** continua recusando a edição, como hoje (C-08). Não é desta spec.

## R-07 — Ponta livre (FR-027)

- **Verificado**: a ponta toca as duas faces da parede em pontos iguais. Quando um limite virtual nasce nela, vira **duas** superfícies, uma por ambiente, e cada uma toca só uma face.
- **Decisão**: as pontas ligadas entre si formam um grupo, e o grupo olha as faces que o tocam. Se há uma de cada lado, com o mesmo material no trecho inteiro, cada pedaço conta no próprio ambiente. Senão, fica fora, com a área dita na explicação.
- **Rodapé**: a ponta conta sempre no ambiente dela (FR-050).

## R-08 — Cálculo completo, na hora (D-06, D-07, FR-120 a FR-125)

- **Medido no protótipo**, com 100 materiais: Casa F, p95 de 0,03 ms; malha de 200 paredes, 0,16 ms; grade com 3.724 superfícies, 0,37 ms. A meta é 16 ms.
- **Decisão**: sempre completo, sem cache nem atualização parcial. A tela o deriva da casa atual num `useMemo`, ligado a projeto, análise, objetos e orçamento.
- **Consequência boa**: não existe resultado antigo a esconder (FR-124). Durante um arraste a casa não muda, então nada é calculado, e a tela só acrescenta o aviso (FR-123). A espera e as tarefas da SPEC-006 não são necessárias aqui.
- **"Em andamento"** só existe enquanto o código do orçamento é baixado. Ele carrega **depois da primeira pintura, e só se a casa tem algum dado de orçamento ou a pessoa abre "Orçamento"**. Uma casa sem orçamento abre sem custo novo além do formato (SC-017).
- **Falha**: a função é chamada dentro de uma guarda. Um erro vira "indisponível", com "Tentar de novo", sem afetar a edição (FR-170).
- **Se a V-01 falhar** (operação acima de 100 ms com 200 objetos): passar a derivação para depois do desenho, com o padrão da SPEC-006.

## R-09 — Números digitados (D-05, FR-073)

- **Decisão**: `parseDecimal` e `parsePrice` no pacote novo, montando o inteiro pelos dígitos, sem conta binária, como `parseMeters`.
- **Preço**: aceita "95", "95,5", "95.50", "R$ 95,00" e "1.234,56". Recusa "1.234" (milhar ou decimal?), "1,234.56", sinal, expoente e letras. A mensagem mostra como escrever: "Escreva 1234,00 ou 1.234,00".
- **Os demais** seguem os campos de medida: "1.234" em rendimento é 1,234, como hoje em metros.

## R-10 — Arquivo versão 3 (E-02, V-04, ADR-0015)

- **Decisão**: `budget` obrigatório na versão 3. As versões 1 e 2 são lidas com orçamento vazio, em memória. Contrato em [house-file-v3.md](contracts/house-file-v3.md).
- **O formato nasce completo**, com os cinco tipos, para não mudar outra vez na P2. A tela só cria os tipos que já calcula.
- **V-04**: medida com casas montadas no limite, em [limits.md](contracts/limits.md). Com identidades curtas, como as do app, a casa montada usa 24% do texto máximo.
- **`MAX_APPLICATIONS` = 3.000 e `MAX_LINKS` = 200**, aprovados em 2026-12-26. Só pela contagem, um arquivo hostil ainda pode não caber: ver a A-10.

## R-11 — Medidas não revisadas e divergentes (FR-110 a FR-112)

- **Não revisada**: usa o que o Geometry Core já diz: `confirmed.net` e `confirmed.length` da superfície, `isConfirmed` do ambiente.
- **Divergente**: uma cota `divergent` afeta a base quando uma das duas faces que ela mede é a do trecho, ou pertence ao ambiente. O aviso leva os dois valores.

## R-12 — Tela (D-08, P-14)

- **Alternância**: o `RadioGroup` que o projeto já usa nos modos da cena, com "Casa" e "Orçamento", fixo no topo do painel. Sem componente nem dependência nova.
- **Seleção**: escolher algo na cena leva a "Casa", com a seleção e a câmera mantidas, porque o resultado de um clique precisa estar à vista (FR-011 da SPEC-004). Selecionar uma superfície pela explicação mantém "Orçamento" e só destaca na cena.
- **Cadastro**: um formulário por material, salvo de uma vez, em um passo. Valores não salvos entram no aviso que já existe ao sair (FR-059 da SPEC-004).
- **Anúncio (NFR-014)**: região própria, 1 s depois da última alteração, e só se o total ou a quantidade de pendências mudou. **Só fala se a casa tem algum material aplicado ou preço, ou se "Orçamento" está aberto**: quem só arruma móveis não ouve "1 item sem preço" a cada inserção.

## R-13 — Segurança (SEC-001 a SEC-014)

| Ameaça                          | Controle                                                                                                       |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Arquivo financeiro hostil       | Contagem antes do schema, `strictObject`, inteiros em faixa, referências conferidas, recusa do arquivo inteiro |
| Divisão por zero, valor extremo | Faixas com mínimo maior que zero; `BigInt`; teto de embalagens com resultado "não calculado"                   |
| Exaustão                        | 100 materiais, 3.000 aplicações, 200 ligações, 200 preços; custo linear                                        |
| Ciclo entre materiais           | Auxiliar só se liga a piso ou revestimento, que não se ligam a nada                                            |
| Nome que imita aviso            | Entre aspas, com o tipo do material, inclusive no anúncio                                                      |
| Identidade como `__proto__`     | Identidade de material em forma fixa (`material-N`); `Map` e `Set` para o que vem de fora                      |
| Vazamento de gastos             | Nada em console, URL ou rede; problema de leitura traz só índice e código; aviso ao exportar                   |
| Perda na migração               | Leitura em memória; primeira gravação pela transação que confere a revisão (ADR-0011)                          |

## R-14 — Entrega (D-09)

- **Decisão**: sete PRs, em [delivery-stages.md](delivery-stages.md). O domínio e o arquivo vêm antes da tela, para nenhum valor visível se perder ao recarregar (A2 da spec), e a primeira tela só tem tinta (A1).
