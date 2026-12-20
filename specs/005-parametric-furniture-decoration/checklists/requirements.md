# Specification Quality Checklist: SPEC-005 — Parametric Furniture & Decoration

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-19
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- **Primeira rodada (2026-12-19)**: três correções feitas antes de marcar os itens. (1) A tabela "Decisões de Produto" repetia o marcador `[NEEDS CLARIFICATION]` e passava do limite de três; agora o marcador fica só no requisito (FR-010, FR-085, FR-100). (2) O SC-012 falava em "código baixado" e passou a descrever o efeito para a pessoa. (3) O SC-016 citava o nome de uma constante e passou a citar o limite em caracteres.
- **Marcadores da primeira rodada (3)**: P-01 composição do catálogo (FR-010), P-02 tipos de apoio (FR-100) e P-03 objetos fora dos ambientes (FR-085). Resolvidos na segunda rodada.
- **Propostas a aprovar**: P-04 a P-15, P-17 a P-22 e P-23 a P-27 têm recomendação, e não decisão. Os requisitos que as citam usam a proposta até a clarificação, e isso está dito no cabeçalho da spec e em "Decisões de Produto".
- **Detalhes técnicos isolados**: como na SPEC-004, nomes de tecnologia e de contratos aparecem só em "Estado Verificado do Repositório", "Restrições Tecnológicas Impostas", "Contrato Atual e o que Muda" e "Decisões Delegadas ao Planejamento", que existem para o plano. Requisitos e critérios de sucesso descrevem comportamento.
- **Critérios com máquina de referência** (SC-012, SC-014, SC-015): seguem o método das specs anteriores, sem prometer desempenho em outras máquinas.
- **Segunda rodada (2026-12-19, depois das decisões P-01 a P-03)**: os três marcadores foram substituídos pelas decisões (FR-010, FR-085, FR-100) e registrados em "Clarifications". Revistos: FR-011, FR-042, FR-086 a FR-088, FR-100 a FR-104, FR-124, FR-131, FR-155, FR-180, US-004, US-012, EC-20, EC-35 a EC-39, EC-51, EC-52, SC-023, Catálogo Aprovado (sem a coluna "Apoio", que deixou de ter sentido com o P-02), Consequências, Limitações, Riscos, Key Entities, Assumptions e Definition of Done. Nenhum marcador resta. Todos os itens passam.
- **Pontos novos (P-23 a P-27)**, surgidos das decisões: plano de referência da elevação, medidas e faixas do catálogo, limite da projeção no chão, organização da lista e trazer de volta um objeto que não se vê. Têm proposta e não bloqueiam o checklist, mas bloqueiam o `/speckit-plan` até serem aprovados (Definition of Done, item 1).
- **"Limites Técnicos"** cita constantes do Geometry Core só para fundamentar os valores, como pediu o P-03. Os requisitos usam os valores, e não os nomes.
- **Terceira rodada (2026-12-19, depois da revisão das propostas)**: registradas as decisões de P-04 a P-15, P-17 a P-23, P-26 e P-27, com os refinamentos de P-08, P-12, P-13, P-15, P-18 e P-25. Revistos: FR-026 a FR-028 (novos), FR-045, FR-051, FR-071, FR-080 a FR-082, FR-088, FR-089 (novo), FR-091, FR-092, FR-103, FR-110, FR-112, FR-120, FR-122, FR-133, FR-154, FR-155, FR-171, US-003, US-009, EC-08, EC-15, EC-21, EC-39, EC-46, EC-53 a EC-57, SC-019, SC-022, SC-024 (novo), "Limites Técnicos" (envelope técnico), "Catálogo Aprovado" (tabelas completas para o P-24), detalhe do P-16 e consequências. Todos os itens continuam passando.
- **Pendentes da terceira rodada**: P-16, P-24, P-28 e P-29. Decididos na quarta rodada.
- **Quarta rodada, encerramento (2026-12-19)**: registradas as decisões de P-16 (A), P-24 (com oito refinamentos), P-25 (definitivo), P-28 (A) e P-29 (A), e mantida a condição do P-15. Revistos ou criados: FR-029, FR-037, FR-038, FR-094, FR-131, FR-155 a FR-157, FR-171, SEC-014, NFR-001, EC-57 a EC-63, SC-004 (27 combinações por tipo), SC-025 a SC-027, tabelas do catálogo (frente fixa nos simétricos, sem proporção imposta, regras comuns), seção "Condições a Verificar" (V-01 a V-11), Assumptions, Limitações e Definition of Done. Sem textos de "proposta" restantes.
- **Consistência conferida**: identificadores sem repetição; toda referência a `FR`, `SEC`, `NFR`, `EC`, `SC` e `V` tem definição; nenhum requisito contradiz P-01 a P-29; nenhum marcador `[NEEDS CLARIFICATION]`. Todos os itens passam.
- **Constitution**: nenhum conflito. Os limites e as condições V-01 a V-11 cobrem Princípios I (sem física nem solucionador), III (1 mm, nada mudado em silêncio), V (envelope e limites em toda leitura) e IX (fidelidade e migração testadas).
- **Quinta rodada (2026-12-19, interpretações aprovadas)**: P-29 (migração só em memória ao abrir; gravação no formato novo só na próxima alteração confirmada e válida, ou em importação ou restauração confirmada) e P-24 (frente pelo eixo de profundidade, estável qualquer que seja a proporção). Atualizados: FR-094, FR-171, EC-57, EC-59, texto do "Catálogo Aprovado", US-005 (cenário 5), US-007 (cenário 6) e os novos SC-028 e SC-029. Identificadores e referências conferidos de novo, sem repetição nem referência sem definição. Todos os itens passam.
- Itens incompletos exigem atualização da spec antes de `/speckit-plan`.
