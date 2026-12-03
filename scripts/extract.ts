// scripts/extract.ts
//
// Extract an article from a URL or a local HTML file, for manual testing.
//
//   bun run extract <url>
//   bun run extract <file.html> [original-url]
//
// Prints the result (without the content) and saves the content to
// extracted/<title-slug>.html.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { slugify } from "@pwshub/bellajs";

import { extract, extractFromHtml } from "../mod.ts";
import { isValid as isValidUrl } from "../src/utils/linker.ts";

const OUTPUT_DIR = "extracted";

const usage = `Usage:
  bun run extract <url>
  bun run extract <file.html> [original-url]

The optional original-url helps with links and the date in the URL path.`;

const run = async (input: string, originalUrl?: string) => {
  const isUrl = isValidUrl(input);
  if (!isUrl && !existsSync(input)) {
    console.error(`Not a valid URL or an existing file: ${input}\n\n${usage}`);
    process.exit(1);
  }

  const start = performance.now();
  const article = isUrl
    ? await extract(input)
    : await extractFromHtml(readFileSync(input, "utf8"), originalUrl);
  const ms = Math.round(performance.now() - start);

  if (!article) {
    console.log(`No article found (${ms} ms).`);
    process.exit(1);
  }

  const { content = "", ...rest } = article;
  console.log({ ...rest, contentLength: content.length });

  if (content) {
    mkdirSync(OUTPUT_DIR, { recursive: true });
    const file = `${OUTPUT_DIR}/${slugify(article.title || "untitled")}.html`;
    writeFileSync(file, content, "utf8");
    console.log(`\nContent saved to ${file}`);
  } else {
    console.log("\nNo article content (metadata only).");
  }
  console.log(`Extraction took ${ms} ms.`);
};

const [input, originalUrl] = process.argv.slice(2);
if (!input) {
  console.log(usage);
  process.exit(1);
}

try {
  await run(input, originalUrl);
} catch (err) {
  console.error(err);
  process.exit(1);
}
