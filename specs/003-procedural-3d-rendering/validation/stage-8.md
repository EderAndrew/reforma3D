# Evidência: etapa 003.8 — Integration (PR 4)

**Status**: concluída em 2026-12-13. Phases 12 (US-008, T081 a T083), 13 (US-009, T084 a T088) e 14 (US-011, T089 a T093).

**Ambiente**: o mesmo da [etapa 003.6](stage-6.md).

## Phase 12 — Confiabilidade das medidas

- `measurement-notices.ts` (T081): da situação e das cotas para os textos do [contrato da página](../contracts/ui-visualization.md). O detalhe traz toda cota divergente, em conflito ou não confirmada.
- `measurement-panel.tsx` (T082): região "Medidas", com o resumo sempre à vista e o detalhe em `<details>`.
- `e2e/visualization-notices.spec.ts` (T083): F, I, P e uma casa com os dois problemas.

**Acréscimos**

- `house-summary.tsx`: a área útil que depende de medida não confirmada diz isso em texto, no total e no ambiente (cenário 2 da US-008).
- `formatLength`: metros com duas casas, e com três quando há milímetros. Duas cotas podem estar em conflito por 1,1 cm, e o arredondamento esconderia o motivo.
- `verification/verification-viewer.tsx` e `verification-projects.ts`: **versão mínima** da região "Verificação", com quatro casas. A T083 precisa abrir I e P, e a região só é entregue na T085, que continua aberta e traz as demais fixtures.

| Item                       | Resultado                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| Fixture F                  | "Medidas confirmadas", sem aviso e sem detalhe                                           |
| Fixture I                  | Informada 5,05 m, no desenho 5,00 m, diferença 0,05 m. Área de 20,00 m² e casa desenhada |
| Fixture P                  | Aviso de não confirmadas, 20,00 m² marcados como não confirmados e casa desenhada        |
| Os dois problemas          | Os dois avisos juntos, e o conflito entre 5,05 m e 5,00 m nas duas cotas                 |
| Divergência não confirmada | Aparece no detalhe, sem ligar "Há medidas que não combinam" (teste unitário)             |
| Casa vazia (EC-01)         | "Casa sem paredes", nunca "Medidas confirmadas" (teste unitário)                         |
| "Inválido" nos avisos      | Ausente nos quatro casos (SC-024)                                                        |
| Trocar de casa             | Os avisos da anterior saem, e o detalhe volta fechado                                    |
| Testes                     | 1.060 em `geometry`, 606 em `renderer`, 129 em `web` e 93 E2E, todos aprovados           |
| V1 e V13                   | Formatação, lint, tipos, build, auditoria e licenças aprovados                           |

**Corrigido**: o detalhe continuava aberto ao trocar de casa.

| Ferramenta               | Achados da Phase 12                                                                                                                                                                                         |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gemini-frontend-design` | Critérios já carregados na sessão: avisos sem cartão dentro de cartão, só com os tamanhos de texto existentes. Cor só no ícone, com o título ao lado                                                        |
| `modern-web-guidance`    | Guia `accordion`: `<details>` nativo, seta antes do texto, sem título dentro de `summary`. A animação de altura não foi usada                                                                               |
| Chrome DevTools          | 1280 e 320 px, sem rolagem lateral. Só requisições a `localhost`, só o aviso conhecido de `THREE.Clock`. Lighthouse, computador e celular, com o detalhe aberto: 100 em acessibilidade, boas práticas e SEO |

**Observação**: na ordem do contrato, "Medidas" fica depois dos controles e de "Sobre a casa". Em 1280 px, o aviso só aparece ao rolar a página. Na T086 a ordem do contrato foi mantida. Subir a região depende de decisão do responsável.

## Phase 13 — Falhas compreensíveis

- `project-status.tsx` (T084): um texto por situação, com até 10 mensagens e a quantidade restante. Não depende do código 3D. Mensagens iguais viram uma linha com a quantidade.
- `verification/` (T085): `default-project.ts` com a Fixture F, `fixture-picker.tsx` com a região e `verification-projects.ts` com 40 casas. A lista é um `<select>` do navegador, porque 40 opções em grupo de rádio ocupariam várias telas.
- Página (T086): "Situação: Projeto válido" em "Sobre a casa" (FR-161). Sem projeto válido, a situação ocupa a largura toda. A ordem das regiões é a do contrato.
- `e2e/visualization-failures.spec.ts` (T087): 11 testes.

### V9 (T088)

Conferido na página, no build de produção, pelos testes E2E e pelo Chrome DevTools em 320 px. Em todas as linhas: nenhum canvas na tela.

| Entrada                                         | Situação         | Mensagem                                              |
| ----------------------------------------------- | ---------------- | ----------------------------------------------------- |
| G1 parede de comprimento zero                   | Tem problemas    | A parede é mais curta que o mínimo aceito.            |
| G2 duas paredes iguais                          | Tem problemas    | Há duas paredes no mesmo lugar.                       |
| G3 dois ambientes com as mesmas faces           | Tem problemas    | Dois ambientes ocupam o mesmo espaço.                 |
| G4 abertura além da parede                      | Tem problemas    | A abertura ultrapassa os limites da parede.           |
| G5 aberturas sobrepostas                        | Tem problemas    | Duas aberturas se sobrepõem.                          |
| G6 identificador repetido                       | Tem problemas    | O identificador está repetido.                        |
| G7 abertura em parede inexistente               | Tem problemas    | O item citado não existe no projeto.                  |
| G8 `NaN` em memória, G9 `1e999` no texto        | Tem problemas    | O número precisa ser finito.                          |
| G10 `schemaVersion` 2                           | Tem problemas    | A versão do formato não é aceita.                     |
| G11 201 paredes                                 | Tem problemas    | Um limite de segurança foi ultrapassado.              |
| G12 limite virtual sobre parede                 | Tem problemas    | O limite virtual está sobre uma parede.               |
| G13 abertura associada a limite virtual         | Tem problemas    | Uma abertura não pode ficar em um limite virtual.     |
| G14 ambiente aberto sem limite virtual          | Tem problemas    | O contorno do ambiente não está fechado.              |
| G15 cota com parede inexistente                 | Tem problemas    | O item citado não existe no projeto.                  |
| G16 parede isolada, G17 pilar isolado           | Ainda não aceito | Ambientes com um vazio interno ainda não são aceitos. |
| G18 abertura de tipo desconhecido               | Tem problemas    | O campo tem um valor que não é aceito.                |
| G19 porta e G20 passagem com elevação de 1,00 m | Tem problemas    | Portas e passagens precisam ter elevação zero.        |
| L, rascunho com problemas                       | É um rascunho    | Nenhuma, porque o rascunho não é analisado            |
| Incompleta, sem as alturas                      | Faltam medidas   | A medida ainda é desconhecida. (4 vezes)              |
| Vazia                                           | Casa sem paredes | Nenhuma. Não aparece como confirmada                  |

### Falhas do 3D

| Item             | Resultado                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| Casa anterior    | Sai da tela e da memória gráfica: nenhum contexto vivo. Ao voltar, tudo no início (EC-37)             |
| Sem WebGL 2      | Alternativa em texto, áreas e medidas disponíveis, controles desabilitados (EC-40)                    |
| Erro na cena     | Contido na região. "Tentar novamente" recupera                                                        |
| Contexto perdido | Aviso e volta igual, com modo e ocultação preservados. Sem volta em 5 s, alternativa em texto (EC-41) |
| Detalhe interno  | Nenhum código, campo ou identificador na região da cena. Nenhum dado da planta no console (SEC-008)   |
| Testes           | 1.060 em `geometry`, 606 em `renderer`, 144 em `web` e 104 E2E, todos aprovados                       |
| V1 e V13         | Formatação, lint, tipos, build, auditoria e licenças aprovados                                        |

**Corrigido**

- Sem cena, a descrição da região ainda ensinava a arrastar, para quem usa leitor de tela.
- O texto da situação tinha contraste de 4,32:1 sobre `bg-secondary`. Agora usa a cor de texto principal, e o axe confere quatro situações.
- "Casa grande demais" aparecia como falta de suporte do navegador, com uma nova tentativa inútil.
- Testes: a comparação de imagens falhava às vezes, também no commit anterior (6 em 50). A diferença medida era de 2 pixels, de um nível de cor, nos cantos arredondados do cartão. `imageOfScene` tira o arredondamento antes da captura, e a comparação continua exata: 100 aprovações em 100.

**Não verificado**: "Casa grande demais" na página. Os limites do Geometry Core impedem que um projeto válido chegue lá, e só o resultado `too-complex` do renderer tem teste.

| Ferramenta               | Achados da Phase 13                                                                                                                                                                     |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gemini-frontend-design` | Critérios já carregados na sessão: ícone, título e texto com os tamanhos existentes, sem cartão dentro de cartão, e uma lista do navegador no lugar de 40 rádios                        |
| `modern-web-guidance`    | Busca por listas de opções e por avisos de situação. `<select>` nativo com `<optgroup>` e rótulo, e região `status` presente antes da mensagem. Os guias não foram lidos por inteiro    |
| Chrome DevTools          | 1280 e 320 px, sem rolagem lateral. Só `localhost`, só o aviso conhecido de `THREE.Clock`. Lighthouse achou o contraste. Depois da correção, 100 em acessibilidade, boas práticas e SEO |

## Phase 14 — Estabilidade

- `e2e/webgl-probe.ts` (T089): conta também buffers, texturas e programas criados, apagados e em uso.
- `e2e/visualization-lifecycle.spec.ts` (T089): 10 testes. `e2e/visualization-a11y.spec.ts` (T091): 15 testes.
- `e2e/security-headers.spec.ts` (T092): `/visualizacao` passa pelos três casos de cabeçalhos, sem mudança neles, e ganha um teste da página em uso sob a CSP.
- `packages/renderer/README.md` (T090): quem cria e quem libera cada recurso. O restante do FR-180 é da T095.

**Vazamento achado e corrigido (T090)**: cada troca de casa deixava na GPU os buffers da anterior. Abrir F, A e F deixava 141 buffers em uso, em vez de 60. O R3F soltava os
`<bufferAttribute>` antes de descartar a geometria, e o Three.js não achava o que apagar. Agora os atributos chegam por propriedade, em `scene/house-model.tsx` (R-10). O teste
falhava antes da correção e passa depois.

| Item (V10)                  | Resultado                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 10 trocas, F e A            | F com 60 buffers, 6 texturas e 3 programas em todos os ciclos. A com 21, 6 e 3. Um só contexto. Igual na GPU real (Apple M4) (SC-016) |
| 10 remontagens              | Por casa sem cena e saindo da página. Recursos iguais aos do primeiro ciclo, um contexto vivo e a mesma imagem                        |
| Ouvintes                    | Os da janela e do documento não crescem. O prazo de uma perda de contexto não sobrevive à cena (EC-42)                                |
| Modo, ocultação, sombras    | Na primeira volta, nada é apagado. Na segunda, nenhum buffer novo (FR-134)                                                            |
| Cena parada por 5 s         | Zero quadros em cada um dos três modos (SC-025)                                                                                       |
| 30 trocas seguidas          | Vale a última, com imagem e buffers iguais aos dela aberta sozinha, também com casas sem cena no meio (EC-38)                         |
| Redimensionar               | De 320 a 1920 px, a casa A mantém 4,30 × 5,30 m na vista superior, com diferença abaixo de 0,02 na proporção                          |
| Acessibilidade (V8, SC-019) | axe sem violações em 1280 e 320 px: três modos, seis situações, cena interrompida e sem 3D. Todas as ações só com o teclado           |
| Foco                        | Anel de 2 px em todos os controles, inteiro na tela, sem nada por cima e na ordem da página                                           |
| Movimento reduzido (EC-39)  | Nenhuma animação, e a câmera chega de uma vez                                                                                         |
| V6 e V9                     | Conferidos no navegador com GPU e pelos testes E2E, com as 20 entradas da G                                                           |
| Testes (V1, V5)             | 1.060 em `geometry`, 606 em `renderer`, 144 em `web` e 133 E2E, todos aprovados. Formatação, lint, tipos e build aprovados            |
| V13                         | Auditoria e licenças aprovadas                                                                                                        |

**Diferença em relação à tarefa**: a T089 pede nenhum buffer novo ao trocar de modo. O Three.js só envia uma geometria à GPU quando ela aparece pela primeira vez, como as marcas
dos vãos na vista superior. O teste exige o que o FR-134 pede: a primeira volta não apaga nada, e a segunda não cria nada.

| Ferramenta               | Achados da Phase 14, na página completa                                                                                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gemini-frontend-design` | A página abre direto no conteúdo. Uma família de letras, três tamanhos no corpo (16, 14 e 13 px) e nada abaixo de 13 px. Sem enfeites, sem cartão dentro de cartão e sem cor fora dos tokens. Nada a corrigir |
| `modern-web-guidance`    | Guia `accessibility`, lido por inteiro: títulos em ordem, elementos nativos, avisos presentes antes da mensagem, foco com `:focus-visible` e `outline`. Nada a corrigir                                       |
| Chrome DevTools          | 1280 e 390 px, sem rolagem lateral. Só requisições a `localhost`, fonte Inter da própria origem, só o aviso conhecido de `THREE.Clock`. Lighthouse, computador e celular: 100 nas quatro categorias           |

**Não verificado**: leitor de tela real e outros navegadores, que são da T097.
