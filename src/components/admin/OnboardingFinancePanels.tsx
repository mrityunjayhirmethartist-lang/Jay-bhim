import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  IndianRupee,
  Server,
  Download,
  RefreshCw,
  Search,
  Eye,
  Plus,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Upload
} from 'lucide-react';
import { apiUrl } from '../../utils/api';
import type { OwnerApprovalProposalInput } from './adminTypes';

interface PanelCommonProps {
  token: string | null;
  includeTest: boolean;
  showToast: (type: 'ok' | 'err', text: string) => void;
  onProposeOwnerApproval: (proposal: OwnerApprovalProposalInput) => void;
}

// ==================== 1. ARTIST ONBOARDING & PROFILE REVIEW PANEL ====================
function normalizePanelStatus(
  item: any
):
  | 'Incomplete'
  | 'Profile Under Review'
  | 'Profile Approved – Agreement Pending'
  | 'Agreement Under Review'
  | 'Agreement Rejected'
  | 'Fully Approved'
  | 'Profile Rejected'
  | 'Changes Requested' {
  const raw = String(item?.profileStatus || item?.displayStatus || '')
    .trim()
    .toUpperCase()
    .replace(/[\s–-]+/g, '_');
  if (raw === 'APPROVED' || raw === 'FULLY_APPROVED') return 'Fully Approved';
  if (raw === 'AGREEMENT_UNDER_REVIEW') return 'Agreement Under Review';
  if (raw === 'AGREEMENT_REJECTED') return 'Agreement Rejected';
  if (raw === 'PROFILE_APPROVED' || raw === 'AGREEMENT_PENDING' || raw === 'PROFILE_APPROVED_AGREEMENT_PENDING')
    return 'Profile Approved – Agreement Pending';
  if (raw === 'REJECTED' || raw === 'PROFILE_REJECTED') return 'Profile Rejected';
  if (raw === 'CHANGES_REQUIRED' || raw === 'CHANGES_REQUESTED') return 'Changes Requested';
  if (raw === 'UNDER_REVIEW' || raw === 'PENDING_REVIEW' || raw === 'SUBMITTED' || raw === 'PROFILE_UNDER_REVIEW')
    return 'Profile Under Review';
  return 'Incomplete';
}

function getPanelProfile(item: any): Record<string, any> {
  return item?.artistProfile || item?.profileData || {};
}

function resolveFilterFromSubmenu(submenu: string): string {
  if (submenu === 'incomplete-profiles') return 'incomplete';
  if (submenu === 'pending-profile-reviews') return 'profile_under_review';
  if (submenu === 'agreement-pending') return 'agreement_pending';
  if (submenu === 'agreement-under-review') return 'agreement_under_review';
  if (submenu === 'agreement-rejected') return 'agreement_rejected';
  if (submenu === 'approved-artists') return 'fully_approved';
  if (submenu === 'rejected-profiles') return 'profile_rejected';
  return 'all';
}

export const ArtistOnboardingPanel: React.FC<
  PanelCommonProps & { activeSubmenu: string }
> = ({ token, includeTest, activeSubmenu, showToast, onProposeOwnerApproval }) => {
  const [items, setItems] = useState<any[]>([]);
  const [counts, setCounts] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>(() => resolveFilterFromSubmenu(activeSubmenu));
  const [search, setSearch] = useState('');
  const [inspectedProfile, setInspectedProfile] = useState<any | null>(null);
  const [dataUnavailable, setDataUnavailable] = useState(false);
  const [agreementRejectReason, setAgreementRejectReason] = useState('');
  const [showAgreementRejectBox, setShowAgreementRejectBox] = useState(false);
  const [agreementReviewBusy, setAgreementReviewBusy] = useState(false);

  useEffect(() => {
    setStatusFilter(resolveFilterFromSubmenu(activeSubmenu));
  }, [activeSubmenu]);

  const loadProfiles = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setDataUnavailable(false);
    try {
      const params = new URLSearchParams();
      params.set('includeTest', String(includeTest));
      params.set('status', statusFilter);
      if (search.trim()) params.set('q', search.trim());
      const res = await fetch(apiUrl(`/api/super-admin/artist-profiles?${params.toString()}`), {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || data.dataUnavailable) {
        setDataUnavailable(true);
        return;
      }
      setItems(data.items || []);
      setCounts(data.counts || null);
    } catch (err: any) {
      showToast('err', err.message || 'Failed to load artist onboarding queue.');
      setDataUnavailable(true);
    } finally {
      setLoading(false);
    }
  }, [token, includeTest, statusFilter, search, showToast]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const handleMarkUnderReview = async (userId: string) => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl(`/api/super-admin/artist-profiles/${userId}/review`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ decision: 'under_review' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update status.');
      showToast('ok', 'Artist profile marked Under Review.');
      loadProfiles();
    } catch (err: any) {
      showToast('err', err.message);
    }
  };

  const handleDownloadSignedAgreement = async (agreementId: string, originalName?: string) => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl(`/api/super-admin/agreements/signed/${agreementId}/file?disposition=attachment`), {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error || 'Failed to download signed agreement.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = originalName || 'signed-agreement.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      showToast('err', err.message || 'Download failed.');
    }
  };

  const handleAgreementDecision = async (
    agreementId: string,
    decision: 'approve' | 'reject',
    reason?: string
  ) => {
    if (!token) return;
    if (decision === 'reject' && !String(reason || '').trim()) {
      showToast('err', 'Rejection reason is required.');
      return;
    }
    setAgreementReviewBusy(true);
    try {
      const res = await fetch(apiUrl(`/api/super-admin/agreements/signed/${agreementId}/review`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ decision, reason: reason?.trim() })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Failed to review agreement.');
      showToast(
        'ok',
        decision === 'approve'
          ? 'Signed agreement approved! Account is now Fully Approved.'
          : 'Signed agreement rejected. Artist notified to re-upload.'
      );
      setInspectedProfile(null);
      setShowAgreementRejectBox(false);
      setAgreementRejectReason('');
      loadProfiles();
    } catch (err: any) {
      showToast('err', err.message || 'Agreement review failed.');
    } finally {
      setAgreementReviewBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Two-Step Onboarding Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Profile Under Review', val: counts?.pendingReview, gold: true },
          { label: 'Agreement Pending', val: counts?.agreementPending },
          { label: 'Agreement Under Review', val: counts?.agreementUnderReview, gold: true },
          { label: 'Agreement Rejected', val: counts?.agreementRejected },
          { label: 'Fully Approved', val: counts?.approved },
          { label: 'Profile Rejected', val: counts?.rejectedOrChanges }
        ].map(c => (
          <div key={c.label} className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
            <p className="text-[11px] text-slate-400">{c.label}</p>
            <p className={`text-xl font-bold tabular-nums mt-1.5 ${c.gold ? 'text-[#f0cf65]' : 'text-white'}`}>
              {dataUnavailable ? '—' : Number(c.val ?? 0)}
            </p>
          </div>
        ))}
      </div>

      {/* Filters & Search */}
      <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { id: 'all', label: 'All' },
            { id: 'profile_under_review', label: 'Profile Under Review' },
            { id: 'agreement_pending', label: 'Profile Approved – Agreement Pending' },
            { id: 'agreement_under_review', label: 'Agreement Under Review' },
            { id: 'agreement_rejected', label: 'Agreement Rejected' },
            { id: 'fully_approved', label: 'Fully Approved' },
            { id: 'profile_rejected', label: 'Profile Rejected' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`h-8 px-3 rounded-lg border whitespace-nowrap transition-colors ${
                statusFilter === tab.id
                  ? 'bg-[#d4af37]/15 border-[#d4af37]/50 text-[#f0cf65] font-semibold'
                  : 'bg-[#090a0e] border-white/[0.08] text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-sm">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search display name, legal name, email..."
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/60 focus:outline-none text-xs text-white"
            />
          </div>
          <button
            type="button"
            onClick={loadProfiles}
            className="h-9 w-9 flex items-center justify-center rounded-xl bg-[#090a0e] border border-white/[0.08] text-slate-300 hover:text-white transition-colors"
            title="Refresh Queue"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Onboarding Queue */}
      <div className="rounded-2xl bg-[#111319] border border-white/[0.08] overflow-hidden">
        {/* Mobile Card View */}
        <div className="md:hidden divide-y divide-white/[0.06]">
          {items.map(item => {
            const p = getPanelProfile(item);
            const st = normalizePanelStatus(item);
            const verified = item.emailVerified ?? item.isActive;
            return (
              <div key={item.userId} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">
                      {p.displayName || p.stageName || item.fullName}
                    </p>
                    <p className="text-slate-400 truncate">{item.email}</p>
                  </div>
                  <span className="font-semibold text-[#f0cf65] tabular-nums shrink-0">
                    {item.completionPercent}%
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300">
                  <span>Status: {st}</span>
                  {item.isResubmission && (
                    <span className="text-amber-300 font-medium">
                      Resubmitted #{item.resubmissionCount || 1}
                    </span>
                  )}
                  <span>Email: {verified ? 'Verified' : 'Unverified'}</span>
                  {item.reviewedAt && st === 'Fully Approved' && (
                    <span className="text-emerald-300">Approved: {String(item.reviewedAt).slice(0, 10)}</span>
                  )}
                </div>
                {item.latestAgreement && (
                  <p className="text-[11px] text-blue-300 truncate">
                    Agreement: {item.latestAgreement.originalName} ({item.latestAgreement.status})
                  </p>
                )}
                {item.rejectionReason &&
                  (st === 'Profile Rejected' || st === 'Agreement Rejected' || st === 'Changes Requested') && (
                    <p className="text-[11px] text-rose-300 line-clamp-2">Reason: {item.rejectionReason}</p>
                  )}
                <button
                  type="button"
                  onClick={() => setInspectedProfile(item)}
                  className="w-full h-9 rounded-xl bg-[#d4af37]/15 border border-[#d4af37]/40 text-[#f0cf65] font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" /> Review Profile
                </button>
              </div>
            );
          })}
          {items.length === 0 && (
            <p className="py-10 text-center text-xs text-slate-500">
              {dataUnavailable ? 'Data Unavailable.' : '0 artist profiles match your filter.'}
            </p>
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/[0.07] bg-[#0d0f14] text-slate-400">
                <th className="py-3.5 px-4 font-medium">Artist / Label</th>
                <th className="py-3.5 px-4 font-medium">Completion</th>
                <th className="py-3.5 px-4 font-medium">Profile Status</th>
                <th className="py-3.5 px-4 font-medium">Email</th>
                <th className="py-3.5 px-4 font-medium">Review / Approval Date</th>
                <th className="py-3.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {items.map(item => {
                const p = getPanelProfile(item);
                const st = normalizePanelStatus(item);
                const verified = item.emailVerified ?? item.isActive;
                return (
                <tr key={item.userId} className="hover:bg-white/[0.02]">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-white">
                      {p.displayName || p.stageName || item.fullName}
                    </div>
                    <div className="text-xs text-slate-400">
                      {item.email} · {item.artistTypeLabel || p.artistType || 'Artist'}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-medium tabular-nums text-[#f0cf65]">
                    {item.completionPercent}%
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`font-medium ${
                        st === 'Fully Approved'
                          ? 'text-emerald-300'
                          : st === 'Profile Approved – Agreement Pending'
                            ? 'text-cyan-300'
                            : st === 'Profile Rejected' || st === 'Agreement Rejected' || st === 'Changes Requested'
                              ? 'text-rose-300'
                              : st === 'Profile Under Review' || st === 'Agreement Under Review'
                                ? 'text-amber-300'
                                : 'text-slate-400'
                      }`}
                    >
                      {st}
                    </span>
                    {item.isResubmission && (
                      <div className="text-[10px] text-amber-300 mt-0.5">
                        Resubmitted #{item.resubmissionCount || 1}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    {verified ? (
                      <span className="text-emerald-300 font-medium">Verified</span>
                    ) : (
                      <span className="text-rose-300 font-medium">Unverified</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-slate-300">
                    {item.latestAgreement ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleDownloadSignedAgreement(item.latestAgreement.id, item.latestAgreement.originalName)
                        }
                        className="inline-flex items-center gap-1 text-blue-300 hover:underline max-w-[190px] truncate"
                      >
                        <Download className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.latestAgreement.originalName}</span>
                      </button>
                    ) : item.reviewedAt && st === 'Fully Approved' ? (
                      `Approved ${String(item.reviewedAt).slice(0, 10)}`
                    ) : item.rejectionReason &&
                      (st === 'Profile Rejected' || st === 'Agreement Rejected' || st === 'Changes Requested') ? (
                      `Rejected: ${String(item.rejectionReason).slice(0, 34)}`
                    ) : item.submittedAt ? (
                      `Submitted ${String(item.submittedAt).slice(0, 10)}`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAgreementRejectBox(false);
                        setAgreementRejectReason('');
                        setInspectedProfile(item);
                      }}
                      className="h-8 px-3 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/40 text-[#f0cf65] hover:bg-[#d4af37]/25 font-medium inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" /> Review
                    </button>
                  </td>
                </tr>
                );
              })}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    {dataUnavailable ? 'Data Unavailable.' : '0 artist profiles match your filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Profile Inspection Modal */}
      {inspectedProfile && (() => {
        const mp = getPanelProfile(inspectedProfile);
        const mst = normalizePanelStatus(inspectedProfile);
        const mVerified = inspectedProfile.emailVerified ?? inspectedProfile.isActive;
        return (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-3xl w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-[#111319] border border-white/[0.1] p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-white/[0.08] pb-3.5">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Artist Profile Review · {mp.displayName || mp.stageName || inspectedProfile.fullName}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  {inspectedProfile.email} · {inspectedProfile.completionPercent}% Complete · {mst}
                  {inspectedProfile.isResubmission ? ` · Resubmitted #${inspectedProfile.resubmissionCount || 1}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedProfile(null)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>

            {inspectedProfile.reviewedAt && (
              <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-white">Last Reviewed:</strong> {String(inspectedProfile.reviewedAt).slice(0, 19).replace('T', ' ')}
                  {inspectedProfile.reviewedBy ? ` by ${inspectedProfile.reviewedBy}` : ''}
                </span>
                {mst === 'Fully Approved' && <span className="font-semibold text-emerald-300">Fully Approved</span>}
              </div>
            )}

            {inspectedProfile.rejectionReason && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/35 text-xs text-rose-200">
                <strong className="text-white">Rejection / Revision Reason:</strong> {inspectedProfile.rejectionReason}
              </div>
            )}

            {mp.profileImageUrl && (
              <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.06]">
                <img
                  src={apiUrl(mp.profileImageUrl)}
                  alt="Artist Profile"
                  className="w-16 h-16 rounded-xl object-cover border border-white/[0.1]"
                />
                <div className="text-xs space-y-1">
                  <div className="font-semibold text-white">
                    Legal Name: {mp.legalName || '—'}
                  </div>
                  <div className="text-slate-400">
                    {[mp.city, mp.stateRegion, mp.country].filter(Boolean).join(', ') || '—'}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                ['Legal Name', mp.legalName],
                ['Display / Stage Name', mp.displayName || mp.stageName],
                ['Artist Type', mp.artistType],
                ['Primary Genre', mp.musicGenre || mp.primaryGenre],
                ['Country', mp.country],
                ['State / Region', mp.stateRegion],
                ['City', mp.city],
                ['Contact Email', mp.contactEmail || inspectedProfile.email],
                ['Phone Number', mp.phoneNumber],
                ['Email OTP Verified', mVerified ? 'Yes' : 'No'],
                ['Submitted Date', inspectedProfile.submittedAt ? String(inspectedProfile.submittedAt).slice(0, 10) : '—'],
                ['Resubmission Status', inspectedProfile.isResubmission ? `Yes (#${inspectedProfile.resubmissionCount || 1})` : 'Initial Submission']
              ].map(([label, val]) => (
                <div key={String(label)} className="p-3 rounded-xl bg-[#090a0e] border border-white/[0.06]">
                  <div className="text-xs text-slate-400">{label}</div>
                  <div className="font-medium text-white mt-0.5 break-all">{val || '—'}</div>
                </div>
              ))}
            </div>

            <div className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.06] text-xs space-y-1">
              <div className="text-xs text-slate-400">Artist Biography</div>
              <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">
                {mp.biography || mp.bio || '—'}
              </p>
            </div>

            {(mp.spotifyUrl || mp.youtubeUrl || mp.otherDspUrls) && (
              <div className="flex flex-wrap gap-3 text-xs">
                {mp.spotifyUrl && (
                  <a
                    href={mp.spotifyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
                  >
                    Spotify Link <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {mp.youtubeUrl && (
                  <a
                    href={mp.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-rose-300 hover:underline"
                  >
                    YouTube Link <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            {inspectedProfile.missingFields?.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-950/35 border border-amber-500/35 text-xs text-amber-200">
                Incomplete fields: {inspectedProfile.missingFields.join(', ')}
              </div>
            )}

            {/* Stage 2 Signed Agreement Review Box */}
            {inspectedProfile.latestAgreement && (
              <div className="p-4 rounded-xl bg-[#090a0e] border border-blue-500/30 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        Signed {inspectedProfile.latestAgreement.accountType === 'label' ? 'Label' : 'Artist'} Agreement ·{' '}
                        {inspectedProfile.latestAgreement.originalName}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        Template v{inspectedProfile.latestAgreement.templateVersion} · Status: {inspectedProfile.latestAgreement.status}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadSignedAgreement(
                        inspectedProfile.latestAgreement.id,
                        inspectedProfile.latestAgreement.originalName
                      )
                    }
                    className="h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Download PDF
                  </button>
                </div>

                {inspectedProfile.latestAgreement.status !== 'APPROVED' && (
                  <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
                    {showAgreementRejectBox && (
                      <textarea
                        rows={2}
                        value={agreementRejectReason}
                        onChange={(e) => setAgreementRejectReason(e.target.value)}
                        placeholder="Mandatory rejection reason visible to artist..."
                        className="w-full rounded-xl bg-[#111319] border border-rose-500/40 p-2.5 text-xs text-white focus:outline-none"
                      />
                    )}
                    <div className="flex flex-wrap justify-end gap-2">
                      {!showAgreementRejectBox ? (
                        <button
                          type="button"
                          onClick={() => setShowAgreementRejectBox(true)}
                          className="h-8 px-3 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-300 font-semibold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject Agreement
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={agreementReviewBusy || !agreementRejectReason.trim()}
                          onClick={() =>
                            handleAgreementDecision(
                              inspectedProfile.latestAgreement.id,
                              'reject',
                              agreementRejectReason
                            )
                          }
                          className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-semibold"
                        >
                          Confirm Agreement Rejection
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={agreementReviewBusy}
                        onClick={() => handleAgreementDecision(inspectedProfile.latestAgreement.id, 'approve')}
                        className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve Agreement (Activate Account)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-white/[0.08]">
              {mst === 'Profile Under Review' && (
                <button
                  type="button"
                  onClick={() => {
                    handleMarkUnderReview(inspectedProfile.userId);
                    setInspectedProfile(null);
                  }}
                  className="h-9 px-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.12] text-slate-200 text-xs font-semibold whitespace-nowrap"
                >
                  Mark Under Review
                </button>
              )}

              {(mst === 'Profile Under Review' || mst === 'Incomplete' || mst === 'Profile Rejected' || mst === 'Changes Requested') && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectedProfile;
                      setInspectedProfile(null);
                      onProposeOwnerApproval({
                        actionType: 'PROFILE_REQUEST_CHANGES',
                        targetType: 'artist_profile',
                        targetId: target.userId,
                        title: `Request Profile Changes · ${target.email}`,
                        explanation: `Requests profile corrections from ${target.email} and notifies them via email & alert.`,
                        consequences: 'Dashboard and uploads stay locked until artist edits and resubmits.',
                        proposedChanges: { userId: target.userId, status: 'Changes Requested' },
                        payload: {},
                        requiresReason: true
                      });
                    }}
                    className="h-9 px-3.5 rounded-xl bg-amber-950/70 border border-amber-500/40 text-amber-300 text-xs font-semibold whitespace-nowrap"
                  >
                    Request Changes
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectedProfile;
                      setInspectedProfile(null);
                      onProposeOwnerApproval({
                        actionType: 'PROFILE_REJECT',
                        targetType: 'artist_profile',
                        targetId: target.userId,
                        title: `Reject Artist Profile · ${target.email}`,
                        explanation: `Rejects Artist Profile for ${target.email} with a mandatory audit reason.`,
                        consequences: 'Artist cannot proceed to the Distribution Agreement stage until resubmitted & approved.',
                        proposedChanges: { userId: target.userId, status: 'Profile Rejected' },
                        payload: {},
                        requiresReason: true
                      });
                    }}
                    className="h-9 px-3.5 rounded-xl bg-red-950/70 border border-red-500/40 text-red-300 text-xs font-semibold whitespace-nowrap"
                  >
                    Reject Profile
                  </button>

                  <button
                    type="button"
                    disabled={inspectedProfile.completionPercent < 100}
                    onClick={() => {
                      const target = inspectedProfile;
                      setInspectedProfile(null);
                      onProposeOwnerApproval({
                        actionType: 'PROFILE_APPROVE',
                        targetType: 'artist_profile',
                        targetId: target.userId,
                        title: `Stage 1 Approve Profile · ${target.email}`,
                        explanation: `Approves Stage 1 profile for ${target.email} and prompts them to download, sign, and upload the official ${target.artistTypeLabel || 'Artist'} Distribution Agreement.`,
                        consequences:
                          'Moves account to "Profile Approved – Agreement Pending". Uploads, releases, payments, and promo slots remain locked until Stage 2 signed agreement is approved.',
                        proposedChanges: { userId: target.userId, status: 'Profile Approved – Agreement Pending' },
                        payload: {}
                      });
                    }}
                    className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Approve Profile (Stage 1)
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
};

// ==================== 2. FIRST 10 FREE ARTISTS PROMOTIONAL PROGRAM PANEL ====================
export const PromotionalProgramPanel: React.FC<PanelCommonProps> = ({
  token,
  showToast,
  onProposeOwnerApproval
}) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const loadPromo = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/super-admin/promotions'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      const d = await res.json();
      if (res.ok) setData(d);
    } catch (err: any) {
      showToast('err', err.message || 'Failed to load promotional slots.');
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    loadPromo();
  }, [loadPromo]);

  const approved: any[] = data?.approvedPromotions || [];
  const eligible: any[] = data?.eligibleApplications || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-[#d4af37]" />
            First 10 Approved Artists — 1 Month Free Plan
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Capped at 10 verified slots · Verified email artists only · Zero auto-charge
          </p>
        </div>
        <button
          type="button"
          onClick={loadPromo}
          className="h-9 px-3.5 rounded-xl bg-[#111319] border border-white/[0.08] hover:border-[#d4af37]/40 text-xs font-medium text-slate-300 inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Slots
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Slot Cap', val: data?.totalSlots ?? 10 },
          { label: 'Slots Used', val: data?.slotsUsed ?? 0, gold: true },
          { label: 'Slots Remaining', val: data?.slotsRemaining ?? 10 },
          { label: 'Active Free Plans', val: data?.activeCount ?? 0 },
          { label: 'Expired Plans', val: data?.expiredCount ?? 0 },
          { label: 'Revoked Slots', val: data?.revokedCount ?? 0 }
        ].map(k => (
          <div key={k.label} className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
            <p className="text-xs text-slate-400">{k.label}</p>
            <p className={`text-xl font-bold tabular-nums mt-1.5 ${k.gold ? 'text-[#f0cf65]' : 'text-white'}`}>
              {k.val}
            </p>
          </div>
        ))}
      </div>

      {eligible.length > 0 && (
        <div className="rounded-2xl bg-[#111319] border border-white/[0.08] p-4 space-y-2.5">
          <h4 className="text-xs font-semibold text-[#f0cf65]">
            Eligible Pending Applications ({eligible.length})
          </h4>
          <div className="space-y-1.5 text-xs">
            {eligible.map(app => (
              <div
                key={app.userId}
                className="p-3 rounded-xl bg-[#090a0e] border border-white/[0.06] flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-semibold text-white">{app.displayName}</span>
                  <span className="text-slate-400 ml-2">({app.email})</span>
                </div>
                <span className="text-xs font-medium text-amber-300">{app.profileStatus}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-[#111319] border border-white/[0.08] overflow-x-auto">
        <div className="p-4 border-b border-white/[0.07]">
          <h4 className="text-sm font-semibold text-white">Allocated Promotional Slots ({approved.length}/10)</h4>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-white/[0.07] bg-[#0d0f14] text-slate-400">
              <th className="py-3 px-4 font-medium">Slot</th>
              <th className="py-3 px-4 font-medium">Artist</th>
              <th className="py-3 px-4 font-medium">Activated</th>
              <th className="py-3 px-4 font-medium">Expires</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {approved.map(p => (
              <tr key={p.id} className="hover:bg-white/[0.02]">
                <td className="py-3 px-4 font-bold text-[#f0cf65] tabular-nums">#{p.slotNumber}</td>
                <td className="py-3 px-4">
                  <div className="font-semibold text-white">{p.artistDisplayName}</div>
                  <div className="text-xs text-slate-400">{p.userEmail}</div>
                </td>
                <td className="py-3 px-4 text-slate-300 tabular-nums whitespace-nowrap">
                  {String(p.activatedAt || '').slice(0, 10)}
                </td>
                <td className="py-3 px-4 text-slate-300 tabular-nums whitespace-nowrap">
                  {String(p.expiresAt || '').slice(0, 10)}
                </td>
                <td className="py-3 px-4 font-medium">
                  <span
                    className={
                      p.status === 'ACTIVE'
                        ? 'text-emerald-300'
                        : p.status === 'EXPIRED'
                          ? 'text-amber-300'
                          : 'text-rose-300'
                    }
                  >
                    {p.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  {p.status === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={() =>
                        onProposeOwnerApproval({
                          actionType: 'PROMO_REVOKE',
                          targetType: 'promotional_allocation',
                          targetId: p.userId,
                          title: `Revoke Promo Slot #${p.slotNumber} · ${p.userEmail}`,
                          explanation: `Revokes active First-10 complimentary plan from ${p.userEmail}.`,
                          consequences: 'Artist loses complimentary plan entitlement immediately and must purchase a paid plan for new releases.',
                          proposedChanges: { userId: p.userId, slotNumber: p.slotNumber, newStatus: 'REVOKED' },
                          payload: {},
                          requiresReason: true
                        })
                      }
                      className="h-8 px-3 rounded-lg bg-red-950/70 border border-red-500/40 text-red-300 font-medium whitespace-nowrap"
                    >
                      Revoke Access
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {approved.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500">
                  0 of 10 promotional slots have been allocated yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ==================== 3. FINANCIAL GOVERNANCE & VERIFIED STATEMENTS PANEL ====================
export const FinancialGovernancePanel: React.FC<PanelCommonProps> = ({
  token,
  showToast,
  onProposeOwnerApproval
}) => {
  const [gov, setGov] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [batchImporting, setBatchImporting] = useState(false);
  const [clearingId, setClearingId] = useState<string | null>(null);
  const [csvImportText, setCsvImportText] = useState('');
  const [form, setForm] = useState({
    userId: '',
    month: new Date().toISOString().slice(0, 7),
    monthLabel: '',
    status: 'In Clearance' as 'In Clearance' | 'Processing' | 'Pending Verification' | 'Cleared',
    grossRoyalty: '',
    netRoyalty: '',
    streams: '',
    payoutDate: '',
    statementRef: '',
    spotify: '',
    appleMusic: '',
    youtubeMusic: '',
    jioSaavn: '',
    amazonMusic: '',
    otherDSPs: ''
  });

  const loadGovernance = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/super-admin/financial-governance'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      const d = await res.json();
      if (res.ok) setGov(d);
    } catch (err: any) {
      showToast('err', err.message || 'Failed to load financial governance.');
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    loadGovernance();
  }, [loadGovernance]);

  const handleImportStatement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !form.userId) return;
    setImporting(true);
    try {
      const dspBreakdownInput: Record<string, number> = {};
      if (form.spotify.trim() !== '') dspBreakdownInput.spotify = Number(form.spotify);
      if (form.appleMusic.trim() !== '') dspBreakdownInput.appleMusic = Number(form.appleMusic);
      if (form.youtubeMusic.trim() !== '') dspBreakdownInput.youtubeMusic = Number(form.youtubeMusic);
      if (form.jioSaavn.trim() !== '') dspBreakdownInput.jioSaavn = Number(form.jioSaavn);
      if (form.amazonMusic.trim() !== '') dspBreakdownInput.amazonMusic = Number(form.amazonMusic);
      if (form.otherDSPs.trim() !== '') dspBreakdownInput.otherDSPs = Number(form.otherDSPs);

      const res = await fetch(apiUrl('/api/super-admin/financial-governance/statements'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          userId: form.userId,
          month: form.month,
          monthLabel: form.monthLabel || form.month,
          status: form.status,
          grossRoyalty: Number(form.grossRoyalty || form.netRoyalty || 0),
          netRoyalty: Number(form.netRoyalty || 0),
          streams: Number(form.streams || 0),
          ...(form.payoutDate.trim() ? { payoutDate: form.payoutDate.trim() } : {}),
          ...(form.statementRef.trim() ? { statementRef: form.statementRef.trim() } : {}),
          ...(Object.keys(dspBreakdownInput).length > 0 ? { dspBreakdown: dspBreakdownInput } : {})
        })
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to record DSP statement.');
      showToast('ok', `DSP statement ${d.statementId} (${form.status}) recorded into ledger.`);
      setForm(f => ({
        ...f,
        grossRoyalty: '',
        netRoyalty: '',
        streams: '',
        monthLabel: '',
        payoutDate: '',
        statementRef: '',
        spotify: '',
        appleMusic: '',
        youtubeMusic: '',
        jioSaavn: '',
        amazonMusic: '',
        otherDSPs: ''
      }));
      loadGovernance();
    } catch (err: any) {
      showToast('err', err.message);
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadEmptyTemplate = () => {
    const header =
      'artistEmail,month,monthLabel,grossRoyalty,netRoyalty,streams,spotify,appleMusic,youtubeMusic,jioSaavn,amazonMusic,otherDSPs,statementRef,payoutDate\n';
    const blob = new Blob([header], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'naadferry_dsp_statement_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvImportText(text);
    e.target.value = '';
  };

  const handleBatchImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !csvImportText.trim()) return;
    setBatchImporting(true);
    try {
      const trimmed = csvImportText.trim();
      const payload = trimmed.startsWith('{') || trimmed.startsWith('[')
        ? (() => {
            const parsed = JSON.parse(trimmed);
            return Array.isArray(parsed) ? { statements: parsed } : parsed;
          })()
        : { csvText: trimmed };

      const res = await fetch(apiUrl('/api/super-admin/financial-governance/statements/import'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to import DSP statements.');
      showToast('ok', `Imported ${d.importedCount} DSP statement(s) into In Clearance status.`);
      setCsvImportText('');
      loadGovernance();
    } catch (err: any) {
      showToast('err', err.message || 'Invalid CSV or JSON statement batch.');
    } finally {
      setBatchImporting(false);
    }
  };

  const handleClearStatement = async (statementId: string) => {
    if (!token) return;
    setClearingId(statementId);
    try {
      const res = await fetch(
        apiUrl(`/api/super-admin/financial-governance/statements/${encodeURIComponent(statementId)}/clear`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({})
        }
      );
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to clear statement.');
      showToast('ok', `Statement ${statementId} verified and cleared to artist wallet.`);
      loadGovernance();
    } catch (err: any) {
      showToast('err', err.message || 'Statement clearance failed.');
    } finally {
      setClearingId(null);
    }
  };

  const balances: any[] = gov?.artistBalances || [];
  const pendingPayouts: any[] = gov?.pendingSettlements || [];
  const successfulPayouts: any[] = gov?.successfulPayouts || [];
  const statements: any[] = gov?.verifiedStatements || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-[#d4af37]" />
            Financial Governance &amp; Royalty Statements
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Cleared and in-clearance royalties computed strictly from imported DSP statements and verified payouts
          </p>
        </div>
        <button
          type="button"
          onClick={loadGovernance}
          className="h-9 px-3.5 rounded-xl bg-[#111319] border border-white/[0.08] text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Sync Ledger
        </button>
      </div>

      {/* Record Single DSP Royalty Statement */}
      <form onSubmit={handleImportStatement} className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-[#f0cf65] flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Record Verified DSP Royalty Statement
          </h4>
          <span className="text-[11px] text-slate-400">
            New imports default to In Clearance until explicitly cleared to artist wallet
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
          <select
            required
            value={form.userId}
            onChange={e => setForm({ ...form, userId: e.target.value })}
            className="sm:col-span-2 h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white"
          >
            <option value="">Select Artist...</option>
            {balances.map(b => (
              <option key={b.userId} value={b.userId}>
                {b.displayName} ({b.email})
              </option>
            ))}
          </select>
          <input
            type="month"
            required
            value={form.month}
            onChange={e => setForm({ ...form, month: e.target.value })}
            className="h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white tabular-nums"
          />
          <select
            value={form.status}
            onChange={e => setForm({ ...form, status: e.target.value as any })}
            className="h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white"
          >
            <option value="In Clearance">In Clearance</option>
            <option value="Processing">Processing</option>
            <option value="Pending Verification">Pending Verification</option>
            <option value="Cleared">Cleared</option>
          </select>
          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            placeholder="Net INR *"
            value={form.netRoyalty}
            onChange={e => setForm({ ...form, netRoyalty: e.target.value })}
            className="h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white tabular-nums"
          />
          <input
            type="number"
            min="0"
            placeholder="Verified Streams"
            value={form.streams}
            onChange={e => setForm({ ...form, streams: e.target.value })}
            className="h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white tabular-nums"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Gross INR (optional)"
            value={form.grossRoyalty}
            onChange={e => setForm({ ...form, grossRoyalty: e.target.value })}
            className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white tabular-nums"
          />
          <input
            type="date"
            placeholder="Settlement Date"
            value={form.payoutDate}
            onChange={e => setForm({ ...form, payoutDate: e.target.value })}
            className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white tabular-nums"
          />
          <input
            type="text"
            placeholder="Statement Ref (optional)"
            value={form.statementRef}
            onChange={e => setForm({ ...form, statementRef: e.target.value })}
            className="sm:col-span-2 h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Spotify INR"
            value={form.spotify}
            onChange={e => setForm({ ...form, spotify: e.target.value })}
            className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white tabular-nums"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Apple Music INR"
            value={form.appleMusic}
            onChange={e => setForm({ ...form, appleMusic: e.target.value })}
            className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white tabular-nums"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="YouTube INR"
            value={form.youtubeMusic}
            onChange={e => setForm({ ...form, youtubeMusic: e.target.value })}
            className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white tabular-nums"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="JioSaavn INR"
            value={form.jioSaavn}
            onChange={e => setForm({ ...form, jioSaavn: e.target.value })}
            className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white tabular-nums"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Amazon INR"
            value={form.amazonMusic}
            onChange={e => setForm({ ...form, amazonMusic: e.target.value })}
            className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white tabular-nums"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Other DSPs INR"
            value={form.otherDSPs}
            onChange={e => setForm({ ...form, otherDSPs: e.target.value })}
            className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-white tabular-nums"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={importing}
            className="h-10 px-4 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] text-xs font-semibold whitespace-nowrap disabled:opacity-50"
          >
            {importing ? 'Recording...' : 'Record DSP Statement'}
          </button>
        </div>
      </form>

      {/* Bulk DSP Statement Import (CSV / JSON) */}
      <form onSubmit={handleBatchImport} className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-cyan-400" /> Bulk DSP Statement Import (CSV / JSON)
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Imported batches are strictly saved as In Clearance and do not credit Cleared Available Balance until verified below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadEmptyTemplate}
              className="h-8 px-3 rounded-lg bg-[#090a0e] border border-white/[0.08] text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download Empty CSV Template
            </button>
            <label className="h-8 px-3 rounded-lg bg-[#090a0e] border border-white/[0.08] text-[11px] text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Load .CSV / .JSON
              <input type="file" accept=".csv,.json,text/csv,application/json" onChange={handleCsvFileUpload} className="hidden" />
            </label>
          </div>
        </div>
        <textarea
          rows={3}
          value={csvImportText}
          onChange={e => setCsvImportText(e.target.value)}
          placeholder="Paste CSV (with header row) or JSON array of verified DSP royalty statements..."
          className="w-full p-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs font-mono text-white placeholder-slate-500"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={batchImporting || !csvImportText.trim()}
            className="h-9 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold disabled:opacity-50"
          >
            {batchImporting ? 'Importing...' : 'Import as In Clearance'}
          </button>
        </div>
      </form>

      {/* Recorded & Clearance Statements Table */}
      <div className="rounded-2xl bg-[#111319] border border-white/[0.08] overflow-x-auto">
        <div className="p-4 border-b border-white/[0.07] flex items-center justify-between">
          <h4 className="text-sm font-semibold text-white">
            DSP Royalty Statements ({statements.length})
          </h4>
          <span className="text-xs text-slate-400">Only Cleared statements credit artist available balance</span>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-white/[0.07] bg-[#0d0f14] text-slate-400">
              <th className="py-3 px-4 font-medium">Statement ID</th>
              <th className="py-3 px-4 font-medium">Artist User ID</th>
              <th className="py-3 px-4 font-medium">Period</th>
              <th className="py-3 px-4 font-medium">Streams</th>
              <th className="py-3 px-4 font-medium">Gross / Net (₹)</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Verification</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {statements.map(s => (
              <tr key={s.statementId}>
                <td className="py-3 px-4 font-mono text-[11px] text-blue-300">{s.statementId}</td>
                <td className="py-3 px-4 text-slate-300 font-mono text-[11px]">{s.userId}</td>
                <td className="py-3 px-4 text-white">{s.monthLabel || s.month}</td>
                <td className="py-3 px-4 text-slate-300 tabular-nums">{Number(s.streams || 0).toLocaleString('en-IN')}</td>
                <td className="py-3 px-4 tabular-nums">
                  <span className="text-slate-400">₹{Number(s.grossRoyalty || 0).toFixed(2)}</span>
                  <span className="text-slate-600 mx-1">/</span>
                  <span className="text-emerald-300 font-semibold">₹{Number(s.netRoyalty || 0).toFixed(2)}</span>
                </td>
                <td className="py-3 px-4">
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                      s.status === 'Cleared'
                        ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-950/70 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {s.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  {s.status !== 'Cleared' ? (
                    <button
                      type="button"
                      disabled={clearingId === s.statementId}
                      onClick={() => handleClearStatement(s.statementId)}
                      className="h-8 px-3 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/70 font-medium inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {clearingId === s.statementId ? 'Clearing...' : 'Verify & Clear'}
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400 font-mono">
                      {s.payoutDate || 'Cleared'}
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {statements.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  No verified royalty data available yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pending Settlements */}
      <div className="rounded-2xl bg-[#111319] border border-white/[0.08] overflow-x-auto">
        <div className="p-4 border-b border-white/[0.07]">
          <h4 className="text-sm font-semibold text-white">
            Pending Payout Settlements ({pendingPayouts.length})
          </h4>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-white/[0.07] bg-[#0d0f14] text-slate-400">
              <th className="py-3 px-4 font-medium">Reference</th>
              <th className="py-3 px-4 font-medium">User ID</th>
              <th className="py-3 px-4 font-medium">Method</th>
              <th className="py-3 px-4 font-medium">Amount</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {pendingPayouts.map(p => (
              <tr key={p.id}>
                <td className="py-3 px-4 font-medium text-white tabular-nums">{p.reference}</td>
                <td className="py-3 px-4 text-slate-400 tabular-nums">{p.userId}</td>
                <td className="py-3 px-4 text-slate-300">{p.method} ({p.details})</td>
                <td className="py-3 px-4 font-semibold text-[#f0cf65] tabular-nums">₹{Number(p.amountINR).toFixed(2)}</td>
                <td className="py-3 px-4 font-medium text-amber-300">{p.status}</td>
                <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                  {(p.status === 'Pending' || p.status === 'Processing') && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onProposeOwnerApproval({
                            actionType: 'PAYOUT_COMPLETE',
                            targetType: 'payout',
                            targetId: p.id,
                            title: `Complete Payout ${p.reference} (₹${Number(p.amountINR).toFixed(2)})`,
                            explanation: `Finalizes pending payout ${p.reference} and updates Artist Last Completed Payout.`,
                            consequences: 'Marks ledger payout as Completed.',
                            proposedChanges: { payoutId: p.id, status: 'Completed' },
                            payload: {}
                          })
                        }
                        className="h-8 px-3 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 font-medium"
                      >
                        Mark Paid
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onProposeOwnerApproval({
                            actionType: 'PAYOUT_REJECT',
                            targetType: 'payout',
                            targetId: p.id,
                            title: `Reject Payout ${p.reference}`,
                            explanation: `Rejects pending payout ${p.reference} and returns cleared funds to artist balance.`,
                            consequences: 'Marks payout request Rejected with audit reason.',
                            proposedChanges: { payoutId: p.id, status: 'Rejected' },
                            payload: {},
                            requiresReason: true
                          })
                        }
                        className="h-8 px-3 rounded-lg bg-red-950/70 border border-red-500/40 text-red-300 font-medium"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {pendingPayouts.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  0 pending payout requests.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Verified Artist Balances */}
      <div className="rounded-2xl bg-[#111319] border border-white/[0.08] overflow-x-auto">
        <div className="p-4 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold text-white">Verified Artist Balances ({balances.length})</h4>
          <span className="text-xs text-slate-400 tabular-nums">
            Statements: {statements.length} · Successful Payouts: {successfulPayouts.length}
          </span>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-white/[0.07] bg-[#0d0f14] text-slate-400">
              <th className="py-3 px-4 font-medium">Artist</th>
              <th className="py-3 px-4 font-medium">Cleared Balance</th>
              <th className="py-3 px-4 font-medium">In Clearance</th>
              <th className="py-3 px-4 font-medium">Verified Streams</th>
              <th className="py-3 px-4 font-medium">Paid Out</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {balances.map(b => (
              <tr key={b.userId}>
                <td className="py-3 px-4">
                  <div className="text-white font-semibold">{b.displayName}</div>
                  <div className="text-xs text-slate-400">{b.email}</div>
                </td>
                <td className="py-3 px-4 font-medium text-emerald-300 tabular-nums">
                  ₹{Number(b.clearedBalance || 0).toFixed(2)}
                </td>
                <td className="py-3 px-4 font-medium text-amber-300 tabular-nums">
                  ₹{Number(b.pendingRoyalties || 0).toFixed(2)}
                </td>
                <td className="py-3 px-4 text-slate-300 tabular-nums">
                  {Number(b.verifiedStreams || 0).toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-4 font-medium text-white tabular-nums">
                  ₹{Number(b.completedPayouts || 0).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ==================== 4. INFRASTRUCTURE, SCALABILITY & BACKUPS PANEL ====================
export const InfrastructurePanel: React.FC<{
  token: string | null;
  showToast: (type: 'ok' | 'err', text: string) => void;
}> = ({ token, showToast }) => {
  const [infra, setInfra] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildAuthHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (token && token !== 'cookie-session') {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }, [token]);

  const loadInfra = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/super-admin/infrastructure'), {
        credentials: 'include',
        headers: buildAuthHeaders()
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        if (d?.database) {
          setInfra(d);
        }
        const msg = d?.error || d?.message || `Failed to read infrastructure telemetry (${res.status}).`;
        setError(msg);
        showToast('err', msg);
        return;
      }
      setInfra(d);
    } catch (err: any) {
      const msg = err?.message || 'Failed to read infrastructure telemetry.';
      setError(msg);
      showToast('err', msg);
    } finally {
      setLoading(false);
    }
  }, [token, buildAuthHeaders, showToast]);

  useEffect(() => {
    loadInfra();
  }, [loadInfra]);

  const handleDownloadBackup = async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/super-admin/infrastructure/backup'), {
        credentials: 'include',
        headers: buildAuthHeaders()
      });
      if (!res.ok) {
        const errPayload = await res.json().catch(() => null);
        throw new Error(errPayload?.error || `Backup export failed (${res.status}).`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `naadferry_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('ok', 'JSON backup snapshot downloaded.');
    } catch (err: any) {
      showToast('err', err?.message || 'Backup export failed.');
    }
  };

  const db = infra?.database;
  const pool = db?.pool;
  const hasNumericPool =
    pool != null &&
    typeof pool === 'object' &&
    typeof pool.totalCount === 'number' &&
    typeof pool.idleCount === 'number' &&
    typeof pool.waitingCount === 'number';

  const dbEngineLabel = (() => {
    if (loading && !infra) return 'Loading database diagnostics...';
    if (error && !db) return 'Database diagnostics unavailable';
    if (db?.mode) return db.mode;
    if (db?.healthy === true) return 'PostgreSQL Connected (Neon Serverless)';
    if (db?.healthy === false) return `PostgreSQL Connection Error${db?.error ? `: ${db.error}` : ''}`;
    return 'Status Unavailable';
  })();

  const poolSummaryText = (() => {
    if (loading && !infra) return 'Loading pool status...';
    if (error && !db) return 'Pool telemetry unavailable (request failed)';
    if (hasNumericPool) {
      return `Pool Total: ${pool.totalCount} · Idle: ${pool.idleCount} · Waiting: ${pool.waitingCount}`;
    }
    return `Pool: ${db?.poolStatus || 'Not Available in Cloudflare Workers'}`;
  })();

  const promoUsed = infra?.promotionalSlots?.used ?? infra?.counters?.promotionalSlots ?? 0;
  const promoTotal = infra?.promotionalSlots?.total ?? 10;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-[#d4af37]" />
            Infrastructure &amp; Backup Snapshot
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Live database diagnostics, email queue metrics, and JSON data backup export
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadInfra}
            disabled={loading}
            className="h-9 px-3.5 rounded-xl bg-[#111319] border border-white/[0.08] text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />{' '}
            {loading ? 'Checking...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="h-9 px-3.5 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Download Backup JSON
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-red-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadInfra}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-100 font-medium"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-1.5">
          <p className="font-semibold text-[#f0cf65]">Database Engine &amp; Pool</p>
          <p
            className={`font-medium ${
              loading && !infra
                ? 'text-slate-300'
                : db?.healthy
                  ? 'text-emerald-300'
                  : error || db?.healthy === false
                    ? 'text-red-300'
                    : 'text-white'
            }`}
          >
            {dbEngineLabel}
          </p>
          <p className="text-slate-300 tabular-nums">{poolSummaryText}</p>
          {db?.latencyMs != null && (
            <p className="text-slate-400 tabular-nums">
              Query Latency: {db.latencyMs} ms{db?.driver ? ` · Driver: ${db.driver}` : ''}
            </p>
          )}
          {!hasNumericPool && db?.poolReason && (
            <p className="text-[11px] text-slate-500 leading-relaxed">{db.poolReason}</p>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-1.5">
          <p className="font-semibold text-[#f0cf65]">Email Delivery Queue</p>
          {loading && !infra ? (
            <p className="text-slate-400">Loading email queue...</p>
          ) : error && !infra?.emailQueue ? (
            <p className="text-red-300">Email queue telemetry unavailable</p>
          ) : (
            <>
              <p className="text-white font-medium tabular-nums">
                Sent: {infra?.emailQueue?.sent ?? 0} · Queued: {infra?.emailQueue?.queued ?? 0} · Failed:{' '}
                {infra?.emailQueue?.failed ?? 0}
              </p>
              <p className="text-slate-400 tabular-nums">
                Promo Slots Used: {promoUsed} / {promoTotal}
              </p>
            </>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-1.5">
          <p className="font-semibold text-[#f0cf65]">Rate &amp; Upload Guards</p>
          {loading && !infra ? (
            <p className="text-slate-400">Loading limits...</p>
          ) : error && !infra ? (
            <p className="text-red-300">Limits unavailable</p>
          ) : (
            <>
              <p className="text-slate-200 tabular-nums">
                Auth Limit: {infra?.limits?.authRateLimitPer15Min ?? 15} req / 15m
              </p>
              <p className="text-slate-400 tabular-nums">
                Max Audio: {infra?.limits?.maxAudioSizeMB ?? 150}MB · Artwork: {infra?.limits?.maxArtworkSizeMB ?? 25}MB · Profile:{' '}
                {infra?.limits?.maxProfileImageSizeMB ?? 10}MB
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
