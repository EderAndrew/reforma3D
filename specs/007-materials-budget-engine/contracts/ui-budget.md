# Contract: orçamento em `/visualizacao`

Português comum (NFR-007). Nomes dados pela pessoa vêm entre aspas, com o tipo do item (SEC-008). Só componentes e tokens do [design system](../../../docs/design-system.md). Textos finais em P-22 da [spec](../spec.md).

## Alternância

- No topo da coluna da direita, fixa: "Casa" e "Orçamento", um grupo de escolha (`RadioGroup`), como os modos da cena. Em uma ou duas colunas, no começo do painel.
- **"Casa"** é o painel de hoje, sem mudança de ordem. **"Orçamento"** troca o conteúdo dele. O resumo da conferência continua acima, nas duas.
- Trocar não muda seleção, câmera nem histórico, e não é gravado. Valor digitado e não aplicado: a pergunta que já existe.
- Escolher algo na cena leva a "Casa": a seleção é a nova, a câmera não se move e a cena não é refeita. Com valor não salvo no formulário, a pergunta vem antes, e cancelar mantém "Orçamento" e a seleção anterior.
- **Foco**: trocar pelo grupo de escolha mantém o foco nele. Se a troca veio da cena e o foco estava no painel que saiu, ele vai para o título do elemento.
- "Selecionar na casa", dentro da explicação, mantém "Orçamento".
- "Adicionar objeto" leva a "Casa", onde o catálogo abre.

## Painel "Orçamento"

Ordem, com um título por seção:

1. **Total**: "Total conhecido: R$ 3.475,00" e, na mesma região, "3 itens ainda não entram na soma" ou "Todos os itens da lista têm preço. Serviços e itens não cadastrados não estão incluídos."
2. **Aviso de estimativa**, sempre aberto (P-22).
3. **O que falta**: um botão por pendência, que leva ao campo. Depois, à parte, "Preços a conferir".
4. **Lista de compras**: materiais e objetos, com quantidade, preço, custo, lugares e o que falta. "Como foi calculado" abre no lugar.
5. **Por categoria** e **Por ambiente**: tabelas com cabeçalhos associados. Junto da segunda: "A compra é uma só. O valor de cada ambiente é uma divisão pelo consumo."
6. **Materiais**: lista com "Editar" e "Remover", e "Cadastrar material".
7. **O que não está incluído**: tetos, soleiras, molduras, serviços e "12 superfícies sem material".

| Situação               | Texto                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------ |
| Carregando o código    | "Abrindo o orçamento…"                                                                                 |
| Vazio                  | "Nada no orçamento ainda" e como começar                                                               |
| Nenhum custo conhecido | "Nenhum custo conhecido", com as pendências. Nunca "R$ 0,00"                                           |
| Arraste em andamento   | "Você está mudando a posição de um objeto. Estes números são de antes da mudança."                     |
| Indisponível           | "Não foi possível calcular o orçamento. Sua casa e seus dados não foram alterados." e "Tentar de novo" |
| Base zero              | "Nada a cobrir"                                                                                        |

Enquanto um tipo de material não tem tela, "O que não está incluído" o cita: até o PR 4, pisos; até o PR 5, móveis e objetos; até o PR 6, revestimentos, rodapés, argamassa e rejunte.

Até o PR 5, numa casa com móveis, a frase junto do total também diz: "Os preços dos móveis ainda não entram nesta conta."

## Formulário de material

- Tipo (só na criação), nome e os campos do tipo, vazios, cada um com a unidade no rótulo: "Rendimento (m²)", "Conteúdo da lata (L)", "Margem (%)", "Preço da lata (R$)".
- Ajuda curta no campo que confunde: preço de piso ("O preço da caixa inteira. Se a loja mostra o preço por m², multiplique pelos m² da caixa") e margem ("É sua escolha. Escreva 0 para não usar margem").
- "Salvar" vale para o formulário inteiro, em um passo. Erro junto do campo, com o texto mantido e o foco no primeiro. Campo vazio é aceito, e o formulário diz o que ele deixa sem calcular.
- Material em uso: "Usado em 5 lugares. A mudança vale para todos."
- Remover em uso: janela de confirmação com as quantidades (P-17). Sem uso, remove direto, e desfazer devolve.
- Homônimos ganham o número da identidade: "Branco" (tinta 2).

## No elemento selecionado, em "Casa"

| Elemento       | Seção "Materiais" ou "Preço"                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| Lado de parede | Tinta e revestimento aplicados: escolher, trocar, retirar. Revestimento: "Parede inteira" ou "Só uma parte (m²)" |
| Ambiente       | Piso e rodapé. "Aplicar tinta em todas as paredes deste ambiente"                                                |
| Objeto         | Preço, "Retirar preço", "Não vou comprar", e "Confira o preço" com "O preço continua certo"                      |

- A escolha é um `<select>` com os materiais do tipo e "Cadastrar material", que abre o formulário e volta com ele aplicado, em dois passos do histórico.
- Junto da tinta: "A cor da cena não muda com o material."
- Trocar diz o que saiu: "Tinta "Branca" trocada por "Areia"".

## Anúncios (NFR-014)

- A operação usa o anúncio que já existe: "Preço informado: Sofá, R$ 2.500,00". Duplicar com preço acrescenta "com o mesmo preço".
- O orçamento tem região própria: 1 s depois da última alteração, um só texto, e só se o total ou as pendências mudaram: "Total conhecido: R$ 475,00. 1 item ainda não entra na soma."
- Se uma edição da casa retirou uma aplicação (FR-028), o anúncio da edição acrescenta: "1 aplicação de material saiu, porque a parede não existe mais."
- Só fala com algum material aplicado ou preço informado, ou com "Orçamento" aberto (A-05). A primeira conta de uma casa não é anunciada.
- Ao abrir "Orçamento", total e pendências já são os atuais, no começo do painel.
- **Erro de uma operação financeira pedida pela pessoa é sempre anunciado** e ligado ao campo, com o orçamento aberto ou não.

## Casa grande demais

Textos e regra em [limits.md](limits.md). A recusa aparece junto do campo e é anunciada. Junto de "Não foi possível salvar", a tela diz a causa e o que fazer.

## Exportar

O aviso passa a dizer que o arquivo contém também os materiais e os preços (SEC-009).
