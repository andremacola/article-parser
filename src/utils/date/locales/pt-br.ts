// utils -> date -> locales -> pt-br.ts

import type { DateLocale } from '../types.ts'

export const ptBr: DateLocale = {
  code: 'pt-br',
  months: {
    janeiro: 1,
    jan: 1,
    fevereiro: 2,
    fev: 2,
    marco: 3,
    mar: 3,
    abril: 4,
    abr: 4,
    maio: 5,
    mai: 5,
    junho: 6,
    jun: 6,
    julho: 7,
    jul: 7,
    agosto: 8,
    ago: 8,
    setembro: 9,
    set: 9,
    outubro: 10,
    out: 10,
    novembro: 11,
    nov: 11,
    dezembro: 12,
    dez: 12
  },
  connectors: ['de'],
  timeConnectors: ['as'],
  ordinals: ['º', '°', 'o'],
  dayFirst: true,
  timezone: '-03:00',
  publishedLabels: [
    'publicado em',
    'publicada em',
    'publicado',
    'publicada',
    'postado em',
    'postada em',
    'data de publicacao'
  ],
  updatedLabels: [
    'atualizado em',
    'atualizada em',
    'atualizado',
    'atualizada',
    'atualizacao',
    'modificado em',
    'editado em'
  ]
}
