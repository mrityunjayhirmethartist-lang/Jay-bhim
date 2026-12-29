import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { LabelLayout } from '../../components/label/LabelLayout';
import { useLabelContext } from '../../components/label/LabelContext';
import {
  EmptyState,
  ErrorBanner,
  LabelCard,
  LoadingBlock,
  PageHeader,
  StatTile,
  StatusBadge,
  SuccessBanner,
  formatShortDate,
  labelFetch
} from '../../components/label/labelApi';
import { BadgeCheck, FileSignature, Plus, Scale, ShieldAlert } from 'lucide-react';

export const LabelRightsManagementPage: React.FC = () => {
  const { token } = useAuth();
  const { can } = useLabelContext();
  const [rights, setRights] = useState<any[]>([]);
  const [artists, setArtists] = useState<any[]>([]);
  const [releases, setReleases] = useState<any[]>([]);
  const [agreements, setAgreements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [artistLinkId, setArtistLinkId] = useState('');
  const [releaseId, setReleaseId] = useState('');
  const [scopeType, setScopeType] = useState<'ARTIST' | 'RELEASE' | 'CATALOGUE'>('RELEASE');
  const [rightsType, setRightsType] = useState('Digital Distribution');
  const [territories, setTerritories] = useState('Worldwide');
  const [platforms, setPlatforms] = useState('All DSPs');
  const [exclusive, setExclusive] = useState(false);
  const [agreementId, setAgreementId] = useState('');
  const [authorizationRef, setAuthorizationRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await labelFetch(token, '/api/label/rights');
      setRights(data.rights || []);
      setArtists(data.artists || []);
      setReleases(data.releases || []);
      setAgreements(data.agreements || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load rights records.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !artistLinkId) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const rel = releases.find((r) => r.id === releaseId);
      await labelFetch(token, '/api/label/rights', {
        method: 'POST',
        body: JSON.stringify({
          artistLinkId,
          releaseId: releaseId || null,
          releaseTitle: rel?.title || '',
          scopeType,
          rightsType,
          territories,
          platforms,
          exclusive,
          agreementId: agreementId || null,
          authorizationRef,
          status: 'PENDING_AUTHORIZATION'
        })
      });
      setSuccess('Rights record created with Pending Authorization status.');
      setAuthorizationRef('');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to create rights record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    if (!token) return;
    setError(null);
    setSuccess(null);
    try {
      await labelFetch(token, `/api/label/rights/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      setSuccess(`Rights record marked ${status.replace(/_/g, ' ')}.`);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to update rights status.');
    }
  };

  return (
    <LabelLayout title="Rights Management">
      <PageHeader
        title="Rights Management"
        subtitle="Track territories, platform scope, exclusivity, and authorization status. Linking an artist never auto-grants rights."
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      <div className="mb-5 p-3.5 rounded-xl bg-blue-950/35 border border-blue-800/60 text-blue-200 text-xs flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <span>
          Linking an artist via roster invitation keeps <strong className="text-white">rightsGranted = false</strong>. Activate a rights record or agreement here before activating revenue splits.
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatTile label="Total Rights Records" value={rights.length} icon={Scale} tone="blue" />
        <StatTile label="Active Authorizations" value={rights.filter((r) => r.status === 'ACTIVE').length} icon={BadgeCheck} tone="emerald" />
        <StatTile label="Pending Authorization" value={rights.filter((r) => r.status === 'PENDING_AUTHORIZATION').length} tone="amber" />
      </div>

      {can('rights:manage') && (
        <LabelCard className="mb-6">
          <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-400" />
            Register New Rights Record
          </h2>
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <select
              required
              value={artistLinkId}
              onChange={(e) => setArtistLinkId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            >
              <option value="">Select Artist *</option>
              {artists.map((a) => (
                <option key={a.id} value={a.id}>{a.artistName}</option>
              ))}
            </select>
            <select
              value={scopeType}
              onChange={(e) => setScopeType(e.target.value as any)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            >
              <option value="RELEASE">Release Scope</option>
              <option value="ARTIST">Artist Scope</option>
              <option value="CATALOGUE">Catalogue Scope</option>
            </select>
            <select
              value={releaseId}
              onChange={(e) => setReleaseId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            >
              <option value="">Specific Release (optional)</option>
              {releases.map((r) => (
                <option key={r.id} value={r.id}>{r.title}</option>
              ))}
            </select>
            <select
              value={agreementId}
              onChange={(e) => setAgreementId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            >
              <option value="">Link Agreement (optional)</option>
              {agreements.map((ag) => (
                <option key={ag.id} value={ag.id}>{ag.title}</option>
              ))}
            </select>
            <input
              type="text"
              value={rightsType}
              onChange={(e) => setRightsType(e.target.value)}
              placeholder="Rights Type"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            />
            <input
              type="text"
              value={territories}
              onChange={(e) => setTerritories(e.target.value)}
              placeholder="Territories (e.g. Worldwide)"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            />
            <input
              type="text"
              value={platforms}
              onChange={(e) => setPlatforms(e.target.value)}
              placeholder="Platforms (e.g. All DSPs)"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            />
            <input
              type="text"
              value={authorizationRef}
              onChange={(e) => setAuthorizationRef(e.target.value)}
              placeholder="Authorization Reference ID"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            />
            <label className="flex items-center gap-2 text-slate-300 px-1">
              <input type="checkbox" checked={exclusive} onChange={(e) => setExclusive(e.target.checked)} className="accent-blue-500" />
              <span>Exclusive Distribution Rights</span>
            </label>
            <div className="sm:col-span-1 lg:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={submitting || !artistLinkId}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Create Rights Record'}
              </button>
            </div>
          </form>
        </LabelCard>
      )}

      <LabelCard>
        {loading ? (
          <LoadingBlock label="Loading rights records..." />
        ) : rights.length === 0 ? (
          <EmptyState
            title="No rights records registered"
            description="Add release or artist rights records to track territories, DSP scope, and authorizations."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                  <th className="pb-3 pr-4">Artist / Scope</th>
                  <th className="pb-3 pr-4">Rights Type</th>
                  <th className="pb-3 pr-4">Territories & DSPs</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Effective</th>
                  {can('rights:manage') && <th className="pb-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {rights.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-white">{r.artistName}</div>
                      <div className="text-[11px] text-slate-400">
                        {r.scopeType}{r.releaseTitle ? ` · ${r.releaseTitle}` : ''}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <div>{r.rightsType}</div>
                      <div className="text-[11px] text-slate-400">{r.exclusive ? 'Exclusive' : 'Non-Exclusive'}</div>
                    </td>
                    <td className="py-3 pr-4 text-slate-400">
                      <div>{r.territories}</div>
                      <div className="text-[11px]">{r.platforms}</div>
                    </td>
                    <td className="py-3 pr-4"><StatusBadge status={r.status} /></td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-slate-400">{formatShortDate(r.effectiveFrom)}</td>
                    {can('rights:manage') && (
                      <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                        {r.status !== 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(r.id, 'ACTIVE')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-800/70 text-emerald-300 text-[11px] font-semibold"
                          >
                            Activate
                          </button>
                        )}
                        {r.status === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(r.id, 'REVOKED')}
                            className="px-2.5 py-1 rounded-lg bg-rose-950/60 border border-rose-800/70 text-rose-300 text-[11px] font-semibold"
                          >
                            Revoke
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};

export const LabelArtistAgreementsPage: React.FC = () => {
  const { token } = useAuth();
  const { can } = useLabelContext();
  const [agreements, setAgreements] = useState<any[]>([]);
  const [artists, setArtists] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [artistLinkId, setArtistLinkId] = useState('');
  const [title, setTitle] = useState('');
  const [agreementType, setAgreementType] = useState('Exclusive Distribution');
  const [labelSharePct, setLabelSharePct] = useState('20');
  const [territories, setTerritories] = useState('Worldwide');
  const [documentRef, setDocumentRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await labelFetch(token, '/api/label/agreements');
      setAgreements(data.agreements || []);
      setArtists(data.artists || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load artist agreements.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !artistLinkId || !title.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await labelFetch(token, '/api/label/agreements', {
        method: 'POST',
        body: JSON.stringify({
          artistLinkId,
          title: title.trim(),
          agreementType,
          labelSharePct: Number(labelSharePct),
          territories,
          documentRef,
          status: 'DRAFT'
        })
      });
      setSuccess('Artist agreement created as Draft.');
      setTitle('');
      setDocumentRef('');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to create agreement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    if (!token) return;
    setError(null);
    setSuccess(null);
    try {
      await labelFetch(token, `/api/label/agreements/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      setSuccess(`Agreement status updated to ${status.replace(/_/g, ' ')}.`);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to update agreement.');
    }
  };

  return (
    <LabelLayout title="Artist Agreements">
      <PageHeader
        title="Artist Agreements"
        subtitle="Manage signed label-artist agreements, revenue split terms, territories, and lifecycle statuses."
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      {can('agreements:manage') && (
        <LabelCard className="mb-6">
          <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <FileSignature className="w-4 h-4 text-blue-400" />
            Create Artist Agreement
          </h2>
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <select
              required
              value={artistLinkId}
              onChange={(e) => setArtistLinkId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            >
              <option value="">Select Artist *</option>
              {artists.map((a) => (
                <option key={a.id} value={a.id}>{a.artistName}</option>
              ))}
            </select>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Agreement Title *"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            />
            <select
              value={agreementType}
              onChange={(e) => setAgreementType(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            >
              <option value="Exclusive Distribution">Exclusive Distribution</option>
              <option value="Non-Exclusive Distribution">Non-Exclusive Distribution</option>
              <option value="Single Release License">Single Release License</option>
              <option value="Catalogue Administration">Catalogue Administration</option>
            </select>
            <input
              type="number"
              min="0"
              max="100"
              value={labelSharePct}
              onChange={(e) => setLabelSharePct(e.target.value)}
              placeholder="Label Share %"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            />
            <input
              type="text"
              value={territories}
              onChange={(e) => setTerritories(e.target.value)}
              placeholder="Territories"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            />
            <input
              type="text"
              value={documentRef}
              onChange={(e) => setDocumentRef(e.target.value)}
              placeholder="Document / LOU Reference"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            />
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={submitting || !artistLinkId || !title.trim()}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold disabled:opacity-50"
              >
                {submitting ? 'Creating...' : 'Create Agreement Draft'}
              </button>
            </div>
          </form>
        </LabelCard>
      )}

      <LabelCard>
        {loading ? (
          <LoadingBlock label="Loading artist agreements..." />
        ) : agreements.length === 0 ? (
          <EmptyState
            title="No agreements yet"
            description="Create a draft agreement to track terms before activating revenue distribution splits."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                  <th className="pb-3 pr-4">Agreement</th>
                  <th className="pb-3 pr-4">Artist</th>
                  <th className="pb-3 pr-4">Split (Label / Artist)</th>
                  <th className="pb-3 pr-4">Territories</th>
                  <th className="pb-3 pr-4">Status</th>
                  {can('agreements:manage') && <th className="pb-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {agreements.map((ag) => (
                  <tr key={ag.id}>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-white">{ag.title}</div>
                      <div className="text-[11px] text-slate-400">{ag.agreementType}{ag.documentRef ? ` · ${ag.documentRef}` : ''}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <div>{ag.artistName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{ag.artistEmail}</div>
                    </td>
                    <td className="py-3 pr-4 font-mono">{ag.labelSharePct}% / {ag.artistSharePct}%</td>
                    <td className="py-3 pr-4 text-slate-400">{ag.territories}</td>
                    <td className="py-3 pr-4"><StatusBadge status={ag.status} /></td>
                    {can('agreements:manage') && (
                      <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                        {ag.status === 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(ag.id, 'PENDING_SIGNATURE')}
                            className="px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-800/70 text-amber-300 text-[11px] font-semibold"
                          >
                            Send for Sign
                          </button>
                        )}
                        {ag.status !== 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(ag.id, 'ACTIVE')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-800/70 text-emerald-300 text-[11px] font-semibold"
                          >
                            Mark Active
                          </button>
                        )}
                        {ag.status === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(ag.id, 'TERMINATED')}
                            className="px-2.5 py-1 rounded-lg bg-rose-950/60 border border-rose-800/70 text-rose-300 text-[11px] font-semibold"
                          >
                            Terminate
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};

export const LabelRightsAuthorizationPage: React.FC = () => {
  const { token } = useAuth();
  const { can } = useLabelContext();
  const [rights, setRights] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await labelFetch(token, '/api/label/rights');
      setRights(data.rights || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load authorizations.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (id: string, status: 'ACTIVE' | 'REVOKED') => {
    if (!token) return;
    setError(null);
    setSuccess(null);
    try {
      await labelFetch(token, `/api/label/rights/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      setSuccess(status === 'ACTIVE' ? 'Authorization approved.' : 'Authorization revoked.');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Action failed.');
    }
  };

  const pending = rights.filter((r) => r.status === 'PENDING_AUTHORIZATION');
  const active = rights.filter((r) => r.status === 'ACTIVE');

  return (
    <LabelLayout title="Rights Authorization">
      <PageHeader
        title="Rights Authorization Queue"
        subtitle="Verify pending rights authorizations before distributing releases or activating royalty splits."
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <StatTile label="Awaiting Authorization" value={pending.length} icon={ShieldAlert} tone="amber" />
        <StatTile label="Authorized & Active" value={active.length} icon={BadgeCheck} tone="emerald" />
      </div>

      <LabelCard>
        <h2 className="text-sm font-bold text-white mb-4">Authorization Queue</h2>
        {loading ? (
          <LoadingBlock label="Loading authorization records..." />
        ) : pending.length === 0 ? (
          <EmptyState
            title="All rights records reviewed"
            description="There are no pending rights authorization requests right now."
          />
        ) : (
          <div className="space-y-3">
            {pending.map((item) => (
              <div key={item.id} className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-white">
                    {item.artistName} — {item.rightsType}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Scope: {item.scopeType}{item.releaseTitle ? ` (${item.releaseTitle})` : ''} · {item.territories} · {item.platforms}
                  </div>
                  {item.authorizationRef && (
                    <div className="text-[11px] font-mono text-blue-400 mt-1">Ref: {item.authorizationRef}</div>
                  )}
                </div>
                {can('rights:manage') && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAction(item.id, 'REVOKED')}
                      className="px-3 py-1.5 rounded-lg bg-rose-950/60 border border-rose-800/70 text-rose-300 font-semibold"
                    >
                      Reject / Revoke
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(item.id, 'ACTIVE')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                    >
                      Approve Authorization
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};
