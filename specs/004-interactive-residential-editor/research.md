# Research: SPEC-004 — Interactive Residential Editor

**Data**: 2026-12-13 · Decide D-01 a D-15 da [spec](spec.md). Aqui, `R-NN` é uma decisão deste documento. As regras de deslocamento da spec são citadas como "regra R-NN da spec". Os números vêm de protótipos descartáveis, feitos fora do repositório sobre o código real dos pacotes, em um Apple M4 com **Node
24** (o projeto usa o 26). Orientam a decisão e **não** substituem os testes nem as medições da implementação.

| Decisão da spec                   | Onde       | Decisão da spec            | Onde       |
| --------------------------------- | ---------- | -------------------------- | ---------- |
| D-01 Onde vivem as alterações     | R-01, R-02 | D-09 Paleta e seletor      | R-10       |
| D-02 Histórico                    | R-04       | D-10 Desempenho            | R-13       |
| D-03 Aparência                    | R-05       | D-11 Gravação e arquivos   | R-11, R-12 |
| D-04 Atualização da cena e câmera | R-06       | D-12 Mensagens             | R-14       |
| D-05 Descrições                   | R-09       | D-13 Lista desatualizada   | R-03       |
| D-06 Ponteiro                     | R-07       | D-14 Distâncias livres     | R-03       |
| D-07 Destaque                     | R-08       | D-15 Teto de memória       | R-04       |
| D-08 Estado do editor             | R-15       | SEC-009 Análise de ameaças | R-16       |
| D-16 Prévia do deslocamento       | R-19       | Vocabulário da tela        | R-20       |

## R-01 — Quem faz o quê (D-01)

**Decisão**: três lugares, com dependência em um só sentido.

| Onde                                     | Responsabilidade                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/geometry`                      | Toda regra geométrica nova: deslocar parede, ligações das aberturas, distâncias livres, posições pendentes e posição pelo canto (R-02)      |
| `packages/editor` (`@repo/editor`), novo | A casa como conjunto de projeto e aparência, as alterações, o histórico e o formato do arquivo. Funções puras, sem React, cena ou navegador |
| `apps/web/features/house-viewer/editor/` | Estado da tela, painel, lista, cena, gravação no navegador e textos                                                                         |

`apps/web → editor → geometry` e `apps/web → renderer → geometry`. `editor` e `renderer` não se conhecem.

**Justificativa**: o FR-003 e a US-011 pedem edição sem interface e uma verificação automática da fronteira. Móveis, validação espacial e orçamento usarão o mesmo conjunto. É o mesmo critério que
justificou `packages/renderer` (ADR-0007).

**Alternativas**

- _Tudo em `apps/web`_: menos um pacote, mas lá a fronteira só é conferida na revisão.
- _Alterações e histórico no Geometry Core_: levaria cores e histórico ao domínio geométrico, contra o P-03.
- _Só o deslocamento no editor_: repetiria a descoberta de encontros, contra o FR-002.

## R-02 — Extensão do Geometry Core, etapa 004.0

**Decisão**: há PR 0. Cinco acréscimos, G1 a G5, em [geometry-extension.md](contracts/geometry-extension.md). Nenhum campo, código de erro, limite, tolerância, schema ou fixture existente muda.

**Regra do deslocamento.** As regras R-01 a R-09 da spec viram contas fechadas, sem busca de solução: a parede varre um **retângulo** entre a posição atual e a nova. O deslocamento é recusado se dentro dele houver
parede não ligada, limite virtual não ligado ou um vão de parede ligada, contando a meia espessura. Depois, o candidato passa pela validação completa e pela comparação das ligações (G2).

**Evidência**: em 17.760 tentativas, com as Fixtures A a D, F, H e J, nos dois sentidos, de 25 em 25 mm até 6 m:

| Resultado                                                                  | Quantidade |
| -------------------------------------------------------------------------- | ---------- |
| Aceito                                                                     | 9.714      |
| Recusado pelas regras fechadas                                             | 7.911      |
| Passou nas regras e foi recusado pela validação, como um ambiente sem área | 135        |
| Passou nas regras e na validação, mas trocou uma ligação                   | **0**      |

Os quatro casos do SC-019 são recusados citando a abertura certa. G2 continua obrigatório como segunda conferência (FR-053) e para a posição de aberturas (P-26).

**Alternativas**: _mover e só validar_ aceita os quatro casos. _Comparar ligações sem a regra_ não diz o que impede. _Solucionador_ é proibido.

**Limite por lado (FR-089)**: **não será mostrado**. A distância até o primeiro obstáculo sai da regra, mas a validação pode recusar antes, e então o número não seria exato. Continua opcional.

## R-03 — Confirmar posição (D-13, D-14)

**Distância livre (G3)**. Para cada trecho da parede voltado para um ambiente, a face paralela oposta que é vista pelo **maior trecho**, sem nada no meio. Ambientes ligados por limite virtual contam como um só
espaço, porque uma trena passa por ele. O texto cita as duas paredes.

Conferido na Fixture F: quarto 4,00 e 3,50 m, banheiro 2,00 e 2,50 m, lavanderia 1,90 e 2,50 m, sala com cozinha 5,90 e 6,10 m. Sem isso, a parede sul não teria medida na sala, que é aberta para a cozinha. Se não
houver face paralela, a lista usa o comprimento do trecho e diz isso.

- _Comprimento dos trechos já existente_: não serve sozinho. Não diz a que parede se refere e muda com divisórias.
- _Criar uma cota temporária para medir_: usa um dado declarado como calculadora.

**Posições pendentes (G4)**. Lista calculada só do projeto: pontas da parede, pontas de paredes e de limites virtuais apoiadas nela, e a posição das aberturas contada a partir dessas pontas. Cada item traz valor, origem e
`sharedWith`, a outra parede, quando é ponta compartilhada.

**Lista desatualizada (D-13)**: a confirmação leva cada item com o **valor que foi mostrado**. A alteração compara com o projeto atual, por igualdade exata, e recusa tudo se algum diferir ou já não estiver pendente. Não depende
de relógio, contador ou histórico. Uma mudança feita em outra aba é detectada na gravação (R-11).

**Origem**: as duas pontas da parede deslocada recebem `user`. O que acompanha recebe `derived`, que o formato já aceita em medidas.

## R-04 — Histórico e memória (D-02, D-15)

**Decisão**: **cópias do estado**. Cada passo guarda o projeto e a aparência anteriores e uma descrição em texto. Desfazer troca o estado inteiro, e por isso origem, confirmação e tudo o que acompanha voltam juntos, sem
operação inversa.

| Projeto   | Texto JSON | 100 cópias inteiras na memória |
| --------- | ---------- | ------------------------------ |
| Fixture F | 7 mil      | 0,9 MB                         |
| No limite | 142 mil    | 20,4 MB                        |

**Teto**: 100 passos **ou** 16.777.216 caracteres, o que vier antes. O custo de um passo é o tamanho em JSON do projeto e da aparência, e um conteúdo que é o mesmo objeto do passo vizinho conta uma vez. É determinístico e testável, ao
contrário da memória real, e fica em cerca de 24 MB pela medição acima. Na Fixture F cabem os 100 passos. No projeto no limite, com muitas cores, podem caber menos. O passo mais recente sempre cabe.

O histórico não guarda análise nem cena: ao desfazer, são refeitas.

**Alternativas**: _comandos com inversa_ exigem uma inversa certa por operação, e o deslocamento muda muitas medidas e confirmações. _Só o que mudou_ economiza memória que não falta. _Biblioteca_ seria dependência sem ganho.

## R-05 — Aparência (D-03)

**Decisão**: duas listas, fora do projeto geométrico: cor por `{ wallId, side, roomId }`, com `roomId: null` para o lado externo, e cor por `{ roomId }` para o piso. Só o que foi escolhido aparece. Cores em `#rrggbb` minúsculo.

- **Por que é estável**: o par parede e lado de cada ambiente é exatamente o que o ambiente cita em `walls`, e o FR-054 não deixa isso mudar. Na Fixture F, 20 citados e 20 trechos.
- **Validação**: cada referência precisa existir no projeto, e o lado externo precisa dar para fora. Repetição ou referência inexistente reprova o conjunto.
- **Inversão de parede**: `reverseWall` troca os lados, e uma função do editor troca os lados da aparência junto.

**Alternativas**: _cor no schema do projeto_ foi proibida pelo P-03. _Só parede e ambiente_ confunde os dois lados de uma divisória. _Posição do trecho_ muda com a geometria.

## R-06 — Cena e câmera (D-04)

**Decisão**: refazer a cena **inteira** a cada alteração geométrica, e nada nas demais.

| Alteração                      | Valida e analisa | Refaz a cena | Atualiza                |
| ------------------------------ | ---------------- | ------------ | ----------------------- |
| Altura, espessura, vão, parede | Sim              | Sim          | Tudo                    |
| Nome, cota, confirmação        | Sim              | Não          | Nomes, painel, avisos   |
| Cor                            | Só a aparência   | Não          | Cores do trecho         |
| Seleção, câmera, digitação     | Não              | Não          | Destaque, câmera, campo |

Refazer a Fixture F custa cerca de 2 ms de contas, e o projeto no limite, cerca de 70 ms. Atualização parcial não se justifica (FR-083 e Princípio I).

**Câmera estável**

1. **Origem fixa**: `buildHouseScene` ganha a origem como argumento opcional. A casa aberta mantém a primeira origem, e mover uma parede externa não desloca a cena (L-12).
2. **Chaves separadas**: hoje uma só chave recria modelo e câmera. O modelo passa a ter a chave da cena, para o R3F liberar as geometrias antigas, e a câmera, a da **casa aberta**. Abrir, importar ou restaurar troca as duas.
3. **Limites novos sem mover**: hoje uma caixa diferente reposiciona a câmera. Ela passa a só recalcular alcance e limites. "Restaurar câmera" calcula o enquadramento na hora.
4. **Paredes ocultas**: o conjunto anterior fica fora do modelo, para uma parede não piscar a cada edição.

**Visão interna**: o ponto de observação depende do polígono e mudaria a cada edição. A câmera fica onde está se ainda tiver 300 mm de folga. Se uma parede chegar mais perto, vai ao ponto novo do mesmo ambiente, com aviso. Se não houver
ponto, vale o EC-32. O caso do meio é a exceção aprovada com o plano (EC-72).

**Conferência antes de aceitar (FR-085)**: o módulo que gera a cena não precisa de WebGL. O editor o carrega sob demanda, gera a cena do candidato e só então confirma. Vale também sem suporte a 3D.

**Exceção à ADR-0002**: sem WebGL, o código 3D continua sem ser baixado, mas esse módulo é, com a parte do `three` que triangula pisos, e só na primeira alteração geométrica. Sem isso, a pessoa poderia salvar uma casa que não aparece em outro aparelho. O tamanho baixado é medido na 004.1.

## R-07 — Ponteiro (D-06)

**Conferido no código instalado**: o `Raycaster` do Three.js só olha `layers`, e **não** `visible`. Um clique acertaria paredes ocultas.

**Decisão**

- Um só componente na cena ouve o ponteiro e lança um raio contra os objetos **visíveis**, checando também os pais. O triângulo atingido leva à origem pela tabela de trechos.
- **Clique**: um ponteiro, botão principal, até 5 px de movimento (10 px no toque) entre apertar e soltar. Mais que isso é câmera.
- **Passagem do ponteiro**: só mouse ou caneta, sem botão apertado, no máximo um raio por quadro. Fica na cena, fora do estado da interface (FR-122).

| Trecho atingido                                       | Seleciona                                  |
| ----------------------------------------------------- | ------------------------------------------ |
| `face`                                                | O lado, no trecho daquele ambiente ou fora |
| `top`, `bottom`, `free-end`, `contact`, `footprint`   | A parede                                   |
| `jamb`, `head`, `sill`, `frame`, `glass`, `threshold` | A abertura                                 |
| Marca de vão na vista superior                        | A abertura                                 |
| `floor`                                               | O ambiente                                 |
| Nada                                                  | Cancela                                    |

**Alternativa**: eventos do R3F por objeto lançam raios a cada movimento, também contra objetos ocultos.

## R-08 — Destaque (D-07)

**Decisão**: um objeto à parte, criado só para o elemento, com os triângulos que a cena já tem: preenchimento leve e **contorno duplo**, escuro por fora e claro por dentro. As duas cores têm 15,1:1 entre si, e por isso uma delas aparece sobre qualquer tinta.
Passagem do ponteiro: só um contorno fino. A linha grossa vem do Drei, já instalado. Parede oculta: o contorno vai na marca no chão. Nada do modelo muda.

**Alternativas**: _trocar a cor do trecho_ confunde com a pintura e depende de cor. _Pós-processamento_ custa um desenho inteiro a mais.

## R-09 — Descrições (D-05)

Funções puras no app, a partir do projeto e da análise. Nomes são texto livre, e por isso o texto **evita artigos** que dependam de gênero.

| Elemento       | Texto                                                        |
| -------------- | ------------------------------------------------------------ |
| Parede interna | "Parede entre Sala de estar / Cozinha e Quarto / Lavanderia" |
| Parede externa | "Parede externa (Sala de estar, Quarto)"                     |
| Divisória      | "Divisória em Sala de estar"                                 |
| Lado           | O nome da parede + "lado: Quarto" ou "lado de fora"          |
| Abertura       | "Porta entre Sala de estar e Quarto", "Janela em Cozinha"    |
| Deslocamento   | "Para o lado: Quarto / Lavanderia" ou "Para fora"            |

Empates recebem primeiro a posição na vista superior ("em cima", "à direita") e, se preciso, um número, na ordem dos identificadores. Ambientes com o mesmo nome recebem número.

**Posição de abertura (FR-064, G5)**: "distância até o canto com [parede]", medida na face, do lado do início da abertura. É o mesmo ponto que fica parado na largura.

## R-10 — Cores (D-09)

Doze cores para paredes e pisos, com nome e código. Contraste com o topo `#41645c`, que desenha a planta:

| Cor    | Código    | Topo | Cor        | Código    | Topo | Cor           | Código    | Topo |
| ------ | --------- | ---- | ---------- | --------- | ---- | ------------- | --------- | ---- |
| Branco | `#ffffff` | 6,6  | Pêssego    | `#f2cdb4` | 4,4  | Verde-água    | `#bfe0d8` | 4,6  |
| Gelo   | `#eef0ec` | 5,7  | Rosa claro | `#eecaca` | 4,3  | Verde-sálvia  | `#bccdb9` | 3,9  |
| Areia  | `#e6dccb` | 4,8  | Lilás      | `#d8cfe6` | 4,4  | Cinza claro   | `#cfd3d0` | 4,3  |
| Palha  | `#f0e3b8` | 5,1  | Azul claro | `#c3d9e8` | 4,5  | Madeira clara | `#dcbf9c` | 3,7  |

Todas passam de 3:1. Cor própria: campo nativo de cor e um campo de texto com o código. O arraste mostra a prévia só na cena, e o fim dele é uma alteração (EC-41). Uma cor própria pode ter pouco contraste, e isso é aceito (EC-39). A
verificação de design exigida pelo projeto pode ajustar tons, mantendo os 3:1.

## R-11 — Gravação local (D-11)

**Decisão**: IndexedDB, com a API nativa, sem biblioteca. Um banco, um depósito, um registro: `{ revision, text }`, em que `text` é **o mesmo texto do arquivo exportado**. Há um só formato e um só caminho de leitura.

| Necessidade         | Como                                                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Atômico (FR-134)    | Uma transação. Só conta como salvo no evento `complete`, com durabilidade `strict`                                                                                        |
| Duas abas (FR-138)  | Na mesma transação, lê `revision` e compara com a última conhecida. Se diferir, ou se o registro sumiu, não grava e avisa                                                 |
| Sequência rápida    | Uma gravação por vez. Enquanto ela corre, só o estado mais novo espera                                                                                                    |
| Ler (FR-132)        | O mesmo `readHouse` da importação                                                                                                                                         |
| Danificado (FR-133) | Nada é apagado. A pessoa escolhe: baixar os dados guardados, apagar e começar com o exemplo original, ou continuar com a gravação desligada, que nenhuma alteração religa |
| Apagar (FR-137)     | Remove o registro, limpa o histórico, volta ao exemplo original e não grava até a próxima alteração                                                                       |

**Alternativas**: _`localStorage`_ bloqueia a página, tem cerca de 5 MB e não tem transação. _Biblioteca para IndexedDB_ pouparia poucas linhas em um uso de três operações. _Pedir armazenamento persistente_ pode abrir um pedido de permissão, e nenhum texto
promete recuperação.

## R-12 — Arquivo, importação e restauração (D-11)

Formato em [house-file.md](contracts/house-file.md): um envelope com marca e versão próprias, o projeto da SPEC-002 sem mudança e a aparência.

Ordem da leitura: bytes do arquivo → caracteres → JSON → marca e versão → projeto, por `validateProject` → aparência → referências. A primeira falha para tudo.

**Troca da casa** (importar e restaurar): validar → gerar a cena → confirmar, com sugestão de exportar → gravar → trocar e limpar o histórico. Se só a gravação falhar, a casa atual fica, e uma segunda confirmação permite seguir sem salvar (FR-145). Nesse caso o registro
antigo não é tocado, e a próxima gravação que funcionar o substitui (EC-71).

**Exportar**: um arquivo gerado no navegador. O nome é fixo, com data, hora e minuto locais, e não leva dado do projeto (SEC-008). A hora é lida no app: `packages/editor` continua sem relógio.

## R-13 — Desempenho (D-10)

Contas em Node, mediana em ms. No navegador, a SPEC-003 mediu valores maiores.

| Projeto              | Validar | Analisar | Gerar a cena | Uma edição geométrica |
| -------------------- | ------- | -------- | ------------ | --------------------- |
| Fixture F            | 0,4     | 0,3      | 1,1          | cerca de 2            |
| No limite            | 25      | 25       | 18           | cerca de 68           |
| Grade, 1.000 junções | 200     | 207      | 45           | cerca de 450          |

**Metas a conferir na primeira etapa com edição, no método da SPEC-003**. Não são promessa:

| Medida, percentil 95, build de produção                 | Fixture F                               | Projeto no limite | Grade         |
| ------------------------------------------------------- | --------------------------------------- | ----------------- | ------------- |
| Aplicar alteração geométrica, até o desenho             | 100 ms                                  | 250 ms            | Só registrada |
| Desfazer alteração geométrica, até o desenho            | 100 ms                                  | 250 ms            | Só registrada |
| Selecionar ou pintar, até o desenho                     | 50 ms                                   | 100 ms            | Só registrada |
| Bloqueio da página ao salvar                            | 10 ms                                   | 50 ms             | Só registrada |
| Abrir `/visualizacao` até o primeiro desenho (SPEC-003) | Até 15 ms acima da `main`, medida junto | 1 s               | —             |

As duas primeiras colunas ficam dentro dos tetos da spec (SC-011 e SC-012).

- **Uma validação por edição**: `openProject` validaria de novo um candidato já validado. O renderer ganha uma função que classifica um projeto já validado e analisado.
- **Abertura sem folga** (495 ms hoje): a leitura do navegador ocorre em paralelo ao download do código 3D, e o código de edição fica fora do primeiro pacote quando possível. É medida já na 004.1. Em 2026-12-14 a mediana foi de 497,7 a 502,8 ms, e **o responsável aceitou 510 ms por enquanto**, com revisão se a abertura parecer lenta. Na 004.3, a variação entre rodadas se mostrou maior que a folga, e a própria `main` passou de 510 ms. No mesmo dia **o responsável trocou o critério**: a mediana da versão nova fica no máximo 15 ms acima da `main`, medida junto em rodadas intercaladas. Acima disso, volta ao responsável.
- **Sem Web Workers**: no projeto no limite, a conta cabe na meta. A grade continua como limitação aceita, agora a cada edição. Reavaliar só com medição, por decisão do responsável.

## R-14 — Mensagens (D-12)

O app traduz o motivo do deslocamento e os códigos do Geometry Core com seus detalhes. Tabela em [ui-editor.md](contracts/ui-editor.md#motivos-de-recusa). Com vários problemas, vem primeiro o do elemento editado, depois o de aberturas, depois o de paredes, e por fim o de ambientes. Um
código sem tradução usa a mensagem fixa do pacote, sem identificador. O diagnóstico completo volta no resultado da função, para testes, e não vai ao console.

## R-15 — Estado do editor (D-08)

**Decisão**: uma store Zustand por Provider, como a do diagnóstico. Ela é lida por painel, lista, barra, avisos e cena, que precisam atualizar em separado. `view-state.ts` continua como está, dentro dela.

| Na store                                                                                                 | Fora da store                                                             |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Casa, análise e cena atuais · histórico · seleção · visualização · valor pendente · situação da gravação | Câmera, paredes ocultas, elemento sob o ponteiro e prévia de cor: na cena |

Regra de negócio nenhuma fica na store: ela chama `@repo/editor`. `HouseViewer` continua existindo sem edição, para a página de verificação.

**Alternativa**: `useReducer` e contexto atualizariam tudo a cada mudança.

## R-16 — Análise de ameaças (SEC-009)

**Ativos**: a planta da casa, a integridade do projeto e a disponibilidade da página. **Fronteiras novas**: campo digitado, dado do IndexedDB e arquivo importado.

| #    | Ameaça                                                   | Controle                                                                                                                | Risco residual                                                      |
| ---- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| T-01 | Número malicioso ou ambíguo em um campo                  | Leitura própria e fechada, sem `eval` nem `Number` sobre texto livre. Faixa do Geometry Core antes do candidato         | —                                                                   |
| T-02 | Nome com marcação, ou texto que engana                   | Só texto do React, em todas as regiões. Até 100 caracteres. Vale para o nome do projeto e para o nome do arquivo aberto | Um nome pode imitar uma mensagem. Aparece sempre como nome          |
| T-03 | Cor que injeta estilo                                    | Só `#rrggbb`, por expressão fechada                                                                                     | —                                                                   |
| T-04 | Arquivo enorme, aninhado ou com itens demais             | 4 MiB antes de ler, 2.097.152 caracteres antes de interpretar, barreiras da SPEC-002, 5.000 cores, uma leitura por vez  | Um arquivo válido no pior caso bloqueia a página por cerca de 0,5 s |
| T-05 | Arquivo com tipo ou extensão falsa                       | Nome e tipo são ignorados. Valem a marca, a versão e a validação                                                        | —                                                                   |
| T-06 | `__proto__`, campo a mais ou referência inexistente      | Schemas estritos e conferência de referências. Nada é descartado em silêncio                                            | Chave repetida no JSON vale pela última (SPEC-002)                  |
| T-07 | Importação que apaga a casa da pessoa                    | Validar, confirmar e gravar antes de trocar. Sugestão de exportar                                                       | Quem confirma sem exportar perde a casa anterior                    |
| T-08 | Dado gravado adulterado por outro código da mesma origem | O mesmo leitor da importação. Sem confiança na marca                                                                    | Uma adulteração que gere uma casa válida não é detectada            |
| T-09 | Outra pessoa no mesmo computador lê a planta             | Aviso de onde os dados ficam e ação de apagar                                                                           | O dado não é cifrado. Quem usa o perfil do navegador o lê           |
| T-10 | Arquivo exportado vazar                                  | Aviso ao exportar. Nome do arquivo sem dado da casa                                                                     | Fora do controle do produto                                         |
| T-11 | Duas abas se sobrescreverem                              | Revisão conferida na mesma transação                                                                                    | A pessoa pode escolher sobrescrever                                 |
| T-12 | Memória ou GPU sem limite                                | Teto do histórico, recursos liberados a cada cena, uma gravação por vez                                                 | Dispositivo fraco pode ficar lento                                  |
| T-13 | Vazamento por rede, console ou endereço                  | Sem rede. E2E reprova outra origem e erro no console. Nada da casa na URL                                               | —                                                                   |
| T-14 | Casa editada parecer confirmada ou segura para obra      | FR-016, FR-070, FR-103, FR-104, FR-108 e textos. Aviso geral de conferir antes de contratar                             | Uma captura só da cena perde o aviso                                |
| T-15 | CSP enfraquecida por download ou seletor de cor          | Recursos nativos, sem exceção nova. Conferir em cada navegador                                                          | —                                                                   |

Referências: ASVS (validação, proteção de dados e arquivos) e Cheat Sheets de validação de entrada, upload e armazenamento no navegador, nas versões vigentes na implementação.

## R-17 — Como provar

| O que                       | Como                                                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Resultados de cada operação | Valores de [fixtures.md](contracts/fixtures.md), feitos à mão, sem navegador                                           |
| Deslocamentos quaisquer     | Propriedades com plantas geradas e semente fixa: ligações iguais, identidades iguais, ida e volta devolve a geometria  |
| Intenção                    | Os quatro casos do SC-019, e um teste que desliga a regra e mostra que a validação sozinha os aceita                   |
| Sequências e histórico      | Alterações geradas, dentro e além da capacidade, em testes separados                                                   |
| Confirmação de posição      | Os dois casos do SC-024, com gravação e leitura no meio                                                                |
| Leitura de arquivo          | Cada limite no máximo e logo além. Entradas hostis. Ida e volta idêntica                                               |
| Gravação                    | A fila e os conflitos com um armazenamento falso, em Vitest. O IndexedDB real só no Playwright, com falhas e duas abas |
| Sem reconstrução            | Contador de gerações de cena e sonda de buffers da SPEC-003                                                            |
| Câmera parada               | Posição antes e depois, nos três modos                                                                                 |
| Aparência e destaque        | Capturas em GPU e as três ferramentas de design do projeto                                                             |

## R-18 — Dependências

Nenhuma nova no repositório. `packages/editor` usa `zod`, `fast-check` e Vitest, nas versões atuais. A configuração `jitless` do Zod já é feita ao carregar a validação do Geometry Core, e o pacote a repete para não depender da ordem dos imports.

## R-19 — Prévia do deslocamento (D-16)

**Decisão**: a prévia é `proposeEdit` sem registrar o resultado, mais `clearancesOf` antes e depois. Não há segunda regra nem acréscimo ao Geometry Core além de G3.

- **Quando**: 500 ms depois da última tecla ou ao sair do campo, com valor e lado válidos. Uma vez por combinação de projeto, parede, lado e valor em milímetros. O projeto é comparado pela própria referência, que muda a cada alteração.
- **Aplicar**: aproveita o resultado da mesma combinação. Clicar em "Aplicar" tira o foco do campo e dispara o cálculo, e por isso o aproveitamento evita fazê-lo duas vezes.
- **Modo lento**: a conta é síncrona. Se a última do projeto passou de 100 ms, a pausa deixa de dispará-la, para não parar a página no meio da digitação. O primeiro cálculo e a saída do campo continuam podendo parar, por até cerca de 0,5 s na grade. É mitigação, e não
  solução, e os dois casos são medidos.
- **Resultado atrasado**: com conta síncrona, só o temporizador pode ficar obsoleto, e ele é cancelado a cada mudança. A combinação é conferida antes de mostrar, o que também serviria a uma conta assíncrona.
- **Cena**: a prévia não gera a cena. Um projeto recusado só por ela (FR-085) aparece como recusa ao aplicar. Os limites do Geometry Core tornam o caso improvável, e ele é a única exceção, prevista no FR-106.

**Alternativas**: _botão "Ver resultado"_ é previsível, mas acrescenta um passo. _Calcular a cada tecla_ foi proibido. _Web Worker_ exigiria medição que o justificasse.

**Metas a conferir na 004.4**: prévia na saída do campo e aplicar, com e sem resultado aproveitado, nas metas de aplicar da R-13: 100 ms na Fixture F e 250 ms no limite, p95. A primeira prévia do projeto e a grade são só registradas.

## R-20 — Vocabulário da tela

**Decisão**: um só módulo de textos traduz situação e origem, usado pelo painel, pelos avisos, pela lista e por `/verificacao`. Os dados e o Geometry Core não mudam. Um teste percorre a tela em cada estado e reprova as palavras proibidas do contrato.

**Motivo**: "confirmada" soa como garantia de medição, e as medidas da casa de exemplo já vêm confirmadas e com origem `user` sem que ninguém as tenha digitado.

**Efeito nos testes anteriores**: os textos da SPEC-003 mudam em `measurement-notices`, `measurement-panel` e `house-summary`, com o registro do FR-154.
