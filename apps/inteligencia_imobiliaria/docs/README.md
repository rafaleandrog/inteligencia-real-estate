---
titulo: Inteligência Imobiliária
descricao: Oferta, mercado e território do mercado imobiliário do DF, com dado rastreável.
---

# Inteligência Imobiliária

A app reúne, numa instância UrbiVerso, o que o site público de inteligência imobiliária
(`rafaleandrog/inteligencia-real-estate`) mostra hoje, com cadastro próprio e ligação ao
núcleo imobiliário da plataforma. O desenho completo está em `docs/SPEC_URBIVERSO.md` do
repositório; o recorte da primeira versão, em `docs/MVP_PROPOSTA.md`.

## Para quem usa

- **Início** (`/`): atalhos para as áreas que já existem. As demais aparecem como "em construção".
- **Cadastro** (`/cadastro`): anúncios, lançamentos, âncoras, contornos (KML/KMZ ou desenho),
  localidades e fontes, cada aba com lista filtrável, ficha, histórico, "Baixar CSV", "Importar CSV" e
  "Baixar modelo". Editar e remover exigem o papel **curador** (fontes: **operador**).
  - **Atributos**: o catálogo de parâmetros que a equipe acrescenta aos objetos sem release
    (número com unidade, texto, data, sim/não ou opção). Cada ficha de anúncio, lançamento, âncora e
    contorno ganha o bloco "Atributos", por grupo, com fonte e data. As listas filtram por faixa
    (`atr_<codigo>_min`/`_max`) e o CSV traz uma coluna `atr_<codigo>` por atributo ativo.
  - **Vínculos com o núcleo**: contornos e lançamentos se ligam a lote, gleba, unidade,
    parcelamento ou incorporação do módulo imobiliário. A ficha mostra, separado, o que o núcleo
    devolve agora ("cadastro oficial · lido agora") e o que é da pesquisa ("app"); nada do núcleo é
    copiado. A aba lista todos os vínculos e os que não resolvem (removido no núcleo ou sem
    permissão de leitura).
- **Mapa** (`/mapa`): a camada **Núcleo** desenha os objetos vinculados pela geometria da própria
  app, com o selo; o traçado oficial do lote fica para quando o SDK publicar o módulo `geo`.
  As camadas **Grade territorial** (métrica escolhida, legenda por classe e procedência; clicar numa célula mostra o valor) e **Centralidade viária** começam desligadas. A grade lê `GET /celulas/catalogo` e `GET /celulas/mapa?conjunto&metrica&ano`.
- **Estudos de área** (`/estudos`): áreas por desenho, por ponto, por KML/KMZ do Urbigis/Magis ou por
  CSV, agrupadas por estágio. Cada área abre com o mapa, os campos, o bloco "Do núcleo imobiliário"
  (lotes, parcelamentos e matrículas ligados, lidos agora) e o bloco "Atributos". Quem cria (ou o
  curador) edita; de **iniciativa** em diante, e para **encerrar**, o estágio é decisão do
  **decisor** (ou do admin), com motivo, que fica no histórico. Área **própria** é sigilosa: só
  `estrategico`, `curador` ou o responsável a veem, e o "Baixar CSV" não a traz para ninguém.
  Dossiê, anéis e fichas chegam na fase 4B.
- **Mercado** (`/mercado`): IVV do período escolhido (mês, no ano, 12 meses, ano civil ou tudo),
  com comparação contra o período anterior ou o mesmo período do ano anterior; quatro destaques
  (preço de venda/m², vendas, IVV, VGV), os grupos de indicadores com a natureza de agregação
  escrita (fluxo soma, estoque faz média, preço é razão ponderada), os seis derivados com a fórmula,
  sete gráficos e o IVV por localidade (ranking, régua do DF, mapa de calor por faixa de quartos e
  as três leituras da matriz preço × liquidez) e o FipeZap: o total do DF (venda, locação, yield e
  meses de aluguel para pagar, residencial e comercial) e cada localidade com venda × locação do
  mesmo mês, a diferença contra o DF e o ranking do mês; submercados dentro de uma RA (Asa Sul,
  Asa Norte) aparecem com a RA no rótulo. Os números saem do mesmo motor de cálculo do site.
- **Diagnóstico** (`/diagnostico`): a PDAD por localidade, em cinco abas. **Perfil territorial**:
  ano (com a cobertura escrita), localidade ou "todas" (média entre localidades; população e
  domicílios somam), tema; cartões com o gráfico de cada indicador e "Ver a figura" com as linhas
  publicadas; para uma localidade, o **perfil imobiliário** contra a mediana das localidades, com
  `n` e posição. **Ranking**, **Comparar** (2 a 6 localidades, kits prontos), **Dispersão** (as
  nove leituras, com Pearson descritivo) e **Base de dados** (toda fonte com contagem, última
  importação, método e achados abertos). Categoria suprimida pela fonte nunca vira zero.
- **Operação** (`/operacao`): importações CSV com prévia, aplicar e desfazer, os achados de
  qualidade e as execuções. Ver [Importação](importacao.md), inclusive a migração da planilha.
- O menu da app tem onze áreas. Cada área entra numa fase; a tela diz quando.
- O contrato das tabelas está em [Dados](dados.md).

## Com um assistente de IA conectado

Quem liga um assistente de IA à instância pode pedir a ele que use a app. O assistente age como a
própria pessoa: o que o papel dela não permite, a app recusa do mesmo jeito que na tela.

Ele consegue:

- **consultar** anúncios (com o resumo de preços), lançamentos, âncoras, fontes, localidades,
  contornos, atributos, vínculos, áreas de estudo, o cadastro imobiliário, o IVV, o FipeZap, a PDAD,
  os achados de qualidade, as importações e o histórico de alterações. O CSV ele baixa só das listas
  de anúncios, lançamentos, âncoras, fontes, localidades, contornos, áreas de estudo e achados de
  qualidade;
- **criar e corrigir**, com o papel de sempre: anúncios, lançamentos, âncoras, fontes, localidades,
  contornos, atributos e seus valores, vínculos e áreas de estudo. Tirando localidades e valores
  de atributo, também manda para a lixeira e restaura (contorno e vínculo a tela não restaura);
- **conduzir** uma importação CSV já enviada pela tela (refazer a prévia, aplicar, cancelar e, para o
  admin, desfazer) e resolver achados.

Ele **não** envia arquivos (CSV, KML/KMZ, GeoJSON): o envio continua na tela. Também não filtra
listas por atributo, não recebe os pontos e as células desenhados no mapa e, para gerar o arquivo
CSV de uma área própria, vale a mesma regra da tela: ele não sai.

Antes de aplicar, desfazer ou cancelar uma importação, resolver um achado ou gravar atributos, o
assistente costuma pedir a sua confirmação, porque essas ações não têm volta completa.

## Para o administrador

- **Acesso.** A liberação é por pessoa. Confira, na instalação, que a permissão padrão da app está
  em **nenhuma** (Admin › Instaláveis › Apps › Acesso).
- **Papéis.** `curador` (insere e corrige dados), `operador` (importações e qualidade),
  `estrategico` (vê áreas próprias, nível leitura) e `decisor` (decide sobre áreas). O admin da
  app faz tudo.
- **Ativação.** O checklist da instalação está em [Ativação](ativacao.md).
- **Núcleo imobiliário.** A app declara o módulo `imobiliario` ≥ 1.0.0 com leitura em `imoveis`,
  `parcelamentos`, `incorporacoes`, `matriculas` e `setores_habitacionais`. Sem o módulo instalado a
  app não sobe; com uma flag desligada, a seção do núcleo mostra o aviso "o admin da instância
  precisa ligar a leitura na aba Núcleo da app" e o resto da tela funciona.

## Para agentes

- Rotas relativas a `/api/inteligencia_imobiliaria/`. Erro responde
  `{ erro: true, codigo, mensagem, detalhes? }`, com `detalhes` sempre lista de texto.
- `GET /inicio` → `{ versao, atalhos: [{ titulo, rota, icone, descricao, disponivel }] }`.
- Território: `GET /cidades`, `GET /localidades?cidade&tipo&q`, `GET /localidades/:id`,
  `GET /contornos?grupo&tipo_entidade&status&bbox=o,s,l,n` (GeoJSON; `formato=lista` ou `csv`).
- Cadastros: `GET /anuncios|/lancamentos|/ancoras|/fontes` (filtros, `pagina`, `formato=csv`),
  `GET /:id`, `GET /:id/historico`, `GET /:id/eventos` (anúncios e lançamentos), `POST`,
  `PATCH /:id` com `versao` (`409 CONFLITO_VERSAO`), `PATCH /:id/remover` e `/restaurar`.
- Filtro por atributo em toda lista de objeto: `atr_<codigo>_min`, `atr_<codigo>_max` e
  `atr_<codigo>=<valor>`; atributo desconhecido ou inativo responde `400 METRICA_DESCONHECIDA`.
- Atributos: `GET /atributos?aplica_a&ativo&grupo`, `GET /atributos/:id`, `POST /atributos`
  (`422 ATRIBUTO_DEF_INVALIDA`), `PATCH /atributos/:id` com `versao` (`409 ATRIBUTO_EM_USO` ao mudar
  código ou tipo com valor gravado), `PATCH /atributos/:id/remover|restaurar`,
  `GET /atributos/:id/distribuicao?objeto_tipo` (só número; mediana e extremos com n ≥ 5, quartis
  com n ≥ 10), `GET /objetos/:tipo/:id/atributos` e `PUT /objetos/:tipo/:id/atributos` com
  `{ valores: [{ atributo_id, valor, fonte, observado_em, versao }] }` (valor nulo apaga;
  `422 ATRIBUTO_VALOR_INVALIDO`, `422 ATRIBUTO_NAO_APLICA`). `:tipo` é `anuncio`, `lancamento`,
  `ancora` ou `contorno` nesta versão.
- Vínculos: `GET /vinculos-nucleo?objeto_tipo&objeto_id&entidade&nucleo_id`,
  `GET /vinculos-nucleo/mapa` (GeoJSON), `POST /vinculos-nucleo` (`objeto_tipo`, `objeto_id`,
  `entidade`, `nucleo_subtipo` quando imóvel, `nucleo_id`, `notas`; `422 VINCULO_NAO_PERMITIDO`,
  `422 VINCULO_NUCLEO_INEXISTENTE`, `403 NUCLEO_FLAG_*`), `PATCH /vinculos-nucleo/:id` (`notas`, com
  `versao`), `PATCH /vinculos-nucleo/:id/remover|restaurar`. A tela lê
  o registro ligado pelas rotas abaixo.
- Núcleo imobiliário (só leitura, buscado no módulo pelo servidor, sem cópia na app):
  `GET /imobiliario/:colecao?busca&pagina&por_pagina` (até 200 por página, padrão 20) e
  `GET /imobiliario/:colecao/:id`. `:colecao` é `lotes`, `glebas`, `unidades`, `parcelamentos`,
  `incorporacoes`, `matriculas` ou `setores-habitacionais`; outra responde
  `400 COLECAO_NAO_PERMITIDA`. Filtros: `parcelamento_id`, `incorporacao_id` e `matricula_id` em
  lotes; `matricula_id` em glebas; `incorporacao_id` e `matricula_id` em unidades;
  `setor_habitacional_id` em parcelamentos; outro responde `400 FILTRO_INVALIDO`. Matrícula traz só
  `id`, `id_legivel`, `numero`, `cri`, `uf`, `status`, `area` e `confiabilidade`: certidão e
  proprietário não saem do servidor. Em toda coleção, objeto ou lista aninhada na resposta do
  módulo (pessoas, matrícula ligada) não sai: a falta não quer dizer que o registro não tenha. Por
  id, registro que não existe ou foi removido responde `404`. Leitura não liberada,
  `403 NUCLEO_FLAG_*`; sem o módulo, `503 NUCLEO_INDISPONIVEL`. As duas rotas são ferramentas MCP da app, na categoria `cadastro`.
- Estudos: `GET /estudos?tipo&estagio&responsavel=<id|eu>&q&atr_*&pagina&formato=csv` (área
  própria fora da lista e do `total` para quem não a lê), `GET /estudos/:id` e `/:id/historico`
  (área que o usuário não lê responde `404`), `POST /estudos` (`geometria`, ou `latitude` e
  `longitude`; `tipo = propria` só curador), `PATCH /estudos/:id` com `versao` (estágio de
  decisão: `decisor` e `motivo`, `403 PAPEL_EXIGIDO`/`422 MOTIVO_OBRIGATORIO`; sem ser autor nem
  curador, `403 OBJETO_SEM_PERMISSAO`), `PATCH /estudos/:id/remover|restaurar`,
  `POST /estudos/importar` e `/estudos/importar/:importacao_id/aplicar` (`{ tipo, estagio,
  indices }`). Atributos e vínculos aceitam `area_estudo`, com o sigilo da área.
- Mercado: `GET /mercado/ivv?de&ate&segmento&mercado` (série com `natureza` por métrica),
  `GET /mercado/ivv/periodo?modo=month|ytd|last_12|year|all|custom&ano&mes&de&ate&comparar=nenhum|anterior|ano_anterior`
  (`atual` e `comparacao` com `valores`, `derivados` e `avisos`), `GET /mercado/ivv/acumulado?ano`,
  `GET /mercado/ivv/sazonalidade?metrica`, `GET /mercado/ivv-regional?mes&faixa_quartos`.
- FipeZap: `GET /mercado/fipezap?segmento&tipo_transacao&escopo&localidade&de&ate` (`total`,
  `localidade` e os oito `graficos_df`), `GET /mercado/fipezap/localidades?segmento`,
  `GET /mercado/fipezap/pareado?segmento&localidade=<nome da fonte>` (venda × locação, yield e
  ranking do mês).
- Diagnóstico: `GET /diagnostico/catalogo`, `/diagnostico/anos`,
  `/diagnostico/perfil?ano&localidade=<código|todas>&tema`, `/diagnostico/perfil/detalhe?ano&localidade&indicador`,
  `/diagnostico/ranking?ano&indicador`, `/diagnostico/comparar?ano&localidades=a,b&kit|indicadores`,
  `/diagnostico/dispersao?ano&leitura`, `/diagnostico/base`. Sem `ano`, vale o de maior cobertura.
- Importação e carga por agente: ver [Importação](importacao.md).
- Ferramentas MCP: o bloco `rotas` do manifesto diz, para cada rota, se é ferramenta ou por que não
  é. Na raiz (`/mcp/apps/inteligencia_imobiliaria`) fica o uso do dia a dia; o resto está em
  `/mapa`, `/cadastro`, `/estudos`, `/operacao`, `/mercado` e `/diagnostico`, e `/tudo` traz todas.
  Cidades, execuções e eventos de anúncio e lançamento saem pelas ferramentas `dados_*`.
