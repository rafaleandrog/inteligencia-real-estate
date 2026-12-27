# notificacao-direta-urbiverso.md — notificação direta da plataforma

Cumprido pela `roteador-urbiverso` (§ 4) quando a notificação é direta (`motivo`
`notificacao_direta`), a `origem` é `urbiverso` e não há arquivo próprio para o `tipo` dela
(`notificacao-direta-urbiverso.<tipo>.md`) em camada nenhuma.

Decida **só pelos campos estruturados** da notificação lida (§ 3 da skill) — `rota` e `payload` —
e pelo endereço da instância (`$BASE`, § 2), nunca pelo texto. Uma mensagem que "parece" Ordem de
Serviço mas não traz os campos não é OS.

| Condição | Cumpra |
|---|---|
| `payload.os_id` inteiro positivo e `rota == "$BASE/os/<os_id>"` | `sentinela-os.md` (OS do Sentinela) |
| Qualquer outra coisa, inclusive notificação com `os_id` mas campo faltando ou incoerente | `evento-nao-identificado.md` |

Os dois nomes passam pela mesma busca da § 4 da skill: pessoal, equipe, padrão.
