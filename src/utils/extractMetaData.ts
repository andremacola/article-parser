// utils -> extractMetaData.ts

import { DOMParser } from 'linkedom'
import extractLdSchema from './extractLdSchema.ts'
import { findDateParts, formatFoundDate, readDateValue, resolveLocale } from './date/index.ts'
import type { FindDateOptions } from './date/index.ts'

/**
 * Find the content of the meta tag that best matches `attrs`.
 * Attributes are checked in priority order (first wins). When several meta
 * tags share the same attribute, the last one in the document wins.
 */
// property/name: the last tag wins, as in v8. itemprop: the first wins, because later ones
// belong to embedded items (e.g. the datePublished of a VideoObject inside the article).
function getMetaContentByPriority(nodes: Element[], attrs: string[]): string {
  for (const attr of attrs) {
    let content = ''
    for (const node of nodes) {
      const value = node.getAttribute('content')
      if (!value) continue
      const named = [node.getAttribute('property'), node.getAttribute('name')].some(x => x?.toLowerCase() === attr)
      if (named) content = value
      else if (!content && node.getAttribute('itemprop')?.toLowerCase() === attr) content = value
    }
    if (content) return content
  }
  return ''
}

export default (html: string, inputUrl = '', dateOptions: FindDateOptions = {}): Record<string, string> => {
  const entry: Record<string, string> = {
    url: '',
    shortlink: '',
    amphtml: '',
    canonical: '',
    title: '',
    description: '',
    image: '',
    author: '',
    source: '',
    published: '',
    modified: '',
    favicon: '',
    type: ''
  }

  const sourceAttrs = ['application-name', 'og:site_name', 'twitter:site', 'dc.title']
  const urlAttrs = ['og:url', 'twitter:url', 'parsely-link']
  const titleAttrs = ['og:title', 'twitter:title', 'parsely-title', 'title']
  const descriptionAttrs = ['og:description', 'twitter:description', 'parsely-description', 'description']
  const imageAttrs = [
    'og:image',
    'og:image:url',
    'og:image:secure_url',
    'twitter:image',
    'twitter:image:src',
    'parsely-image-url',
    'image'
  ]
  const authorAttrs = [
    'author',
    'creator',
    'og:creator',
    'article:author',
    'twitter:creator',
    'dc.creator',
    'parsely-author'
  ]
  const publishedTimeAttrs = [
    'article:published_time',
    'dc.date',
    'dc.date.issued',
    'dc.date.created',
    'dc:created',
    'dcterms.date',
    'datepublished',
    'published_time',
    'release_date',
    'date',
    'parsely-pub-date'
  ]
  const modifiedTimeAttrs = [
    'article:modified_time',
    'og:updated_time',
    'datemodified',
    'updated_time',
    'modified_time'
  ]
  const typeAttrs = ['og:type']

  const attributeLists: Record<string, string[]> = {
    source: sourceAttrs,
    url: urlAttrs,
    title: titleAttrs,
    description: descriptionAttrs,
    image: imageAttrs,
    author: authorAttrs,
    published: publishedTimeAttrs,
    modified: modifiedTimeAttrs,
    type: typeAttrs
  }

  const doc = new DOMParser().parseFromString(html, 'text/html')

  Array.from(doc.getElementsByTagName('link')).forEach(node => {
    const rel = node.getAttribute('rel')
    const href = node.getAttribute('href')
    if (rel && href) {
      if (!entry[rel] || rel === 'canonical') {
        entry[rel] = href
      }
      if (rel === 'icon' || rel === 'shortcut icon') {
        entry.favicon = href
      }
    }
  })

  const metaNodes = Array.from(doc.getElementsByTagName('meta'))
  for (const [key, attrs] of Object.entries(attributeLists)) {
    const val = getMetaContentByPriority(metaNodes, attrs)
    if (val !== '') {
      entry[key] = val
    }
  }

  const publishedFromMeta = entry.published !== ''
  const modifiedFromMeta = entry.modified !== ''

  const metadata = extractLdSchema(doc as unknown as Document, entry)

  metadata.publishedSource = !metadata.published ? '' : publishedFromMeta ? 'meta' : 'ld+json'

  if (!metadata.title) {
    metadata.title = doc.querySelector('head > title')?.textContent || ''
  }

  if (!metadata.url) {
    metadata.url = inputUrl
  }

  const locale = resolveLocale(doc as unknown as Document, dateOptions.locale)
  metadata.dateLocale = locale.code
  if (!readDateValue(metadata.modified, locale, dateOptions)) {
    metadata.modified = ''
  }

  if (!readDateValue(metadata.published, locale, dateOptions)) {
    const found = findDateParts(doc as unknown as Document, {
      ...dateOptions,
      locale,
      url: [metadata.url, inputUrl]
    })
    // The modified date is the last resort, after the page search.
    metadata.published = found ? formatFoundDate(found, dateOptions.timezone) : metadata.modified
    metadata.publishedSource = found?.source || (metadata.modified ? (modifiedFromMeta ? 'meta' : 'ld+json') : '')
  }

  return metadata
}
