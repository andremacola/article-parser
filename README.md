# @extractus/article-extractor

Extract main article, main image and meta data from URL.

> **Fork note:** this fork uses [Bun](https://bun.sh) as runtime, package
> manager and test runner. The package exports the TypeScript source
> (`mod.ts`) directly, so it is meant to be consumed from Bun:
>
> ```bash
> bun add github:andremacola/article-parser#sds-prod
> ```

[![JSR](https://jsr.io/badges/@extractus/article-extractor)](https://jsr.io/@extractus/article-extractor)
[![npm version](https://badge.fury.io/js/@extractus%2Farticle-extractor.svg)](https://badge.fury.io/js/@extractus%2Farticle-extractor)
![CI test](https://github.com/extractus/article-extractor/workflows/ci-test/badge.svg)

## Install

### Deno

```bash
deno add jsr:@extractus/article-extractor
```

### Node.js / Bun

```bash
pnpm add jsr:@extractus/article-extractor
# or
npx jsr add @extractus/article-extractor
# or
bunx jsr add @extractus/article-extractor
```

Alternatively, install from npm:

```bash
npm install @extractus/article-extractor
# or
bun add @extractus/article-extractor
```

## Usage

```ts
import { extract } from "jsr:@extractus/article-extractor";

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
import { extract } from "jsr:@extractus/article-extractor";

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
  published?: string;     // publication date (ISO 8601), "" when not found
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
| `date` | `DateOptions` | `{}` | Options to find the publication date, see [Publication date](#publication-date) |
| `metaData` | `object` | — | **Deprecated**, use `date`. Legacy `primarySelectors`, `secondarySelectors` and `dateLanguage` |

```ts
const article = await extract(url, {
  descriptionLengthThreshold: 120,
  contentLengthThreshold: 500,
});
```

##### `fetcher` *optional*

A custom fetch function with the signature `(url: string) => Promise<Response>`.
Use this to customize HTTP behavior: proxy, headers, TLS, authentication, timeouts, etc.

Defaults to `globalThis.fetch`.

**Deno** (with proxy):

```ts
import { extract } from "@extractus/article-extractor";

const client = Deno.createHttpClient({
  proxy: { url: "http://proxy.example.com:8080" },
});
const myFetcher = (url: string) => fetch(url, { client });

const result = await extract("https://example.com/some-article", {}, myFetcher);
```

**Node.js** (with proxy via undici):

```ts
import { extract } from "@extractus/article-extractor";
import { fetch, ProxyAgent } from "undici";

const dispatcher = new ProxyAgent("http://proxy.example.com:8080");
const myFetcher = (url: string) => fetch(url, { dispatcher });

const result = await extract("https://example.com/some-article", {}, myFetcher);
```

**Bun** (with proxy):

```ts
import { extract } from "@extractus/article-extractor";

const myFetcher = (url: string) =>
  fetch(url, {
    proxy: "http://proxy.example.com:8080",
  });

const result = await extract("https://example.com/some-article", {}, myFetcher);
```

**Custom headers**:

```ts
const myFetcher = (url: string) =>
  fetch(url, {
    headers: {
      "user-agent": "MyBot/1.0",
      authorization: "Bearer token123",
    },
  });

const result = await extract("https://example.com/some-article", {}, myFetcher);
```

**Request timeout**:

```ts
const myFetcher = (url: string) =>
  fetch(url, {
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
import { extractFromHtml } from "jsr:@extractus/article-extractor";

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
import { addTransformations } from "jsr:@extractus/article-extractor";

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
import { addTransformations } from "jsr:@extractus/article-extractor";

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
import { removeTransformations } from "jsr:@extractus/article-extractor";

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

Extracted HTML is sanitized using a built-in DOM tree walker. Disallowed tags are removed (not escaped), and disallowed attributes are stripped. Configure via `parserOptions`:

```ts
import { extract } from "jsr:@extractus/article-extractor";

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
2. **Meta tags**: `dc.date`, `og:updated_time`, `date` and others.
3. **LD+JSON** `datePublished` not read by Readability.
4. **Custom selectors** from `date.selectors`.
5. **Structured elements**: `[itemprop~=datePublished]`, `time[datetime]`,
   `abbr.published`, `time`, ... (attributes first, then text).
6. **Article URL**: `/2025/07/13/` or `/2025-07-13`.
7. **Visible text** of date-like elements: `.published`, `.entry-date`,
   `.post-date`, `.post-meta`, `.data-publicacao`, ... A date after a
   "published" label ("Publicado em", "Published on") wins over a date after
   an "updated" label ("Atualizado em", "Updated").
8. **Update date** from a structured element (`dateModified`, `.updated`), as
   a last resort.

Negative, zero or unreadable dates (`-0001-11-30`, `0000-00-00`) from steps
1-3 are ignored, and the search goes on.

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
| `"meta"` | A meta tag (step 2) |
| `"ld+json"` | An LD+JSON block (step 3) |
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

# lint
bun run lint

# type check
bun run typecheck

# type check + lint + tests
bun run check
```

## License

The MIT License (MIT)

## Support the project

This project is maintained in my spare time. If you find it helpful, there are a few simple ways to support its continued development:

* ⭐ Star this repository to help more people discover it.
* ☕ Buy me a coffee: https://paypal.me/ndaidong
* 🚀 Subscribe to the [Article Extractor service](https://rapidapi.com/pwshub-pwshub-default/api/article-extractor2) on RapidAPI.

Every bit of support helps keep this project actively maintained. Thank you! ❤️

---
