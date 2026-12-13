# Plantas fictícias

Desenhadas pelo projeto em 2026-12-13, para testes futuros com imagens de plantas. **Não representam imóveis reais** nem copiam plantas de terceiros, e por isso podem ser publicadas. Cada uma tem o desenho em SVG e a imagem em PNG.

| Arquivo             | O que exercita                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `planta-ficticia-1` | Quase sem móveis. Sala em L, dois quartos, passagem sem porta e cotas em três lados                                                  |
| `planta-ficticia-2` | Mobiliada. Duas suítes, sala, jantar e cozinha num só ambiente, porta de correr, área descoberta sem paredes e contorno externo em L |

## Valores esperados

Medidas internas, em metros. Todas as paredes têm 0,15 m. As áreas foram feitas à mão e conferidas com o Geometry Core: **nunca as ajuste para igualar a saída de um programa**.

| Planta 1  | Conta                     | Área útil      |
| --------- | ------------------------- | -------------- |
| Quarto 1  | 3,10 × 3,60               | 11,1600 m²     |
| Quarto 2  | 3,10 × 3,05               | 9,4550 m²      |
| Banho     | 1,50 × 1,90               | 2,8500 m²      |
| Cozinha   | 3,40 × 2,70               | 9,1800 m²      |
| Sala      | 5,05 × 3,95 + 1,50 × 0,80 | 21,1475 m²     |
| **Total** |                           | **53,7925 m²** |

Por fora: 8,60 × 7,10 m. São 5 portas, 5 janelas e 1 passagem.

| Planta 2                           | Conta                     | Área útil      |
| ---------------------------------- | ------------------------- | -------------- |
| Suíte 1 e suíte 2, cada uma        | 2,90 × 3,20               | 9,2800 m²      |
| Banho 1 e banho 2, cada um         | 1,30 × 2,20               | 2,8600 m²      |
| Lavanderia                         | 2,40 × 1,70               | 4,0800 m²      |
| Sala, jantar, cozinha e circulação | 6,30 × 3,90 + 2,75 × 1,00 | 27,3200 m²     |
| **Total**                          |                           | **55,6800 m²** |

Por fora: 9,15 × 7,55 m, com a área descoberta. São 7 portas, uma delas de correr, e 7 janelas. A área descoberta não tem paredes e não entra no total.

Portas, janelas e móveis não têm cota no desenho: a posição deles só pode ser medida pela escala.
