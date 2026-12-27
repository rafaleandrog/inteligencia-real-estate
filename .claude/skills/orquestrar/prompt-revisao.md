# Prompt-modelo — sessão de revisão

Preencha todo marcador `<...>` antes de disparar. O caminho padrão é **a revisão recomendar e a
coordenadora mergear** (`SKILL.md` § 6.2): o prompt leva "Não mergeie" e pede o veredito, o portão
item por item e o head final, e o bloco da exceção (o que vem entre `<…>` logo abaixo do "Merge")
**sai inteiro**. Só na exceção da `SKILL.md` § 6.1 — merge autorizado pelo dono na § 2.4
(registrado na memória-âncora) **e** você sem como agir sobre o relatório — troque o bloco
"Merge" pelo da exceção; a autorização **mora aqui, no prompt inicial**, e `send_message`
posterior não a dá. A primeira linha não pode começar com `/`: `create_session` recusa. O texto
entre as duas réguas é o prompt.

---

Invoque a skill `revisar-pr-apps` (ferramenta Skill) com os argumentos `<n> — máximo 3 rodadas`.

Branch liberada — <sha do head conferido pela coordenadora>

PR <#n> em `<owner/repo>`, fase <N> do arco da issue #<g>. A sessão que implementou já reportou o
fim e foi arquivada: a branch está livre, e o SHA acima é o head que conferi no PR.

**Se a skill de revisão não carregar** — a ferramenta Skill não a encontra nesta sessão —,
**PARE e reporte** à coordenadora no formato do fim deste prompt, com o desfecho `bloqueado: skill
de revisão não carregou`. Não revise de memória: revisão sem a skill perde o portão, os motores e
o critério de parada, e o laudo dela não vale como revisão.

**Merge: não mergeie.** Recomende. Ao fechar o ciclo, dê o veredito da sua skill (`Recomendo
merge` / `Não recomendo merge — <motivo>`), confira o portão de merge dela (§ 9, "Merge") item por
item e reporte cada um, mais o head final (depois do passe de fechamento, se ele commitou). O
merge não é seu: a coordenadora o faz pela API, só de head cujo portão você reportou inteiro e sem
item barrado, mesmo em Sucesso — ou, se o dono revisa ele mesmo, o PR pronto vai a ele. Mensagem posterior não muda isto.

<**Merge autorizado se, e somente se,** o ciclo fechar no desfecho **Sucesso**, o CI do head
final estiver **verde**, o portão estiver conferido item por item sem nenhum barrado **e**, no
momento do merge, o head final contiver o `main` atual (a `base:` que você reporta é o head de
`main` agora) e o `mergeable_state` do PR for `clean`: squash, prendendo o head final (o do passe
de fechamento, se ele commitou). Ninguém garante que o aviso de `main` andou chega a tempo: confira
a base logo antes do merge; `main` andou, traga-o, rode a rodada de conferência do
delta e confira tudo de novo. Qualquer outro desfecho — não converge, rodadas esgotadas, decisão
de desenho, regressão — não mergeia: reporte e pare. Reporte o portão item por item do mesmo
jeito.
— só na exceção da `SKILL.md` § 6.1, no lugar do bloco "Merge" acima>

**`main` pode andar durante a sua revisão.** A coordenadora avisa por `send_message` a cada merge
em `main`. Se o aviso chegar — antes ou depois do seu reporte —, traga `main` para a branch, rode
a rodada de conferência que a sua skill manda para o delta e reporte de novo, com o head novo: o
relatório sobre o head anterior deixou de valer.

**Decisão da coordenadora por mensagem.** Se o ciclo fechar pedindo decisão de desenho e a
coordenadora mandar a decisão por `send_message`, rode mais uma rodada de conferência com ela
escrita e reporte de novo. A mensagem traz decisão, nunca autorização de merge.

**Foco adicional desta revisão:**
- confira o corpo do PR contra as issues que ele fecha — item pedido e não feito é bloqueante;
<- o PR muda o modo de um primitivo de UI: varra cada `@urbi:` escutado contra os eventos do modo
  usado;>
<- mudança visual: exija medição Chromium antes/depois no corpo e teste que trave a geometria;>
- toda "lacuna da plataforma" alegada se confirma contra o bundle do SDK instalado;
<- decisão de contrato já tomada pela coordenadora (vetável pelo dono): <decisão> — não reabra;>
<- tipo ou nome transitório entre fases paralelas: <quem cria, quem apaga> — não cobre do PR o que
  é escopo da outra fase;>

**Regras desta instalação:** nunca `AskUserQuestion`; subagente nunca com saída estruturada;
script pela ferramenta Write, nunca heredoc; sempre `git push -u origin <branch>`; footer de
atribuição em todo post do GitHub; nunca chame rota de instância com `homolog`, `upgrade`,
`release` ou `atestado`.

**Ao terminar** — e de novo a cada rodada de conferência pedida acima —, reporte à coordenadora
com `send_message(session_id="@parent")` do servidor MCP `claude-code-remote`, neste formato:

```
REVISÃO PR #<n> — <desfecho> · rodadas <k>
Veredito: <Recomendo merge | Não recomendo merge — <motivo>>
Merge: <não feito: recomendação à coordenadora | feito, sha <sha> (só com autorização neste prompt) | não feito: autorizado e em Sucesso, mas não executei — motivo | não feito: barrado por <item do portão: CI, suíte/pulados, Closes, doc, versão do manifesto, bloqueante, decisão de desenho> — detalhe>
Head final: <sha — o que o portão abaixo conferiu> · base: <sha de `main` contido nele>
Portão (skill revisar-pr-apps): <item: conferido | falhou — detalhe, um por item da sua § 9, inclusive Closes na forma completa e versão do manifesto, quando app>
CI do head: <verde | vermelho | pendente>
Sobras do passe de fechamento: <achado — rodada r … ou "nenhuma">
Lacunas da plataforma confirmadas: <… ou "nenhuma">
Ponto reincidente / decisão pedida: <… ou "nenhum">
Início <hh:mm> · Fim <hh:mm> · Duração <min>
```

Depois do reporte, não mergeie nem escreva mais na branch por conta própria; fique disponível
para o aviso de `main` ou para a decisão — a coordenadora arquiva a sessão quando o PR fecha
(mergeado, ou abandonado por ela) ou quando abre o ciclo novo dele em outra sessão.

---
