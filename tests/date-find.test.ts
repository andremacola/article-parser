// tests/date-find.test.ts

import { describe, expect, test } from "bun:test";
import { DOMParser } from "linkedom";
import {
  dateFromUrl,
  findDate,
  findDateParts,
  resolveLocale,
} from "../src/utils/date/index.ts";
import type {
  FindDateOptions,
  FoundDateSource,
} from "../src/utils/date/index.ts";

const now = new Date("2026-01-01T00:00:00Z");

const toDoc = (body: string, head = "", lang = "pt-BR"): Document =>
  new DOMParser().parseFromString(
    `<html lang="${lang}"><head>${head}</head><body>${body}</body></html>`,
    "text/html",
  ) as unknown as Document;

const find = (doc: Document, options: FindDateOptions = {}): string =>
  findDate(doc, { now, ...options });

describe("findDate - structured elements", () => {
  test("reads itemprop datePublished content", () => {
    const doc = toDoc(
      `<meta itemprop="datePublished" content="2025-07-13T10:30:00-03:00">`,
    );
    expect(find(doc)).toBe("2025-07-13T10:30:00-03:00");
  });

  test("reads <time datetime>", () => {
    const doc = toDoc(`<time datetime="2024-10-16T07:33+03:00">16 out</time>`);
    expect(find(doc)).toBe("2024-10-16T07:33:00+03:00");
  });

  test("reads the title attribute", () => {
    const doc = toDoc(`<abbr class="published" title="13/07/2025">ontem</abbr>`);
    expect(find(doc)).toBe("2025-07-13T00:00:00-03:00");
  });

  test("reads the element text when attributes have no date", () => {
    const doc = toDoc(`<time>13 de julho de 2025 às 10h30</time>`);
    expect(find(doc)).toBe("2025-07-13T10:30:00-03:00");
  });

  test("skips update elements when a publication date exists", () => {
    const doc = toDoc(`
      <time itemprop="dateModified" datetime="2025-07-14">14/07</time>
      <time class="updated" datetime="2025-07-15">15/07</time>
      <time datetime="2025-07-13">13/07</time>`);
    expect(find(doc)).toBe("2025-07-13T00:00:00-03:00");
  });

  test("uses an update date when nothing else exists", () => {
    const doc = toDoc(
      `<time itemprop="dateModified" datetime="2025-07-14">14/07</time>`,
    );
    expect(find(doc)).toBe("2025-07-14T00:00:00-03:00");
  });
});

describe("findDate - url and text", () => {
  test("reads the date from the url", () => {
    const doc = toDoc(`<p>Texto</p>`);
    expect(find(doc, { url: "https://site.com.br/2025/07/13/noticia/" })).toBe(
      "2025-07-13T00:00:00-03:00",
    );
  });

  test("reads the date from the first url that has one", () => {
    const doc = toDoc(`<p>Texto</p>`);
    const url = [
      "https://site.com.br/noticia?id=123",
      "https://site.com.br/2025/07/13/noticia",
    ];
    expect(find(doc, { url })).toBe("2025-07-13T00:00:00-03:00");
  });

  test("url date wins over a text date of another day", () => {
    const doc = toDoc(`<div class="post-meta">14/07/2025 às 10h30</div>`);
    expect(find(doc, { url: "https://site.com.br/2025/07/13/noticia" })).toBe(
      "2025-07-13T00:00:00-03:00",
    );
  });

  test("text date of the same day adds the time to the url date", () => {
    const doc = toDoc(`<div class="post-meta">13/07/2025 às 10h30</div>`);
    expect(find(doc, { url: "https://site.com.br/2025/07/13/noticia" })).toBe(
      "2025-07-13T10:30:00-03:00",
    );
  });

  test("prefers the date after a published label", () => {
    const doc = toDoc(`<div class="entry-meta">
      Atualizado em 14/07/2025 às 08h | Publicado em 13/07/2025 às 10h30
    </div>`);
    expect(find(doc)).toBe("2025-07-13T10:30:00-03:00");
  });

  test("ignores dates outside date-like elements", () => {
    const doc = toDoc(`<p>Em 13/07/2025 aconteceu algo.</p>`);
    expect(find(doc)).toBe("");
  });

  test("returns empty string when there is no date", () => {
    expect(find(toDoc(`<p>Sem data</p>`))).toBe("");
  });
});

describe("findDate - options", () => {
  test("custom selectors read visible text", () => {
    const doc = toDoc(`
      <div class="date">01/07/2025</div>
      <div class="minha-data">Publicado em 13/07/2025 às 10h30</div>`);
    expect(find(doc, { selectors: [".minha-data"] })).toBe(
      "2025-07-13T10:30:00-03:00",
    );
  });

  test("custom selectors read attributes before text", () => {
    const doc = toDoc(`<span class="pub" data-pub="2025-07-13">ontem</span>`);
    expect(find(doc, { selectors: [".pub"] })).toBe(
      "2025-07-13T00:00:00-03:00",
    );
  });

  test("custom selectors win over structured elements and the url", () => {
    const doc = toDoc(`
      <time datetime="2025-07-01">01/07</time>
      <div class="quando">13/07/2025</div>`);
    const options = {
      selectors: [".quando"],
      url: "https://site.com.br/2025/07/02/noticia",
    };
    expect(find(doc, options)).toBe("2025-07-13T00:00:00-03:00");
  });

  test("invalid custom selectors are ignored", () => {
    const doc = toDoc(`<div class="date">13/07/2025</div>`);
    expect(find(doc, { selectors: ["[[invalid"] })).toBe(
      "2025-07-13T00:00:00-03:00",
    );
  });

  test("explicit locale overrides the document language", () => {
    const doc = toDoc(`<div class="date">07/08/2025</div>`, "", "en");
    expect(find(doc)).toBe("2025-07-08T00:00:00Z");
    expect(find(doc, { locale: "pt-BR" })).toBe("2025-08-07T00:00:00-03:00");
  });
});

describe("findDateParts - source", () => {
  const url = "https://site.com.br/2025/07/13/noticia";
  test.each<[FoundDateSource, string, string[], string]>([
    ["selector", `<div class="quando">13/07/2025</div>`, [".quando"], ""],
    ["structured", `<time datetime="2025-07-13">13/07</time>`, [], url],
    ["url", `<div class="date">14/07/2025</div>`, [], url],
    ["text", `<div class="date">13/07/2025 10:30</div>`, [], url],
    ["text", `<div class="date">13/07/2025</div>`, [], ""],
    [
      "structured",
      `<time itemprop="dateModified" datetime="2025-07-14">14/07</time>`,
      [],
      "",
    ],
  ])("%s", (expected, body, selectors, pageUrl) => {
    const found = findDateParts(toDoc(body), {
      now,
      selectors,
      url: pageUrl,
    });
    expect(found?.source).toBe(expected);
  });

  test("returns null when there is no date", () => {
    expect(findDateParts(toDoc("<p>sem data</p>"), { now })).toBeNull();
  });
});

describe("resolveLocale", () => {
  test("uses <html lang>", () => {
    expect(resolveLocale(toDoc("", "", "pt-BR")).code).toBe("pt-br");
  });

  test("falls back to og:locale", () => {
    const doc = toDoc(
      "",
      `<meta property="og:locale" content="pt_BR">`,
      "",
    );
    expect(resolveLocale(doc).code).toBe("pt-br");
  });

  test("falls back to English", () => {
    expect(resolveLocale(toDoc("", "", "")).code).toBe("en");
  });
});

describe("dateFromUrl", () => {
  test.each([
    ["https://site.com/2025/07/13/title", "2025-07-13"],
    ["https://site.com/2025-07-13-title", "2025-07-13"],
    ["https://site.com/news/2025/07/13", "2025-07-13"],
    ["https://site.com/2025/02/31/title", null],
    ["https://site.com/2025/07/title", null],
    ["https://site.com/id/20250713", null],
  ])("%s", (url, expected) => {
    const parts = dateFromUrl(url, { now });
    const value = parts
      ? `${parts.year}-${String(parts.month).padStart(2, "0")}-${
        String(parts.day).padStart(2, "0")
      }`
      : null;
    expect(value).toBe(expected);
  });
});
