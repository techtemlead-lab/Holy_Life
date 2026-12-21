import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import robots from "../src/app/robots";

test("robots.ts and sitemap.ts evaluate APP_URL dynamically at request time", () => {
  const robotsSource = readFileSync("src/app/robots.ts", "utf8");
  const sitemapSource = readFileSync("src/app/sitemap.ts", "utf8");

  for (const [name, source] of [
    ["robots.ts", robotsSource],
    ["sitemap.ts", sitemapSource],
  ] as const) {
    assert.match(source, /export const dynamic = "force-dynamic";/, `${name} must opt out of build-time prerendering`);
    const handlerStart = source.indexOf("export default ");
    assert.ok(handlerStart >= 0, `${name} must have a default export handler`);
    const beforeHandler = source.slice(0, handlerStart);
    const insideHandler = source.slice(handlerStart);
    assert.doesNotMatch(beforeHandler, /process\.env\.APP_URL/, `${name} must not cache APP_URL at module load`);
    assert.match(insideHandler, /process\.env\.APP_URL/, `${name} must read APP_URL inside its request handler`);
  }
});

test("robots() reflects runtime APP_URL changes without module-level caching", () => {
  const original = process.env.APP_URL;
  try {
    process.env.APP_URL = "https://clinic.example.com/";
    const first = robots();
    assert.equal(first.sitemap, "https://clinic.example.com/sitemap.xml");
    assert.equal(first.host, "https://clinic.example.com");

    process.env.APP_URL = "https://portal.example.org";
    const second = robots();
    assert.equal(second.sitemap, "https://portal.example.org/sitemap.xml");
    assert.equal(second.host, "https://portal.example.org");
  } finally {
    if (original === undefined) {
      delete process.env.APP_URL;
    } else {
      process.env.APP_URL = original;
    }
  }
});
