// tests/date-options.test.ts

import { describe, expect, test } from 'bun:test'
import { defaultPrimarySelectors, defaultSecondarySelectors, extractFromHtml } from '../mod.ts'
import { en, readDateValue } from '../src/utils/date/index.ts'
import extractMetaData from '../src/utils/extractMetaData.ts'

const url = 'https://site.com.br/noticias/titulo-da-noticia'

const body = `<p>${'Texto da notícia com conteúdo suficiente. '.repeat(20)}</p>`

const page = (head: string, meta = '', lang = 'pt-BR'): string =>
  `<html lang="${lang}"><head><title>Título da notícia</title>${head}</head>
<body><article><h1>Título da notícia</h1>${meta}${body}</article></body></html>`

describe('readDateValue', () => {
  test.each([
    ['2025-07-13T10:30:00-03:00', true],
    ['Thu, 31 Jul 2025 21:41:45 -0000', true],
    ['13/07/2025', true],
    ['', false],
    [undefined, false],
    ['-0001-11-30T00:00:00+00:00', false],
    ['0000-00-00 00:00:00', false],
    ['not a date', false],
    ['2099-01-01', false],
    ['2025-02-31', false],
    ['Comments 12', false]
  ])('%s -> %s', (value, expected) => {
    expect(readDateValue(value, en) !== null).toBe(expected)
  })
})

describe('extractMetaData - invalid meta dates', () => {
  test('replaces a negative meta date with the date found in the page', () => {
    const html = page(
      `<meta property="article:published_time" content="-0001-11-30T00:00:00+00:00">`,
      `<div class="entry-date">13/07/2025 às 10h30</div>`
    )
    expect(extractMetaData(html).published).toBe('2025-07-13T10:30:00-03:00')
  })

  test('reads the date from the input url when the meta url has none', () => {
    const html = page(`<meta property="og:url" content="${url}">`)
    const result = extractMetaData(html, 'https://site.com.br/2025/07/13/x')
    expect(result.url).toBe(url)
    expect(result.published).toBe('2025-07-13T00:00:00-03:00')
    expect(result.publishedSource).toBe('url')
  })

  test('keeps a valid meta date', () => {
    const html = page(
      `<meta property="article:published_time" content="2025-07-10T08:00:00Z">`,
      `<div class="entry-date">13/07/2025</div>`
    )
    expect(extractMetaData(html).published).toBe('2025-07-10T08:00:00Z')
  })
})

describe('parseFromHtml - date options', () => {
  test('date.locale reads ambiguous dates', async () => {
    const html = page('', `<div class="date">07/08/2025</div>`, 'en')
    const asEn = await extractFromHtml(html, url)
    const asPt = await extractFromHtml(html, url, {
      date: { locale: 'pt-BR' }
    })
    expect(asEn?.published).toBe('2025-07-08T00:00:00.000Z')
    expect(asPt?.published).toBe('2025-08-07T03:00:00.000Z')
  })

  test('date.timezone overrides the locale timezone', async () => {
    const html = page('', `<div class="date">13/07/2025 10:30</div>`)
    const result = await extractFromHtml(html, url, {
      date: { timezone: '-05:00' }
    })
    expect(result?.published).toBe('2025-07-13T15:30:00.000Z')
  })

  test('date.fmtIso false keeps the date as the page writes it', async () => {
    const meta = page('<meta property="article:published_time" content="2026-12-02T08:08:21+00:00">')
    const found = page('', `<div class="date">13/07/2025 10:30</div>`)
    expect((await extractFromHtml(meta, url))?.published).toBe('2026-12-02T08:08:21.000Z')
    expect((await extractFromHtml(meta, url, { date: { fmtIso: false } }))?.published).toBe('2026-12-02T08:08:21+00:00')
    expect((await extractFromHtml(found, url, { date: { fmtIso: false } }))?.published).toBe(
      '2025-07-13T10:30:00-03:00'
    )
  })

  test('date.selectors adds custom selectors', async () => {
    const html = page('', `<div class="quando">13/07/2025 10:30</div>`)
    const without = await extractFromHtml(html, url)
    const withSelector = await extractFromHtml(html, url, {
      date: { selectors: ['.quando'] }
    })
    expect(without?.published).toBe('')
    expect(withSelector?.published).toBe('2025-07-13T13:30:00.000Z')
  })

  test('legacy metaData options still work', async () => {
    const html = page('', `<div class="quando">07/08/2025</div>`, 'en')
    const result = await extractFromHtml(html, url, {
      metaData: { secondarySelectors: '.quando, .outra', dateLanguage: 'pt-br' }
    })
    expect(result?.published).toBe('2025-08-07T03:00:00.000Z')
  })

  test('date options win over legacy metaData', async () => {
    const html = page('', `<div class="quando">07/08/2025</div>`, 'en')
    const result = await extractFromHtml(html, url, {
      date: { selectors: ['.quando'] },
      metaData: { dateLanguage: 'pt-br' }
    })
    expect(result?.published).toBe('2025-07-08T00:00:00.000Z')
  })

  test('ignores an unusable Readability date', async () => {
    const html = page(
      `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: 'Título da notícia',
        datePublished: '-0001-11-30T00:00:00+00:00'
      })}</script>`,
      `<div class="entry-date">13/07/2025</div>`
    )
    const result = await extractFromHtml(html, url)
    expect(result?.published).toBe('2025-07-13T03:00:00.000Z')
  })
})

describe('parseFromHtml - publishedSource', () => {
  const ld = (date: string): string =>
    `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: 'Título da notícia',
      datePublished: date
    })}</script>`
  const ldNoContext = (date: string): string =>
    `<script type="application/ld+json">${JSON.stringify({ '@type': 'NewsArticle', datePublished: date })}</script>`

  test.each([
    ['readability', ld('2025-07-13T10:30:00-03:00'), '', url],
    // article:published_time is read by Readability first: use a meta tag
    // that only extractMetaData knows.
    ['meta', `<meta name="dc.date" content="2025-07-13T10:30:00Z">`, '', url],
    ['readability', `<meta property="article:published_time" content="2025-07-13T10:30:00Z">`, '', url],
    ['ld+json', ldNoContext('2025-07-13T10:30:00-03:00'), '', url],
    ['structured', '', `<time datetime="2025-07-13">13/07</time>`, url],
    ['url', '', '', 'https://site.com.br/2025/07/13/noticia'],
    ['text', '', `<div class="date">13/07/2025</div>`, url],
    ['', '', '', url]
  ])('%s', async (expected, head, meta, pageUrl) => {
    const result = await extractFromHtml(page(head, meta), pageUrl)
    expect(result?.publishedSource).toBe(expected as '')
  })

  test('selector', async () => {
    const html = page('', `<div class="quando">13/07/2025</div>`)
    const result = await extractFromHtml(html, url, {
      date: { selectors: ['.quando'] }
    })
    expect(result?.publishedSource).toBe('selector')
  })

  test('replaced unusable meta date reports the page source', async () => {
    const html = page(
      `<meta property="article:published_time" content="-0001-11-30T00:00:00+00:00">`,
      `<div class="entry-date">13/07/2025</div>`
    )
    const result = await extractFromHtml(html, url)
    expect(result?.publishedSource).toBe('text')
  })
})

test('exports the default selectors', () => {
  expect(defaultPrimarySelectors).toContain('time[datetime]')
  expect(defaultSecondarySelectors).toContain('.entry-date')
})

describe('parseFromHtml - published and modified dates', () => {
  const modifiedMeta = '<meta property="article:modified_time" content="2025-07-20T10:00:00Z">'

  test('a published meta date wins over a modified one, which is returned apart', async () => {
    const html = page(`${modifiedMeta}<meta name="published_time" content="2025-07-13T10:00:00Z">`)
    const result = await extractFromHtml(html, url)
    expect(result?.published).toBe('2025-07-13T10:00:00.000Z')
    expect(result?.modified).toBe('2025-07-20T10:00:00.000Z')
  })

  test('LD+JSON datePublished wins over a modified meta date', async () => {
    const ld = JSON.stringify({ '@type': 'NewsArticle', datePublished: '2025-07-13T10:00:00Z' })
    const html = page(`${modifiedMeta}<script type="application/ld+json">${ld}</script>`)
    const result = await extractFromHtml(html, url)
    expect(result?.published).toBe('2025-07-13T10:00:00.000Z')
    expect(result?.publishedSource).toBe('ld+json')
  })

  test('the modified date is the last resort for published', async () => {
    const result = await extractFromHtml(page(modifiedMeta), url)
    expect(result?.published).toBe('2025-07-20T10:00:00.000Z')
    expect(result?.publishedSource).toBe('meta')
  })

  test('an impossible meta date gives way to the page date', async () => {
    const html = page('<meta name="dc.date" content="2025-02-31">', '<div class="entry-date">13/07/2025</div>')
    const result = await extractFromHtml(html, url)
    expect(result?.published).toBe('2025-07-13T03:00:00.000Z')
    expect(result?.publishedSource).toBe('text')
  })

  test.each([
    ['07/08/2025', '2025-08-07T03:00:00.000Z'],
    ['13 de julho de 2025', '2025-07-13T03:00:00.000Z'],
    ['2025-07-13T10:30:00', '2025-07-13T13:30:00.000Z']
  ])('a pt-BR meta date %s is read with the page locale and timezone', async (value, expected) => {
    const result = await extractFromHtml(page(`<meta name="dc.date" content="${value}">`), url)
    expect(result?.published).toBe(expected)
    expect(result?.publishedSource).toBe('meta')
  })
})
