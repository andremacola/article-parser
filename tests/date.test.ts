// tests/date.test.ts

import { describe, expect, test } from 'bun:test'
import {
  en,
  extractDates,
  getLocale,
  parseDate,
  pickPublishedDate,
  ptBr,
  toIsoString
} from '../src/utils/date/index.ts'
import type { DateLocale } from '../src/utils/date/index.ts'

const now = new Date('2026-01-01T00:00:00Z')

/** Parse a text and format it with the locale timezone. */
const read = (text: string, locale: DateLocale = ptBr): string | null => {
  const parts = parseDate(text, locale, { now })
  return parts ? toIsoString(parts, locale.timezone) : null
}

describe('parseDate - pt-BR', () => {
  test.each([
    // Written in full
    ['13 de julho de 2025', '2025-07-13T00:00:00-03:00'],
    ['13 de Julho de 2025', '2025-07-13T00:00:00-03:00'],
    ['Domingo, 13 de julho de 2025', '2025-07-13T00:00:00-03:00'],
    ['1º de julho de 2025', '2025-07-01T00:00:00-03:00'],
    ['1° de março de 2025', '2025-03-01T00:00:00-03:00'],
    ['2 de marco de 2025', '2025-03-02T00:00:00-03:00'],
    ['13 de julho de 2025 às 10h30', '2025-07-13T10:30:00-03:00'],
    ['13 de julho de 2025, 18h', '2025-07-13T18:00:00-03:00'],
    // Short month
    ['13 jul 2025', '2025-07-13T00:00:00-03:00'],
    ['13 jul. 2025', '2025-07-13T00:00:00-03:00'],
    ['13 de jul. de 2025', '2025-07-13T00:00:00-03:00'],
    ['13/jul/2025', '2025-07-13T00:00:00-03:00'],
    ['13.jul.2025', '2025-07-13T00:00:00-03:00'],
    ['13-set-2025', '2025-09-13T00:00:00-03:00'],
    ['05 out 2025 09:15', '2025-10-05T09:15:00-03:00'],
    // Month first
    ['julho 22, 2025', '2025-07-22T00:00:00-03:00'],
    // Numeric
    ['13/07/2025', '2025-07-13T00:00:00-03:00'],
    ['13/07/25', '2025-07-13T00:00:00-03:00'],
    ['13.07.2025', '2025-07-13T00:00:00-03:00'],
    ['13-07-2025', '2025-07-13T00:00:00-03:00'],
    ['07/08/2025', '2025-08-07T00:00:00-03:00'],
    ['13/07/2025 10:30', '2025-07-13T10:30:00-03:00'],
    ['13/07/2025 - 10h30', '2025-07-13T10:30:00-03:00'],
    ['13/07/2025 às 10h30min', '2025-07-13T10:30:00-03:00'],
    ['13/07/2025 | 10h30', '2025-07-13T10:30:00-03:00'],
    ['Published at 11/09/2024 07h33 am', '2024-09-11T07:33:00-03:00'],
    ['11/09/2024 07h33 pm', '2024-09-11T19:33:00-03:00'],
    // Year first
    ['2025/07/13', '2025-07-13T00:00:00-03:00'],
    // Inside a sentence
    ['Por Redação • 13/07/2025 às 10h30 • 2 min de leitura', '2025-07-13T10:30:00-03:00']
  ])('%s', (text, expected) => {
    expect(read(text)).toBe(expected)
  })
})

describe('parseDate - en', () => {
  test.each([
    ['July 13, 2025', '2025-07-13T00:00:00Z'],
    ['Jul 13th, 2025', '2025-07-13T00:00:00Z'],
    ['13th of July 2025', '2025-07-13T00:00:00Z'],
    ['Sunday, July 13, 2025 at 10:30 pm', '2025-07-13T22:30:00Z'],
    ['07/08/2025', '2025-07-08T00:00:00Z'],
    ['13/07/2025', '2025-07-13T00:00:00Z']
  ])('%s', (text, expected) => {
    expect(read(text, en)).toBe(expected)
  })
})

describe('parseDate - technical formats', () => {
  test.each([
    ['2025-07-13', '2025-07-13T00:00:00-03:00'],
    ['2025-07-13T10:30:00-03:00', '2025-07-13T10:30:00-03:00'],
    ['2025-07-13T10:30:00Z', '2025-07-13T10:30:00Z'],
    ['2025-07-13T10:30:00.123+0000', '2025-07-13T10:30:00Z'],
    ['2025-07-13 10:30', '2025-07-13T10:30:00-03:00'],
    ['Thu, 31 Jul 2025 21:41:45 -0000', '2025-07-31T21:41:45Z'],
    ['Thu, 31 Jul 2025 21:41:45 +0100', '2025-07-31T21:41:45+01:00']
  ])('%s', (text, expected) => {
    expect(read(text)).toBe(expected)
  })
})

describe('parseDate - rejects', () => {
  test.each([
    ['31/02/2025', 'impossible day'],
    ['13/13/2025', 'impossible month'],
    ['01/01/1985', 'too old'],
    ['13/07/2027', 'in the future'],
    ['1.2.2025.4', 'version number'],
    ['(98) 98765-4321', 'phone number'],
    ['R$ 13.072,25', 'price'],
    ['sem data aqui', 'no date'],
    ['13 julhos 2025', 'not a month']
  ])('%s (%s)', text => {
    expect(read(text)).toBeNull()
  })
})

describe('extractDates', () => {
  test('returns all dates in reading order', () => {
    const text = 'Publicado em 13/07/2025 | Atualizado em 14 de julho de 2025'
    const dates = extractDates(text, ptBr, { now })
    expect(dates.map(d => toIsoString(d.parts, '-03:00'))).toEqual([
      '2025-07-13T00:00:00-03:00',
      '2025-07-14T00:00:00-03:00'
    ])
    expect(dates[0].text).toBe('13/07/2025')
  })

  test('keeps the most specific match when matches overlap', () => {
    const dates = extractDates('2025-07-13T10:30:00Z', ptBr, { now })
    expect(dates).toHaveLength(1)
    expect(dates[0].parts.hour).toBe(10)
  })
})

describe('pickPublishedDate', () => {
  const pick = (text: string): string | null => {
    const parts = pickPublishedDate(text, ptBr, { now })
    return parts ? toIsoString(parts, '-03:00') : null
  }

  test.each([
    ['Publicado em 13/07/2025 às 10h30 | Atualizado em 14/07/2025 às 08h', '2025-07-13T10:30:00-03:00'],
    ['Atualizado em 14/07/2025 - Publicado em 13/07/2025', '2025-07-13T00:00:00-03:00'],
    ['Atualizado em: 14/07/2025 | 13/07/2025', '2025-07-13T00:00:00-03:00'],
    ['Atualizado em 14/07/2025', '2025-07-14T00:00:00-03:00'],
    ['Published on July 13, 2025. Updated July 14, 2025', '2025-07-13T00:00:00-03:00'],
    ['Last updated July 14, 2025 / July 13, 2025', '2025-07-13T00:00:00-03:00'],
    ['sem data', null]
  ])('%s', (text, expected) => {
    expect(pick(text)).toBe(expected)
  })
})

describe('getLocale', () => {
  test.each([
    ['pt-BR', 'pt-br'],
    ['pt_br', 'pt-br'],
    ['pt', 'pt-br'],
    ['en-US', 'en'],
    ['fr', 'en'],
    ['', 'en']
  ])('%s -> %s', (code, expected) => {
    expect(getLocale(code).code).toBe(expected)
  })
})

test.each(['13 jul 10:30', '13 jul 10h30'])('a time after a date with no year is not a year: %s', text => {
  expect(read(text)).toBeNull()
})
