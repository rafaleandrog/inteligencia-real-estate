import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { rotas, rotasPessoais } from '../backend/rotas';
import { esquecerSemente } from '../backend/semente';
import { OBJETOS_ATIVOS } from '../backend/atributos/catalogo';
import { OBJETOS, OBJETO_TIPOS } from '../comum/objetos';
import { COLECOES_NUCLEO, POR_PAGINA_NUCLEO } from '../comum/imobiliario';
import { CACHE_NUCLEO_MS, criarClienteNucleo, nucleo } from '../comum/nucleo-cliente';
import { DadosFalsos, PERFIS, RAIZ_APP, rotasRegistradas, servidor } from './infra';
import { ArquivosFalsos, aba, csvDaAba } from './arquivos-falsos';

beforeEach(() => esquecerSemente());

const QUADRADO = { type: 'Polygon', coordinates: [[[-47.9, -15.8], [-47.8, -15.8], [-47.8, -15.7], [-47.9, -15.7], [-47.9, -15.8]]] };

/** Código-fonte sob `dir`, em caminho relativo à app; sem o `frontend/index.js`, que é saída do build. */
function arquivosFonte(dir: string): string[] {
  return readdirSync(join(RAIZ_APP, dir)).flatMap((n) => {
    const p = `${dir}/${n}`;
    if (statSync(join(RAIZ_APP, p)).isDirectory()) return arquivosFonte(p);
    return /\.[cm]?[jt]sx?$/.test(n) && p !== 'frontend/index.js' ? [p] : [];
  });
}

// ------------------------------------------------------------ cliente do núcleo

/** Núcleo simulado: `total` lotes, registra cada caminho chamado. */
function nucleoSimulado(total: number, opcoes: { ignoraFiltro?: boolean; erro?: { status: number; codigo: string } } = {}) {
  const chamadas: string[] = [];
  const lotes = Array.from({ length: total }, (_, i) => ({ id: i + 1, parcelamento_id: (i % 3) + 1, quadra: String(i % 7), id_legivel: `QD ${i % 7} LT ${i + 1}` }));
  const chamar = async (caminho: string) => {
    chamadas.push(caminho);
    if (opcoes.erro) throw Object.assign(new Error('flag'), opcoes.erro);
    const [rota, qs] = caminho.split('?');
    const q = new URLSearchParams(qs ?? '');
    if (/^\/lotes\/\d+$/.test(rota)) {
      const l = lotes.find((x) => x.id === Number(rota.split('/')[2]));
      if (!l) throw Object.assign(new Error('nao'), { status: 404, codigo: 'NAO_ENCONTRADO' });
      return l;
    }
    let base: any[] = lotes;
    const pid = q.get('parcelamento_id');
    if (pid && !opcoes.ignoraFiltro) base = base.filter((l) => String(l.parcelamento_id) === pid);
    const pagina = Number(q.get('pagina'));
    const pp = Number(q.get('por_pagina'));
    return { dados: base.slice((pagina - 1) * pp, pagina * pp), total: base.length, pagina, por_pagina: pp };
  };
  return { chamadas, chamar };
}

test('cliente do núcleo: pagina em 200 até a página incompleta; cache de 60 s não repete a chamada', async () => {
  const n = nucleoSimulado(450);
  let agora = 0;
  const c = criarClienteNucleo(n.chamar, () => agora);
  const r = await c.listar('lotes');
  assert.equal(r.linhas.length, 450);
  assert.equal(n.chamadas.length, 3);
  assert.ok(n.chamadas.every((p) => p.includes(`por_pagina=${POR_PAGINA_NUCLEO}`)));
  agora += CACHE_NUCLEO_MS - 1;
  await c.listar('lotes');
  assert.equal(n.chamadas.length, 3, 'segunda abertura em menos de 60 s não faz requisição');
  agora += 2;
  await c.listar('lotes');
  assert.equal(n.chamadas.length, 6);
});

test('cliente do núcleo: teto de 50 páginas vira "lista grande demais", nunca parcial', async () => {
  const n = nucleoSimulado(200 * 51);
  const r = await criarClienteNucleo(n.chamar).listar('lotes');
  assert.equal(r.grande_demais, true);
  assert.equal(r.linhas.length, 0);
  assert.equal(n.chamadas.length, 50);
});

test('cliente do núcleo: filtro fora da allowlist não sai; filtro ignorado pelo núcleo é detectado e descartado', async () => {
  const n = nucleoSimulado(30);
  const c = criarClienteNucleo(n.chamar);
  const r = await c.listar('lotes', { parcelamento_id: 2, quadra: '3' });
  assert.ok(n.chamadas[0].includes('parcelamento_id=2'));
  assert.ok(!n.chamadas[0].includes('quadra'), 'quadra não está em FILTROS_ACEITOS');
  assert.deepEqual(r.filtrado_no_cliente, ['quadra']);
  assert.ok(r.linhas.length > 0 && r.linhas.every((l) => l.parcelamento_id === 2 && l.quadra === '3'));
  assert.equal(r.filtro_ignorado, false);

  const ignora = nucleoSimulado(30, { ignoraFiltro: true });
  const r2 = await criarClienteNucleo(ignora.chamar).listar('lotes', { parcelamento_id: 2 });
  assert.equal(r2.filtro_ignorado, true);
  assert.ok(r2.linhas.every((l) => l.parcelamento_id === 2));
});

test('cliente do núcleo: 403 de flag vira sem_permissao com a mensagem do banner; 404 vira nao_encontrado', async () => {
  for (const codigo of ['NUCLEO_FLAG_DESLIGADA', 'NUCLEO_FLAG_NAO_PEDIDA']) {
    const c = criarClienteNucleo(nucleoSimulado(5, { erro: { status: 403, codigo } }).chamar);
    const l = await c.listar('lotes');
    assert.equal(l.erro?.estado, 'sem_permissao');
    assert.match(l.erro!.mensagem, /aba Núcleo/);
    assert.equal((await c.ler('lotes', 1)).estado, 'sem_permissao');
  }
  const c = criarClienteNucleo(nucleoSimulado(5).chamar);
  assert.equal((await c.ler('lotes', 99)).estado, 'nao_encontrado');
  assert.equal((await c.ler('lotes', 2)).registro?.id, 2);
});

test('cliente do núcleo: coleção fora da allowlist não sai da tela', async () => {
  const n = nucleoSimulado(3);
  const c = criarClienteNucleo(n.chamar);
  await assert.rejects(() => c.listar('pessoas'));
  await assert.rejects(() => c.ler('transacoes', 1));
  assert.deepEqual(n.chamadas, []);
});

test('nenhum arquivo do frontend ou de comum/ chama o módulo pelo navegador (D-140)', () => {
  const proibido = /\.\s*modulo\s*[<(]|\/modulos\/|imobiliario-[a-z]/;
  for (const ruim of ["urbiVerso.modulo('imobiliario', '/lotes')", 'uv().modulo(slug, x)', "urbiVerso.modulo<Lote[]>('imobiliario', '/lotes')", "uv().api('/modulos/imobiliario/lotes')", '`/modulos/${slug}/lotes`']) assert.match(ruim, proibido);
  const arquivos = [...arquivosFonte('frontend'), ...arquivosFonte('comum')];
  for (const lido of ['frontend/index.ts', 'comum/nucleo-cliente.ts', 'comum/site/format.js']) assert.ok(arquivos.includes(lido), lido);
  assert.ok(!arquivos.includes('frontend/index.js'));
  assert.deepEqual(arquivos.filter((f) => proibido.test(readFileSync(join(RAIZ_APP, f), 'utf8'))), []);
});

test('nucleo(), o cliente padrão da tela, chama as rotas /imobiliario/... da app', async () => {
  const g = globalThis as { urbiVerso?: unknown };
  const chamadas: string[] = [];
  g.urbiVerso = {
    api: async (caminho: string) => {
      chamadas.push(caminho);
      return /\/\d+$/.test(caminho) ? { id: 5 } : { dados: [{ id: 5 }] };
    },
  };
  try {
    assert.equal((await nucleo().ler('lotes', 5)).registro?.id, 5);
    assert.equal((await nucleo().listar('matriculas')).linhas.length, 1);
    assert.deepEqual(chamadas, ['/imobiliario/lotes/5', `/imobiliario/matriculas?pagina=1&por_pagina=${POR_PAGINA_NUCLEO}`]);
  } finally {
    nucleo().limpar();
    delete g.urbiVerso;
  }
});

// ------------------------------------------------------------ rotas /imobiliario

/** Escrita aqui, e não importada: mudar a lista no código tem de reprovar. */
const CAMPOS_QUE_SAEM = ['id', 'id_legivel', 'numero', 'cri', 'uf', 'status', 'area', 'confiabilidade'].sort();

const SIGILOSOS = {
  data_emissao_certidao: 'SEGREDO', certidao_atualizada_em: 'SEGREDO',
  texto_completo_certidao: 'SEGREDO', proprietarios_certidao: [{ nome: 'SEGREDO' }], onus_certidao: ['SEGREDO'],
  proprietarios: { origem: 'certidao', itens: [{ nome: 'SEGREDO', cpf: 'SEGREDO' }] }, url_externa_certidao: 'SEGREDO', numero_ultimo_ato: 'SEGREDO', removido_em: null,
};

/** `req.modulos.imobiliario` com `chamar`: `total` matrículas (a listagem pagina, o detalhe traz a certidão) e um lote. */
function imobiliarioFalso(total = 3, erro?: Record<string, unknown>) {
  const chamadas: { metodo: string; caminho: string; query?: Record<string, any> }[] = [];
  const matricula = (id: number) => ({ id, id_legivel: `Mat. ${id} — 2° CRI/DF`, numero: id, cri: 2, uf: 'DF', status: 'ativa', area: '250.00', confiabilidade: 'alta', ...SIGILOSOS });
  const lote = { id: 1, id_legivel: 'QD A LT 1', parcelamento_id: 7, area_efetiva: 250, conjunto: null, matricula: matricula(1), pessoas: [{ nome: 'SEGREDO' }] };
  const chamar = async (metodo: string, caminho: string, opcoes?: { query?: Record<string, any> }) => {
    chamadas.push({ metodo, caminho, ...(opcoes?.query ? { query: opcoes.query } : {}) });
    if (erro) throw Object.assign(new Error('recusado'), erro);
    const [, colecao, id] = caminho.split('/');
    if (id) {
      const achado = colecao === 'matriculas' ? (Number(id) <= total ? matricula(Number(id)) : null) : Number(id) === 1 ? lote : null;
      if (!achado) throw Object.assign(new Error('Não encontrado'), { status: 404, codigo: 'NAO_ENCONTRADO' });
      return achado;
    }
    const { pagina, por_pagina } = opcoes!.query!;
    const n = colecao === 'matriculas' ? total : 1;
    const inicio = (pagina - 1) * por_pagina;
    const dados = Array.from({ length: Math.max(0, Math.min(por_pagina, n - inicio)) }, (_, i) => (colecao === 'matriculas' ? matricula(inicio + i + 1) : lote));
    return { dados, total: n, pagina, por_pagina, paginas: Math.ceil(n / por_pagina) };
  };
  return { chamadas, modulos: { imobiliario: { chamar } } };
}

/** O cliente da tela sobre o servidor de teste: erro HTTP vira exceção com `status` e `codigo`, como a `ErroApi`. */
function clienteSobre(s: Awaited<ReturnType<typeof servidor>>) {
  return criarClienteNucleo(async (caminho) => {
    const r = await s.chamar('GET', `/imobiliario${caminho}`, undefined, PERFIS.leitura);
    if (r.status >= 400) throw Object.assign(new Error(r.corpo?.mensagem), { status: r.status, codigo: r.corpo?.codigo });
    return r.corpo;
  });
}

test('matrícula vinculada resolve com 10 001 no núcleo, numa chamada só (#224)', async () => {
  const f = imobiliarioFalso(10_001);
  const s = await servidor(rotas, new DadosFalsos(), { modulos: f.modulos });
  try {
    const c = clienteSobre(s);
    const m = await c.ler('matriculas', 10_001);
    assert.equal(m.estado, 'resolve');
    assert.equal(m.registro?.id_legivel, 'Mat. 10001 — 2° CRI/DF');
    assert.deepEqual(f.chamadas, [{ metodo: 'GET', caminho: '/matriculas/10001' }]);
    assert.equal((await c.ler('matriculas', 10_002)).estado, 'nao_encontrado');
  } finally {
    await s.fechar();
  }
});

test('nenhum campo de matrícula fora da lista fechada sai, nem registro aninhado das outras coleções', async () => {
  const f = imobiliarioFalso();
  const s = await servidor(rotas, new DadosFalsos(), { modulos: f.modulos });
  try {
    const respostas = [];
    for (const caminho of ['/imobiliario/matriculas', '/imobiliario/matriculas/2', '/imobiliario/lotes', '/imobiliario/lotes/1']) respostas.push(await s.chamar('GET', caminho, undefined, PERFIS.leitura));
    for (const r of respostas) {
      assert.equal(r.status, 200, r.texto);
      assert.ok(!r.texto.includes('SEGREDO'), r.texto);
    }
    const [lista, uma, , lote] = respostas;
    assert.equal(lista.corpo.dados.length, 3);
    for (const m of [...lista.corpo.dados, uma.corpo]) assert.deepEqual(Object.keys(m).sort(), CAMPOS_QUE_SAEM);
    assert.deepEqual(lote.corpo, { id: 1, id_legivel: 'QD A LT 1', parcelamento_id: 7, area_efetiva: 250, conjunto: null });
  } finally {
    await s.fechar();
  }
});

test('campo da lista fechada que venha como objeto ou lista sai null, com a chave mantida', async () => {
  const torta = { id: 1, id_legivel: 'Mat. 1', numero: 1, cri: { nome: 'SEGREDO' }, uf: 'DF', status: ['SEGREDO'], area: '250.00', confiabilidade: 'alta' };
  const modulos = { imobiliario: { chamar: async (_m: string, caminho: string) => (caminho === '/matriculas' ? { dados: [torta], total: 1 } : torta) } };
  const s = await servidor(rotas, new DadosFalsos(), { modulos });
  try {
    const uma = (await s.chamar('GET', '/imobiliario/matriculas/1', undefined, PERFIS.leitura)).corpo;
    const lista = (await s.chamar('GET', '/imobiliario/matriculas', undefined, PERFIS.leitura)).corpo;
    for (const m of [uma, lista.dados[0]]) assert.deepEqual(m, { ...torta, cri: null, status: null });
  } finally {
    await s.fechar();
  }
});

test('registro na lixeira do núcleo segue "não encontrado", em qualquer coleção', async () => {
  const modulos = { imobiliario: { chamar: async () => ({ id: 1, numero: 1, removido_em: '2026-12-01T00:00:00Z' }) } };
  const s = await servidor(rotas, new DadosFalsos(), { modulos });
  try {
    for (const colecao of COLECOES_NUCLEO) {
      assert.equal((await s.chamar('GET', `/imobiliario/${colecao}/1`, undefined, PERFIS.leitura)).status, 404, colecao);
      assert.equal((await clienteSobre(s).ler(colecao, 1)).estado, 'nao_encontrado', colecao);
    }
  } finally {
    await s.fechar();
  }
});

test('coleção ou filtro fora da allowlist é recusado antes de chegar ao módulo; o aceito passa', async () => {
  const f = imobiliarioFalso();
  const s = await servidor(rotas, new DadosFalsos(), { modulos: f.modulos });
  try {
    for (const c of ['pessoas', 'transacoes', 'imoveis', 'constructor', '..%2Fpessoas']) {
      for (const sufixo of ['', '/1']) {
        const r = await s.chamar('GET', `/imobiliario/${c}${sufixo}`, undefined, PERFIS.leitura);
        assert.equal(r.status, 400, `${c}${sufixo}`);
        assert.equal(r.corpo.codigo, 'COLECAO_NAO_PERMITIDA');
      }
    }
    for (const q of ['lotes?bbox=1,2,3,4', 'lotes?removido=incluir', 'lotes?setor_habitacional_id=1', 'matriculas?numero=1', 'lotes?parcelamento_id=abc', 'lotes?parcelamento_id=0', 'lotes?parcelamento_id=1&parcelamento_id=2']) {
      const r = await s.chamar('GET', `/imobiliario/${q}`, undefined, PERFIS.leitura);
      assert.equal(r.status, 400, q);
      assert.equal(r.corpo.codigo, 'FILTRO_INVALIDO', q);
    }
    assert.equal((await s.chamar('GET', '/imobiliario/lotes/1/pessoas')).status, 404);
    assert.equal((await s.chamar('GET', '/imobiliario/lotes/abc')).status, 404);
    assert.deepEqual(f.chamadas, []);
    const ok = await s.chamar('GET', '/imobiliario/lotes?parcelamento_id=7&busca=QD%20A&pagina=1&por_pagina=999', undefined, PERFIS.leitura);
    assert.equal(ok.status, 200, ok.texto);
    assert.deepEqual(f.chamadas, [{ metodo: 'GET', caminho: '/lotes', query: { parcelamento_id: 7, busca: 'QD A', pagina: 1, por_pagina: 200 } }]);
  } finally {
    await s.fechar();
  }
});

test('erro do módulo chega à tela: 403 de flag vira "sem permissão", 5xx e módulo ausente, "indisponível"', async () => {
  const casos: [Record<string, unknown> | null, number, string, string][] = [
    [{ status: 403, codigo: 'NUCLEO_FLAG_DESLIGADA' }, 403, 'NUCLEO_FLAG_DESLIGADA', 'sem_permissao'],
    [{ status: 403, codigo: 'NUCLEO_FLAG_NAO_PEDIDA' }, 403, 'NUCLEO_FLAG_NAO_PEDIDA', 'sem_permissao'],
    [{ status: 502, codigo: 'MODULO_RESPOSTA_NAO_JSON' }, 502, 'MODULO_RESPOSTA_NAO_JSON', 'indisponivel'],
    [{}, 500, 'ERRO_INTERNO', 'indisponivel'],
    [null, 503, 'NUCLEO_INDISPONIVEL', 'indisponivel'],
  ];
  for (const [erro, status, codigo, estado] of casos) {
    const s = await servidor(rotas, new DadosFalsos(), erro ? { modulos: imobiliarioFalso(3, erro).modulos } : {});
    try {
      const r = await s.chamar('GET', '/imobiliario/matriculas/1', undefined, PERFIS.leitura);
      assert.equal(r.status, status);
      assert.equal(r.corpo.codigo, codigo);
      const c = clienteSobre(s);
      assert.equal((await c.ler('matriculas', 1)).estado, estado);
      assert.equal((await c.listar('lotes')).erro?.estado, estado);
    } finally {
      await s.fechar();
    }
  }
});

test('mensagem do módulo não sai em 5xx nem com o código genérico; nos demais 4xx, passa', async () => {
  const casos: [Record<string, unknown>, string, boolean][] = [
    [{ status: 500, codigo: 'ERRO_INTERNO' }, 'ERRO_INTERNO', false],
    [{ status: 502, codigo: 'MODULO_RESPOSTA_NAO_JSON' }, 'MODULO_RESPOSTA_NAO_JSON', false],
    [{ status: 404, codigo: 'ERRO_CHAMAR_MODULO' }, 'ERRO_CHAMAR_MODULO', false],
    [{ status: 400 }, 'ERRO_CHAMAR_MODULO', false],
    [{ status: 403, codigo: 'NUCLEO_FLAG_DESLIGADA' }, 'NUCLEO_FLAG_DESLIGADA', true],
  ];
  for (const [erro, codigo, passa] of casos) {
    const s = await servidor(rotas, new DadosFalsos(), { modulos: imobiliarioFalso(3, { ...erro, message: 'MARCADOR' }).modulos });
    try {
      for (const caminho of ['/imobiliario/lotes', '/imobiliario/lotes/1']) {
        const r = await s.chamar('GET', caminho, undefined, PERFIS.leitura);
        assert.equal(r.status, erro.status);
        assert.equal(r.corpo.codigo, codigo);
        assert.equal(r.texto.includes('MARCADOR'), passa, r.texto);
        assert.ok(r.corpo.mensagem);
      }
    } finally {
      await s.fechar();
    }
  }
});

test('manifesto: cada rota declarada existe no router', () => {
  const m = JSON.parse(readFileSync(join(RAIZ_APP, 'manifesto.json'), 'utf8'));
  const existentes = new Set([
    ...rotasRegistradas(rotas).map((r) => `${r.metodo} ${r.caminho}`),
    ...rotasRegistradas(rotasPessoais).map((r) => `${r.metodo} /pessoal${r.caminho}`),
  ]);
  const declaradas = Object.values(m.rotas as Record<string, { rota: string }>).map((r) => r.rota);
  assert.ok(declaradas.includes('GET /imobiliario/:colecao') && declaradas.includes('GET /imobiliario/:colecao/:id'));
  for (const r of declaradas) assert.ok(existentes.has(r), r);
});

test('manifesto declara o imobiliário com ler nas entidades; objetos ativos casam com o schema', () => {
  const m = JSON.parse(readFileSync(join(RAIZ_APP, 'manifesto.json'), 'utf8'));
  const dep = m.dependencias['urbiverso/modulos-urbiverso::imobiliario'];
  assert.equal(dep.versao_min, '1.0.0');
  for (const e of ['imoveis', 'parcelamentos', 'incorporacoes', 'matriculas', 'setores_habitacionais']) assert.deepEqual(dep.entidades[e], ['ler']);
  const schema = JSON.parse(readFileSync(join(RAIZ_APP, 'schema.json'), 'utf8'));
  for (const t of OBJETO_TIPOS) assert.equal(OBJETOS_ATIVOS.has(t), Boolean(schema.tabelas[OBJETOS[t].tabela]), t);
});

// ------------------------------------------------------------------ vínculos

/** `req.modulos.imobiliario` simulado: só `buscarPorChave` por id. */
function modulosFalsos(vivos: Record<string, number[]>, erro?: { status: number; codigo: string }) {
  const pedidos: { tabela: string; chave: string[]; valores: any[] }[] = [];
  return {
    pedidos,
    modulos: {
      imobiliario: {
        async buscarPorChave(tabela: string, chave: string[], valores: any[]) {
          pedidos.push({ tabela, chave, valores });
          if (erro) throw Object.assign(new Error('flag desligada'), erro);
          const achados = new Map<string, any>();
          for (const v of valores) if ((vivos[tabela] ?? []).includes(Number(v.id))) achados.set(String(v.id), { id: Number(v.id) });
          return { achados };
        },
      },
    },
  };
}

test('vínculo: combinação conferida, id conferido por buscarPorChave, histórico e desfazer', async () => {
  const f = modulosFalsos({ lotes: [100], parcelamentos: [7] });
  const s = await servidor(rotas, new DadosFalsos(), { modulos: f.modulos });
  try {
    const c = (await s.chamar('POST', '/contornos', { nome: 'Polígono 12 do Magis', geometria: QUADRADO }, PERFIS.curador)).corpo;
    const base = { objeto_tipo: 'contorno', objeto_id: c.id };
    assert.equal((await s.chamar('POST', '/vinculos-nucleo', { ...base, entidade: 'imoveis', nucleo_subtipo: 'lote', nucleo_id: 100 }, PERFIS.escrita)).corpo.codigo, 'PAPEL_EXIGIDO');
    assert.equal((await s.chamar('POST', '/vinculos-nucleo', { ...base, entidade: 'matriculas', nucleo_id: 1 }, PERFIS.curador)).corpo.codigo, 'VINCULO_NAO_PERMITIDO');
    assert.equal((await s.chamar('POST', '/vinculos-nucleo', { ...base, entidade: 'imoveis', nucleo_id: 100 }, PERFIS.curador)).corpo.codigo, 'VINCULO_NAO_PERMITIDO');
    assert.equal((await s.chamar('POST', '/vinculos-nucleo', { objeto_tipo: 'anuncio', objeto_id: 1, entidade: 'imoveis', nucleo_subtipo: 'lote', nucleo_id: 100 }, PERFIS.curador)).corpo.codigo, 'VINCULO_NAO_PERMITIDO');
    const inexistente = await s.chamar('POST', '/vinculos-nucleo', { ...base, entidade: 'imoveis', nucleo_subtipo: 'lote', nucleo_id: 999 }, PERFIS.curador);
    assert.equal(inexistente.status, 422);
    assert.equal(inexistente.corpo.codigo, 'VINCULO_NUCLEO_INEXISTENTE');
    const ok = await s.chamar('POST', '/vinculos-nucleo', { ...base, entidade: 'imoveis', nucleo_subtipo: 'lote', nucleo_id: 100, notas: 'polígono 12 = lote 3 da quadra 5' }, PERFIS.curador);
    assert.equal(ok.status, 201, ok.texto);
    assert.deepEqual(f.pedidos.at(-1), { tabela: 'lotes', chave: ['id'], valores: [{ id: 100 }] });
    assert.equal((await s.chamar('POST', '/vinculos-nucleo', { ...base, entidade: 'imoveis', nucleo_subtipo: 'lote', nucleo_id: 100 }, PERFIS.curador)).status, 409);
    assert.equal((await s.chamar('POST', '/vinculos-nucleo', { ...base, entidade: 'parcelamentos', nucleo_id: 7 }, PERFIS.curador)).status, 201);
    const lista = await s.chamar('GET', `/vinculos-nucleo?objeto_tipo=contorno&objeto_id=${c.id}`, undefined, PERFIS.leitura);
    assert.equal(lista.corpo.dados.length, 2);
    const mapa = await s.chamar('GET', '/vinculos-nucleo/mapa', undefined, PERFIS.leitura);
    assert.equal(mapa.corpo.features.length, 1);
    assert.equal(mapa.corpo.features[0].properties.vinculos.length, 2);
    // Nada do núcleo é copiado: o vínculo só guarda o id.
    assert.deepEqual(Object.keys(s.dados.linhas('vinculos_nucleo')[0]).filter((k) => /area|quadra|id_legivel|matricula/.test(k)), []);
    const rem = await s.chamar('PATCH', `/vinculos-nucleo/${ok.corpo.id}/remover`, {}, PERFIS.curador);
    assert.ok(rem.corpo.removido_em);
    assert.equal((await s.chamar('GET', `/vinculos-nucleo/${ok.corpo.id}/historico`)).corpo.dados.length, 2);
    assert.equal((await s.chamar('PATCH', `/vinculos-nucleo/${ok.corpo.id}/restaurar`, {}, PERFIS.curador)).status, 200);
  } finally {
    await s.fechar();
  }
});

test('vínculo: flag desligada sai como 403 do contrato; sem o módulo, 503', async () => {
  const f = modulosFalsos({}, { status: 403, codigo: 'NUCLEO_FLAG_DESLIGADA' });
  const s = await servidor(rotas, new DadosFalsos(), { modulos: f.modulos });
  const s2 = await servidor(rotas, new DadosFalsos());
  try {
    const c = (await s.chamar('POST', '/contornos', { nome: 'A', geometria: QUADRADO }, PERFIS.curador)).corpo;
    const r = await s.chamar('POST', '/vinculos-nucleo', { objeto_tipo: 'contorno', objeto_id: c.id, entidade: 'parcelamentos', nucleo_id: 1 }, PERFIS.curador);
    assert.equal(r.status, 403);
    assert.equal(r.corpo.codigo, 'NUCLEO_FLAG_DESLIGADA');
    const c2 = (await s2.chamar('POST', '/contornos', { nome: 'A', geometria: QUADRADO }, PERFIS.curador)).corpo;
    assert.equal((await s2.chamar('POST', '/vinculos-nucleo', { objeto_tipo: 'contorno', objeto_id: c2.id, entidade: 'parcelamentos', nucleo_id: 1 }, PERFIS.curador)).status, 503);
  } finally {
    await s.fechar();
    await s2.fechar();
  }
});

// ----------------------------------------------------------------- atributos

async function contornos(s: Awaited<ReturnType<typeof servidor>>, n: number): Promise<any[]> {
  const out = [];
  for (let i = 0; i < n; i++) out.push((await s.chamar('POST', '/contornos', { nome: `C${i}`, geometria: QUADRADO }, PERFIS.curador)).corpo);
  return out;
}

test('atributo numérico para contorno: valores em três, filtro por faixa, distribuição com supressão, em uso', async () => {
  const s = await servidor(rotas, new DadosFalsos());
  try {
    const invalido = await s.chamar('POST', '/atributos', { codigo: 'Taxa', nome: 'Taxa', tipo_valor: 'numero', aplica_a: [] }, PERFIS.curador);
    assert.equal(invalido.corpo.codigo, 'ATRIBUTO_DEF_INVALIDA');
    assert.ok(invalido.corpo.detalhes.length >= 3);
    assert.equal((await s.chamar('POST', '/atributos', { codigo: 'x', nome: 'X', tipo_valor: 'texto', aplica_a: ['contorno'] }, PERFIS.operador)).corpo.codigo, 'PAPEL_EXIGIDO');
    const def = await s.chamar('POST', '/atributos', { codigo: 'taxa_ocupacao', nome: 'Taxa de ocupação', tipo_valor: 'numero', unidade: 'frac', aplica_a: ['contorno'], grupo: 'urbanistico' }, PERFIS.admin);
    assert.equal(def.status, 201, def.texto);
    const [a, b, c, d] = await contornos(s, 4);
    for (const [obj, v] of [[a, 0.3], [b, 0.5], [c, 0.7]] as const) {
      const r = await s.chamar('PUT', `/objetos/contorno/${obj.id}/atributos`, { valores: [{ atributo_id: def.corpo.id, valor: v, fonte: 'PDOT 2012' }] }, PERFIS.curador);
      assert.equal(r.status, 200, r.texto);
    }
    assert.equal((await s.chamar('PUT', `/objetos/contorno/${d.id}/atributos`, { valores: [{ atributo_id: def.corpo.id, valor: 'muito' }] }, PERFIS.curador)).corpo.codigo, 'ATRIBUTO_VALOR_INVALIDO');
    assert.equal((await s.chamar('PUT', `/objetos/contorno/${d.id}/atributos`, { valores: [{ atributo_id: def.corpo.id, valor: 12 }] }, PERFIS.curador)).corpo.codigo, 'ATRIBUTO_VALOR_INVALIDO');
    assert.equal((await s.chamar('PUT', `/objetos/anuncio/1/atributos`, { valores: [{ atributo_id: def.corpo.id, valor: 0.1 }] }, PERFIS.curador)).status, 404);

    const ficha = await s.chamar('GET', `/objetos/contorno/${b.id}/atributos`, undefined, PERFIS.leitura);
    const item = ficha.corpo.grupos[0].itens[0];
    assert.equal(ficha.corpo.grupos[0].grupo, 'urbanistico');
    assert.equal(item.valor, 0.5);
    assert.equal(item.fonte, 'PDOT 2012');
    // Versão velha não sobrescreve; nulo apaga; o histórico do objeto registra o atributo.
    assert.equal((await s.chamar('PUT', `/objetos/contorno/${b.id}/atributos`, { valores: [{ atributo_id: def.corpo.id, valor: 0.6, versao: 9 }] }, PERFIS.curador)).corpo.codigo, 'CONFLITO_VERSAO');
    assert.equal((await s.chamar('PUT', `/objetos/contorno/${b.id}/atributos`, { valores: [{ atributo_id: def.corpo.id, valor: 0.55, versao: item.versao }] }, PERFIS.curador)).status, 200);
    const hist = await s.chamar('GET', `/contornos/${b.id}/historico`);
    assert.ok(hist.corpo.dados.some((h: any) => h.campos?.atr_taxa_ocupacao?.depois === 0.55));

    const faixa = await s.chamar('GET', '/contornos?formato=lista&atr_taxa_ocupacao_min=0.4&atr_taxa_ocupacao_max=0.8', undefined, PERFIS.leitura);
    assert.deepEqual(faixa.corpo.dados.map((x: any) => x.id).sort(), [b.id, c.id].sort());
    assert.equal((await s.chamar('GET', '/contornos?formato=lista&atr_nao_existe_min=1')).corpo.codigo, 'METRICA_DESCONHECIDA');
    const csv = await s.chamar('GET', '/contornos?formato=csv');
    assert.ok(csv.texto.split('\n')[0].includes('atr_taxa_ocupacao'));

    const dist = await s.chamar('GET', `/atributos/${def.corpo.id}/distribuicao?objeto_tipo=contorno`, undefined, PERFIS.leitura);
    assert.equal(dist.corpo.n, 3);
    assert.equal(dist.corpo.mediana, null);
    assert.equal(dist.corpo.indisponivel.mediana.motivo, 'amostra_pequena');
    assert.equal(dist.corpo.minimo, null);

    // Com valor gravado: código e tipo não mudam, não vai à lixeira, não sai de aplica_a; inativar pode.
    const atual = (await s.chamar('GET', `/atributos/${def.corpo.id}`)).corpo;
    assert.equal(atual.valores_gravados, 3);
    assert.equal((await s.chamar('PATCH', `/atributos/${def.corpo.id}`, { versao: atual.versao, codigo: 'outro' }, PERFIS.curador)).corpo.codigo, 'ATRIBUTO_EM_USO');
    assert.equal((await s.chamar('PATCH', `/atributos/${def.corpo.id}`, { versao: atual.versao, aplica_a: ['anuncio'] }, PERFIS.curador)).corpo.codigo, 'ATRIBUTO_EM_USO');
    assert.equal((await s.chamar('PATCH', `/atributos/${def.corpo.id}/remover`, {}, PERFIS.curador)).corpo.codigo, 'ATRIBUTO_EM_USO');
    const inativo = await s.chamar('PATCH', `/atributos/${def.corpo.id}`, { versao: atual.versao, ativo: false }, PERFIS.curador);
    assert.equal(inativo.corpo.ativo, false);
    assert.equal((await s.chamar('GET', '/contornos?formato=lista&atr_taxa_ocupacao_min=0')).corpo.codigo, 'METRICA_DESCONHECIDA');
    const consulta = await s.chamar('GET', `/objetos/contorno/${a.id}/atributos`);
    assert.equal(consulta.corpo.grupos[0].itens[0].valor, 0.3, 'valor de atributo inativo fica para consulta');
  } finally {
    await s.fechar();
  }
});

test('atributo de opção: opções só crescem; aplica_a e filtro por igualdade', async () => {
  const s = await servidor(rotas, new DadosFalsos());
  try {
    const def = (await s.chamar('POST', '/atributos', { codigo: 'zoneamento', nome: 'Zoneamento', tipo_valor: 'opcao', opcoes: [{ valor: 'zeis', rotulo: 'ZEIS' }, { valor: 'zuc', rotulo: 'ZUC' }], aplica_a: ['contorno'] }, PERFIS.curador)).corpo;
    assert.ok(def.id);
    const [a, b] = await contornos(s, 2);
    await s.chamar('PUT', `/objetos/contorno/${a.id}/atributos`, { valores: [{ atributo_id: def.id, valor: 'ZEIS' }] }, PERFIS.curador);
    await s.chamar('PUT', `/objetos/contorno/${b.id}/atributos`, { valores: [{ atributo_id: def.id, valor: 'zuc' }] }, PERFIS.curador);
    const r = await s.chamar('GET', '/contornos?formato=lista&atr_zoneamento=zeis');
    assert.deepEqual(r.corpo.dados.map((x: any) => x.id), [a.id]);
    const sumiu = await s.chamar('PATCH', `/atributos/${def.id}`, { versao: def.versao, opcoes: [{ valor: 'zeis', rotulo: 'ZEIS' }] }, PERFIS.curador);
    assert.equal(sumiu.corpo.codigo, 'ATRIBUTO_DEF_INVALIDA');
    const retirada = await s.chamar('PATCH', `/atributos/${def.id}`, { versao: def.versao, opcoes: [{ valor: 'zeis', rotulo: 'ZEIS' }, { valor: 'zuc', rotulo: 'ZUC', ativo: false }, { valor: 'zr', rotulo: 'ZR' }] }, PERFIS.curador);
    assert.equal(retirada.status, 200, retirada.texto);
    assert.equal((await s.chamar('PUT', `/objetos/contorno/${a.id}/atributos`, { valores: [{ atributo_id: def.id, valor: 'zuc', versao: 1 }] }, PERFIS.curador)).corpo.codigo, 'ATRIBUTO_VALOR_INVALIDO');
    const lanc = await s.chamar('PUT', `/objetos/lancamento/1/atributos`, { valores: [{ atributo_id: def.id, valor: 'zeis' }] }, PERFIS.curador);
    assert.equal(lanc.status, 404);
  } finally {
    await s.fechar();
  }
});

test('CSV com atr_<codigo>: prévia confere, valor grava com importacao_id e o desfazer o alcança', async () => {
  const arquivos = new ArquivosFalsos();
  const s = await servidor(rotas, new DadosFalsos(), { arquivos: arquivos.helper() });
  try {
    const def = (await s.chamar('POST', '/atributos', { codigo: 'gabarito', nome: 'Gabarito', tipo_valor: 'numero', unidade: 'un', aplica_a: ['ancora'] }, PERFIS.curador)).corpo;
    const modelo = await s.chamar('GET', '/importacoes/modelo/ancoras', undefined, PERFIS.operador);
    assert.ok(modelo.texto.includes('atr_gabarito'));
    const linhas = aba('anchors').slice(0, 3).map((l, i) => ({ ...l, atr_gabarito: ['3', 'alto', ''][i], atr_inventado: 'x' }));
    const csv = csvDaAba(linhas);
    const p = await s.chamar('POST', '/importacoes/previa', { tabela_alvo: 'ancoras', upload_id: arquivos.subir('a.csv', csv) }, PERFIS.operador);
    assert.equal(p.status, 201, p.texto);
    assert.ok(p.corpo.colunas_ignoradas.some((c: any) => c.cabecalho === 'atr_inventado' && c.motivo === 'desconhecida'));
    assert.equal(p.corpo.rejeitadas, 1, JSON.stringify(p.corpo.rejeicoes));
    assert.ok(JSON.stringify(p.corpo.rejeicoes).includes('atr_gabarito'));
    const a = await s.chamar('POST', `/importacoes/${p.corpo.id}/aplicar`, {}, PERFIS.operador);
    assert.equal(a.status, 200, a.texto);
    const valores = s.dados.linhas('atributos_valor');
    assert.equal(valores.length, 1);
    assert.equal(Number(valores[0].valor_num), 3);
    assert.equal(valores[0].importacao_id, p.corpo.id);
    assert.equal(valores[0].atributo_id, def.id);
    const des = await s.chamar('POST', `/importacoes/${p.corpo.id}/desfazer`, {}, PERFIS.admin);
    assert.equal(des.status, 200, des.texto);
    assert.equal(s.dados.linhas('atributos_valor').length, 0);
  } finally {
    await s.fechar();
  }
});
