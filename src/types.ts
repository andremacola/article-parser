// types.ts

import type { FoundDateSource } from './utils/date/types.ts'

/**
 * Minimal response used by the extractor. A Fetch API `Response` and an
 * impit response both match it.
 */
export type FetchResponse = {
  status: number
  arrayBuffer(): Promise<ArrayBuffer>
}

/** Custom fetch function signature. */
export type Fetcher = (url: string) => Promise<FetchResponse>

/** Per-site HTML pre/post processing transformation. */
export type Transformation = {
  /** URL regex patterns to match against article links. */
  patterns: RegExp[]
  /** Function to pre-process raw HTML before extraction. */
  pre?: (document: Document) => Document
  /** Function to post-process extracted article content. */
  post?: (document: Document) => Document
}

/** Options for finding the publication date. */
export type DateOptions = {
  /**
   * Language used to read dates, e.g. "pt-BR" or "en".
   * Default: from <html lang> or og:locale, then English.
   */
  locale?: string
  /**
   * UTC offset for dates without one, e.g. "-03:00".
   * Default: the locale timezone (pt-BR: "-03:00", en: "Z").
   */
  timezone?: string
  /**
   * Site-specific CSS selectors, checked before everything else.
   * Each element is read from its attributes (datetime, content, title,
   * data-*), then from its visible text ("Publicado em 13/07/2025").
   */
  selectors?: string[]
  /**
   * Convert `published` to UTC ISO ("2025-07-13T13:00:00.000Z").
   * Set `false` to keep the date as the page writes it. Default: true.
   */
  fmtIso?: boolean
}

/**
 * Where the publication date came from:
 * - "readability": Readability (JSON-LD or meta tags it understands)
 * - "meta": a meta tag (article:published_time, ...)
 * - "ld+json": an LD+JSON block
 * - "selector": a custom selector from `date.selectors`
 * - "structured": a structured element (<time datetime>, itemprop, ...)
 * - "url": the article URL path (/2025/07/13/)
 * - "text": visible text of a date-like element (.entry-date, ...)
 */
export type PublishedSource = 'readability' | 'meta' | 'ld+json' | FoundDateSource

/**
 * Legacy date options from the old fork (v8).
 * @deprecated Use `ParserOptions.date`.
 */
export type LegacyMetaDataOptions = {
  /** Comma-separated string or list. Use `date.selectors.primary`. */
  primarySelectors?: string | string[]
  /** Comma-separated string or list. Use `date.selectors.secondary`. */
  secondarySelectors?: string | string[]
  /** Use `date.locale`. */
  dateLanguage?: string
}

/** Options for the article extraction process. */
export type ParserOptions = {
  /** Words per minute for time-to-read estimation. Default: 300 */
  wordsPerMinute?: number
  /** Max characters for generated description. Default: 210 */
  descriptionTruncateLen?: number
  /** Min characters required to keep meta description. Default: 180 */
  descriptionLengthThreshold?: number
  /** Min characters required for article content. Default: 200 */
  contentLengthThreshold?: number
  /** Allowed HTML tags in output. Default: list of semantic/content tags. */
  allowedTags?: string[]
  /** Per-tag allowed attributes. Default: src, href, alt, etc. */
  allowedAttributes?: Record<string, string[]>
  /** Allowed domains for iframe src. Default: youtube, vimeo, etc. */
  allowedIframeDomains?: string[]
  /**
   * CSS selectors of elements to remove before Readability (ads, share bars).
   * `html`, `head` and `body` are never removed.
   */
  unwantedElements?: string[]
  /** Options for finding the publication date. */
  date?: DateOptions
  /** @deprecated Use `date`. Still read when `date` is not set. */
  metaData?: LegacyMetaDataOptions
}

/** Extracted article data structure. */
export type ArticleData = {
  /** Best resolved URL of the article. */
  url?: string
  /** Alternative URLs discovered (canonical, shortlink, amphtml). */
  links?: string[]
  /** Article title. */
  title?: string
  /** Short description or excerpt. */
  description?: string
  /** Main image URL. */
  image?: string
  /** Site favicon URL. */
  favicon?: string
  /** Author name. */
  author?: string
  /** Extracted article HTML content. */
  content?: string
  /** Original publisher/source domain. */
  source?: string
  /** Publication date string. */
  published?: string
  /** Where the publication date came from. "" when there is no date. */
  publishedSource?: PublishedSource | ''
  /** Last update date (article:modified_time, dateModified), in the same format as `published`. */
  modified?: string
  /** Estimated time to read in seconds. */
  ttr?: number
  /** Page type (e.g. "article"). */
  type?: string
}
