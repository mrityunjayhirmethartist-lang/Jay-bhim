import { describe, expect, it } from 'vitest';
import {
  buildSpreadsheetResponse,
  generateCsvBytes,
  generateCsvText,
  generateXlsxBytes,
  MIME_CSV,
  MIME_XLSX,
  sanitizeSheetName,
  validateExportFormat
} from '../src/lib/xlsxGenerator';
import { parseCsvPreview, parseXlsxPreview } from '../src/lib/spreadsheet';
import {
  ARTIST_REPORT_CATALOG,
  ROYALTY_COLUMNS,
  SUPER_ADMIN_REPORT_CATALOG,
  buildComplianceReportSpec,
  buildForecastExportSpec,
  buildRoyaltyRows
} from '../src/lib/reportingService';
import type { MonthlyRoyalty, StoredUser } from '../src/types';

function assertZipMagic(bytes: Uint8Array) {
  expect(bytes.length).toBeGreaterThan(100);
  expect(bytes[0]).toBe(0x50); // 'P'
  expect(bytes[1]).toBe(0x4b); // 'K'
  expect(bytes[2]).toBe(0x03);
  expect(bytes[3]).toBe(0x04);
}

describe('Universal Spreadsheet Engine (OOXML .xlsx & UTF-8 BOM .csv)', () => {
  it('validates spreadsheet-only formats and rejects non-spreadsheet formats', () => {
    expect(validateExportFormat(undefined, 'xlsx')).toEqual({ ok: true, format: 'xlsx' });
    expect(validateExportFormat('', 'xlsx')).toEqual({ ok: true, format: 'xlsx' });
    expect(validateExportFormat('XLSX', 'xlsx')).toEqual({ ok: true, format: 'xlsx' });
    expect(validateExportFormat('csv', 'xlsx')).toEqual({ ok: true, format: 'csv' });

    for (const forbidden of ['pdf', 'json', 'html', 'txt', 'xml', 'docx']) {
      const res = validateExportFormat(forbidden, 'xlsx');
      expect(res.ok).toBe(false);
    }
  });

  it('generates valid multi-sheet XLSX with Unicode/Hindi text, currency/date/numeric formatting, and Summary sheet', async () => {
    const bytes = await generateXlsxBytes(
      [
        {
          name: 'Catalog Releases / लिस्ट',
          columns: [
            { key: 'id', header: 'Release ID', type: 'string', width: 20 },
            { key: 'title', header: 'Title (Hindi/English)', type: 'string', width: 32 },
            { key: 'streams', header: 'Verified Streams', type: 'integer', width: 16 },
            { key: 'netINR', header: 'Net Royalty (INR)', type: 'currency_inr', width: 20 },
            { key: 'netUSD', header: 'USD Share', type: 'currency_usd', width: 14 },
            { key: 'releaseDate', header: 'Release Date', type: 'date', width: 14 }
          ],
          rows: [
            {
              id: 'rel_101',
              title: 'नादफेरी भक्ति गीत — Classical Morning',
              streams: 125430,
              netINR: 9450.75,
              netUSD: 112.5,
              releaseDate: '2026-04-15'
            },
            {
              id: 'rel_102',
              title: 'रंग दे बसंती (Acoustic Mix)',
              streams: 8400,
              netINR: 620.1,
              netUSD: 7.45,
              releaseDate: '2026-05-01'
            }
          ]
        }
      ],
      {
        title: 'Release Catalog Workbook',
        category: 'releases',
        generatedByRole: 'SUPER_ADMIN',
        generatedByEmail: 'admin@naadferry.in',
        generatedAt: '2026-12-26T10:00:00.000Z',
        filtersSummary: 'All Verified Records',
        recordCount: 2,
        summaryMetrics: [['Total Releases', 2]]
      }
    );

    assertZipMagic(bytes);

    const parsedPrimary = await parseXlsxPreview(bytes);
    expect(parsedPrimary.previewable).toBe(true);
    expect(parsedPrimary.format).toBe('xlsx');
    expect(parsedPrimary.sheets.length).toBe(2);
    expect(parsedPrimary.sheets[1]).toBe('Report Summary');
    expect(parsedPrimary.headers).toEqual([
      'Release ID',
      'Title (Hindi/English)',
      'Verified Streams',
      'Net Royalty (INR)',
      'USD Share',
      'Release Date'
    ]);
    expect(parsedPrimary.totalRows).toBe(2);
    expect(parsedPrimary.rows[0][0]).toBe('rel_101');
    expect(parsedPrimary.rows[0][1]).toBe('नादफेरी भक्ति गीत — Classical Morning');
    expect(parsedPrimary.rows[0][2]).toBe('125430');
    expect(parsedPrimary.rows[0][3]).toBe('9450.75');
    expect(parsedPrimary.rows[1][1]).toBe('रंग दे बसंती (Acoustic Mix)');

    const parsedSummary = await parseXlsxPreview(bytes, 'Report Summary');
    expect(parsedSummary.previewable).toBe(true);
    const flatSummary = parsedSummary.rows.map((r) => `${r[0]}=${r[1]}`).join('\n');
    expect(flatSummary).toContain('Platform=Naadferry Music Distribution');
    expect(flatSummary).toContain('Authorized Role=SUPER_ADMIN');
    expect(flatSummary).toContain('Record Count=2');
  });

  it('generates UTF-8 BOM CSV with Devanagari preservation and spreadsheet formula-injection neutralization', async () => {
    const sheet = {
      name: 'Safety Check',
      columns: [
        { key: 'title', header: 'Track Title', type: 'string' as const },
        { key: 'formulaTest', header: 'Untrusted Input', type: 'string' as const },
        { key: 'amount', header: 'Amount (INR)', type: 'currency_inr' as const }
      ],
      rows: [
        {
          title: 'गीत संध्या — Evening Raga',
          formulaTest: '=SUM(A1:A5)',
          amount: 1499.5
        }
      ]
    };

    const csvText = generateCsvText(sheet);
    expect(csvText.startsWith('\uFEFF')).toBe(true);
    expect(csvText).toContain('गीत संध्या — Evening Raga');
    expect(csvText).toContain("'=SUM(A1:A5)");
    expect(csvText).toContain('1499.50');

    const csvBytes = generateCsvBytes(sheet);
    const parsed = parseCsvPreview(csvBytes);
    expect(parsed.previewable).toBe(true);
    expect(parsed.rows[0][0]).toBe('गीत संध्या — Evening Raga');
    expect(parsed.rows[0][1]).toBe("'=SUM(A1:A5)");
  });

  it('sanitizes Excel sheet names <=31 chars without illegal characters or duplicates', () => {
    const used = new Set<string>();
    const s1 = sanitizeSheetName('Revenue: [FY/2026]* Very Long Report Name', used);
    const s2 = sanitizeSheetName('Revenue: [FY/2026]* Very Long Report Name', used);
    expect(s1.length).toBeLessThanOrEqual(31);
    expect(s2.length).toBeLessThanOrEqual(31);
    expect(s1).not.toBe(s2);
    expect(/[:\\/?*[\]]/.test(s1)).toBe(false);
  });

  it('verifies catalogs cover all 14 Super Admin and 8 Artist report categories', () => {
    expect(SUPER_ADMIN_REPORT_CATALOG.map((c) => c.id)).toEqual([
      'daily',
      'weekly',
      'monthly',
      'users',
      'artists',
      'releases',
      'revenue',
      'royalties',
      'payments',
      'orders',
      'support',
      'security',
      'ai',
      'audit-trail'
    ]);
    expect(ARTIST_REPORT_CATALOG.map((c) => c.id)).toEqual([
      'royalty-statement',
      'revenue',
      'my-releases',
      'release-status',
      'payment-history',
      'order-history',
      'subscription',
      'distribution'
    ]);
  });

  it('builds structured royalty, ML forecast, and redaction-safe compliance spreadsheets', async () => {
    const artistUser: StoredUser = {
      id: 'usr_artist_1',
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      country: 'India',
      passwordHash: 'SECRET_HASH_MUST_NOT_LEAK',
      role: 'artist',
      isActive: true,
      createdAt: '2026-01-01T00:00:00.000Z'
    };

    const royalties: MonthlyRoyalty[] = [
      {
        month: '2026-01',
        monthLabel: 'Jan 2026',
        grossRoyalty: 500,
        netRoyalty: 400,
        streams: 10000,
        spotify: 200,
        appleMusic: 100,
        youtubeMusic: 50,
        jioSaavn: 30,
        amazonMusic: 20,
        otherDSPs: 0,
        status: 'Cleared',
        statementId: 'ST-01',
        payoutDate: '2026-02-01'
      },
      {
        month: '2026-02',
        monthLabel: 'Feb 2026',
        grossRoyalty: 625,
        netRoyalty: 500,
        streams: 12500,
        spotify: 250,
        appleMusic: 125,
        youtubeMusic: 60,
        jioSaavn: 40,
        amazonMusic: 25,
        otherDSPs: 0,
        status: 'Cleared',
        statementId: 'ST-02',
        payoutDate: '2026-03-01'
      },
      {
        month: '2026-03',
        monthLabel: 'Mar 2026',
        grossRoyalty: 750,
        netRoyalty: 600,
        streams: 15000,
        spotify: 300,
        appleMusic: 150,
        youtubeMusic: 70,
        jioSaavn: 50,
        amazonMusic: 30,
        otherDSPs: 0,
        status: 'Cleared',
        statementId: 'ST-03',
        payoutDate: '2026-04-01'
      }
    ];

    const royaltyRows = buildRoyaltyRows(royalties);
    expect(royaltyRows.length).toBe(4); // 3 cycles + SUMMARY TOTAL
    expect(royaltyRows[3].statementId).toBe('SUMMARY TOTAL');
    expect(royaltyRows[3].netRoyalty).toBe(1500);

    const royaltyRes = await buildSpreadsheetResponse({
      format: 'xlsx',
      filenameBase: 'Naadferry_Royalty_Test',
      sheets: [{ name: 'Royalty Statement', columns: ROYALTY_COLUMNS, rows: royaltyRows }]
    });
    expect(royaltyRes.headers.get('Content-Type')).toBe(MIME_XLSX);
    expect(royaltyRes.headers.get('Content-Disposition')).toContain('.xlsx');
    assertZipMagic(new Uint8Array(await royaltyRes.arrayBuffer()));

    const forecastSpec = buildForecastExportSpec({
      monthlyRoyalties: royalties,
      modelType: 'ensemble',
      scenario: 'baseline',
      confidenceLevel: 95,
      plannedReleases: 1,
      playlistTraction: false,
      user: artistUser
    });
    expect(forecastSpec.available).toBe(true);
    if (forecastSpec.available) {
      const fRes = await buildSpreadsheetResponse({
        format: 'csv',
        filenameBase: 'Naadferry_Forecast_Test',
        sheets: forecastSpec.sheets,
        meta: forecastSpec.meta
      });
      expect(fRes.headers.get('Content-Type')).toBe(MIME_CSV);
      expect(fRes.headers.get('Content-Disposition')).toContain('.csv');
      const fText = await fRes.text();
      expect(fText).toContain('Forecast (ML Projections)');
      expect(fText).not.toContain('SECRET_HASH_MUST_NOT_LEAK');
    }

    const complianceSpec = buildComplianceReportSpec({
      releaseId: 'rel_secret_test',
      report: {
        releaseTitle: 'संस्कृति ध्वनि',
        riskLevel: 'MEDIUM',
        recommendedDecision: 'manual_review_required',
        overallScore: 72,
        duplicateAudit: {
          duplicateMatches: [{ internalOwnerEmail: 'other_secret_artist@example.com', matchScore: 0.91 }]
        },
        findings: [{ category: 'metadata', severity: 'warning', title: 'Check Title', message: 'Verify script.' }]
      },
      history: [
        {
          action: 'AI_SCAN',
          previousStatus: 'Submitted',
          newStatus: 'Under Review',
          actorType: 'SUPER_ADMIN',
          actorEmail: 'private_admin_email@naadferry.in',
          reason: 'Flagged for manual review',
          createdAt: '2026-12-01T10:00:00.000Z'
        }
      ],
      viewer: artistUser
    });
    const compBytes = await generateXlsxBytes(complianceSpec.sheets, complianceSpec.meta);
    assertZipMagic(compBytes);
    const compPreview = await parseXlsxPreview(compBytes, 'Compliance Summary');
    const summaryText = compPreview.rows.map((r) => r.join('=')).join('\n');
    expect(summaryText).toContain('संस्कृति ध्वनि');
    expect(summaryText).toContain('Internal details restricted');
    expect(summaryText).not.toContain('other_secret_artist@example.com');
    const historyPreview = await parseXlsxPreview(compBytes, 'Review History');
    expect(historyPreview.rows.map((r) => r.join('|')).join('\n')).not.toContain('private_admin_email@naadferry.in');
  });
});
