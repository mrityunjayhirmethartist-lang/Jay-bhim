import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  FileSpreadsheet,
  UploadCloud,
  Search,
  RefreshCw,
  Download,
  Eye,
  Pencil,
  Trash2,
  X,
  Globe,
  Lock,
  FileClock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Table2
} from 'lucide-react';
import { apiUrl } from '../../utils/api';

type DocumentVisibility = 'published' | 'draft' | 'private';

interface AdminDocumentItem {
  id: string;
  title: string;
  description: string;
  category: string;
  fileId: string;
  originalName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: string;
  visibility: DocumentVisibility;
  isPublished: boolean;
  version: number;
  downloadCount: number;
  uploadedById: string;
  uploadedByEmail: string;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  isSpreadsheet: boolean;
  canPreviewInline: boolean;
}

interface DocumentStats {
  total: number;
  published: number;
  drafts: number;
  spreadsheets: number;
  totalDownloads: number;
  totalSizeBytes: number;
}

interface SpreadsheetPreviewData {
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

interface Props {
  token: string | null;
  activeSubmenu: string;
  showToast: (type: 'ok' | 'err', text: string) => void;
}

const ACCEPTED_EXTENSIONS = '.pdf,.xlsx,.xls,.csv,.docx,.doc';
const ALLOWED_EXT_LIST = ['.pdf', '.xlsx', '.xls', '.csv', '.docx', '.doc'];
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

const DEFAULT_CATEGORIES = [
  'General',
  'Announcements',
  'Contracts & Agreements',
  'Royalty Statements',
  'Spreadsheets & Reports',
  'Distribution Guides',
  'Marketing Templates',
  'Tax & Compliance'
];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function getExtBadgeClass(ext: string): string {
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

function validateClientFile(file: File): string | null {
  const ext = '.' + (file.name.split('.').pop() || '').toLowerCase();
  if (!ALLOWED_EXT_LIST.includes(ext)) {
    return `Unsupported file format "${ext}". Allowed formats: PDF, XLSX, XLS, CSV, DOCX, DOC.`;
  }
  if (file.size === 0) {
    return 'Selected file is empty.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'File exceeds the 20 MB maximum upload size limit.';
  }
  return null;
}

export const SuperAdminDocumentsManager: React.FC<Props> = ({ token, activeSubmenu, showToast }) => {
  const [documents, setDocuments] = useState<AdminDocumentItem[]>([]);
  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const [stats, setStats] = useState<DocumentStats>({
    total: 0,
    published: 0,
    drafts: 0,
    spreadsheets: 0,
    totalDownloads: 0,
    totalSizeBytes: 0
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'spreadsheet' | 'document'>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | DocumentVisibility>('all');

  // Upload modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadCategory, setUploadCategory] = useState('General');
  const [uploadVisibility, setUploadVisibility] = useState<DocumentVisibility>('draft');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  // Edit metadata modal
  const [editingDoc, setEditingDoc] = useState<AdminDocumentItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState('General');
  const [editVisibility, setEditVisibility] = useState<DocumentVisibility>('draft');
  const [savingEdit, setSavingEdit] = useState(false);

  // Replace file modal
  const [replacingDoc, setReplacingDoc] = useState<AdminDocumentItem | null>(null);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  // Delete confirmation modal
  const [deletingDoc, setDeletingDoc] = useState<AdminDocumentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Spreadsheet preview modal
  const [previewDoc, setPreviewDoc] = useState<AdminDocumentItem | null>(null);
  const [previewData, setPreviewData] = useState<SpreadsheetPreviewData | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewSearch, setPreviewSearch] = useState('');

  const [busyDocId, setBusyDocId] = useState<string | null>(null);

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (token && token !== 'cookie-session') {
      h.Authorization = `Bearer ${token}`;
    }
    return h;
  }, [token]);

  // Sync sidebar submenu selection to filters / upload modal
  useEffect(() => {
    if (activeSubmenu === 'upload-document') {
      setUploadOpen(true);
    } else if (activeSubmenu === 'spreadsheets') {
      setTypeFilter('spreadsheet');
      setVisibilityFilter('all');
    } else if (activeSubmenu === 'published-documents') {
      setVisibilityFilter('published');
      setTypeFilter('all');
    } else if (activeSubmenu === 'draft-documents') {
      setVisibilityFilter('draft');
      setTypeFilter('all');
    } else if (activeSubmenu === 'all-documents') {
      setTypeFilter('all');
      setVisibilityFilter('all');
      setCategoryFilter('all');
    }
  }, [activeSubmenu]);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (visibilityFilter !== 'all') params.set('visibility', visibilityFilter);

      const res = await fetch(apiUrl(`/api/super-admin/documents?${params.toString()}`), {
        credentials: 'include',
        headers: authHeaders
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load platform documents.');
      }
      setDocuments(Array.isArray(data.documents) ? data.documents : []);
      if (data.stats) setStats(data.stats);
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setCategories(data.categories);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load documents.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, searchQuery, categoryFilter, typeFilter, visibilityFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchDocuments();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [fetchDocuments]);

  const resetUploadForm = () => {
    setUploadFile(null);
    setUploadTitle('');
    setUploadDescription('');
    setUploadCategory('General');
    setUploadVisibility('draft');
    setUploadError(null);
    if (uploadInputRef.current) uploadInputRef.current.value = '';
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    if (!uploadFile) {
      setUploadError('Please select a file to upload (PDF, XLSX, XLS, CSV, DOCX, or DOC).');
      return;
    }
    const fileErr = validateClientFile(uploadFile);
    if (fileErr) {
      setUploadError(fileErr);
      return;
    }
    if (uploadTitle.trim().length < 2) {
      setUploadError('Please enter a descriptive document title (at least 2 characters).');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('title', uploadTitle.trim());
      formData.append('description', uploadDescription.trim());
      formData.append('category', uploadCategory);
      formData.append('visibility', uploadVisibility);

      const res = await fetch(apiUrl('/api/super-admin/documents'), {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders,
        body: formData
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Upload failed.');

      showToast('ok', `Uploaded "${data.document?.title || uploadTitle.trim()}".`);
      resetUploadForm();
      setUploadOpen(false);
      await fetchDocuments();
    } catch (err: any) {
      setUploadError(err?.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleTogglePublish = async (doc: AdminDocumentItem) => {
    const nextVisibility: DocumentVisibility =
      doc.visibility === 'published' && doc.isPublished ? 'draft' : 'published';
    setBusyDocId(doc.id);
    try {
      const res = await fetch(apiUrl(`/api/super-admin/documents/${encodeURIComponent(doc.id)}`), {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders
        },
        body: JSON.stringify({ visibility: nextVisibility })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not update visibility.');
      showToast(
        'ok',
        nextVisibility === 'published'
          ? `"${doc.title}" is now visible to approved artists.`
          : `"${doc.title}" moved to Draft (hidden from artists).`
      );
      await fetchDocuments();
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to update visibility.');
    } finally {
      setBusyDocId(null);
    }
  };

  const openEditModal = (doc: AdminDocumentItem) => {
    setEditingDoc(doc);
    setEditTitle(doc.title);
    setEditDescription(doc.description || '');
    setEditCategory(doc.category || 'General');
    setEditVisibility(doc.visibility);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc) return;
    if (editTitle.trim().length < 2) {
      showToast('err', 'Title must be at least 2 characters.');
      return;
    }
    setSavingEdit(true);
    try {
      const res = await fetch(apiUrl(`/api/super-admin/documents/${encodeURIComponent(editingDoc.id)}`), {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders
        },
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDescription.trim(),
          category: editCategory,
          visibility: editVisibility
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update document details.');
      showToast('ok', `Updated "${editTitle.trim()}".`);
      setEditingDoc(null);
      await fetchDocuments();
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to update document.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleReplaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replacingDoc) return;
    setReplaceError(null);
    if (!replaceFile) {
      setReplaceError('Select a replacement file first.');
      return;
    }
    const err = validateClientFile(replaceFile);
    if (err) {
      setReplaceError(err);
      return;
    }
    setReplacing(true);
    try {
      const formData = new FormData();
      formData.append('file', replaceFile);
      const res = await fetch(
        apiUrl(`/api/super-admin/documents/${encodeURIComponent(replacingDoc.id)}/replace`),
        {
          method: 'PUT',
          credentials: 'include',
          headers: authHeaders,
          body: formData
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to replace file.');
      showToast(
        'ok',
        `Replaced "${replacingDoc.title}" with version v${data.document?.version || replacingDoc.version + 1}.`
      );
      setReplacingDoc(null);
      setReplaceFile(null);
      if (replaceInputRef.current) replaceInputRef.current.value = '';
      await fetchDocuments();
    } catch (err: any) {
      setReplaceError(err?.message || 'File replacement failed.');
    } finally {
      setReplacing(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDoc) return;
    setDeleting(true);
    try {
      const res = await fetch(apiUrl(`/api/super-admin/documents/${encodeURIComponent(deletingDoc.id)}`), {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to delete document.');
      showToast('ok', `Deleted "${deletingDoc.title}".`);
      setDeletingDoc(null);
      await fetchDocuments();
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to delete document.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownload = async (doc: AdminDocumentItem) => {
    setBusyDocId(doc.id);
    try {
      const res = await fetch(
        apiUrl(`/api/super-admin/documents/${encodeURIComponent(doc.id)}/download`),
        {
          credentials: 'include',
          headers: authHeaders
        }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Unable to download file.');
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
      showToast('err', err?.message || 'Download failed.');
    } finally {
      setBusyDocId(null);
    }
  };

  const loadPreview = async (doc: AdminDocumentItem, sheetName?: string) => {
    setPreviewDoc(doc);
    setPreviewLoading(true);
    setPreviewError(null);
    if (!sheetName) {
      setPreviewData(null);
      setPreviewSearch('');
    }
    try {
      const qs = sheetName ? `?sheet=${encodeURIComponent(sheetName)}` : '';
      const res = await fetch(
        apiUrl(`/api/super-admin/documents/${encodeURIComponent(doc.id)}/preview${qs}`),
        {
          credentials: 'include',
          headers: authHeaders
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Unable to preview spreadsheet.');
      setPreviewData(data.preview || null);
    } catch (err: any) {
      setPreviewError(err?.message || 'Preview failed.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const filteredPreviewRows = useMemo(() => {
    if (!previewData || !previewData.previewable) return [];
    const q = previewSearch.trim().toLowerCase();
    if (!q) return previewData.rows;
    return previewData.rows.filter((row) => row.some((cell) => String(cell).toLowerCase().includes(q)));
  }, [previewData, previewSearch]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#d4af37]/15 border border-[#d4af37]/35 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-[#d4af37]" />
            </div>
            <h2 className="text-lg font-bold text-white tracking-tight">
              Direct Document & Spreadsheet Management
            </h2>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Upload official PDFs, Word documents, CSVs, and Excel spreadsheets directly to Naadferry.
            Published files appear automatically in approved artists&apos;{' '}
            <span className="text-slate-200 font-medium">Naadferry Documents &amp; Resources</span> portal
            without any Google account connection.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => fetchDocuments()}
            className="h-10 px-3.5 rounded-xl bg-[#090a0e] hover:bg-white/[0.05] border border-white/[0.08] text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-2 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetUploadForm();
              setUploadOpen(true);
            }}
            className="h-10 px-4 rounded-xl bg-[#d4af37] hover:bg-[#e3c14f] text-[#090a0e] text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Upload Document</span>
          </button>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <p className="text-[11px] font-medium text-slate-400">Total Files</p>
          <p className="text-xl font-bold text-white tabular-nums mt-1">{stats.total}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{formatBytes(stats.totalSizeBytes)} stored</p>
        </div>
        <div className="p-4 rounded-2xl bg-[#111319] border border-emerald-500/20">
          <p className="text-[11px] font-medium text-slate-400">Published</p>
          <p className="text-xl font-bold text-emerald-400 tabular-nums mt-1">{stats.published}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Visible to artists</p>
        </div>
        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <p className="text-[11px] font-medium text-slate-400">Draft / Private</p>
          <p className="text-xl font-bold text-amber-300 tabular-nums mt-1">{stats.drafts}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Admin access only</p>
        </div>
        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <p className="text-[11px] font-medium text-slate-400">Spreadsheets</p>
          <p className="text-xl font-bold text-teal-300 tabular-nums mt-1">{stats.spreadsheets}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">.xlsx, .xls, .csv</p>
        </div>
        <div className="p-4 rounded-2xl bg-[#111319] border border-[#d4af37]/30 col-span-2 sm:col-span-1">
          <p className="text-[11px] font-medium text-slate-400">Total Downloads</p>
          <p className="text-xl font-bold text-[#f0cf65] tabular-nums mt-1">{stats.totalDownloads}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">By approved artists</p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, filename, description, or category..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#d4af37]/60"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 lg:w-auto">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-slate-200 focus:outline-none focus:border-[#d4af37]/60"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | 'spreadsheet' | 'document')}
            className="h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-slate-200 focus:outline-none focus:border-[#d4af37]/60"
          >
            <option value="all">All Formats</option>
            <option value="spreadsheet">Spreadsheets (.xlsx, .xls, .csv)</option>
            <option value="document">Documents (.pdf, .docx, .doc)</option>
          </select>

          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value as 'all' | DocumentVisibility)}
            className="h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-slate-200 focus:outline-none focus:border-[#d4af37]/60"
          >
            <option value="all">All Visibility</option>
            <option value="published">Published (Artists)</option>
            <option value="draft">Draft (Hidden)</option>
            <option value="private">Private (Admin Only)</option>
          </select>
        </div>
      </div>

      {/* Error State */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-500/35 text-xs text-rose-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Documents Table */}
      <div className="rounded-2xl bg-[#111319] border border-white/[0.08] overflow-hidden">
        {loading && documents.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-[#d4af37]" />
            <span>Loading platform documents...</span>
          </div>
        ) : documents.length === 0 ? (
          <div className="py-16 px-4 text-center space-y-3">
            <FileSpreadsheet className="w-10 h-10 text-slate-600 mx-auto" />
            <div className="text-sm font-semibold text-white">No documents found</div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Upload PDFs, agreements, royalty statements, CSV sheets, or Excel workbooks directly to share them with artists or keep them archived privately.
            </p>
            <button
              type="button"
              onClick={() => {
                resetUploadForm();
                setUploadOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#d4af37] hover:bg-[#e3c14f] text-[#090a0e] text-xs font-bold"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Upload First Document</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#090a0e]/70 text-slate-400 font-medium">
                  <th className="py-3 px-4">Document</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Version / Size</th>
                  <th className="py-3 px-3">Visibility</th>
                  <th className="py-3 px-3">Updated</th>
                  <th className="py-3 px-3 text-center">Downloads</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {documents.map((doc) => {
                  const isPub = doc.visibility === 'published' && doc.isPublished;
                  const isBusy = busyDocId === doc.id;
                  return (
                    <tr key={doc.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="flex items-start gap-3">
                          <div
                            className={`px-2 py-1 rounded-lg border text-[10px] font-mono font-bold uppercase shrink-0 mt-0.5 ${getExtBadgeClass(doc.extension)}`}
                          >
                            {doc.extension.replace('.', '')}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">{doc.title}</p>
                            <p className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                              {doc.originalName}
                            </p>
                            {doc.description && (
                              <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                                {doc.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-slate-300 whitespace-nowrap">{doc.category}</td>

                      <td className="py-3.5 px-3 whitespace-nowrap font-mono text-[11px] tabular-nums">
                        <span className="text-[#f0cf65] font-semibold">v{doc.version}</span>
                        <span className="text-slate-500 mx-1.5">·</span>
                        <span className="text-slate-300">{formatBytes(doc.sizeBytes)}</span>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleTogglePublish(doc)}
                          title={isPub ? 'Click to unpublish (move to Draft)' : 'Click to publish to approved artists'}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                            isPub
                              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                              : doc.visibility === 'private'
                                ? 'bg-rose-500/10 border-rose-500/25 text-rose-300 hover:bg-rose-500/20'
                                : 'bg-amber-500/10 border-amber-500/25 text-amber-300 hover:bg-amber-500/20'
                          }`}
                        >
                          {isPub ? (
                            <>
                              <Globe className="w-3 h-3" />
                              <span>Published</span>
                            </>
                          ) : doc.visibility === 'private' ? (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>Private</span>
                            </>
                          ) : (
                            <>
                              <FileClock className="w-3 h-3" />
                              <span>Draft</span>
                            </>
                          )}
                        </button>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap text-[11px] text-slate-400 tabular-nums">
                        {formatDate(doc.updatedAt || doc.createdAt)}
                      </td>

                      <td className="py-3.5 px-3 text-center font-mono text-xs tabular-nums text-white font-semibold">
                        {doc.downloadCount ?? 0}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {doc.isSpreadsheet && (
                            <button
                              type="button"
                              onClick={() => loadPreview(doc)}
                              title="Preview Spreadsheet"
                              className="p-2 rounded-lg bg-[#090a0e] hover:bg-emerald-500/15 border border-white/[0.08] hover:border-emerald-500/35 text-slate-300 hover:text-emerald-300 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDownload(doc)}
                            title="Download Original"
                            className="p-2 rounded-lg bg-[#090a0e] hover:bg-blue-500/15 border border-white/[0.08] hover:border-blue-500/35 text-slate-300 hover:text-blue-300 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(doc)}
                            title="Edit Details & Visibility"
                            className="p-2 rounded-lg bg-[#090a0e] hover:bg-[#d4af37]/15 border border-white/[0.08] hover:border-[#d4af37]/40 text-slate-300 hover:text-[#f0cf65] transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReplacingDoc(doc);
                              setReplaceFile(null);
                              setReplaceError(null);
                            }}
                            title="Replace File (New Version)"
                            className="p-2 rounded-lg bg-[#090a0e] hover:bg-amber-500/15 border border-white/[0.08] hover:border-amber-500/35 text-slate-300 hover:text-amber-300 transition-colors"
                          >
                            <UploadCloud className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingDoc(doc)}
                            title="Delete Document"
                            className="p-2 rounded-lg bg-[#090a0e] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-500/35 text-slate-300 hover:text-rose-300 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload Document Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#111319] border border-white/[0.1] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UploadCloud className="w-4 h-4 text-[#d4af37]" />
                <h3 className="text-sm font-bold text-white">Upload Document or Spreadsheet</h3>
              </div>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="p-5 space-y-4">
              {uploadError && (
                <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/35 text-xs text-rose-200">
                  {uploadError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  File (PDF, XLSX, XLS, CSV, DOCX, DOC · max 20 MB)
                </label>
                <input
                  ref={uploadInputRef}
                  type="file"
                  accept={ACCEPTED_EXTENSIONS}
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setUploadError(null);
                    if (f) {
                      const err = validateClientFile(f);
                      if (err) {
                        setUploadError(err);
                        setUploadFile(null);
                        return;
                      }
                      setUploadFile(f);
                      if (!uploadTitle.trim()) {
                        setUploadTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
                      }
                    } else {
                      setUploadFile(null);
                    }
                  }}
                  className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:bg-[#d4af37]/20 file:text-[#f0cf65] file:font-semibold hover:file:bg-[#d4af37]/30 bg-[#090a0e] border border-white/[0.08] rounded-xl p-1.5"
                />
                {uploadFile && (
                  <p className="text-[11px] text-emerald-400 mt-1.5 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {uploadFile.name} ({formatBytes(uploadFile.size)})
                    </span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Title</label>
                <input
                  type="text"
                  required
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="e.g., Q4 Royalty Statement Template"
                  className="w-full h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#d4af37]/60"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Description (optional)
                </label>
                <textarea
                  rows={3}
                  value={uploadDescription}
                  onChange={(e) => setUploadDescription(e.target.value)}
                  placeholder="Short note explaining what this file contains or how artists should use it."
                  className="w-full px-3 py-2.5 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#d4af37]/60 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#d4af37]/60"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Visibility</label>
                  <select
                    value={uploadVisibility}
                    onChange={(e) => setUploadVisibility(e.target.value as DocumentVisibility)}
                    className="w-full h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#d4af37]/60"
                  >
                    <option value="draft">Draft (Hidden from artists)</option>
                    <option value="private">Private (Super Admin only)</option>
                    <option value="published">Published (Visible to approved artists)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="h-9 px-4 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="h-9 px-4 rounded-xl bg-[#d4af37] hover:bg-[#e3c14f] disabled:opacity-60 text-[#090a0e] text-xs font-bold inline-flex items-center gap-2"
                >
                  {uploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editingDoc && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#111319] border border-white/[0.1] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-[#d4af37]" />
                <h3 className="text-sm font-bold text-white">Edit Document Details</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Title</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#d4af37]/60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Description</label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#d4af37]/60 resize-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#d4af37]/60"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Visibility</label>
                  <select
                    value={editVisibility}
                    onChange={(e) => setEditVisibility(e.target.value as DocumentVisibility)}
                    className="w-full h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#d4af37]/60"
                  >
                    <option value="draft">Draft (Hidden from artists)</option>
                    <option value="private">Private (Super Admin only)</option>
                    <option value="published">Published (Visible to approved artists)</option>
                  </select>
                </div>
              </div>
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingDoc(null)}
                  className="h-9 px-4 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="h-9 px-4 rounded-xl bg-[#d4af37] hover:bg-[#e3c14f] disabled:opacity-60 text-[#090a0e] text-xs font-bold inline-flex items-center gap-2"
                >
                  {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Replace File Modal */}
      {replacingDoc && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#111319] border border-white/[0.1] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">Replace File</h3>
              </div>
              <button
                type="button"
                onClick={() => setReplacingDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleReplaceSubmit} className="p-5 space-y-4">
              <p className="text-xs text-slate-300">
                Upload a newer file for <span className="font-semibold text-white">{replacingDoc.title}</span>.
                The document version will increment from{' '}
                <span className="font-mono text-[#f0cf65]">v{replacingDoc.version}</span> to{' '}
                <span className="font-mono text-[#f0cf65]">v{replacingDoc.version + 1}</span> and the previous stored file will be removed.
              </p>

              {replaceError && (
                <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/35 text-xs text-rose-200">
                  {replaceError}
                </div>
              )}

              <input
                ref={replaceInputRef}
                type="file"
                accept={ACCEPTED_EXTENSIONS}
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setReplaceError(null);
                  if (f) {
                    const err = validateClientFile(f);
                    if (err) {
                      setReplaceError(err);
                      setReplaceFile(null);
                      return;
                    }
                  }
                  setReplaceFile(f);
                }}
                className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:bg-amber-500/20 file:text-amber-300 file:font-semibold bg-[#090a0e] border border-white/[0.08] rounded-xl p-1.5"
              />

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setReplacingDoc(null)}
                  className="h-9 px-4 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={replacing || !replaceFile}
                  className="h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-[#090a0e] text-xs font-bold inline-flex items-center gap-2"
                >
                  {replacing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Replace &amp; Update Version</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingDoc && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#111319] border border-rose-500/30 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-rose-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Delete Document?</h3>
                <p className="text-xs text-slate-300 mt-1">
                  This permanently removes <span className="text-white font-semibold">{deletingDoc.title}</span>{' '}
                  (<span className="font-mono">{deletingDoc.originalName}</span>) and its stored file from the platform.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingDoc(null)}
                className="h-9 px-4 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Spreadsheet Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-6xl max-h-[90vh] rounded-2xl bg-[#111319] border border-white/[0.12] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Table2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white truncate">{previewDoc.title}</h3>
                  <p className="text-[11px] text-slate-400 font-mono truncate">
                    {previewDoc.originalName} · v{previewDoc.version} · {formatBytes(previewDoc.sizeBytes)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(previewDoc)}
                  className="h-9 px-3 rounded-xl bg-[#090a0e] hover:bg-white/[0.06] border border-white/[0.1] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Original</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewDoc(null);
                    setPreviewData(null);
                  }}
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Sheet Tabs + Inline Search */}
            {previewData?.previewable && (
              <div className="px-5 py-3 border-b border-white/[0.08] bg-[#090a0e]/60 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {previewData.sheets.map((sheet) => {
                    const active = sheet === previewData.activeSheet;
                    return (
                      <button
                        key={sheet}
                        type="button"
                        onClick={() => loadPreview(previewDoc, sheet)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
                            : 'bg-[#111319] border-white/[0.08] text-slate-400 hover:text-white'
                        }`}
                      >
                        {sheet}
                      </button>
                    );
                  })}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={previewSearch}
                    onChange={(e) => setPreviewSearch(e.target.value)}
                    placeholder="Filter preview rows..."
                    className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#111319] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-auto p-5">
              {previewLoading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
                  <span>Parsing spreadsheet preview...</span>
                </div>
              ) : previewError ? (
                <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/35 text-xs text-rose-200">
                  {previewError}
                </div>
              ) : previewData && !previewData.previewable ? (
                <div className="py-12 px-4 text-center space-y-3 max-w-lg mx-auto">
                  <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
                  <div className="text-sm font-semibold text-white">Preview Not Available</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{previewData.message}</p>
                  <button
                    type="button"
                    onClick={() => handleDownload(previewDoc)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#d4af37] text-[#090a0e] text-xs font-bold"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Original File</span>
                  </button>
                </div>
              ) : previewData && previewData.headers.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  {previewData.message || 'This worksheet has no readable rows.'}
                </div>
              ) : previewData ? (
                <div className="space-y-3">
                  {previewData.truncated && (
                    <div className="px-3.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200">
                      Showing first {previewData.rows.length} of {previewData.totalRows} rows and{' '}
                      {previewData.totalColumns} columns. Download the original file to inspect the full dataset.
                    </div>
                  )}
                  <div className="overflow-auto max-h-[60vh] border border-white/[0.08] rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="sticky top-0 bg-[#090a0e] z-10">
                        <tr>
                          <th className="py-2 px-3 border-b border-r border-white/[0.08] text-[10px] font-mono text-slate-500 w-10">
                            #
                          </th>
                          {previewData.headers.map((h, i) => (
                            <th
                              key={`${h}-${i}`}
                              className="py-2 px-3 border-b border-r border-white/[0.08] font-semibold text-slate-200 whitespace-nowrap"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {filteredPreviewRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={previewData.headers.length + 1}
                              className="py-8 text-center text-xs text-slate-400"
                            >
                              No rows match your search filter.
                            </td>
                          </tr>
                        ) : (
                          filteredPreviewRows.map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-white/[0.02]">
                              <td className="py-1.5 px-3 border-r border-white/[0.06] font-mono text-[10px] text-slate-500 tabular-nums">
                                {rIdx + 1}
                              </td>
                              {previewData.headers.map((_, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="py-1.5 px-3 border-r border-white/[0.05] text-slate-300 whitespace-nowrap max-w-[260px] truncate"
                                  title={row[cIdx] ?? ''}
                                >
                                  {row[cIdx] ?? ''}
                                </td>
                              ))}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
