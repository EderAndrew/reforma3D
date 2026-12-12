# Fase 11: convergência (T076–T082)

Executado em 2026-12-12, no macOS, com Node 26.15.0.

| Tarefa | Estado                  | Resultado                                                                                                                                             |
| ------ | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| T076   | Concluída               | O matcher do `proxy.ts` isenta só os assets reais. Cinco caminhos parecidos com assets, que devolviam a 404 sem CSP, agora a recebem                  |
| T077   | Concluída               | Botão, rádio e switch distinguem repouso, hover e ativo                                                                                               |
| T078   | Concluída, com ressalva | Safari conferido. **Edge não conferido**, aceito pelo responsável. Ver abaixo                                                                         |
| T079   | Concluída               | `lucide-react` já cumpriu a espera e saiu da lista. `eslint` e `eslint-scope` ficam até 2026-12-12 19:41 UTC, com o motivo em `SECURITY.md` (EXC-003) |
| T080   | Concluída               | Hover do `destructive`: de 4,3:1 para 6,1:1. Pressionado: 7,3:1 (valores calculados; a variante não é usada em tela)                                  |
| T081   | Concluída               | Sem cena, o resumo da região mostra só a referência ao painel                                                                                         |
| T082   | Concluída               | O contorno do botão usa `--input`: 3,4:1 sobre o fundo e 3,6:1 sobre o card                                                                           |

## Testes

Antes da correção, 15 testes novos ou alterados falharam (`security-headers`, `scene-fallback` e
`interaction-states`). Depois, todos passaram. O total da suíte está em [README.md](README.md).

## T078: Safari e Edge

O responsável pelo produto avaliou a página à mão em 2026-12-12, no build de produção (`pnpm start`), e a
aprovou ("Ficou bom"):

| Navegador     | Resultado                                        |
| ------------- | ------------------------------------------------ |
| Safari 27.2   | Aprovado                                         |
| Firefox 162.0 | Aprovado, com as mudanças da fase 11             |
| Edge          | **Não conferido**: não está instalado na máquina |

O roteiro entregue cobria cena, controles, estados, teclado, redimensionamento, 404 e console. A aprovação foi
geral, sem resultado por item, captura nem medição de violações de CSP no Safari. A automação do Safari está
desligada, então não houve teste automatizado nele.

O responsável decidiu concluir a tarefa sem o Edge, que usa o mesmo motor do Chrome, já conferido. O README
continua informando que o Edge não foi conferido.

## T079: prova

Sem a lista de exceções, `pnpm install --frozen-lockfile` falha em um clone com
`ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`, citando só `eslint-scope@9.1.3` e `eslint@10.17.0`.

**Atualização, 2026-12-12 às 20:37 UTC**: a espera venceu, a lista e a EXC-003 foram removidas, e a mesma
instalação em um clone passa (`Lockfile passes supply-chain policies`).

## Verificação de design

- **Chrome DevTools MCP** (build de produção): Lighthouse com 100 em Accessibility, Best Practices, SEO e
  Agentic Browsing. 18 requisições, todas da própria origem, com a fonte em woff2. No console, só o aviso de
  depreciação `THREE.Clock`, que vem das bibliotecas 3D. O snapshot de acessibilidade revelou duas frases
  coladas no resumo da cena ("aproximar.Cor"). Foi corrigido depois do Lighthouse e coberto por teste.
- **`modern-web-guidance`** (`natural-interactions`): cada estado precisa ter aparência distinta, inclusive
  pressionar durante o hover. Atendido e testado.
- **`gemini-frontend-design`**: revisão restrita aos estados. Só tokens existentes, transições com
  propriedades explícitas e movimento reduzido respeitado.

Capturas: `converge-states.png` (três controles em repouso, hover e ativo) e `converge-fallback.png`.
