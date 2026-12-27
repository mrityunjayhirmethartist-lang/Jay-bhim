import React, { useMemo, useState } from 'react';
import { Activity, Search, RotateCcw, Download } from 'lucide-react';
import {
  buildPlatformActivityFeed,
  filterPlatformActivityEvents,
  type PlatformEventCategory
} from '../../components/admin/superAdminAnalytics';
import { downloadSpreadsheetReport, type SpreadsheetFormat } from '../../utils/reportDownload';

interface PlatformActivityPageProps {
  token?: string | null;
  includeTest?: boolean;
  showToast?: (type: 'ok' | 'err', text: string) => void;
  auditLogs: any[];
  users: any[];
  releases: any[];
  orders: any[];
  dataUnavailable: boolean;
}

const CATEGORY_OPTIONS: Array<{ value: 'all' | PlatformEventCategory; label: string }> = [
  { value: 'all', label: 'All Event Categories' },
  { value: 'super_admin_login', label: 'Super Admin Logins' },
  { value: 'otp_auth', label: 'OTP Verifications' },
  { value: 'admin_handoff', label: 'Admin Handoffs' },
  { value: 'artist_registration', label: 'Artist Registrations' },
  { value: 'profile_approval', label: 'Profile & KYC Reviews' },
  { value: 'release_submission', label: 'Release Submissions & Reviews' },
  { value: 'payment_event', label: 'Payments & Refunds' },
  { value: 'security_event', label: 'Security & Lock Events' },
  { value: 'admin_action', label: 'Admin Actions' }
];

const PAGE_SIZE = 15;

export const PlatformActivityPage: React.FC<PlatformActivityPageProps> = ({
  token = null,
  includeTest = false,
  showToast,
  auditLogs,
  users,
  releases,
  orders,
  dataUnavailable
}) => {
  const [category, setCategory] = useState<'all' | PlatformEventCategory>('all');
  const [actorQuery, setActorQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [downloadingFormat, setDownloadingFormat] = useState<SpreadsheetFormat | null>(null);

  const allEvents = useMemo(
    () => buildPlatformActivityFeed({ auditLogs, users, releases, orders }),
    [auditLogs, users, releases, orders]
  );

  const filteredEvents = useMemo(
    () =>
      filterPlatformActivityEvents(allEvents, {
        category,
        actorQuery,
        searchQuery,
        dateFrom,
        dateTo
      }),
    [allEvents, category, actorQuery, searchQuery, dateFrom, dateTo]
  );

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedEvents = filteredEvents.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const clearFilters = () => {
    setCategory('all');
    setActorQuery('');
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const handleDownloadAuditReport = async (format: SpreadsheetFormat) => {
    setDownloadingFormat(format);
    try {
      const params = new URLSearchParams();
      params.set('type', 'audit-trail');
      params.set('includeTest', String(includeTest));
      params.set('format', format);
      if (dateFrom) params.set('fromDate', dateFrom);
      if (dateTo) params.set('toDate', dateTo);
      const { filename } = await downloadSpreadsheetReport({
        path: `/api/super-admin/reports?${params.toString()}`,
        token,
        fallbackFilename: `Naadferry_Audit_Trail_Report.${format}`
      });
      showToast?.('ok', `Downloaded ${filename}`);
    } catch (err: any) {
      showToast?.('err', err.message || 'Audit trail export failed.');
    } finally {
      setDownloadingFormat(null);
    }
  };

  return (
    <div className="space-y-5" data-testid="super-admin-platform-activity">
      <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#d4af37]">Real-Time Platform &amp; Security Feed</p>
          <h1 className="text-xl font-bold text-white mt-0.5 flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#d4af37]" /> Platform Activity
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Chronological feed of Super Admin logins, OTP verification, admin handoffs, artist signups, profile reviews, release events, and payments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400 tabular-nums mr-2">
            Showing {filteredEvents.length.toLocaleString('en-IN')} of {allEvents.length.toLocaleString('en-IN')} events
          </span>
          <button
            type="button"
            disabled={downloadingFormat !== null}
            onClick={() => handleDownloadAuditReport('xlsx')}
            className="h-8 px-3 rounded-lg bg-[#d4af37] hover:bg-[#e5c158] text-xs font-semibold text-[#090a0e] inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Download Excel (.xlsx)
          </button>
          <button
            type="button"
            disabled={downloadingFormat !== null}
            onClick={() => handleDownloadAuditReport('csv')}
            className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Download CSV (.csv)
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search action or details..."
            className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-[#d4af37]/50"
          />
        </div>

        <select
          value={category}
          onChange={e => {
            setCategory(e.target.value as 'all' | PlatformEventCategory);
            setPage(1);
          }}
          className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-slate-200 focus:outline-none focus:border-[#d4af37]/50"
        >
          {CATEGORY_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={actorQuery}
          onChange={e => {
            setActorQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Filter by actor email..."
          className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-[#d4af37]/50"
        />

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={e => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Date from"
            className="w-full h-9 px-2.5 rounded-xl bg-[#090a0e] border border-white/[0.08] text-slate-200 focus:outline-none focus:border-[#d4af37]/50"
          />
          <input
            type="date"
            value={dateTo}
            onChange={e => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Date to"
            className="w-full h-9 px-2.5 rounded-xl bg-[#090a0e] border border-white/[0.08] text-slate-200 focus:outline-none focus:border-[#d4af37]/50"
          />
        </div>

        <button
          type="button"
          onClick={clearFilters}
          className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] hover:border-[#d4af37]/40 text-slate-300 inline-flex items-center justify-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Filters
        </button>
      </div>

      {/* Activity Feed Table */}
      <div className="rounded-2xl bg-[#111319] border border-white/[0.08] overflow-hidden">
        {dataUnavailable ? (
          <div className="p-8 text-center text-xs text-rose-300">
            Activity feed unavailable — check API connectivity.
          </div>
        ) : pagedEvents.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No platform activity events match the active filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.07] bg-[#090a0e] text-slate-400">
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Event Action</th>
                  <th className="py-3 px-4 font-medium">Actor</th>
                  <th className="py-3 px-4 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {pagedEvents.map(ev => (
                  <tr key={ev.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 text-slate-400 tabular-nums whitespace-nowrap">
                      {new Date(ev.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          ev.category === 'security_event'
                            ? 'text-rose-300'
                            : ev.category === 'payment_event'
                              ? 'text-emerald-300'
                              : ev.category === 'super_admin_login' || ev.category === 'otp_auth'
                                ? 'text-[#f0cf65]'
                                : 'text-sky-300'
                        }`}
                      >
                        {ev.categoryLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-white whitespace-nowrap">
                      {ev.action}
                    </td>
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                      <span>{ev.actorEmail}</span>
                      <span className="text-[11px] text-slate-500 ml-1.5">({ev.actorRole})</span>
                    </td>
                    <td className="py-3 px-4 text-slate-300 min-w-[260px]">
                      {ev.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {filteredEvents.length > PAGE_SIZE && (
          <div className="px-4 py-3 border-t border-white/[0.07] bg-[#090a0e] flex items-center justify-between text-xs text-slate-400">
            <span className="tabular-nums">
              Page {currentPage} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="h-8 px-3 rounded-lg bg-[#111319] border border-white/[0.08] text-slate-200 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                className="h-8 px-3 rounded-lg bg-[#111319] border border-white/[0.08] text-slate-200 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
