import React, { useMemo, useState } from 'react';
import { Release } from '../../types';
import { apiUrl } from '../../utils/api';
import { getStatusBadgeStyle, normalizeDisplayStatus } from '../../pages/dashboard/ReleasesPage';
import {
  Disc3,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Globe,
  User as UserIcon,
  FileAudio,
  RefreshCw,
  Send,
  ShieldAlert,
  X
} from 'lucide-react';

interface AdminReleaseManagementProps {
  releases: Release[];
  token: string | null;
  currentUserId?: string;
  onReleaseUpdated: (updated: Release) => void;
  onRefresh: () => void;
}

export const AdminReleaseManagement: React.FC<AdminReleaseManagementProps> = ({
  releases,
  token,
  currentUserId,
  onReleaseUpdated,
  onRefresh
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedRelease, setSelectedRelease] = useState<Release | null>(null);
  const [reviewAction, setReviewAction] = useState<'approve' | 'request_changes' | 'reject' | 'mark_distributed'>('approve');
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const filterTabs = ['All', 'Under Review', 'Changes Requested', 'Approved', 'Distributed', 'Rejected', 'Draft'];

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: releases.length };
    for (const tab of filterTabs.slice(1)) map[tab] = 0;
    for (const r of releases) {
      const s = normalizeDisplayStatus(r.status);
      map[s] = (map[s] || 0) + 1;
    }
    return map;
  }, [releases]);

  const filteredReleases = useMemo(() => {
    return releases
      .filter(r => {
        const s = normalizeDisplayStatus(r.status);
        if (statusFilter !== 'All' && s !== statusFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          return (
            r.title.toLowerCase().includes(q) ||
            r.artist.toLowerCase().includes(q) ||
            (r.upc || '').toLowerCase().includes(q) ||
            r.id.toLowerCase().includes(q) ||
            (r.label || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime());
  }, [releases, statusFilter, search]);

  const openInspector = (rel: Release) => {
    setSelectedRelease(rel);
    setFeedback(null);
    const normalized = normalizeDisplayStatus(rel.status);
    setReviewAction(normalized === 'Approved' ? 'mark_distributed' : 'approve');
    setNotes(rel.adminReviewNotes || '');
    setReason('');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRelease || !token) return;
    setFeedback(null);

    if ((reviewAction === 'request_changes' || reviewAction === 'reject') && !reason.trim()) {
      setFeedback({ type: 'err', text: 'Please provide a clear explanation reason for this decision.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(apiUrl(`/api/admin/releases/${selectedRelease.id}/review`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: reviewAction,
          notes: notes.trim(),
          reason: reason.trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.release) {
        onReleaseUpdated(data.release);
        setSelectedRelease(data.release);
        setFeedback({ type: 'ok', text: data.message || `Release updated to ${data.release.status}.` });
      } else {
        setFeedback({ type: 'err', text: data.error || 'Failed to save release review decision.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network failure while submitting release review.' });
    } finally {
      setSubmitting(false);
    }
  };

  const isOwnRelease = Boolean(selectedRelease && currentUserId && selectedRelease.userId === currentUserId);

  return (
    <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-white font-display">
            Admin Release Management & Quality Review
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspect artwork, audio masters, metadata, artist links, and approve, request corrections, reject, or mark releases Distributed.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 font-semibold shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {filterTabs.map(tab => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors tabular-nums ${
                statusFilter === tab
                  ? 'bg-lime-500 text-slate-950 font-bold'
                  : 'bg-[#070b14] border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {tab} ({counts[tab] ?? 0})
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search release, artist, UPC, ID..."
            className="w-full h-10 pl-10 pr-3 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-xs text-white"
          />
        </div>
      </div>

      {/* Releases Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-[#070b14] text-slate-400">
              <th className="py-3 px-4 font-semibold">Release</th>
              <th className="py-3 px-4 font-semibold">Format / Tracks</th>
              <th className="py-3 px-4 font-semibold">UPC / Release ID</th>
              <th className="py-3 px-4 font-semibold">Submitted</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-slate-300">
            {filteredReleases.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500">
                  No releases match the selected filter.
                </td>
              </tr>
            ) : (
              filteredReleases.map(r => {
                const badge = getStatusBadgeStyle(r.status);
                return (
                  <tr key={r.id} className="hover:bg-slate-800/25 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                          {r.artworkUrl || r.coverUrl ? (
                            <img src={apiUrl(r.artworkUrl || r.coverUrl || '')} alt={r.title} className="w-full h-full object-cover" />
                          ) : (
                            <Disc3 className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate max-w-[210px]">{r.title}</div>
                          <div className="text-[11px] text-slate-400 truncate max-w-[210px]">
                            {r.artist} · {r.primaryGenre || 'Unspecified'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 tabular-nums">
                      {r.type} · {r.tracks?.length || 0} track(s)
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] tabular-nums text-slate-400">
                      <div>{r.upc || 'Pending'}</div>
                      <div className="text-[10px] text-slate-500">{r.id}</div>
                    </td>
                    <td className="py-3.5 px-4 tabular-nums text-slate-400 whitespace-nowrap">
                      {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${badge.className}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openInspector(r)}
                        className="px-3.5 py-1.5 rounded-lg bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold text-xs"
                      >
                        Inspect & Review
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Full Release Inspector & Review Modal */}
      {selectedRelease && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#090e1a] border border-slate-700 shadow-2xl p-6 space-y-6">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-xl font-bold text-white font-display">{selectedRelease.title}</h3>
                  <span className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold ${getStatusBadgeStyle(selectedRelease.status).className}`}>
                    {getStatusBadgeStyle(selectedRelease.status).label}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1 tabular-nums">
                  ID: {selectedRelease.id} · Artist: {selectedRelease.artist} · UPC: {selectedRelease.upc || 'Pending'} · Label: {selectedRelease.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRelease(null)}
                className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white"
                aria-label="Close release details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Artwork & Metadata Summary */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-5 text-xs">
              <div className="aspect-square rounded-2xl bg-[#070b14] border border-slate-800 overflow-hidden flex items-center justify-center">
                {selectedRelease.artworkUrl || selectedRelease.coverUrl ? (
                  <img
                    src={apiUrl(selectedRelease.artworkUrl || selectedRelease.coverUrl || '')}
                    alt={selectedRelease.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Disc3 className="w-10 h-10 text-slate-600" />
                )}
              </div>

              <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-xl bg-[#070b14] border border-slate-800">
                <div>
                  <span className="text-slate-500 block">Format / Language</span>
                  <span className="text-white font-semibold">{selectedRelease.type} · {selectedRelease.language}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Genre / Subgenre</span>
                  <span className="text-white font-semibold">
                    {selectedRelease.primaryGenre}{selectedRelease.secondaryGenre ? ` / ${selectedRelease.secondaryGenre}` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">AI Declaration</span>
                  <span className="text-white font-semibold">{selectedRelease.aiContentDeclaration || 'No AI'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Digital / Original Date</span>
                  <span className="text-white font-semibold tabular-nums">
                    {selectedRelease.digitalReleaseDate || selectedRelease.releaseDate}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">P Line / C Line</span>
                  <span className="text-white font-medium">
                    {selectedRelease.pLine || `℗ ${selectedRelease.copyrightYear} ${selectedRelease.recordingOwner}`} ·{' '}
                    {selectedRelease.cLine || `© ${selectedRelease.copyrightYear} ${selectedRelease.copyrightOwner}`}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Catalog # / Territories</span>
                  <span className="text-white font-medium">
                    {selectedRelease.catalogNumber || '—'} · {selectedRelease.territories}
                  </span>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <span className="text-slate-500 block mb-1">Distribution Platforms</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedRelease.distributionPlatforms && selectedRelease.distributionPlatforms.length > 0
                      ? selectedRelease.distributionPlatforms
                      : ['Spotify', 'Apple Music', 'YouTube Music']
                    ).map(p => (
                      <span key={p} className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-200 text-[11px]">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Artist Details */}
            {(selectedRelease.artistDetails?.primaryArtists?.length ||
              selectedRelease.artistDetails?.featuredArtists?.length) ? (
              <div className="space-y-2.5 text-xs">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <UserIcon className="w-4 h-4 text-lime-400" /> Artist Information & DSP Links
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    ...(selectedRelease.artistDetails?.primaryArtists || []),
                    ...(selectedRelease.artistDetails?.featuredArtists || [])
                  ].map((art, i) => (
                    <div key={i} className="p-3.5 rounded-xl bg-[#070b14] border border-slate-800 flex items-start gap-3">
                      <div className="w-11 h-11 rounded-lg bg-slate-900 border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                        {art.imageUrl ? (
                          <img src={apiUrl(art.imageUrl)} alt={art.name} className="w-full h-full object-cover" />
                        ) : (
                          <UserIcon className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="font-semibold text-white">
                          {art.name} <span className="text-[11px] text-lime-400">({art.role})</span>
                        </div>
                        {art.biography && <p className="text-[11px] text-slate-400 line-clamp-2">{art.biography}</p>}
                        <div className="flex flex-wrap gap-2 text-[11px] text-blue-400">
                          {art.spotifyProfile && <span>Spotify: {art.spotifyProfile}</span>}
                          {art.appleMusicProfile && <span>Apple: {art.appleMusicProfile}</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Tracks & Playable Audio Preview */}
            <div className="space-y-2.5 text-xs">
              <h4 className="font-bold text-white flex items-center gap-1.5">
                <FileAudio className="w-4 h-4 text-lime-400" /> Master Audio Tracks ({selectedRelease.tracks?.length || 0})
              </h4>
              <div className="space-y-2.5">
                {(selectedRelease.tracks || []).map((tr, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-[#070b14] border border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-white">
                          {tr.trackNumber}. {tr.title} {tr.version ? `(${tr.version})` : ''}
                        </span>
                        {tr.explicit && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                            Explicit
                          </span>
                        )}
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Artist: {tr.primaryArtist} · Composer: {tr.composer} · Lyricist: {tr.lyricist}
                          {tr.producer ? ` · Producer: ${tr.producer}` : ''}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        ISRC: {tr.isrc || 'Auto'} {tr.duration ? `· ${tr.duration}` : ''}
                      </span>
                    </div>
                    {tr.audioFileUrl ? (
                      <audio controls preload="metadata" src={apiUrl(tr.audioFileUrl)} className="w-full h-9" />
                    ) : (
                      <div className="text-[11px] text-rose-400">No audio file uploaded for this track.</div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Admin Decision Form */}
            <form onSubmit={handleReviewSubmit} className="p-5 rounded-2xl bg-[#070b14] border border-slate-800 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-white">Review Action & Status Transition</h4>
                {selectedRelease.reviewedByEmail && (
                  <span className="text-[11px] text-slate-400">Last reviewed by {selectedRelease.reviewedByEmail}</span>
                )}
              </div>

              {isOwnRelease && (
                <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-700/60 text-rose-200 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    Self-review prohibited: Administrators cannot approve, reject, or change review status on their own releases.
                  </span>
                </div>
              )}

              {feedback && (
                <div
                  className={`p-3 rounded-xl border ${
                    feedback.type === 'ok'
                      ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-200'
                      : 'bg-rose-950/50 border-rose-700/60 text-rose-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  disabled={isOwnRelease}
                  onClick={() => setReviewAction('approve')}
                  className={`p-2.5 rounded-xl border font-semibold flex items-center justify-center gap-1.5 ${
                    reviewAction === 'approve'
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                </button>
                <button
                  type="button"
                  disabled={isOwnRelease}
                  onClick={() => setReviewAction('request_changes')}
                  className={`p-2.5 rounded-xl border font-semibold flex items-center justify-center gap-1.5 ${
                    reviewAction === 'request_changes'
                      ? 'bg-orange-600 text-white border-orange-500'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Request Corrections
                </button>
                <button
                  type="button"
                  disabled={isOwnRelease}
                  onClick={() => setReviewAction('reject')}
                  className={`p-2.5 rounded-xl border font-semibold flex items-center justify-center gap-1.5 ${
                    reviewAction === 'reject'
                      ? 'bg-rose-600 text-white border-rose-500'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </button>
                <button
                  type="button"
                  disabled={isOwnRelease || (normalizeDisplayStatus(selectedRelease.status) !== 'Approved' && normalizeDisplayStatus(selectedRelease.status) !== 'Distributed')}
                  onClick={() => setReviewAction('mark_distributed')}
                  className={`p-2.5 rounded-xl border font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 ${
                    reviewAction === 'mark_distributed'
                      ? 'bg-lime-500 text-slate-950 border-lime-400 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" /> Mark Distributed
                </button>
              </div>

              {(reviewAction === 'request_changes' || reviewAction === 'reject') ? (
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Explanation Reason (Required for artist feedback) *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    placeholder="Specify exact artwork, metadata, or audio changes required..."
                    className="w-full p-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Reviewer Notes (Optional)</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Internal or artist-facing quality check notes..."
                    className="w-full p-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedRelease(null)}
                  className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white font-semibold"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={submitting || isOwnRelease}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-lime-500 hover:bg-lime-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Saving Decision...' : 'Confirm & Save Decision'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
