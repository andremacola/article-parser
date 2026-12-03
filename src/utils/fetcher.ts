// utils -> fetcher.ts
//
// HTTP fetcher based on impit (https://github.com/apify/impit): impersonates
// a real browser (TLS and HTTP/2 fingerprints, headers), so fewer sites
// block the request.

import { Impit } from "impit";
import type { ImpitOptions } from "impit";

import type { Fetcher } from "../types.ts";

/** Options for `createFetcher`. Same as impit options. */
export type FetcherOptions = ImpitOptions;

/** Defaults used by `createFetcher` and the default fetcher. */
export const defaultFetcherOptions: FetcherOptions = {
  browser: "chrome",
  timeout: 30_000,
};

/**
 * Create a fetcher backed by one impit instance. The instance keeps its
 * connection pool between requests, so create it once and reuse it.
 *
 * @example
 * const fetcher = createFetcher({ proxyUrl: "http://proxy:8080" });
 * const article = await extract(url, {}, fetcher);
 */
export const createFetcher = (options: FetcherOptions = {}): Fetcher => {
  const impit = new Impit({ ...defaultFetcherOptions, ...options });
  return (url: string) => impit.fetch(url);
};

let shared: Fetcher | null = null;

/** Default fetcher: one shared impit instance, created on first use. */
export const defaultFetcher: Fetcher = (url: string) => {
  shared ??= createFetcher();
  return shared(url);
};
