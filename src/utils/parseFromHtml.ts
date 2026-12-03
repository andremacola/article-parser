// utils -> parseFromHtml.ts

import { getTTR, stripTags, truncateByChar, unique } from '@pwshub/bellajs'

import { cleanify, countImages } from './html.ts'

import {
  absolutify as absolutifyUrl,
  chooseBestUrl,
  getDomain,
  isValid as isValidUrl,
  normalize as normalizeUrls,
  purify as purifyUrl
} from './linker.ts'

import extractMetaData from './extractMetaData.ts'

import { getLocale, readDateValue, toIsoString } from './date/index.ts'
import type { DateLocale, FindDateOptions } from './date/index.ts'

import extractWithReadability from './extractWithReadability.ts'

import { execPostParser, execPreParser } from './transformation.ts'

import { defaultAllowedAttributes, defaultAllowedIframeDomains, defaultAllowedTags } from '../config.ts'

import type { ArticleData, ParserOptions, PublishedSource } from '../types.ts'

/** Format a date value as UTC ISO, or keep it as the page writes it. "" when unusable. */
const formatDate = (value: string, locale: DateLocale, options: FindDateOptions, fmtIso: boolean): string => {
  const parts = readDateValue(value, locale, options)
  if (!parts) return ''
  return fmtIso ? new Date(toIsoString(parts, options.timezone || locale.timezone)).toISOString() : value
}

const summarize = ({
  desc,
  text,
  threshold,
  maxlen
}: {
  desc: string
  text: string
  threshold: number
  maxlen: number
}): string => {
  return desc.length > threshold || !text ? desc : truncateByChar(text, maxlen).replace(/\n/g, ' ')
}

const toList = (value?: string | string[]): string[] =>
  (Array.isArray(value) ? value : (value || '').split(',')).map(s => s.trim()).filter(Boolean)

/** Read date options, falling back to the legacy `metaData` options. */
const getDateOptions = (parserOptions: ParserOptions): FindDateOptions => {
  const { date, metaData } = parserOptions
  if (date || !metaData) return date || {}
  return {
    locale: metaData.dateLanguage,
    selectors: [...toList(metaData.primarySelectors), ...toList(metaData.secondarySelectors)]
  }
}

// deno-lint-ignore require-await
export default async (
  inputHtml: string,
  inputUrl = '',
  parserOptions: ParserOptions = {}
): Promise<ArticleData | null> => {
  const dateOptions = getDateOptions(parserOptions)
  const meta = extractMetaData(inputHtml, inputUrl, dateOptions)

  let title = meta.title

  const {
    url,
    shortlink,
    amphtml,
    canonical,
    description: metaDesc,
    image: metaImg,
    author,
    published,
    publishedSource,
    modified,
    dateLocale,
    favicon: metaFav,
    type
  } = meta

  const {
    wordsPerMinute = 300,
    descriptionTruncateLen = 210,
    descriptionLengthThreshold = 180,
    contentLengthThreshold = 200,
    allowedTags = defaultAllowedTags,
    allowedAttributes = defaultAllowedAttributes,
    allowedIframeDomains = defaultAllowedIframeDomains,
    unwantedElements = []
  } = parserOptions
  const fmtIso = parserOptions.date?.fmtIso !== false
  const locale = getLocale(dateLocale)

  const links = unique(
    [url, shortlink, amphtml, canonical, inputUrl].filter(isValidUrl).map(purifyUrl as (s: string) => string)
  )

  if (!links.length) {
    return null
  }

  const bestUrl = chooseBestUrl(links, title)

  const normalizedHtml = normalizeUrls(inputHtml, bestUrl)
  const preTransformedHtml = execPreParser(normalizedHtml, links, unwantedElements)
  const readabilityExtracted = extractWithReadability(preTransformedHtml, bestUrl)

  if (!title) {
    title = readabilityExtracted?.title || ''
  }

  if (!title) {
    return null
  }

  // When no article body is found (or it is too short), keep the metadata
  // and return an empty `content` instead of discarding the whole result.
  let content = ''
  if (readabilityExtracted) {
    const postTransformedHtml = execPostParser(readabilityExtracted.content, links)
    content =
      cleanify(postTransformedHtml, {
        allowedTags,
        allowedAttributes,
        allowedIframeDomains
      }) || ''
  }

  let textContent = content ? stripTags(content) : ''
  if (textContent.length < contentLengthThreshold) {
    content = ''
    textContent = ''
  }

  const description = summarize({
    desc: readabilityExtracted?.excerpt || metaDesc,
    // Image captions ("(Foto: Divulgação)") are not part of the article summary.
    text: textContent && stripTags(content.replace(/<figcaption[\s\S]*?<\/figcaption>/gi, '')),
    threshold: descriptionLengthThreshold,
    maxlen: descriptionTruncateLen
  })

  const image = metaImg ? absolutifyUrl(bestUrl, metaImg) : ''
  const favicon = metaFav ? absolutifyUrl(bestUrl, metaFav) : ''

  const imgcount = countImages(content)
  const readabilityDate = formatDate(readabilityExtracted?.publishedTime || '', locale, dateOptions, fmtIso)

  return {
    url: bestUrl,
    title,
    description,
    links,
    image,
    content,
    author: author || readabilityExtracted?.byline || '',
    favicon,
    source: readabilityExtracted?.siteName || getDomain(bestUrl),
    ...(readabilityDate
      ? { published: readabilityDate, publishedSource: 'readability' as const }
      : {
          published: formatDate(published, locale, dateOptions, fmtIso),
          publishedSource: publishedSource as PublishedSource | ''
        }),
    modified: formatDate(modified, locale, dateOptions, fmtIso),
    ttr: getTTR(textContent, imgcount, wordsPerMinute),
    type
  }
}
