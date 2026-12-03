// utils -> date -> types.ts

/** Calendar parts read from a date text. */
export type DateParts = {
  year: number;
  /** 1-12 */
  month: number;
  /** 1-31 */
  day: number;
  hour?: number;
  minute?: number;
  second?: number;
  /** Explicit UTC offset found in the text: "Z" or "+HH:MM" / "-HH:MM". */
  offset?: string;
};

/** A date found inside a larger text. */
export type DateMatch = {
  /** Position of the match in the normalized text. */
  index: number;
  /** Matched text (normalized). */
  text: string;
  parts: DateParts;
};

/**
 * Language data used to read dates. Locales hold data only: no logic.
 * All words must be lowercase and without accents (see `normalizeText`).
 */
export type DateLocale = {
  /** Locale code, e.g. "pt-br". */
  code: string;
  /** Month names (full and short) mapped to 1-12. */
  months: Record<string, number>;
  /** Small words between day, month and year ("de", "of"). */
  connectors: string[];
  /** Words that come before a time ("as" for "às", "at"). */
  timeConnectors: string[];
  /** Ordinal suffixes after the day ("º", "st"). */
  ordinals: string[];
  /** For ambiguous numeric dates (07/08/2025): true reads day first. */
  dayFirst: boolean;
  /** UTC offset used when the text has no offset. */
  timezone: string;
  /** Words that mark a publication date ("publicado em"). */
  publishedLabels: string[];
  /** Words that mark an update date ("atualizado em"). */
  updatedLabels: string[];
};

/**
 * Where findDate found the date:
 * - "selector": a custom selector from the options
 * - "structured": a structured element (<time datetime>, itemprop, ...)
 * - "url": the article URL path
 * - "text": visible text of a date-like element (.entry-date, ...)
 */
export type FoundDateSource = "selector" | "structured" | "url" | "text";

/** Options for reading dates. */
export type ParseDateOptions = {
  /** Reference "now". Dates after now (plus one day) are rejected. */
  now?: Date;
  /** Dates before this year are rejected. Default: 1990. */
  minYear?: number;
};
