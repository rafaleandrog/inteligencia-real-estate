# evento-nao-identificado.md — notificação sem arquivo próprio

Cumprido pela `roteador-urbiverso` (§ 4) quando nenhum arquivo tem o nome do evento, ou quando
um arquivo de instruções reconhece que a notificação não é dele.

Resuma a notificação em **uma linha** — origem, motivo, tipo e o começo da `mensagem` — e
encerre **sem escrever nada**: nem na instância, nem no GitHub.

A `rota` é endereço de tela do SPA, não de API: **não dê GET nela**. A linha de resumo sai da
notificação **lida** (§ 3), que já foi lida antes do despacho, e nunca do disparo: daqui em diante
**não chame rota nenhuma da instância** — nem de leitura; a identidade, a leitura pelo `id` e a
conferência do guia já foram feitas antes do despacho — e não leia nada fora da notificação lida.

Para tratar um evento que cai aqui, crie o arquivo com o nome dele em `.claude/notificacoes-urbiverso/`
(equipe) ou na skill da conta `notificacoes-urbiverso-pessoal` (pessoal) — ou copie este para lá
e edite, para mudar o que acontece com todo evento sem arquivo.

No resumo final, `Item:` é a linha de resumo.
