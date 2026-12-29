import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { LabelLayout } from '../../components/label/LabelLayout';
import { useLabelContext } from '../../components/label/LabelContext';
import { EmptyState, ErrorBanner, LabelCard, LoadingBlock, PageHeader, StatTile, StatusBadge, SuccessBanner, formatInr, formatNumber, labelFetch } from '../../components/label/labelApi';
import { Disc3, Download, FolderKanban, Plus, Search, SlidersHorizontal, Trash2, UploadCloud } from 'lucide-react';

export const LabelCataloguePage: React.FC = () => {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const [releases, setReleases] = useState<any[]>([]);
  const [counts, setCounts] = useState({ total: 0, singles: 0, eps: 0, albums: 0, live: 0 });
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (q.trim()) p.set('q', q.trim());
      if (typeFilter !== 'all') p.set('type', typeFilter);
      if (statusFilter !== 'all') p.set('status', statusFilter);
      const data = await labelFetch(token, `/api/label/catalogue?${p.toString()}`);
      setReleases(data.releases || []);
      setCounts(data.counts || { total: 0, singles: 0, eps: 0, albums: 0, live: 0 });
    } catch (err: any) { setError(err?.message || 'Unable to load catalogue.'); }
    finally { setLoading(false); }
  }, [token, q, typeFilter, statusFilter]);

  useEffect(() => { load(); }, [load]);

  return (
    <LabelLayout title="Label Catalogue">
      <PageHeader title="Label Catalogue" subtitle="Unified view of all releases submitted under your label and existing dashboard releases." actions={<><button onClick={() => navigate('/label/catalogue/bulk-upload')} className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"><UploadCloud className="w-3.5 h-3.5" />Bulk Upload</button><button onClick={() => navigate('/label/catalogue/bulk-metadata')} className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 inline-flex items-center gap-1.5"><SlidersHorizontal className="w-3.5 h-3.5" />Bulk Metadata</button></>} />
      <ErrorBanner message={error} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatTile label="Total Releases" value={counts.total} icon={Disc3} tone="blue" />
        <StatTile label="Singles" value={counts.singles} tone="violet" />
        <StatTile label="EPs / Albums" value={counts.eps + counts.albums} tone="amber" />
        <StatTile label="Live / Approved" value={counts.live} tone="emerald" />
      </div>
      <LabelCard>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1"><Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, artist, UPC, catalog #..." className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white" /></div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"><option value="all">All Types</option><option value="Single">Single</option><option value="EP">EP</option><option value="Album">Album</option></select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"><option value="all">All Status</option><option value="Submitted">Submitted</option><option value="Approved">Approved</option><option value="Live">Live</option><option value="Distributed">Distributed</option></select>
        </div>
        {loading ? <LoadingBlock /> : releases.length === 0 ? <EmptyState title="No catalogue releases found" description="Create a release in Artist Portal Tools or submit multiple releases in Bulk Release Upload." /> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400"><th className="pb-3 pr-4">Title</th><th className="pb-3 pr-4">Artist</th><th className="pb-3 pr-4">Type</th><th className="pb-3 pr-4">Genre / Language</th><th className="pb-3 pr-4">Catalog #</th><th className="pb-3 pr-4">Streams</th><th className="pb-3">Status</th></tr></thead><tbody className="divide-y divide-slate-800/60">{releases.map((r) => (
            <tr key={r.id}><td className="py-3 pr-4 font-semibold text-white">{r.title}</td><td className="py-3 pr-4 text-slate-300">{r.artistName}</td><td className="py-3 pr-4 text-slate-400">{r.releaseType}</td><td className="py-3 pr-4 text-slate-400">{r.primaryGenre} · {r.language}</td><td className="py-3 pr-4 font-mono text-[11px] text-blue-400">{r.catalogNumber || '—'}</td><td className="py-3 pr-4 font-mono text-slate-200">{formatNumber(r.streams)}</td><td className="py-3"><StatusBadge status={r.status} /></td></tr>
          ))}</tbody></table></div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};

export const LabelArtistCataloguePage: React.FC = () => {
  const { token } = useAuth();
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    labelFetch(token, '/api/label/catalogue').then((res) => setGroups(res.byArtist || [])).catch((err: any) => setError(err?.message || 'Unable to load artist catalogue.')).finally(() => setLoading(false));
  }, [token]);

  return (
    <LabelLayout title="Artist-wise Catalogue">
      <PageHeader title="Artist-wise Catalogue" subtitle="Browse releases, stream totals, and gross royalties grouped by artist." />
      <ErrorBanner message={error} />
      {loading ? <LoadingBlock /> : groups.length === 0 ? <LabelCard><EmptyState title="No artist catalogue yet" description="Releases submitted under your label will be grouped by artist here." /></LabelCard> : (
        <div className="space-y-4">{groups.map((g) => (
          <LabelCard key={g.artistName}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
              <div className="flex items-center gap-2"><FolderKanban className="w-4 h-4 text-blue-400" /><h2 className="text-sm font-bold text-white">{g.artistName}</h2></div>
              <div className="flex items-center gap-4 text-xs font-mono text-slate-300"><span>{g.count} release(s)</span><span>{formatNumber(g.streams)} streams</span><span className="text-emerald-400">{formatInr(g.grossRoyaltyInr)}</span></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">{g.releases.map((r: any) => (
              <div key={r.id} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between gap-2"><div className="min-w-0"><div className="text-xs font-semibold text-white truncate">{r.title}</div><div className="text-[11px] text-slate-400">{r.releaseType} · {r.releaseDate || '—'}</div></div><StatusBadge status={r.status} /></div>
            ))}</div>
          </LabelCard>
        ))}</div>
      )}
    </LabelLayout>
  );
};

interface BulkRow { title: string; artistName: string; releaseType: 'Single' | 'EP' | 'Album'; primaryGenre: string; language: string; releaseDate: string; upc: string; }
const emptyRow = (): BulkRow => ({ title: '', artistName: '', releaseType: 'Single', primaryGenre: 'Pop', language: 'Hindi', releaseDate: new Date().toISOString().slice(0, 10), upc: '' });

export const LabelBulkUploadPage: React.FC = () => {
  const { token } = useAuth();
  const { can } = useLabelContext();
  const [rows, setRows] = useState<BulkRow[]>([emptyRow(), emptyRow()]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const updateRow = (idx: number, key: keyof BulkRow, value: string) => setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: value } : r)));

  const handleDownloadTemplate = () => {
    const blob = new Blob(['title,artistName,releaseType,primaryGenre,language,releaseDate,upc\nSunrise Melody,Aarav Verma,Single,Indie Pop,Hindi,2026-12-30,'], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'naadferry-bulk-release-template.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) { setError('CSV must include a header row and at least one release row.'); return; }
      const parsed: BulkRow[] = lines.slice(1, 51).map((line) => {
        const c = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
        return { title: c[0] || '', artistName: c[1] || '', releaseType: c[2] === 'EP' || c[2] === 'Album' ? c[2] : 'Single', primaryGenre: c[3] || 'Pop', language: c[4] || 'Hindi', releaseDate: c[5] || new Date().toISOString().slice(0, 10), upc: c[6] || '' };
      });
      setRows(parsed); setError(null); setSuccess(`Loaded ${parsed.length} row(s) from CSV.`);
    };
    reader.readAsText(file); e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null); setSuccess(null);
    const valid = rows.filter((r) => r.title.trim() && r.artistName.trim());
    if (!valid.length) { setError('Add at least one row with Title and Artist Name.'); return; }
    setSubmitting(true);
    try {
      const res = await labelFetch(token, '/api/label/catalogue/bulk', { method: 'POST', body: JSON.stringify({ items: valid }) });
      setSuccess(`Submitted batch ${res.batchId}: ${res.created?.length || 0} release(s) created.`);
      setRows([emptyRow()]);
    } catch (err: any) { setError(err?.message || 'Bulk upload failed.'); }
    finally { setSubmitting(false); }
  };

  return (
    <LabelLayout title="Bulk Release Upload">
      <PageHeader title="Bulk Release Upload" subtitle="Import up to 50 releases at once via CSV or add rows directly." actions={<><button type="button" onClick={handleDownloadTemplate} className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 inline-flex items-center gap-1.5"><Download className="w-3.5 h-3.5" />CSV Template</button><label className="px-3.5 py-2 rounded-xl bg-slate-900 border border-blue-700/70 text-xs text-blue-300 inline-flex items-center gap-1.5 cursor-pointer"><UploadCloud className="w-3.5 h-3.5" />Import CSV<input type="file" accept=".csv,text/csv" onChange={handleCsvUpload} className="hidden" /></label></>} />
      <ErrorBanner message={error} /><SuccessBanner message={success} />
      <LabelCard>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="overflow-x-auto"><table className="w-full text-left text-xs min-w-[740px]"><thead><tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400"><th className="pb-2 pr-2">Title *</th><th className="pb-2 pr-2">Artist *</th><th className="pb-2 pr-2">Type</th><th className="pb-2 pr-2">Genre</th><th className="pb-2 pr-2">Language</th><th className="pb-2 pr-2">Date</th><th className="pb-2" /></tr></thead><tbody className="divide-y divide-slate-800/50">{rows.map((row, idx) => (
            <tr key={idx}><td className="py-2 pr-2"><input value={row.title} onChange={(e) => updateRow(idx, 'title', e.target.value)} placeholder="Title" className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white" /></td><td className="py-2 pr-2"><input value={row.artistName} onChange={(e) => updateRow(idx, 'artistName', e.target.value)} placeholder="Artist" className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white" /></td><td className="py-2 pr-2"><select value={row.releaseType} onChange={(e) => updateRow(idx, 'releaseType', e.target.value)} className="px-2 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"><option value="Single">Single</option><option value="EP">EP</option><option value="Album">Album</option></select></td><td className="py-2 pr-2"><input value={row.primaryGenre} onChange={(e) => updateRow(idx, 'primaryGenre', e.target.value)} className="w-28 px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white" /></td><td className="py-2 pr-2"><input value={row.language} onChange={(e) => updateRow(idx, 'language', e.target.value)} className="w-24 px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white" /></td><td className="py-2 pr-2"><input type="date" value={row.releaseDate} onChange={(e) => updateRow(idx, 'releaseDate', e.target.value)} className="px-2 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white" /></td><td className="py-2 text-right">{rows.length > 1 && <button type="button" onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))} className="p-1.5 text-rose-400 hover:bg-rose-950/30 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>}</td></tr>
          ))}</tbody></table></div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <button type="button" onClick={() => setRows((prev) => [...prev, emptyRow()])} disabled={rows.length >= 50} className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 inline-flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" />Add Row</button>
            <button type="submit" disabled={submitting || !can('catalogue:bulk')} className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"><UploadCloud className="w-3.5 h-3.5" />{submitting ? 'Submitting...' : `Submit ${rows.length} Release(s)`}</button>
          </div>
        </form>
      </LabelCard>
    </LabelLayout>
  );
};

export const LabelBulkMetadataPage: React.FC = () => {
  const { token } = useAuth();
  const { can } = useLabelContext();
  const [releases, setReleases] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [updates, setUpdates] = useState({ labelName: '', primaryGenre: '', language: '', territories: '', pLine: '', cLine: '', copyrightOwner: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return; setLoading(true);
    try { const data = await labelFetch(token, '/api/label/catalogue'); setReleases(data.releases || []); }
    catch (err: any) { setError(err?.message || 'Unable to load releases.'); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null); setSuccess(null);
    if (!selectedIds.length) { setError('Select at least one release.'); return; }
    setSaving(true);
    try {
      const res = await labelFetch(token, '/api/label/catalogue/bulk-metadata', { method: 'PATCH', body: JSON.stringify({ releaseIds: selectedIds, updates }) });
      setSuccess(`Updated metadata on ${res.updatedCount} release(s).`); setSelectedIds([]); await load();
    } catch (err: any) { setError(err?.message || 'Bulk metadata update failed.'); }
    finally { setSaving(false); }
  };

  return (
    <LabelLayout title="Bulk Metadata Management">
      <PageHeader title="Bulk Metadata Management" subtitle="Select multiple label releases and apply consistent metadata updates." />
      <ErrorBanner message={error} /><SuccessBanner message={success} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <LabelCard className="lg:col-span-2">
          <div className="flex items-center justify-between mb-3"><span className="text-xs font-semibold text-white">Select Releases ({selectedIds.length} selected)</span><button type="button" onClick={() => setSelectedIds(selectedIds.length === releases.length ? [] : releases.map((r) => r.id))} className="text-xs text-blue-400">{selectedIds.length === releases.length ? 'Clear All' : 'Select All'}</button></div>
          {loading ? <LoadingBlock /> : releases.length === 0 ? <EmptyState title="No releases available" description="Upload releases first via Bulk Release Upload." /> : (
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">{releases.map((r) => (
              <label key={r.id} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer text-xs ${selectedIds.includes(r.id) ? 'bg-blue-950/30 border-blue-600/60' : 'bg-slate-900/50 border-slate-800'}`}>
                <input type="checkbox" checked={selectedIds.includes(r.id)} onChange={() => setSelectedIds((p) => p.includes(r.id) ? p.filter((x) => x !== r.id) : [...p, r.id])} />
                <div className="min-w-0 flex-1"><div className="font-semibold text-white truncate">{r.title}</div><div className="text-[11px] text-slate-400 truncate">{r.artistName} · {r.primaryGenre} · {r.language}</div></div>
                <StatusBadge status={r.status} />
              </label>
            ))}</div>
          )}
        </LabelCard>
        <LabelCard>
          <div className="text-sm font-bold text-white mb-3">Fields to Update</div>
          <form onSubmit={handleApply} className="space-y-3">
            {[['labelName', 'Label Name'], ['primaryGenre', 'Primary Genre'], ['language', 'Language'], ['territories', 'Territories'], ['pLine', 'P-Line'], ['cLine', 'C-Line'], ['copyrightOwner', 'Copyright Owner']].map(([k, lbl]) => (
              <div key={k}><label className="block text-[11px] text-slate-400 mb-1">{lbl}</label><input value={(updates as any)[k]} onChange={(e) => setUpdates((p) => ({ ...p, [k]: e.target.value }))} placeholder={`New ${lbl.toLowerCase()}...`} className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white" /></div>
            ))}
            <button type="submit" disabled={saving || !can('catalogue:bulk')} className="w-full px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold">{saving ? 'Applying...' : 'Apply Metadata Update'}</button>
          </form>
        </LabelCard>
      </div>
    </LabelLayout>
  );
};
