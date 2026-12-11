# Evidência — US4: Validar estado e schemas

Data: 2026-12-11 · Branch: `001-project-foundation` · Node v26.15.0 · Vitest 5.1.2 (ambiente `node`)
· Zod 4.6.7 · Zustand 5.1.0

Quickstart V6: `pnpm --filter web test`, sem navegador e sem GPU.

## T035–T036: testes escritos primeiro (vermelho)

Comando `pnpm test`, antes de existirem `diagnostic-config.ts` e `diagnostic-store.ts`. Código de
saída **1**:

```text
FAIL features/diagnostic/diagnostic-store.test.ts
Error: Cannot find module './diagnostic-config' imported from .../diagnostic-store.test.ts
Test Files  2 failed (2)
     Tests  no tests
web#test: ... exited (1)
```

## T037–T038: implementação (verde)

`pnpm test` depois da implementação. Código de saída **0**:

```text
Test Files  2 passed (2)
     Tests  69 passed (69)
```

`pnpm lint`, `pnpm check-types`, `pnpm format:check` e `pnpm build`: código de saída **0**.

## Cobertura dos cenários de aceitação (spec US-004)

| Cenário                                                           | Testes                                                                                                                                                                                               |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Alterar a cor com valor válido                                 | `setColor` › aplica um hex válido da paleta; normaliza antes de validar                                                                                                                              |
| 2. Restaurar todas as propriedades                                | `reset` › restaura todas as propriedades e incrementa `cameraResetRequest`; só `reset()` incrementa; notifica assinantes                                                                             |
| 3. Dados válidos aceitos e tipados                                | `DIAGNOSTIC_CONFIG` é válido e tipado (`expectTypeOf`: `DiagnosticConfig`, `[number, number, number]`, `boolean`); paleta e câmera do data-model; hex normalizado                                    |
| 4. Dados inválidos rejeitados com mensagem que identifica o campo | Tipo errado (`initialVisible`, raiz), cor malformada (`#abc`, `red`, `rgb()` em `palette.1.hex`), campo ausente (`initialColorId`, `camera.maxPolarAngle`), `NaN`/`±Infinity` em `camera.position.N` |
| 5. Valor inválido não altera o estado                             | `setColor` (fora da paleta, `#abc`, `red`, `rgb()`, número, `null`, `undefined`, objeto), `setVisible` e `setInteraction` inválidos: `getState()` continua sendo **o mesmo objeto** (`toBe`)         |

Também cobertos (data-model §2–3): `camera.minDistance ≤ 0`, `camera.maxDistance ≤ minDistance`,
`‖camera.position‖` fora de `[minDistance, maxDistance]`, `camera.maxPolarAngle` fora de (0, π/2)
incluindo os limites, `initialColorId` fora da paleta (mensagem literal do data-model), paleta com 1
e com 9 itens, `id` duplicado (`palette.2.id`), `id` vazio e `label` vazio ou só com espaços.

Todas as mensagens de rejeição são verificadas como não vazias e sem `zod`, `Invalid input`,
`expected`, `received` nem trechos de stack (SEC-012). Isso vem de um mapa de erros pt-BR passado em
cada `safeParse`, sem alterar a configuração global do Zod.

## Decisões e desvios

- **`z.number()` em vez de `z.number().finite()`**: no Zod 4, `z.number()` já rejeita `NaN` e
  `±Infinity`, e `.finite()` é um no-op obsoleto. Os testes de `NaN` e `Infinity` confirmam a
  rejeição, com a mensagem "Deve ser um número finito.".
- **Espaços em cor**: `normalizeHexColor` faz trim (data-model §1), então `" #C6A98B "` é aceito como
  `#c6a98b`. Espaço interno (`#52 796f`) é rejeitado.
- **`field` de item da paleta**: o erro aponta para o índice (`palette.2.id`), conforme
  `path.join(".")`.
- **Exportações extras**: `validateDiagnosticConfig`, `validateDiagnosticColor` e `validateWith`
  (o helper ZodError → `DiagnosticValidationIssue[]`), usado também pela store.
- **Isolamento (FR-042–FR-044)**: os dois arquivos têm o cabeçalho "TEMPORÁRIO — não é contrato de
  domínio". A store não tem persistência, histórico, câmera nem middleware, e um teste fixa as chaves
  do estado. Cada `createDiagnosticStore()` é uma instância isolada (research R-17).
