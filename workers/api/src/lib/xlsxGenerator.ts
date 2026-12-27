// Centralized Zero-Dependency OOXML (.xlsx) & UTF-8 BOM (.csv) Generator
// Compatible with Cloudflare Workers (V8), Node.js 18+, Microsoft Excel, and Google Sheets.
// Supports full Unicode (Hindi/Devanagari & English), multi-sheet workbooks, native date/currency/numeric types,
// and streaming/deflate compression.

export type SpreadsheetColumnType =
  | 'string'
  | 'number'
  | 'integer'
  | 'currency_inr'
  | 'currency_usd'
  | 'date'
  | 'datetime'
  | 'boolean'
  | 'percent';

export interface SpreadsheetColumn {
  key: string;
  header: string;
  type?: SpreadsheetColumnType;
  width?: number;
}

export interface SpreadsheetSheetInput {
  name: string;
  columns: SpreadsheetColumn[];
  rows: Array<Record<string, any> | any[]>;
  freezeHeader?: boolean;
}

export interface SpreadsheetMetadata {
  title: string;
  category: string;
  generatedByRole: string;
  generatedByEmail?: string;
  generatedAt: string;
  filtersSummary?: string;
  recordCount?: number;
  summaryMetrics?: Array<[string, string | number]>;
}

export type ExportSpreadsheetFormat = 'xlsx' | 'csv';

export const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const MIME_CSV = 'text/csv; charset=utf-8';

const UTF8_ENCODER = new TextEncoder();

export function validateExportFormat(
  rawFormat: string | undefined | null,
  defaultFormat: ExportSpreadsheetFormat = 'xlsx'
): { ok: true; format: ExportSpreadsheetFormat } | { ok: false; error: string } {
  const clean = String(rawFormat || '').trim().toLowerCase();
  if (!clean) {
    return { ok: true, format: defaultFormat };
  }
  if (clean === 'xlsx' || clean === 'excel') {
    return { ok: true, format: 'xlsx' };
  }
  if (clean === 'csv') {
    return { ok: true, format: 'csv' };
  }
  return {
    ok: false,
    error: `Unsupported report format "${clean}". Only spreadsheet exports (.xlsx, .csv) are supported across Naadferry.`
  };
}

export function sanitizeReportFilenameBase(name: string): string {
  return (
    String(name || 'Naadferry_Report')
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 110) || 'Naadferry_Report'
  );
}

function stripIllegalXmlChars(input: string): string {
  // XML 1.0 forbids C0 control characters except \t (0x09), \n (0x0A), \r (0x0D)
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
}

function escapeXml(value: string): string {
  return stripIllegalXmlChars(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetters(index: number): string {
  let n = index + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result || 'A';
}

export function sanitizeSheetName(raw: string, usedNames: Set<string>): string {
  let base = String(raw || 'Report')
    .replace(/[:\\/?*[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) base = 'Report';
  if (base.startsWith("'") || base.endsWith("'")) {
    base = base.replace(/^'+|'+$/g, '') || 'Report';
  }
  base = base.slice(0, 31);
  if (!usedNames.has(base.toLowerCase())) {
    usedNames.add(base.toLowerCase());
    return base;
  }
  for (let i = 2; i < 100; i++) {
    const suffix = ` (${i})`;
    const candidate = base.slice(0, 31 - suffix.length) + suffix;
    if (!usedNames.has(candidate.toLowerCase())) {
      usedNames.add(candidate.toLowerCase());
      return candidate;
    }
  }
  const fallback = `Sheet_${usedNames.size + 1}`.slice(0, 31);
  usedNames.add(fallback.toLowerCase());
  return fallback;
}

function extractCellRawValue(row: Record<string, any> | any[], col: SpreadsheetColumn, colIdx: number): any {
  if (Array.isArray(row)) {
    return row[colIdx];
  }
  if (row && typeof row === 'object') {
    return row[col.key];
  }
  return '';
}

function parseValidDate(val: any): Date | null {
  if (val === null || val === undefined || val === '') return null;
  if (val instanceof Date) {
    return Number.isFinite(val.getTime()) ? val : null;
  }
  const str = String(val).trim();
  if (!str) return null;
  const parsed = new Date(str);
  if (!Number.isFinite(parsed.getTime())) return null;
  // Excel epoch starts 1900-01-01
  if (parsed.getUTCFullYear() < 1900 || parsed.getUTCFullYear() > 9999) return null;
  return parsed;
}

function toExcelSerialDate(date: Date): number {
  return date.getTime() / 86_400_000 + 25569;
}

function formatDateForCsv(val: any, includeTime: boolean): string {
  if (val === null || val === undefined || val === '') return '';
  const d = parseValidDate(val);
  if (!d) return String(val);
  if (includeTime) {
    return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  }
  return d.toISOString().slice(0, 10);
}

function escapeCsvValue(raw: any, colType: SpreadsheetColumnType = 'string'): string {
  if (raw === null || raw === undefined) return '""';

  let text: string;
  if (colType === 'date') {
    text = formatDateForCsv(raw, false);
  } else if (colType === 'datetime') {
    text = formatDateForCsv(raw, true);
  } else if (colType === 'currency_inr' || colType === 'currency_usd' || colType === 'number') {
    const num = Number(raw);
    text = raw !== '' && Number.isFinite(num) ? num.toFixed(2) : String(raw);
  } else if (colType === 'integer') {
    const num = Number(raw);
    text = raw !== '' && Number.isFinite(num) ? String(Math.round(num)) : String(raw);
  } else if (colType === 'percent') {
    const num = Number(raw);
    text = raw !== '' && Number.isFinite(num) ? `${(num * 100).toFixed(2)}%` : String(raw);
  } else if (colType === 'boolean') {
    text = raw === true || raw === 'true' || raw === 'YES' ? 'YES' : raw === false || raw === 'false' ? 'NO' : String(raw);
  } else {
    text = String(raw);
  }

  // Neutralize spreadsheet formula injection when exporting untrusted text strings to CSV
  const isNumericFormatted =
    colType === 'number' || colType === 'integer' || colType === 'currency_inr' || colType === 'currency_usd';
  if (!isNumericFormatted && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export function generateCsvText(sheet: SpreadsheetSheetInput): string {
  const headerLine = sheet.columns.map((c) => escapeCsvValue(c.header, 'string')).join(',');
  const dataLines = sheet.rows.map((row) =>
    sheet.columns.map((col, idx) => escapeCsvValue(extractCellRawValue(row, col, idx), col.type || 'string')).join(',')
  );
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
}

export function generateCsvBytes(sheet: SpreadsheetSheetInput): Uint8Array {
  return UTF8_ENCODER.encode(generateCsvText(sheet));
}

// Style indices matching xl/styles.xml <cellXfs>
const STYLE_TEXT = 0;
const STYLE_HEADER = 1;
const STYLE_INTEGER = 2;
const STYLE_DECIMAL = 3;
const STYLE_CURRENCY_INR = 4;
const STYLE_CURRENCY_USD = 5;
const STYLE_DATE = 6;
const STYLE_DATETIME = 7;
const STYLE_PERCENT = 8;
const STYLE_SUMMARY_LABEL = 9;

function renderCellXml(ref: string, raw: any, colType: SpreadsheetColumnType, isSummaryLabel = false): string {
  const fallbackStyle = isSummaryLabel ? STYLE_SUMMARY_LABEL : STYLE_TEXT;

  if (raw === null || raw === undefined || raw === '') {
    return `<c r="${ref}" t="inlineStr" s="${fallbackStyle}"><is><t></t></is></c>`;
  }

  if (colType === 'integer') {
    const num = Number(raw);
    if (Number.isFinite(num)) {
      return `<c r="${ref}" t="n" s="${STYLE_INTEGER}"><v>${Math.round(num)}</v></c>`;
    }
  } else if (colType === 'number') {
    const num = Number(raw);
    if (Number.isFinite(num)) {
      return `<c r="${ref}" t="n" s="${STYLE_DECIMAL}"><v>${num}</v></c>`;
    }
  } else if (colType === 'currency_inr') {
    const num = Number(raw);
    if (Number.isFinite(num)) {
      return `<c r="${ref}" t="n" s="${STYLE_CURRENCY_INR}"><v>${Number(num.toFixed(2))}</v></c>`;
    }
  } else if (colType === 'currency_usd') {
    const num = Number(raw);
    if (Number.isFinite(num)) {
      return `<c r="${ref}" t="n" s="${STYLE_CURRENCY_USD}"><v>${Number(num.toFixed(2))}</v></c>`;
    }
  } else if (colType === 'percent') {
    const num = Number(raw);
    if (Number.isFinite(num)) {
      return `<c r="${ref}" t="n" s="${STYLE_PERCENT}"><v>${num}</v></c>`;
    }
  } else if (colType === 'date' || colType === 'datetime') {
    const d = parseValidDate(raw);
    if (d) {
      const serial = toExcelSerialDate(d);
      const styleIdx = colType === 'datetime' ? STYLE_DATETIME : STYLE_DATE;
      return `<c r="${ref}" t="n" s="${styleIdx}"><v>${serial.toFixed(6)}</v></c>`;
    }
  } else if (colType === 'boolean') {
    if (typeof raw === 'boolean') {
      return `<c r="${ref}" t="b" s="${STYLE_TEXT}"><v>${raw ? 1 : 0}</v></c>`;
    }
  }

  const text = String(raw);
  return `<c r="${ref}" t="inlineStr" s="${fallbackStyle}"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;
}

function estimateDisplayLength(val: any, colType: SpreadsheetColumnType): number {
  if (val === null || val === undefined) return 0;
  if (colType === 'date') return 12;
  if (colType === 'datetime') return 21;
  if (colType === 'currency_inr' || colType === 'currency_usd') {
    const num = Number(val);
    if (Number.isFinite(num)) return num.toFixed(2).length + 4;
  }
  if (colType === 'integer') {
    const num = Number(val);
    if (Number.isFinite(num)) return String(Math.round(num)).length + 2;
  }
  return String(val).length;
}

function buildWorksheetXml(sheet: SpreadsheetSheetInput, isPrimaryTab: boolean): string {
  const cols = sheet.columns.length > 0 ? sheet.columns : [{ key: 'value', header: 'Value', type: 'string' as const }];
  const maxColWidths = cols.map((c) => Math.max(c.header.length + 4, c.width || 12));

  const rowXmlParts: string[] = [];

  // Row 1: Header
  const headerCells = cols
    .map((col, cIdx) => {
      const ref = `${colIndexToLetters(cIdx)}1`;
      return `<c r="${ref}" t="inlineStr" s="${STYLE_HEADER}"><is><t xml:space="preserve">${escapeXml(col.header)}</t></is></c>`;
    })
    .join('');
  rowXmlParts.push(`<row r="1" ht="22" customHeight="1">${headerCells}</row>`);

  // Data rows (or single informational empty-state row so sheet structure is always valid and non-corrupt)
  if (sheet.rows.length === 0) {
    const ref = `A2`;
    rowXmlParts.push(
      `<row r="2"><c r="${ref}" t="inlineStr" s="${STYLE_TEXT}"><is><t xml:space="preserve">No records matched the active criteria.</t></is></c></row>`
    );
    maxColWidths[0] = Math.max(maxColWidths[0], 40);
  } else {
    for (let rIdx = 0; rIdx < sheet.rows.length; rIdx++) {
      const rowNumber = rIdx + 2;
      const rowData = sheet.rows[rIdx];
      const cellsXml: string[] = [];
      for (let cIdx = 0; cIdx < cols.length; cIdx++) {
        const col = cols[cIdx];
        const colType = col.type || 'string';
        const val = extractCellRawValue(rowData, col, cIdx);
        const estLen = estimateDisplayLength(val, colType);
        if (estLen + 3 > maxColWidths[cIdx]) {
          maxColWidths[cIdx] = Math.min(54, estLen + 3);
        }
        const ref = `${colIndexToLetters(cIdx)}${rowNumber}`;
        cellsXml.push(renderCellXml(ref, val, colType, cIdx === 0 && sheet.name === 'Report Summary'));
      }
      rowXmlParts.push(`<row r="${rowNumber}">${cellsXml.join('')}</row>`);
    }
  }

  const lastRow = Math.max(2, sheet.rows.length + 1);
  const lastCol = colIndexToLetters(cols.length - 1);
  const colsXml = cols
    .map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(56, Math.max(11, maxColWidths[i])).toFixed(1)}" customWidth="1"/>`)
    .join('');

  const freeze = sheet.freezeHeader !== false;
  const sheetViewAttrs = isPrimaryTab ? 'tabSelected="1" workbookViewId="0"' : 'workbookViewId="0"';
  const paneXml = freeze ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : '';

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<dimension ref="A1:${lastCol}${lastRow}"/>` +
    `<sheetViews><sheetView ${sheetViewAttrs}>${paneXml}</sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="18"/>` +
    `<cols>${colsXml}</cols>` +
    `<sheetData>${rowXmlParts.join('')}</sheetData>` +
    `</worksheet>`
  );
}

function buildStylesXml(): string {
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<numFmts count="4">` +
    `<numFmt numFmtId="164" formatCode="&quot;₹&quot;#,##0.00"/>` +
    `<numFmt numFmtId="165" formatCode="&quot;$&quot;#,##0.00"/>` +
    `<numFmt numFmtId="166" formatCode="yyyy-mm-dd"/>` +
    `<numFmt numFmtId="167" formatCode="yyyy-mm-dd hh:mm:ss"/>` +
    `</numFmts>` +
    `<fonts count="2">` +
    `<font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/><family val="2"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/><family val="2"/></font>` +
    `</fonts>` +
    `<fills count="3">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="2">` +
    `<border><left/><right/><top/><bottom/><diagonal/></border>` +
    `<border><left/><right/><top/><bottom style="thin"><color rgb="FF94A3B8"/></bottom><diagonal/></border>` +
    `</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="10">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
    `<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `<xf numFmtId="167" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
    `</cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`
  );
}

// ---- Standard IEEE 802.3 CRC-32 + PKZIP writer with deflate-raw CompressionStream ----

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function deflateRawIfSupported(bytes: Uint8Array): Promise<{ data: Uint8Array; method: number }> {
  if (typeof CompressionStream === 'undefined' || bytes.byteLength < 64) {
    return { data: bytes, method: 0 };
  }
  try {
    const stream = new CompressionStream('deflate-raw');
    const writer = stream.writable.getWriter();
    writer.write(bytes as any);
    writer.close();

    const reader = stream.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
    const compressed = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      compressed.set(c, offset);
      offset += c.byteLength;
    }
    return { data: compressed, method: 8 };
  } catch {
    return { data: bytes, method: 0 };
  }
}

async function buildZipArchive(files: Array<{ path: string; content: Uint8Array }>): Promise<Uint8Array> {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = UTF8_ENCODER.encode(file.path);
    const uncompressed = file.content;
    const checksum = crc32(uncompressed);
    const { data: compressed, method } = await deflateRawIfSupported(uncompressed);

    // Local File Header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // Version needed to extract (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, method, true);
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, compressed.byteLength, true);
    lv.setUint32(22, uncompressed.byteLength, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    // Central Directory Header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, method, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, compressed.byteLength, true);
    cv.setUint32(24, uncompressed.byteLength, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    localParts.push(lfh, compressed);
    centralParts.push(cdh);
    offset += lfh.byteLength + compressed.byteLength;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.byteLength, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalBytes = offset + centralSize + eocd.byteLength;
  const out = new Uint8Array(totalBytes);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.byteLength;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.byteLength;
  }
  out.set(eocd, pos);
  return out;
}

export async function generateXlsxBytes(
  inputSheets: SpreadsheetSheetInput[],
  meta?: SpreadsheetMetadata
): Promise<Uint8Array> {
  const usedSheetNames = new Set<string>();
  const resolvedSheets: Array<SpreadsheetSheetInput & { safeName: string }> = (
    inputSheets.length > 0
      ? inputSheets
      : [{ name: 'Report', columns: [{ key: 'status', header: 'Status', type: 'string' as const }], rows: [] }]
  ).map((s) => ({
    ...s,
    safeName: sanitizeSheetName(s.name, usedSheetNames)
  }));

  if (meta) {
    const summaryRows: Array<[string, any]> = [
      ['Platform', 'Naadferry Music Distribution'],
      ['Report Title', meta.title],
      ['Report Category', meta.category],
      ['Authorized Role', meta.generatedByRole],
      ...(meta.generatedByEmail ? [['Generated By', meta.generatedByEmail] as [string, any]] : []),
      ['Generated At (UTC)', meta.generatedAt],
      ...(meta.filtersSummary ? [['Applied Filters', meta.filtersSummary] as [string, any]] : []),
      ['Record Count', meta.recordCount ?? resolvedSheets[0]?.rows.length ?? 0],
      ...(meta.summaryMetrics || [])
    ];
    resolvedSheets.push({
      name: 'Report Summary',
      safeName: sanitizeSheetName('Report Summary', usedSheetNames),
      columns: [
        { key: 'field', header: 'Field', type: 'string', width: 28 },
        { key: 'value', header: 'Verified Value', type: 'string', width: 44 }
      ],
      rows: summaryRows
    });
  }

  const contentTypeOverrides = resolvedSheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('');

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    contentTypeOverrides +
    `</Types>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbookSheetsXml = resolvedSheets
    .map((s, i) => `<sheet name="${escapeXml(s.safeName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
    .join('');

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets>${workbookSheetsXml}</sheets>` +
    `</workbook>`;

  const sheetRelsXml = resolvedSheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('');

  const stylesRelId = `rId${resolvedSheets.length + 1}`;
  const workbookRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    sheetRelsXml +
    `<Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;

  const archiveFiles: Array<{ path: string; content: Uint8Array }> = [
    { path: '[Content_Types].xml', content: UTF8_ENCODER.encode(contentTypesXml) },
    { path: '_rels/.rels', content: UTF8_ENCODER.encode(rootRelsXml) },
    { path: 'xl/workbook.xml', content: UTF8_ENCODER.encode(workbookXml) },
    { path: 'xl/_rels/workbook.xml.rels', content: UTF8_ENCODER.encode(workbookRelsXml) },
    { path: 'xl/styles.xml', content: UTF8_ENCODER.encode(buildStylesXml()) }
  ];

  for (let i = 0; i < resolvedSheets.length; i++) {
    const sheetXml = buildWorksheetXml(resolvedSheets[i], i === 0);
    archiveFiles.push({
      path: `xl/worksheets/sheet${i + 1}.xml`,
      content: UTF8_ENCODER.encode(sheetXml)
    });
  }

  return buildZipArchive(archiveFiles);
}

export async function buildSpreadsheetResponse(params: {
  format: ExportSpreadsheetFormat;
  filenameBase: string;
  sheets: SpreadsheetSheetInput[];
  meta?: SpreadsheetMetadata;
}): Promise<Response> {
  const safeBase = sanitizeReportFilenameBase(params.filenameBase);

  if (params.format === 'csv') {
    const primarySheet = params.sheets[0] || {
      name: 'Report',
      columns: [{ key: 'status', header: 'Status', type: 'string' }],
      rows: []
    };
    const csvBytes = generateCsvBytes(primarySheet);
    return new Response(csvBytes as any, {
      status: 200,
      headers: {
        'Content-Type': MIME_CSV,
        'Content-Disposition': `attachment; filename="${safeBase}.csv"`,
        'Cache-Control': 'no-store'
      }
    });
  }

  const xlsxBytes = await generateXlsxBytes(params.sheets, params.meta);
  return new Response(xlsxBytes as any, {
    status: 200,
    headers: {
      'Content-Type': MIME_XLSX,
      'Content-Disposition': `attachment; filename="${safeBase}.xlsx"`,
      'Cache-Control': 'no-store'
    }
  });
}
