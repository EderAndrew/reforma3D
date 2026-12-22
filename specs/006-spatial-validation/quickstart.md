# Quickstart: conferir a SPEC-006

Guia de validação. Só funciona depois da implementação. Valores em [fixtures.md](contracts/fixtures.md), textos em [ui-spatial.md](contracts/ui-spatial.md).

## Pré-requisitos

Node 26 (`.nvmrc`), `pnpm install`, porta 3000 livre e, para os testes de tela, `pnpm --filter web exec playwright install chromium`.

## Automático

```sh
pnpm exec turbo test --filter=@repo/spatial-validation    # regras, propriedades, contrato e barreiras
pnpm --filter @repo/spatial-validation bench              # K1 a K5 (V-01)
pnpm format:check && pnpm lint && pnpm check-types && pnpm test && pnpm build
pnpm --filter web exec playwright test spatial            # telas desta spec
pnpm test:e2e                                             # tudo, inclusive as specs anteriores
```

Esperado: tudo aprovado, sem mudar valor esperado das SPECs 001 a 005, salvo os testes do aviso trocado (C-01).

## Na tela, em `/visualizacao`

| #   | Passos                                                      | Esperado                                                          | História |
| --- | ----------------------------------------------------------- | ----------------------------------------------------------------- | -------- |
| 1   | Abrir a casa sem móveis                                     | "Nada a conferir: a casa ainda não tem móveis"                    | US-008   |
| 2   | Inserir dois sofás no mesmo ambiente                        | 1 conflito, com os dois nomes e quanto afastar                    | US-001   |
| 3   | Afastar um deles e desfazer                                 | O conflito some e volta. Um anúncio por mudança                   | US-009   |
| 4   | Pôr uma cadeira sob a mesa, sem tocar no tampo              | Nenhum aviso. O painel descreve a relação                         | US-001   |
| 5   | Pôr a televisão na altura do rack e depois 15 cm abaixo     | Encostada; depois, conflito                                       | US-005   |
| 6   | Mover um móvel para dentro de uma parede e ocultar a parede | Conflito com a parede, igual com ela oculta                       | US-002   |
| 7   | Pôr uma cômoda no meio da porta do quarto                   | Porta ocupada em parte, com a largura livre                       | US-003   |
| 8   | Levar um sofá para fora                                     | "Fora dos ambientes e das paredes da casa"                        | US-004   |
| 9   | Abrir um resultado                                          | Traço tracejado. Seleção e câmera iguais                          | US-008   |
| 10  | Arrastar um móvel sobre outro e apertar Esc                 | Aviso de edição; a lista não muda; nada é analisado               | US-009   |
| 11  | Informar 0,60 m em frente a portas, com um armário a 5 cm   | Um ponto de atenção com 0,05 m e 0,60 m. Recarregar apaga o valor | US-003   |
| 12  | Selecionar um sofá e abrir "Espaço em volta"                | Quatro distâncias, com o nome do obstáculo                        | US-006   |
| 13  | Repetir 2, 3 e 9 só com o teclado, e a 360 px               | Tudo alcançável, sem rolagem lateral                              | US-008   |
| 14  | Abrir uma gravação da versão 1, consultar e fechar          | Armazenamento igual byte a byte                                   | US-011   |

## Desempenho e limpeza

Medição na tela com o método da SPEC-005 (`specs/005-parametric-furniture-decoration/validation/performance.md`), comparando com a `main` (SC-013 a SC-016). Depois dos testes de tela, apagar `~/Library/Caches/ms-playwright`, `apps/web/test-results` e `apps/web/playwright-report`.
