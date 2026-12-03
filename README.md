# @extractus/article-extractor

Extract main article, main image and meta data from URL.

> **Fork note:** this is a fork of
> [extractus/article-extractor](https://github.com/extractus/article-extractor)
> that uses [Bun](https://bun.sh) as runtime, package manager and test runner,
> [impit](https://github.com/apify/impit) as the default HTTP client, and adds
> better publication date detection (pt-BR and en).

![CI test](https://github.com/andremacola/article-parser/workflows/ci-test/badge.svg)

## Install

```bash
bun add github:andremacola/article-parser#prod-9
```

Requirements:

- [Bun](https://bun.sh) >= 1.2. The package exports the TypeScript source
  (`mod.ts`) directly, without a build step.
- A platform supported by impit's native binary: macOS, Linux (glibc or
  musl) and Windows, on x64 or arm64.

## Usage

```ts
import { extract } from "@extractus/article-extractor";

const data = await extract("https://example.com/article");
console.log(data);
```

## APIs

- [`extract()`](#extract)
- [`extractFromHtml()`](#extractfromhtml)
- [Transformations](#transformations)
  - [`Transformation` object](#transformation-object)
  - [`addTransformations()`](#addtransformationstransformation--transformation)
  - [`removeTransformations()`](#removetransformationspatterns-regexp)
  - [Priority order](#priority-order)
- [Content sanitization options](#content-sanitization-options)
- [Publication date](#publication-date)

---

### `extract()`

Load and extract article data from a URL or HTML string.

#### Syntax

```ts
extract(input: string): Promise<ArticleData | null>
extract(input: string, parserOptions?: ParserOptions): Promise<ArticleData | null>
extract(input: string, parserOptions?: ParserOptions, fetcher?: Fetcher): Promise<ArticleData | null>
```

Example:

```ts
import { extract } from "@extractus/article-extractor";

try {
  const article = await extract("https://example.com/some-article");
  console.log(article);
} catch (err) {
  console.error(err);
}
```

The result is an `ArticleData` object, or `null` when the page has no valid URL
or no title. When the page has metadata but no article body (or the body is
shorter than `contentLengthThreshold`), the result keeps the metadata and
`content` is `""`:

```ts
interface ArticleData {
  url?: string;           // best resolved URL
  links?: string[];       // alternative URLs (canonical, shortlink, amphtml)
  title?: string;         // article title
  description?: string;   // short description / excerpt
  image?: string;         // main image URL
  favicon?: string;       // site favicon URL
  author?: string;        // author name
  content?: string;       // extracted article HTML
  source?: string;        // original publisher domain
  published?: string;     // publication date (UTC ISO 8601), "" when not found
  modified?: string;      // last update date, same format as published, "" when not found
  publishedSource?: string; // where the date came from, see "Publication date"
  ttr?: number;           // estimated time to read (seconds), 0 = unknown
  type?: string;          // page type (e.g. "article")
}
```

#### Parameters

##### `input` *required*

URL string or raw HTML content.

##### `parserOptions` *optional*

| Property | Type | Default | Description |
|---|---|---|---|
| `wordsPerMinute` | `number` | `300` | Words per minute for time-to-read estimation |
| `descriptionTruncateLen` | `number` | `210` | Max characters for generated description |
| `descriptionLengthThreshold` | `number` | `180` | Min characters to keep meta description |
| `contentLengthThreshold` | `number` | `200` | Min characters for article content |
| `allowedTags` | `string[]` | *(semantic/content tags)* | HTML tags to keep in output |
| `allowedAttributes` | `Record<string, string[]>` | *(src, href, alt, etc.)* | Per-tag attributes to keep |
| `allowedIframeDomains` | `string[]` | *(youtube, vimeo, etc.)* | Allowed domains for iframe src |
| `unwantedElements` | `string[]` | `[]` | CSS selectors of elements to remove before Readability (ads, share bars, related posts). Runs after the `pre` transformations; `html`, `head` and `body` are never removed. Meta tags and the date search read the original HTML, so they are not affected; the Readability `description` and date (`publishedSource: "readability"`) can change. An invalid selector is skipped |
| `date` | `DateOptions` | `{}` | Options to find the publication date, see [Publication date](#publication-date) |
| `metaData` | `object` | — | **Deprecated**, use `date`. Legacy `primarySelectors`, `secondarySelectors` and `dateLanguage` |

```ts
const article = await extract(url, {
  descriptionLengthThreshold: 120,
  contentLengthThreshold: 500,
});
```

##### `fetcher` *optional*

A function with the signature `(url: string) => Promise<FetchResponse>`, where
`FetchResponse` only needs `status` and `arrayBuffer()` (a Fetch API
`Response` matches it).

Defaults to a shared [impit](https://github.com/apify/impit) instance that
impersonates Chrome (TLS and HTTP/2 fingerprints, browser headers), so fewer
sites block the request. Default options: `{ browser: "chrome", timeout: 30000 }`.

**Custom impit options** with `createFetcher()`: proxy, other browser, timeout,
headers, etc. Create the fetcher once and reuse it: it keeps a connection pool.

```ts
import { createFetcher, extract } from "@extractus/article-extractor";

const fetcher = createFetcher({
  browser: "firefox",
  proxyUrl: "http://proxy.example.com:8080",
  timeout: 20000,
  headers: { "accept-language": "pt-BR,pt;q=0.9" },
});

const result = await extract("https://example.com/some-article", {}, fetcher);
```

`createFetcher()` accepts all [impit options](https://github.com/apify/impit)
(`browser`, `proxyUrl`, `timeout`, `headers`, `ignoreTlsErrors`,
`followRedirects`, `maxRedirects`, `cookieJar`, ...).

**Other HTTP clients**, e.g. Bun's native `fetch`:

```ts
import { extract } from "@extractus/article-extractor";

const myFetcher = (url: string) =>
  fetch(url, {
    proxy: "http://proxy.example.com:8080",
    signal: AbortSignal.timeout(5000),
  });

const result = await extract("https://example.com/some-article", {}, myFetcher);
```

---

### `extractFromHtml()`

Extract article data from an HTML string directly.

#### Syntax

```ts
extractFromHtml(html: string): Promise<ArticleData | null>
extractFromHtml(html: string, url?: string): Promise<ArticleData | null>
extractFromHtml(html: string, url?: string, parserOptions?: ParserOptions): Promise<ArticleData | null>
```

Example:

```ts
import { extractFromHtml } from "@extractus/article-extractor";

const res = await fetch(url);
const html = await res.text();

const article = await extractFromHtml(html, url);
```

#### Parameters

##### `html` *required*

HTML string containing the article.

##### `url` *optional*

Source URL for resolving relative links.

##### `parserOptions` *optional*

See [parserOptions](#parseroptions-optional) above.

---

### Transformations

Sometimes the default extraction algorithm may not work well. Transformations let you add pre/post processing per-site.

- `addTransformations(transformation: Transformation | Transformation[]): number`
- `removeTransformations(patterns?: RegExp[]): number`

#### `Transformation` object

```ts
interface Transformation {
  patterns: RegExp[];                        // URL patterns to match
  pre?: (document: Document) => Document;    // pre-process raw HTML
  post?: (document: Document) => Document;   // post-process extracted article
}
```

> For URLs matching `patterns`, run `pre` on raw HTML, extract article, then run `post` on the result.

![extraction process](https://res.cloudinary.com/pwshub/image/upload/v1657336822/documentation/article-parser_extraction_process.png)

Example:

```ts
import { addTransformations } from "@extractus/article-extractor";

addTransformations({
  patterns: [/([\w]+.)?domain\.tld\/*/],
  pre: (document) => {
    document.querySelectorAll(".advertise-area").forEach((el) => {
      el.parentNode?.removeChild(el);
    });
    return document;
  },
  post: (document) => {
    document.querySelectorAll("h4").forEach((el) => {
      const h2 = document.createElement("h2");
      h2.innerHTML = el.innerHTML;
      el.parentNode?.replaceChild(h2, el);
    });
    return document;
  },
});
```

To write better transformations, refer to [linkedom](https://github.com/WebReflection/linkedom) and the [Document API](https://developer.mozilla.org/en-US/docs/Web/API/Document).

#### `addTransformations(transformation | Transformation[])`

Add a single or multiple transformations. Transformations without `patterns` are ignored.

```ts
import { addTransformations } from "@extractus/article-extractor";

addTransformations([
  {
    patterns: [/([\w]+.)?abc\.tld\/*/],
    pre: (doc) => { /* ... */ return doc; },
    post: (doc) => { /* ... */ return doc; },
  },
  {
    patterns: [/([\w]+.)?xyz\.tld\/*/],
    post: (doc) => { /* ... */ return doc; },
  },
]);
```

#### `removeTransformations(patterns?: RegExp[])`

Remove transformations matching the given patterns. Call without arguments to remove all.

```ts
import { removeTransformations } from "@extractus/article-extractor";

removeTransformations([
  /([\w]+.)?abc\.tld\/*/,
  /([\w]+.)?xyz\.tld\/*/,
]);
```

#### Priority order

When multiple transformations match, they all execute in order.

Given two transformations matching `goo.gl`:

```
pre_one -> pre_three -> extraction -> post_two -> post_four
```

---

### Content sanitization options

Extracted HTML is sanitized using a built-in DOM tree walker. A disallowed tag is removed but its text is kept (`<p>Hello <b>world</b></p>` with `allowedTags: ['img', 'br']` gives `Hello world`); `head`, `title`, `script`, `style`, `noscript`, `template`, `textarea`, `option` and disallowed `iframe` are removed with their content. Disallowed attributes are stripped. Configure via `parserOptions`:

```ts
import { extract } from "@extractus/article-extractor";

// allow class attributes on <code> and <div>
const article = await extract(url, {
  allowedAttributes: {
    a: ["href", "target", "title"],
    img: ["src", "srcset", "alt", "title"],
    code: ["class"],
    div: ["class"],
  },
});
```

To see the full defaults, refer to [`src/config.ts`](src/config.ts).

---

### Publication date

The publication date is searched in this order. The first valid date wins:

1. **Readability**: JSON-LD `datePublished` (with `@context`),
   `article:published_time` and `parsely-pub-date`.
2. **Meta tags** of the publication date: `dc.date`, `datePublished`,
   `published_time`, `date` and others.
3. **LD+JSON** `datePublished` not read by Readability.
4. **Custom selectors** from `date.selectors`.
5. **Structured elements**: `[itemprop~=datePublished]`, `time[datetime]`,
   `abbr.published`, `time`, ... (attributes first, then text).
6. **Article URL**: `/2025/07/13/` or `/2025-07-13`. The URL from the meta
   tags is checked first, then the input URL.
7. **Visible text** of date-like elements: `.published`, `.entry-date`,
   `.post-date`, `.post-meta`, `.data-publicacao`, ... A date after a
   "published" label ("Publicado em", "Published on") wins over a date after
   an "updated" label ("Atualizado em", "Updated").
8. **Update date** from a structured element (`dateModified`, `.updated`).
9. **Update date** from the meta tags (`article:modified_time`,
   `og:updated_time`) or LD+JSON `dateModified`, as a last resort.

Dates from steps 1-3 that are negative, zero, impossible, in the future or
unreadable (`-0001-11-30`, `0000-00-00`, `2025-02-31`) are ignored, and the
search goes on. They are read with the page locale and timezone, so
`07/08/2025` on a pt-BR page is 7 August, and `2025-07-13T10:30:00` gets
`-03:00`.

The update date is also returned on its own in `modified`, from the meta
tags or LD+JSON `dateModified`.

Supported formats include ISO 8601, RFC 2822, `13/07/2025`, `13.07.2025`,
`13 de julho de 2025`, `1º de julho de 2025`, `13 jul 2025`, `13/jul/2025`,
`July 13, 2025`, and a time right after the date (`às 10h30`, `10:30`,
`18h`, `07h33 pm`).

#### `DateOptions`

| Property | Type | Default | Description |
|---|---|---|---|
| `locale` | `string` | from `<html lang>`, then `og:locale`, then `"en"` | Language of the dates: `"pt-BR"` or `"en"`. Decides how to read ambiguous dates (`07/08/2025` is 7 August in `pt-BR`, July 8 in `en`) and the default timezone |
| `timezone` | `string` | locale timezone (`pt-BR`: `"-03:00"`, `en`: `"Z"`) | UTC offset for dates without one |
| `selectors` | `string[]` | `[]` | Site-specific CSS selectors, checked before the structured elements and the URL. Each element is read from its attributes (`datetime`, `content`, `title`, `data-*`), then from its visible text |
| `fmtIso` | `boolean` | `true` | Convert `published` and `modified` to UTC ISO (`"2026-12-02T08:08:21.000Z"`). With `false`, the date stays as the page writes it (`"2026-12-02T08:08:21+00:00"`); a date found in the page text gets the timezone offset (`"2025-07-13T10:30:00-03:00"`) |

Month names from all locales are always accepted, because many pages declare
the wrong language.

```ts
import { extract } from "@extractus/article-extractor";

// The site shows: <span class="info-noticia">Publicado em 07/08/2025 às 10h30</span>
const article = await extract(url, {
  date: {
    locale: "pt-BR",
    selectors: [".info-noticia"],
  },
});

article?.published; // "2025-08-07T13:30:00.000Z"
article?.publishedSource; // "selector"
```

The default selectors are exported, to build your own list:

```ts
import {
  defaultPrimarySelectors, // structured elements (step 5)
  defaultSecondarySelectors, // date-like elements (step 7)
} from "@extractus/article-extractor";
```

#### `publishedSource`

| Value | The date came from |
|---|---|
| `"readability"` | Readability (step 1) |
| `"meta"` | A meta tag (step 2, or step 9) |
| `"ld+json"` | An LD+JSON block (step 3, or step 9) |
| `"selector"` | A selector from `date.selectors` (step 4) |
| `"structured"` | A structured element (steps 5 and 8) |
| `"url"` | The article URL (step 6) |
| `"text"` | Visible text of a date-like element (step 7) |
| `""` | No date found |

Use it to tune `date.selectors` per site: a site that falls back to `"url"`
or `"text"` may have a better element to point at.

---

## Development

```bash
git clone https://github.com/andremacola/article-parser.git
cd article-parser
bun install

# run tests
bun test

# format (also runs on save in VS Code, see .vscode/)
bun run format

# lint
bun run lint

# type check
bun run typecheck

# type check + lint + tests
bun run check

# extract an article from a URL or a local HTML file
bun run extract https://example.com/some-article
bun run extract page.html https://example.com/original-url
bun run extract https://example.com/some-article --content
```

`bun run extract` prints the result (without the content), the time taken,
and saves the content to `extracted/<title>.html`. With `--content`, it also
prints the content in the terminal. Errors show a short message (e.g. "The
server answered with HTTP 404"); add `--debug` to see the full error. For a local file, the
optional second argument is the original URL, used for links and the date in
the URL path.

### Code style

Formatting and lint use [Biome](https://biomejs.dev) (`biome.json`) and
`.editorconfig`: 2 spaces, single quotes, no semicolons, no trailing commas,
120 columns. VS Code formats on save with the Biome extension
(recommended in `.vscode/extensions.json`). CI fails on unformatted code.

The whole project was formatted in one commit, listed in
`.git-blame-ignore-revs`. To hide it from `git blame`:

```bash
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

### Syncing with upstream

Upstream uses another code style (double quotes, semicolons). A git merge
driver ([`scripts/merge-driver.ts`](scripts/merge-driver.ts), enabled for
`*.ts` in `.gitattributes`) formats the base, fork and upstream versions of
each file with this fork's rules before merging, so conflicts show only real
changes.

Setup, once per clone:

```bash
git remote add upstream https://github.com/extractus/article-extractor.git
git config merge.biome.name "Format with Biome, then merge"
git config merge.biome.driver "bun scripts/merge-driver.ts %O %A %B %P"
```

Sync:

```bash
git fetch upstream
git merge upstream/main
bun run format # format files that upstream added
bun run check
```

Files deleted in the fork but changed upstream (e.g. `src/utils/findDate.ts`,
replaced by `src/utils/date/`) still need a manual decision.

## License

The MIT License (MIT)

## Support the project

This project is maintained in my spare time. If you find it helpful, there are a few simple ways to support its continued development:

* ⭐ Star this repository to help more people discover it.
* ☕ Buy me a coffee: https://paypal.me/ndaidong
* 🚀 Subscribe to the [Article Extractor service](https://rapidapi.com/pwshub-pwshub-default/api/article-extractor2) on RapidAPI.

Every bit of support helps keep this project actively maintained. Thank you! ❤️

---
