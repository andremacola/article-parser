// utils -> date -> index.ts

export {
  dateFromUrl,
  defaultPrimarySelectors,
  defaultSecondarySelectors,
  findDate,
  findDateParts,
  formatFoundDate,
  resolveLocale,
} from "./find.ts";
export type { FindDateOptions, FoundDate } from "./find.ts";
export { toIsoString } from "./format.ts";
export { allLocales, en, getLocale, ptBr } from "./locales/index.ts";
export {
  extractDates,
  isUsableDate,
  normalizeText,
  parseDate,
  pickPublishedDate,
} from "./parse.ts";
export type {
  DateLocale,
  DateMatch,
  DateParts,
  FoundDateSource,
  ParseDateOptions,
} from "./types.ts";
