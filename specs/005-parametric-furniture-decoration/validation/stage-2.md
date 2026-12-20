# Validação da etapa 005.2

## Phase 4 — Foundational da tela (T042 a T047)

- **Store e seleção (T042)**: `Selection` ganhou `object`; `existsIn` passou a receber a casa. Desfazer e refazer limpam a seleção do objeto que deixa de existir, e uma alteração de objeto não troca `scene`, `sceneVersion`, `description` nem `viewpoints` (SC-013).
- **Geometria e cor (T043)**: só a posição e a normal são compartilhadas entre objetos de mesmo tipo, versão e medidas. A cor por vértice é de cada objeto, porque dois objetos iguais podem ter cores diferentes. É um desvio de detalhe do texto de R-08, que fala em uma geometria memorizada.
- **Camada (T044)**: `FurnitureLayer` fica fora de `HouseModel`. Dois materiais compartilhados: o fosco e o `flush`, com `polygonOffset`, usado quando a elevação é 0. O contador de reconstruções da casa não foi criado: o app não expõe nada para os testes (regra de `visualization-lifecycle.spec.ts`), e a contagem será pela sonda de WebGL nos E2E das histórias.
- **Seleção e destaque (T045, T046)**: `elementAt` traduz `role: "object"`. O destaque é o volume de `frameOf` (12 arestas) e a seta da frente no chão.
- **Sombras (T047)**: o mapa é refeito quando a referência de `objects` muda.
- **Dependência**: `@repo/furniture` foi declarada em `apps/web/package.json`. É pacote do workspace, sem dependência externa nova (R-19).

### Conferência no navegador (Chrome, build de produção)

Casa F com os 20 objetos, aberta por arquivo versão 2. Os objetos aparecem com a forma real e as sombras; clicar no sofá o seleciona com o destaque e a seta; o tapete no piso não tremula na visão 3D. Console sem erro (só o aviso `THREE.Clock` do Three.js).

**T100 continua aberta**: faltam o tapete elevado, a vista de baixo, as vistas superior e interna e a conferência de que mudar a elevação não cria material, que dependem da tela de elevação (US-004).
