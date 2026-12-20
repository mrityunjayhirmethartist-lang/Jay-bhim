import { MonthlyRoyalty, TrackRoyalty } from '../types';

export interface RoyaltyExportMeta {
  artistName: string;
  artistEmail: string;
  scopeLabel: string;
  statusFilter: string;
  generatedAtIso: string;
}

export function filterMonthlyRoyalties(
  records: MonthlyRoyalty[],
  options: { month?: string; fromMonth?: string; toMonth?: string; status?: string }
): MonthlyRoyalty[] {
  const cleanMonth = (options.month || '').trim();
  const cleanFrom = (options.fromMonth || '').trim();
  const cleanTo = (options.toMonth || '').trim();
  const cleanStatus = (options.status || '').trim();

  return records
    .filter((item) => {
      if (cleanMonth && item.month !== cleanMonth) return false;
      if (cleanFrom && item.month < cleanFrom) return false;
      if (cleanTo && item.month > cleanTo) return false;
      if (cleanStatus && cleanStatus.toLowerCase() !== 'all' && item.status.toLowerCase() !== cleanStatus.toLowerCase()) {
        return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => a.month.localeCompare(b.month));
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  return `"${str.replace(/"/g, '""')}"`;
}

export function generateRoyaltyCsv(records: MonthlyRoyalty[]): string {
  const headers = [
    'Statement ID',
    'Month Code',
    'Reporting Cycle',
    'Status',
    'Verified Streams',
    'Gross Royalty (INR)',
    'Artist Net Share (INR)',
    'Avg RPM (INR)',
    'Spotify (INR)',
    'Apple Music (INR)',
    'YouTube Music (INR)',
    'JioSaavn (INR)',
    'Amazon Music (INR)',
    'Other DSPs (INR)',
    'Settlement Date'
  ];

  const rows = records.map((r) => {
    const rpm = r.streams > 0 ? (r.netRoyalty / r.streams) * 1000 : 0;
    return [
      r.statementId,
      r.month,
      r.monthLabel,
      r.status,
      r.streams,
      r.grossRoyalty.toFixed(2),
      r.netRoyalty.toFixed(2),
      rpm.toFixed(2),
      r.spotify.toFixed(2),
      r.appleMusic.toFixed(2),
      r.youtubeMusic.toFixed(2),
      r.jioSaavn.toFixed(2),
      r.amazonMusic.toFixed(2),
      r.otherDSPs.toFixed(2),
      r.payoutDate || 'In Clearance Pipeline'
    ];
  });

  if (records.length > 0) {
    const totals = records.reduce(
      (acc, r) => {
        acc.streams += r.streams || 0;
        acc.gross += r.grossRoyalty || 0;
        acc.net += r.netRoyalty || 0;
        acc.spotify += r.spotify || 0;
        acc.apple += r.appleMusic || 0;
        acc.youtube += r.youtubeMusic || 0;
        acc.jio += r.jioSaavn || 0;
        acc.amazon += r.amazonMusic || 0;
        acc.other += r.otherDSPs || 0;
        return acc;
      },
      { streams: 0, gross: 0, net: 0, spotify: 0, apple: 0, youtube: 0, jio: 0, amazon: 0, other: 0 }
    );
    const totalRpm = totals.streams > 0 ? (totals.net / totals.streams) * 1000 : 0;
    rows.push([
      'SUMMARY TOTAL',
      '',
      `${records.length} Month(s)`,
      '',
      totals.streams,
      totals.gross.toFixed(2),
      totals.net.toFixed(2),
      totalRpm.toFixed(2),
      totals.spotify.toFixed(2),
      totals.apple.toFixed(2),
      totals.youtube.toFixed(2),
      totals.jio.toFixed(2),
      totals.amazon.toFixed(2),
      totals.other.toFixed(2),
      ''
    ]);
  }

  return [headers.map(escapeCsvCell).join(','), ...rows.map((row) => row.map(escapeCsvCell).join(','))].join('\n');
}

function pdfEscape(str: string): string {
  return String(str || '')
    .replace(/[^\x20-\x7e]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function formatInrPlain(amount: number): string {
  return Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

/**
 * Pure TypeScript, zero-dependency PDF 1.4 generator for Cloudflare Workers (replaces pdfkit).
 * Uses built-in Helvetica / Helvetica-Bold PDF Type1 standard fonts.
 */
export function generateRoyaltyPdfBytes(
  records: MonthlyRoyalty[],
  topTracks: TrackRoyalty[],
  meta: RoyaltyExportMeta
): Uint8Array {
  const totals = records.reduce(
    (acc, r) => {
      acc.streams += r.streams || 0;
      acc.gross += r.grossRoyalty || 0;
      acc.net += r.netRoyalty || 0;
      return acc;
    },
    { streams: 0, gross: 0, net: 0 }
  );

  const pagesContent: string[] = [];
  let cmds: string[] = [];
  let y = 780;

  const pushText = (text: string, x: number, curY: number, size: number, bold = false, rgb = '0.06 0.09 0.16') => {
    const font = bold ? '/F2' : '/F1';
    cmds.push(`BT ${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x} ${curY} Tm (${pdfEscape(text)}) Tj ET`);
  };

  const drawHeader = () => {
    cmds = [];
    // Dark banner
    cmds.push('0.043 0.075 0.161 rg 40 730 515 72 re f');
    pushText('RUDRAATMAA Music Distribution', 56, 782, 9, true, '0.961 0.620 0.043');
    pushText('Monthly Royalty Earnings Summary', 56, 762, 16, true, '1 1 1');
    pushText(
      `Account: ${meta.artistName} (${meta.artistEmail}) | Period: ${meta.scopeLabel} | Status: ${meta.statusFilter}`,
      56,
      742,
      8.5,
      false,
      '0.58 0.64 0.72'
    );
    y = 708;
  };

  const nextPageIfNeeded = (neededHeight: number) => {
    if (y - neededHeight < 65) {
      pagesContent.push(cmds.join('\n'));
      drawHeader();
    }
  };

  drawHeader();

  // Summary Metrics Row
  pushText(
    `Net Artist Earnings: INR ${formatInrPlain(totals.net)}   |   Gross Pool: INR ${formatInrPlain(totals.gross)}   |   Streams: ${Math.round(totals.streams)}`,
    40,
    y,
    10,
    true,
    '0.06 0.09 0.16'
  );
  y -= 24;

  // Table header
  cmds.push('0.059 0.090 0.165 rg 40 ' + (y - 4) + ' 515 18 re f');
  pushText('Period', 46, y, 8.5, true, '1 1 1');
  pushText('Statement Ref', 120, y, 8.5, true, '1 1 1');
  pushText('Status', 235, y, 8.5, true, '1 1 1');
  pushText('Streams', 310, y, 8.5, true, '1 1 1');
  pushText('Gross (INR)', 385, y, 8.5, true, '1 1 1');
  pushText('Net (INR)', 470, y, 8.5, true, '1 1 1');
  y -= 22;

  if (records.length === 0) {
    pushText('No royalty statements match the selected period or status filter.', 46, y, 9, false, '0.4 0.45 0.52');
    y -= 22;
  } else {
    for (const r of records) {
      nextPageIfNeeded(20);
      pushText(r.monthLabel || r.month, 46, y, 8.5, true);
      pushText(r.statementId || '', 120, y, 8.5, false);
      pushText(r.status || 'Cleared', 235, y, 8.5, false);
      pushText(String(Math.round(r.streams || 0)), 310, y, 8.5, false);
      pushText(formatInrPlain(r.grossRoyalty || 0), 385, y, 8.5, false);
      pushText(formatInrPlain(r.netRoyalty || 0), 470, y, 8.5, true, '0.02 0.47 0.34');
      y -= 18;
    }
  }

  if (topTracks && topTracks.length > 0) {
    y -= 12;
    nextPageIfNeeded(40);
    pushText('Catalog Top Tracks Overview', 40, y, 11, true);
    y -= 18;
    for (const trk of topTracks.slice(0, 10)) {
      nextPageIfNeeded(18);
      pushText(`${trk.title} (${trk.topPlatform}) - ${trk.streams} streams - INR ${formatInrPlain(trk.royalties)}`, 46, y, 8.5);
      y -= 16;
    }
  }

  pushText(`Generated UTC: ${meta.generatedAtIso} | RUDRAATMAA Music Distribution`, 40, 42, 7.5, false, '0.45 0.50 0.58');
  pagesContent.push(cmds.join('\n'));

  // Build valid PDF 1.4 object graph
  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length; // 1-indexed
  };

  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pagesPlaceholderId = addObj(''); // filled after page objects

  const pageIds: number[] = [];
  for (const streamText of pagesContent) {
    const contentId = addObj(`<< /Length ${streamText.length} >>\nstream\n${streamText}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesPlaceholderId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[pagesPlaceholderId - 1] = `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesPlaceholderId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}
