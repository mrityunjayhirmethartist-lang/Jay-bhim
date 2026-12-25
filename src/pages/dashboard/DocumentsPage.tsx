import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Search,
  Download,
  RefreshCw,
  AlertCircle,
  Loader2,
  FolderOpen
} from 'lucide-react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../utils/api';

interface ArtistDocumentItem {
  id: string;
  title: string;
  description: string;
  category: string;
  originalName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  version: number;
  isSpreadsheet: boolean;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function getBadgeStyle(ext: string): string {
  const e = ext.toLowerCase();
  if (e === '.xlsx' || e === '.xls') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (e === '.csv') {
    return 'bg-teal-500/15 text-teal-300 border-teal-500/30';
  }
  if (e === '.pdf') {
    return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  }
  return 'bg-blue-500/15 text-blue-300 border-blue-500/30';
}

export const DocumentsPage: React.FC = () => {
  const { token } = useAuth();
  const [documents, setDocuments] = useState<ArtistDocumentItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'spreadsheet' | 'document'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (token && token !== 'cookie-session') {
      h.Authorization = `Bearer ${token}`;
    }
    return h;
  }, [token]);

  const loadDocuments = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);

      const res = await fetch(apiUrl(`/api/dashboard/documents?${params.toString()}`), {
        credentials: 'include',
        headers: authHeaders
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Unable to load Naadferry documents.');
      }
      setDocuments(Array.isArray(data.documents) ? data.documents : []);
      if (Array.isArray(data.categories)) {
        setCategories(data.categories);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load documents right now.');
    } finally {
      setLoading(false);
    }
  }, [token, authHeaders, searchQuery, typeFilter, categoryFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadDocuments();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadDocuments]);

  const handleDownload = async (doc: ArtistDocumentItem) => {
    setDownloadingId(doc.id);
    setErrorMsg(null);
    try {
      const res = await fetch(
        apiUrl(`/api/dashboard/documents/${encodeURIComponent(doc.id)}/download`),
        {
          credentials: 'include',
          headers: authHeaders
        }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to download this document.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalName || `${doc.title}${doc.extension}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Download failed.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <DashboardLayout title="Naadferry Documents & Resources">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white font-display tracking-tight">
              Naadferry Documents &amp; Resources
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Official guides, contracts, royalty templates, and spreadsheets provided directly by Naadferry.
              No external account connection is required to view or download files.
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadDocuments()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="p-4 rounded-2xl bg-[#090e1a] border border-slate-800 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents by title, description, or file name..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-slate-950 border border-slate-800 rounded-xl text-xs">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'spreadsheet', label: 'Spreadsheets & CSV' },
                  { id: 'document', label: 'Documents & PDFs' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${
                    typeFilter === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {categories.length > 0 && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-10 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-800/80 text-xs text-rose-200 flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Documents List */}
        {loading && documents.length === 0 ? (
          <div className="p-16 rounded-2xl bg-[#090e1a] border border-slate-800 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
            <span>Loading available documents...</span>
          </div>
        ) : documents.length === 0 ? (
          <div className="p-14 rounded-2xl bg-[#090e1a] border border-slate-800 text-center space-y-3">
            <FolderOpen className="w-10 h-10 text-slate-600 mx-auto" />
            <div className="text-sm font-semibold text-white">No documents published yet</div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              When the Naadferry team publishes guides, royalty templates, agreements, or reports, they will appear here ready for direct download.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {documents.map((doc) => {
              const isDownloading = downloadingId === doc.id;
              return (
                <div
                  key={doc.id}
                  className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800 hover:border-slate-700 transition-colors flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                            doc.isSpreadsheet
                              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                              : 'bg-blue-500/10 border-blue-500/25 text-blue-400'
                          }`}
                        >
                          {doc.isSpreadsheet ? (
                            <FileSpreadsheet className="w-5 h-5" />
                          ) : (
                            <FileText className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-sm font-semibold text-white leading-snug">{doc.title}</h2>
                          <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                            {doc.originalName}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold uppercase shrink-0 ${getBadgeStyle(doc.extension)}`}
                      >
                        {doc.extension.replace('.', '')}
                      </span>
                    </div>

                    {doc.description && (
                      <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">
                        {doc.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-400">
                      <span className="text-slate-300 font-medium">{doc.category}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">v{doc.version}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{formatBytes(doc.sizeBytes)}</span>
                      <span>·</span>
                      <span>{formatDate(doc.publishedAt || doc.updatedAt)}</span>
                    </div>

                    <button
                      type="button"
                      disabled={isDownloading}
                      onClick={() => handleDownload(doc)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      {isDownloading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{isDownloading ? 'Downloading...' : 'Download'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};
