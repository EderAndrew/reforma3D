# ADR-0012: Arquivo da casa, versão 2, com objetos de mobília

- **Identificador**: ADR-0012
- **Status**: Aceito (pelo responsável em 2026-12-20)
- **Data**: 2026-12-20

## Contexto

A [SPEC-005](../specs/005-parametric-furniture-decoration/spec.md) põe objetos de mobília na casa. Eles são dado da casa, gravados com o projeto e a aparência, e não passam pelo Geometry Core. A [ADR-0010](0010-aparencia-e-arquivo-da-casa.md) previu: "Futuras camadas, como móveis, exigirão a versão 2 e a leitura da 1". Há gravações e arquivos da versão 1 em uso.

## Problema

Como gravar os objetos sem perder as casas já gravadas, sem migração que possa falhar no meio, e sem que uma versão anterior do app estrague o que não entende?

## Alternativas consideradas

- **Objetos dentro do projeto da SPEC-002**: muda um formato fechado (ADR-0006) e faria cada operação de objeto revalidar a casa (SC-013).
- **Um segundo registro, só de objetos**: os dois podem divergir, como as cores na ADR-0010.
- **Migrar a gravação da versão 1 ao abrir**: grava sem a pessoa ter alterado nada, e uma falha no meio deixaria dois formatos.
- **Envelope versão 2 com `objects`, lendo também a 1**: escolhida.

## Decisão

- O envelope `reforma3d-house` passa à versão 2, com as chaves exatas `format`, `formatVersion`, `project`, `appearance` e `objects`. `objects` é obrigatório, mesmo vazio, em ordem de identidade, com até 200 itens. O contrato está em [`house-file-v2.md`](../specs/005-parametric-furniture-decoration/contracts/house-file-v2.md).
- `readHouse` lê a versão 1 como casa sem objetos (`objects: []`); `writeHouse` escreve sempre a 2. A leitura para na primeira falha, e um objeto inválido recusa a casa inteira (`invalid-objects`, com o índice e sem o nome).
- **Migração em memória**: abrir uma gravação da versão 1 não grava nada. A fila começa como `saved`, com a revisão lida.
- **Primeira gravação**: a primeira alteração confirmada grava a casa inteira na versão 2, no mesmo registro, pela transação que confere a revisão (ADR-0011). Importar ou restaurar um arquivo da versão 1 grava a versão 2 antes de trocar a casa, como toda importação.
- **Falha na primeira gravação**: o registro da versão 1 fica intacto, e a falha aparece como na SPEC-004.
- **Versão anterior do app**: lê a versão 2 como `unsupported-version`. A tela de dado com problema oferece baixar e apagar, e nada é apagado sem a escolha da pessoa.
- **Versão por tipo**: cada objeto guarda `typeVersion`. Uma forma nova de um tipo é outra versão dele, e uma versão desconhecida é recusada (`unknown-type-version`), sem desenhar algo diferente do que foi gravado.
- **Giro em graus inteiros**, de 0 a 359, normalizado antes de gravar. Medidas e elevação em milímetros inteiros; posição em milímetros finitos; `-0` é lido como `0`, para o mesmo estado dar o mesmo texto.
- Sem migração reversa, sem exportar na versão 1 e sem cópia permanente da 1.

## Justificativa

- A casa continua um só texto, protegido por um só leitor (ADR-0010).
- Ler a 1 sem gravar evita escrita que a pessoa não pediu, e a gravação seguinte já é a da versão nova, na transação que existe.
- A versão por tipo deixa as formas evoluírem sem mudar objetos gravados.

## Consequências

- Os testes da versão 1 ficam como estavam, e os da 2 se somam. Testes que usavam "versão 2" como versão desconhecida passam a usar a 3.
- O texto cresce cerca de 300 caracteres por objeto; com 200 objetos, a Casa F fica muito abaixo de `MAX_HOUSE_CHARACTERS`.
- Quem voltar para uma versão anterior do app não abre mais a casa gravada na 2 até atualizar.

## Riscos

- Um tipo removido do catálogo tornaria ilegíveis as casas que o usam: tipos só podem ganhar versões, nunca sair.
- Uma futura camada exigirá a versão 3 e a leitura da 1 e da 2.
