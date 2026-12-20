# Contrato: casa gravada e arquivo exportado, versão 1

O **mesmo texto** vai para o navegador e para o arquivo (R-11, R-12). Campos não listados são recusados.

```jsonc
{
  "format": "reforma3d-house",
  "formatVersion": 1,
  "project": {
    /* contrato da SPEC-002, sem mudança, com o próprio schemaVersion */
  },
  "appearance": {
    "walls": [
      {
        "wallId": "middle",
        "side": "right",
        "roomId": "bedroom",
        "color": "#c3d9e8",
      },
      {
        "wallId": "south",
        "side": "right",
        "roomId": null,
        "color": "#e6dccb",
      }, // lado de fora
    ],
    "floors": [{ "roomId": "bedroom", "color": "#dcbf9c" }],
  },
}
```

## Regras

- `color`: `#` e seis dígitos hexadecimais minúsculos.
- `walls`: o ambiente precisa citar a parede e o lado. Com `roomId: null`, o lado precisa ter trecho para o exterior. Sem repetição de parede, lado e ambiente.
- `floors`: o ambiente precisa existir. Sem repetição.
- Listas são conjuntos: a ordem não tem significado. São gravadas em ordem de identificador, e a mesma casa dá o mesmo texto.
- Não são gravados: medidas calculadas, histórico, seleção, câmera, modo, data e nome de quem editou.
- Cor padrão é ausência de item.

## Leitura: `readHouse(text: string)`

| Ordem | Confere                                              | Motivo da recusa                    |
| ----- | ---------------------------------------------------- | ----------------------------------- |
| 0     | Só no arquivo: até 4.194.304 bytes, antes de ler     | `too-large`                         |
| 1     | Até 2.097.152 caracteres                             | `too-large`                         |
| 2     | JSON bem formado                                     | `not-a-house`                       |
| 3     | `format`                                             | `not-a-house`                       |
| 4     | `formatVersion`. Só `1`                              | `unsupported-version`               |
| 5     | Campos do envelope                                   | `damaged`                           |
| 6     | `project`, por `validateProject`                     | `invalid-project`, com os problemas |
| 7     | `appearance`: até 5.000 itens, depois campos e cores | `invalid-appearance`                |
| 8     | Referências da aparência                             | `invalid-appearance`                |

A primeira falha para tudo. Nada é corrigido nem aproveitado em parte. `writeHouse` recebe só uma casa já validada e recusa um texto que a leitura recusaria.

## Versões

Uma versão desconhecida é recusada com texto próprio, e o dado é preservado. Uma versão 2 exigirá leitura da 1 e ADR. `formatVersion` e `project.schemaVersion` evoluem em separado.

## No navegador

Banco `reforma3d`, versão 1, depósito `houses`, chave `current`, registro `{ revision: number, text: string }`. `revision` cresce a cada gravação e serve só para reconhecer outra aba. A chave `revision-counter` guarda a maior revisão já usada e não é apagada com a casa, para que uma revisão nunca se repita (ADR-0011, P01).

## Arquivo

Nome `casa-reforma3d-AAAA-MM-DD-HHmm.json`, em horário local de 24 horas, sem o nome nem outro dado do projeto. Não é único no mesmo minuto. Codificação UTF-8. O tipo do arquivo recebido não é conferido. O nome aparece na confirmação, só como texto, e não é prova do conteúdo.
