# ADR-0010: Aparência fora da geometria e arquivo da casa

- **Identificador**: ADR-0010
- **Status**: Aceito
- **Data**: 2026-12-13

## Contexto

A [SPEC-004](../../specs/004-interactive-residential-editor/spec.md) permite pintar cada trecho de parede voltado para um ambiente. O responsável decidiu não guardar cores no Geometry Core, cujo formato é fechado (ADR-0006). A casa precisa ser gravada e trocada por arquivo.

## Problema

Como ligar uma cor a um trecho que não tem identificador, e como guardar geometria e cores sem que uma exista sem a outra?

## Alternativas consideradas

- **Cor no schema do projeto**: leva apresentação ao domínio, e foi recusada.
- **Cor pela posição do trecho**: muda quando a parede muda.
- **Só parede e ambiente**: confunde os dois lados de uma divisória.
- **Dois registros separados**: podem divergir.

## Decisão

- Cor por parede, lado e ambiente, ou lado de fora. Piso, por ambiente. Só o que foi escolhido é guardado, em `#rrggbb`.
- Um envelope versionado, `reforma3d-house`, contém o projeto da SPEC-002 sem mudança e a aparência.
- O navegador e o arquivo usam o mesmo texto e o mesmo leitor.
- Referência inexistente, campo a mais ou cor inválida reprovam a casa inteira.

## Justificativa

- Parede e lado são o que o ambiente já cita para existir, e nenhuma operação do editor muda isso.
- Um só leitor é um só lugar para proteger.

## Consequências

- Inverter uma parede exige trocar também os lados das cores.
- Dois pedaços do mesmo lado no mesmo ambiente têm a mesma cor.
- O envelope e o projeto têm versões próprias.

## Riscos

- Uma futura operação que crie ou remova paredes precisará de regra para as cores.
- Futuras camadas, como móveis, exigirão a versão 2 e a leitura da 1.
