import { Router, type Request } from 'express';
import type { HelperModuloApp, OpcoesChamarModulo } from '@urbiverso/sdk';
import { CAMPOS_MATRICULA, COLECOES_NUCLEO, FILTROS_ACEITOS, POR_PAGINA_NUCLEO } from '../../comum/imobiliario';
import { ErroApp, idDaRota, naoEncontrado, paginacao, rota } from './comum';

type Linha = Record<string, unknown>;

/**
 * Leitura do módulo imobiliário por rota da própria app (spec 5.25, D-140).
 * Não é repasse aberto: só as coleções e os filtros de `comum/imobiliario.ts`,
 * matrícula com lista fechada de campos, e nada guardado no servidor, porque o
 * resultado depende da permissão de quem chama.
 */
export const imobiliario: Router = Router();

/** O helper do módulo; sem ele no request (dependência não resolvida), `503 NUCLEO_INDISPONIVEL`. */
export function moduloImobiliario(req: Request): HelperModuloApp {
  const imob = req.modulos?.imobiliario;
  if (!imob) throw new ErroApp(503, 'NUCLEO_INDISPONIVEL', 'O módulo imobiliário não está disponível nesta instância.', ['Peça ao admin para instalar o módulo e ligar as flags de leitura da app.']);
  return imob;
}

/** `GET` no módulo. O erro dele sai com o mesmo status e código, inclusive 5xx, que o `rota()` sozinho viraria 500. */
async function lerModulo(req: Request, caminho: string, query?: OpcoesChamarModulo['query']): Promise<any> {
  const imob = moduloImobiliario(req);
  try {
    return await imob.chamar('GET', caminho, query ? { query } : undefined);
  } catch (e) {
    const x = e as { status?: unknown; codigo?: unknown; message?: string };
    if (typeof x?.status !== 'number' || x.status < 400 || x.status > 599) throw e;
    throw new ErroApp(x.status, typeof x.codigo === 'string' ? x.codigo : 'ERRO_CHAMAR_MODULO', x.message || 'O núcleo não respondeu.');
  }
}

function colecaoDaRota(req: Request): string {
  const colecao = req.params.colecao;
  if (!COLECOES_NUCLEO.includes(colecao)) {
    throw new ErroApp(400, 'COLECAO_NAO_PERMITIDA', `A app não lê "${colecao}" do imobiliário.`, [`Coleções: ${COLECOES_NUCLEO.join(', ')}.`]);
  }
  return colecao;
}

/** Matrícula: só a lista fechada. O resto: só valor simples, para registro aninhado (pessoa, matrícula) não sair junto. */
function projetar(colecao: string, linha: Linha): Linha {
  if (colecao === 'matriculas') return Object.fromEntries(CAMPOS_MATRICULA.map((c) => [c, linha[c] ?? null]));
  return Object.fromEntries(Object.entries(linha).filter(([, v]) => v === null || typeof v !== 'object'));
}

imobiliario.get('/imobiliario/:colecao', rota(async (req, res) => {
  const colecao = colecaoDaRota(req);
  const query: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(req.query)) {
    if (k === 'pagina' || k === 'por_pagina') continue;
    if (typeof v !== 'string') throw new ErroApp(400, 'FILTRO_INVALIDO', `${k} deve ter um valor só.`);
    if (k === 'busca') {
      if (v.trim()) query.busca = v.trim();
      continue;
    }
    if (!FILTROS_ACEITOS[colecao].includes(k)) {
      throw new ErroApp(400, 'FILTRO_INVALIDO', `${colecao} não aceita o filtro "${k}".`, [`Aceitos: ${['busca', ...FILTROS_ACEITOS[colecao]].join(', ')}.`]);
    }
    if (!/^[1-9]\d*$/.test(v)) throw new ErroApp(400, 'FILTRO_INVALIDO', `${k} deve ser inteiro positivo.`);
    query[k] = Number(v);
  }
  const { pagina, por_pagina } = paginacao(req, POR_PAGINA_NUCLEO);
  const r = await lerModulo(req, `/${colecao}`, { ...query, pagina, por_pagina });
  const dados: Linha[] = Array.isArray(r?.dados) ? r.dados : [];
  res.json({ dados: dados.map((l) => projetar(colecao, l)), total: r?.total ?? null, pagina, por_pagina, paginas: r?.paginas ?? null });
}));

/**
 * Matrícula por id usa o detalhe do módulo, no servidor, e só a lista fechada
 * sai: `id_legivel` e `confiabilidade` são derivados, que `buscarPorChave` não
 * devolve, e a listagem não filtra por id. Removida segue "não encontrada",
 * como na listagem.
 */
imobiliario.get('/imobiliario/:colecao/:id', rota(async (req, res) => {
  const colecao = colecaoDaRota(req);
  const registro: Linha | null = await lerModulo(req, `/${colecao}/${idDaRota(req)}`);
  if (!registro || (colecao === 'matriculas' && registro.removido_em)) throw naoEncontrado();
  res.json(projetar(colecao, registro));
}));
