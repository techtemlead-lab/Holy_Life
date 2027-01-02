import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (filePath: string) => fs.readFileSync(filePath, "utf8");

test("RootLayout configures self-hosted next/font/google families for English, Bangla, display, and mono", () => {
  const layout = read("src/app/layout.tsx");

  assert.match(layout, /from "next\/font\/google"/);
  for (const fontImport of ["DM_Sans", "Outfit", "Noto_Sans_Bengali", "JetBrains_Mono"]) {
    assert.match(layout, new RegExp(`\\b${fontImport}\\b`));
  }
  for (const variable of ["--font-sans-ui", "--font-display", "--font-bengali", "--font-mono"]) {
    assert.match(layout, new RegExp(`variable:\\s*"${variable}"`));
  }
  assert.match(layout, /className=\{fontVariables\}/);
});

test("globals.css wires loaded font stacks and inherits sans typography from html to body", () => {
  const css = read("src/app/globals.css");

  assert.match(css, /--font-sans-stack:\s*var\(--font-sans-ui\),\s*var\(--font-bengali\)/);
  assert.match(css, /--font-display-stack:\s*var\(--font-display\),\s*var\(--font-bengali\)/);
  assert.match(css, /--font-mono-stack:\s*var\(--font-mono\),/);
  assert.match(css, /html\s*\{[\s\S]*?font-family:\s*var\(--font-sans-stack\);[\s\S]*?font-size:\s*16px;/);
  assert.match(css, /body\s*\{[\s\S]*?font-family:\s*var\(--font-sans-stack\);[\s\S]*?font-size:\s*16px;/);
  assert.match(css, /h1,\s*\r?\nh2,\s*\r?\nh3\s*\{\s*\r?\n\s*font-family:\s*var\(--font-display-stack\);/);
  assert.match(css, /code,\s*\r?\npre,\s*\r?\nkbd,\s*\r?\nsamp\s*\{\s*\r?\n\s*font-family:\s*var\(--font-mono-stack\);/);
});

test("CSP preserves strict self-hosted font-src policy", () => {
  const nextConfig = read("next.config.ts");
  assert.match(nextConfig, /"font-src 'self' data:"/);
});
