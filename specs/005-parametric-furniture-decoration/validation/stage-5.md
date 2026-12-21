# Validação da etapa 005.5 (cor, nome, cópia e arquivos)

Itens do `quickstart.md` § 005.5. Fases 13 a 15 de `tasks.md`.

| Item                                                                                                                              | O que confere                                                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Cor da paleta, código `#123abc`, "Cor padrão do tipo"; a forma não é refeita                                                   | `furniture-appearance.spec.ts` (3 testes), `object-palette.test.ts`. O teste compara os buffers criados ao pintar com os de um giro de 90°; não prova que nenhum é criado                                                                                                                        |
| 2. Nome com `<b>` aparece como texto; nome vazio é recusado                                                                       | `furniture-appearance.spec.ts`, `furniture-files.spec.ts` (nome com marcação importado, nada executa)                                                                                                                                                                                            |
| 3. Duplicar o sofá em 90°: cópia em (x, y + L + 100), nome "Sofá 2"                                                               | `duplicate-object.test.ts` (6 testes), `furniture-duplicate.spec.ts` (5 testes)                                                                                                                                                                                                                  |
| 4. Com 200 objetos, duplicar e inserir são recusados; mover e remover continuam                                                   | `furniture-duplicate.spec.ts` (duplicar recusado, girar continua), `furniture-insert.spec.ts` (inserir desativado). Mover e remover no limite não têm teste na tela                                                                                                                              |
| 5. Exportar `furnishedHouse` e importar: igual byte a byte; versão 1 abre sem objetos e grava na 2; arquivos hostis deixam a casa | `furniture-files.spec.ts` (7 testes): ida e volta, versão 1, 8 arquivos hostis (tipo longo com marcação, 201 objetos, id repetido, medida fora, `1e999`, `__proto__`, chave a mais, lista que não é lista), com casa, histórico e gravação intactos; `replace-house.test.ts` (frases por motivo) |
| 6. "Voltar ao exemplo original": confirma e volta sem objetos                                                                     | `furniture-files.spec.ts` (registro igual ao exemplo, histórico limpo). "Exportar antes" nesta janela não foi conferido aqui                                                                                                                                                                     |
| 7. Casa no limite (200 objetos) grava, reabre, exporta e importa de novo                                                          | `furniture-files.spec.ts`                                                                                                                                                                                                                                                                        |

## Confirmação da troca (FR-133)

A janela "Substituir o projeto?" e a de "Voltar ao exemplo original?" dizem quantos objetos a casa atual tem ("A casa atual tem 20 objetos, que serão trocados junto com ela.", "A casa atual não tem objetos."). Isso faltava na fase 15 e foi acrescentado na fase 16 (`REPLACE_OBJECTS`, conferido em `furniture-files.spec.ts`).

## Arquivos recusados por objeto (T083)

`prepareReplacement` devolve `refusal.detail`, uma frase por motivo: "O objeto N do arquivo tem um tipo que esta versão não conhece: “…”." (tipo cortado em 40 caracteres, sem controles nem marcas de direção), "não tem o formato esperado", "aparece repetido", "tem uma medida fora do que o Reforma3D aceita", "O arquivo tem objetos demais" etc. O nome do objeto nunca entra (EC-42, SEC-006). N conta a partir de 1.

## Verificações de design do campo de cor, do nome, de "Duplicar" e da recusa

- **Chrome DevTools** (build de produção, 1280 px, sofá inserido): console só com o aviso conhecido do `THREE.Clock`; rede só com a fonte Inter da própria origem; Lighthouse (snapshot, desktop) 100 em Acessibilidade, Boas práticas, SEO e Navegação por agentes. Captura: `captures/stage-5-object-panel.png`. Observação: o painel mostra o nome duas vezes (título e campo "Nome do objeto"); mantido, porque o título é o alvo do foco ao duplicar.
- **`modern-web-guidance`** (guias `color` e `forms`): alvos de 40 px, `aria-invalid` e `aria-describedby` nos campos de nome e de código, contraste 3:1 da marca de seleção (`needsLightMark`), `forced-color-adjust: none` só nas amostras, onde a cor é a informação. Sem mudança. A skill está uma versão atrás da mais nova.
- **`gemini-frontend-design`**: ferramenta de trabalho, então sem hero nem enfeites, uma família de fonte, tokens do design system, "Duplicar" como botão de contorno e uma só ação primária. Sem mudança.

## Não conferido

- No Chrome DevTools, a captura mostra o nome e a paleta. O código da cor, "Duplicar" e a janela de recusa não foram vistos nela, e a largura de 390 px não foi conferida. O estilo de "Duplicar" foi lido no código.
- Firefox e WebKit (só Chromium nesta fase), e o toque e o leitor de tela reais.
- A janela de recusa por objeto só foi conferida em axe (sem violação), não no Lighthouse.
- A R-14 fala em 20 cores, e a tela tem 17: texto da R-14 ainda por corrigir, decisão do responsável.
