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
  };
  doctor: {
    name: string;
    specialization: string;
    qualifications?: string | null;
    roomLabel?: string | null;
    location?: string | null;
    department?: { name: string } | null;
  };
  appointment: {
    code: string;
    appointmentDate: Date;
    serviceType?: string;
    clinicalEncounter?: { symptoms?: string | null } | null;
  };
  items: PrescriptionPdfItem[];
  signedBy?: { name: string } | null;
};

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN_LEFT = 40;
const MARGIN_RIGHT = 555;
const DIVIDER_X = 202;
const LEFT_COL_WIDTH = 152;
const RIGHT_COL_X = 216;
const RIGHT_COL_WIDTH = MARGIN_RIGHT - RIGHT_COL_X;
const BODY_FOOTER_LIMIT = 86;

type TextSegment = { kind: "ascii" | "unicode"; text: string };
type RgbColor = readonly [number, number, number];

const COLOR_DARK: RgbColor = [0.094, 0.094, 0.106];
const COLOR_MUTED: RgbColor = [0.388, 0.408, 0.443];
const COLOR_EMERALD: RgbColor = [0.016, 0.471, 0.341];
const COLOR_WHITE: RgbColor = [1, 1, 1];
const COLOR_RED: RgbColor = [0.725, 0.11, 0.11];

type FontUsageTracker = {
  usedGlyphIds: Set<number>;
  glyphToText: Map<number, string>;
};

function normalizeUnicodeText(value: string): string {
  return value
    .normalize("NFC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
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

function estimateAsciiWidthPt(text: string, fontSize: number, bold: boolean): number {
  let units = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === " ") units += 0.28;
    else if ("ilIj|.,:;!'`".includes(ch)) units += 0.28;
    else if ("ftr()[]{}-/\\".includes(ch)) units += 0.36;
    else if ("MW@#%&".includes(ch)) units += 0.84;
    else if (ch >= "A" && ch <= "Z") units += bold ? 0.7 : 0.66;
    else units += bold ? 0.56 : 0.52;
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

function wrapTextToWidth(
  value: string | null | undefined,
  maxWidthPt: number,
  fontSize: number,
  bold = false,
): string[] {
  const normalized = normalizeUnicodeText(value ?? "").trim();
  if (!normalized) return ["-"];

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
  return lines.length ? lines : ["-"];
}

function drawTextLine(
  commands: string[],
  x: number,
  y: number,
  text: string,
  options: { fontSize?: number; bold?: boolean; color?: RgbColor },
  tracker: FontUsageTracker,
): void {
  const fontSize = options.fontSize ?? 10;
  const bold = options.bold ?? false;
  const [r, g, b] = options.color ?? COLOR_DARK;
  const segments = segmentLine(text);
  if (!segments.length) return;

  commands.push(`${r} ${g} ${b} rg`);
  let curX = x;

  for (const seg of segments) {
    if (seg.kind === "ascii") {
      commands.push(`BT /${bold ? "F2" : "F1"} ${fontSize} Tf 1 0 0 1 ${curX.toFixed(2)} ${y.toFixed(2)} Tm (${pdfAsciiEscape(seg.text)}) Tj ET`);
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
}

function dateOnly(value: Date | null): string {
  if (!value) return "As advised";
  return value.toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" });
}

function dateTime(value: Date | null): string {
  if (!value) return "-";
  return value.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" });
}

function computeAgeLabel(dateOfBirth: Date | null | undefined): string | null {
  if (!dateOfBirth) return null;
  const birth = new Date(dateOfBirth);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  if (
    now.getMonth() < birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())
  ) {
    years -= 1;
  }
  return years >= 0 ? `${years}y` : null;
}

type StyledBlock = {
  text: string;
  fontSize: number;
  bold?: boolean;
  color?: RgbColor;
  stepAfter?: number;
  indent?: number;
};

function pushSectionBlocks(
  blocks: StyledBlock[],
  label: string,
  value: string | null | undefined,
  maxWidthPt: number,
  emptyLabel = "-",
): void {
  blocks.push({
    text: label.toUpperCase(),
    fontSize: 8.5,
    bold: true,
    color: COLOR_MUTED,
    stepAfter: 12,
  });
  const lines = wrapTextToWidth(value || emptyLabel, maxWidthPt, 9.5, false);
  for (const line of lines) {
    blocks.push({
      text: line,
      fontSize: 9.5,
      color: value?.trim() ? COLOR_DARK : COLOR_MUTED,
      stepAfter: line === "" ? 7 : 13.5,
    });
  }
  blocks.push({ text: "", fontSize: 8, stepAfter: 7 });
}

function drawPageChrome(
  commands: string[],
  prescription: PrescriptionPdfData,
  tracker: FontUsageTracker,
  pageIndex: number,
): number {
  // Top emerald accent bar
  commands.push("0.016 0.471 0.341 rg 0 835 595 7 re f");

  if (pageIndex === 0) {
    // HL Crest box
    commands.push("0.016 0.471 0.341 rg 40 784 34 34 re f");
    drawTextLine(commands, 47.5, 795, "HL", { fontSize: 13, bold: true, color: COLOR_WHITE }, tracker);

    // Doctor letterhead
    drawTextLine(commands, 84, 807, prescription.doctor.name, { fontSize: 14.5, bold: true, color: COLOR_DARK }, tracker);
    let docY = 794;
    if (prescription.doctor.qualifications) {
      drawTextLine(commands, 84, docY, prescription.doctor.qualifications, { fontSize: 8.5, bold: true, color: COLOR_EMERALD }, tracker);
      docY -= 11;
    }
    const specLine = [prescription.doctor.specialization, prescription.doctor.department?.name]
      .filter(Boolean)
      .join(" | ");
    drawTextLine(commands, 84, docY, specLine, { fontSize: 8.5, color: COLOR_MUTED }, tracker);

    // Right status & code header
    const statusColor =
      prescription.status === "SIGNED"
        ? COLOR_EMERALD
        : prescription.status === "VOIDED"
          ? COLOR_RED
          : COLOR_MUTED;
    drawTextLine(commands, 378, 809, `DIGITAL PRESCRIPTION | ${prescription.status}`, { fontSize: 8, bold: true, color: statusColor }, tracker);
    drawTextLine(commands, 378, 796, `${prescription.code} | Version ${prescription.version}`, { fontSize: 9.5, bold: true, color: COLOR_DARK }, tracker);
    drawTextLine(commands, 378, 784, `Appointment: ${prescription.appointment.code} | ${dateOnly(prescription.appointment.appointmentDate)}`, { fontSize: 8, color: COLOR_MUTED }, tracker);

    // Patient Strip box
    commands.push("0.957 0.957 0.961 rg 40 730 515 42 re f");
    commands.push("0.894 0.894 0.906 RG 0.7 w 40 730 515 42 re S");

    const age = computeAgeLabel(prescription.patient.dateOfBirth);
    const demographics = [age, prescription.patient.gender].filter(Boolean).join(" / ");
    const patientLine1 = [
      `Patient: ${prescription.patient.name} (${prescription.patient.patientCode})`,
      `Phone: ${prescription.patient.phone}`,
      demographics ? `Age/Sex: ${demographics}` : null,
      prescription.patient.bloodGroup ? `Blood: ${prescription.patient.bloodGroup}` : null,
    ]
      .filter(Boolean)
      .join("  |  ");
    drawTextLine(commands, 50, 755, patientLine1, { fontSize: 9, bold: true, color: COLOR_DARK }, tracker);

    const patientLine2 = `Follow-up: ${dateOnly(prescription.followUpDate)}  |  Signed: ${dateTime(prescription.signedAt)}`;
    drawTextLine(commands, 50, 740, patientLine2, { fontSize: 8.5, color: COLOR_MUTED }, tracker);

    return 710;
  }

  // Continuation header on page 2+
  drawTextLine(commands, MARGIN_LEFT, 808, "HOLY LIFE", { fontSize: 11, bold: true, color: COLOR_EMERALD }, tracker);
  drawTextLine(
    commands,
    110,
    808,
    `${prescription.code} (v${prescription.version}) - ${prescription.patient.name} | Continuation page ${pageIndex + 1}`,
    { fontSize: 9, color: COLOR_MUTED },
    tracker,
  );
  commands.push("0.894 0.894 0.906 RG 0.7 w 40 796 m 555 796 l S");
  return 774;
}

function drawPageFooter(
  commands: string[],
  prescription: PrescriptionPdfData,
  tracker: FontUsageTracker,
  pageNumber: number,
  totalPages: number,
  generatedAtText: string,
): void {
  commands.push("0.894 0.894 0.906 RG 0.7 w 40 72 m 555 72 l S");
  drawTextLine(
    commands,
    MARGIN_LEFT,
    56,
    `Authenticated signature: ${prescription.signedBy?.name ?? prescription.doctor.name}`,
    { fontSize: 8.5, bold: true, color: COLOR_DARK },
    tracker,
  );
  drawTextLine(
    commands,
    MARGIN_LEFT,
    44,
    `Doctor-led Health, Fitness & Wellness | Generated by Holy Life on ${generatedAtText}`,
    { fontSize: 7.5, color: COLOR_MUTED },
    tracker,
  );
  drawTextLine(
    commands,
    498,
    44,
    `Page ${pageNumber} of ${totalPages}`,
    { fontSize: 7.5, color: COLOR_MUTED },
    tracker,
  );
}

function buildLeftColumnBlocks(prescription: PrescriptionPdfData): StyledBlock[] {
  const blocks: StyledBlock[] = [];
  if (prescription.appointment.clinicalEncounter?.symptoms?.trim()) {
    pushSectionBlocks(blocks, "C/C - Chief complaints", prescription.appointment.clinicalEncounter.symptoms, LEFT_COL_WIDTH);
  }
  pushSectionBlocks(blocks, "Diagnosis / assessment", prescription.diagnosis, LEFT_COL_WIDTH, "Not recorded");
  if (prescription.notes?.trim()) {
    pushSectionBlocks(blocks, "Clinical notes", prescription.notes, LEFT_COL_WIDTH);
  }
  pushSectionBlocks(blocks, "Investigation advice", prescription.investigationAdvice, LEFT_COL_WIDTH);
  pushSectionBlocks(blocks, "Follow-up", dateOnly(prescription.followUpDate), LEFT_COL_WIDTH);
  return blocks;
}

function buildRightColumnBlocks(prescription: PrescriptionPdfData): StyledBlock[] {
  const blocks: StyledBlock[] = [
    { text: "Rx  MEDICATIONS", fontSize: 12, bold: true, color: COLOR_EMERALD, stepAfter: 18 },
  ];

  if (prescription.items.length === 0) {
    blocks.push({ text: "No medications recorded.", fontSize: 9.5, color: COLOR_MUTED, stepAfter: 16 });
  } else {
    prescription.items.forEach((item, index) => {
      const nameLine = [item.medicineName, item.genericName, item.strength].filter(Boolean).join(" | ");
      const schedule = [
        item.dose,
        item.route,
        item.frequency,
        item.duration,
        item.quantity ? `Qty ${item.quantity}` : null,
      ]
        .filter(Boolean)
        .join(" | ");

      for (const line of wrapTextToWidth(`${index + 1}. ${nameLine}`, RIGHT_COL_WIDTH, 10, true)) {
        blocks.push({ text: line, fontSize: 10, bold: true, color: COLOR_DARK, stepAfter: 13.5 });
      }
      for (const line of wrapTextToWidth(schedule, RIGHT_COL_WIDTH - 14, 9, false)) {
        blocks.push({ text: line, fontSize: 9, color: COLOR_DARK, indent: 14, stepAfter: 12.5 });
      }
      if (item.instructions) {
        for (const line of wrapTextToWidth(`Instructions: ${item.instructions}`, RIGHT_COL_WIDTH - 14, 8.5, false)) {
          blocks.push({ text: line, fontSize: 8.5, color: COLOR_MUTED, indent: 14, stepAfter: 12 });
        }
      }
      blocks.push({ text: "", fontSize: 8, stepAfter: 6 });
    });
  }

  blocks.push({ text: "", fontSize: 8, stepAfter: 4 });
  pushSectionBlocks(blocks, "General advice", prescription.advice, RIGHT_COL_WIDTH);
  pushSectionBlocks(blocks, "Lifestyle advice", prescription.lifestyleAdvice, RIGHT_COL_WIDTH);
  pushSectionBlocks(blocks, "Diet advice", prescription.dietAdvice, RIGHT_COL_WIDTH);
  pushSectionBlocks(blocks, "Exercise advice", prescription.exerciseAdvice, RIGHT_COL_WIDTH);

  return blocks;
}

function buildContentStreams(
  prescription: PrescriptionPdfData,
  tracker: FontUsageTracker,
): string[] {
  const leftBlocks = buildLeftColumnBlocks(prescription);
  const rightBlocks = buildRightColumnBlocks(prescription);
  const generatedAtText = dateTime(new Date());

  const pageCommandsList: string[][] = [];
  let leftIndex = 0;
  let rightIndex = 0;
  let pageIndex = 0;

  while (pageIndex === 0 || leftIndex < leftBlocks.length || rightIndex < rightBlocks.length) {
    const commands: string[] = [];
    const startY = drawPageChrome(commands, prescription, tracker, pageIndex);

    // Draw vertical clinical divider on body
    commands.push(`0.894 0.894 0.906 RG 0.7 w ${DIVIDER_X} ${startY + 4} m ${DIVIDER_X} ${BODY_FOOTER_LIMIT} l S`);

    let yLeft = startY;
    while (leftIndex < leftBlocks.length) {
      const block = leftBlocks[leftIndex];
      const step = block.stepAfter ?? 14;
      if (yLeft - step < BODY_FOOTER_LIMIT) break;
      if (block.text) {
        drawTextLine(
          commands,
          MARGIN_LEFT + (block.indent ?? 0),
          yLeft,
          block.text,
          { fontSize: block.fontSize, bold: block.bold, color: block.color },
          tracker,
        );
      }
      yLeft -= step;
      leftIndex += 1;
    }

    let yRight = startY;
    while (rightIndex < rightBlocks.length) {
      const block = rightBlocks[rightIndex];
      const step = block.stepAfter ?? 14;
      if (yRight - step < BODY_FOOTER_LIMIT) break;
      if (block.text) {
        drawTextLine(
          commands,
          RIGHT_COL_X + (block.indent ?? 0),
          yRight,
          block.text,
          { fontSize: block.fontSize, bold: block.bold, color: block.color },
          tracker,
        );
      }
      yRight -= step;
      rightIndex += 1;
    }

    pageCommandsList.push(commands);
    pageIndex += 1;
    if (pageIndex > 12) break;
  }

  const totalPages = pageCommandsList.length;
  return pageCommandsList.map((cmds, idx) => {
    drawPageFooter(cmds, prescription, tracker, idx + 1, totalPages, generatedAtText);
    return cmds.join("\n");
  });
}

export function buildPrescriptionPdf(prescription: PrescriptionPdfData): ArrayBuffer {
  const tracker: FontUsageTracker = {
    usedGlyphIds: new Set<number>(),
    glyphToText: new Map<number, string>(),
  };

  const streams = buildContentStreams(prescription, tracker);
  const pageCount = streams.length;
  const hasBengaliFont = tracker.usedGlyphIds.size > 0;

  // Object layout:
  // 1: Catalog
  // 2: Pages
  // 3: Helvetica (/F1)
  // 4: Helvetica-Bold (/F2)
  // Optional Bengali CIDFont objects (5..9) when non-ASCII glyphs are used
  const firstPageObject = hasBengaliFont ? 10 : 5;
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

  if (hasBengaliFont) {
    const meta = getBengaliFontMetadata();
    const widthsArray = buildUsedGlyphWidths(tracker.usedGlyphIds);
    const toUnicodeBody = buildToUnicodeCMap(tracker.glyphToText);

    setTextObj(
      5,
      `<< /Type /Font /Subtype /Type0 /BaseFont /${meta.fontName} /Encoding /Identity-H /DescendantFonts [6 0 R] /ToUnicode 9 0 R >>`,
    );
    setTextObj(
      6,
      `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${meta.fontName} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 7 0 R /DW 600 /W ${widthsArray} /CIDToGIDMap /Identity >>`,
    );
    setTextObj(
      7,
      `<< /Type /FontDescriptor /FontName /${meta.fontName} /Flags 4 /FontBBox [${meta.bbox1000.join(" ")}] /ItalicAngle 0 /Ascent ${meta.ascent1000} /Descent ${meta.descent1000} /CapHeight ${meta.capHeight1000} /StemV 80 /FontFile2 8 0 R >>`,
    );

    const fontStreamHeader = Buffer.from(
      `<< /Length ${meta.compressedFont.byteLength} /Length1 ${meta.uncompressedLength} /Filter /FlateDecode >>\nstream\n`,
      "ascii",
    );
    const fontStreamFooter = Buffer.from("\nendstream", "ascii");
    objects.set(8, Buffer.concat([fontStreamHeader, meta.compressedFont, fontStreamFooter]));

    const toUnicodeBytes = Buffer.from(toUnicodeBody, "ascii");
    setTextObj(9, `<< /Length ${toUnicodeBytes.byteLength} >>\nstream\n${toUnicodeBody}\nendstream`);
  }

  const fontResourceDict = hasBengaliFont
    ? "<< /F1 3 0 R /F2 4 0 R /F3 5 0 R >>"
    : "<< /F1 3 0 R /F2 4 0 R >>";

  streams.forEach((stream, index) => {
    const pageObject = firstPageObject + index;
    const contentObject = firstContentObject + index;
    const streamBytes = Buffer.from(stream, "utf8");
    setTextObj(
      pageObject,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font ${fontResourceDict} >> /Contents ${contentObject} 0 R >>`,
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
  xrefLines.push(`trailer`, `<< /Size ${maxObject + 1} /Root 1 0 R >>`, `startxref`, `${xrefOffset}`, `%%EOF`, ``);
  chunks.push(Buffer.from(xrefLines.join("\n"), "ascii"));

  const finalBuffer = Buffer.concat(chunks);
  return finalBuffer.buffer.slice(finalBuffer.byteOffset, finalBuffer.byteOffset + finalBuffer.byteLength);
}
