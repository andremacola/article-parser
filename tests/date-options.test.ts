// tests/date-options.test.ts

import { describe, expect, test } from "bun:test";
import {
  defaultPrimarySelectors,
  defaultSecondarySelectors,
  extractFromHtml,
} from "../mod.ts";
import { isUsableDate } from "../src/utils/date/index.ts";
import extractMetaData from "../src/utils/extractMetaData.ts";

const url = "https://site.com.br/noticias/titulo-da-noticia";

const body = `<p>${"Texto da notícia com conteúdo suficiente. ".repeat(20)}</p>`;

const page = (head: string, meta = "", lang = "pt-BR"): string =>
  `<html lang="${lang}"><head><title>Título da notícia</title>${head}</head>
<body><article><h1>Título da notícia</h1>${meta}${body}</article></body></html>`;

describe("isUsableDate", () => {
  test.each([
    ["2025-07-13T10:30:00-03:00", true],
    ["Thu, 31 Jul 2025 21:41:45 -0000", true],
    ["13/07/2025", true],
    ["", false],
    [undefined, false],
    ["-0001-11-30T00:00:00+00:00", false],
    ["0000-00-00 00:00:00", false],
    ["not a date", false],
  ])("%s -> %s", (value, expected) => {
    expect(isUsableDate(value)).toBe(expected);
  });
});

describe("extractMetaData - invalid meta dates", () => {
  test("replaces a negative meta date with the date found in the page", () => {
    const html = page(
      `<meta property="article:published_time" content="-0001-11-30T00:00:00+00:00">`,
      `<div class="entry-date">13/07/2025 às 10h30</div>`,
    );
    expect(extractMetaData(html).published).toBe("2025-07-13T10:30:00-03:00");
  });

  test("keeps a valid meta date", () => {
    const html = page(
      `<meta property="article:published_time" content="2025-07-10T08:00:00Z">`,
      `<div class="entry-date">13/07/2025</div>`,
    );
    expect(extractMetaData(html).published).toBe("2025-07-10T08:00:00Z");
  });
});

describe("parseFromHtml - date options", () => {
  test("date.locale reads ambiguous dates", async () => {
    const html = page("", `<div class="date">07/08/2025</div>`, "en");
    const asEn = await extractFromHtml(html, url);
    const asPt = await extractFromHtml(html, url, {
      date: { locale: "pt-BR" },
    });
    expect(asEn?.published).toBe("2025-07-08T00:00:00.000Z");
    expect(asPt?.published).toBe("2025-08-07T03:00:00.000Z");
  });

  test("date.timezone overrides the locale timezone", async () => {
    const html = page("", `<div class="date">13/07/2025 10:30</div>`);
    const result = await extractFromHtml(html, url, {
      date: { timezone: "-05:00" },
    });
    expect(result?.published).toBe("2025-07-13T15:30:00.000Z");
  });

  test("date.selectors adds custom selectors", async () => {
    const html = page("", `<div class="quando">13/07/2025 10:30</div>`);
    const without = await extractFromHtml(html, url);
    const withSelector = await extractFromHtml(html, url, {
      date: { selectors: { secondary: [".quando"] } },
    });
    expect(without?.published).toBe("");
    expect(withSelector?.published).toBe("2025-07-13T13:30:00.000Z");
  });

  test("legacy metaData options still work", async () => {
    const html = page("", `<div class="quando">07/08/2025</div>`, "en");
    const result = await extractFromHtml(html, url, {
      metaData: { secondarySelectors: ".quando, .outra", dateLanguage: "pt-br" },
    });
    expect(result?.published).toBe("2025-08-07T03:00:00.000Z");
  });

  test("date options win over legacy metaData", async () => {
    const html = page("", `<div class="quando">07/08/2025</div>`, "en");
    const result = await extractFromHtml(html, url, {
      date: { selectors: { secondary: [".quando"] } },
      metaData: { dateLanguage: "pt-br" },
    });
    expect(result?.published).toBe("2025-07-08T00:00:00.000Z");
  });

  test("ignores an unusable Readability date", async () => {
    const html = page(
      `<script type="application/ld+json">${
        JSON.stringify({
          "@context": "https://schema.org",
          "@type": "NewsArticle",
          headline: "Título da notícia",
          datePublished: "-0001-11-30T00:00:00+00:00",
        })
      }</script>`,
      `<div class="entry-date">13/07/2025</div>`,
    );
    const result = await extractFromHtml(html, url);
    expect(result?.published).toBe("2025-07-13T03:00:00.000Z");
  });
});

test("exports the default selectors", () => {
  expect(defaultPrimarySelectors).toContain("time[datetime]");
  expect(defaultSecondarySelectors).toContain(".entry-date");
});
