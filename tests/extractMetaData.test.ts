// tests/extractMetaData.test.ts

import { test } from 'bun:test'
import { readText } from './helpers.ts'
import { assertEquals } from './assert.ts'
import { hasProperty, isObject } from '@pwshub/bellajs'
import extractMetaData from '../src/utils/extractMetaData.ts'

const keys = 'url shortlink amphtml canonical title description image author source published favicon type'.split(' ')

function isDateString(date: unknown): boolean {
  if (typeof date !== 'string') return false
  const d = new Date(date)
  return !isNaN(d.getTime())
}

test('extractMetaData - good content', () => {
  const html = readText('tests/test-data/regular-article.html')
  const result = extractMetaData(html)
  assertEquals(isObject(result), true)
  keys.forEach(k => {
    assertEquals(hasProperty(result, k), true)
  })
})

test('extractMetaData - json ld schema content', () => {
  const html = readText('tests/test-data/regular-article-json-ld.html')
  const result = extractMetaData(html)
  assertEquals(isObject(result), true)
  keys.forEach(k => {
    assertEquals(hasProperty(result, k), true)
  })
})

test('extractMetaData - json ld schema fills empty meta fields', () => {
  const ldJson = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    author: { name: 'JSON Author' },
    datePublished: '2026-01-02T03:04:05Z',
    description: 'JSON description',
    image: 'https://example.com/json.jpg'
  }
  const body = '<p>' + 'Article text. '.repeat(50) + '</p>'
  const html = `<html><head>
<title>Fixture article</title>
<script type="application/ld+json">${JSON.stringify(ldJson)}</script>
</head><body><article><h1>Fixture article</h1>${body}</article></body></html>`
  const result = extractMetaData(html)
  assertEquals(result.author, 'JSON Author')
  assertEquals(result.published, '2026-01-02T03:04:05Z')
  assertEquals(result.description, 'JSON description')
  assertEquals(result.image, 'https://example.com/json.jpg')
})

test('extractMetaData - find date', () => {
  const html1 = readText('tests/test-data/regular-article-date-time.html')
  const html2 = readText('tests/test-data/regular-article-date-itemprop.html')
  const html3 = readText('tests/test-data/regular-article-date-span.html')
  const result1 = extractMetaData(html1)
  const result2 = extractMetaData(html2)
  const result3 = extractMetaData(html3)
  assertEquals(isObject(result1), true)
  assertEquals(isObject(result2), true)
  assertEquals(isObject(result3), true)
  keys.forEach(k => {
    assertEquals(hasProperty(result1, k), true)
    assertEquals(hasProperty(result2, k), true)
    assertEquals(hasProperty(result3, k), true)
  })
  assertEquals(isDateString(result1.published), true)
  assertEquals(isDateString(result2.published), true)
  assertEquals(isDateString(result3.published), true)
})

test('extractMetaData - og tags take priority over generic tags', () => {
  const html = `<html><head>
<title>Page title</title>
<meta property="og:title" content="OG title">
<meta property="og:description" content="OG description">
<meta property="og:image" content="https://example.com/og.jpg">
<meta name="title" content="Generic title">
<meta name="description" content="Generic description">
<meta name="image" content="https://example.com/generic.jpg">
</head><body></body></html>`
  const result = extractMetaData(html)
  assertEquals(result.title, 'OG title')
  assertEquals(result.description, 'OG description')
  assertEquals(result.image, 'https://example.com/og.jpg')
})

test('extractMetaData - last meta tag wins for the same attribute', () => {
  const html = `<html><head>
<meta property="og:title" content="First OG title">
<meta property="og:title" content="Last OG title">
</head><body></body></html>`
  const result = extractMetaData(html)
  assertEquals(result.title, 'Last OG title')
})

test('extractMetaData - matches meta attributes case-insensitively', () => {
  const html = `<html><head>
<meta itemprop="datePublished" content="2025-07-13T10:00:00Z">
</head><body></body></html>`
  const result = extractMetaData(html)
  assertEquals(result.published, '2025-07-13T10:00:00Z')
})

test('extractMetaData - uses <title> only when no meta title exists', () => {
  const withMeta = extractMetaData(`<html><head>
<title>Page title</title>
<meta name="twitter:title" content="Twitter title">
</head><body></body></html>`)
  assertEquals(withMeta.title, 'Twitter title')

  const withoutMeta = extractMetaData(`<html><head>
<title>Page title</title>
</head><body></body></html>`)
  assertEquals(withoutMeta.title, 'Page title')
})

test('extractMetaData - canonical always wins, other links keep the first', () => {
  const html = `<html><head>
<link rel="canonical" href="https://example.com/first">
<link rel="canonical" href="https://example.com/last">
<link rel="amphtml" href="https://example.com/amp-first">
<link rel="amphtml" href="https://example.com/amp-last">
</head><body></body></html>`
  const result = extractMetaData(html)
  assertEquals(result.canonical, 'https://example.com/last')
  assertEquals(result.amphtml, 'https://example.com/amp-first')
})

test('extractMetaData - falls back to input url when no url meta', () => {
  const html = `<html><head><title>No url</title></head><body></body></html>`
  assertEquals(extractMetaData(html, 'https://example.com/input').url, 'https://example.com/input')
  assertEquals(extractMetaData(html).url, '')

  const withMeta = `<html><head>
<meta property="og:url" content="https://example.com/og">
</head><body></body></html>`
  assertEquals(extractMetaData(withMeta, 'https://example.com/input').url, 'https://example.com/og')
})

test('extractMetaData - the first published meta wins over the ones of embedded videos', () => {
  const html = `<html><head>
    <meta itemprop="datePublished" content="2026-12-05T02:00:01.229-03:00">
    </head><body>
    <div itemscope itemtype="https://schema.org/VideoObject">
      <meta itemprop="datePublished" content="2026-11-30T13:05:35.018Z">
    </div></body></html>`
  assertEquals(extractMetaData(html).published, '2026-12-05T02:00:01.229-03:00')
})
