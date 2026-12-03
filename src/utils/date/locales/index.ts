// utils -> date -> locales -> index.ts

import type { DateLocale } from "../types.ts";
import { en } from "./en.ts";
import { ptBr } from "./pt-br.ts";

export { en, ptBr };

const locales: Record<string, DateLocale> = {
  "pt-br": ptBr,
  pt: ptBr,
  en,
};

/** All known locales. Month names never clash between them. */
export const allLocales: DateLocale[] = [ptBr, en];

/**
 * Get locale data from a language code ("pt-BR", "pt_br", "pt", "en-US").
 * Unknown codes fall back to English.
 */
export const getLocale = (code = ""): DateLocale => {
  const key = code.trim().toLowerCase().replace("_", "-");
  return locales[key] || locales[key.split("-")[0]] || en;
};
