# Validação da etapa 005.6 (teclado, toque e navegadores)

Itens do `quickstart.md` § 005.6. Fase 17 de `tasks.md`.

| Item                                                                                                                                                                    | O que confere                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catálogo, busca, inserir, lista, medida, mover, levar a outro ambiente, girar, cor, nome, duplicar, remover e desfazer só com o teclado, sem clique e sem tocar na cena | `furniture-keyboard.spec.ts`, 1º teste: cada controle é alcançado só com `Tab` (e `Shift+Tab`), com `:focus-visible` e contorno ou anel, e o anúncio diz o que mudou em palavras |
| Todo controle do painel de um objeto tem nome acessível e não sai da ordem de tabulação                                                                                 | `furniture-keyboard.spec.ts`, 2º teste                                                                                                                                           |
| Os mesmos fluxos a 360 px por toque, sem arraste, com alvos de ao menos 24 por 24 px e sem rolagem lateral                                                              | `furniture-keyboard.spec.ts`, 3º teste (`hasTouch`, `isMobile`, 360 × 740, como `editor-narrow.spec.ts`)                                                                         |
| Firefox e WebKit                                                                                                                                                        | `browsers.md`: o teclado passa nos dois, e outras falhas dos E2E de objetos estão listadas lá                                                                                    |

O "projeto de toque" de T086 não existe em `playwright.config.ts`: o toque é configurado em cada arquivo com `test.use`.
O teste novo seguiu o mesmo padrão, em vez de criar um projeto novo.

## Defeito achado e corrigido

Ao renomear um objeto digitando um espaço depois do nome de agora ("Sofá" → "Sofá da sala"), o espaço sumia do campo
("Sofáda sala"). `isPendingText` compara sem espaços nas pontas, e o campo descartava o rascunho que só tinha mudado os
espaços, voltando ao nome aplicado. Vale para o nome do objeto, do ambiente e do projeto, que usam `NameField`
(SPEC-004). Agora `NameField` guarda o texto com espaços a mais ou a menos em um estado local, sem criar um valor
pendente, e o espaço fica. O teste do teclado digita "Sofá da sala" e cobre isso. Não há teste unitário próprio: o
estado é do componente.

## Verificações de design

Nenhuma aparência mudou nesta fase (sem estilo, cor, fonte ou imagem novos), então as três verificações de design do
`CLAUDE.md` (`gemini-frontend-design`, `modern-web-guidance`, Chrome DevTools) não foram repetidas. A conferência de foco
visível, de nome acessível e de alvo de toque é a dos testes acima. O axe de `editor-a11y` roda no Chromium.
