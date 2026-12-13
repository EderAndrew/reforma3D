# Medições de desempenho

Registro do NFR-004. Os números valem só para a máquina, o método e a data abaixo. **Não são meta nem promessa** (SEC-008).

## Primeira medição — etapa 002.5

**Ambiente**: 2026-12-12, Apple M4, 16 GB, macOS 27.2.1, Node.js 26.15.0, Vitest 5.1.2 (tinybench).

**Método**: `pnpm --filter @repo/geometry bench`, com `packages/geometry/bench/analyze.bench.ts`. Cada caso chama `analyzeProject`
com a planta já montada: 0,5 s de aquecimento e 2 s de medição. O comando foi executado três vezes seguidas, com outros programas
abertos. Antes de medir, o próprio arquivo confere as quantidades e que a planta não tem erros, porque uma planta recusada seria
rápida e não mediria nada.

| Planta sintética | Paredes | Junções | Ambientes | Limites virtuais | Aberturas | Superfícies | Medianas (ms)         | p99 (ms)              |
| ---------------- | ------- | ------- | --------- | ---------------- | --------- | ----------- | --------------------- | --------------------- |
| Planta no limite | 200     | 111     | 50        | 25               | 200       | 452         | 19,39 · 19,26 · 19,45 | 20,85 · 21,46 · 21,37 |
| Grade de 31 × 32 | 63      | 992     | 0         | 0                | 0         | 3.724       | 21,84 · 21,18 · 21,69 | 29,48 · 28,26 · 30,12 |

- **Planta no limite**: 90 espaços de 3,00 m entre eixos, uma parede por lado e uma divisória, com uma abertura em cada parede. Chega
  ao máximo de paredes, ambientes e aberturas ao mesmo tempo.
- **Grade**: poucas paredes e quase 1.000 junções, o caso adverso da R-09. Não declara ambientes.

**Sobre o método**: por padrão, o Vitest mede o código transformado por ele e avisa que isso distorce o resultado. O script usa
`--experimental.viteModuleRunner=false`, que carrega os arquivos pelo Node. Sem essa opção, os tempos foram de cerca de 30 e 39 ms.

**Conclusão**: nenhuma estrutura espacial, paralelismo ou Web Worker se justifica com estes números (NFR-003). No navegador, uma
chamada síncrona deste tamanho passa de um quadro de 16 ms. Quem usar a análise durante uma interação deve medir no próprio contexto.

**Não medido**: a Fixture F, o projeto no limite com cotas, a validação, a gravação e a leitura. Ainda não existem e entram na etapa
002.9. O navegador também não foi medido.
