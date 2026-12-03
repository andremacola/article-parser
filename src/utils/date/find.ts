// utils -> date -> find.ts
//
// Find the publication date in an HTML document. Steps, first hit wins:
// 0. Custom selectors from the options (site-specific, most trusted)
// 1. Structured elements: <time datetime>, itemprop="datePublished", ...
// 2. Date in the article URL: /2025/07/13/ or /2025-07-13
// 3. Visible text in date-like elements (.entry-date, .post-date, ...),
//    preferring dates after a "published" label.
// Update dates from structured elements are used only as a last resort.

import { toIsoString } from './format.ts'
import { getLocale } from './locales/index.ts'
import { parseDate, pickPublishedDate } from './parse.ts'
import type { DateLocale, DateParts, FoundDateSource, ParseDateOptions } from './types.ts'

/** Options for finding a date in a document. */
export type FindDateOptions = ParseDateOptions & {
  /**
   * Article URL(s), used to read a date from the path. With a list, the
   * first URL with a date wins.
   */
  url?: string | string[]
  /** Locale object or code ("pt-BR"). Default: from the document. */
  locale?: DateLocale | string
  /** UTC offset for dates without one. Default: the locale timezone. */
  timezone?: string
  /**
   * Site-specific CSS selectors, checked before everything else. Each
   * element is read from its attributes (datetime, content, title, data-*),
   * then from its visible text.
   */
  selectors?: string[]
}

/** A date found in a document. */
export type FoundDate = {
  parts: DateParts
  locale: DateLocale
  source: FoundDateSource
}

export const defaultPrimarySelectors = [
  '[itemprop~=datePublished]',
  '[itemprop~=dateCreated]',
  'time[datetime]',
  '[datetime]',
  'abbr.published',
  'time'
]

export const defaultSecondarySelectors = [
  '.published',
  '.date-published',
  '.data-publicacao',
  '.post-date',
  '.posts-date',
  '.entry-date',
  '.article-date',
  '.article-pubdate',
  '.article-publishdate',
  '.article-createdate',
  '.date-header',
  '.date',
  '.data',
  '.post-time',
  '.entry-time',
  '.article-time',
  '.article-pubtime',
  '.article-publishtime',
  '.article-createtime',
  '.meta-date',
  '.post-meta',
  '.entry-meta',
  '.byline',
  '.article-updatedate',
  '.article-updatetime',
  '.article-modifieddate',
  '.article-modifiedtime'
]

/** Hints that an element holds an update date, not a publication date. */
const UPDATED_HINT = /modif|update|atualiza/i
// WordPress marks an unmodified post as "entry-date published updated".
const PUBLISHED_HINT = /publish|publica|created/i

const isUpdatedElement = (el: Element): boolean => {
  const hints = `${el.getAttribute('itemprop') || ''} ${el.getAttribute('class') || ''}`
  return UPDATED_HINT.test(hints) && !PUBLISHED_HINT.test(hints)
}

/**
 * Choose the locale: explicit option, then <html lang>, then og:locale.
 */
export const resolveLocale = (doc: Document, locale?: DateLocale | string): DateLocale => {
  if (locale && typeof locale !== 'string') return locale
  const code =
    locale ||
    doc.documentElement?.getAttribute('lang') ||
    doc.querySelector('meta[property="og:locale"]')?.getAttribute('content') ||
    ''
  return getLocale(code)
}

/** Read a date from a URL path: /2025/07/13/ or /2025-07-13. */
export const dateFromUrl = (url: string, options: ParseDateOptions = {}): DateParts | null => {
  let path = url
  try {
    path = new URL(url).pathname
  } catch {
    // not an absolute URL: use as is
  }
  const m = /\/(\d{4})[/-](\d{2})[/-](\d{2})(?:[^\d]|$)/.exec(path)
  if (!m) return null
  return parseDate(`${m[1]}-${m[2]}-${m[3]}`, getLocale('en'), options)
}

const query = (doc: Document, selectors: string[]): Element[] => {
  const seen = new Set<Element>()
  const result: Element[] = []
  for (const selector of selectors) {
    let nodes: Element[] = []
    try {
      nodes = Array.from(doc.querySelectorAll(selector))
    } catch {
      continue // invalid selector from options
    }
    for (const node of nodes) {
      if (!seen.has(node)) {
        seen.add(node)
        result.push(node)
      }
    }
  }
  return result
}

const fromElement = (el: Element, locale: DateLocale, options: ParseDateOptions): DateParts | null => {
  const dataAttrs = Array.from(el.attributes || [])
    .map(a => a.name)
    .filter(name => name.startsWith('data-'))
  for (const attr of ['datetime', 'content', 'title', ...dataAttrs]) {
    const value = el.getAttribute(attr)
    const parts = value ? parseDate(value, locale, options) : null
    if (parts) return parts
  }
  return pickPublishedDate(el.textContent || '', locale, options)
}

/** Find the publication date in a document, with where it came from. */
export const findDateParts = (doc: Document, options: FindDateOptions = {}): FoundDate | null => {
  const locale = resolveLocale(doc, options.locale)

  // 0. Custom selectors: the caller chose them, so take the first date.
  for (const el of query(doc, options.selectors || [])) {
    const parts = fromElement(el, locale, options)
    if (parts) return { parts, locale, source: 'selector' }
  }

  // 1. Structured elements. Update dates only if nothing else is found.
  let updated: DateParts | null = null
  for (const el of query(doc, defaultPrimarySelectors)) {
    const parts = fromElement(el, locale, options)
    if (!parts) continue
    if (!isUpdatedElement(el)) return { parts, locale, source: 'structured' }
    updated ??= parts
  }

  // 2 and 3. URL date and visible text.
  let textDate: DateParts | null = null
  for (const el of query(doc, defaultSecondarySelectors)) {
    textDate = pickPublishedDate(el.textContent || '', locale, options)
    if (textDate) break
  }

  const urls = Array.isArray(options.url) ? options.url : [options.url]
  let urlDate: DateParts | null = null
  for (const url of urls) {
    urlDate = url ? dateFromUrl(url, options) : null
    if (urlDate) break
  }
  if (urlDate) {
    // Prefer the text date when it is the same day: it may hold the time.
    const sameDay =
      textDate && textDate.year === urlDate.year && textDate.month === urlDate.month && textDate.day === urlDate.day
    return sameDay && textDate ? { parts: textDate, locale, source: 'text' } : { parts: urlDate, locale, source: 'url' }
  }

  if (textDate) return { parts: textDate, locale, source: 'text' }
  return updated ? { parts: updated, locale, source: 'structured' } : null
}

/** Format a found date as ISO 8601 with an explicit offset. */
export const formatFoundDate = (found: FoundDate, timezone?: string): string =>
  toIsoString(found.parts, timezone || found.locale.timezone)

/**
 * Find the publication date in a document as an ISO 8601 string with an
 * explicit offset. Returns "" when no date is found.
 */
export const findDate = (doc: Document, options: FindDateOptions = {}): string => {
  const found = findDateParts(doc, options)
  return found ? formatFoundDate(found, options.timezone) : ''
}
