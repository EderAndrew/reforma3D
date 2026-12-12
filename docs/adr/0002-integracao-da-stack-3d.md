# ADR-0002: Integração da stack 3D

- **Identificador**: ADR-0002
- **Status**: Aceito
- **Data**: 2026-12-12

## Contexto

A constituição define Three.js, React Three Fiber (R3F) e Drei para o 3D. A cena da
[SPEC-001](../../specs/001-project-foundation/spec.md) é só de diagnóstico, mas o modo como ela se integra
ao Next.js será herdado pelas próximas. WebGL só existe no navegador, pode faltar no dispositivo e pode ser
perdido durante o uso. O código 3D é pesado, e a interface convencional precisa funcionar sem ele.

## Problema

Como carregar, renderizar e encerrar uma cena 3D em uma aplicação Next.js sem quebrar a hidratação, sem
gastar GPU à toa e sem deixar a pessoa sem interface quando o 3D falha?

## Alternativas consideradas

- **Renderizar a cena também no servidor**: não há WebGL no servidor, e o resultado divergiria na
  hidratação.
- **Incluir o código 3D no pacote principal**: todos baixariam o 3D, mesmo quem não pode usá-lo.
- **`frameloop="always"`**: desenha sem parar, com a cena imóvel, e gasta bateria.
- **Guardar a câmera na store**: re-renderiza a interface durante a órbita.
- **R3F 10**: ainda em versão alpha/beta.
- **Suportar WebGL 1**: o Three.js atual exige WebGL 2.

## Decisão

1. **Só no cliente e sob demanda**: `SceneSlot` detecta WebGL 2 depois da montagem. Se houver suporte,
   baixa a cena com `next/dynamic` e `ssr: false`. Um placeholder com a mesma caixa evita deslocamento.
2. **Renderização sob demanda**: `frameloop="demand"`, sem damping. Um quadro novo surge por mudança de
   props, por interação com a câmera ou por `invalidate()`.
3. **Alternativa visual**: sem WebGL 2, com erro na cena ou sem recuperação do contexto, aparece uma
   mensagem em pt-BR e os controles convencionais continuam ativos. Um error boundary contém a falha na
   região da cena e, quando ela ocorre, oferece "Tentar novamente".
4. **Perda de contexto**: a cena avisa, chama `preventDefault()` para permitir a restauração e espera 5
   segundos antes de mostrar a alternativa.
5. **Recursos**: objetos declarados em JSX, para que o R3F os descarte na desmontagem. Listeners e prazos
   são removidos no cleanup do efeito.
6. **Versões**: React `19.3.1`, dentro do limite `<19.4` imposto pelo R3F 9.8.2.

## Justificativa

- A detecção antes do download poupa rede e mantém a interface independente do 3D.
- Uma cena de planta fica parada a maior parte do tempo. Desenhar só quando algo muda atende à constituição
  e é verificável: zero quadros em 5 segundos.
- A cena é criada a cada tentativa porque o `next/dynamic` memoriza a falha. Com uma instância única, "Tentar
  novamente" nunca se recuperaria de uma queda de rede.

## Consequências

- Toda mudança imperativa na cena precisa chamar `invalidate()`, senão não aparece.
- Animações contínuas exigirão uma decisão própria.
- A CSP e a regra de não acessar terceiros proíbem os recursos do Drei que baixam arquivos de CDN, como
  presets de `Environment` e a fonte padrão de `Text`.
- A cena não é acessível por si só. Informações e controles precisam existir também fora do canvas.
- A CI usa WebGL por software, o que prova comportamento, mas não aparência. Mudança visual exige evidência
  em navegador com GPU.

## Riscos

- **Teto do React**: atualizar para a 19.4 exige antes uma versão do R3F que a suporte. O Dependabot pode
  propor a atualização isolada, que deve ser recusada.
- **Cenas maiores**: esta cena não mede o custo de uma casa inteira. Orçamento de desempenho, instancing e
  LOD ficam para a spec que trouxer essa necessidade.
- **Limite de contextos WebGL por página**: manter um único canvas por tela enquanto possível.
- **Aviso de `THREE.Clock` obsoleto**, emitido pelo próprio R3F: sem efeito hoje. Pode virar erro em uma
  versão futura do Three.js.
