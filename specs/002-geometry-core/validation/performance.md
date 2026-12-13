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

**Não medido nesta etapa**: a Fixture F, as cotas, a validação, a gravação e a leitura, que ainda não existiam. Veja a medição final.

## Medição final — etapa 002.9

**Ambiente**: 2026-12-13, a mesma máquina e as mesmas versões: Apple M4, 16 GB, macOS 27.2.1, Node.js 26.15.0, Vitest 5.1.2.

**Método**: o mesmo, em três execuções seguidas, com outros programas abertos. Antes de medir, o arquivo confere as quantidades, que a planta
não tem erros e que o texto gravado é lido como projeto. O projeto no limite é a planta da primeira medição com 300 cotas, seis por ambiente.
Ele chega ao máximo de paredes, ambientes, aberturas e cotas ao mesmo tempo.

### Análise (`analyzeProject`)

| Planta                       | Paredes | Junções | Ambientes | Aberturas | Cotas | Medianas (ms)         | p99 (ms)              |
| ---------------------------- | ------- | ------- | --------- | --------- | ----- | --------------------- | --------------------- |
| Casa de referência (F)       | 8       | 11      | 5         | 9         | 1     | 0,11 · 0,11 · 0,11    | 0,17 · 0,18 · 0,17    |
| Projeto no limite            | 200     | 111     | 50        | 200       | 300   | 19,40 · 19,55 · 19,53 | 24,15 · 20,78 · 20,44 |
| Projeto no limite, sem cotas | 200     | 111     | 50        | 200       | 0     | 20,11 · 20,15 · 20,21 | 21,30 · 21,79 · 21,27 |
| Grade de 31 × 32             | 63      | 992     | 0         | 0         | 0     | 21,74 · 21,66 · 21,70 | 29,02 · 27,31 · 29,41 |

As cotas não têm custo perceptível: a diferença entre a segunda e a terceira linha, a favor de quem tem mais dados, é variação da medição.

### Validação, gravação e leitura

| Operação             | Casa de referência, 6.967 caracteres | Projeto no limite, 184.457 caracteres | p99 no limite (ms)    |
| -------------------- | ------------------------------------ | ------------------------------------- | --------------------- |
| `validateProject`    | 0,17 · 0,17 · 0,17                   | 25,13 · 25,13 · 25,34                 | 30,57 · 26,57 · 26,10 |
| `serializeProject`   | 0,18 · 0,18 · 0,18                   | 25,26 · 25,35 · 25,42                 | 27,40 · 26,47 · 31,50 |
| `deserializeProject` | 0,19 · 0,19 · 0,19                   | 26,13 · 25,92 · 26,05                 | 29,49 · 28,30 · 29,45 |

As três validam tudo de novo, e quase todo o tempo é a validação. Ler e depois analisar percorre a planta duas vezes.

**Conclusão**: a primeira conclusão continua. Nada justifica estrutura espacial, paralelismo ou Web Worker (NFR-003). Uma casa como a de
referência leva menos de 1 ms em qualquer operação **nesta máquina**. Um projeto no limite passa de um quadro de 16 ms.

**Não medido**: navegadores, outras máquinas, consumo de memória, o limite de 50 limites virtuais (a planta usa 25) e entradas recusadas. Sob um
agente de IA, o Vitest omite as linhas com as medianas: acrescente `--reporter=default`.
