# Data Model — SPEC-001 Project Foundation

**Plano**: [plan.md](./plan.md) · **Pesquisa**: [research.md](./research.md)

> **Aviso (FR-042, FR-052).** Nenhuma entidade deste documento é entidade de domínio. O estado e a
> configuração de diagnóstico são **temporários**, existem só para comprovar a integração da stack e
> NÃO DEVEM ser reutilizados como base do futuro modelo de projeto residencial. Nada aqui assume
> uma unidade de medida de domínio (C-1). As distâncias da câmera são unidades de cena do three.js,
> sem significado métrico.

Os schemas ficam em `apps/web/features/diagnostic/diagnostic-config.ts`. Os tipos estáticos são
**derivados** com `z.infer`, sem duplicação manual (FR-050).

---

## 1. `DiagnosticColor` (valor)

| Campo      | Tipo     | Regras                                                                                                                   |
| ---------- | -------- | ------------------------------------------------------------------------------------------------------------------------ |
| _(string)_ | `string` | Hex `#RRGGBB` (6 dígitos). É normalizado para minúsculas antes de validar. Rejeita `#RGB`, nomes CSS, `rgb()` e espaços. |

- **Mensagem de erro**: `"Cor inválida: use o formato #RRGGBB."`
- **Lógica determinística mínima testada (FR-100)**: `normalizeHexColor(input)`, que faz trim e
  converte para minúsculas, sem coerção de outros formatos.

## 2. `DiagnosticPaletteEntry`

| Campo   | Tipo              | Regras                                                                                                   |
| ------- | ----------------- | -------------------------------------------------------------------------------------------------------- |
| `id`    | `string`          | Slug não vazio, único dentro da paleta                                                                   |
| `label` | `string`          | Nome legível em pt-BR, não vazio. É o rótulo acessível, porque a cor nunca é a única informação (FR-034) |
| `hex`   | `DiagnosticColor` | ver §1                                                                                                   |

## 3. `DiagnosticConfig` (configuração validada em tempo de execução)

Fonte dos valores iniciais e aceitáveis do estado de diagnóstico.

| Campo                  | Tipo                       | Regras                                                                                |
| ---------------------- | -------------------------- | ------------------------------------------------------------------------------------- |
| `palette`              | `DiagnosticPaletteEntry[]` | 2–8 itens, `id`s únicos                                                               |
| `initialColorId`       | `string`                   | DEVE existir em `palette`                                                             |
| `initialVisible`       | `boolean`                  | —                                                                                     |
| `camera.position`      | `[number, number, number]` | Cada componente é **finito** (`z.number().finite()`, que rejeita `NaN` e `±Infinity`) |
| `camera.minDistance`   | `number`                   | Finito, `> 0`                                                                         |
| `camera.maxDistance`   | `number`                   | Finito, `> minDistance`                                                               |
| `camera.maxPolarAngle` | `number`                   | Finito, `0 < x < π/2` (impede ver por baixo do chão)                                  |

**Refinamentos** (com `path` apontando para o campo, para que a mensagem identifique o campo,
FR-051):

- `initialColorId ∈ palette[].id`, senão `"initialColorId: cor inicial não existe na paleta."`
- `maxDistance > minDistance`
- `‖camera.position‖` está dentro de `[minDistance, maxDistance]`, para que o enquadramento inicial
  seja alcançável e o reset não "salte".

**Valor padrão** (`DIAGNOSTIC_CONFIG`, validado com `parse` no carregamento do módulo e coberto por
teste):

Paleta alinhada ao visual 3D do design Reforma3D (research R-15). Sálvia e Madeira vêm dos tokens do
Figma (`--primary`, `--wood`). As demais são tons do protótipo:

| id                   | label       | hex       |
| -------------------- | ----------- | --------- |
| `salvia` _(inicial)_ | Sálvia      | `#52796f` |
| `madeira`            | Madeira     | `#c6a98b` |
| `grafite`            | Grafite     | `#505a52` |
| `creme`              | Creme       | `#f3f0e8` |
| `verde-suave`        | Verde suave | `#9db09f` |

O `creme` tem pouco contraste com o fundo e o chão da cena. Fica sob observação na evidência visual
(quickstart V4) e pode ser trocado por um tom do export se o volume não for perceptível.

`initialVisible: true`, `camera: { position: [4, 3, 5], minDistance: 3, maxDistance: 12,
maxPolarAngle: 1.45 }` (‖position‖ ≈ 7,07).

**Formato de erro exposto** (para testes e para a UI):

```ts
type DiagnosticValidationIssue = { field: string; message: string }; // field = path.join(".")
```

Mensagens em pt-BR, sem stack traces nem nomes de biblioteca (SEC-012).

## 4. `DiagnosticState` (store temporária, não persistida)

| Campo                | Tipo                      | Inicial                 | Regras                                   |
| -------------------- | ------------------------- | ----------------------- | ---------------------------------------- |
| `color`              | `DiagnosticColor`         | hex de `initialColorId` | Só aceita hex presente na paleta         |
| `visible`            | `boolean`                 | `initialVisible`        | —                                        |
| `interaction`        | `"idle" \| "interacting"` | `"idle"`                | Enum Zod                                 |
| `cameraResetRequest` | `number` (inteiro ≥ 0)    | `0`                     | Incrementado apenas por `reset()` (R-17) |

**Ações** (todas validam antes de aplicar e são definidas na store vanilla `createDiagnosticStore()`):

| Ação                             | Entrada | Efeito                                                                                   | Inválido                                                               |
| -------------------------------- | ------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `setColor(value: unknown)`       | cor     | Normaliza, valida (hex + pertence à paleta) e aplica                                     | Retorna `{ ok: false, issues }`, **estado inalterado** (FR-041, EC-10) |
| `setVisible(value: unknown)`     | boolean | Valida e aplica                                                                          | idem                                                                   |
| `setInteraction(value: unknown)` | enum    | Valida e aplica. É chamada por `OrbitControls` `onStart`/`onEnd`, nunca por quadro       | idem                                                                   |
| `reset()`                        | —       | Restaura `color`, `visible` e `interaction` aos iniciais e faz `cameraResetRequest += 1` | —                                                                      |

As ações retornam `{ ok: true } | { ok: false; issues: DiagnosticValidationIssue[] }`. Usam
`unknown` como entrada porque valores de controles são entrada externa (SEC-010).

**Transições de `interaction`**: `idle → interacting` (início de órbita/zoom) e
`interacting → idle` (fim). `reset()` força `idle`.

**Fora deste modelo (FR-043, FR-044)**: a posição e o alvo da câmera, o estado do renderer, a
persistência, o histórico e o undo/redo. Uma futura separação em _estado do projeto / estado de UI /
estado de renderização_ não é afetada, porque esta store é isolada em `features/diagnostic` e
descartável.

## 5. Variável de ambiente

| Atributo     | Regras                                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| nome         | `NEXT_PUBLIC_*` = **pública** (embutida no bundle do navegador). Qualquer outro nome = **privada** (somente servidor/build)   |
| documentação | Toda variável aparece em `apps/web/.env.example` com descrição, classificação e **sem valor real**                            |
| validação    | Na primeira variável introduzida: schema Zod, leitura única e erro que nomeia a variável sem expor o valor (EC-11)            |
| turbo        | As que influenciam o build são declaradas em `turbo.json` (`env`), e o lint (`turbo/no-undeclared-env-vars`) reprova omissões |

**Nesta spec**: zero variáveis (R-18).

## 6. Exceção de segurança (registro em `SECURITY.md`)

| Campo           | Regras                                                                  |
| --------------- | ----------------------------------------------------------------------- |
| `id`            | `EXC-NNN`, sequencial                                                   |
| `controle`      | Controle relaxado ou vulnerabilidade aceita (ex.: diretiva de CSP, CVE) |
| `escopo`        | Ambiente(s) e rotas afetados (ex.: somente `NODE_ENV=development`)      |
| `justificativa` | Por que é necessária                                                    |
| `impacto`       | Avaliação do risco residual                                             |
| `tratamento`    | Plano para remover                                                      |
| `revisão`       | Data de revisão (ISO-8601), obrigatória                                 |

**Exceção prevista**: `EXC-001`. CSP em desenvolvimento com `'unsafe-eval'` (script-src) e
`'unsafe-inline'` (style-src). Escopo: somente `next dev`. Revisão: na próxima spec que altere a
CSP, ou em 2027-06-11. **Condicional**: `EXC-002` (`style-src-attr 'unsafe-inline'`), criada só se o
teste de violações de CSP detectar o problema (research R-09).

## 7. ADR (`docs/adr/NNNN-titulo-kebab.md`)

| Campo                     | Regras                                                          |
| ------------------------- | --------------------------------------------------------------- |
| Identificador             | `ADR-NNNN`, sequencial, igual ao prefixo do arquivo             |
| Título                    | Texto curto, igual ao slug do arquivo                           |
| Status                    | `Proposto` · `Aceito` · `Substituído por ADR-NNNN` · `Obsoleto` |
| Data                      | ISO-8601                                                        |
| Contexto                  | Seção obrigatória, não vazia (Constitution, Princípio X)        |
| Problema                  | Seção obrigatória, não vazia (Constitution, Princípio X)        |
| Alternativas consideradas | Seção obrigatória, não vazia (Constitution, Princípio X)        |
| Decisão                   | Seção obrigatória, não vazia (Constitution, Princípio X)        |
| Justificativa             | Seção obrigatória, não vazia (Constitution, Princípio X)        |
| Consequências             | Seção obrigatória, não vazia (Constitution, Princípio X)        |
| Riscos                    | Seção obrigatória, não vazia (Constitution, Princípio X)        |

ADRs desta spec: 0001 (organização do monorepo), 0002 (integração da stack 3D), 0003 (CSP com
nonce). Ver research R-14.

## Design tokens

Fonte normativa: tokens do design Reforma3D exportados do Figma Make (2026-12-11), com a cópia literal
em `docs/design/figma-tokens.css`. O mapeamento completo para o tema shadcn/ui, os contrastes, os
ajustes de acessibilidade (FR-035) e as regras de uso estão em **`docs/design/README.md`**, que é a
referência única. Esta tabela resume o que a implementação (`apps/web/app/globals.css`) DEVE conter:

| Token shadcn                                                       | Valor                            | Origem                                                    |
| ------------------------------------------------------------------ | -------------------------------- | --------------------------------------------------------- |
| `--background`                                                     | `#f7f8f6`                        | Figma `--bg`                                              |
| `--foreground`                                                     | `#202823`                        | Figma `--text`                                            |
| `--card` / `--popover` (+ `-foreground`)                           | `#ffffff` / `#202823`            | Figma `--surface`                                         |
| `--primary` / `--primary-foreground`                               | `#52796f` / `#ffffff`            | Figma `--primary`                                         |
| `--primary-text` _(extra)_                                         | `#41645c`                        | Figma `--primary-hover`. Texto sálvia e hover da primária |
| `--secondary` / `--muted` / `--accent` (+ `-foreground` `#202823`) | `#eef1ed`                        | Figma `--secondary`                                       |
| `--muted-foreground`                                               | `#68736d`                        | Figma `--muted`                                           |
| `--border`                                                         | `#dde3dd`                        | Figma `--border`                                          |
| `--input`                                                          | `#7d8a83`                        | **Derivado** (WCAG 1.4.11, ≥ 3:1). O Figma não define     |
| `--ring`                                                           | `#52796f`                        | Foco do Figma (`outline: 2px solid var(--primary)`)       |
| `--destructive` / `-foreground`                                    | `#c24141` / `#ffffff`            | Figma `--error`                                           |
| `--success` / `-foreground`                                        | `#2e7d55` / `#ffffff`            | Figma `--success`                                         |
| `--warning` / `-foreground`                                        | **`#8a6317`** / `#ffffff`        | **Ajustado** do Figma `#b7791f` (FR-035)                  |
| `--warning-decorative` _(extra)_                                   | `#b7791f`                        | Figma `--warning`, só para ícones e bordas                |
| `--radius`                                                         | `0.75rem`                        | Figma `--radius: 12px`                                    |
| `--shadow-card` _(extra)_                                          | `0 12px 32px rgba(38,53,45,.08)` | Figma `--shadow`                                          |
| `--font-sans`                                                      | Inter (400, 500, 600, 650, 700)  | Figma (`@import` Inter)                                   |

Cada token com par tem `--*-foreground` (FR-030). As **regras de uso** (texto sálvia só via
`--primary-text` e texto colorido nunca sobre `secondary`) estão no README do design e são
fiscalizadas pelo axe (SC-009).

**Cena 3D** (constantes de cena, não tokens de UI, alinhadas ao 3D do protótipo): fundo `#f2f4f1`,
chão `#dde3dd` (Figma `--border`), luz ambiente com intensidade 0.6, luz direcional com intensidade
1.2 e sombra suave de mapa 1024² (estética Minimalist 3D).
