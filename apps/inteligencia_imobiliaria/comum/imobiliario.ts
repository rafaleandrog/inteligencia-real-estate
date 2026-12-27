/**
 * O que a app lê do módulo imobiliário (spec 5.25, D-140): a mesma lista vale
 * para a rota da app (`backend/rotas/imobiliario.ts`, que recusa o resto) e
 * para o cliente da tela (`nucleo-cliente.ts`).
 */

/** Por chamada, `por_pagina` máximo do núcleo (nucleo.md, Paginação). */
export const POR_PAGINA_NUCLEO = 200;

/** Filtros de igualdade que o núcleo aceita, conferidos no SDK 131 em 2026-12-27 (nucleo.md, Filtros de igualdade exata). */
export const FILTROS_ACEITOS: Readonly<Record<string, readonly string[]>> = {
  lotes: ['parcelamento_id', 'incorporacao_id', 'matricula_id'],
  glebas: ['matricula_id'],
  unidades: ['incorporacao_id', 'matricula_id'],
  parcelamentos: ['setor_habitacional_id'],
  incorporacoes: [],
  matriculas: [],
  'setores-habitacionais': [],
};

/** Coleções que a app lê. */
export const COLECOES_NUCLEO = Object.keys(FILTROS_ACEITOS);

/** Lista fechada do que sai de uma matrícula: só o que a tela mostra. Certidão, ônus e proprietário nunca. */
export const CAMPOS_MATRICULA = ['id', 'id_legivel', 'numero', 'cri', 'uf', 'status', 'area', 'confiabilidade'] as const;
