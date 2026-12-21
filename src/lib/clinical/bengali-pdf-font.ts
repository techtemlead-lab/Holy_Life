import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import zlib from "node:zlib";

export type ShapedGlyph = {
  gid: number;
  xAdvance: number;
  yAdvance: number;
  xOffset: number;
  yOffset: number;
  clusterText: string;
};

export type ShapedRun = {
  glyphs: ShapedGlyph[];
  width1000: number;
};

export type FontPdfMetadata = {
  fontName: string;
  compressedFont: Buffer;
  uncompressedLength: number;
  bbox1000: [number, number, number, number];
  ascent1000: number;
  descent1000: number;
  capHeight1000: number;
  unitsPerEm: number;
};

type HbGlyphJson = {
  g: number;
  cl: number;
  ax: number;
  ay: number;
  dx: number;
  dy: number;
};

type HbBufferInstance = {
  addText: (text: string) => void;
  guessSegmentProperties: () => void;
  json: (font: unknown) => HbGlyphJson[];
  destroy: () => void;
};

type HbApi = {
  createBlob: (data: Uint8Array) => { ptr: number; destroy: () => void };
  createFace: (blob: { ptr: number }, index: number) => { ptr: number; upem: number; destroy: () => void };
  createFont: (face: { ptr: number }) => { ptr: number; destroy: () => void };
  createBuffer: () => HbBufferInstance;
  shape: (font: unknown, buffer: HbBufferInstance) => void;
};

type SfntTable = { offset: number; length: number };

type BengaliFontEngine = {
  hb: HbApi;
  font: { ptr: number };
  metadata: FontPdfMetadata;
  advanceWidths: Uint16Array;
  numGlyphs: number;
};

let cachedEngine: BengaliFontEngine | null = null;

function createSyncHarfBuzz(): HbApi {
  const require = createRequire(import.meta.url);
  const hbjsModule = require("harfbuzzjs/hbjs.js") as
    | ((moduleArg: Record<string, unknown>) => HbApi)
    | { default?: (moduleArg: Record<string, unknown>) => HbApi };
  const hbjsFactory = typeof hbjsModule === "function" ? hbjsModule : hbjsModule.default;
  if (typeof hbjsFactory !== "function") {
    throw new Error("Could not load HarfBuzz JS factory.");
  }
  const wasmPath = path.join(process.cwd(), "node_modules", "harfbuzzjs", "hb.wasm");
  if (!fs.existsSync(wasmPath)) {
    throw new Error(`HarfBuzz WASM binary not found at: ${wasmPath}`);
  }
  const wasmBytes = fs.readFileSync(wasmPath);
  const wasmModule = new WebAssembly.Module(wasmBytes);

  let wasmMemory: WebAssembly.Memory;
  const Module: Record<string, unknown> = {};

  function updateViews() {
    const buffer = wasmMemory.buffer;
    Module.HEAP8 = new Int8Array(buffer);
    Module.HEAP16 = new Int16Array(buffer);
    Module.HEAPU8 = new Uint8Array(buffer);
    Module.HEAPU16 = new Uint16Array(buffer);
    Module.HEAP32 = new Int32Array(buffer);
    Module.HEAPU32 = new Uint32Array(buffer);
    Module.HEAPF32 = new Float32Array(buffer);
  }

  const env = {
    _abort_js: () => {
      throw new Error("HarfBuzz WASM aborted.");
    },
    _emscripten_runtime_keepalive_clear: () => {},
    _setitimer_js: () => 0,
    emscripten_resize_heap: (requestedSize: number) => {
      const currentBytes = wasmMemory.buffer.byteLength;
      const pages = Math.ceil((requestedSize - currentBytes) / 65536);
      if (pages <= 0) return true;
      try {
        wasmMemory.grow(pages);
        updateViews();
        return true;
      } catch {
        return false;
      }
    },
    proc_exit: (code: number) => {
      throw new Error(`HarfBuzz WASM exited (${code}).`);
    },
  };

  const instance = new WebAssembly.Instance(wasmModule, {
    env,
    wasi_snapshot_preview1: env,
  });
  const wasmExports = instance.exports as Record<string, unknown>;
  wasmMemory = wasmExports.memory as WebAssembly.Memory;
  Module.wasmExports = wasmExports;
  Module.wasmMemory = wasmMemory;

  const ctors = wasmExports.__wasm_call_ctors as (() => void) | undefined;
  ctors?.();
  updateViews();

  const wasmTable = wasmExports.__indirect_function_table as WebAssembly.Table;
  Module.addFunction = (func: (ptr: number) => void) => {
    const trampoline = Uint8Array.of(
      0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 1, 127, 0, 2, 7, 1, 1, 101, 1, 102, 0, 0, 7, 5, 1, 1, 102, 0, 0,
    );
    const mod = new WebAssembly.Module(trampoline);
    const inst = new WebAssembly.Instance(mod, { e: { f: func } });
    const slot = wasmTable.grow(1);
    wasmTable.set(slot, inst.exports.f);
    return slot;
  };
  Module.removeFunction = () => {};

  return hbjsFactory(Module);
}

function parseSfntTables(fontBytes: Buffer): Map<string, SfntTable> {
  const view = new DataView(fontBytes.buffer, fontBytes.byteOffset, fontBytes.byteLength);
  const numTables = view.getUint16(4, false);
  const tables = new Map<string, SfntTable>();
  for (let i = 0; i < numTables; i += 1) {
    const base = 12 + i * 16;
    const tag = fontBytes.toString("ascii", base, base + 4);
    const offset = view.getUint32(base + 8, false);
    const length = view.getUint32(base + 12, false);
    tables.set(tag, { offset, length });
  }
  return tables;
}

function getEngine(): BengaliFontEngine {
  if (cachedEngine) return cachedEngine;

  const fontPath = path.join(process.cwd(), "public", "fonts", "NotoSansBengali-Regular.ttf");
  const fontBytes = fs.readFileSync(fontPath);
  const view = new DataView(fontBytes.buffer, fontBytes.byteOffset, fontBytes.byteLength);
  const tables = parseSfntTables(fontBytes);

  const head = tables.get("head");
  const hhea = tables.get("hhea");
  const maxp = tables.get("maxp");
  const hmtx = tables.get("hmtx");
  if (!head || !hhea || !maxp || !hmtx) {
    throw new Error("NotoSansBengali-Regular.ttf is missing required OpenType tables.");
  }

  const unitsPerEm = view.getUint16(head.offset + 18, false) || 1000;
  const xMin = view.getInt16(head.offset + 36, false);
  const yMin = view.getInt16(head.offset + 38, false);
  const xMax = view.getInt16(head.offset + 40, false);
  const yMax = view.getInt16(head.offset + 42, false);

  const ascender = view.getInt16(hhea.offset + 4, false);
  const descender = view.getInt16(hhea.offset + 6, false);
  const numberOfHMetrics = view.getUint16(hhea.offset + 34, false);
  const numGlyphs = view.getUint16(maxp.offset + 4, false);

  const advanceWidths = new Uint16Array(numGlyphs);
  let lastAdvance = 0;
  for (let gid = 0; gid < numGlyphs; gid += 1) {
    if (gid < numberOfHMetrics) {
      lastAdvance = view.getUint16(hmtx.offset + gid * 4, false);
    }
    advanceWidths[gid] = lastAdvance;
  }

  const to1000 = (value: number) => Math.round((value * 1000) / unitsPerEm);

  const hb = createSyncHarfBuzz();
  const blob = hb.createBlob(fontBytes);
  const face = hb.createFace(blob, 0);
  const font = hb.createFont(face);

  const metadata: FontPdfMetadata = {
    fontName: "NotoSansBengali-Regular",
    compressedFont: zlib.deflateSync(fontBytes),
    uncompressedLength: fontBytes.byteLength,
    bbox1000: [to1000(xMin), to1000(yMin), to1000(xMax), to1000(yMax)],
    ascent1000: to1000(ascender),
    descent1000: to1000(descender),
    capHeight1000: Math.round(to1000(ascender) * 0.72),
    unitsPerEm,
  };

  cachedEngine = { hb, font, metadata, advanceWidths, numGlyphs };
  return cachedEngine;
}

export function getBengaliFontMetadata(): FontPdfMetadata {
  return getEngine().metadata;
}

export function shapeBengaliRun(text: string): ShapedRun {
  if (!text) return { glyphs: [], width1000: 0 };
  const { hb, font, metadata } = getEngine();

  const buffer = hb.createBuffer();
  try {
    buffer.addText(text);
    buffer.guessSegmentProperties();
    hb.shape(font, buffer);
    const items = buffer.json(font);
    const scale = 1000 / metadata.unitsPerEm;

    // addText() uses hb_buffer_add_utf16(), so cluster indices are UTF-16 string offsets.
    const clusterStarts = Array.from(new Set(items.map((item) => item.cl))).sort((a, b) => a - b);
    const clusterTextMap = new Map<number, string>();
    for (let i = 0; i < clusterStarts.length; i += 1) {
      const start = clusterStarts[i] ?? 0;
      const end = clusterStarts[i + 1] ?? text.length;
      if (start >= 0 && end >= start && end <= text.length) {
        clusterTextMap.set(start, text.slice(start, end));
      }
    }

    let totalAdvanceUnits = 0;
    const glyphs: ShapedGlyph[] = items.map((item) => {
      totalAdvanceUnits += item.ax;
      return {
        gid: item.g,
        xAdvance: item.ax * scale,
        yAdvance: item.ay * scale,
        xOffset: item.dx * scale,
        yOffset: item.dy * scale,
        clusterText: clusterTextMap.get(item.cl) ?? "",
      };
    });

    return {
      glyphs,
      width1000: totalAdvanceUnits * scale,
    };
  } finally {
    buffer.destroy();
  }
}

export function buildUsedGlyphWidths(usedGlyphIds: Set<number>): string {
  const { advanceWidths, numGlyphs, metadata } = getEngine();
  const sorted = [...usedGlyphIds].filter((gid) => gid >= 0 && gid < numGlyphs).sort((a, b) => a - b);
  if (!sorted.length) return "[]";
  const entries = sorted.map((gid) => `${gid} [${Math.round((advanceWidths[gid] * 1000) / metadata.unitsPerEm)}]`);
  return `[${entries.join(" ")}]`;
}

function toUtf16BeHex(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i += 1) {
    out += text.charCodeAt(i).toString(16).padStart(4, "0").toUpperCase();
  }
  return out || "0020";
}

export function buildToUnicodeCMap(glyphToText: Map<number, string>): string {
  const entries = [...glyphToText.entries()]
    .filter(([gid, txt]) => gid > 0 && txt.length > 0)
    .sort((a, b) => a[0] - b[0]);

  const chunks: string[] = [];
  for (let i = 0; i < entries.length; i += 100) {
    const slice = entries.slice(i, i + 100);
    const lines = slice.map(
      ([gid, txt]) => `<${gid.toString(16).padStart(4, "0").toUpperCase()}> <${toUtf16BeHex(txt)}>`,
    );
    chunks.push(`${slice.length} beginbfchar\n${lines.join("\n")}\nendbfchar`);
  }

  return [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin",
    "begincmap",
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
    "/CMapName /Adobe-Identity-UCS def",
    "/CMapType 2 def",
    "1 begincodespacerange",
    "<0000> <FFFF>",
    "endcodespacerange",
    ...chunks,
    "endcmap",
    "CMapName currentdict /CMap defineresource pop",
    "end",
    "end",
  ].join("\n");
}
