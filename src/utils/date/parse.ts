// utils -> date -> parse.ts
//
// Read dates from free text. Pure functions: no DOM.
//
// Month names and connectors from all known locales are accepted, because
// many pages declare the wrong language. The given locale only decides how
// to read ambiguous numeric dates (07/08/2025) and the default timezone.

import { allLocales, en } from "./locales/index.ts";
import type {
  DateLocale,
  DateMatch,
  DateParts,
  ParseDateOptions,
} from "./types.ts";

/** Lowercase, remove accents and collapse spaces. */
export const normalizeText = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ");

const escapeRegex = (s: string): string =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const alternation = (words: string[]): string =>
  [...new Set(words)]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegex)
    .join("|");

const MONTHS: Record<string, number> = Object.assign(
  {},
  ...allLocales.map((l) => l.months),
);
const MONTH = alternation(Object.keys(MONTHS));
const CONNECTOR = alternation(allLocales.flatMap((l) => l.connectors));
const ORDINAL = alternation(allLocales.flatMap((l) => l.ordinals));
const TIME_CONNECTOR = alternation(
  allLocales.flatMap((l) => l.timeConnectors),
);
const EN_MONTH = alternation(
  Object.keys(allLocales.find((l) => l.code === "en")?.months || {}),
);

const OFFSET = "(z|utc|gmt|[+-]\\d{2}:?\\d{2})";

// Separator between day, month and year in textual dates:
// "13 de julho de 2025", "13 jul 2025", "13/jul/2025", "13.jul.2025".
const SEP = `\\s*(?:(?:${CONNECTOR})\\s+)?[./-]?\\s*`;

type Strategy = {
  regex: RegExp;
  read: (m: RegExpExecArray, locale: DateLocale) => DateParts | null;
};

const toYear = (y: string): number =>
  y.length === 2 ? 2000 + Number(y) : Number(y);

const strategies: Strategy[] = [
  // ISO 8601: 2025-07-13, 2025-07-13T10:30:00-03:00
  {
    regex: new RegExp(
      `(?<!\\d)(\\d{4})-(\\d{2})-(\\d{2})` +
        `(?:[t ](\\d{2}):(\\d{2})(?::(\\d{2}))?(?:\\.\\d+)?\\s*${OFFSET}?)?` +
        `(?!\\d)`,
      "g",
    ),
    read: (m) => ({
      year: Number(m[1]),
      month: Number(m[2]),
      day: Number(m[3]),
      ...(m[4] !== undefined && {
        hour: Number(m[4]),
        minute: Number(m[5]),
        second: Number(m[6] || 0),
      }),
      ...(m[7] && { offset: m[7] }),
    }),
  },
  // RFC 2822: Thu, 31 Jul 2025 21:41:45 -0000
  {
    regex: new RegExp(
      `(?<!\\d)(\\d{1,2}) (${EN_MONTH}) (\\d{4}) ` +
        `(\\d{1,2}):(\\d{2})(?::(\\d{2}))?\\s*${OFFSET}?`,
      "g",
    ),
    read: (m) => ({
      year: Number(m[3]),
      month: MONTHS[m[2]],
      day: Number(m[1]),
      hour: Number(m[4]),
      minute: Number(m[5]),
      second: Number(m[6] || 0),
      ...(m[7] && { offset: m[7] }),
    }),
  },
  // Day month year: 13 de julho de 2025, 1º de jul. de 2025, 13/jul/2025
  {
    regex: new RegExp(
      `(?<!\\d)(\\d{1,2})(?:${ORDINAL})?${SEP}(${MONTH})(?![a-z])\\.?` +
        `${SEP}(\\d{4}|\\d{2})(?!\\d)`,
      "g",
    ),
    read: (m) => ({
      year: toYear(m[3]),
      month: MONTHS[m[2]],
      day: Number(m[1]),
    }),
  },
  // Month day year: julho 22, 2025 / July 13th, 2025
  {
    regex: new RegExp(
      `(?<![a-z])(${MONTH})\\.? (\\d{1,2})(?:${ORDINAL})?,? ` +
        `(?:(?:${CONNECTOR}) )?(\\d{4})(?!\\d)`,
      "g",
    ),
    read: (m) => ({
      year: Number(m[3]),
      month: MONTHS[m[1]],
      day: Number(m[2]),
    }),
  },
  // Year first with / or .: 2025/07/13, 2025.07.13
  {
    regex: /(?<![\d./-])(\d{4})([./])(\d{1,2})\2(\d{1,2})(?![\d])/g,
    read: (m) => ({
      year: Number(m[1]),
      month: Number(m[3]),
      day: Number(m[4]),
    }),
  },
  // Numeric: 13/07/2025, 13.07.2025, 13-07-25, 07/13/2025
  {
    regex: /(?<![\d./-])(\d{1,2})([./-])(\d{1,2})\2(\d{4}|\d{2})(?![\d]|[./-]\d)/g,
    read: (m, locale) => {
      const a = Number(m[1]);
      const b = Number(m[3]);
      const dayFirst = a > 12 ? true : b > 12 ? false : locale.dayFirst;
      return {
        year: toYear(m[4]),
        month: dayFirst ? b : a,
        day: dayFirst ? a : b,
      };
    },
  },
];

// Time right after a date: "às 10h30", "10h30min", "- 10:30", "18h",
// "07h33 am", "at 10:30:15 pm", "10:30 -03:00".
const TIME_AFTER = new RegExp(
  `^\\s*(?:[,|–-]\\s*)?(?:(?:${TIME_CONNECTOR})\\s+)?` +
    `(\\d{1,2})(?::(\\d{2})(?::(\\d{2}))?|h(?:(\\d{2})(?:min|m)?)?)` +
    `(?![\\d])\\s*(am|pm|a\\.m\\.|p\\.m\\.)?(?:\\s*${OFFSET})?(?![a-z0-9])`,
);

const readTimeAfter = (rest: string): Partial<DateParts> | null => {
  const m = TIME_AFTER.exec(rest);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = Number(m[2] ?? m[4] ?? 0);
  const second = Number(m[3] ?? 0);
  const meridiem = m[5]?.replace(/\./g, "");
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  return { hour, minute, second, ...(m[6] && { offset: m[6] }) };
};

const daysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

const isValid = (p: DateParts, options: ParseDateOptions): boolean => {
  const { now = new Date(), minYear = 1990 } = options;
  if (!p.month || p.month < 1 || p.month > 12) return false;
  if (p.day < 1 || p.day > daysInMonth(p.year, p.month)) return false;
  if (p.year < minYear) return false;
  if (p.hour !== undefined && (p.hour > 23 || (p.minute ?? 0) > 59)) {
    return false;
  }
  if ((p.second ?? 0) > 59) return false;
  // Reject future dates (one day of slack for timezones).
  const date = Date.UTC(p.year, p.month - 1, p.day);
  return date <= now.getTime() + 24 * 60 * 60 * 1000;
};

/**
 * Find all valid dates in a text, in reading order.
 * Overlapping matches keep the most specific one (ISO > RFC > textual >
 * numeric).
 */
export const extractDates = (
  text: string,
  locale: DateLocale,
  options: ParseDateOptions = {},
): DateMatch[] => {
  const input = normalizeText(text);
  const found: (DateMatch & { end: number; rank: number })[] = [];

  strategies.forEach((strategy, rank) => {
    for (const m of input.matchAll(strategy.regex)) {
      const parts = strategy.read(m as RegExpExecArray, locale);
      if (!parts) continue;
      const end = (m.index ?? 0) + m[0].length;
      let matchText = m[0];
      let matchEnd = end;
      if (parts.hour === undefined) {
        const rest = input.slice(end);
        const time = readTimeAfter(rest);
        if (time) {
          Object.assign(parts, time);
          const timeMatch = TIME_AFTER.exec(rest);
          matchEnd = end + (timeMatch?.[0].length ?? 0);
          matchText = input.slice(m.index, matchEnd);
        }
      }
      if (!isValid(parts, options)) continue;
      found.push({
        index: m.index ?? 0,
        end: matchEnd,
        rank,
        text: matchText.trim(),
        parts,
      });
    }
  });

  found.sort((a, b) => a.index - b.index || a.rank - b.rank);

  const result: DateMatch[] = [];
  let lastEnd = -1;
  for (const { index, end, text: t, parts } of found) {
    if (index < lastEnd) continue;
    result.push({ index, text: t, parts });
    lastEnd = end;
  }
  return result;
};

/** Read the first valid date in a text, or null. */
export const parseDate = (
  text: string,
  locale: DateLocale,
  options: ParseDateOptions = {},
): DateParts | null => extractDates(text, locale, options)[0]?.parts ?? null;

const PUBLISHED_LABEL = new RegExp(
  `(?:${alternation(allLocales.flatMap((l) => l.publishedLabels))})\\W*$`,
);
const UPDATED_LABEL = new RegExp(
  `(?:${alternation(allLocales.flatMap((l) => l.updatedLabels))})\\W*$`,
);

/**
 * Pick the publication date in a text that may hold several dates.
 *
 * Rules, in order:
 * 1. A date right after a "published" label ("Publicado em 13/07/2025").
 * 2. The first date that is not right after an "updated" label.
 * 3. The first date (an update date is better than no date).
 */
export const pickPublishedDate = (
  text: string,
  locale: DateLocale,
  options: ParseDateOptions = {},
): DateParts | null => {
  const input = normalizeText(text);
  const matches = extractDates(input, locale, options);
  if (!matches.length) return null;

  let prevEnd = 0;
  const labeled = matches.map((match) => {
    const before = input.slice(prevEnd, match.index);
    prevEnd = match.index + match.text.length;
    return {
      parts: match.parts,
      published: PUBLISHED_LABEL.test(before),
      updated: UPDATED_LABEL.test(before),
    };
  });

  return (
    labeled.find((x) => x.published)?.parts ??
      labeled.find((x) => !x.updated)?.parts ??
      labeled[0].parts
  );
};

/**
 * Check if a date value from metadata is usable. Rejects empty values,
 * negative or "zero" dates ("-0001-11-30T00:00:00", "0000-00-00") and
 * values that no parser understands.
 */
export const isUsableDate = (
  value: string | undefined,
  options: ParseDateOptions = {},
): boolean => {
  if (!value || value.trim().startsWith("-")) return false;
  if (parseDate(value, en, options)) return true;
  const time = Date.parse(value);
  return !isNaN(time) &&
    new Date(time).getUTCFullYear() >= (options.minYear ?? 1990);
};
