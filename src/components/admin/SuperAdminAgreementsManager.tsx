import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileSignature,
  Upload,
  Download,
  Eye,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Trash2,
  Search,
  Loader2,
  FileText,
  X,
  AlertCircle,
  ShieldCheck
} from 'lucide-react';
import { apiUrl } from '../../utils/api';
import type { AdminTab } from './adminTypes';
import { SuperAdminLabelTransfersCard } from './SuperAdminLabelTransfersCard';

interface AgreementTemplateItem {
  id: string;
  agreementType: 'artist' | 'label';
  title: string;
  description: string;
  version: number;
  originalName: string;
  sizeBytes: number;
  storageProvider: string;
  isActive: boolean;
  uploadedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

interface SignedAgreementItem {
  id: string;
  userId: string;
  userEmail: string;
  artistName: string;
  accountType: 'artist' | 'label';
  templateId: string | null;
  templateVersion: number;
  templateTitle: string;
  originalName: string;
  sizeBytes: number;
  status: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';
  rejectionReason: string | null;
  reviewNotes: string | null;
  reviewedBy: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

interface Props {
  token: string | null;
  activeSubmenu: string;
  onSelectSubmenu?: (tab: AdminTab, submenuId: string) => void;
  showToast: (type: 'ok' | 'err', text: string) => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SuperAdminAgreementsManager: React.FC<Props> = ({ token, activeSubmenu, onSelectSubmenu, showToast }) => {
  const [section, setSection] = useState<'signed' | 'templates'>(() =>
    activeSubmenu === 'agreement-templates' ? 'templates' : 'signed'
  );

  const [templates, setTemplates] = useState<AgreementTemplateItem[]>([]);
  const [activeArtist, setActiveArtist] = useState<AgreementTemplateItem | null>(null);
  const [activeLabel, setActiveLabel] = useState<AgreementTemplateItem | null>(null);
  const [signedItems, setSignedItems] = useState<SignedAgreementItem[]>([]);
  const [signedCounts, setSignedCounts] = useState<{
    total: number;
    underReview: number;
    approved: number;
    rejected: number;
  }>({ total: 0, underReview: 0, approved: 0, rejected: 0 });

  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Upload template form state
  const artistInputRef = useRef<HTMLInputElement>(null);
  const labelInputRef = useRef<HTMLInputElement>(null);
  const [uploadingType, setUploadingType] = useState<'artist' | 'label' | null>(null);
  const [artistTitle, setArtistTitle] = useState('Official Artist Distribution Agreement');
  const [artistDesc, setArtistDesc] = useState('');
  const [labelTitle, setLabelTitle] = useState('Official Label Distribution Agreement');
  const [labelDesc, setLabelDesc] = useState('');

  // Preview modal state (authenticated PDF Blob URL)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState(false);

  // Reject / Review modal state
  const [rejectTarget, setRejectTarget] = useState<SignedAgreementItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  useEffect(() => {
    setSection(activeSubmenu === 'agreement-templates' ? 'templates' : 'signed');
  }, [activeSubmenu]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [token]);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (typeFilter !== 'all') qs.set('accountType', typeFilter);
      if (search.trim()) qs.set('q', search.trim());

      const [tplRes, signedRes] = await Promise.all([
        fetch(apiUrl('/api/super-admin/agreements/templates'), { headers: authHeaders }),
        fetch(apiUrl(`/api/super-admin/agreements/signed?${qs.toString()}`), { headers: authHeaders })
      ]);

      const tplData = await tplRes.json().catch(() => null);
      if (tplRes.ok && tplData) {
        setTemplates(tplData.templates || []);
        setActiveArtist(tplData.active?.artist || null);
        setActiveLabel(tplData.active?.label || null);
      }

      const signedData = await signedRes.json().catch(() => null);
      if (signedRes.ok && signedData) {
        setSignedItems(signedData.items || []);
        if (signedData.counts) setSignedCounts(signedData.counts);
      }
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to load agreement records.');
    } finally {
      setLoading(false);
    }
  }, [token, authHeaders, statusFilter, typeFilter, search, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUploadTemplate = async (agreementType: 'artist' | 'label', file: File | null) => {
    if (!file || !token) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      showToast('err', 'Only PDF files are accepted for official Distribution Agreement templates.');
      return;
    }
    setUploadingType(agreementType);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('agreementType', agreementType);
      fd.append('title', agreementType === 'label' ? labelTitle.trim() : artistTitle.trim());
      fd.append('description', agreementType === 'label' ? labelDesc.trim() : artistDesc.trim());
      fd.append('setActive', 'true');

      const res = await fetch(apiUrl('/api/super-admin/agreements/templates'), {
        method: 'POST',
        headers: authHeaders,
        body: fd
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Upload failed.');
      showToast('ok', data?.message || 'Agreement template uploaded.');
      await loadAll();
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to upload template.');
    } finally {
      setUploadingType(null);
    }
  };

  const handleToggleActive = async (tpl: AgreementTemplateItem) => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl(`/api/super-admin/agreements/templates/${tpl.id}`), {
        method: 'PATCH',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !tpl.isActive })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Failed to update status.');
      showToast('ok', `${tpl.agreementType === 'label' ? 'Label' : 'Artist'} agreement v${tpl.version} ${!tpl.isActive ? 'activated' : 'deactivated'}.`);
      await loadAll();
    } catch (err: any) {
      showToast('err', err?.message);
    }
  };

  const handleDeleteTemplate = async (tpl: AgreementTemplateItem) => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl(`/api/super-admin/agreements/templates/${tpl.id}`), {
        method: 'DELETE',
        headers: authHeaders
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Failed to delete template.');
      showToast('ok', `Deleted ${tpl.agreementType} agreement v${tpl.version}.`);
      await loadAll();
    } catch (err: any) {
      showToast('err', err?.message);
    }
  };

  const openAuthenticatedPdf = async (endpointPath: string, title: string, downloadName?: string) => {
    if (!token) return;
    if (downloadName) {
      try {
        const res = await fetch(apiUrl(`${endpointPath}?disposition=attachment`), { headers: authHeaders });
        if (!res.ok) {
          const d = await res.json().catch(() => null);
          throw new Error(d?.error || 'Failed to download PDF.');
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = downloadName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } catch (err: any) {
        showToast('err', err?.message || 'Download failed.');
      }
      return;
    }

    setPreviewLoading(true);
    setPreviewTitle(title);
    try {
      const res = await fetch(apiUrl(`${endpointPath}?disposition=inline`), { headers: authHeaders });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error || 'Failed to load PDF preview.');
      }
      const blob = await res.blob();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (err: any) {
      showToast('err', err?.message || 'Preview failed.');
      setPreviewTitle('');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleReviewDecision = async (item: SignedAgreementItem, decision: 'approve' | 'reject', reason?: string) => {
    if (!token) return;
    if (decision === 'reject' && !String(reason || '').trim()) {
      showToast('err', 'A rejection reason is required.');
      return;
    }
    setReviewingId(item.id);
    try {
      const res = await fetch(apiUrl(`/api/super-admin/agreements/signed/${item.id}/review`), {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, reason: reason?.trim() })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Failed to save decision.');
      showToast('ok', data?.message || (decision === 'approve' ? 'Account fully approved!' : 'Agreement rejected.'));
      setRejectTarget(null);
      setRejectReason('');
      await loadAll();
    } catch (err: any) {
      showToast('err', err?.message || 'Decision failed.');
    } finally {
      setReviewingId(null);
    }
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewTitle('');
  };

  return (
    <div className="space-y-6">
      {/* Header Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#d4af37]/15 border border-[#d4af37]/40 flex items-center justify-center">
            <FileSignature className="w-5 h-5 text-[#d4af37]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Distribution Agreements &amp; Stage 2 Approvals</h2>
            <p className="text-xs text-slate-400">
              Manage official Artist &amp; Label PDF templates and verify signed agreements before account activation.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSection('signed');
              onSelectSubmenu?.('agreements', 'signed-agreements');
            }}
            className={`h-9 px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
              section === 'signed'
                ? 'bg-[#d4af37]/15 border-[#d4af37]/50 text-[#f0cf65]'
                : 'bg-[#090a0e] border-white/[0.08] text-slate-400 hover:text-white'
            }`}
          >
            Signed Agreements ({signedCounts.underReview} Pending)
          </button>
          <button
            type="button"
            onClick={() => {
              setSection('templates');
              onSelectSubmenu?.('agreements', 'agreement-templates');
            }}
            className={`h-9 px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
              section === 'templates'
                ? 'bg-[#d4af37]/15 border-[#d4af37]/50 text-[#f0cf65]'
                : 'bg-[#090a0e] border-white/[0.08] text-slate-400 hover:text-white'
            }`}
          >
            Agreement Templates ({templates.length})
          </button>
          <button
            type="button"
            onClick={loadAll}
            className="h-9 w-9 flex items-center justify-center rounded-xl bg-[#090a0e] border border-white/[0.08] text-slate-300 hover:text-white"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* SECTION: AGREEMENT TEMPLATES */}
      {section === 'templates' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Official Artist Agreement Card */}
            {([
              {
                type: 'artist' as const,
                heading: 'Official Artist Distribution Agreement',
                active: activeArtist,
                titleVal: artistTitle,
                setTitleVal: setArtistTitle,
                descVal: artistDesc,
                setDescVal: setArtistDesc,
                inputRef: artistInputRef
              },
              {
                type: 'label' as const,
                heading: 'Official Label Distribution Agreement',
                active: activeLabel,
                titleVal: labelTitle,
                setTitleVal: setLabelTitle,
                descVal: labelDesc,
                setDescVal: setLabelDesc,
                inputRef: labelInputRef
              }
            ]).map((cfg) => (
              <div
                key={cfg.type}
                className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">{cfg.heading}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {cfg.type === 'label'
                        ? 'Automatically served to Label accounts after Stage 1 profile approval.'
                        : 'Automatically served to Individual Artist accounts after Stage 1 profile approval.'}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border shrink-0 ${
                      cfg.active
                        ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                        : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                    }`}
                  >
                    {cfg.active ? `Active v${cfg.active.version}` : 'Not Uploaded'}
                  </span>
                </div>

                {cfg.active ? (
                  <div className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.06] flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="text-white font-semibold truncate">{cfg.active.originalName}</div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        v{cfg.active.version} · {formatBytes(cfg.active.sizeBytes)} · {cfg.active.updatedAt.slice(0, 10)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          openAuthenticatedPdf(
                            `/api/super-admin/agreements/templates/${cfg.active!.id}/download`,
                            `${cfg.active!.title} (v${cfg.active!.version})`
                          )
                        }
                        className="h-8 px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openAuthenticatedPdf(
                            `/api/super-admin/agreements/templates/${cfg.active!.id}/download`,
                            cfg.active!.title,
                            cfg.active!.originalName
                          )
                        }
                        className="h-8 px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-amber-950/25 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Upload your official {cfg.type} PDF agreement to enable Stage 2 signing.</span>
                  </div>
                )}

                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={cfg.titleVal}
                    onChange={(e) => cfg.setTitleVal(e.target.value)}
                    placeholder="Agreement Title"
                    className="w-full h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white focus:border-[#d4af37]/60 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={cfg.descVal}
                    onChange={(e) => cfg.setDescVal(e.target.value)}
                    placeholder="Optional version notes (e.g. Effective Jan 2027)"
                    className="w-full h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white focus:border-[#d4af37]/60 focus:outline-none"
                  />
                  <input
                    ref={cfg.inputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      handleUploadTemplate(cfg.type, f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingType === cfg.type}
                    onClick={() => cfg.inputRef.current?.click()}
                    className="w-full h-10 rounded-xl bg-[#d4af37]/20 hover:bg-[#d4af37]/30 border border-[#d4af37]/50 text-[#f0cf65] text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {uploadingType === cfg.type ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>
                      {uploadingType === cfg.type
                        ? 'Uploading PDF...'
                        : cfg.active
                          ? `Upload New Version (Replaces Active v${cfg.active.version})`
                          : `Upload Official ${cfg.type === 'label' ? 'Label' : 'Artist'} Agreement PDF`}
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Version History Table */}
          <div className="rounded-2xl bg-[#111319] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.07] text-xs font-bold text-white">
              Agreement Template Version History
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0d0f14] border-b border-white/[0.07] text-slate-400">
                    <th className="py-3 px-4 font-medium">Type</th>
                    <th className="py-3 px-4 font-medium">Title &amp; File</th>
                    <th className="py-3 px-4 font-medium">Version</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Uploaded</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {templates.map((tpl) => (
                    <tr key={tpl.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 capitalize font-semibold text-slate-200">{tpl.agreementType}</td>
                      <td className="py-3 px-4">
                        <div className="text-white font-medium">{tpl.title}</div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {tpl.originalName} · {formatBytes(tpl.sizeBytes)}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#f0cf65]">v{tpl.version}</td>
                      <td className="py-3 px-4">
                        <span
                          className={
                            tpl.isActive ? 'text-emerald-300 font-semibold' : 'text-slate-400'
                          }
                        >
                          {tpl.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-400 font-mono text-[11px]">
                        {tpl.createdAt.slice(0, 10)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(tpl)}
                          className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200"
                        >
                          {tpl.isActive ? 'Set Inactive' : 'Set Active'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openAuthenticatedPdf(
                              `/api/super-admin/agreements/templates/${tpl.id}/download`,
                              tpl.title,
                              tpl.originalName
                            )
                          }
                          className="h-8 px-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200"
                          title="Download PDF"
                        >
                          <Download className="w-3.5 h-3.5 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(tpl)}
                          className="h-8 px-2 rounded-lg bg-rose-950/50 hover:bg-rose-900/60 text-rose-300"
                          title="Delete version"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {templates.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        No official Distribution Agreement PDFs uploaded yet. Upload both Artist and Label templates above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: SIGNED AGREEMENTS REVIEW QUEUE */}
      {section === 'signed' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Submissions', val: signedCounts.total },
              { label: 'Under Review', val: signedCounts.underReview, gold: true },
              { label: 'Approved', val: signedCounts.approved },
              { label: 'Rejected', val: signedCounts.rejected }
            ].map((c) => (
              <div key={c.label} className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
                <p className="text-xs text-slate-400">{c.label}</p>
                <p className={`text-xl font-bold tabular-nums mt-1 ${c.gold ? 'text-[#f0cf65]' : 'text-white'}`}>
                  {c.val}
                </p>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'UNDER_REVIEW', label: 'Agreement Under Review' },
                { id: 'APPROVED', label: 'Approved' },
                { id: 'REJECTED', label: 'Agreement Rejected' }
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`h-8 px-3 rounded-lg border whitespace-nowrap ${
                    statusFilter === st.id
                      ? 'bg-[#d4af37]/15 border-[#d4af37]/50 text-[#f0cf65] font-semibold'
                      : 'bg-[#090a0e] border-white/[0.08] text-slate-400 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-8 px-2.5 rounded-lg bg-[#090a0e] border border-white/[0.08] text-slate-200 text-xs"
              >
                <option value="all">All Types</option>
                <option value="artist">Artist Only</option>
                <option value="label">Label Only</option>
              </select>
            </div>

            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search artist, email, filename..."
                className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white focus:border-[#d4af37]/60 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[#111319] border border-white/[0.08] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0d0f14] border-b border-white/[0.07] text-slate-400">
                    <th className="py-3.5 px-4 font-medium">Artist / Label</th>
                    <th className="py-3.5 px-4 font-medium">Type</th>
                    <th className="py-3.5 px-4 font-medium">Signed PDF</th>
                    <th className="py-3.5 px-4 font-medium">Status</th>
                    <th className="py-3.5 px-4 font-medium">Submitted</th>
                    <th className="py-3.5 px-4 font-medium text-right">Review Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {signedItems.map((item) => (
                    <tr key={item.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white">{item.artistName}</div>
                        <div className="text-slate-400 text-[11px]">{item.userEmail}</div>
                      </td>
                      <td className="py-3.5 px-4 capitalize text-slate-200 font-medium">{item.accountType}</td>
                      <td className="py-3.5 px-4">
                        <div className="text-white truncate max-w-[200px] flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                          <span className="truncate">{item.originalName}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          v{item.templateVersion} · {formatBytes(item.sizeBytes)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-semibold ${
                            item.status === 'APPROVED'
                              ? 'text-emerald-300'
                              : item.status === 'REJECTED'
                                ? 'text-rose-300'
                                : 'text-amber-300'
                          }`}
                        >
                          {item.status === 'APPROVED'
                            ? 'Approved'
                            : item.status === 'REJECTED'
                              ? 'Rejected'
                              : 'Under Review'}
                        </span>
                        {item.rejectionReason && (
                          <div className="text-[11px] text-rose-300/90 max-w-[220px] truncate mt-0.5">
                            {item.rejectionReason}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]">
                        {item.submittedAt.slice(0, 10)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            openAuthenticatedPdf(
                              `/api/super-admin/agreements/signed/${item.id}/file`,
                              `${item.artistName} — ${item.originalName}`
                            )
                          }
                          className="h-8 px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" /> Preview
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openAuthenticatedPdf(
                              `/api/super-admin/agreements/signed/${item.id}/file`,
                              item.originalName,
                              item.originalName
                            )
                          }
                          className="h-8 px-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-slate-200"
                          title="Download PDF"
                        >
                          <Download className="w-3.5 h-3.5 inline" />
                        </button>
                        {item.status !== 'APPROVED' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(item);
                                setRejectReason('');
                              }}
                              disabled={reviewingId === item.id}
                              className="h-8 px-2.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/70 border border-rose-500/40 text-rose-300 inline-flex items-center gap-1"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewDecision(item, 'approve')}
                              disabled={reviewingId === item.id}
                              className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              {reviewingId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              Approve
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {signedItems.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        No signed agreements match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Authenticated PDF Preview Modal */}
      {(previewLoading || previewUrl) && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-5xl h-[88vh] rounded-2xl bg-[#111319] border border-white/[0.12] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#d4af37] shrink-0" />
                <span className="text-sm font-semibold text-white truncate">{previewTitle}</span>
              </div>
              <button
                type="button"
                onClick={closePreview}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 bg-[#090a0e] flex items-center justify-center">
              {previewLoading ? (
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading private PDF securely...
                </div>
              ) : previewUrl ? (
                <iframe
                  src={previewUrl}
                  title={previewTitle}
                  className="w-full h-full border-0"
                />
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Reject Signed Agreement Modal (Mandatory Reason) */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#111319] border border-rose-500/40 p-6 space-y-4 shadow-2xl">
            <div>
              <h3 className="text-base font-bold text-white">Reject Signed Agreement</h3>
              <p className="text-xs text-slate-400 mt-1">
                {rejectTarget.artistName} ({rejectTarget.userEmail}) — {rejectTarget.originalName}
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Rejection Reason (required — visible to artist)
              </label>
              <textarea
                rows={4}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explain what needs to be corrected before re-uploading (e.g., missing signature on page 4, illegible scan, wrong agreement version)..."
                className="w-full rounded-xl bg-[#090a0e] border border-white/[0.1] p-3 text-xs text-white focus:border-rose-500/60 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="h-9 px-3.5 rounded-xl bg-white/[0.06] text-xs text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectReason.trim() || reviewingId === rejectTarget.id}
                onClick={() => handleReviewDecision(rejectTarget, 'reject', rejectReason)}
                className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {reviewingId === rejectTarget.id ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
      <SuperAdminLabelTransfersCard token={token} showToast={showToast} />
    </div>
  );
};
