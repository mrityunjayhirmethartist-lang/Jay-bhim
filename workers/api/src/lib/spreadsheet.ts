// Strict document validation + zero-dependency CSV & XLSX spreadsheet preview utility
// Works natively in Cloudflare Workers (WebCrypto / DecompressionStream) and Node.js 18+.

export const MAX_DOCUMENT_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB (safely within Workers/Postgres inline limit)

export const ALLOWED_DOCUMENT_EXTENSIONS = ['.pdf', '.xlsx', '.xls', '.csv', '.docx', '.doc'] as const;
export type AllowedDocumentExtension = (typeof ALLOWED_DOCUMENT_EXTENSIONS)[number];

export const DOCUMENT_CANONICAL_MIME: Record<AllowedDocumentExtension, string> = {
  '.pdf': 'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.csv': 'text/csv; charset=utf-8',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.doc': 'application/msword'
};

export const DOCUMENT_CATEGORIES = [
  'General',
  'Announcements',
  'Contracts & Agreements',
  'Royalty Statements',
  'Spreadsheets & Reports',
  'Distribution Guides',
  'Marketing Templates',
  'Tax & Compliance'
] as const;

const ALLOWED_MIME_MAP: Record<AllowedDocumentExtension, Set<string>> = {
  '.pdf': new Set(['application/pdf', 'application/x-pdf', 'application/octet-stream', '']),
  '.xlsx': new Set([
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/octet-stream',
    'application/zip',
    ''
  ]),
  '.xls': new Set([
    'application/vnd.ms-excel',
    'application/msexcel',
    'application/x-msexcel',
    'application/octet-stream',
    ''
  ]),
  '.csv': new Set([
    'text/csv',
    'text/plain',
    'application/csv',
    'application/vnd.ms-excel',
    'application/octet-stream',
    ''
  ]),
  '.docx': new Set([
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream',
    'application/zip',
    ''
  ]),
  '.doc': new Set([
    'application/msword',
    'application/vnd.ms-word',
    'application/octet-stream',
    ''
  ])
};

export function extractLowerExtension(fileName: string): string {
  const clean = String(fileName || '').trim().split(/[\\/]/).pop() || '';
  const idx = clean.lastIndexOf('.');
  if (idx <= 0) return '';
  return clean.slice(idx).toLowerCase();
}

export function sanitizeDownloadFilename(name: string): string {
  const base = String(name || 'document').trim().split(/[\\/]/).pop() || 'document';
  return base.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 140) || 'document';
}

export function isSpreadsheetExtension(ext: string): boolean {
  const lower = ext.toLowerCase();
  return lower === '.xlsx' || lower === '.xls' || lower === '.csv';
}

function hasZipMagic(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  return (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
      (bytes[2] === 0x05 && bytes[3] === 0x06) ||
      (bytes[2] === 0x07 && bytes[3] === 0x08))
  );
}

function hasOle2Magic(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false;
  const sig = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  return sig.every((b, i) => bytes[i] === b);
}

function hasPdfMagic(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  // %PDF-
  return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
}

function looksLikeSafeCsvText(bytes: Uint8Array): boolean {
  if (bytes.length === 0) return false;
  const sample = bytes.subarray(0, Math.min(bytes.length, 4096));
  for (let i = 0; i < sample.length; i++) {
    if (sample[i] === 0x00) return false; // Reject binary files disguised as CSV
  }
  const head = new TextDecoder('utf-8').decode(sample.subarray(0, 512)).trimStart().toLowerCase();
  if (
    head.startsWith('<!doctype html') ||
    head.startsWith('<html') ||
    head.startsWith('<script') ||
    head.startsWith('<svg')
  ) {
    return false;
  }
  return true;
}

export function validateDocumentFile(params: {
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}): { ok: true; extension: AllowedDocumentExtension; canonicalMime: string; safeName: string } | { ok: false; error: string } {
  const { fileName, mimeType, bytes } = params;
  const ext = extractLowerExtension(fileName);
  if (!ALLOWED_DOCUMENT_EXTENSIONS.includes(ext as AllowedDocumentExtension)) {
    return {
      ok: false,
      error: `Unsupported file type "${ext || 'unknown'}". Allowed formats: PDF, XLSX, XLS, CSV, DOCX, DOC.`
    };
  }
  const typedExt = ext as AllowedDocumentExtension;
  if (bytes.byteLength === 0) {
    return { ok: false, error: 'Uploaded file is empty.' };
  }
  if (bytes.byteLength > MAX_DOCUMENT_SIZE_BYTES) {
    return { ok: false, error: 'File exceeds the 20 MB maximum upload size limit.' };
  }

  const normalizedMime = String(mimeType || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_MIME_MAP[typedExt].has(normalizedMime)) {
    return {
      ok: false,
      error: `MIME type "${normalizedMime}" does not match the ${typedExt.toUpperCase()} extension.`
    };
  }

  if (typedExt === '.pdf' && !hasPdfMagic(bytes)) {
    return { ok: false, error: 'File content is not a valid PDF document.' };
  }
  if ((typedExt === '.xlsx' || typedExt === '.docx') && !hasZipMagic(bytes)) {
    return { ok: false, error: `File content does not match a valid ${typedExt.toUpperCase()} Office archive.` };
  }
  if ((typedExt === '.xls' || typedExt === '.doc') && !hasOle2Magic(bytes)) {
    return { ok: false, error: `File content does not match a valid legacy ${typedExt.toUpperCase()} document.` };
  }
  if (typedExt === '.csv' && !looksLikeSafeCsvText(bytes)) {
    return { ok: false, error: 'CSV file appears to contain binary or unsafe markup content.' };
  }

  return {
    ok: true,
    extension: typedExt,
    canonicalMime: DOCUMENT_CANONICAL_MIME[typedExt],
    safeName: sanitizeDownloadFilename(fileName)
  };
}

export interface SpreadsheetPreviewResult {
  previewable: boolean;
  format: 'csv' | 'xlsx' | 'xls' | 'other';
  message?: string;
  sheets: string[];
  activeSheet: string;
  headers: string[];
  rows: string[][];
  totalRows: number;
  totalColumns: number;
  truncated: boolean;
}

const MAX_PREVIEW_ROWS = 200;
const MAX_PREVIEW_COLS = 50;
const MAX_DECOMPRESSED_ENTRY_BYTES = 18 * 1024 * 1024;

function detectCsvDelimiter(firstLine: string): string {
  const candidates = [',', ';', '\t'];
  let best = ',';
  let bestCount = -1;
  for (const d of candidates) {
    const count = firstLine.split(d).length - 1;
    if (count > bestCount) {
      best = d;
      bestCount = count;
    }
  }
  return best;
}

export function parseCsvPreview(bytes: Uint8Array): SpreadsheetPreviewResult {
  const raw = new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
  if (!raw.trim()) {
    return {
      previewable: true,
      format: 'csv',
      message: 'The CSV file is empty.',
      sheets: ['Sheet1'],
      activeSheet: 'Sheet1',
      headers: [],
      rows: [],
      totalRows: 0,
      totalColumns: 0,
      truncated: false
    };
  }

  const firstNewline = raw.search(/\r?\n/);
  const delimiter = detectCsvDelimiter(firstNewline >= 0 ? raw.slice(0, firstNewline) : raw);

  const allRows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && raw[i + 1] === '\n') i++;
      row.push(field.trim());
      field = '';
      if (row.some((c) => c.length > 0)) {
        allRows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) {
      allRows.push(row);
    }
  }

  const maxCols = Math.min(
    MAX_PREVIEW_COLS,
    allRows.reduce((m, r) => Math.max(m, r.length), 0)
  );
  const rawHeaders = allRows[0] || [];
  const dataRows = allRows.slice(1);
  const truncated = dataRows.length > MAX_PREVIEW_ROWS || rawHeaders.length > MAX_PREVIEW_COLS;

  const headers = Array.from({ length: maxCols }, (_, i) => rawHeaders[i] || `Column ${i + 1}`);
  const rows = dataRows.slice(0, MAX_PREVIEW_ROWS).map((r) =>
    Array.from({ length: maxCols }, (_, i) => r[i] ?? '')
  );

  return {
    previewable: true,
    format: 'csv',
    sheets: ['CSV Data'],
    activeSheet: 'CSV Data',
    headers,
    rows,
    totalRows: dataRows.length,
    totalColumns: maxCols,
    truncated
  };
}

// ---- Minimal ZIP + XML reader for .xlsx using Web API DecompressionStream('deflate-raw') ----

interface ZipEntry {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

function readUint16LE(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function readUint32LE(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

function parseZipDirectory(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Find End of Central Directory (EOCD) signature 0x06054b50
  const minOffset = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (readUint32LE(view, i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) return [];

  const totalEntries = readUint16LE(view, eocdOffset + 10);
  const cdOffset = readUint32LE(view, eocdOffset + 16);
  const decoder = new TextDecoder('utf-8');
  const entries: ZipEntry[] = [];

  let offset = cdOffset;
  for (let i = 0; i < totalEntries && offset + 46 <= bytes.length; i++) {
    if (readUint32LE(view, offset) !== 0x02014b50) break;
    const compressionMethod = readUint16LE(view, offset + 10);
    const compressedSize = readUint32LE(view, offset + 20);
    const uncompressedSize = readUint32LE(view, offset + 24);
    const nameLen = readUint16LE(view, offset + 28);
    const extraLen = readUint16LE(view, offset + 30);
    const commentLen = readUint16LE(view, offset + 32);
    const localHeaderOffset = readUint32LE(view, offset + 42);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen));
    entries.push({ name, compressionMethod, compressedSize, uncompressedSize, localHeaderOffset });
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function readZipEntryText(bytes: Uint8Array, entry: ZipEntry): Promise<string | null> {
  if (entry.uncompressedSize > MAX_DECOMPRESSED_ENTRY_BYTES) {
    throw new Error('Spreadsheet XML entry exceeds safe preview size limit.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lfh = entry.localHeaderOffset;
  if (lfh + 30 > bytes.length || readUint32LE(view, lfh) !== 0x04034b50) return null;
  const nameLen = readUint16LE(view, lfh + 26);
  const extraLen = readUint16LE(view, lfh + 28);
  const dataStart = lfh + 30 + nameLen + extraLen;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > bytes.length) return null;
  const compressed = bytes.subarray(dataStart, dataEnd);

  if (entry.compressionMethod === 0) {
    return new TextDecoder('utf-8').decode(compressed);
  }
  if (entry.compressionMethod === 8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Deflate decompression is not supported in this runtime.');
    }
    const stream = new DecompressionStream('deflate-raw');
    const writer = stream.writable.getWriter();
    writer.write(compressed as any);
    writer.close();
    const reader = stream.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > MAX_DECOMPRESSED_ENTRY_BYTES) {
          reader.cancel().catch(() => null);
          throw new Error('Spreadsheet decompressed content exceeds safe preview limit.');
        }
        chunks.push(value);
      }
    }
    const out = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) {
      out.set(c, pos);
      pos += c.byteLength;
    }
    return new TextDecoder('utf-8').decode(out);
  }
  return null;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, '&');
}

function colLettersToIndex(ref: string): number {
  const letters = (ref.match(/^[A-Za-z]+/)?.[0] || '').toUpperCase();
  if (!letters) return -1;
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function parseSharedStrings(xml: string | null): string[] {
  if (!xml) return [];
  const results: string[] = [];
  const siMatches = xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g);
  for (const m of siMatches) {
    const inner = m[1];
    let combined = '';
    for (const t of inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) {
      combined += decodeXmlEntities(t[1]);
    }
    results.push(combined);
  }
  return results;
}

function parseWorkbookSheets(
  workbookXml: string | null,
  relsXml: string | null
): Array<{ name: string; target: string }> {
  if (!workbookXml) return [{ name: 'Sheet1', target: 'xl/worksheets/sheet1.xml' }];
  const relMap = new Map<string, string>();
  if (relsXml) {
    for (const m of relsXml.matchAll(/<Relationship\b[^>]*\/>/g)) {
      const tag = m[0];
      const id = tag.match(/\bId="([^"]+)"/)?.[1];
      const target = tag.match(/\bTarget="([^"]+)"/)?.[1];
      if (id && target) {
        const clean = target.replace(/^\/+/, '');
        relMap.set(id, clean.startsWith('xl/') ? clean : `xl/${clean}`);
      }
    }
  }
  const sheets: Array<{ name: string; target: string }> = [];
  let idx = 1;
  for (const m of workbookXml.matchAll(/<sheet\b([^>]*?)\/?>(?:<\/sheet>)?/g)) {
    const attrs = m[1];
    const name = decodeXmlEntities(attrs.match(/\bname="([^"]+)"/)?.[1] || `Sheet${idx}`);
    const rid = attrs.match(/\br:id="([^"]+)"/)?.[1];
    const target = (rid && relMap.get(rid)) || `xl/worksheets/sheet${idx}.xml`;
    sheets.push({ name, target });
    idx++;
  }
  return sheets.length > 0 ? sheets : [{ name: 'Sheet1', target: 'xl/worksheets/sheet1.xml' }];
}

function parseWorksheetXml(xml: string, sharedStrings: string[]): string[][] {
  const rows: string[][] = [];
  for (const rowMatch of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const rowXml = rowMatch[1];
    const cells: string[] = [];
    let nextCol = 0;
    for (const cellMatch of rowXml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2] || '';
      const ref = attrs.match(/\br="([^"]+)"/)?.[1] || '';
      const type = attrs.match(/\bt="([^"]+)"/)?.[1] || '';
      const colIdx = ref ? colLettersToIndex(ref) : nextCol;
      if (colIdx >= MAX_PREVIEW_COLS) continue;
      while (cells.length < colIdx) cells.push('');

      let val = '';
      if (type === 'inlineStr') {
        for (const t of inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) {
          val += decodeXmlEntities(t[1]);
        }
      } else {
        const vMatch = inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        const rawV = vMatch ? decodeXmlEntities(vMatch[1]) : '';
        if (type === 's') {
          const sIdx = Number(rawV);
          val = Number.isInteger(sIdx) && sIdx >= 0 && sIdx < sharedStrings.length ? sharedStrings[sIdx] : '';
        } else if (type === 'b') {
          val = rawV === '1' ? 'TRUE' : 'FALSE';
        } else {
          val = rawV;
        }
      }
      cells[colIdx] = val.trim();
      nextCol = colIdx + 1;
    }
    if (cells.some((c) => c.length > 0)) {
      rows.push(cells);
    }
    if (rows.length >= MAX_PREVIEW_ROWS + 2) break;
  }
  return rows;
}

export async function parseXlsxPreview(bytes: Uint8Array, requestedSheet?: string): Promise<SpreadsheetPreviewResult> {
  const entries = parseZipDirectory(bytes);
  const entryMap = new Map(entries.map((e) => [e.name.replace(/^\/+/, ''), e]));

  const workbookEntry = entryMap.get('xl/workbook.xml');
  const relsEntry = entryMap.get('xl/_rels/workbook.xml.rels');
  const sstEntry = entryMap.get('xl/sharedStrings.xml');

  const [workbookXml, relsXml, sstXml] = await Promise.all([
    workbookEntry ? readZipEntryText(bytes, workbookEntry) : Promise.resolve(null),
    relsEntry ? readZipEntryText(bytes, relsEntry) : Promise.resolve(null),
    sstEntry ? readZipEntryText(bytes, sstEntry) : Promise.resolve(null)
  ]);

  const sheets = parseWorkbookSheets(workbookXml, relsXml);
  const selected =
    (requestedSheet && sheets.find((s) => s.name === requestedSheet)) || sheets[0];
  const sheetEntry = entryMap.get(selected.target) || entryMap.get('xl/worksheets/sheet1.xml');

  if (!sheetEntry) {
    return {
      previewable: false,
      format: 'xlsx',
      message: 'Could not locate worksheet data inside this XLSX file. Download the original file to inspect it.',
      sheets: sheets.map((s) => s.name),
      activeSheet: selected.name,
      headers: [],
      rows: [],
      totalRows: 0,
      totalColumns: 0,
      truncated: false
    };
  }

  const sheetXml = (await readZipEntryText(bytes, sheetEntry)) || '';
  const sharedStrings = parseSharedStrings(sstXml);
  const allRows = parseWorksheetXml(sheetXml, sharedStrings);

  if (allRows.length === 0) {
    return {
      previewable: true,
      format: 'xlsx',
      message: 'This worksheet contains no readable data rows.',
      sheets: sheets.map((s) => s.name),
      activeSheet: selected.name,
      headers: [],
      rows: [],
      totalRows: 0,
      totalColumns: 0,
      truncated: false
    };
  }

  const maxCols = Math.min(
    MAX_PREVIEW_COLS,
    allRows.reduce((m, r) => Math.max(m, r.length), 0)
  );
  const rawHeaders = allRows[0] || [];
  const dataRows = allRows.slice(1);
  const truncated = dataRows.length > MAX_PREVIEW_ROWS || rawHeaders.length > MAX_PREVIEW_COLS;

  const headers = Array.from({ length: maxCols }, (_, i) => rawHeaders[i] || `Column ${i + 1}`);
  const rows = dataRows.slice(0, MAX_PREVIEW_ROWS).map((r) =>
    Array.from({ length: maxCols }, (_, i) => r[i] ?? '')
  );

  return {
    previewable: true,
    format: 'xlsx',
    sheets: sheets.map((s) => s.name),
    activeSheet: selected.name,
    headers,
    rows,
    totalRows: dataRows.length,
    totalColumns: maxCols,
    truncated
  };
}

export async function generateSpreadsheetPreview(
  bytes: Uint8Array,
  extension: string,
  requestedSheet?: string
): Promise<SpreadsheetPreviewResult> {
  const ext = extension.toLowerCase();
  if (ext === '.csv') {
    return parseCsvPreview(bytes);
  }
  if (ext === '.xlsx') {
    try {
      return await parseXlsxPreview(bytes, requestedSheet);
    } catch (err: any) {
      return {
        previewable: false,
        format: 'xlsx',
        message: err?.message || 'Unable to parse XLSX workbook for preview. You can still download the original file.',
        sheets: [],
        activeSheet: '',
        headers: [],
        rows: [],
        totalRows: 0,
        totalColumns: 0,
        truncated: false
      };
    }
  }
  if (ext === '.xls') {
    return {
      previewable: false,
      format: 'xls',
      message:
        'Legacy binary Excel (.xls) files cannot be previewed inline without third-party converters. Download the original file directly, or upload an .xlsx / .csv version for live in-app preview.',
      sheets: [],
      activeSheet: '',
      headers: [],
      rows: [],
      totalRows: 0,
      totalColumns: 0,
      truncated: false
    };
  }
  return {
    previewable: false,
    format: 'other',
    message: 'Inline table preview is only available for spreadsheet files (.xlsx and .csv). Download the original file to view it.',
    sheets: [],
    activeSheet: '',
    headers: [],
    rows: [],
    totalRows: 0,
    totalColumns: 0,
    truncated: false
  };
}
