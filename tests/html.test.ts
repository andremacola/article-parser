// tests/html.test.ts

import { test } from 'bun:test'
import { readText } from './helpers.ts'
import { assertEquals } from './assert.ts'
import { isString } from '@pwshub/bellajs'
import { cleanify } from '../src/utils/html.ts'
import { defaultAllowedAttributes, defaultAllowedIframeDomains, defaultAllowedTags } from '../src/config.ts'

const defaults = {
  allowedTags: defaultAllowedTags,
  allowedAttributes: defaultAllowedAttributes,
  allowedIframeDomains: defaultAllowedIframeDomains
}

test('cleanify - removes unwanted elements/attributes', () => {
  const html = readText('tests/test-data/regular-article.html')
  assertEquals(html.includes('<address>4746 Kelly Drive, West Virginia</address>'), true)
  assertEquals(html.includes('<img src="./orange.png" style="border: solid 1px #000">'), true)
  const result = cleanify(html, defaults)
  assertEquals(isString(result), true)
  assertEquals(result.includes('<address>4746 Kelly Drive, West Virginia</address>'), false)
  assertEquals(result.includes('style="border: solid 1px #000"'), false)
})

test('cleanify - keeps the text of disallowed tags and drops non-text tags', () => {
  const html =
    '<div><p>Primeiro <mark>marcado</mark>.</p><p><img src="a.jpg" class="x"> Segundo <b>forte</b></p>' +
    '<script>alert(1)</script><style>p{}</style><noscript>sem js</noscript></div>'
  const result = cleanify(html, {
    allowedTags: ['img', 'br'],
    allowedAttributes: { img: ['src'] },
    allowedIframeDomains: []
  })
  assertEquals(result, 'Primeiro marcado.<img src="a.jpg"> Segundo forte')
})

test('cleanify - drops HTML comments and keeps nbsp as a character', () => {
  const html = '<div><p>do<!-- --> <!-- -->Metrópoles</p><p>Uric Off – 040626</p></div>'
  const result = cleanify(html, { allowedTags: ['p'], allowedAttributes: {}, allowedIframeDomains: [] })
  assertEquals(result, '<p>do Metrópoles</p><p>Uric Off – 040626</p>')
})
