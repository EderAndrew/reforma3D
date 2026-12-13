# Design Reforma3D — referências

## Procedência

| Item                 | Origem                                                                                                                                                                        |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Protótipo            | Figma Make "Planejamento Residencial 3D"                                                                                                                                      |
| Export do código     | 2026-12-11. O app completo fica **fora** do repositório (decisão SPEC-001, FR-036)                                                                                            |
| `figma-tokens.css`   | Trechos copiados **literalmente** de `src/index.css` do export: import da fonte, `:root`, foco, logo, botões e tipografia de referência. Só as regras base, sem media queries |
| `reforma3d-logo.svg` | Recriação em SVG do logo, que no Make é desenhado em CSS (`.logo-mark`), com a mesma geometria. Estático: sem scripts, handlers nem referências externas                      |
| `references/`        | 10 capturas de tela do protótipo (2026-12-11), listadas abaixo                                                                                                                |
| `floor-plans/`       | Duas plantas fictícias desenhadas pelo projeto, para testes com imagens. Veja o [README](floor-plans/README.md)                                                               |

### Capturas em `references/`

| Arquivo (`Screenshot 2026-12-11 at …`) | Tela                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------- |
| `18.12.44.png`                         | Landing: hero "Planeje sua casa antes de gastar." com prévia 3D           |
| `18.12.57.png`                         | Landing: "Como funciona" (3 passos)                                       |
| `18.13.04.png`                         | Landing: "Precisão que tranquiliza", vista dentro do Figma Make           |
| `18.13.16.png`                         | Landing: "Precisão que tranquiliza", verificação de encaixe               |
| `18.13.25.png`                         | Landing: "Gastos mais previsíveis" e rodapé                               |
| `18.13.39.png`                         | Novo projeto: importar, desenhar ou abrir exemplo                         |
| `18.13.52.png`                         | Importar planta, etapa 1: upload                                          |
| `18.14.01.png`                         | Importar planta: nome do projeto, aviso de privacidade, "Continuar"       |
| `18.14.13.png`                         | Revisar planta: medidas confirmadas, inferidas, ausentes e inconsistentes |
| `18.14.36.png`                         | Editor 3D: ambientes, ferramentas e orçamento estimado                    |

## Como usar

- **Os tokens são normativos.** O `apps/web/app/globals.css` implementa o tema do shadcn/ui a partir
  deles, com os ajustes de acessibilidade abaixo.
- **As capturas e as regras de layout são direção visual, não especificação.** As telas reais são
  definidas pelas specs de cada funcionalidade e podem divergir do protótipo.
- **Os componentes vêm da CLI do shadcn/ui**, nunca do código do Make. Mudar o design significa trocar
  tokens, sem reescrever componentes (FR-032).
- **A acessibilidade prevalece sobre o design** (FR-035, Constitution VII): menor ajuste que atenda ao
  WCAG 2.2 AA, com original e ajustado registrados aqui.

## Mapeamento para o tema shadcn/ui

| Token Figma        | Valor original                   | Token shadcn                            | Valor efetivo                                                           | Nota                                                                                                    |
| ------------------ | -------------------------------- | --------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `--bg`             | `#f7f8f6`                        | `--background`                          | `#f7f8f6`                                                               | —                                                                                                       |
| `--text`           | `#202823`                        | `--foreground`                          | `#202823`                                                               | 14,2:1 (bg)                                                                                             |
| `--surface`        | `#fff`                           | `--card`, `--popover`                   | `#ffffff`                                                               | —                                                                                                       |
| `--primary`        | `#52796f`                        | `--primary`                             | `#52796f`                                                               | Preenchimentos. Texto branco 4,86:1                                                                     |
| `--primary-hover`  | `#41645c`                        | hover de `--primary` + `--primary-text` | `#41645c`                                                               | **Texto sálvia** (eyebrows, links): 5,8–6,6:1 em qualquer fundo                                         |
| `--secondary`      | `#eef1ed`                        | `--secondary`, `--muted`, `--accent`    | `#eef1ed`                                                               | —                                                                                                       |
| `--muted`          | `#68736d`                        | `--muted-foreground`                    | `#68736d`                                                               | 4,6:1 (bg) · 4,9:1 (card) · **4,3:1 sobre `secondary` ✘**                                               |
| `--border`         | `#dde3dd`                        | `--border`                              | `#dde3dd`                                                               | Decorativo (1,2:1)                                                                                      |
| —                  | —                                | `--input`                               | `#7d8a83`                                                               | **Derivado** (WCAG 1.4.11): contorno de controles ≥ 3:1 (3,4 bg · 3,6 card). O Make não define          |
| foco (`--primary`) | `#52796f`                        | `--ring`                                | `#52796f`                                                               | Anel de 2 px, 4,6:1 (bg)                                                                                |
| `--success`        | `#2e7d55`                        | `--success`                             | `#2e7d55`                                                               | Texto branco 5,0:1 · 4,7:1 (bg) · **4,4:1 sobre `secondary` ✘**                                         |
| `--warning`        | `#b7791f`                        | `--warning`                             | **`#8a6317`**                                                           | **Ajustado** (FR-035): o original dá 3,2–3,6:1. Ajustado: 5,1 (bg) · 4,8 (secondary) · texto branco 5,4 |
| `--warning`        | `#b7791f`                        | `--warning-decorative`                  | `#b7791f`                                                               | Original mantido **só** para ícones e bordas ao lado de texto (≥ 3:1)                                   |
| `--error`          | `#c24141`                        | `--destructive`                         | `#c24141`                                                               | Texto branco 5,1:1 · 4,8:1 (bg) · **4,5:1 sobre `secondary` ✘** (4,47)                                  |
| `--wood`           | `#c6a98b`                        | cor de cena "Madeira"                   | `#c6a98b`                                                               | Não é token de UI                                                                                       |
| `--radius`         | `12px`                           | `--radius`                              | `0.75rem`                                                               | Os botões do Make usam 9px, e alguns cards 20px                                                         |
| `--shadow`         | `0 12px 32px rgba(38,53,45,.08)` | sombra de cards e painéis               | igual                                                                   | —                                                                                                       |
| Fonte              | Inter 400/500/600/650/700        | `--font-sans`                           | Inter via `next/font/local` (`InterVariable.woff2` versionado, OFL-1.1) | Sem rede no build nem em runtime (FR-003, SEC-050)                                                      |

## Regras de uso (fiscalizadas pelo axe nos testes E2E)

1. Texto sálvia usa sempre `--primary-text` (`#41645c`), nunca `--primary`.
2. Sobre `--secondary`/`--muted`/`--accent`, o texto usa `--foreground` ou `--primary-text`. As cores
   `--muted-foreground`, `--success` e `--destructive` aparecem sobre essas superfícies só como ícone
   ou borda, nunca como texto.
3. `--warning` (ajustado) é usado para texto e preenchimentos. `--warning-decorative` (original), só
   para ícones e bordas.
4. Status sempre combina ícone e texto, nunca só cor (FR-034).
