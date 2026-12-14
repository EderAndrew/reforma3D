# Roteiro da sessão de 15 minutos (T065, V21, FR-163, SC-031)

**Status**: sessão feita em 2026-12-14. O registro está em [stage-2.md](stage-2.md).

A sessão testa o editor, e não a pessoa. Ela mostra se alguém sem formação técnica consegue, **sem ajuda**, mudar uma medida e voltar atrás. Não substitui o SC-014.

## Antes

**Quem chamar**: uma pessoa sem formação em arquitetura, engenharia ou desenho, que nunca viu o Reforma3D nem participou dele. De preferência, alguém que pensa em reformar.

**O que preparar**

1. Os PRs #21, #22 e #23 integrados, e a `main` atualizada.
2. No computador da sessão, `pnpm install`, `pnpm build` e `pnpm start`, com o Node.js 26.
3. Chrome em janela cheia, com mouse, em `http://localhost:3000/visualizacao`. Nada selecionado. Não mostre `/verificacao`.
4. Este roteiro e um relógio do lado de quem conduz, fora da vista da pessoa: a ficha tem as respostas.
5. Recarregar a página logo antes de começar. Isso apaga qualquer mudança de ensaio.

**Privacidade**: não anote nome, contato nem dados da casa da pessoa. Não grave tela nem voz. Só vão para o projeto as ações e as frases sobre o editor.

## Regras de quem conduz

- Leia as tarefas como estão escritas. Elas evitam de propósito as palavras da tela, como "largura", "aplicar" e "desfazer".
- Não aponte, não confirme e não corrija. Silêncio é normal.
- Se a pessoa perguntar, responda só: "O que você faria se estivesse sozinha?" ou "Pode tentar do jeito que achar melhor."
- Se ela ficar quieta, peça: "Vá dizendo em voz alta o que está pensando."
- Se ela não avançar por 2 minutos, ou se quiser parar, marque **não**, mostre como se faz e siga. A tarefa seguinte depende da anterior.
- Qualquer dica transforma o critério em **não**, mesmo que ela termine depois.

## Durante

### Abertura (1 min)

> Obrigado por ajudar. Este é um programa para planejar reformas, ainda em construção. Quero ver onde ele é confuso, e não testar você: se algo não der certo, o problema é do programa. Vou pedir algumas coisas e não vou poder ajudar. Vá falando o que pensa. Nada que você fizer estraga alguma coisa, e pode parar quando quiser.

### Primeiro olhar (2 min)

> Sem clicar em nada: que casa é esta? Conte o que você vê, quais são os cômodos, se algum é ligado ao outro sem parede, e por onde se entra.

Aproveita a pessoa para o SC-026 da SPEC-003, ainda pendente. Não conta para o resultado desta sessão. Se a resposta passar de 2 minutos, siga.

### Tarefa 1: achar a porta (2 min)

> Imagine que você quer mexer na porta que fica entre a sala de estar e o quarto. Mostre essa porta ao programa.

### Tarefa 2: mudar a medida (3 min)

> Essa porta é estreita para passar uma cama. Faça com que ela fique com 90 centímetros.

Não diga que a tela usa metros. Se ela digitar 90 e ler a recusa, é parte do teste.

### Tarefa 3: explicar (3 min)

Só depois da mudança feita: o botão "Marcar como revisada" aparece nesse momento. Não peça para clicar nele.

> Olhe a parte da tela sobre essa porta. O que você acha que acontece se usar "Marcar como revisada"?

Depois da resposta:

> E qual é a diferença entre isso e o que você fez para mudar a porta?

### Tarefa 4: voltar atrás (2 min)

> Você mudou de ideia sobre a porta. Faça o programa voltar atrás, até ela ficar como estava no começo.

Se a pessoa clicou em "Marcar como revisada", são dois passos: o primeiro "Desfazer" só retira a revisão. Não avise. Anote se ela percebeu que faltava mais um.

Se ela digitar 0,80 no campo, pergunte uma vez: "Haveria outro jeito?" Essa pergunta não conta como dica.

### Fechamento (2 min)

> O que foi mais confuso? Teve algum momento em que você não soube se tinha dado certo? O que você esperava encontrar e não encontrou?

## Como decidir cada critério

| Critério do SC-031      | Sim                                                                                                                               | Não                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 1. Selecionou a porta   | O painel mostra "Porta entre Sala de estar e Quarto", pela cena ou pela lista                                                     | Precisou de dica, ou ficou em outra porta                                        |
| 2. Mudou a largura      | O campo Largura mostra 0,90, já aplicado                                                                                          | Digitou e não aplicou, mudou a altura ou a posição, ou precisou de dica          |
| 3. Explicou a diferença | Com palavras próprias: **aplicar muda a casa**, e **marcar como revisada só registra que a medida foi conferida, sem mudar nada** | Acha que marcar salva, confirma ou envia a mudança, ou que sem isso ela não vale |
| 4. Desfez               | Usou "Desfazer" ou o atalho do teclado, e a porta voltou a 0,80                                                                   | Só redigitou o valor, recarregou a página ou precisou de dica                    |

**Resultado**: aprovada só com os quatro em "sim". Um "não" leva a rever o fluxo e, quando possível, repetir com **outra** pessoa. Uma resposta em dúvida no critério 3 é "não", com a frase anotada.

## Ficha

Data: \_\_\_\_ · Navegador e tela: \_\_\_\_ · Commit: \_\_\_\_ · Costuma usar computador? \_\_\_\_

| Critério                | Sim ou não | Tempo | Por onde foi, e o que disse |
| ----------------------- | ---------- | ----- | --------------------------- |
| 1. Selecionou a porta   |            |       |                             |
| 2. Mudou a largura      |            |       |                             |
| 3. Explicou a diferença |            |       |                             |
| 4. Desfez               |            |       |                             |

Marque o que acontecer:

- [ ] Não percebeu a lista "Elementos da casa"
- [ ] Digitou 90 ou 90 cm em vez de 0,90
- [ ] Não viu o botão "Aplicar", ou não soube que a mudança já valia
- [ ] Apareceu o aviso de valor não aplicado, e ela não entendeu as opções
- [ ] Estranhou qual lado da porta se moveu
- [ ] Achou que a mudança ficaria salva depois de fechar a página
- [ ] Não encontrou "Desfazer" na barra do alto

Outros obstáculos: \_\_\_\_

**Primeiro olhar (SC-026 da SPEC-003)**, sem ajuda:

- [ ] Sala de estar
- [ ] Cozinha
- [ ] Quarto
- [ ] Banheiro
- [ ] Lavanderia
- [ ] Sala e cozinha integradas
- [ ] Porta de entrada, na sala de estar

## Depois

Passe a ficha para `stage-2.md`, com os quatro critérios e os obstáculos, e só então marque a T065. Se o primeiro olhar tiver os sete itens, registre também o SC-026 na SPEC-003. Sem participante, a pendência fica escrita no `stage-2.md`, sem declarar sucesso, e o PR 3 pode seguir.
