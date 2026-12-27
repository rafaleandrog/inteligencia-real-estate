# notificacao-direta-urbiverso.apps.guia_notificacoes_alterado.md — o guia de notificações de uma app mudou

Cumprido pela `roteador-urbiverso` (§ 4) quando a notificação lida (§ 3 da skill) é direta da
plataforma — `origem` `urbiverso`, `motivo` `notificacao_direta` — com `tipo`
`apps.guia_notificacoes_alterado`: o `guia_notificacoes.md` de uma app foi publicado pela primeira
vez ou mudou de `contrato`.

Decida **só pelos campos estruturados** do `payload` da notificação lida, nunca pelo texto da
`mensagem`. Estes arquivos só **registram**: o que fazer com o aviso é de quem o recebe.

## 1. Conferir os campos

O `payload` precisa trazer:

- `slug` — texto não vazio, o identificador da app;
- `guia_contrato` — inteiro positivo, o contrato atual do guia;
- `guia_versao` — inteiro positivo, a versão atual do guia;
- `guia_contrato_anterior` — `null` (primeira publicação) ou inteiro positivo diferente de
  `guia_contrato`.

Campo faltando, de outro tipo ou incoerente (`guia_contrato_anterior` igual a `guia_contrato`, por
exemplo): cumpra `evento-nao-identificado.md`, pela mesma busca da § 4 da skill, e não registre
nada daqui.

## 2. O que fazer

Nada além de registrar. **Não escreva** na instância nem no GitHub, **não chame rota nenhuma** —
nem de leitura, nem a `api` da notificação —, não mude a convenção registrada da app e não tome
decisão em nome de quem recebe o aviso.

No resumo final, `Item:` diz, só com os campos do `payload`:

- `guia_contrato_anterior` nulo: `a app <slug> publicou o guia de notificações — contrato <guia_contrato>, versão <guia_versao>`;
- caso contrário: `o guia de notificações da app <slug> mudou de contrato — de <guia_contrato_anterior> para <guia_contrato>, versão <guia_versao>`.

Para tratar o aviso de outra forma — reler o guia, conferir a convenção da app —, crie o arquivo
com o nome do evento em `.claude/notificacoes-urbiverso/` (equipe) ou na skill da conta
`notificacoes-urbiverso-pessoal` (pessoal) — ou copie este para lá e edite.
