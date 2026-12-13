# Etapas técnicas da SPEC-004

**Data**: 2026-12-13 · **Status**: aprovado com o plano em 2026-12-13. Substitui a divisão preliminar da solicitação, com os ajustes A1 a A6 da spec.

## Regras comuns

- **Toda etapa** entrega testes próprios, testes anteriores intactos, controles de segurança do que criou, teclado e textos, documentação e evidência em `validation/stage-N.md`.
- **Encerramento**: critérios atendidos, V1 e V17 aprovados e revisão limitada ao escopo. Uma falha relevante impede a seguinte.
- **Mudança visual**: as três ferramentas de design do projeto, registradas em `validation/`.
- **Requisitos que valem em todas**: FR-001 a FR-004, FR-014, FR-052, FR-057, FR-084, FR-121, FR-122, FR-150 a FR-156, SEC-001 a SEC-003, SEC-006 a SEC-008, SEC-011, NFR-001 a NFR-003, NFR-007 e NFR-008.
- **Em cada PR**: CI verde e merge só com autorização. Cada PR deixa o produto funcionando.

## Dependências

```text
004.0 ─► [PR 0, integrado] ─► 004.1 ─► [PR 1] ─► 004.2 ─► [PR 2] ─► 004.3 ─► 004.4 ─► [PR 3] ─► 004.5 ─► 004.6 ─► [PR 4] ─► 004.7 ─► [PR 5]
```

## Etapas

| Etapa                                       | Objetivo e escopo                                                                                                                                                                                                                                                  | Requisitos                                                                                                                                                          | Critérios de aceitação                                                                                                               | Controles e testes                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| **004.0** Geometry Editing Extension        | G1 a G5, e nada mais em `packages/geometry`                                                                                                                                                                                                                        | FR-002, FR-053, FR-061, FR-067, FR-088, FR-161                                                                                                                      | E1 a E5, E7, E8 e as listas de E9 e as distâncias de E13, sem navegador. Regressão do contrato                                       | Plantas geradas, entrada hostil, `bench`. V2, V3             |
| **004.1** Foundation, Selection & Inspector | **1a**: `packages/editor` com casa, aparência, `proposeEdit` e histórico, e barreiras. **1b**: S1 a S3 do renderer, store, câmera estável, `/verificacao`. **1c**: ponteiro, destaque, lista e painel só de leitura, com o vocabulário da tela e "Casa de exemplo" | FR-010 a FR-013, FR-015, FR-016, FR-104, FR-020 a FR-032, FR-040 a FR-044, FR-047, FR-050, FR-051, FR-054, FR-111 a FR-113, FR-115, FR-116, FR-120                  | US-001 e US-002. E11. SC-030. Nenhum campo editável na tela. Nenhuma reconstrução por seleção. **Abertura medida**                   | SEC-004. Objetos ocultos, clique e arraste, teclado. V4 a V6 |
| **004.2** Simple Editing & History          | Medidas, altura em todas as paredes, aberturas, nomes de ambientes e do projeto, cotas, confirmação individual, valor pendente, avisos, Desfazer e Refazer. **Ponto de verificação obrigatório de desempenho e de recursos**                                       | FR-045, FR-046, FR-055, FR-056, FR-058 a FR-060, FR-062 a FR-066, FR-069 a FR-077, FR-080 a FR-083, FR-085, FR-100 a FR-103, FR-105, FR-109, FR-110, FR-114, FR-117 | US-003, US-004, US-006 e US-007. E5, E6 e E12. SC-028. Metas da R-13. Meta não atingida para o trabalho até a decisão do responsável | 100 alterações sem crescimento. V7 a V9, V15, V20            |
| **004.3** Colors                            | Paleta, cor própria, ambiente inteiro, piso, lado de fora e padrão                                                                                                                                                                                                 | FR-090 a FR-099                                                                                                                                                     | US-005. E10                                                                                                                          | SEC-005. Captura em GPU. V10                                 |
| **004.4** Moving Walls                      | Campo, direção na cena, prévia, aviso do profissional, recusas, "Revisar posição"                                                                                                                                                                                  | FR-061, FR-067, FR-068, FR-078, FR-079, FR-086 a FR-088, FR-106 a FR-108                                                                                            | US-008. E1 a E4, E7 e E9 na tela. E13. SC-019, SC-024 e SC-029                                                                       | V11, V12, V19                                                |
| **004.5** Local Saving                      | `house-file`, IndexedDB, situação, falhas, duas abas e apagar                                                                                                                                                                                                      | FR-130 a FR-139                                                                                                                                                     | US-009, cenários 1 a 5 e 9. SC-015. **Chrome, Firefox e Safari conferidos**                                                          | T-06, T-08, T-09, T-11. V13                                  |
| **004.6** Files                             | Exportar, importar e restaurar, com a exceção sem gravação                                                                                                                                                                                                         | FR-140 a FR-147, SEC-013, SEC-014                                                                                                                                   | US-009, cenários 6 a 8 e 10. SC-020 e SC-027                                                                                         | T-04 a T-07, T-10, T-15. V14                                 |
| **004.7** Convergence                       | Medição final, 360 px, navegadores, revisões, rastreabilidade, `/speckit-converge` e aprovação                                                                                                                                                                     | FR-160, FR-162, NFR-004 a NFR-006, SEC-009, SEC-010, SEC-012                                                                                                        | US-010 e US-011. SC-001 a SC-031 com evidência ou pendência declarada                                                                | Revisão da R-16. V1 a V21                                    |

FR-089 só vale se o limite por lado for mostrado, o que o plano não faz.

## Pull requests

| PR  | Etapas       | O que a pessoa ganha                  | Só propõe o merge quando                                                              |
| --- | ------------ | ------------------------------------- | ------------------------------------------------------------------------------------- |
| 0   | 004.0        | Nada visível                          | Cumpre a Definition of Done abaixo                                                    |
| 1   | 004.1        | Selecionar e medir                    | O PR 0 está integrado, os modos e o diagnóstico estão iguais e a abertura foi medida  |
| 2   | 004.2        | Mudar medidas e voltar atrás          | Toda recusa deixa tudo igual, e o ponto de verificação foi aprovado                   |
| 3   | 004.3, 004.4 | Pintar e mover paredes                | Os quatro casos do SC-019 são recusados na tela, e as cores acompanham o deslocamento |
| 4   | 004.5, 004.6 | Guardar, reabrir e trocar por arquivo | Nenhum caminho perde dados sem confirmação, conferido em três navegadores             |
| 5   | 004.7        | —                                     | Todos os critérios têm evidência ou pendência registrada                              |

**Sessão depois do PR 2** (FR-163): com o PR 2 integrado e antes de começar o PR 3. Uma falha em um dos quatro critérios leva a corrigir e, quando possível, repetir. Sem participante, o PR 3 segue, com a pendência em `validation/stage-2.md`. Não substitui o SC-014.

Até o PR 4, a página diz que as mudanças se perdem ao fechar.

**Definition of Done do PR 0**:

- Só G1 a G5 mudam em `packages/geometry`, com a documentação deles.
- Todos os testes anteriores passam sem alteração, exceto a lista exata de símbolos públicos.
- E4 prova que a validação sozinha aceita os quatro casos e que a operação os recusa.
- O pacote continua sem dependência gráfica, de navegador ou de Node.
- `bench` repetido. Aumento acima de 25% na análise do projeto no limite volta ao responsável.
- `fixtures.md`, `errors.md` e `project-schema.md` da SPEC-002 sem mudança.
- V1 e V17 aprovados, CI verde, aprovação do responsável e merge antes de qualquer outro PR.

**Tamanho**: os PRs 1 e 3 são os de maior risco. O PR 2 cresceu com a altura em todas as paredes e o nome do projeto, e também tem revisão de tamanho antes de abrir. Se 1a e 1b passarem de um tamanho revisável, ou se a 004.3 ficar pronta bem antes da 004.4, a divisão é levada ao responsável.
