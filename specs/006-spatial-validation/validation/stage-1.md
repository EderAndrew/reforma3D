# Etapa 006.1 (PR 2) — evidência

**Status**: em andamento. Feita a Phase 4 (T026 a T033, US-009). Faltam T034 a T049.

## Phase 4 — resultados que acompanham a edição

| Portão                                      | Resultado                                             |
| ------------------------------------------- | ----------------------------------------------------- |
| `pnpm lint`, `check-types`, `test`, `build` | Passaram                                              |
| E2E completo (Chromium)                     | 356 passaram e 2 falharam por tempo esgotado (abaixo) |

### Os dois testes que falharam localmente

"100 inserções e remoções de objetos", na Visão 3D e na Vista superior (`visualization-lifecycle.spec.ts`), passou do
limite de 4 min nas duas suítes completas, com a carga da máquina perto de 27. Na segunda, parou no ciclo 87 de 100, sem
os ciclos ficarem mais lentos ao longo do teste.

| Só esse arquivo, máquina local | Execução 1 | Execução 2    |
| ------------------------------ | ---------- | ------------- |
| `main` (e6ec608)               | 2,9 min    | 2,9 e 3,0 min |
| Primeira versão desta etapa    | 3,0 min    | 3,2 min       |

Na CI da `main`, o teste leva de 1,2 a 1,9 min. Depois dessa medida, o estado da análise foi isolado em
`spatial-check.tsx`, para o fim de uma análise não redesenhar o editor inteiro. O ganho não foi medido em separado. O
limite de tempo não foi mudado. A operação é medida no T048.

### Escopo

- Testes novos: `check-state`, `spatial-texts`, `spatial-announcer`, `sequences` (8 sementes, 60 operações cada) e
  `e2e/spatial-lifecycle.spec.ts`. `editor-layout.spec.ts` passou a conferir o lugar do resumo.
- **Desvio do método**: os testes de unidade foram escritos junto com o código e não foram vistos falhar antes dele.
- US-009: cenários 1, 3, 4 e 5 cobertos. O cenário 2 (parede) depende do PR 3.

## Ainda fora do resumo

- "Ver a conferência": entra com a lista (T041), que é o destino do botão.
- "Não há ambientes para comparar com os limites da casa": entra no PR 3, que passa a conferir os limites.

## Verificações de design

- **modern-web-guidance** (guia `accessibility`): o resumo é uma `section` com título; o anúncio é `polite` e com
  espera. O guia recomenda uma só região `polite` por página. Há uma segunda, de propósito, para não trocar o texto do
  anúncio da operação (NFR-014). Não conferido com leitor de tela real.
- **gemini-frontend-design**: tela de trabalho, sem cor, fonte, ícone ou imagem novos; usa o cartão e os tokens que já
  existem.
- **Chrome DevTools**, build de produção: 1440 × 900 (resumo fixo sobre o painel, sem rolagem lateral), 1024 × 768
  (sob a cena) e 500 px, a menor largura que a janela aceitou (sem rolagem lateral). Lighthouse em modo `snapshot`,
  desktop: acessibilidade, boas práticas e SEO 100. Console: só o aviso `THREE.Clock` da biblioteca. Fontes e scripts da
  própria origem; nenhuma imagem pedida.
- **Não conferido**: 360 px no DevTools (o T036 cobre por E2E), leitor de tela, Firefox e Safari, desempenho (T048).
- **A observar**: em três colunas, o foco vai da cena ao resumo antes dos controles. No estado normal o resumo não
  tem controle, e por isso a ordem só muda com "Tentar de novo".

## Phase 5: lista e detalhe (T034 a T041)

- **Portões**, em 2026-12-22: formatação, lint, tipos, testes de unidade (4.272 nos seis pacotes, 738 em `web`) e
  build passam.
- **E2E completa** (Chromium, local): 362 de 363. Falhou "100 inserções e remoções" na Visão 3D, que passou do limite
  de 4 min no último passo, como já ocorria nesta máquina na Phase 4. Só esse teste, nos dois modos: passou, 2,9 min no
  total. O teste e o limite não mudaram.
- **Ordem do trabalho**: os testes de texto (T034, T035) foram vistos falhando antes, por falta do módulo. Os E2E (T036,
  T037) foram escritos depois da tela.
- **Coberto fora do E2E**: o ponto de atenção (K-02) não se produz com móveis válidos, e a frase dele é conferida em
  unidade. O tapete elevado, da US-001 cenário 3, está nas fixtures do pacote.
- **Fica para a Phase 6**: a lista do que não é conferido, parte da US-008 cenários 2 e 6 (T042, T045), e a troca do
  aviso da SPEC-005 (T046). Até lá, o catálogo ainda diz que o sistema não verifica colisões.
- **Decisões**: a seção chama-se "Resultados da conferência", para não repetir o nome da região do resumo. As
  informações têm a própria contagem de 50, para não ficarem atrás de milhares de conflitos. Em K-01 a K-03 nenhuma
  medida da casa entra na conta, e por isso o detalhe só cita medida padrão do catálogo (FR-104); medida não revisada
  chega com as paredes, na etapa 006.2.
- **Design**: [design-pr2.md](./design-pr2.md).

## Phase 6: limites do que é dito, liberdade e integridade (T042 a T049)

- **Portões**, em 2026-12-22: formatação, lint, tipos, build, auditoria, licenças e testes de unidade (4.272 nos seis
  pacotes, 738 em `web`) passam.
- **E2E completa** (Chromium, local): 371 testes, e mais um de arquivo da versão 1, escrito depois e que passou. O de 100 inserções e remoções roda à parte, nos dois modos, porque
  passa do limite de tempo quando divide esta máquina com o resto: passou, 2,2 min. Nos outros 369, um falhou:
  `furniture-insert.spec.ts` ainda procurava o aviso antigo, e a T046 não o citava. O texto foi atualizado (C-01), e o
  arquivo passou de novo junto com `furniture-select.spec.ts`. A suíte inteira não foi repetida depois disso.
- **Ordem do trabalho**: os testes de unidade do aviso e da lista foram vistos falhando antes. Os E2E (T042 a T044)
  foram escritos depois da tela.
- **US-007**: a lista aparece com conflitos, sem conflitos e sem móveis. Dois sofás a 30 cm não geram resultado.
- **US-010**: a posição com conflito é aceita, sem pergunta, muda só o móvel e só o que foi pedido, e é um passo no
  histórico. Duas recusas (altura de parede e largura de móvel) têm o mesmo texto com e sem conflito. Inserir, girar,
  medir, duplicar e remover foram repetidos numa casa com conflito. **As outras operações das SPECs 004 e 005 não
  foram repetidas uma a uma**: a análise não participa de `proposeEdit`, e a suíte existente passa com ela ligada.
- **US-011**: gravações das versões 1 e 2 ficam byte a byte iguais depois de consultadas. Arquivos das
  duas versões são abertos, e consultar não muda o que ficou gravado. A falha da análise é simulada
  dentro dela: editar, gravar, exportar e desfazer continuam, e "Tentar de novo" recupera.
- **CSP**: `proxy.ts` não mudou, e a fixture dos E2E não viu violação.
- **Desempenho**: SC-013 e SC-016 atingidos, em [performance.md](./performance.md). **Design**: [design-pr2.md](./design-pr2.md).
- **Pendente**: autorização para o PR com esta fase. As Phases 4 e 5 já entraram na `main` pelos PRs #71 e #72.
