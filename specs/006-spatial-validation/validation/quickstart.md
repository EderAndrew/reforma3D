# Quickstart da SPEC-006 (T105)

Conferência de 2026-12-26 do [quickstart.md](../quickstart.md), no Google Chrome com janela e placa de vídeo real (ANGLE Metal, Apple M4), contra o build de produção.

**Método**: cada passo da tabela da tela tem um teste de ponta a ponta. Os 12 arquivos `spatial-*.spec.ts` das telas rodaram nesse Chrome, e não no desenho por software da CI: **48 de 48** passaram. Imagens de quatro estados foram olhadas à parte. Os passos foram dados pelo Playwright, e não à mão por uma pessoa.

| #   | Passo                                          | Prova                                                                                    | Resultado |
| --- | ---------------------------------------------- | ---------------------------------------------------------------------------------------- | --------- |
| 1   | Casa sem móveis                                | `spatial-lifecycle`, e imagem: "Nada a conferir: a casa ainda não tem móveis."           | Aprovado  |
| 2   | Dois sofás no mesmo lugar                      | `spatial-results`, `spatial-freedom`                                                     | Aprovado  |
| 3   | Afastar e desfazer, com um anúncio por mudança | `spatial-lifecycle`                                                                      | Aprovado  |
| 4   | Cadeira sob a mesa                             | `spatial-highlight`, e imagem: "Em parte no espaço de Cadeira, sem partes que se cruzam" | Aprovado  |
| 5   | Televisão e rack                               | `spatial-highlight`, `spatial-height`                                                    | Aprovado  |
| 6   | Móvel na parede, com ela oculta                | `spatial-walls`                                                                          | Aprovado  |
| 7   | Cômoda na porta do quarto                      | `spatial-openings`                                                                       | Aprovado  |
| 8   | Sofá para fora                                 | `spatial-bounds`                                                                         | Aprovado  |
| 9   | Abrir um resultado                             | `spatial-highlight`, e imagem do traço                                                   | Aprovado  |
| 10  | Arrastar e apertar Esc                         | `spatial-lifecycle`                                                                      | Aprovado  |
| 11  | 0,60 m em frente a portas                      | `spatial-doors`                                                                          | Aprovado  |
| 12  | "Espaço em volta"                              | `spatial-distances`, e imagem com as quatro distâncias                                   | Aprovado  |
| 13  | Teclado e 360 px                               | `spatial-results`, e imagem: sem rolagem lateral                                         | Aprovado  |
| 14  | Gravação da versão 1                           | `spatial-storage`                                                                        | Aprovado  |

A parte automática do quickstart está em [stage-5.md](stage-5.md), e a de desempenho, em [performance.md](performance.md).

## Pendências do V-06

Nada abaixo foi verificado nesta spec:

- Teclado no Firefox e no Safari reais.
- Microsoft Edge.
- Toque em um aparelho. Os 360 px foram conferidos por emulação.
- Leitor de tela. Nomes, papéis e anúncios têm teste, mas ninguém os ouviu.
- Sessão com uma pessoa de fora (T104, [session.md](session.md)).
