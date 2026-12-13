# Navegadores (T097, FR-140, SC-027, V12)

Conferido em 2026-12-13, em um MacBook Air com Apple M4 e macOS 27.2.1, no build de produção e com GPU. Só a versão indicada de cada navegador foi usada, e não as duas últimas.

| Navegador | Versão        | Resultado                                            |
| --------- | ------------- | ---------------------------------------------------- |
| Chrome    | 157.0.8103.51 | **Verificado**: 96 de 96 conferências                |
| Firefox   | 162.0         | **Verificado**: 96 de 96 conferências                |
| Safari    | 27.2          | **Verificado**: 96 de 96 conferências                |
| Edge      | —             | **Não verificado**: não está instalado nesta máquina |

## Método

[browser-check/](browser-check/) abre a própria `/visualizacao`, com a CSP de produção, em um navegador comum e sem automação. Um servidor local repassa a página e acrescenta um roteiro com o nonce da resposta. O roteiro aciona os controles e compara **todos os pixels** da cena.

| Conferência                          | O que precisa acontecer                                                  |
| ------------------------------------ | ------------------------------------------------------------------------ |
| Cada botão da câmera, nos três modos | Muda a imagem, e restaurar a devolve sem nenhum pixel diferente (FR-115) |
| Arraste e roda, simulados            | O mesmo. A visão interna não tem roda                                    |
| Cena parada por 5 s, em cada modo    | Zero quadros (SC-025)                                                    |
| Paredes da frente e sombras          | Desligar muda a imagem, e religar a devolve                              |
| Perda do contexto gráfico            | Avisa, e volta com a mesma imagem (EC-41)                                |
| As 40 casas de teste                 | 17 aparecem. As outras 23 tiram a cena e explicam o motivo em texto      |
| 10 trocas de casa                    | Mesma quantidade de buffers e mesma imagem (SC-016)                      |
| Console, erros e CSP                 | Só o aviso conhecido de `THREE.Clock`. Nenhuma violação                  |

As imagens iniciais dos três modos saíram **iguais, pixel a pixel**, nos três navegadores. Todos usam a mesma GPU por baixo, e por isso isso não se estende a outras máquinas ([captura](captures/stage-9-browsers.webp)).

## Limites desta conferência

- **Gestos simulados**: a página recebeu eventos de ponteiro criados pelo roteiro. O mouse, o trackpad e o toque reais não foram conferidos no Firefox nem no Safari.
- **Teclado e leitor de tela**: o teclado só é conferido no Chromium, pelo E2E. Nenhum leitor de tela foi usado.
- **Uma primeira execução no Firefox teve 14 falhas**, todas do roteiro: ele comparava a imagem antes de o navegador, ainda abrindo, desenhar o quadro. Agora espera dois quadros antes de medir. A execução do Chrome é anterior a esse ajuste.
- Depois das conferências, `buildHouseScene` ganhou uma verificação de números dos limites da casa (T098). O E2E foi repetido, e os três navegadores, não.
