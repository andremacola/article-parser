// utils -> parseFromHtml.ts

import { getTTR, stripTags, truncateByChar, unique } from "@pwshub/bellajs";

import { cleanify, countImages } from "./html.ts";

import {
  absolutify as absolutifyUrl,
  chooseBestUrl,
  getDomain,
  isValid as isValidUrl,
  normalize as normalizeUrls,
  purify as purifyUrl,
} from "./linker.ts";

import extractMetaData from "./extractMetaData.ts";

import { isUsableDate } from "./date/index.ts";
import type { FindDateOptions } from "./date/index.ts";

import extractWithReadability from "./extractWithReadability.ts";

import { execPostParser, execPreParser } from "./transformation.ts";

import {
  defaultAllowedAttributes,
  defaultAllowedIframeDomains,
  defaultAllowedTags,
} from "../config.ts";

import type {
  ArticleData,
  ParserOptions,
  PublishedSource,
} from "../types.ts";

const fmtIso = (input: string): string => {
  try {
    return (new Date(input)).toISOString();
  } catch {
    return input;
  }
};

const summarize = (
  { desc, text, threshold, maxlen }: {
    desc: string;
    text: string;
    threshold: number;
    maxlen: number;
  },
): string => {
  return desc.length > threshold
    ? desc
    : truncateByChar(text, maxlen).replace(/\n/g, " ");
};

const toList = (value?: string | string[]): string[] =>
  (Array.isArray(value) ? value : (value || "").split(","))
    .map((s) => s.trim())
    .filter(Boolean);

/** Read date options, falling back to the legacy `metaData` options. */
const getDateOptions = (parserOptions: ParserOptions): FindDateOptions => {
  const { date, metaData } = parserOptions;
  if (date || !metaData) return date || {};
  return {
    locale: metaData.dateLanguage,
    selectors: [
      ...toList(metaData.primarySelectors),
      ...toList(metaData.secondarySelectors),
    ],
  };
};

// deno-lint-ignore require-await
export default async (
  inputHtml: string,
  inputUrl = "",
  parserOptions: ParserOptions = {},
): Promise<ArticleData | null> => {
  const meta = extractMetaData(
    inputHtml,
    inputUrl,
    getDateOptions(parserOptions),
  );

  let title = meta.title;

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
    favicon: metaFav,
    type,
  } = meta;

  const {
    wordsPerMinute = 300,
    descriptionTruncateLen = 210,
    descriptionLengthThreshold = 180,
    contentLengthThreshold = 200,
    allowedTags = defaultAllowedTags,
    allowedAttributes = defaultAllowedAttributes,
    allowedIframeDomains = defaultAllowedIframeDomains,
  } = parserOptions;

  const links = unique(
    [url, shortlink, amphtml, canonical, inputUrl]
      .filter(isValidUrl)
      .map(purifyUrl as (s: string) => string),
  );

  if (!links.length) {
    return null;
  }

  const bestUrl = chooseBestUrl(links, title);

  const normalizedHtml = normalizeUrls(inputHtml, bestUrl);
  const preTransformedHtml = execPreParser(normalizedHtml, links);
  const readabilityExtracted = extractWithReadability(
    preTransformedHtml,
    bestUrl,
  );

  if (!title) {
    title = readabilityExtracted?.title || "";
  }

  if (!title) {
    return null;
  }

  // When no article body is found (or it is too short), keep the metadata
  // and return an empty `content` instead of discarding the whole result.
  let content = "";
  if (readabilityExtracted) {
    const postTransformedHtml = execPostParser(
      readabilityExtracted.content,
      links,
    );
    content = cleanify(postTransformedHtml, {
      allowedTags,
      allowedAttributes,
      allowedIframeDomains,
    }) || "";
  }

  const textContent = content ? stripTags(content) : "";
  if (textContent.length < contentLengthThreshold) {
    content = "";
  }

  const description = summarize({
    desc: readabilityExtracted?.excerpt || metaDesc,
    text: textContent,
    threshold: descriptionLengthThreshold,
    maxlen: descriptionTruncateLen,
  });

  const image = metaImg ? absolutifyUrl(bestUrl, metaImg) : "";
  const favicon = metaFav ? absolutifyUrl(bestUrl, metaFav) : "";

  const imgcount = countImages(content);

  return {
    url: bestUrl,
    title,
    description,
    links,
    image,
    content,
    author: author || readabilityExtracted?.byline || "",
    favicon,
    source: readabilityExtracted?.siteName || getDomain(bestUrl),
    ...(isUsableDate(readabilityExtracted?.publishedTime)
      ? {
        published: fmtIso(readabilityExtracted?.publishedTime || ""),
        publishedSource: "readability" as const,
      }
      : {
        published: fmtIso(published),
        publishedSource: publishedSource as PublishedSource | "",
      }),
    ttr: getTTR(textContent, imgcount, wordsPerMinute),
    type,
  };
};
