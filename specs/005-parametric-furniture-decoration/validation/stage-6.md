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

## Phase 18 e 19: documentação, medição e fechamento (2026-12-21)

| Tarefa | O que foi feito                                                                                                                             |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| T089   | Seção "Para a validação espacial" nos READMEs de `@repo/furniture` e `@repo/editor`                                                         |
| T090   | `SECURITY.md`, "Mobília e decoração (SPEC-005)": ameaças do R-17, consumo gráfico e dependências                                            |
| T091   | `docs/architecture.md`, `docs/design-system.md` e `CLAUDE.md` com o estado final                                                            |
| T092   | [performance.md](performance.md), "Repetição no fim da spec": todas as metas do R-16 e do SC-012 ao SC-017 atendidas                        |
| T093   | [session.md](session.md): **pendente**, sem participante. O SC-022 não está medido                                                          |
| T094   | `no-fit-claims.test.ts` varre os textos de objetos. O aviso do P-19 no catálogo e no painel está em `furniture-insert` e `furniture-select` |
| T096   | [traceability.md](traceability.md): FR, NFR, SEC e SC, e as condições V-01 a V-11                                                           |

O texto genérico "Esta mudança não cabe na casa." (`rejection-texts.ts`) é da SPEC-004 e não entra na varredura: nenhum
motivo de recusa próprio de objeto o usa.

### Verificações (T095)

| Comando                                        | Resultado                                                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `format:check`, `lint`, `check-types`, `build` | Passaram                                                                                               |
| `test`                                         | Passou nos cinco pacotes com testes: geometry 1.160, furniture 877, renderer 721, editor 533 e web 691 |
| `run audit`                                    | Passou no limite do projeto (alta): 2 vulnerabilidades moderadas, nenhuma alta ou crítica              |
| `licenses:check`                               | Passou                                                                                                 |
| `test:e2e` (342 testes, Chromium)              | **Nenhuma rodada local passou inteira**, por falhas do ambiente e de um teste. Ver abaixo              |

Os E2E rodaram inteiros duas vezes nesta máquina, com outros programas abertos (carga de até 25 em 10 núcleos):

1. **341 passaram, 1 falhou**: "100 inserções e remoções de objetos", na vista superior.
2. **339 passaram, 3 falharam**, já com o `aria-describedby`: o mesmo teste nas duas vistas, e "um arquivo da versão 1 é
   importado…".

- **100 inserções e remoções**: passou do tempo de 240 s, sem nenhuma contagem de recursos errada. Na CI do PR #62 ele leva
  de 2,4 a 2,6 min. Rodado só com o par dele, no código final, passou nas duas vistas (2,9 min). O tempo do teste não
  mudou: a folga dele é pequena em uma máquina ocupada.
- **Arquivo da versão 1**: corrida no teste. Ele lia o banco quando via "Salvo neste navegador", que já estava na tela
  antes da troca. Agora espera a casa trocar, o que só acontece depois da gravação. Esse teste e outros três do arquivo
  passaram 6 vezes seguidas cada um.

A rodada completa que vale para o merge é a da CI do PR.

### Verificações de design (T104)

Janela de troca, com a frase do FR-133, e o que faltava da T084, no build de produção:

- **Chrome DevTools**: 1280 e 390 px, sem rolagem lateral. A janela fica com 358 px de largura em 390, e os botões quebram
  em duas linhas. Lighthouse (snapshot, celular) 100 em acessibilidade e boas práticas, na janela de troca e na de recusa por
  objeto inválido. Console só com o aviso conhecido do `THREE.Clock`. Rede: só a fonte, da própria origem. Em 390 px, o
  campo do código da cor tem 160 × 40 px com texto de 16 px, e "Duplicar", 90 × 36 px.
- **`modern-web-guidance`** (guias `dialog` e `accessibility`): `<dialog>` nativo com título ligado e foco inicial no botão
  seguro, como pede o guia. **Achado e corrigido**: o texto da janela não estava ligado a ela, e um leitor de tela podia
  dizer só o título e "Cancelar". Agora há `aria-describedby`, conferido em `furniture-files.spec.ts`. Vale para todas as
  janelas de `ConfirmDialog`, inclusive as da SPEC-004.
- **`gemini-frontend-design`**: ferramenta de trabalho. A frase usa o mesmo tamanho e a mesma cor do resto do texto, há uma
  só ação destrutiva, e nenhum enfeite entrou.

### Convergência (T097)

A avaliação seguiu os passos do `/speckit-converge`, pela rastreabilidade, pelos títulos dos testes e pelas partes do código em dúvida, e não por uma releitura de todo o código. Requisitos: 113 FR, 8 NFR, 14 SEC e 29 SC.
Cinco achados, na Phase 20 de `tasks.md`:

| Achado                                                                                  | Gravidade | Situação                                                                                    |
| --------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------- |
| SC-014 media só cinco das dez operações                                                 | Média     | Resolvido (T101): de 40 a 48 ms                                                             |
| Meta do R-16 para `buildFurnitureMesh` sem `bench`                                      | Média     | Resolvido (T102): pior p99 de 0,122 ms                                                      |
| Texto das janelas de confirmação sem ligação com a janela (NFR-003)                     | Média     | Resolvido (T103)                                                                            |
| Verificações de design incompletas (DoD 6)                                              | Baixa     | Resolvido (T104)                                                                            |
| O plano promete Firefox e Safari, e há falhas neles sem causa conhecida (`browsers.md`) | Média     | Resolvido (T105): dois defeitos de `Esc` corrigidos, e os testes de objetos passam nos dois |

Para o responsável decidir:

- **Aprovação formal** da SPEC-005 (DoD 10, FR-192): **aprovada pelo responsável em 2026-12-21** (T097), com a sessão
  externa (SC-022), o teclado no Firefox e no Safari reais e o Edge registrados como pendentes (V-11). A SPEC-006 pode começar.
- **Firefox e WebKit no CI**: os testes de objetos passam neles (T105), e também os da SPEC-003 e da SPEC-004 que falhavam
  (`browsers.md`). O CI roda só o Chromium, e a suíte inteira não foi rodada nesses dois navegadores.
- **R-14** diz 20 cores na paleta (14 do catálogo e 6 neutras). O catálogo tem 12 cores distintas e a paleta, 17. **Decisão
  do responsável (2026-12-21, T106): a paleta fica com as 17 cores por enquanto.** O número do R-14 não foi mudado.
- **Limite de objetos**: "Remova um para inserir outro" aparece também ao duplicar.
