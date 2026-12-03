// tests/helpers.ts

import { readFileSync } from "node:fs";

export const createMockFetcher = (
  body: string,
  contentType: string,
  status = 200,
) => {
  return () =>
    Promise.resolve(
      new Response(body, {
        status,
        headers: { "content-type": contentType },
      }),
    );
};

export const readText = (path: string): string => readFileSync(path, "utf8");
