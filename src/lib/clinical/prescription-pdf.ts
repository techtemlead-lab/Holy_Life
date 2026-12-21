import fs from "node:fs";
import path from "node:path";
import { deflateSync, inflateSync } from "node:zlib";
import { formatDisplayTime } from "@/lib/appointments/time";
import {
  buildToUnicodeCMap,
  buildUsedGlyphWidths,
  getBengaliFontMetadata,
  shapeBengaliRun,
} from "@/lib/clinical/bengali-pdf-font";

type PrescriptionPdfItem = {
  medicineName: string;
  genericName: string | null;
  strength: string | null;
  dose: string;
  route: string | null;
  frequency: string;
  duration: string;
  quantity: string | null;
  instructions: string | null;
};

export type PrescriptionPdfData = {
  code: string;
  version: number;
  status: string;
  diagnosis: string | null;
  notes?: string | null;
  advice: string | null;
  lifestyleAdvice: string | null;
  dietAdvice: string | null;
  exerciseAdvice: string | null;
  investigationAdvice: string | null;
  followUpDate: Date | null;
  signedAt: Date | null;
  patient: {
    name: string;
    patientCode: string;
    phone: string;
    gender?: string | null;
    dateOfBirth?: Date | null;
    bloodGroup?: string | null;
    allergies?: string | null;
    address?: string | null;
  };
  doctor: {
    code?: string | null;
    name: string;
    nameBn?: string | null;
    designation?: string | null;
    designationBn?: string | null;
    specialization: string;
    specializationBn?: string | null;
    qualifications?: string | null;
    qualificationsBn?: string | null;
    roomLabel?: string | null;
    roomLabelBn?: string | null;
    location?: string | null;
    locationBn?: string | null;
    phone?: string | null;
    department?: { name: string } | null;
    schedules?: Array<{ startTime: string; endTime: string }> | null;
  };
  appointment: {
    code: string;
    appointmentDate: Date;
    serviceType?: string;
    clinicalEncounter?: { symptoms?: string | null; clinicalNotes?: string | null } | null;
  };
  items: PrescriptionPdfItem[];
  signedBy?: { name: string } | null;
};

// A4 Portrait (595 x 842 pt) — authentic Bangladeshi doctor prescription pad geometry
const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const PAD_LEFT = 32;
const PAD_RIGHT = 563;
const PAD_INNER_WIDTH = PAD_RIGHT - PAD_LEFT; // 531 pt

const DIVIDER_X = 200;
const LEFT_COL_X = 34;
const LEFT_COL_WIDTH = DIVIDER_X - LEFT_COL_X - 10; // 156 pt
const RIGHT_COL_X = 214;
const RIGHT_COL_WIDTH = PAD_RIGHT - RIGHT_COL_X; // 349 pt

const BODY_BOTTOM_Y = 76;
const FINAL_PAGE_RESERVE_BOTTOM_Y = 156; // Leaves room for Signature + 2 reminder lines above footer rule

type TextSegment = { kind: "ascii" | "unicode"; text: string };
type RgbColor = readonly [number, number, number];
type FontFamily = "sans" | "serif";

// Authentic Holy Life pad green (#14593c) & crisp ink tones
const COLOR_PAD_GREEN: RgbColor = [0.078, 0.349, 0.235];
const COLOR_DARK: RgbColor = [0.09, 0.118, 0.11];
const COLOR_MUTED: RgbColor = [0.39, 0.44, 0.42];
const COLOR_RED: RgbColor = [0.69, 0.11, 0.11];

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

type FontUsageTracker = {
  usedGlyphIds: Set<number>;
  glyphToText: Map<number, string>;
};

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
    .replace(/\u2022/g, "-")
    .replace(/\u00B7/g, " - ")
    .replace(/\u2082/g, "2")
    .replace(/\u00A0/g, " ")
    .replace(/\t/g, " ")
    .replace(/[\x00-\x09\x0B-\x1F\x7F]/g, " ");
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

function estimateAsciiWidthPt(
  text: string,
  fontSize: number,
  bold: boolean,
  family: FontFamily = "sans",
): number {
  let units = 0;
  const serifFactor = family === "serif" ? 0.96 : 1;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === " ") units += 0.28;
    else if ("ilIj|.,:;!'`".includes(ch)) units += 0.28;
    else if ("ftr()[]{}-/\\".includes(ch)) units += 0.36;
    else if ("MW@#%&".includes(ch)) units += 0.84;
    else if (ch >= "A" && ch <= "Z") units += bold ? 0.71 : 0.66;
    else units += bold ? 0.56 : 0.52;
  }
  return units * fontSize * serifFactor;
}

function measureTextWidthPt(
  text: string,
  fontSize: number,
  bold: boolean,
  family: FontFamily = "sans",
): number {
  let width = 0;
  for (const seg of segmentLine(text)) {
    if (seg.kind === "ascii") {
      width += estimateAsciiWidthPt(seg.text, fontSize, bold, family);
    } else {
      width += shapeBengaliRun(seg.text).width1000 * (fontSize / 1000);
    }
  }
  return width;
}

function wrapTextToWidth(
  value: string | null | undefined,
  maxWidthPt: number,
  fontSize: number,
  bold = false,
): string[] {
  const normalized = normalizeUnicodeText(value ?? "").trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.replace(/ +/g, " ").trim();
    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1] !== "") {
        lines.push("");
      }
      continue;
    }

    const words = trimmed.split(" ");
    let current = "";
    for (const word of words) {
      if (!current) {
        current = word;
        continue;
      }
      const candidate = `${current} ${word}`;
      if (measureTextWidthPt(candidate, fontSize, bold) <= maxWidthPt) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }

  while (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

function drawTextLine(
  commands: string[],
  x: number,
  y: number,
  text: string,
  options: { fontSize?: number; bold?: boolean; color?: RgbColor; family?: FontFamily },
  tracker: FontUsageTracker,
): number {
  const fontSize = options.fontSize ?? 9.5;
  const bold = options.bold ?? false;
  const family = options.family ?? "sans";
  const [r, g, b] = options.color ?? COLOR_DARK;
  const segments = segmentLine(text);
  if (!segments.length) return x;

  commands.push(`${r} ${g} ${b} rg`);
  let curX = x;

  for (const seg of segments) {
    if (seg.kind === "ascii") {
      const fontKey = family === "serif" ? "F4" : bold ? "F2" : "F1";
      commands.push(
        `BT /${fontKey} ${fontSize} Tf 1 0 0 1 ${curX.toFixed(2)} ${y.toFixed(2)} Tm (${pdfAsciiEscape(seg.text)}) Tj ET`,
      );
      curX += estimateAsciiWidthPt(seg.text, fontSize, bold, family);
    } else {
      const shaped = shapeBengaliRun(seg.text);
      const scale = fontSize / 1000;
      const startSegX = curX;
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
        // Subtle synthetic bold for Bangla headings so they match the crisp pad typography
        if (bold) {
          commands.push(`1 0 0 1 ${(gx + 0.28).toFixed(2)} ${gy.toFixed(2)} Tm <${hexGid}> Tj`);
        }
        curX += glyph.xAdvance * scale;
      }
      commands.push("ET");
      if (bold) {
        curX = startSegX + shaped.width1000 * scale + 0.28;
      }
    }
  }
  return curX;
}

function drawRightAlignedTextLine(
  commands: string[],
  rightEdgeX: number,
  y: number,
  text: string,
  options: { fontSize?: number; bold?: boolean; color?: RgbColor; family?: FontFamily },
  tracker: FontUsageTracker,
): void {
  const fontSize = options.fontSize ?? 9.5;
  const bold = options.bold ?? false;
  const family = options.family ?? "sans";
  const width = measureTextWidthPt(text, fontSize, bold, family);
  drawTextLine(commands, rightEdgeX - width, y, text, options, tracker);
}

function drawCenteredTextLine(
  commands: string[],
  centerX: number,
  y: number,
  text: string,
  options: { fontSize?: number; bold?: boolean; color?: RgbColor; family?: FontFamily },
  tracker: FontUsageTracker,
): void {
  const fontSize = options.fontSize ?? 9.5;
  const bold = options.bold ?? false;
  const family = options.family ?? "sans";
  const width = measureTextWidthPt(text, fontSize, bold, family);
  drawTextLine(commands, centerX - width / 2, y, text, options, tracker);
}

function drawRoundedRectStroke(
  commands: string[],
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  color: RgbColor,
  lineWidth = 1,
): void {
  const r = Math.min(radius, w / 2, h / 2);
  const k = 0.55228475 * r;
  const [cr, cg, cb] = color;
  commands.push(`${cr} ${cg} ${cb} RG ${lineWidth.toFixed(2)} w`);
  commands.push(
    [
      `${(x + r).toFixed(2)} ${y.toFixed(2)} m`,
      `${(x + w - r).toFixed(2)} ${y.toFixed(2)} l`,
      `${(x + w - r + k).toFixed(2)} ${y.toFixed(2)} ${(x + w).toFixed(2)} ${(y + r - k).toFixed(2)} ${(x + w).toFixed(2)} ${(y + r).toFixed(2)} c`,
      `${(x + w).toFixed(2)} ${(y + h - r).toFixed(2)} l`,
      `${(x + w).toFixed(2)} ${(y + h - r + k).toFixed(2)} ${(x + w - r + k).toFixed(2)} ${(y + h).toFixed(2)} ${(x + w - r).toFixed(2)} ${(y + h).toFixed(2)} c`,
      `${(x + r).toFixed(2)} ${(y + h).toFixed(2)} l`,
      `${(x + r - k).toFixed(2)} ${(y + h).toFixed(2)} ${x.toFixed(2)} ${(y + h - r + k).toFixed(2)} ${x.toFixed(2)} ${(y + h - r).toFixed(2)} c`,
      `${x.toFixed(2)} ${(y + r).toFixed(2)} l`,
      `${x.toFixed(2)} ${(y + r - k).toFixed(2)} ${(x + r - k).toFixed(2)} ${y.toFixed(2)} ${(x + r).toFixed(2)} ${y.toFixed(2)} c`,
      "S",
    ].join(" "),
  );
}

function drawSolidLine(
  commands: string[],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: RgbColor,
  lineWidth = 1.2,
): void {
  const [cr, cg, cb] = color;
  commands.push(`${cr} ${cg} ${cb} RG ${lineWidth.toFixed(2)} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
}

function drawDashedLine(
  commands: string[],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: RgbColor,
  lineWidth = 0.8,
): void {
  const [cr, cg, cb] = color;
  commands.push(`q [3 2] 0 d ${cr} ${cg} ${cb} RG ${lineWidth.toFixed(2)} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`);
}

function drawBulletDot(commands: string[], x: number, y: number, color: RgbColor = COLOR_DARK): void {
  const [cr, cg, cb] = color;
  // Small crisp square dot (reliable across all PDF viewers without needing glyph bullets)
  commands.push(`${cr} ${cg} ${cb} rg ${x.toFixed(2)} ${(y + 1.8).toFixed(2)} 2.2 2.2 re f`);
}

function toBanglaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);
}

function formatMedicineStrength(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) return `${trimmed}mg`;
  return trimmed;
}

function formatSlashDateDhaka(value: Date | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function computeAgeLabel(dateOfBirth: Date | null | undefined): string | null {
  if (!dateOfBirth) return null;
  const birth = new Date(dateOfBirth);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0) return null;
  return months > 0 && years < 12 ? `${years} Y ${months} M` : `${years} Y`;
}

function computeFollowUpDaysFromToday(followUpDate: Date | null | undefined): number | null {
  if (!followUpDate) return null;
  const target = new Date(followUpDate);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const dhakaNow = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Dhaka" }));
  const startToday = new Date(dhakaNow.getFullYear(), dhakaNow.getMonth(), dhakaNow.getDate());
  const targetStart = new Date(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  const diff = Math.round((targetStart.getTime() - startToday.getTime()) / (1000 * 60 * 60 * 24));
  return diff >= 0 ? diff : null;
}

function formatVisitingHours(
  schedules: Array<{ startTime: string; endTime: string }> | null | undefined,
): string {
  if (!schedules || schedules.length === 0) return "বিকাল ৩টা - রাত ৯টা";
  const earliest = schedules[0]?.startTime;
  const latest = schedules.reduce(
    (max, item) => (item.endTime > max ? item.endTime : max),
    schedules[0]?.endTime ?? "",
  );
  if (!earliest || !latest) return "বিকাল ৩টা - রাত ৯টা";
  try {
    return `${formatDisplayTime(earliest)} - ${formatDisplayTime(latest)}`;
  } catch {
    return `${earliest} - ${latest}`;
  }
}

function splitCleanLines(value: string | null | undefined): string[] {
  if (!value?.trim()) return [];
  return value
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•\-\*]\s*/, "").trim())
    .filter(Boolean);
}

function parseExaminationLines(
  notes: string | null | undefined,
  encounterNotes: string | null | undefined,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const source of [notes, encounterNotes]) {
    if (!source?.trim()) continue;
    for (const rawLine of source.split(/\r?\n/)) {
      const cleaned = rawLine
        .replace(/^O\/E:\s*/i, "")
        .replace(/·/g, " - ")
        .trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out;
}

function buildBanglaDoctorName(doctor: PrescriptionPdfData["doctor"]): string {
  if (doctor.nameBn?.trim()) return doctor.nameBn.trim();
  return doctor.name.trim();
}

function buildBanglaHeaderLines(doctor: PrescriptionPdfData["doctor"]): string[] {
  return [
    doctor.qualificationsBn || doctor.qualifications || "এমবিবিএস, বিসিএস (স্বাস্থ্য)",
    doctor.specializationBn || doctor.specialization || "কনসালটেন্ট ও বিশেষজ্ঞ চিকিৎসক",
    doctor.designationBn || doctor.designation || "",
    doctor.locationBn || doctor.location || "হলি লাইফ ইন্টিগ্রেটেড ওয়েলনেস ও হেলথকেয়ার",
  ]
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildEnglishHeaderLines(doctor: PrescriptionPdfData["doctor"]): string[] {
  return [
    doctor.qualifications || "MBBS, Lifestyle & Preventive Medicine",
    doctor.specialization || "Holy Life Consultant",
    doctor.location ||
      (doctor.roomLabel ? `Holy Life Clinic - ${doctor.roomLabel}` : "Holy Life Integrated Wellness & Healthcare"),
    doctor.code ? `Reg- No: ${doctor.code}` : "",
  ]
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildChamberParts(doctor: PrescriptionPdfData["doctor"]): {
  location: string;
  room: string | null;
  phone: string | null;
} {
  return {
    location:
      doctor.locationBn?.trim() ||
      doctor.location?.trim() ||
      "হলি লাইফ ইন্টিগ্রেটেড ওয়েলনেস ও হেলথকেয়ার",
    room: doctor.roomLabelBn?.trim() || doctor.roomLabel?.trim() || null,
    phone: doctor.phone?.trim() || null,
  };
}

function truncateToWidth(
  value: string,
  maxWidthPt: number,
  fontSize: number,
  bold = false,
): string {
  const clean = normalizeUnicodeText(value).replace(/\s+/g, " ").trim();
  if (!clean) return "-";
  if (measureTextWidthPt(clean, fontSize, bold) <= maxWidthPt) return clean;
  let out = clean;
  while (out.length > 2 && measureTextWidthPt(`${out}...`, fontSize, bold) > maxWidthPt) {
    out = out.slice(0, -1).trimEnd();
  }
  return `${out}...`;
}

function drawPadHeader(
  commands: string[],
  prescription: PrescriptionPdfData,
  tracker: FontUsageTracker,
  hasBrandMark: boolean,
  pageIndex: number,
): number {
  if (pageIndex > 0) {
    // Clean continuation header matching pad styling
    drawTextLine(
      commands,
      PAD_LEFT,
      804,
      "HOLY LIFE",
      { fontSize: 10.5, bold: true, color: COLOR_PAD_GREEN },
      tracker,
    );
    drawTextLine(
      commands,
      104,
      804,
      `${prescription.code} (v${prescription.version}) - ${prescription.patient.name} | Page ${pageIndex + 1}`,
      { fontSize: 8.5, color: COLOR_MUTED },
      tracker,
    );
    drawSolidLine(commands, PAD_LEFT, 792, PAD_RIGHT, 792, COLOR_PAD_GREEN, 1.3);
    return 792;
  }

  // 3-Column Bilingual Clinic Letterhead
  const headerTopY = 804;
  const leftMaxW = 205;
  const rightX = 348;
  const rightMaxW = PAD_RIGHT - rightX; // 215 pt

  // Left: Bangla doctor name + lines
  const bnName = buildBanglaDoctorName(prescription.doctor);
  let leftY = headerTopY;
  for (const line of wrapTextToWidth(bnName, leftMaxW, 13, true)) {
    drawTextLine(commands, PAD_LEFT, leftY, line, { fontSize: 13, bold: true, color: COLOR_PAD_GREEN }, tracker);
    leftY -= 15.5;
  }
  leftY -= 1;
  for (const metaLine of buildBanglaHeaderLines(prescription.doctor)) {
    for (const wrapped of wrapTextToWidth(metaLine, leftMaxW, 8.2, false)) {
      drawTextLine(commands, PAD_LEFT, leftY, wrapped, { fontSize: 8.2, color: COLOR_PAD_GREEN }, tracker);
      leftY -= 11.2;
    }
  }

  // Center: Holy Life rounded emblem box (62 x 62 pt)
  const boxW = 62;
  const boxH = 62;
  const boxX = (PAGE_WIDTH - boxW) / 2; // 266.5
  const boxY = 749;
  drawRoundedRectStroke(commands, boxX, boxY, boxW, boxH, 6, COLOR_PAD_GREEN, 1.0);
  if (hasBrandMark) {
    const imgSize = 38;
    const imgX = boxX + (boxW - imgSize) / 2;
    const imgY = boxY + 19;
    commands.push(`q ${imgSize} 0 0 ${imgSize} ${imgX.toFixed(2)} ${imgY.toFixed(2)} cm /Im1 Do Q`);
  } else {
    drawCenteredTextLine(
      commands,
      boxX + boxW / 2,
      boxY + 31,
      "HL",
      { fontSize: 19, bold: true, color: COLOR_PAD_GREEN },
      tracker,
    );
  }
  drawCenteredTextLine(
    commands,
    boxX + boxW / 2,
    boxY + 8,
    "HOLY LIFE",
    { fontSize: 6.8, bold: true, color: COLOR_PAD_GREEN },
    tracker,
  );

  // Right: Uppercase English doctor name + lines
  const enName = prescription.doctor.name.toUpperCase();
  let rightY = headerTopY;
  for (const line of wrapTextToWidth(enName, rightMaxW, 12, true)) {
    drawTextLine(commands, rightX, rightY, line, { fontSize: 12, bold: true, color: COLOR_PAD_GREEN }, tracker);
    rightY -= 14.5;
  }
  rightY -= 1;
  for (const metaLine of buildEnglishHeaderLines(prescription.doctor)) {
    for (const wrapped of wrapTextToWidth(metaLine, rightMaxW, 8.2, false)) {
      drawTextLine(commands, rightX, rightY, wrapped, { fontSize: 8.2, color: COLOR_PAD_GREEN }, tracker);
      rightY -= 11.2;
    }
  }

  const ruleTopY = Math.min(leftY, rightY, boxY - 4) - 2;
  drawSolidLine(commands, PAD_LEFT, ruleTopY, PAD_RIGHT, ruleTopY, COLOR_PAD_GREEN, 1.3);

  // Single-row horizontal Patient Info Strip
  const stripHeight = 25;
  const stripTextY = ruleTopY - 16.5;
  const drawStripField = (
    x: number,
    label: string,
    value: string,
    maxTotalWidth: number,
  ) => {
    const endX = drawTextLine(
      commands,
      x,
      stripTextY,
      `${label} `,
      { fontSize: 8.5, bold: true, color: COLOR_PAD_GREEN },
      tracker,
    );
    const remainingW = Math.max(24, maxTotalWidth - (endX - x));
    drawTextLine(
      commands,
      endX,
      stripTextY,
      truncateToWidth(value, remainingW, 8.8, true),
      { fontSize: 8.8, bold: true, color: COLOR_DARK },
      tracker,
    );
  };

  const ageLabel = computeAgeLabel(prescription.patient.dateOfBirth) ?? "-";
  const visitDateStr = formatSlashDateDhaka(prescription.appointment.appointmentDate) || "-";
  const addressVal = prescription.patient.address?.trim() || "-";

  // Right-aligned date first so left columns know their exact safe space
  const dateLabelW = measureTextWidthPt("তারিখঃ ", 8.5, true);
  const dateValW = measureTextWidthPt(visitDateStr, 8.8, true);
  const dateX = PAD_RIGHT - (dateLabelW + dateValW);
  const dateEndX = drawTextLine(
    commands,
    dateX,
    stripTextY,
    "তারিখঃ ",
    { fontSize: 8.5, bold: true, color: COLOR_PAD_GREEN },
    tracker,
  );
  drawTextLine(
    commands,
    dateEndX,
    stripTextY,
    visitDateStr,
    { fontSize: 8.8, bold: true, color: COLOR_DARK },
    tracker,
  );

  drawStripField(PAD_LEFT, "নামঃ", prescription.patient.name, 158);
  drawStripField(196, "ID:", prescription.patient.patientCode, 102);
  drawStripField(304, "ঠিকানাঃ", addressVal, 110);
  drawStripField(420, "বয়সঃ", ageLabel, Math.max(46, dateX - 426));

  const bodyTopY = ruleTopY - stripHeight;
  drawSolidLine(commands, PAD_LEFT, bodyTopY, PAD_RIGHT, bodyTopY, COLOR_PAD_GREEN, 1.3);

  return bodyTopY;
}

function drawPadFooter(
  commands: string[],
  prescription: PrescriptionPdfData,
  tracker: FontUsageTracker,
  pageNumber: number,
  totalPages: number,
): void {
  drawSolidLine(commands, PAD_LEFT, BODY_BOTTOM_Y, PAD_RIGHT, BODY_BOTTOM_Y, COLOR_PAD_GREEN, 1.3);

  const chamber = buildChamberParts(prescription.doctor);
  let leftY = 60;
  const chamberLabelEnd = drawTextLine(
    commands,
    PAD_LEFT,
    leftY,
    "চেম্বারঃ ",
    { fontSize: 8.2, bold: true, color: COLOR_PAD_GREEN },
    tracker,
  );
  drawTextLine(
    commands,
    chamberLabelEnd,
    leftY,
    truncateToWidth(chamber.location, 280, 8.2, false),
    { fontSize: 8.2, color: COLOR_DARK },
    tracker,
  );
  leftY -= 12.5;

  if (chamber.room) {
    drawTextLine(
      commands,
      PAD_LEFT,
      leftY,
      truncateToWidth(`রুমঃ ${chamber.room}`, 320, 8.2, false),
      { fontSize: 8.2, color: COLOR_DARK },
      tracker,
    );
    leftY -= 12.5;
  }

  if (chamber.phone) {
    const serialLabelEnd = drawTextLine(
      commands,
      PAD_LEFT,
      leftY,
      "সিরিয়ালের জন্যঃ ",
      { fontSize: 8.2, bold: true, color: COLOR_PAD_GREEN },
      tracker,
    );
    drawTextLine(
      commands,
      serialLabelEnd,
      leftY,
      chamber.phone,
      { fontSize: 8.2, color: COLOR_DARK },
      tracker,
    );
  }

  // Right: Visiting hours
  drawRightAlignedTextLine(
    commands,
    PAD_RIGHT,
    60,
    "রোগী দেখার সময়ঃ",
    { fontSize: 8.2, bold: true, color: COLOR_PAD_GREEN },
    tracker,
  );
  drawRightAlignedTextLine(
    commands,
    PAD_RIGHT,
    47.5,
    formatVisitingHours(prescription.doctor.schedules),
    { fontSize: 8.2, color: COLOR_DARK },
    tracker,
  );

  if (totalPages > 1) {
    drawRightAlignedTextLine(
      commands,
      PAD_RIGHT,
      30,
      `Page ${pageNumber} of ${totalPages}`,
      { fontSize: 7.4, color: COLOR_MUTED },
      tracker,
    );
  }
}

function drawSignatureAndReminders(
  commands: string[],
  prescription: PrescriptionPdfData,
  tracker: FontUsageTracker,
): void {
  const sigCenterX = 486;
  drawDashedLine(commands, 412, 134, PAD_RIGHT - 3, 134, COLOR_MUTED, 0.75);
  drawCenteredTextLine(
    commands,
    sigCenterX,
    122,
    "Signature",
    { fontSize: 8.5, bold: true, color: COLOR_DARK },
    tracker,
  );
  drawCenteredTextLine(
    commands,
    sigCenterX,
    111,
    prescription.signedBy?.name ?? prescription.doctor.name,
    { fontSize: 8, color: COLOR_MUTED },
    tracker,
  );

  if (prescription.status !== "SIGNED") {
    drawCenteredTextLine(
      commands,
      sigCenterX,
      100.5,
      prescription.status === "VOIDED" ? "(Voided version)" : "(Draft - Unsigned)",
      { fontSize: 7.2, bold: true, color: prescription.status === "VOIDED" ? COLOR_RED : COLOR_MUTED },
      tracker,
    );
  }

  const followUpDays = computeFollowUpDaysFromToday(prescription.followUpDate);
  const followUpSlash = formatSlashDateDhaka(prescription.followUpDate);
  const reminder1 =
    followUpDays !== null && followUpSlash
      ? `${toBanglaDigits(followUpDays)} দিন (${followUpSlash}) পরে আসবেন।`
      : followUpSlash
        ? `${followUpSlash} তারিখে আসবেন।`
        : ".................. দিন/সপ্তাহ/মাস পরে আসবেন।";

  drawBulletDot(commands, RIGHT_COL_X, 96, COLOR_DARK);
  drawTextLine(commands, RIGHT_COL_X + 7, 95, reminder1, { fontSize: 7.9, color: COLOR_DARK }, tracker);

  drawBulletDot(commands, RIGHT_COL_X, 85, COLOR_DARK);
  drawTextLine(
    commands,
    RIGHT_COL_X + 7,
    84,
    "পরবর্তী সাক্ষাতের সময় প্রেসক্রিপশনসহ যাবতীয় পরীক্ষার কাগজ সঙ্গে আনবেন।",
    { fontSize: 7.9, color: COLOR_DARK },
    tracker,
  );
}

type LeftItem = {
  kind: "heading" | "bullet" | "empty" | "spacer";
  text?: string;
  stepAfter: number;
};

type RightItem =
  | { kind: "rx-symbol"; stepAfter: number }
  | { kind: "med-title"; index: number; title: string; generic: string | null; stepAfter: number }
  | { kind: "med-schedule"; frequency: string; instructions: string; duration: string; stepAfter: number }
  | { kind: "med-note"; text: string; stepAfter: number }
  | { kind: "heading"; text: string; stepAfter: number }
  | { kind: "advice-line"; text: string; stepAfter: number }
  | { kind: "sub-advice"; label: string; text: string; stepAfter: number }
  | { kind: "followup"; text: string; stepAfter: number }
  | { kind: "muted"; text: string; stepAfter: number }
  | { kind: "spacer"; stepAfter: number };

function pushLeftSection(items: LeftItem[], heading: string, lines: string[]): void {
  items.push({ kind: "heading", text: heading, stepAfter: 13.5 });
  if (lines.length === 0) {
    items.push({ kind: "empty", text: "-", stepAfter: 12 });
  } else {
    for (const rawLine of lines) {
      const wrapped = wrapTextToWidth(rawLine, LEFT_COL_WIDTH - 9, 8.6, false);
      wrapped.forEach((seg, idx) => {
        items.push({
          kind: idx === 0 ? "bullet" : "empty",
          text: seg,
          stepAfter: 12,
        });
      });
    }
  }
  items.push({ kind: "spacer", stepAfter: 9 });
}

function buildLeftColumnItems(prescription: PrescriptionPdfData): LeftItem[] {
  const items: LeftItem[] = [];
  const complaintLines = splitCleanLines(prescription.appointment.clinicalEncounter?.symptoms);
  const examLines = parseExaminationLines(
    prescription.notes,
    prescription.appointment.clinicalEncounter?.clinicalNotes,
  );
  const diagnosisLines = splitCleanLines(prescription.diagnosis);
  const investigationLines = splitCleanLines(prescription.investigationAdvice);

  pushLeftSection(items, "Chief Complaint", complaintLines);
  pushLeftSection(items, "On Examinations", examLines);
  pushLeftSection(items, "Diagnosis", diagnosisLines);
  pushLeftSection(items, "Investigation", investigationLines);
  return items;
}

function buildRightColumnItems(prescription: PrescriptionPdfData): RightItem[] {
  const items: RightItem[] = [{ kind: "rx-symbol", stepAfter: 23 }];

  if (prescription.items.length === 0) {
    items.push({ kind: "muted", text: "No medicines recorded.", stepAfter: 16 });
  } else {
    prescription.items.forEach((item, index) => {
      const formattedStrength = formatMedicineStrength(item.strength);
      const nameParts = [item.medicineName.trim(), formattedStrength].filter(Boolean).join(" ");
      const titleLines = wrapTextToWidth(nameParts, RIGHT_COL_WIDTH - 18, 9.8, true);
      titleLines.forEach((line, lineIdx) => {
        items.push({
          kind: "med-title",
          index: lineIdx === 0 ? index + 1 : 0,
          title: line,
          generic:
            lineIdx === titleLines.length - 1 && item.genericName?.trim()
              ? `(${item.genericName.trim()})`
              : null,
          stepAfter: 14,
        });
      });

      const freq = item.frequency?.trim() || item.dose?.trim() || "-";
      const instr = item.instructions?.trim() || "-";
      const dur = item.duration?.trim() || "-";
      items.push({
        kind: "med-schedule",
        frequency: freq,
        instructions: instr,
        duration: dur,
        stepAfter: 15,
      });

      if (item.dose?.trim() && item.route?.trim() && !/^[০-৯\d\s+]+(?:টি)?$/.test(item.frequency?.trim() ?? "")) {
        items.push({
          kind: "med-note",
          text: `${item.dose.trim()} | ${item.route.trim()}${item.quantity ? ` | Qty ${item.quantity}` : ""}`,
          stepAfter: 12,
        });
      }

      items.push({ kind: "spacer", stepAfter: 5 });
    });
  }

  // General advice / উপদেশঃ
  items.push({ kind: "spacer", stepAfter: 6 });
  items.push({ kind: "heading", text: "উপদেশঃ", stepAfter: 14 });
  const adviceLines = splitCleanLines(prescription.advice);
  if (adviceLines.length === 0) {
    items.push({ kind: "muted", text: "-", stepAfter: 13 });
  } else {
    adviceLines.forEach((rawLine, idx) => {
      const stripped = rawLine.replace(/^\d+[\.)]\s*/, "").trim();
      const wrapped = wrapTextToWidth(`${idx + 1}. ${stripped}`, RIGHT_COL_WIDTH - 8, 8.8, false);
      wrapped.forEach((line) => {
        items.push({ kind: "advice-line", text: line, stepAfter: 12.8 });
      });
    });
  }

  // Structured clinical sub-advice (ONLY rendered when non-empty — no blank "-" clutter)
  const subAdvices: Array<{ label: string; value: string | null | undefined }> = [
    { label: "Lifestyle advice:", value: prescription.lifestyleAdvice },
    { label: "Diet advice:", value: prescription.dietAdvice },
    { label: "Exercise advice:", value: prescription.exerciseAdvice },
  ];
  const populatedSub = subAdvices.filter((entry) => entry.value?.trim());
  if (populatedSub.length > 0) {
    items.push({ kind: "spacer", stepAfter: 6 });
    for (const entry of populatedSub) {
      const joined = splitCleanLines(entry.value).join(", ");
      const wrapped = wrapTextToWidth(joined, RIGHT_COL_WIDTH - 76, 8.5, false);
      wrapped.forEach((line, idx) => {
        items.push({
          kind: "sub-advice",
          label: idx === 0 ? entry.label : "",
          text: line,
          stepAfter: 12,
        });
      });
    }
  }

  // Follow-up / পরবর্তী সাক্ষাতঃ
  items.push({ kind: "spacer", stepAfter: 8 });
  const followUpDays = computeFollowUpDaysFromToday(prescription.followUpDate);
  const followUpSlash = formatSlashDateDhaka(prescription.followUpDate);
  const followUpSummary = followUpSlash
    ? `${followUpDays !== null ? `${toBanglaDigits(followUpDays)} দিন পর ` : ""}(${followUpSlash})`
    : "নির্ধারিত তারিখ নেই";
  items.push({ kind: "followup", text: followUpSummary, stepAfter: 14 });

  return items;
}

function buildContentStreams(
  prescription: PrescriptionPdfData,
  tracker: FontUsageTracker,
  hasBrandMark: boolean,
): string[] {
  const leftItems = buildLeftColumnItems(prescription);
  const rightItems = buildRightColumnItems(prescription);

  const pageCommandsList: string[][] = [];
  let leftIndex = 0;
  let rightIndex = 0;
  let pageIndex = 0;

  while (pageIndex === 0 || leftIndex < leftItems.length || rightIndex < rightItems.length) {
    const commands: string[] = [];
    const bodyTopY = drawPadHeader(commands, prescription, tracker, hasBrandMark, pageIndex);

    // Full-height crisp green vertical divider touching BOTH horizontal rules
    drawSolidLine(commands, DIVIDER_X, bodyTopY, DIVIDER_X, BODY_BOTTOM_Y, COLOR_PAD_GREEN, 1.3);

    const startContentY = bodyTopY - 18;
    const isLikelyFinalRightPage =
      rightItems.slice(rightIndex).reduce((sum, item) => sum + item.stepAfter, 0) <=
      startContentY - FINAL_PAGE_RESERVE_BOTTOM_Y;
    const rightLimitY = isLikelyFinalRightPage ? FINAL_PAGE_RESERVE_BOTTOM_Y : BODY_BOTTOM_Y + 12;

    // Draw Left Clinical Column
    let yLeft = startContentY;
    while (leftIndex < leftItems.length) {
      const item = leftItems[leftIndex];
      if (yLeft - item.stepAfter < BODY_BOTTOM_Y + 10) break;

      if (item.kind === "heading" && item.text) {
        drawTextLine(
          commands,
          LEFT_COL_X,
          yLeft,
          item.text,
          { fontSize: 9.4, bold: true, color: COLOR_DARK },
          tracker,
        );
      } else if (item.kind === "bullet" && item.text) {
        drawBulletDot(commands, LEFT_COL_X + 2, yLeft + 0.5, COLOR_DARK);
        drawTextLine(
          commands,
          LEFT_COL_X + 9,
          yLeft,
          item.text,
          { fontSize: 8.6, color: COLOR_DARK },
          tracker,
        );
      } else if (item.kind === "empty" && item.text) {
        drawTextLine(
          commands,
          LEFT_COL_X + (item.text === "-" ? 0 : 9),
          yLeft,
          item.text,
          { fontSize: 8.6, color: item.text === "-" ? COLOR_MUTED : COLOR_DARK },
          tracker,
        );
      }

      yLeft -= item.stepAfter;
      leftIndex += 1;
    }

    // Draw Right Prescription Column
    let yRight = startContentY;
    while (rightIndex < rightItems.length) {
      const item = rightItems[rightIndex];
      if (yRight - item.stepAfter < rightLimitY) break;

      if (item.kind === "rx-symbol") {
        drawTextLine(
          commands,
          RIGHT_COL_X,
          yRight - 5,
          "Rx,",
          { fontSize: 20, bold: true, color: COLOR_DARK, family: "serif" },
          tracker,
        );
      } else if (item.kind === "med-title") {
        let curX = RIGHT_COL_X + 4;
        if (item.index > 0) {
          curX = drawTextLine(
            commands,
            curX,
            yRight,
            `${item.index}. `,
            { fontSize: 9.6, bold: true, color: COLOR_DARK },
            tracker,
          );
        } else {
          curX = RIGHT_COL_X + 18;
        }
        curX = drawTextLine(
          commands,
          curX,
          yRight,
          item.title,
          { fontSize: 9.8, bold: true, color: COLOR_DARK },
          tracker,
        );
        if (item.generic) {
          const remaining = PAD_RIGHT - curX - 4;
          if (remaining > 45) {
            drawTextLine(
              commands,
              curX + 5,
              yRight,
              truncateToWidth(item.generic, remaining, 8.2, false),
              { fontSize: 8.2, color: COLOR_MUTED },
              tracker,
            );
          }
        }
      } else if (item.kind === "med-schedule") {
        drawTextLine(
          commands,
          RIGHT_COL_X + 18,
          yRight,
          truncateToWidth(item.frequency, 114, 8.6, false),
          { fontSize: 8.6, color: COLOR_DARK },
          tracker,
        );
        drawTextLine(
          commands,
          RIGHT_COL_X + 140,
          yRight,
          truncateToWidth(item.instructions, 114, 8.6, false),
          { fontSize: 8.6, color: COLOR_DARK },
          tracker,
        );
        drawTextLine(
          commands,
          RIGHT_COL_X + 264,
          yRight,
          truncateToWidth(item.duration, 80, 8.6, false),
          { fontSize: 8.6, color: COLOR_DARK },
          tracker,
        );
      } else if (item.kind === "med-note") {
        drawTextLine(
          commands,
          RIGHT_COL_X + 18,
          yRight,
          truncateToWidth(item.text, RIGHT_COL_WIDTH - 22, 8.0, false),
          { fontSize: 8.0, color: COLOR_MUTED },
          tracker,
        );
      } else if (item.kind === "heading") {
        drawTextLine(
          commands,
          RIGHT_COL_X,
          yRight,
          item.text,
          { fontSize: 9.5, bold: true, color: COLOR_DARK },
          tracker,
        );
      } else if (item.kind === "advice-line") {
        drawTextLine(
          commands,
          RIGHT_COL_X + 6,
          yRight,
          item.text,
          { fontSize: 8.8, color: COLOR_DARK },
          tracker,
        );
      } else if (item.kind === "sub-advice") {
        if (item.label) {
          drawTextLine(
            commands,
            RIGHT_COL_X + 6,
            yRight,
            item.label,
            { fontSize: 8.3, bold: true, color: COLOR_PAD_GREEN },
            tracker,
          );
        }
        drawTextLine(
          commands,
          RIGHT_COL_X + 82,
          yRight,
          item.text,
          { fontSize: 8.4, color: COLOR_DARK },
          tracker,
        );
      } else if (item.kind === "followup") {
        const endX = drawTextLine(
          commands,
          RIGHT_COL_X,
          yRight,
          "পরবর্তী সাক্ষাতঃ ",
          { fontSize: 9.5, bold: true, color: COLOR_DARK },
          tracker,
        );
        drawTextLine(
          commands,
          endX + 3,
          yRight,
          item.text,
          { fontSize: 8.8, color: COLOR_DARK },
          tracker,
        );
      } else if (item.kind === "muted") {
        drawTextLine(
          commands,
          RIGHT_COL_X + 6,
          yRight,
          item.text,
          { fontSize: 8.6, color: COLOR_MUTED },
          tracker,
        );
      }

      yRight -= item.stepAfter;
      rightIndex += 1;
    }

    pageCommandsList.push(commands);
    pageIndex += 1;
    if (pageIndex > 12) break;
  }

  // Ensure Signature & reminder block always sits on the final page cleanly
  drawSignatureAndReminders(pageCommandsList[pageCommandsList.length - 1], prescription, tracker);

  const totalPages = pageCommandsList.length;
  return pageCommandsList.map((cmds, idx) => {
    drawPadFooter(cmds, prescription, tracker, idx + 1, totalPages);
    return cmds.join("\n");
  });
}

export function buildPrescriptionPdf(prescription: PrescriptionPdfData): ArrayBuffer {
  const tracker: FontUsageTracker = {
    usedGlyphIds: new Set<number>(),
    glyphToText: new Map<number, string>(),
  };

  const brandMark = getBrandMarkAsset();
  const streams = buildContentStreams(prescription, tracker, Boolean(brandMark));
  const pageCount = streams.length;
  const hasBengaliFont = tracker.usedGlyphIds.size > 0;

  // Deterministic PDF Object Layout (preserves 8 0 R FontFile2 and 9 0 R ToUnicode contract):
  // 1: Catalog
  // 2: Pages
  // 3: Helvetica (/F1)
  // 4: Helvetica-Bold (/F2)
  // 5..9: NotoSansBengali CIDFont (/F3, reserved slots when used)
  // 10: Times-Bold (/F4 for serif "Rx,")
  // Optional 11 (/Im1 RGB image) and 12 (SMask alpha image) when brandMark is available
  let nextObjId = 5;
  const bengaliFontObjId = hasBengaliFont ? nextObjId : 0;
  if (hasBengaliFont) nextObjId += 5; // occupies 5,6,7,8,9

  const serifBoldObjId = nextObjId++; // 10 when Bengali font embedded
  const imageObjId = brandMark ? nextObjId++ : 0;
  const smaskObjId = brandMark ? nextObjId++ : 0;

  const firstPageObject = nextObjId;
  const firstContentObject = firstPageObject + pageCount;
  const objects = new Map<number, Buffer>();

  const setTextObj = (id: number, body: string) => {
    objects.set(id, Buffer.from(body, "utf8"));
  };

  setTextObj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const kids = Array.from({ length: pageCount }, (_, i) => `${firstPageObject + i} 0 R`).join(" ");
  setTextObj(2, `<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>`);
  setTextObj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  setTextObj(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  setTextObj(serifBoldObjId, "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>");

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

    const fontStreamHeader = Buffer.from(
      `<< /Length ${meta.compressedFont.byteLength} /Length1 ${meta.uncompressedLength} /Filter /FlateDecode >>\nstream\n`,
      "ascii",
    );
    const fontStreamFooter = Buffer.from("\nendstream", "ascii");
    objects.set(bengaliFontObjId + 3, Buffer.concat([fontStreamHeader, meta.compressedFont, fontStreamFooter]));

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

  const fontEntries = [
    "/F1 3 0 R",
    "/F2 4 0 R",
    ...(hasBengaliFont ? [`/F3 ${bengaliFontObjId} 0 R`] : []),
    `/F4 ${serifBoldObjId} 0 R`,
  ].join(" ");
  const xObjectDict = brandMark ? ` /XObject << /Im1 ${imageObjId} 0 R >>` : "";

  streams.forEach((stream, index) => {
    const pageObject = firstPageObject + index;
    const contentObject = firstContentObject + index;
    const streamBytes = Buffer.from(stream, "utf8");
    setTextObj(
      pageObject,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << ${fontEntries} >>${xObjectDict} >> /Contents ${contentObject} 0 R >>`,
    );
    objects.set(
      contentObject,
      Buffer.concat([
        Buffer.from(`<< /Length ${streamBytes.byteLength} >>\nstream\n`, "ascii"),
        streamBytes,
        Buffer.from("\nendstream", "ascii"),
      ]),
    );
  });

  const maxObject = firstContentObject + pageCount - 1;
  const chunks: Buffer[] = [Buffer.from("%PDF-1.4\n%HL53\n", "ascii")];
  let byteCursor = chunks[0].byteLength;
  const offsets: number[] = [0];

  for (let id = 1; id <= maxObject; id += 1) {
    offsets[id] = byteCursor;
    const prefix = Buffer.from(`${id} 0 obj\n`, "ascii");
    const body = objects.get(id) ?? Buffer.from("<<>>", "ascii");
    const suffix = Buffer.from("\nendobj\n", "ascii");
    chunks.push(prefix, body, suffix);
    byteCursor += prefix.byteLength + body.byteLength + suffix.byteLength;
  }

  const xrefOffset = byteCursor;
  const xrefLines = [`xref`, `0 ${maxObject + 1}`, `0000000000 65535 f `];
  for (let id = 1; id <= maxObject; id += 1) {
    xrefLines.push(`${String(offsets[id]).padStart(10, "0")} 00000 n `);
  }
  xrefLines.push(
    `trailer`,
    `<< /Size ${maxObject + 1} /Root 1 0 R >>`,
    `startxref`,
    `${xrefOffset}`,
    `%%EOF`,
    ``,
  );
  chunks.push(Buffer.from(xrefLines.join("\n"), "ascii"));

  const finalBuffer = Buffer.concat(chunks);
  return finalBuffer.buffer.slice(finalBuffer.byteOffset, finalBuffer.byteOffset + finalBuffer.byteLength);
}
