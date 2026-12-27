/**
 * Guarda do bloco `rotas` do manifesto (mcp.md, "Rotas próprias das apps"):
 * o router real e a declaração batem nos dois sentidos, nenhum endereço passa
 * do teto de ferramentas e todo parâmetro de caminho é campo obrigatório.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rotas, rotasPessoais } from '../backend/rotas';
import { RAIZ_APP, rotasRegistradas } from './infra';

interface Declaracao {
  rota: string;
  classe?: string;
  categoria?: string;
  subcategoria?: string;
  campos?: Record<string, { tipo: string; obrigatorio?: boolean }>;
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

test('parâmetro do caminho é campo obrigatório e escalar da ferramenta', () => {
  const faltas = ferramentas.flatMap(([nome, d]) =>
    [...d.rota.matchAll(/:([A-Za-z_]+)/g)]
      .map((m) => m[1])
      .filter((p) => {
        const campo = d.campos?.[p];
        return !campo?.obrigatorio || ['lista', 'objeto', 'livre'].includes(campo.tipo);
      })
      .map((p) => `${nome}: ${p}`),
  );
  assert.deepEqual(faltas, []);
});
