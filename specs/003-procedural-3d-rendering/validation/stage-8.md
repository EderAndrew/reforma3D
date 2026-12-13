# Evidência: etapa 003.8 — Integration (PR 4)

**Status**: Phase 12 (US-008, T081 a T083) concluída em 2026-12-13. Phases 13 e 14 pendentes.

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

**Observação**: na ordem do contrato, "Medidas" fica depois dos controles e de "Sobre a casa". Em 1280 px, o aviso só aparece ao rolar a página. A disposição final é da T086.
