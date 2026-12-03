// scripts/extract.ts
//
// Extract an article from a URL or a local HTML file, for manual testing.
//
//   bun run extract <url> [--content] [--debug]
//   bun run extract <file.html> [original-url] [--content] [--debug]
//
// Prints the result (without the content) and saves the content to
// extracted/<title-slug>.html. With --content, also prints the content.
// Errors are shown as a short message; --debug shows the full error.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { slugify } from '@pwshub/bellajs'

import { extract, extractFromHtml } from '../mod.ts'
import { isValid as isValidUrl } from '../src/utils/linker.ts'

const OUTPUT_DIR = 'extracted'

const usage = `Usage:
  bun run extract <url> [--content] [--debug]
  bun run extract <file.html> [original-url] [--content] [--debug]

The optional original-url helps with links and the date in the URL path.
--content  also prints the extracted content (HTML) in the terminal.
--debug    shows the full error (with stack trace) when something fails.`

const HTTP_STATUS: Record<string, string> = {
  '400': 'Bad Request',
  '401': 'Unauthorized: the page needs a login',
  '403': 'Forbidden: the site may block automated access',
  '404': 'Not Found: check the URL',
  '410': 'Gone: the page was removed',
  '429': 'Too Many Requests: wait and try again',
  '500': 'Internal Server Error',
  '502': 'Bad Gateway',
  '503': 'Service Unavailable',
  '504': 'Gateway Timeout'
}

/** Turn an error into a short message for people. */
const describeError = (err: unknown): string => {
  const error = err instanceof Error ? err : new Error(String(err))
  const name = error.constructor?.name || 'Error'
  const status = /error code (\d{3})/.exec(error.message)?.[1]
  if (status) {
    const text = HTTP_STATUS[status]
    return `The server answered with HTTP ${status}${text ? ` (${text})` : ''}.`
  }
  if (/Timeout/.test(name)) return 'The request timed out.'
  if (/Proxy/.test(name)) return 'Could not connect through the proxy.'
  if (/Connect|Network/.test(name)) {
    return 'Could not connect to the server. Check the URL and your internet connection.'
  }
  if (/TooManyRedirects/.test(name)) return 'The page redirects too many times.'
  if (/InvalidURL/.test(name)) return 'The URL is not valid.'
  if (/Decoding/.test(name)) return 'Could not decode the page content.'
  return error.message || name
}

const run = async (input: string, originalUrl?: string, showContent = false) => {
  const isUrl = isValidUrl(input)
  if (!isUrl && !existsSync(input)) {
    console.error(`Not a valid URL or an existing file: ${input}\n\n${usage}`)
    process.exit(1)
  }

  const start = performance.now()
  const article = isUrl ? await extract(input) : await extractFromHtml(readFileSync(input, 'utf8'), originalUrl)
  const ms = Math.round(performance.now() - start)

  if (!article) {
    console.log(`No article found (${ms} ms).`)
    process.exit(1)
  }

  const { content = '', ...rest } = article
  console.log({ ...rest, contentLength: content.length })

  if (showContent && content) {
    console.log(`\n--- content ---\n${content}\n--- end of content ---`)
  }

  if (content) {
    mkdirSync(OUTPUT_DIR, { recursive: true })
    const file = `${OUTPUT_DIR}/${slugify(article.title || 'untitled')}.html`
    writeFileSync(file, content, 'utf8')
    console.log(`\nContent saved to ${file}`)
  } else {
    console.log('\nNo article content (metadata only).')
  }
  console.log(`Extraction took ${ms} ms.`)
}

const args = process.argv.slice(2)
const showContent = args.includes('--content')
const debug = args.includes('--debug')
const [input, originalUrl] = args.filter(arg => !arg.startsWith('--'))
if (!input) {
  console.log(usage)
  process.exit(1)
}

try {
  await run(input, originalUrl, showContent)
} catch (err) {
  console.error(`✖ Could not extract ${input}`)
  console.error(`  ${describeError(err)}`)
  if (debug) {
    console.error('')
    console.error(err)
  } else {
    console.error('  Run again with --debug to see the full error.')
  }
  process.exit(1)
}
