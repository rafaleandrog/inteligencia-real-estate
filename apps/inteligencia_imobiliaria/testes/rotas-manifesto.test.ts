/**
 * Guarda do bloco `rotas` do manifesto (mcp.md, "Rotas próprias das apps"):
 * o router real e a declaração batem nos dois sentidos, nenhum endereço passa
 * do teto de ferramentas e todo parâmetro de caminho é campo
 * obrigatório, escalar e não anulável.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rotas, rotasPessoais } from '../backend/rotas';
import { DEF_ANCORAS, DEF_ANUNCIOS, DEF_FONTES, DEF_LANCAMENTOS } from '../backend/rotas/mercado-cadastro';
import { lerSchemaDaApp, RAIZ_APP, rotasRegistradas } from './infra';

interface Declaracao {
  rota: string;
  classe?: string;
  categoria?: string;
  subcategoria?: string;
  campos?: Record<string, { tipo: string; obrigatorio?: boolean; anulavel?: boolean }>;
}

const manifesto = JSON.parse(readFileSync(join(RAIZ_APP, 'manifesto.json'), 'utf8')) as { rotas: Record<string, Declaracao> };
const declaradas = Object.entries(manifesto.rotas);
const ferramentas = declaradas.filter(([, d]) => (d.classe ?? 'ferramenta') === 'ferramenta');

/** Teto por endereço (mcp.md): 35, com até 10 que a plataforma põe na raiz (2 de documentação e 8 de dados). */
const TETO = 35;
const DA_PLATAFORMA_NA_RAIZ = 10;

const doRouter = [
  ...rotasRegistradas(rotas).map((r) => `${r.metodo} ${r.caminho}`),
  ...rotasRegistradas(rotasPessoais).map((r) => `${r.metodo} /pessoal${r.caminho}`),
];
const doBloco = declaradas.map(([, d]) => d.rota);

test('toda rota do router está declarada no manifesto', () => {
  assert.deepEqual(doRouter.filter((r) => !doBloco.includes(r)), []);
});

test('toda declaração do manifesto aponta para uma rota do router, sem repetição', () => {
  assert.deepEqual(doBloco.filter((r) => !doRouter.includes(r)), []);
  assert.deepEqual(doBloco.filter((r, i) => doBloco.indexOf(r) !== i), []);
});

test('nenhum endereço MCP passa do teto de ferramentas', () => {
  const porEndereco = new Map<string, number>([['', DA_PLATAFORMA_NA_RAIZ]]);
  for (const [, d] of ferramentas) {
    // A categoria conta também o que está nas subcategorias dela.
    const enderecos = d.categoria ? [d.categoria, ...(d.subcategoria ? [`${d.categoria}/${d.subcategoria}`] : [])] : [''];
    for (const e of enderecos) porEndereco.set(e, (porEndereco.get(e) ?? 0) + 1);
  }
  assert.deepEqual([...porEndereco].filter(([, n]) => n > TETO), []);
});

test('parâmetro do caminho é campo obrigatório, escalar e não anulável', () => {
  const faltas = ferramentas.flatMap(([nome, d]) =>
    [...d.rota.matchAll(/:([A-Za-z_]+)/g)]
      .map((m) => m[1])
      .filter((p) => {
        const campo = d.campos?.[p];
        return !campo?.obrigatorio || campo.anulavel || ['lista', 'objeto', 'livre'].includes(campo.tipo);
      })
      .map((p) => `${nome}: ${p}`),
  );
  assert.deepEqual(faltas, []);
});

/** Cadastro (prefixo da ferramenta) → tabela do schema.json. */
const TABELA_DO_CADASTRO: Record<string, string> = {
  localidades: 'localidades', contornos: 'contornos', anuncios: 'anuncios', lancamentos: 'lancamentos', ancoras: 'ancoras',
  fontes: 'fontes_portal', atributos: 'atributos_def', vinculos: 'vinculos_nucleo', estudos: 'areas_estudo',
};

/**
 * Colunas obrigatórias que o `*_criar` aceita `null`, porque a preparação do
 * handler põe um valor no lugar (`??`, `??=` ou `!== false`) antes de gravar.
 * Fora da lista, o `null` vai ao banco ou a rota recusa, com uma exceção: a
 * `precisao_coordenada` de `anuncios_criar`. Sem coordenada, a preparação grava
 * a do ponto da localidade por cima do `null`; com coordenada, o `null` vai ao
 * banco. Por isso o campo não é anulável nem entra na lista.
 */
const NULL_SUBSTITUIDO_AO_CRIAR: Record<string, string[]> = {
  anuncios_criar: ['status', 'localidade_texto', 'confianca', 'qualidade', 'observado_em'],
  lancamentos_criar: ['confianca', 'verificado_em'],
  ancoras_criar: ['grupo', 'precisao_coordenada', 'confianca', 'url_fonte_coordenada', 'verificado_em', 'status'],
  fontes_criar: ['slug', 'tipo', 'frequencia', 'parser'],
  atributos_criar: ['ativo'],
  estudos_criar: ['tipo', 'estagio'],
};

test('coluna obrigatória não é anulável ao editar, e ao criar só com substituto no handler', () => {
  const { tabelas } = lerSchemaDaApp();
  const faltas = ferramentas.flatMap(([nome, d]) => {
    const [, cadastro, acao] = /^(.+)_(criar|editar)$/.exec(nome) ?? [];
    if (!acao) return [];
    const tabela = tabelas[TABELA_DO_CADASTRO[cadastro]];
    if (!tabela) return [`${nome}: sem tabela em TABELA_DO_CADASTRO`];
    const substituidos = acao === 'criar' ? NULL_SUBSTITUIDO_AO_CRIAR[nome] ?? [] : [];
    return Object.entries(d.campos ?? {})
      .filter(([c, campo]) => campo.anulavel && tabela.colunas[c]?.obrigatorio && !substituidos.includes(c))
      .map(([c]) => `${nome}: ${c}`);
  });
  assert.deepEqual(faltas, []);
});

test('campos de criar e editar da fábrica são os das DEF_* e os de controle', () => {
  const defs = { anuncios: DEF_ANUNCIOS, lancamentos: DEF_LANCAMENTOS, ancoras: DEF_ANCORAS, fontes: DEF_FONTES };
  for (const [nome, def] of Object.entries(defs)) {
    for (const [acao, doHandler, controle] of [['criar', def.camposCriar, []], ['editar', def.camposEditar, ['id', 'versao', 'motivo']]] as const) {
      const campos = Object.keys(manifesto.rotas[`${nome}_${acao}`].campos ?? {});
      assert.deepEqual(campos.sort(), [...doHandler, ...controle].sort(), `${nome}_${acao}`);
    }
  }
});
