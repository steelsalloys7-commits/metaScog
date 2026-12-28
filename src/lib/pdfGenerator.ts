// Pure zero-dependency PDF 1.4 writer (Termux-safe, offline, base-14 fonts only).
// Uses Helvetica (/F1), Helvetica-Bold (/F2), and Courier (/F3) with exact byte-offset xref table.

export interface PdfSection {
  title: string;
  hints?: string[];
  commands?: Array<{
    label: string;
    command: string;
    note?: string;
  }>;
}

export interface PdfDocumentInput {
  title: string;
  subtitle: string;
  metaLine: string;
  sections: PdfSection[];
}

const PAGE_W = 595.28; // A4 width in pt
const PAGE_H = 841.89; // A4 height in pt
const MARGIN_X = 42;
const MARGIN_TOP = 48;
const MARGIN_BOTTOM = 46;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // ~511 pt

const CHAR_LIMIT_BODY = 88;
const CHAR_LIMIT_MONO = 82;

function sanitizeAscii(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7/g, '|')
    .replace(/\u2192/g, '->')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\t/g, '  ')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfText(raw: string): string {
  return sanitizeAscii(raw)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxChars: number): string[] {
  const clean = sanitizeAscii(text);
  if (clean.length <= maxChars) return [clean];
  const out: string[] = [];
  let remaining = clean;
  while (remaining.length > maxChars) {
    let breakAt = remaining.lastIndexOf(' ', maxChars);
    if (breakAt <= Math.floor(maxChars * 0.45)) {
      // Break hard on very long URLs/tokens so commands never clip past margin
      breakAt = maxChars;
    }
    out.push(remaining.slice(0, breakAt).trimEnd());
    remaining = remaining.slice(breakAt).trimStart();
  }
  if (remaining.length > 0) out.push(remaining);
  return out;
}

function wrapMultiline(text: string, maxChars: number): string[] {
  return text.split('\n').flatMap((line) => wrapLine(line, maxChars));
}

export function buildGuidePdfBytes(doc: PdfDocumentInput): { bytes: Uint8Array; pageCount: number } {
  const pages: string[][] = [];
  let current: string[] = [];
  let y = PAGE_H - MARGIN_TOP;

  const pushPage = () => {
    current = [];
    pages.push(current);
    y = PAGE_H - MARGIN_TOP;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN_BOTTOM) {
      pushPage();
    }
  };

  const drawText = (font: 'F1' | 'F2' | 'F3', size: number, x: number, baselineY: number, text: string, rgb = '0.07 0.09 0.13') => {
    current.push(
      `BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x.toFixed(2)} ${baselineY.toFixed(2)} Tm (${escapePdfText(text)}) Tj ET`,
    );
  };

  const drawRule = (yPos: number, rgb = '0.82 0.85 0.89', width = 0.6) => {
    current.push(
      `q ${rgb} RG ${width.toFixed(2)} w ${MARGIN_X.toFixed(2)} ${yPos.toFixed(2)} m ${(PAGE_W - MARGIN_X).toFixed(2)} ${yPos.toFixed(2)} l S Q`,
    );
  };

  const drawRect = (x: number, bottomY: number, w: number, h: number, fillRgb: string, strokeRgb: string) => {
    current.push(
      `q ${fillRgb} rg ${strokeRgb} RG 0.5 w ${x.toFixed(2)} ${bottomY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B Q`,
    );
  };

  // Start first page with title header
  pushPage();
  drawText('F2', 18, MARGIN_X, y - 16, doc.title, '0.05 0.08 0.15');
  y -= 28;
  for (const line of wrapLine(doc.subtitle, CHAR_LIMIT_BODY)) {
    drawText('F1', 10, MARGIN_X, y - 10, line, '0.28 0.33 0.41');
    y -= 13;
  }
  drawText('F3', 8.5, MARGIN_X, y - 10, doc.metaLine, '0.35 0.40 0.48');
  y -= 18;
  drawRule(y, '0.15 0.39 0.92', 1.2);
  y -= 16;

  for (const section of doc.sections) {
    ensureSpace(46);
    drawText('F2', 12.5, MARGIN_X, y - 12, section.title, '0.05 0.08 0.15');
    y -= 17;
    drawRule(y, '0.84 0.86 0.90', 0.6);
    y -= 11;

    if (section.hints && section.hints.length > 0) {
      for (const hint of section.hints) {
        const lines = wrapLine(`- ${hint}`, CHAR_LIMIT_BODY);
        ensureSpace(lines.length * 12 + 4);
        for (const line of lines) {
          drawText('F1', 9.3, MARGIN_X + 2, y - 9, line, '0.20 0.24 0.31');
          y -= 12;
        }
        y -= 2;
      }
      y -= 6;
    }

    if (section.commands && section.commands.length > 0) {
      for (const item of section.commands) {
        const cmdLines = wrapMultiline(item.command, CHAR_LIMIT_MONO);
        const noteLines = item.note ? wrapLine(item.note, CHAR_LIMIT_BODY) : [];
        const boxHeight = cmdLines.length * 11 + 10;
        const needed = 13 + boxHeight + noteLines.length * 11 + 8;

        ensureSpace(needed);
        drawText('F2', 9.2, MARGIN_X, y - 9, item.label, '0.10 0.14 0.22');
        y -= 13;

        drawRect(MARGIN_X, y - boxHeight, CONTENT_W, boxHeight, '0.95 0.96 0.98', '0.83 0.86 0.91');
        let lineY = y - 12;
        for (const line of cmdLines) {
          drawText('F3', 8.0, MARGIN_X + 8, lineY, line, '0.08 0.12 0.20');
          lineY -= 11;
        }
        y -= boxHeight + 4;

        for (const nLine of noteLines) {
          drawText('F1', 8.3, MARGIN_X + 2, y - 8, nLine, '0.35 0.40 0.48');
          y -= 10.5;
        }
        y -= 6;
      }
    }

    y -= 6;
  }

  // Footer with page numbers on every page
  const totalPages = pages.length;
  pages.forEach((streamLines, idx) => {
    const pageNum = idx + 1;
    streamLines.push(
      `q 0.85 0.87 0.90 RG 0.5 w ${MARGIN_X.toFixed(2)} 34.00 m ${(PAGE_W - MARGIN_X).toFixed(2)} 34.00 l S Q`,
    );
    streamLines.push(
      `BT /F1 8 Tf 0.40 0.45 0.52 rg 1 0 0 1 ${MARGIN_X.toFixed(2)} 22.00 Tm (${escapePdfText(`MetaEye-Void v3.1.0 | Offline Reference | ${doc.title}`)}) Tj ET`,
    );
    streamLines.push(
      `BT /F3 8 Tf 0.40 0.45 0.52 rg 1 0 0 1 ${(PAGE_W - MARGIN_X - 58).toFixed(2)} 22.00 Tm (${escapePdfText(`Page ${pageNum} of ${totalPages}`)}) Tj ET`,
    );
  });

  // Assemble PDF 1.4 objects:
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold, 5: F3 Courier
  // Then for each page i: pageObj = 6 + i*2, contentObj = 7 + i*2
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // object 0 unused
  let bytePos = 0;

  const pushStr = (s: string) => {
    const buf = encoder.encode(s);
    chunks.push(buf);
    bytePos += buf.length;
  };

  const pushObj = (num: number, body: string) => {
    offsets[num] = bytePos;
    pushStr(`${num} 0 obj\n${body}\nendobj\n`);
  };

  pushStr('%PDF-1.4\n%\x25\x25\x25\x25\n');

  const pageObjNums = pages.map((_, i) => 6 + i * 2);
  pushObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  pushObj(2, `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  pushObj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  pushObj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  pushObj(5, '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');

  pages.forEach((streamLines, i) => {
    const pageObj = 6 + i * 2;
    const contentObj = 7 + i * 2;
    const streamStr = streamLines.join('\n');
    const streamByteLen = encoder.encode(streamStr).length;

    pushObj(
      pageObj,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentObj} 0 R >>`,
    );
    pushObj(
      contentObj,
      `<< /Length ${streamByteLen} >>\nstream\n${streamStr}\nendstream`,
    );
  });

  const totalObjects = offsets.length;
  const xrefPos = bytePos;
  pushStr(`xref\n0 ${totalObjects}\n`);
  pushStr('0000000000 65535 f \n');
  for (let n = 1; n < totalObjects; n++) {
    const off = String(offsets[n]).padStart(10, '0');
    pushStr(`${off} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const merged = new Uint8Array(bytePos);
  let cursor = 0;
  for (const chunk of chunks) {
    merged.set(chunk, cursor);
    cursor += chunk.length;
  }

  return { bytes: merged, pageCount: pages.length };
}

export function downloadPdfBytes(filename: string, bytes: Uint8Array): void {
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
