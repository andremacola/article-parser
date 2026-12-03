// utils -> date -> locales -> en.ts

import type { DateLocale } from '../types.ts'

export const en: DateLocale = {
  code: 'en',
  months: {
    january: 1,
    jan: 1,
    february: 2,
    feb: 2,
    march: 3,
    mar: 3,
    april: 4,
    apr: 4,
    may: 5,
    june: 6,
    jun: 6,
    july: 7,
    jul: 7,
    august: 8,
    aug: 8,
    september: 9,
    sept: 9,
    sep: 9,
    october: 10,
    oct: 10,
    november: 11,
    nov: 11,
    december: 12,
    dec: 12
  },
  connectors: ['of'],
  timeConnectors: ['at'],
  ordinals: ['st', 'nd', 'rd', 'th'],
  dayFirst: false,
  timezone: 'Z',
  publishedLabels: ['published on', 'published', 'posted on', 'posted'],
  updatedLabels: ['last updated', 'updated on', 'updated', 'modified']
}
