# Contrato: schema JSON, versão 1

Comprimentos em milímetros. Campos não listados são rejeitados. Regras de valor e limites estão em
[data-model.md](../data-model.md).

```jsonc
{
  "schemaVersion": 1,
  "kind": "project", // ou "draft"
  "id": "house-1",
  "name": "Casa de exemplo",
  "unit": "mm",
  "walls": [
    {
      "id": "south",
      "start": {
        "value": { "x": -75, "y": -75 },
        "source": "user",
        "status": "confirmed",
      },
      "end": {
        "value": { "x": 4075, "y": -75 },
        "source": "user",
        "status": "confirmed",
      },
      "thickness": { "value": 150, "source": "plan", "status": "unconfirmed" },
      "height": { "value": 2700, "source": "plan", "status": "unconfirmed" },
      "baseElevation": { "value": 0, "source": "user", "status": "confirmed" },
    },
  ],
  "rooms": [
    {
      "id": "living",
      "name": "Sala",
      "walls": [{ "wallId": "south", "side": "left" }],
    },
  ],
  "openings": [
    {
      "id": "front-door",
      "type": "door", // "door" | "window" | "passage"
      "wallId": "south",
      "offset": { "value": 375, "source": "user", "status": "confirmed" },
      "width": { "value": 900, "source": "user", "status": "confirmed" },
      "height": { "value": 2100, "source": "user", "status": "confirmed" },
      "elevation": { "value": 0, "source": "user", "status": "confirmed" },
    },
  ],
  "virtualBoundaries": [
    {
      "id": "living-kitchen",
      "start": {
        "value": { "x": 3500, "y": -75 },
        "source": "user",
        "status": "confirmed",
      },
      "end": {
        "value": { "x": 3500, "y": 4075 },
        "source": "user",
        "status": "confirmed",
      },
      "roomIds": ["living", "kitchen"],
    },
  ],
  "dimensions": [
    {
      "id": "living-width",
      "from": { "wallId": "west", "side": "left" },
      "to": { "wallId": "east", "side": "left" },
      "value": 4000,
      "source": "plan", // "plan" | "user" | "inferred"
      "status": "confirmed", // "confirmed" | "unconfirmed"
    },
  ],
}
```

O trecho mostra a forma dos campos. Ele não é um projeto válido: faltam paredes.

## Regras

- Todos os campos são obrigatórios, inclusive listas vazias. Não há valor padrão preenchido em silêncio.
- `source` das medidas: `plan`, `user`, `inferred` ou `derived`. As cotas não aceitam `derived`.
- A unidade vale para o documento inteiro, inclusive para as cotas.
- Identificadores são únicos **dentro de cada coleção**.

## Diferenças do rascunho

| Aspecto                                                                  | Projeto                                                                           | Rascunho                          |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | --------------------------------- |
| `kind`                                                                   | `"project"`                                                                       | `"draft"`                         |
| Medida `{ "value": null, "source": null, "status": "unknown" }`          | Rejeitada no nível semântico, com `outcome: "incomplete"` se for o único problema | Aceita, exceto em cotas           |
| Valor finito fora das regras, como espessura negativa                    | Rejeitado                                                                         | Preservado                        |
| Referência inexistente                                                   | Rejeitada                                                                         | Preservada                        |
| Cota com valor não positivo                                              | Rejeitada                                                                         | Preservada, com o erro na análise |
| Identificador repetido, campo inesperado ou limite de segurança excedido | Rejeitado                                                                         | Rejeitado                         |

## Versões

`schemaVersion` é conferida antes do restante. Só `1` é aceita. Não há migração enquanto houver uma só versão.
