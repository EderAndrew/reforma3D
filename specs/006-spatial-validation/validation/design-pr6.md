# Verificações de design: PR 6 (etapa 006.5)

Data: 2026-12-26. Mudanças na tela, as duas vindas do `/speckit-converge`: um botão "Selecionar …" também para paredes e vãos no detalhe do resultado (T109), e o aviso "Em espera" nos resultados do móvel arrastado (T110).

## gemini-frontend-design

Só verificação, sem redesenho, com a orientação da skill carregada antes nesta sessão.

- Mesmo botão e mesmos tokens de antes (`outline`, `text-muted-foreground`); nenhuma cor, tamanho ou ícone novo.
- Um nome longo de parede quebra em três linhas dentro do botão, sem corte.
- "Em espera" é uma linha de texto sob a frase, e não um selo.

## modern-web-guidance

Guia `accessibility`, seção de nomes acessíveis.

- Controles com efeitos diferentes têm nomes diferentes: duas paredes de mesmo nome recebem uma diferença no texto (teste em `finding-texts.test.ts`).
- O nome acessível é o próprio texto visível, sem `aria-label`.
- O aviso "Em espera" fica dentro do botão do resultado e entra no nome dele durante o arraste. O resumo já anuncia a mudança.

## Chrome DevTools MCP

| Ponto                          | Resultado                                                                         |
| ------------------------------ | --------------------------------------------------------------------------------- |
| Computador                     | Botões com 38 e 78 px de altura, sem texto cortado                                |
| 360 × 800 (emulado, com toque) | Sem rolagem lateral (360 de 360 px)                                               |
| Console                        | Só o aviso conhecido `THREE.Clock`                                                |
| Rede                           | Documento e fonte (`woff2`) da própria origem, 200                                |
| Lighthouse (estado aberto)     | 100 em acessibilidade, boas práticas e SEO; 36 auditorias aprovadas, 0 reprovadas |

O estado "Em espera" foi olhado numa imagem tirada pelo Playwright durante o arraste.
