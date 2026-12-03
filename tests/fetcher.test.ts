// tests/fetcher.test.ts
//
// Uses a local HTTP server: no internet access needed.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createFetcher, extract } from "../mod.ts";
import { readText } from "./helpers.ts";

const articleHtml = readText("tests/test-data/regular-article.html");

let server: ReturnType<typeof Bun.serve>;
let base = "";
const seenHeaders: Record<string, string | null> = {};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(req) {
      const { pathname } = new URL(req.url);
      seenHeaders["user-agent"] = req.headers.get("user-agent");
      if (pathname === "/article") {
        return new Response(articleHtml, {
          headers: { "content-type": "text/html; charset=utf-8" },
        });
      }
      if (pathname === "/redirect") {
        return Response.redirect(`${base}/article`, 302);
      }
      if (pathname === "/slow") {
        return new Promise((resolve) =>
          setTimeout(() => resolve(new Response("late")), 2_000)
        );
      }
      return new Response("Not found", { status: 404 });
    },
  });
  base = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("createFetcher", () => {
  const fetcher = createFetcher();

  test("returns status and body", async () => {
    const res = await fetcher(`${base}/article`);
    expect(res.status).toBe(200);
    const html = new TextDecoder().decode(await res.arrayBuffer());
    expect(html).toContain("Article title here");
  });

  test("sends a browser user agent", async () => {
    await fetcher(`${base}/article`);
    expect(seenHeaders["user-agent"]).toContain("Chrome");
  });

  test("returns the error status without throwing", async () => {
    const res = await fetcher(`${base}/missing`);
    expect(res.status).toBe(404);
  });

  test("follows redirects", async () => {
    const res = await fetcher(`${base}/redirect`);
    expect(res.status).toBe(200);
  });

  test("applies the timeout option", async () => {
    const fast = createFetcher({ timeout: 300 });
    await expect(fast(`${base}/slow`)).rejects.toThrow();
  });

  test("throws on connection errors", async () => {
    await expect(fetcher("http://localhost:1/")).rejects.toThrow();
  });
});

describe("extract with the default fetcher (impit)", () => {
  test("extracts an article from a url", async () => {
    const article = await extract(`${base}/article`);
    expect(article?.title).toBe("Article title here");
  });

  test("rejects on error status", async () => {
    await expect(extract(`${base}/missing`)).rejects.toThrow(
      "Request failed with error code 404",
    );
  });
});
