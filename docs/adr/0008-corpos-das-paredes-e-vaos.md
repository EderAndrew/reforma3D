# ADR-0008: Corpos das paredes no Geometry Core e vãos por faixas

- **Identificador**: ADR-0008
- **Status**: Aceito
- **Data**: 2026-12-13

## Contexto

A análise do Geometry Core informa as faces das paredes, mas não a forma em planta de cada uma nem onde elas se tocam. Sem isso não dá para fechar topos, mostrar a parte que sobra de uma parede mais
alta ou ocultar uma parede sem deixar buraco na vizinha. O responsável pediu para não duplicar regras geométricas no renderer.

## Problema

De onde vem o volume de cada parede, e como abrir os vãos nele?

## Alternativas consideradas

- **Derivar no renderer**: repete a descoberta de junções.
- **Uma caixa por parede**: volumes sobrepostos e cintilação nos encontros.
- **União de polígonos e operações booleanas**: exigem biblioteca e perdem a ligação com a parede, como já visto na [ADR-0005](0005-paredes-juncoes-e-ambientes.md).

## Decisão

- A análise ganha `wallBodies`: polígonos que cobrem a região das paredes sem sobreposição, com lados que são superfície ou contato.
- Duas paredes que terminam juntas dividem o canto. Onde uma passa, ela fica com o miolo. Entre várias, vence a mais grossa e, em empate, a de menor identificador.
- Cada desconto de abertura passa a informar o trecho do vão na face. As primitivas ganham o ponto mais interno de um polígono.
- O renderer corta cada face em faixas nas bordas dos vãos e constrói as superfícies internas diretamente.

## Justificativa

- Os cantos já são calculados no percurso das faces. A extensão só os entrega.
- Um protótipo somou exatamente a região das paredes em 28.312 plantas geradas.
- Vãos são retângulos alinhados à parede, e a área desenhada pode ser comparada com a líquida.

## Consequências

- A extensão só acrescenta campos. Schema, erros, limites e valores esperados da SPEC-002 não mudam.
- A escolha do dono do miolo é de representação. Nenhuma medida existente depende dela.
- Uma parede vizinha de outra oculta termina em corte diagonal no canto.

## Riscos

- `wallBodies` pode ser confundido com a área ocupada por paredes, que continua não calculada. A documentação faz a distinção.
- A análise fica um pouco mais cara. O `bench` é repetido.
