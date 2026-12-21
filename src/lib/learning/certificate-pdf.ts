import fs from "node:fs";
import path from "node:path";
import { deflateSync, inflateSync } from "node:zlib";
import {
  buildToUnicodeCMap,
  buildUsedGlyphWidths,
  getBengaliFontMetadata,
  shapeBengaliRun,
} from "@/lib/clinical/bengali-pdf-font";

export interface CourseCertificatePdfData {
  certificateCode: string;
  studentName: string;
  courseTitle: string;
  instructorName: string;
  instructorTitle?: string | null;
  learningOutcomes?: string[];
  issuedAt: Date;
  totalLessons: number;
  passedQuizzes: number;
  totalQuizzes: number;
  passedAssignments: number;
  totalAssignments: number;
}

const PAGE_WIDTH = 842; // Landscape A4
const PAGE_HEIGHT = 595;

type RgbColor = readonly [number, number, number];
type TextSegment = { kind: "ascii" | "unicode"; text: string };
type FontUsageTracker = {
  usedGlyphIds: Set<number>;
  glyphToText: Map<number, string>;
};

// Holy Life modern executive palette matching the reference layout
const COLOR_TEAL: RgbColor = [0.059, 0.463, 0.431]; // #0f766e
const COLOR_TEAL_BRIGHT: RgbColor = [0.051, 0.580, 0.533]; // #0d9488
const COLOR_TEAL_LIGHT: RgbColor = [0.078, 0.722, 0.651]; // #14b8a6
const COLOR_NAVY: RgbColor = [0.059, 0.090, 0.165]; // #0f172a
const COLOR_BODY: RgbColor = [0.200, 0.235, 0.282]; // #334155
const COLOR_MUTED: RgbColor = [0.392, 0.455, 0.545]; // #64748b
const COLOR_FRAME: RgbColor = [0.580, 0.639, 0.722]; // #94a3b8
const COLOR_WHITE: RgbColor = [1, 1, 1];

// Gold / amber medal & laurel tones
const COLOR_GOLD_DARK: RgbColor = [0.690, 0.478, 0.118]; // #b07a1e
const COLOR_GOLD_MID: RgbColor = [0.816, 0.616, 0.188]; // #d09d30
const COLOR_GOLD_BRIGHT: RgbColor = [0.910, 0.753, 0.349]; // #e8c059
const COLOR_GOLD_PALE: RgbColor = [0.973, 0.898, 0.635]; // #f8e5a2
const COLOR_RIBBON_RED: RgbColor = [0.761, 0.165, 0.208]; // #c22a35
const COLOR_RIBBON_RED_DARK: RgbColor = [0.588, 0.106, 0.145]; // #961b25

type DecodedPngAsset = {
  width: number;
  height: number;
  rgbCompressed: Buffer;
  alphaCompressed: Buffer;
};

let cachedBrandMark: DecodedPngAsset | null | undefined;

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodeRgbaPngToPdfStreams(filePath: string): DecodedPngAsset | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const png = fs.readFileSync(filePath);
    const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (png.length < 24 || !png.subarray(0, 8).equals(sig)) return null;

    let offset = 8;
    let width = 0;
    let height = 0;
    let bitDepth = 0;
    let colorType = 0;
    const idatChunks: Buffer[] = [];

    while (offset + 8 <= png.length) {
      const length = png.readUInt32BE(offset);
      const chunkType = png.subarray(offset + 4, offset + 8).toString("ascii");
      const dataStart = offset + 8;
      const dataEnd = dataStart + length;
      if (dataEnd + 4 > png.length) break;

      if (chunkType === "IHDR") {
        width = png.readUInt32BE(dataStart);
        height = png.readUInt32BE(dataStart + 4);
        bitDepth = png[dataStart + 8];
        colorType = png[dataStart + 9];
      } else if (chunkType === "IDAT") {
        idatChunks.push(png.subarray(dataStart, dataEnd));
      } else if (chunkType === "IEND") {
        break;
      }
      offset = dataEnd + 4;
    }

    if (width <= 0 || height <= 0 || bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) {
      return null;
    }

    const bpp = colorType === 6 ? 4 : 3;
    const stride = width * bpp;
    const inflated = inflateSync(Buffer.concat(idatChunks));
    if (inflated.length < (stride + 1) * height) return null;

    const recon = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y += 1) {
      const filterType = inflated[y * (stride + 1)];
      const rowSrc = y * (stride + 1) + 1;
      const rowDst = y * stride;
      const prevDst = (y - 1) * stride;

      for (let x = 0; x < stride; x += 1) {
        const raw = inflated[rowSrc + x];
        const a = x >= bpp ? recon[rowDst + x - bpp] : 0;
        const b = y > 0 ? recon[prevDst + x] : 0;
        const c = y > 0 && x >= bpp ? recon[prevDst + x - bpp] : 0;
        let val = raw;
        if (filterType === 1) val = (raw + a) & 0xff;
        else if (filterType === 2) val = (raw + b) & 0xff;
        else if (filterType === 3) val = (raw + ((a + b) >> 1)) & 0xff;
        else if (filterType === 4) val = (raw + paethPredictor(a, b, c)) & 0xff;
        recon[rowDst + x] = val;
      }
    }

    const pixelCount = width * height;
    const rgb = Buffer.alloc(pixelCount * 3);
    const alpha = Buffer.alloc(pixelCount);

    for (let i = 0; i < pixelCount; i += 1) {
      const src = i * bpp;
      rgb[i * 3] = recon[src];
      rgb[i * 3 + 1] = recon[src + 1];
      rgb[i * 3 + 2] = recon[src + 2];
      alpha[i] = bpp === 4 ? recon[src + 3] : 255;
    }

    return {
      width,
      height,
      rgbCompressed: deflateSync(rgb),
      alphaCompressed: deflateSync(alpha),
    };
  } catch {
    return null;
  }
}

function getBrandMarkAsset(): DecodedPngAsset | null {
  if (cachedBrandMark !== undefined) return cachedBrandMark;
  const candidate = path.join(process.cwd(), "public", "brand-mark.png");
  cachedBrandMark = decodeRgbaPngToPdfStreams(candidate);
  return cachedBrandMark;
}

function normalizeUnicodeText(value: string): string {
  return value
    .normalize("NFC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u00A0/g, " ")
    .replace(/\t/g, " ")
    .replace(/[\x00-\x09\x0B-\x1F\x7F]/g, " ")
    .trim();
}

function pdfAsciiEscape(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function segmentLine(line: string): TextSegment[] {
  const clean = normalizeUnicodeText(line);
  if (!clean) return [];
  const segments: TextSegment[] = [];
  const unicodeRegex = /[^\x00-\x7F]+(?: +[^\x00-\x7F]+)*/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = unicodeRegex.exec(clean)) !== null) {
    if (match.index > cursor) {
      const asciiSlice = clean.slice(cursor, match.index);
      if (asciiSlice) segments.push({ kind: "ascii", text: asciiSlice });
    }
    segments.push({ kind: "unicode", text: match[0] });
    cursor = match.index + match[0].length;
  }
  if (cursor < clean.length) {
    const tail = clean.slice(cursor);
    if (tail) segments.push({ kind: "ascii", text: tail });
  }
  return segments;
}

function estimateAsciiWidthPt(text: string, fontSize: number, bold: boolean): number {
  let units = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === " ") units += 0.29;
    else if ("ilIj|.,:;!'`".includes(ch)) units += 0.27;
    else if ("ftr()[]{}-/\\".includes(ch)) units += 0.36;
    else if ("MW@#%&".includes(ch)) units += 0.88;
    else if (ch >= "A" && ch <= "Z") units += bold ? 0.74 : 0.68;
    else units += bold ? 0.59 : 0.54;
  }
  return units * fontSize;
}

function measureTextWidthPt(text: string, fontSize: number, bold: boolean): number {
  let width = 0;
  for (const seg of segmentLine(text)) {
    if (seg.kind === "ascii") {
      width += estimateAsciiWidthPt(seg.text, fontSize, bold);
    } else {
      width += shapeBengaliRun(seg.text).width1000 * (fontSize / 1000);
    }
  }
  return width;
}

function wrapLines(text: string, maxWidthPt: number, fontSize: number, bold: boolean, maxLines = 4): string[] {
  const words = normalizeUnicodeText(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measureTextWidthPt(candidate, fontSize, bold) <= maxWidthPt) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function drawText(
  commands: string[],
  x: number,
  y: number,
  text: string,
  options: { fontSize?: number; bold?: boolean; color?: RgbColor; align?: "left" | "center" | "right" },
  tracker: FontUsageTracker,
): number {
  const fontSize = options.fontSize ?? 12;
  const bold = options.bold ?? false;
  const [r, g, b] = options.color ?? COLOR_NAVY;
  const align = options.align ?? "left";
  const segments = segmentLine(text);
  if (!segments.length) return 0;

  const totalWidth = measureTextWidthPt(text, fontSize, bold);
  let curX = x;
  if (align === "center") curX = x - totalWidth / 2;
  else if (align === "right") curX = x - totalWidth;

  commands.push(`${r} ${g} ${b} rg`);
  for (const seg of segments) {
    if (seg.kind === "ascii") {
      commands.push(
        `BT /${bold ? "F2" : "F1"} ${fontSize} Tf 1 0 0 1 ${curX.toFixed(2)} ${y.toFixed(2)} Tm (${pdfAsciiEscape(seg.text)}) Tj ET`,
      );
      curX += estimateAsciiWidthPt(seg.text, fontSize, bold);
    } else {
      const shaped = shapeBengaliRun(seg.text);
      const scale = fontSize / 1000;
      commands.push(`BT /F3 ${fontSize} Tf`);
      for (const glyph of shaped.glyphs) {
        tracker.usedGlyphIds.add(glyph.gid);
        if (glyph.clusterText && !tracker.glyphToText.has(glyph.gid)) {
          tracker.glyphToText.set(glyph.gid, glyph.clusterText);
        }
        const gx = curX + glyph.xOffset * scale;
        const gy = y + glyph.yOffset * scale;
        const hexGid = glyph.gid.toString(16).padStart(4, "0").toUpperCase();
        commands.push(`1 0 0 1 ${gx.toFixed(2)} ${gy.toFixed(2)} Tm <${hexGid}> Tj`);
        curX += glyph.xAdvance * scale;
      }
      commands.push("ET");
    }
  }
  return totalWidth;
}

function fmt(n: number): string {
  return n.toFixed(2);
}

function fillColor(c: RgbColor): string {
  return `${c[0]} ${c[1]} ${c[2]} rg`;
}

function strokeColor(c: RgbColor): string {
  return `${c[0]} ${c[1]} ${c[2]} RG`;
}

function pushCirclePath(commands: string[], cx: number, cy: number, r: number): void {
  const k = 0.5522847498 * r;
  commands.push(
    `${fmt(cx + r)} ${fmt(cy)} m`,
    `${fmt(cx + r)} ${fmt(cy + k)} ${fmt(cx + k)} ${fmt(cy + r)} ${fmt(cx)} ${fmt(cy + r)} c`,
    `${fmt(cx - k)} ${fmt(cy + r)} ${fmt(cx - r)} ${fmt(cy + k)} ${fmt(cx - r)} ${fmt(cy)} c`,
    `${fmt(cx - r)} ${fmt(cy - k)} ${fmt(cx - k)} ${fmt(cy - r)} ${fmt(cx)} ${fmt(cy - r)} c`,
    `${fmt(cx + k)} ${fmt(cy - r)} ${fmt(cx + r)} ${fmt(cy - k)} ${fmt(cx + r)} ${fmt(cy)} c`,
    "h",
  );
}

function drawStar(
  commands: string[],
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  color: RgbColor,
): void {
  commands.push(fillColor(color));
  for (let i = 0; i < 10; i += 1) {
    const angle = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    commands.push(i === 0 ? `${fmt(x)} ${fmt(y)} m` : `${fmt(x)} ${fmt(y)} l`);
  }
  commands.push("h f");
}

function drawAwardMedal(commands: string[], cx: number, cy: number): void {
  // Crimson ribbon tails hanging beneath the medal
  commands.push(fillColor(COLOR_RIBBON_RED_DARK));
  commands.push(
    `${fmt(cx - 12)} ${fmt(cy - 10)} m`,
    `${fmt(cx - 20)} ${fmt(cy - 36)} l`,
    `${fmt(cx - 10)} ${fmt(cy - 31)} l`,
    `${fmt(cx - 4)} ${fmt(cy - 38)} l`,
    `${fmt(cx + 1)} ${fmt(cy - 12)} l`,
    "h f",
  );
  commands.push(fillColor(COLOR_RIBBON_RED));
  commands.push(
    `${fmt(cx - 1)} ${fmt(cy - 12)} m`,
    `${fmt(cx + 4)} ${fmt(cy - 38)} l`,
    `${fmt(cx + 10)} ${fmt(cy - 31)} l`,
    `${fmt(cx + 20)} ${fmt(cy - 36)} l`,
    `${fmt(cx + 12)} ${fmt(cy - 10)} l`,
    "h f",
  );

  // Scalloped golden rosette outer edge (12 lobes)
  const lobes = 12;
  commands.push(fillColor(COLOR_GOLD_DARK));
  for (let i = 0; i < lobes; i += 1) {
    const a = (i * 2 * Math.PI) / lobes;
    pushCirclePath(commands, cx + Math.cos(a) * 18, cy + Math.sin(a) * 18, 6.2);
  }
  commands.push("f");

  commands.push(fillColor(COLOR_GOLD_MID));
  pushCirclePath(commands, cx, cy, 20.5);
  commands.push("f");

  commands.push(fillColor(COLOR_GOLD_BRIGHT));
  pushCirclePath(commands, cx, cy, 16.5);
  commands.push("f");

  commands.push(`${strokeColor(COLOR_GOLD_DARK)} 0.9 w`);
  pushCirclePath(commands, cx, cy, 14.5);
  commands.push("S");

  // White inner star
  drawStar(commands, cx, cy, 9.5, 4.3, COLOR_WHITE);
}

function drawLaurelLeaf(
  commands: string[],
  x: number,
  y: number,
  angleRad: number,
  len: number,
  wid: number,
  color: RgbColor,
): void {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const tx = (lx: number, ly: number) => `${fmt(x + lx * cos - ly * sin)} ${fmt(y + lx * sin + ly * cos)}`;
  commands.push(
    fillColor(color),
    `${tx(0, 0)} m`,
    `${tx(len * 0.35, wid)} ${tx(len * 0.78, wid * 0.75)} ${tx(len, 0)} c`,
    `${tx(len * 0.78, -wid * 0.75)} ${tx(len * 0.35, -wid)} ${tx(0, 0)} c`,
    "h f",
  );
}

function drawLaurelWreath(commands: string[], cx: number, cy: number, radius: number): void {
  // 3 arched golden stars above the wreath
  drawStar(commands, cx, cy + radius + 24, 10.5, 4.6, COLOR_GOLD_MID);
  drawStar(commands, cx - 26, cy + radius + 16, 6.8, 3.0, COLOR_GOLD_BRIGHT);
  drawStar(commands, cx + 26, cy + radius + 16, 6.8, 3.0, COLOR_GOLD_BRIGHT);

  // Subtle curved gold stems on both sides
  commands.push(`${strokeColor(COLOR_GOLD_DARK)} 1.6 w`);
  for (const side of [-1, 1]) {
    const startAngle = -Math.PI * 0.42;
    const endAngle = Math.PI * 0.40;
    const steps = 18;
    for (let i = 0; i <= steps; i += 1) {
      const a = startAngle + ((endAngle - startAngle) * i) / steps;
      const sx = cx + side * Math.cos(a) * radius;
      const sy = cy + Math.sin(a) * radius;
      commands.push(i === 0 ? `${fmt(sx)} ${fmt(sy)} m` : `${fmt(sx)} ${fmt(sy)} l`);
    }
    commands.push("S");

    // Outer & inner paired teardrop leaves along each curved stem
    const leafPairs = 8;
    for (let i = 0; i < leafPairs; i += 1) {
      const t = i / (leafPairs - 1);
      const a = -Math.PI * 0.38 + t * Math.PI * 0.74;
      const px = cx + side * Math.cos(a) * radius;
      const py = cy + Math.sin(a) * radius;
      // Tangent angle pointing upward along the arc
      const tx = -side * Math.sin(a);
      const ty = Math.cos(a);
      const tangent = Math.atan2(ty, tx);
      const sizeScale = 1.0 - Math.abs(t - 0.45) * 0.35;
      const outerColor = i % 2 === 0 ? COLOR_GOLD_MID : COLOR_GOLD_BRIGHT;
      const innerColor = i % 2 === 0 ? COLOR_GOLD_DARK : COLOR_GOLD_MID;

      drawLaurelLeaf(commands, px, py, tangent + side * 0.58, 17 * sizeScale, 5.2 * sizeScale, outerColor);
      drawLaurelLeaf(commands, px, py, tangent - side * 0.48, 14 * sizeScale, 4.4 * sizeScale, innerColor);
    }
  }
}

function drawRoundedRect(
  commands: string[],
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const k = r * 0.5523;
  commands.push(
    `${fmt(x + r)} ${fmt(y)} m`,
    `${fmt(x + w - r)} ${fmt(y)} l`,
    `${fmt(x + w - r + k)} ${fmt(y)} ${fmt(x + w)} ${fmt(y + r - k)} ${fmt(x + w)} ${fmt(y + r)} c`,
    `${fmt(x + w)} ${fmt(y + h - r)} l`,
    `${fmt(x + w)} ${fmt(y + h - r + k)} ${fmt(x + w - r + k)} ${fmt(y + h)} ${fmt(x + w - r)} ${fmt(y + h)} c`,
    `${fmt(x + r)} ${fmt(y + h)} l`,
    `${fmt(x + r - k)} ${fmt(y + h)} ${fmt(x)} ${fmt(y + h - r + k)} ${fmt(x)} ${fmt(y + h - r)} c`,
    `${fmt(x)} ${fmt(y + r)} l`,
    `${fmt(x)} ${fmt(y + r - k)} ${fmt(x + r - k)} ${fmt(y)} ${fmt(x + r)} ${fmt(y)} c`,
    "h",
  );
}

function drawCalligraphicSignature(commands: string[], cx: number, baselineY: number): void {
  // Multi-stroke calligraphic ink flourish mimicking a real hand-signed pen signature
  commands.push("1 J 1 j", `${strokeColor(COLOR_NAVY)} 1.55 w`);
  // Primary sweeping loop
  commands.push(
    `${fmt(cx - 56)} ${fmt(baselineY + 8)} m`,
    `${fmt(cx - 46)} ${fmt(baselineY + 30)} ${fmt(cx - 32)} ${fmt(baselineY + 28)} ${fmt(cx - 36)} ${fmt(baselineY + 12)} c`,
    `${fmt(cx - 39)} ${fmt(baselineY + 1)} ${fmt(cx - 26)} ${fmt(baselineY + 18)} ${fmt(cx - 18)} ${fmt(baselineY + 16)} c`,
    `${fmt(cx - 12)} ${fmt(baselineY + 14)} ${fmt(cx - 14)} ${fmt(baselineY + 7)} ${fmt(cx - 8)} ${fmt(baselineY + 9)} c`,
    `${fmt(cx - 2)} ${fmt(baselineY + 11)} ${fmt(cx + 2)} ${fmt(baselineY + 23)} ${fmt(cx + 7)} ${fmt(baselineY + 22)} c`,
    `${fmt(cx + 10)} ${fmt(baselineY + 21)} ${fmt(cx + 5)} ${fmt(baselineY + 8)} ${fmt(cx + 14)} ${fmt(baselineY + 9)} c`,
    `${fmt(cx + 20)} ${fmt(baselineY + 10)} ${fmt(cx + 24)} ${fmt(baselineY + 17)} ${fmt(cx + 29)} ${fmt(baselineY + 12)} c`,
    `${fmt(cx + 34)} ${fmt(baselineY + 8)} ${fmt(cx + 42)} ${fmt(baselineY + 14)} ${fmt(cx + 52)} ${fmt(baselineY + 11)} c`,
    "S",
  );
  // Crisp cross-flourish underline stroke
  commands.push(`${strokeColor(COLOR_NAVY)} 1.1 w`);
  commands.push(
    `${fmt(cx - 60)} ${fmt(baselineY + 3)} m`,
    `${fmt(cx - 15)} ${fmt(baselineY + 8)} ${fmt(cx + 22)} ${fmt(baselineY + 6)} ${fmt(cx + 58)} ${fmt(baselineY + 4)} c`,
    "S",
  );
  // Subtle initial accent dot/flick
  commands.push(`${strokeColor(COLOR_NAVY)} 1.2 w`);
  commands.push(
    `${fmt(cx - 26)} ${fmt(baselineY + 22)} m`,
    `${fmt(cx - 10)} ${fmt(baselineY + 23)} l`,
    "S",
  );
}

function drawBottomRightRibbons(commands: string[]): void {
  // Clip strictly inside the outer certificate frame (18, 18, 806, 559)
  commands.push("q 18 18 806 559 re W n");
  commands.push("1 J 1 j");

  // Outer widest chevron ribbon
  commands.push(`${strokeColor(COLOR_TEAL_LIGHT)} 18 w`);
  commands.push(
    "646 8 m",
    "764 116 l",
    "782 132 798 130 812 114 c",
    "838 82 l",
    "S",
  );

  // Middle ribbon
  commands.push(`${strokeColor(COLOR_TEAL_BRIGHT)} 16 w`);
  commands.push(
    "686 8 m",
    "768 83 l",
    "784 98 800 96 814 81 c",
    "838 52 l",
    "S",
  );

  // Inner deepest teal ribbon
  commands.push(`${strokeColor(COLOR_TEAL)} 14 w`);
  commands.push(
    "726 8 m",
    "772 50 l",
    "788 64 803 62 818 46 c",
    "838 22 l",
    "S",
  );

  commands.push("Q");
}

function buildBodyParagraph(data: CourseCertificatePdfData): string[] {
  const outcomes = (data.learningOutcomes ?? [])
    .map((item) => normalizeUnicodeText(item))
    .filter(Boolean)
    .slice(0, 3);

  const summaryBits: string[] = [];
  if (data.totalLessons > 0) summaryBits.push(`${data.totalLessons} lessons`);
  if (data.totalQuizzes > 0) summaryBits.push(`${data.passedQuizzes} quiz${data.passedQuizzes === 1 ? "" : "zes"}`);
  if (data.totalAssignments > 0) {
    summaryBits.push(`${data.passedAssignments} required task${data.passedAssignments === 1 ? "" : "s"}`);
  }

  const line1 =
    outcomes.length > 0
      ? `with dedicated practice covering ${outcomes.join(", ")}, completing ${summaryBits.join(", ") || "all course modules"}.`
      : `with consistent dedication across ${summaryBits.join(", ") || "all course modules"}, mastering the core concepts and practical exercises.`;

  const line2 =
    "We found the learner hardworking, disciplined, and committed to personal growth, completing all required assessments on time.";

  return [...wrapLines(line1, 535, 11, false, 3), ...wrapLines(line2, 535, 11, false, 3)];
}

export function buildCourseCertificatePdf(data: CourseCertificatePdfData): ArrayBuffer {
  const commands: string[] = [];
  const tracker: FontUsageTracker = {
    usedGlyphIds: new Set<number>(),
    glyphToText: new Map<number, string>(),
  };

  const brandMark = getBrandMarkAsset();

  // Pure white certificate background + subtle modern thin frame
  commands.push(`${fillColor(COLOR_WHITE)} 0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT} re f`);
  commands.push(`${strokeColor(COLOR_FRAME)} 1.1 w 18 18 806 559 re S`);

  // Subtle corner inner accent line (very refined)
  commands.push(`${strokeColor([0.88, 0.91, 0.94])} 0.5 w 23 23 796 549 re S`);

  // 1. Top-Left Title Block
  const leftX = 58;
  const titleWidth = drawText(
    commands,
    leftX,
    486,
    "CERTIFICATE",
    { fontSize: 38, bold: true, color: COLOR_TEAL, align: "left" },
    tracker,
  );
  drawAwardMedal(commands, leftX + titleWidth + 32, 498);

  drawText(
    commands,
    leftX,
    434,
    "OF COMPLETION WITH EXCELLENCE",
    { fontSize: 17.5, bold: true, color: COLOR_TEAL, align: "left" },
    tracker,
  );

  // 2. Top-Right Golden Laurel Crest + Embedded Brand Mark + Year Pill
  const crestCx = 696;
  const crestCy = 446;
  drawLaurelWreath(commands, crestCx, crestCy, 50);

  if (brandMark) {
    commands.push(`q 58 0 0 58 ${fmt(crestCx - 29)} ${fmt(crestCy - 27)} cm /Im1 Do Q`);
  } else {
    drawText(
      commands,
      crestCx,
      crestCy - 7,
      "HL",
      { fontSize: 22, bold: true, color: COLOR_TEAL, align: "center" },
      tracker,
    );
  }

  // Gold rounded pill badge below wreath
  const pillW = 114;
  const pillH = 29;
  const pillX = crestCx - pillW / 2;
  const pillY = crestCy - 96;
  commands.push(fillColor(COLOR_GOLD_PALE));
  drawRoundedRect(commands, pillX, pillY + 2, pillW, pillH - 2, 6);
  commands.push("f");
  commands.push(fillColor(COLOR_GOLD_BRIGHT));
  drawRoundedRect(commands, pillX, pillY, pillW, pillH - 3, 6);
  commands.push("f");
  commands.push(`${strokeColor(COLOR_GOLD_DARK)} 0.9 w`);
  drawRoundedRect(commands, pillX, pillY, pillW, pillH, 6);
  commands.push("S");

  const yearLabel = data.issuedAt.toLocaleDateString("en-GB", {
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
  drawText(
    commands,
    crestCx,
    pillY + 9.5,
    `Batch ${yearLabel}`,
    { fontSize: 12.5, bold: true, color: COLOR_NAVY, align: "center" },
    tracker,
  );

  // 3. Recipient Block
  drawText(
    commands,
    leftX,
    384,
    "is awarded to",
    { fontSize: 12, bold: true, color: COLOR_NAVY, align: "left" },
    tracker,
  );
  drawText(
    commands,
    leftX,
    330,
    data.studentName || "Holy Life Learner",
    { fontSize: 31, bold: true, color: COLOR_NAVY, align: "left" },
    tracker,
  );

  // 4. Achievement Statement with Inline Bold Course Title
  const prefix = "for the successful completion of the";
  const courseName = normalizeUnicodeText(data.courseTitle || "Holy Life Wellness");
  const suffix = "Course";
  const statementY = 286;
  const prefixW = drawText(
    commands,
    leftX,
    statementY,
    prefix,
    { fontSize: 11.5, bold: false, color: COLOR_BODY, align: "left" },
    tracker,
  );
  const gapW = 4.5;
  const maxCourseInline = 540 - prefixW - gapW * 2;
  const courseInlineWidth = measureTextWidthPt(courseName, 11.5, true);
  if (courseInlineWidth <= maxCourseInline) {
    const cw = drawText(
      commands,
      leftX + prefixW + gapW,
      statementY,
      courseName,
      { fontSize: 11.5, bold: true, color: COLOR_NAVY, align: "left" },
      tracker,
    );
    drawText(
      commands,
      leftX + prefixW + gapW + cw + gapW,
      statementY,
      suffix,
      { fontSize: 11.5, bold: false, color: COLOR_BODY, align: "left" },
      tracker,
    );
  } else {
    drawText(
      commands,
      leftX,
      statementY - 17,
      `${courseName} ${suffix}`,
      { fontSize: 11.5, bold: true, color: COLOR_NAVY, align: "left" },
      tracker,
    );
  }

  // Body paragraph lines
  const bodyLines = buildBodyParagraph(data);
  let bodyY = courseInlineWidth <= maxCourseInline ? 256 : 242;
  for (const line of bodyLines) {
    drawText(
      commands,
      leftX,
      bodyY,
      line,
      { fontSize: 11, bold: false, color: COLOR_BODY, align: "left" },
      tracker,
    );
    bodyY -= 16;
  }

  // Closing bold encouragement line
  drawText(
    commands,
    leftX,
    Math.min(bodyY - 14, 174),
    "You did it, and we are proud of you!",
    { fontSize: 12, bold: true, color: COLOR_NAVY, align: "left" },
    tracker,
  );

  // 5. Bottom-Right Diagonal Curved Ribbons (Holy Life teal chevron motif)
  drawBottomRightRibbons(commands);

  // 6. Bottom-Left Brand Logo + Wordmark + Verification ID
  const logoY = 66;
  if (brandMark) {
    commands.push(`q 32 0 0 32 ${leftX} ${logoY} cm /Im1 Do Q`);
    drawText(
      commands,
      leftX + 40,
      logoY + 11,
      "Holy Life",
      { fontSize: 17, bold: true, color: COLOR_NAVY, align: "left" },
      tracker,
    );
  } else {
    drawText(
      commands,
      leftX,
      logoY + 11,
      "Holy Life Academy",
      { fontSize: 16, bold: true, color: COLOR_TEAL, align: "left" },
      tracker,
    );
  }

  const issuedLabel = data.issuedAt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
  drawText(
    commands,
    leftX,
    46,
    `Certificate ID: ${data.certificateCode}   |   Issued ${issuedLabel}`,
    { fontSize: 8.5, bold: false, color: COLOR_MUTED, align: "left" },
    tracker,
  );

  // 7. Bottom-Center Authentic Signature Block
  const sigCx = 468;
  const sigLineY = 88;
  drawCalligraphicSignature(commands, sigCx, sigLineY);
  commands.push(`${strokeColor(COLOR_FRAME)} 0.9 w ${sigCx - 76} ${sigLineY} m ${sigCx + 76} ${sigLineY} l S`);
  drawText(
    commands,
    sigCx,
    sigLineY - 17,
    data.instructorName || "Holy Life Academy",
    { fontSize: 13.5, bold: true, color: COLOR_NAVY, align: "center" },
    tracker,
  );
  drawText(
    commands,
    sigCx,
    sigLineY - 32,
    data.instructorTitle?.trim() || "Instructor, Holy Life Academy",
    { fontSize: 9.5, bold: false, color: COLOR_MUTED, align: "center" },
    tracker,
  );

  // Assemble PDF objects
  const hasBengaliFont = tracker.usedGlyphIds.size > 0;
  let nextObjId = 5;
  const bengaliFontObjId = hasBengaliFont ? nextObjId : 0;
  if (hasBengaliFont) nextObjId += 5; // 5,6,7,8,9

  const imageObjId = brandMark ? nextObjId : 0;
  const smaskObjId = brandMark ? nextObjId + 1 : 0;
  if (brandMark) nextObjId += 2;

  const pageObjId = nextObjId;
  const contentObjId = nextObjId + 1;

  const objects = new Map<number, Buffer>();
  const setTextObj = (id: number, body: string) => objects.set(id, Buffer.from(body, "ascii"));

  setTextObj(1, `<< /Type /Catalog /Pages 2 0 R >>`);
  setTextObj(2, `<< /Type /Pages /Kids [${pageObjId} 0 R] /Count 1 >>`);
  setTextObj(3, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`);
  setTextObj(4, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`);

  if (hasBengaliFont) {
    const meta = getBengaliFontMetadata();
    const widthsArray = buildUsedGlyphWidths(tracker.usedGlyphIds);
    const toUnicodeBody = buildToUnicodeCMap(tracker.glyphToText);

    setTextObj(
      bengaliFontObjId,
      `<< /Type /Font /Subtype /Type0 /BaseFont /${meta.fontName} /Encoding /Identity-H /DescendantFonts [${bengaliFontObjId + 1} 0 R] /ToUnicode ${bengaliFontObjId + 4} 0 R >>`,
    );
    setTextObj(
      bengaliFontObjId + 1,
      `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${meta.fontName} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${bengaliFontObjId + 2} 0 R /DW 600 /W ${widthsArray} /CIDToGIDMap /Identity >>`,
    );
    setTextObj(
      bengaliFontObjId + 2,
      `<< /Type /FontDescriptor /FontName /${meta.fontName} /Flags 4 /FontBBox [${meta.bbox1000.join(" ")}] /ItalicAngle 0 /Ascent ${meta.ascent1000} /Descent ${meta.descent1000} /CapHeight ${meta.capHeight1000} /StemV 80 /FontFile2 ${bengaliFontObjId + 3} 0 R >>`,
    );
    objects.set(
      bengaliFontObjId + 3,
      Buffer.concat([
        Buffer.from(
          `<< /Length ${meta.compressedFont.byteLength} /Length1 ${meta.uncompressedLength} /Filter /FlateDecode >>\nstream\n`,
          "ascii",
        ),
        meta.compressedFont,
        Buffer.from("\nendstream", "ascii"),
      ]),
    );
    const toUnicodeBytes = Buffer.from(toUnicodeBody, "ascii");
    setTextObj(
      bengaliFontObjId + 4,
      `<< /Length ${toUnicodeBytes.byteLength} >>\nstream\n${toUnicodeBody}\nendstream`,
    );
  }

  if (brandMark) {
    objects.set(
      imageObjId,
      Buffer.concat([
        Buffer.from(
          `<< /Type /XObject /Subtype /Image /Width ${brandMark.width} /Height ${brandMark.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /SMask ${smaskObjId} 0 R /Filter /FlateDecode /Length ${brandMark.rgbCompressed.byteLength} >>\nstream\n`,
          "ascii",
        ),
        brandMark.rgbCompressed,
        Buffer.from("\nendstream", "ascii"),
      ]),
    );
    objects.set(
      smaskObjId,
      Buffer.concat([
        Buffer.from(
          `<< /Type /XObject /Subtype /Image /Width ${brandMark.width} /Height ${brandMark.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${brandMark.alphaCompressed.byteLength} >>\nstream\n`,
          "ascii",
        ),
        brandMark.alphaCompressed,
        Buffer.from("\nendstream", "ascii"),
      ]),
    );
  }

  const fontResourceDict = hasBengaliFont
    ? `<< /F1 3 0 R /F2 4 0 R /F3 ${bengaliFontObjId} 0 R >>`
    : `<< /F1 3 0 R /F2 4 0 R >>`;
  const xObjectDict = brandMark ? ` /XObject << /Im1 ${imageObjId} 0 R >>` : "";

  const streamBytes = Buffer.from(commands.join("\n"), "utf8");
  setTextObj(
    pageObjId,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font ${fontResourceDict}${xObjectDict} >> /Contents ${contentObjId} 0 R >>`,
  );
  objects.set(
    contentObjId,
    Buffer.concat([
      Buffer.from(`<< /Length ${streamBytes.byteLength} >>\nstream\n`, "ascii"),
      streamBytes,
      Buffer.from("\nendstream", "ascii"),
    ]),
  );

  const chunks: Buffer[] = [Buffer.from("%PDF-1.4\n%HLC\n", "ascii")];
  let byteCursor = chunks[0].byteLength;
  const offsets: number[] = [0];

  for (let id = 1; id <= contentObjId; id += 1) {
    offsets[id] = byteCursor;
    const prefix = Buffer.from(`${id} 0 obj\n`, "ascii");
    const body = objects.get(id) ?? Buffer.from("<<>>", "ascii");
    const suffix = Buffer.from("\nendobj\n", "ascii");
    chunks.push(prefix, body, suffix);
    byteCursor += prefix.byteLength + body.byteLength + suffix.byteLength;
  }

  const xrefOffset = byteCursor;
  const xrefLines = [`xref`, `0 ${contentObjId + 1}`, `0000000000 65535 f `];
  for (let id = 1; id <= contentObjId; id += 1) {
    xrefLines.push(`${String(offsets[id]).padStart(10, "0")} 00000 n `);
  }
  xrefLines.push(
    `trailer`,
    `<< /Size ${contentObjId + 1} /Root 1 0 R >>`,
    `startxref`,
    `${xrefOffset}`,
    `%%EOF`,
    ``,
  );
  chunks.push(Buffer.from(xrefLines.join("\n"), "ascii"));

  const finalBuffer = Buffer.concat(chunks);
  return finalBuffer.buffer.slice(finalBuffer.byteOffset, finalBuffer.byteOffset + finalBuffer.byteLength);
}
