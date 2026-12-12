# Quickstart de validação — SPEC-001 Project Foundation

Guia para **provar** que a fundação funciona de ponta a ponta. Os resultados (comandos, saídas,
capturas) são registrados em `specs/001-project-foundation/validation/` (FR-124). Os detalhes de
comportamento estão nos contratos:
[comandos](./contracts/commands.md) · [UI](./contracts/ui-diagnostic-page.md) ·
[cabeçalhos](./contracts/security-headers.md).

## Pré-requisitos

- Node.js **26.x** (`.nvmrc`). Com nvm/fnm: `nvm use`.
- pnpm (qualquer versão recente). O projeto adota automaticamente a versão fixada em
  `packageManager`.
- Chrome ou Firefox desktop com aceleração gráfica, para a evidência visual.
- Opcional: Docker, para rodar o gitleaks localmente.

Nenhum banco de dados, contêiner, serviço externo ou credencial é necessário (FR-003).

## V1 — Ambiente (US-001 · SC-001, SC-002)

```sh
git clone <repo> && cd reforma3D
pnpm install
git status --porcelain pnpm-lock.yaml   # esperado: saída vazia
pnpm dev                                 # esperado: http://localhost:3000 responde
```

- Sem nenhum `.env*` local, a aplicação abre normalmente (US-001 cenário 5).
- **Versão incompatível (EC-01)**: com Node 24 ou 22 ativo, `pnpm install` falha com mensagem
  citando `engines` e a faixa `>=26 <27`.
- Cronometrar o clone até a página aberta seguindo só o README: deve levar ≤ 15 min, sem contar
  downloads (SC-001).

## V2 — Verificações de qualidade (US-006 · SC-003, SC-004)

```sh
pnpm format:check && pnpm lint && pnpm check-types && pnpm test && pnpm build && pnpm test:e2e
```

Esperado: tudo verde, zero avisos.

**Prova de falha (6 de 6)**: introduzir cada violação numa cópia de trabalho, confirmar que só a
verificação correspondente falha (apontando arquivo e linha) e reverter.

| Categoria      | Violação sugerida                                        | Comando que deve falhar |
| -------------- | -------------------------------------------------------- | ----------------------- |
| Formatação     | Indentação errada num `.tsx`                             | `pnpm format:check`     |
| Lint           | `eval("1")` (SEC-011)                                    | `pnpm lint`             |
| Tipo           | `const n: number = "a"`                                  | `pnpm check-types`      |
| Teste unitário | Inverter a asserção de rejeição de `NaN`                 | `pnpm test`             |
| Build          | Import de módulo inexistente                             | `pnpm build`            |
| E2E            | Trocar o texto do botão "Restaurar configuração inicial" | `pnpm test:e2e`         |

## V3 — Página e interface (US-002)

Com `pnpm build && pnpm start`, abrir `http://localhost:3000`:

1. Título e heading em pt-BR e componentes estilizados (US-002 cenário 1).
2. Percorrer tudo com `Tab`: foco visível em cada controle e o radiogroup navegável por setas (EC-17).
3. Abrir `/nao-existe`: página 404 com link "Voltar ao início" (cenário 4).
4. DevTools → Console: nenhum erro, nem de hidratação (cenário 3, SC-008).
5. DevTools → Network: só requisições a `localhost:3000` (SC-012).
6. **Erro controlado** (US-002 cenário 5, FR-022): em `pnpm dev`, inserir temporariamente
   `throw new Error("teste")` no render de `diagnostic-panel.tsx` e recarregar. Aparece "Algo deu
   errado" com "Tentar novamente", sem mensagem, stack nem caminho. Reverter e anexar a captura.

## V4 — Cena 3D (US-003 · SC-005, SC-006) — evidência visual obrigatória

Em navegador com aceleração gráfica, **gravar a tela** enquanto:

1. Confere o chão, o objeto de cantos suavizados em cor sólida, o fundo neutro e o volume perceptível.
2. Arrasta, e a câmera orbita. Usa a roda, e a câmera aproxima e afasta até os limites, sem
   atravessar o objeto nem passar por baixo do chão.
3. Escolhe "Madeira" no painel, e a cor muda de imediato.
4. Desliga "Mostrar objeto", e o objeto some. Liga de novo.
5. Clica "Restaurar configuração inicial", e a cor (Sálvia), a visibilidade e o enquadramento voltam.
6. Redimensiona a janela, e a cena se ajusta sem distorção (EC-07).

Salvar como `validation/scene-chrome.webm` e `validation/scene-firefox.webm` (ou capturas
equivalentes), anotando o navegador, a versão e o SO.

**Renderização sob demanda (SC-010)**: DevTools → Performance → gravar 5 s com a cena parada.
Nenhum _frame_ com trabalho de GPU após a carga. Anexar a captura (complementa o teste E2E
automatizado).

**Memória gráfica (SC-011)**: repetir 10× o ciclo "/" → `/nao-existe` → "Voltar ao início". No
Chrome (`chrome://gpu` ou Memory), o consumo não cresce de forma contínua. Anexar a captura.

## V5 — Incompatibilidade gráfica (US-005 · SC-007)

- **Automatizado**: os testes E2E `scene-fallback` e `context-loss` passam em `pnpm test:e2e`.
- **Manual**: Chrome → `chrome://settings` → desativar "Usar aceleração gráfica quando disponível"
  (ou Firefox `webgl.disabled=true`) e recarregar. Aparece a mensagem alternativa em pt-BR, sem
  termos técnicos, e o painel continua funcionando. Anexar uma captura.

## V6 — Estado e schemas (US-004)

```sh
pnpm --filter web test
```

Esperado: os casos de aceitação e rejeição (tipo errado, cor malformada, campo ausente, `NaN`,
`Infinity`), a alteração de cor, a restauração e "valor inválido não altera o estado" passam, sem
navegador.

## V7 — Segurança (US-007 · SC-013, SC-014)

```sh
pnpm build && pnpm start &
curl -sI http://localhost:3000/ | grep -iE 'content-security|x-content-type|referrer|permissions|x-frame|strict-transport|x-powered'
pnpm run audit && pnpm licenses:check
docker run --rm -v "$PWD:/repo" ghcr.io/gitleaks/gitleaks:<versão> git /repo   # opcional
```

Esperado: os cabeçalhos conforme o [contrato](./contracts/security-headers.md), sem `X-Powered-By`.
O audit não mostra críticas nem altas sem exceção, e o gitleaks retorna "no leaks found". Revisar
`SECURITY.md` contra o SEC-060 (superfície, fronteiras, controles, não aplicáveis, riscos, exceções,
reporte privado).

## V8 — CI (US-006 cenário 3 · FR-110)

Abrir um PR a partir da branch `001-project-foundation`. Esperado: os jobs `quality`, `e2e` e
`security` executam no GitHub e passam. Um commit com violação proposital reprova o job
correspondente. Registrar os links das execuções em `validation/ci.md`.

## V9 — Escopo (SC-015)

Conferir que não existem: `apps/docs`, `packages/ui`, rotas de API, Server Actions, IndexedDB,
GLTF/GLB, chamadas de IA, paredes ou móveis, nem diretórios vazios de domínios futuros.
