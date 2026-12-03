// utils -> date -> format.ts

import type { DateParts } from "./types.ts";

const pad = (n: number, size = 2): string => String(n).padStart(size, "0");

/** Normalize an offset to "Z" or "+HH:MM" / "-HH:MM". */
export const normalizeOffset = (offset: string): string => {
  const value = offset.trim().toLowerCase();
  if (["z", "utc", "gmt", "ut"].includes(value)) return "Z";
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(value);
  if (!m) return "Z";
  return m[2] === "00" && m[3] === "00" ? "Z" : `${m[1]}${m[2]}:${m[3]}`;
};

/**
 * Format date parts as an ISO 8601 string with an explicit offset.
 *
 * The offset found in the text wins. Otherwise `defaultOffset` is used
 * (the locale timezone), so a date without time becomes midnight in that
 * timezone: "13/07/2025" in pt-BR -> "2025-07-13T00:00:00-03:00".
 */
export const toIsoString = (parts: DateParts, defaultOffset = "Z"): string => {
  const { year, month, day, hour = 0, minute = 0, second = 0 } = parts;
  const offset = normalizeOffset(parts.offset || defaultOffset);
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}` +
    `T${pad(hour)}:${pad(minute)}:${pad(second)}${offset}`;
};
