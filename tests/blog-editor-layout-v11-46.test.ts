import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

const editPage = read("src/app/admin/website/blog/[postId]/page.tsx");
const createPage = read("src/app/admin/website/blog/create/page.tsx");
const css = read("src/app/globals.css");

test("V11.46 scopes the compact editor layout to Blog create and edit workspaces", () => {
  for (const page of [editPage, createPage]) {
    assert.match(page, /management-mode-stack blog-editor-page/);
    assert.match(page, /blog-editor-details-card/);
    assert.match(page, /blog-editor-content-card/);
    assert.match(page, /blog-editor-seo-card/);
    assert.match(page, /blog-editor-details-grid/);
    assert.match(page, /blog-editor-seo-grid/);
  }

  assert.match(editPage, /blog-editor-lifecycle-card/);
});

test("V11.46 balances article metadata and cover controls without changing field names", () => {
  for (const page of [editPage, createPage]) {
    assert.match(page, /blog-field-title/);
    assert.match(page, /blog-field-slug/);
    assert.match(page, /blog-field-author/);
    assert.match(page, /blog-field-category/);
    assert.match(page, /blog-field-excerpt/);
    assert.match(page, /blog-field-cover-url/);
    assert.match(page, /blog-field-cover-upload/);
    assert.match(page, /blog-field-cover-alt/);
    assert.match(page, /name="title"/);
    assert.match(page, /name="slug"/);
    assert.match(page, /name="categoryId"/);
    assert.match(page, /name="coverImageUrl"/);
    assert.match(page, /name="coverImageFile"/);
  }

  assert.match(editPage, /blog-current-cover-field/);
  assert.match(editPage, /name="removeCoverImage"/);
});

test("V11.46 gives the Markdown editor a bounded initial height while preserving manual resize", () => {
  assert.match(css, /\.blog-editor-page \.blog-editor-textarea\s*\{[\s\S]*height:\s*clamp\(260px, 34vh, 340px\)/);
  assert.match(css, /\.blog-editor-page \.blog-editor-textarea\s*\{[\s\S]*min-height:\s*240px/);
  assert.match(css, /\.blog-editor-textarea\s*\{[\s\S]*resize:\s*vertical/);
  assert.doesNotMatch(css, /\.blog-editor-page \.blog-editor-textarea\s*\{[\s\S]*resize:\s*none/);
});

test("V11.46 fixes the current-cover checkbox and compacts lifecycle cards responsively", () => {
  assert.match(css, /\.blog-current-cover-field input\[type="checkbox"\]\s*\{[\s\S]*width:\s*16px[\s\S]*min-height:\s*16px/);
  assert.match(css, /\.blog-editor-page \.blog-lifecycle-grid form > span\s*\{[\s\S]*min-height:\s*0/);
  assert.match(css, /@media \(max-width: 700px\)[\s\S]*\.blog-editor-details-grid,[\s\S]*\.blog-editor-seo-grid\s*\{[\s\S]*grid-template-columns:\s*1fr/);
});
