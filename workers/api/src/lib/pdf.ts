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
    pushText('Naadferry Music Distribution', 56, 782, 9, true, '0.961 0.620 0.043');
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

  pushText(`Generated UTC: ${meta.generatedAtIso} | Naadferry Music Distribution`, 40, 42, 7.5, false, '0.45 0.50 0.58');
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

export function generatePersonalizedLouPdfBytes(
  profile: Record<string, any>,
  user: { email: string; fullName?: string },
  effectiveDate: string
): Uint8Array {
  const licensorName = String(profile.displayName || profile.stageName || user.fullName || user.email || 'Licensor Name').trim();
  const signatoryName = String(profile.signatoryName || user.fullName || licensorName).trim();
  const parentName = String(profile.parentName || profile.careOfName || '').trim();
  const streetArea = String(profile.street || profile.address || profile.villageArea || 'Registered Address').trim();
  const postOffice = String(profile.postOffice || '').trim();
  const city = String(profile.city || 'City').trim();
  const state = String(profile.state || 'State').trim();
  const pinCode = String(profile.pinCode || profile.zipCode || '000000').trim();
  const emailId = String(user.email || profile.email || 'artist@naadferry.online').trim();
  const mobileNo = String(profile.mobile || profile.phone || '+91 9876543210').trim();

  let dateFormatted = effectiveDate || new Date().toISOString().split('T')[0];
  if (dateFormatted.includes('-') && dateFormatted.split('-')[0].length === 4) {
    const [yyyy, mm, dd] = dateFormatted.split('T')[0].split('-');
    dateFormatted = `${dd}-${mm}-${yyyy}`;
  }

  const addressLine1 = parentName ? `${signatoryName} C/O ${parentName}` : signatoryName;
  const addressLine2 = postOffice ? `${streetArea}, Post Office: ${postOffice}` : streetArea;
  const addressLine3 = `${city}, ${state} – ${pinCode}, India`;

  const docTypeName = profile.accountType === 'label' ? 'Label Agreement' : 'Artist Agreement';

  const page1Content = [
    `BT /F2 10 Tf 0.06 0.09 0.16 rg 40 820 Tm (${pdfEscape(docTypeName)}) Tj ET`,
    `BT /F2 11 Tf 0.06 0.09 0.16 rg 40 800 Tm (CONFIDENTIAL DOCUMENT) Tj ET`,
    `BT /F2 10 Tf 0.06 0.09 0.16 rg 40 765 Tm (From:) Tj ET`,
    `BT /F1 9.5 Tf 0.06 0.09 0.16 rg 40 750 Tm (${pdfEscape(licensorName)}) Tj ET`,
    `BT /F1 9.5 Tf 0.06 0.09 0.16 rg 40 736 Tm (${pdfEscape(addressLine1)}) Tj ET`,
    `BT /F1 9.5 Tf 0.06 0.09 0.16 rg 40 722 Tm (${pdfEscape(addressLine2)}) Tj ET`,
    `BT /F1 9.5 Tf 0.06 0.09 0.16 rg 40 708 Tm (${pdfEscape(addressLine3)}) Tj ET`,

    `BT /F2 10 Tf 0.06 0.09 0.16 rg 40 672 Tm (To,) Tj ET`,
    `BT /F2 9.5 Tf 0.06 0.09 0.16 rg 40 658 Tm (NAADFERRY) Tj ET`,
    `BT /F1 9.5 Tf 0.06 0.09 0.16 rg 40 644 Tm (Global Music Distribution & Publishing Division) Tj ET`,
    `BT /F1 9.5 Tf 0.06 0.09 0.16 rg 40 630 Tm (New Delhi, Delhi - 110001, India) Tj ET`,

    `BT /F2 12 Tf 0.043 0.075 0.161 rg 40 594 Tm (Subject: Letter of Understanding (LOU)) Tj ET`,
    `0.059 0.09 0.165 rg 40 586 515 1.5 re f`,

    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 558 Tm (I hereby declare that ${pdfEscape(licensorName)} owns or legally controls the exclusive) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 546 Tm (worldwide copyright and distribution rights of the Music Content (Audio and Audio-Video Tracks)) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 534 Tm (which we are submitting for distribution by NAADFERRY, and I have obtained written consent of) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 522 Tm (all the artists and contributors involved in all of our Music Content releases, including but not) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 510 Tm (limited to Singer, Lyricist, Music Director, Composer, Producer, etc. I will be solely responsible for) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 498 Tm (any legal action, claim, or ramifications against any of the distributed work attributable to our) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 486 Tm (content.) Tj ET`,

    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 458 Tm (I hereby grant rights to NAADFERRY to distribute and monetize the Music Content across any) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 446 Tm (and all platforms and services, including but not limited to CRBT, IVR Full Tracks (Operator) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 434 Tm (Based), OTT platforms (International and Domestic), Streaming Services, Video) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 422 Tm (Streaming/Download, YouTube Music, YouTube Content ID / UGC Monetization, Instagram Reels) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 410 Tm (and social video platforms, Public Performance, Performing Right Society (PRS) and the) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 398 Tm (Mechanical-Copyright Protection Society (MCPS) collections (subject to applicable rules and) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 386 Tm (mandates), across various services and telecom operators for the territory of Worldwide, on the) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 374 Tm (terms detailed below.) Tj ET`,

    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 346 Tm (The Licensor / Artist / Label hereby grants NAADFERRY an exclusive worldwide license for) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 334 Tm (the distribution, administration, and monetization of the agreed Music Catalogue (covering all) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 322 Tm (agreed past and new future releases), effective from date ${dateFormatted}. Copyright ownership) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 310 Tm (shall remain with its rightful owner unless separately assigned in writing.) Tj ET`,

    `BT /F2 9 Tf 0.06 0.09 0.16 rg 40 282 Tm (Revenue Share & Payouts) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 165 282 Tm (– Royalties and net receipts shall be shared and paid according to) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 270 Tm (the mutually agreed commercial terms between the parties.) Tj ET`,

    `BT /F2 9 Tf 0.06 0.09 0.16 rg 40 242 Tm (Termination & Takedown) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 152 242 Tm (– Either party may terminate this music distribution agreement by) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 230 Tm (providing a minimum 60 days' advance written notice to the other party. Upon receipt of valid) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 218 Tm (notice, NAADFERRY will process the termination request and submit takedown requests to) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 206 Tm (remove all content from digital platforms within 90 days from the date of notice, subject to third-) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 194 Tm (party platform processing timelines.) Tj ET`,

    `0.5 0.5 0.5 rg 40 60 515 0.5 re f`,
    `BT /F1 8 Tf 0.45 0.50 0.58 rg 40 45 Tm (NAADFERRY — Letter of Understanding (LOU)) Tj ET`,
    `BT /F1 8 Tf 0.45 0.50 0.58 rg 490 45 Tm (Page 1 of 2) Tj ET`
  ].join('\n');

  const page2Content = [
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 780 Tm (Term) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 64 780 Tm (– This LOU is valid from the Date of Signing of this Document for a period of two (2)) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 768 Tm (years and will be auto-renewed for another two (2) years if not requested for termination in) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 756 Tm (writing by either party on or before one (1) month prior to the expiry of this document.) Tj ET`,

    `BT /F2 9.5 Tf 0.06 0.09 0.16 rg 40 714 Tm (ACCEPTED AND AGREED — LICENSOR / RIGHTS HOLDER) Tj ET`,
    `BT /F2 9.5 Tf 0.06 0.09 0.16 rg 40 700 Tm (${pdfEscape(licensorName)}) Tj ET`,
    `0.059 0.09 0.165 rg 40 692 230 1 re f`,

    `BT /F2 9 Tf 0.06 0.09 0.16 rg 40 670 Tm (Authorized Signatory) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 655 Tm (Name: ${pdfEscape(signatoryName)}) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 640 Tm (Email ID: ${pdfEscape(emailId)}) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 625 Tm (Mobile No: ${pdfEscape(mobileNo)}) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 610 Tm (Place: ${pdfEscape(city)}, ${pdfEscape(state)} – ${pdfEscape(pinCode)}, India) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 40 595 Tm (Date: ${dateFormatted}) Tj ET`,

    `BT /F2 9.5 Tf 0.06 0.09 0.16 rg 310 714 Tm (ACCEPTED AND AGREED — NAADFERRY / LICENSEE) Tj ET`,
    `BT /F2 9.5 Tf 0.06 0.09 0.16 rg 310 700 Tm (NAADFERRY) Tj ET`,
    `0.059 0.09 0.165 rg 310 692 230 1 re f`,

    `BT /F2 9 Tf 0.06 0.09 0.16 rg 310 670 Tm (Authorized Signatory) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 310 655 Tm (Name: Authorized Signatory) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 310 640 Tm (Email ID: support@naadferry.online) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 310 625 Tm (Mobile No: +91 9876543210) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 310 610 Tm (Place: New Delhi, Delhi – 110001, India) Tj ET`,
    `BT /F1 9 Tf 0.08 0.11 0.18 rg 310 595 Tm (Date: ${dateFormatted}) Tj ET`,

    `0.5 0.5 0.5 rg 40 550 515 0.5 re f`,

    `BT /F1 8.5 Tf 0.08 0.11 0.18 rg 40 510 Tm (I hereby declare that the details furnished above are true and correct to the best of my knowledge and belief and) Tj ET`,
    `BT /F1 8.5 Tf 0.08 0.11 0.18 rg 40 496 Tm (I undertake the responsibility to inform you of any changes therein, immediately.) Tj ET`,

    `0.5 0.5 0.5 rg 40 60 515 0.5 re f`,
    `BT /F1 8 Tf 0.45 0.50 0.58 rg 40 45 Tm (NAADFERRY — Letter of Understanding (LOU)) Tj ET`,
    `BT /F1 8 Tf 0.45 0.50 0.58 rg 490 45 Tm (Page 2 of 2) Tj ET`
  ].join('\n');

  const pagesContent = [page1Content, page2Content];

  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pagesPlaceholderId = addObj('');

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

