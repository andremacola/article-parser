// tests/parseFromHtml.test.ts

import { test } from 'bun:test'
import { readText } from './helpers.ts'
import { assertEquals } from './assert.ts'
import { extractFromHtml as parseFromHtml } from '../src/main.ts'
import { addTransformations, removeTransformations } from '../src/utils/transformation.ts'

const expDesc = [
  "Navigation here Few can name a rational peach that isn't a conscientious goldfish!",
  'One cannot separate snakes from plucky pomegranates?',
  'Draped neatly on a hanger, the melons could be said to resemble knowledgeable pigs.'
].join(' ')

test('parseFromHtml - webpage with no title', async () => {
  const html = readText('tests/test-data/html-no-title.html')
  const result = await parseFromHtml(html)
  assertEquals(result, null)
})

test('parseFromHtml - webpage without link', async () => {
  const html = readText('tests/test-data/html-no-link.html')
  const result = await parseFromHtml(html)
  assertEquals(result, null)
})

test('parseFromHtml - webpage with no main article', async () => {
  const html = readText('tests/test-data/html-no-article.html')
  const result = await parseFromHtml(html, 'https://somewhere.com/path/to/no/article')
  assertEquals(result?.title, 'Article title here - ArticleParser')
  assertEquals(result?.content, '')
})

test('parseFromHtml - webpage with very short article', async () => {
  const html = readText('tests/test-data/html-too-short-article.html')
  const result = await parseFromHtml(html, 'abcd')
  assertEquals(result?.title, 'TechNews')
  assertEquals(result?.content, '')
})

test('parseFromHtml - webpage with article but no source', async () => {
  const html = readText('tests/test-data/html-article-no-source.html')
  const result = await parseFromHtml(html)
  assertEquals(result?.source, 'somewhere.any')
})

test('parseFromHtml - webpage with data-src in img tag', async () => {
  const html = readText('tests/test-data/html-article-with-data-src.html')
  const result = await parseFromHtml(html)
  assertEquals(result?.content?.includes('<img src="https://somewhere.any/image1.jpg">'), true)
  assertEquals(result?.content?.includes('<img src="https://somewhere.any/image2.jpg">'), true)
})

test('parseFromHtml - regular article', async () => {
  const html = readText('tests/test-data/regular-article.html')
  const result = await parseFromHtml(html, 'https://somewhere.com/path/to/article')
  assertEquals(result?.title, 'Article title here')
  assertEquals(result?.description, expDesc)
  assertEquals(
    result?.content?.includes('<a target="_blank" href="https://otherwhere.com/descriptions/rational-peach">'),
    true
  )
  assertEquals(result?.content?.includes('<a target="_blank" href="https://somewhere.com/dict/watermelon">'), true)
})

test('parseFromHtml - multi transforms', async () => {
  addTransformations([
    {
      patterns: [/http(s?):\/\/need-transform.tld\/*/],
      post: (document: Document) => {
        document.querySelectorAll('a').forEach((node: Element) => {
          const sHtml = node.innerHTML
          const link = node.getAttribute('href')
          node.parentNode!.replaceChild(document.createTextNode(`[link url="${link}"]${sHtml}[/link]`), node)
        })
        return document
      }
    },
    {
      patterns: [/http(s?):\/\/sw.re\/*/],
      post: (document: Document) => {
        document.querySelectorAll('strong').forEach((node: Element) => {
          const b = document.createElement('B')
          b.innerHTML = node.innerHTML
          node.parentNode!.replaceChild(b, node)
        })
        return document
      }
    }
  ])
  const html = readText('tests/test-data/vnn-article.html')
  const url = 'https://need-transform.tld/path/to/article'
  const result = await parseFromHtml(html, url)
  assertEquals(result?.title, 'Article title here')
  assertEquals(result?.content?.includes('<a href="https://vnn.vn/dict/watermelon" target="_blank">'), false)
  assertEquals(result?.content?.includes('[link url="https://vnn.vn/dict/watermelon"]watermelon[/link]'), true)
  assertEquals(result?.content?.includes('<b>in its own way</b>'), true)
  removeTransformations()
})

test('parseFromHtml - unwantedElements removes elements and skips invalid selectors', async () => {
  const text = 'Texto da notícia com conteúdo suficiente para o Readability. '.repeat(10)
  const html = `<html lang="pt-BR"><head><title>Título da notícia</title></head>
<body class="has-btn"><article><h1>Título da notícia</h1>
<time datetime="2025-07-13T10:30:00-03:00">13/07/2025</time>
<p>${text}</p><p class="leia-tambem">Leia também: outra notícia</p>
<div class="share-btn">Compartilhar no WhatsApp</div><p>${text}</p></article></body></html>`
  const url = 'https://site.com.br/noticia'
  const before = await parseFromHtml(html, url)
  const after = await parseFromHtml(html, url, { unwantedElements: ['.leia-tambem', 'div[', '[class*=btn]', 'time'] })
  assertEquals(before?.content?.includes('Leia também'), true)
  assertEquals(before?.content?.includes('Compartilhar no WhatsApp'), true)
  assertEquals(after?.content?.includes('Texto da notícia'), true)
  assertEquals(after?.content?.includes('Leia também'), false)
  assertEquals(after?.content?.includes('Compartilhar no WhatsApp'), false)
  // metadata comes from the original HTML, so a removed <time> still gives the date
  assertEquals(after?.published, '2025-07-13T13:30:00.000Z')
})

test('parseFromHtml - keeps the meta description when there is no article', async () => {
  const html = readText('tests/test-data/html-no-article.html')
  const result = await parseFromHtml(html, 'https://somewhere.any/article')
  assertEquals(result?.content, '')
  assertEquals(result?.description, 'Few words about this article')
  assertEquals(result?.ttr, 0)
})

test('parseFromHtml - a description built from the text skips image captions', async () => {
  const text = 'O economista foi anunciado para assumir a presidência da empresa portuária na próxima gestão. '.repeat(
    5
  )
  const html = `<html><head><title>Notícia</title><meta name="description" content="Resumo curto"></head>
<body><article><h1>Notícia</h1><figure><img src="https://site.com.br/foto.jpg" alt="(Foto: Divulgação)">
<figcaption>(Foto: Divulgação)</figcaption></figure><p>${text}</p></article></body></html>`
  const result = await parseFromHtml(html, 'https://site.com.br/noticia')
  assertEquals(result?.content?.includes('(Foto: Divulgação)'), true)
  assertEquals(result?.description?.startsWith('O economista foi anunciado'), true)
})
