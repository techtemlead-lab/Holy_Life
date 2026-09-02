import assert from "node:assert/strict";
import test from "node:test";
import {
  blogExcerpt,
  blogReadingMinutes,
  normalizeBlogSlug,
  safeBlogCanonicalPath,
  safeBlogImageUrl,
  validateBlogSlug,
} from "../src/lib/blog/content";

test("V11.33 blog slugs support English and Bangla while rejecting reserved routes", () => {
  assert.equal(normalizeBlogSlug(" Healthy Daily Habits! "), "healthy-daily-habits");
  assert.equal(normalizeBlogSlug("সুস্থ জীবনের ৫ অভ্যাস"), "সুস্থ-জীবনের-৫-অভ্যাস");
  assert.equal(validateBlogSlug("healthy-daily-habits"), null);
  assert.equal(validateBlogSlug("সুস্থ-জীবনের-৫-অভ্যাস"), null);
  assert.notEqual(validateBlogSlug("admin"), null);
});

test("V11.33 blog helpers produce safe excerpts, canonical paths, images, and reading time", () => {
  assert.equal(blogExcerpt("## Hello\n\nThis is **safe** content."), "Hello This is safe content.");
  assert.equal(safeBlogImageUrl("http://example.com/a.jpg"), null);
  assert.equal(safeBlogImageUrl("javascript:alert(1)"), null);
  assert.match(safeBlogImageUrl("https://example.com/a.jpg") ?? "", /^https:\/\//);
  assert.equal(safeBlogCanonicalPath("//evil.example", "/blog/fallback"), "/blog/fallback");
  assert.equal(safeBlogCanonicalPath("/blog/test", "/blog/fallback"), "/blog/test");
  assert.equal(blogReadingMinutes("one two three"), 1);
});
