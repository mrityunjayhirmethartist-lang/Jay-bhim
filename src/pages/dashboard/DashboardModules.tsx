import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { LabelItem, ArtistProfile, SupportTicket, SmartLink, SmartLinkStores, Release, OtherRequest, TransactionItem, MonthlyRoyalty, UploadEligibilityReport } from '../../types';
import {
  PRICING_PLANS,
  INTERNATIONAL_PRICING_PLANS,
  ALL_PRICING_PLANS,
  formatCurrencyAmount,
  getRegionForCountry
} from '../../data/pricingData';
import { ARTIST_DASHBOARD_CONTACTS } from '../../data/emailDirectory';
import { apiUrl, parseJsonSafe, formatNetworkError } from '../../utils/api';
import {
  buildReportAuthHeaders,
  downloadSpreadsheetReport,
  type SpreadsheetFormat
} from '../../utils/reportDownload';
import { AdminReleaseManagement } from '../../components/admin/AdminReleaseManagement';
import {
  Tag,
  Plus,
  CheckCircle2,
  AlertCircle,
  FileText,
  FileSpreadsheet,
  Download,
  Wallet,
  Users,
  LifeBuoy,
  CreditCard,
  Receipt,
  MoreHorizontal,
  Youtube,
  Mic2,
  Share2,
  FileEdit,
  Send,
  Copy,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  Calendar,
  Clock,
  Sparkles,
  RefreshCw,
  Power,
  Edit3,
  History,
  UserCheck,
  Search,
  Lock,
  X,
  Music,
  Play,
  Pause,
  Trash2,
  Globe,
  Radio,
  Eye,
  Check,
  Smartphone,
  Link as LinkIcon,
  Link2,
  Sliders,
  Info,
  CheckCheck,
  Filter,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  Gift,
  Upload,
  Mail
} from 'lucide-react';

// ======================== 1. MY LABELS PAGE ========================
export const MyLabelsPage: React.FC = () => {
  const { token } = useAuth();
  const [labels, setLabels] = useState<LabelItem[]>([]);
  const [newLabelName, setNewLabelName] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(apiUrl('/api/dashboard/data'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(data => setLabels(data.labels || []));
  }, [token]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabelName.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/dashboard/labels'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: newLabelName })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setLabels(prev => [data.label, ...prev]);
        setNewLabelName('');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout title="My Labels">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white font-display">My Record Labels</h1>
            <p className="text-xs text-slate-400">Manage approved record label entities, custom label codes, and catalog allocations</p>
          </div>
        </div>

        {/* Create Label Input */}
        <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800">
          <form onSubmit={handleCreate} className="flex gap-3">
            <input
              type="text"
              value={newLabelName}
              onChange={(e) => setNewLabelName(e.target.value)}
              placeholder="Enter new label name (e.g. Rudra Sounds Records)..."
              className="flex-1 px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={loading || !newLabelName.trim()}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold disabled:opacity-50 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Register Label</span>
            </button>
          </form>
        </div>

        {/* Labels List */}
        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800">
          {labels.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">No labels registered yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                    <th className="pb-3">Label Name</th>
                    <th className="pb-3">Label Code</th>
                    <th className="pb-3">Approval Status</th>
                    <th className="pb-3">Linked Catalog</th>
                    <th className="pb-3">Date Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {labels.map((l) => (
                    <tr key={l.id}>
                      <td className="py-3 font-semibold text-white">{l.name}</td>
                      <td className="py-3 font-mono text-[11px] text-blue-400">{l.code}</td>
                      <td className="py-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          l.status === 'Approved' ? 'bg-emerald-950 text-emerald-400' : 'bg-amber-950 text-amber-400'
                        }`}>
                          {l.status}
                        </span>
                      </td>
                      <td className="py-3 font-mono text-[11px]">{l.catalogCount} Releases</td>
                      <td className="py-3 font-mono text-[11px] text-slate-400">{l.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Universal Artist & Label Spreadsheet Reports Center */}
        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-white font-display flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>All Artist &amp; Label Spreadsheet Reports</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Export releases, distribution status, royalties, revenue, payments, orders, and subscriptions as Excel (.xlsx) or CSV (.csv)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={catLoading}
                onClick={() => loadArtistCategoryReport(selectedReportCategory)}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${catLoading ? 'animate-spin' : ''}`} />
                <span>{catReport ? 'Regenerate' : 'Generate Report'}</span>
              </button>
              <button
                type="button"
                disabled={exportingKey !== null}
                onClick={() => handleDownloadArtistCategoryReport('xlsx')}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{exportingKey?.startsWith('cat:xlsx') ? 'Preparing Excel...' : 'Download Excel (.xlsx)'}</span>
              </button>
              <button
                type="button"
                disabled={exportingKey !== null}
                onClick={() => handleDownloadArtistCategoryReport('csv')}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exportingKey?.startsWith('cat:csv') ? 'Exporting CSV...' : 'Download CSV (.csv)'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <label className="text-slate-400">From Date</label>
              <input
                type="date"
                value={catFromDate}
                onChange={(e) => setCatFromDate(e.target.value)}
                aria-label="Category report start date"
                className="px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <label className="text-slate-400">To Date</label>
              <input
                type="date"
                value={catToDate}
                onChange={(e) => setCatToDate(e.target.value)}
                aria-label="Category report end date"
                className="px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            {(catFromDate || catToDate) && (
              <button
                type="button"
                onClick={() => {
                  setCatFromDate('');
                  setCatToDate('');
                }}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px]"
              >
                Clear Dates
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {artistReportCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => loadArtistCategoryReport(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  selectedReportCategory === cat.id
                    ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {catReport && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                <span className="font-semibold text-white">{catReport.title}</span>
                <span className="font-mono text-[11px]">
                  Generated {new Date(catReport.generatedAt).toLocaleString()}
                </span>
              </div>

              {catReport.summary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {Object.entries(catReport.summary).map(([k, v]) => (
                    <div key={k} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                      <p className="text-[11px] text-slate-400 capitalize">{k.replace(/([A-Z])/g, ' $1')}</p>
                      <p className="text-base font-bold text-emerald-400 font-mono mt-1">{String(v)}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-slate-800 overflow-x-auto max-h-72">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950 text-slate-400 font-mono text-[11px]">
                      {(catReport.headers || []).map((h: string) => (
                        <th key={h} className="py-2.5 px-3 font-medium whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {(catReport.rows || []).slice(0, 50).map((row: any, rIdx: number) => {
                      const colKeys: string[] = Array.isArray(catReport.columns)
                        ? catReport.columns.map((c: any) => c.key)
                        : Object.keys(row || {});
                      return (
                        <tr key={rIdx} className="hover:bg-slate-800/30">
                          {colKeys.map((colKey: string, cIdx: number) => (
                            <td key={cIdx} className="py-2 px-3 whitespace-nowrap font-mono text-[11px]">
                              {String(row?.[colKey] ?? '—')}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                    {(catReport.rows || []).length === 0 && (
                      <tr>
                        <td colSpan={catReport.headers?.length || 1} className="py-6 text-center text-slate-500">
                          0 records found for this report category and date range.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ======================== 2. ARTIST PROFILE & ONBOARDING PAGE ========================
export const ProfilePage: React.FC = () => {
  const { user, token, refreshSession } = useAuth();
  const { navigate } = useRouter();

  // Artist Onboarding Profile State (11 required + 3 optional)
  const [legalName, setLegalName] = useState(user?.fullName || '');
  const [displayName, setDisplayName] = useState(user?.fullName || '');
  const [artistType, setArtistType] = useState<'Individual Artist' | 'Label' | ''>('');
  const [country, setCountry] = useState(user?.country || '');
  const [stateRegion, setStateRegion] = useState('');
  const [city, setCity] = useState('');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [musicGenre, setMusicGenre] = useState('');
  const [biography, setBiography] = useState('');
  const [profileImageUrl, setProfileImageUrl] = useState('');
  const [profileImageFileId, setProfileImageFileId] = useState('');
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [otherDspUrls, setOtherDspUrls] = useState('');

  const [profileStatus, setProfileStatus] = useState<string>('Incomplete');
  const [reviewNotes, setReviewNotes] = useState<string>('');
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [reviewedAt, setReviewedAt] = useState<string>('');
  const [resubmissionCount, setResubmissionCount] = useState<number>(0);
  const [completionPercent, setCompletionPercent] = useState<number>(0);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [promoProgram, setPromoProgram] = useState<any>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submittingProfile, setSubmittingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Separate, Optional Payout KYC Drawer (NOT required for Artist Profile completion or release upload)
  const [showOptionalKyc, setShowOptionalKyc] = useState(false);
  const [kycStatus, setKycStatus] = useState<string>('Not Submitted');
  const [kycReason, setKycReason] = useState<string>('');
  const [fullLegalName, setFullLegalName] = useState(user?.fullName || '');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [address, setAddress] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [aadhaarLast4, setAadhaarLast4] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [aadhaarFrontFileId, setAadhaarFrontFileId] = useState('');
  const [aadhaarFrontUrl, setAadhaarFrontUrl] = useState('');
  const [aadhaarBackFileId, setAadhaarBackFileId] = useState('');
  const [aadhaarBackUrl, setAadhaarBackUrl] = useState('');
  const [panCardFileId, setPanCardFileId] = useState('');
  const [panCardUrl, setPanCardUrl] = useState('');
  const [profilePhotoFileId, setProfilePhotoFileId] = useState('');
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);
  const [kycSubmitting, setKycSubmitting] = useState(false);
  const [kycMessage, setKycMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [promoOptOut, setPromoOptOut] = useState(false);
  const [savingEmailPref, setSavingEmailPref] = useState(false);
  const [emailPrefNotice, setEmailPrefNotice] = useState<string | null>(null);

  const loadArtistOnboardingData = async () => {
    if (!token) return;
    setLoadingProfile(true);
    try {
      const [apRes, kycRes, prefRes] = await Promise.all([
        fetch(apiUrl('/api/artist-profile'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/profile'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/dashboard/preferences/email'), { headers: { Authorization: `Bearer ${token}` } })
      ]);
      if (apRes.ok) {
        const d = await apRes.json();
        const ap = d.artistProfile || d.profile || {};
        const rawStatus = String(d.displayStatus || d.status || 'Incomplete');
        const normalizedDisplay =
          rawStatus.toUpperCase() === 'APPROVED' ? 'Approved'
            : rawStatus.toUpperCase() === 'REJECTED' ? 'Rejected'
              : rawStatus.toUpperCase() === 'CHANGES_REQUIRED' || rawStatus === 'Changes Requested' ? 'Changes Requested'
                : rawStatus.toUpperCase() === 'UNDER_REVIEW' ? 'Under Review'
                  : rawStatus.toUpperCase() === 'PENDING_REVIEW' || rawStatus === 'Submitted' ? 'Submitted'
                    : rawStatus.toUpperCase() === 'DRAFT' ? 'Incomplete'
                      : rawStatus;
        setLegalName(ap.legalName || user?.fullName || '');
        setDisplayName(ap.displayName || ap.stageName || user?.fullName || '');
        setArtistType(ap.artistType || '');
        setCountry(ap.country || user?.country || '');
        setStateRegion(ap.stateRegion || '');
        setCity(ap.city || '');
        setContactEmail(ap.contactEmail || user?.email || '');
        setPhoneNumber(ap.phoneNumber || '');
        setMusicGenre(ap.musicGenre || ap.primaryGenre || '');
        setBiography(ap.biography || ap.bio || '');
        setProfileImageUrl(ap.profileImageUrl || '');
        setProfileImageFileId(ap.profileImageFileId || '');
        setSpotifyUrl(ap.spotifyUrl || '');
        setYoutubeUrl(ap.youtubeUrl || '');
        setOtherDspUrls(ap.otherDspUrls || '');
        setProfileStatus(normalizedDisplay);
        setReviewNotes(d.reviewNotes || ap.reviewNotes || '');
        setRejectionReason(d.rejectionReason || ap.lastRejectionReason || '');
        setReviewedAt(d.reviewedAt || ap.reviewedAt || '');
        setResubmissionCount(Number(d.resubmissionCount || ap.resubmissionCount || 0));
        setCompletionPercent(d.completion?.completionPercent ?? d.completionPercent ?? 0);
        setMissingFields(d.completion?.missingFields || d.missingFields || []);
        setHistory(d.history || []);
        setPromoProgram(d.promotionalProgram || null);
      }
      if (kycRes.ok) {
        const kd = await kycRes.json();
        const k = kd.profile?.kyc;
        if (k) {
          setKycStatus(k.status || 'Not Submitted');
          setKycReason(k.rejectionReason || '');
          if (k.fullLegalName) setFullLegalName(k.fullLegalName);
          if (k.dateOfBirth) setDateOfBirth(k.dateOfBirth);
          if (k.address) setAddress(k.address);
          if (k.mobileNumber) setMobileNumber(k.mobileNumber);
          if (k.aadhaarNumberLast4) setAadhaarLast4(k.aadhaarNumberLast4);
          if (k.panNumber) setPanNumber(k.panNumber);
          if (k.aadhaarFrontFileId) setAadhaarFrontFileId(k.aadhaarFrontFileId);
          if (k.aadhaarFrontUrl) setAadhaarFrontUrl(k.aadhaarFrontUrl);
          if (k.aadhaarBackFileId) setAadhaarBackFileId(k.aadhaarBackFileId);
          if (k.aadhaarBackUrl) setAadhaarBackUrl(k.aadhaarBackUrl);
          if (k.panCardFileId) setPanCardFileId(k.panCardFileId);
          if (k.panCardUrl) setPanCardUrl(k.panCardUrl);
          if (k.profilePhotoFileId) setProfilePhotoFileId(k.profilePhotoFileId);
          if (k.profilePhotoUrl) setProfilePhotoUrl(k.profilePhotoUrl);
        }
      }
      if (prefRes.ok) {
        const pd = await prefRes.json();
        setPromoOptOut(Boolean(pd.promoOptOut));
      }
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleTogglePromoOptOut = async (nextOptOut: boolean) => {
    if (!token) return;
    setSavingEmailPref(true);
    setEmailPrefNotice(null);
    try {
      const res = await fetch(apiUrl('/api/dashboard/preferences/email'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ promoOptOut: nextOptOut })
      });
      const d = await res.json();
      if (!res.ok) {
        setEmailPrefNotice(d.error || 'Could not update email preferences.');
        return;
      }
      setPromoOptOut(Boolean(d.promoOptOut));
      setEmailPrefNotice(
        d.promoOptOut
          ? 'Opted out of promotional updates. Security OTP & distribution alerts remain enabled.'
          : 'Subscribed to Naadferry Music Distribution announcements & offers.'
      );
    } catch {
      setEmailPrefNotice('Network error updating email preferences.');
    } finally {
      setSavingEmailPref(false);
    }
  };

  useEffect(() => {
    loadArtistOnboardingData();
  }, [token]);

  const currentPayload = {
    legalName,
    displayName,
    artistType,
    country,
    stateRegion,
    city,
    contactEmail,
    phoneNumber,
    musicGenre,
    biography,
    profileImageUrl,
    profileImageFileId,
    spotifyUrl,
    youtubeUrl,
    otherDspUrls
  };

  const handleAvatarUpload = async (file: File) => {
    if (!token) return;
    setUploadingAvatar(true);
    setProfileFeedback(null);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch(apiUrl('/api/artist-profile/image'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileFeedback({ type: 'err', text: data.error || 'Image upload failed.' });
        return;
      }
      setProfileImageFileId(data.fileId);
      setProfileImageUrl(data.fileUrl);
      setProfileFeedback({ type: 'ok', text: `Profile image "${file.name}" uploaded.` });
    } catch {
      setProfileFeedback({ type: 'err', text: 'Failed to upload profile image.' });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!token) return;
    setSavingDraft(true);
    setProfileFeedback(null);
    try {
      const res = await fetch(apiUrl('/api/artist-profile/draft'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(currentPayload)
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileFeedback({ type: 'err', text: data.error || 'Failed to save draft.' });
        return;
      }
      setCompletionPercent(data.completion?.completionPercent ?? completionPercent);
      setMissingFields(data.completion?.missingFields || []);
      setProfileStatus(data.status || profileStatus);
      setProfileFeedback({ type: 'ok', text: 'Artist Profile draft saved.' });
    } catch {
      setProfileFeedback({ type: 'err', text: 'Network error saving Artist Profile draft.' });
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmittingProfile(true);
    setProfileFeedback(null);
    try {
      const res = await fetch(apiUrl('/api/artist-profile/submit'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(currentPayload)
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.completion) {
          setCompletionPercent(data.completion.completionPercent);
          setMissingFields(data.completion.missingFields || []);
        }
        setProfileFeedback({ type: 'err', text: data.error || 'Profile submission failed.' });
        return;
      }
      setProfileStatus('Submitted');
      setCompletionPercent(100);
      setMissingFields([]);
      setReviewNotes('');
      setRejectionReason('');
      setProfileFeedback({
        type: 'ok',
        text: data.message || 'Artist Profile submitted for Super Admin review.'
      });
      await refreshSession();
      await loadArtistOnboardingData();
      navigate('/dashboard/approval-pending');
    } catch {
      setProfileFeedback({ type: 'err', text: 'Network error submitting Artist Profile.' });
    } finally {
      setSubmittingProfile(false);
    }
  };

  const handleDocUpload = async (docType: 'aadhaarFront' | 'aadhaarBack' | 'panCard' | 'profilePhoto', file: File) => {
    if (!token) return;
    setUploadingDoc(docType);
    setKycMessage(null);
    try {
      const formData = new FormData();
      formData.append('docType', docType);
      formData.append('file', file);
      const res = await fetch(apiUrl('/api/profile/kyc/upload'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) {
        setKycMessage({ type: 'err', text: data.error || 'Document upload failed.' });
        return;
      }
      if (docType === 'aadhaarFront') {
        setAadhaarFrontFileId(data.fileId);
        setAadhaarFrontUrl(data.fileUrl);
      } else if (docType === 'aadhaarBack') {
        setAadhaarBackFileId(data.fileId);
        setAadhaarBackUrl(data.fileUrl);
      } else if (docType === 'panCard') {
        setPanCardFileId(data.fileId);
        setPanCardUrl(data.fileUrl);
      } else if (docType === 'profilePhoto') {
        setProfilePhotoFileId(data.fileId);
        setProfilePhotoUrl(data.fileUrl);
      }
      setKycMessage({ type: 'ok', text: `${file.name} uploaded to encrypted storage.` });
    } catch {
      setKycMessage({ type: 'err', text: 'Network error uploading document.' });
    } finally {
      setUploadingDoc(null);
    }
  };

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setKycSubmitting(true);
    setKycMessage(null);
    try {
      const res = await fetch(apiUrl('/api/profile/kyc'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          fullLegalName,
          dateOfBirth,
          address,
          mobileNumber,
          aadhaarNumberLast4: aadhaarLast4,
          panNumber,
          aadhaarFrontFileId,
          aadhaarFrontUrl,
          aadhaarBackFileId,
          aadhaarBackUrl,
          panCardFileId,
          panCardUrl,
          profilePhotoFileId,
          profilePhotoUrl
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setKycMessage({ type: 'err', text: data.error || 'Payout KYC submission failed.' });
        return;
      }
      setKycStatus(data.kyc.status);
      setKycReason('');
      setKycMessage({ type: 'ok', text: 'Optional Payout KYC submitted for review.' });
    } catch {
      setKycMessage({ type: 'err', text: 'Network error submitting Payout KYC.' });
    } finally {
      setKycSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Artist Profile">
      <div className="max-w-4xl space-y-6">
        {/* Header & Completion Bar */}
        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-white font-display">Artist Onboarding & Profile</h1>
              <p className="text-xs text-slate-400 mt-1">
                Complete all 11 required profile fields and submit for Super Admin approval before uploading releases.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-[11px] font-mono text-slate-400 uppercase">Profile Status</div>
                <div
                  className={`text-sm font-bold ${
                    profileStatus === 'Approved'
                      ? 'text-emerald-400'
                      : profileStatus === 'Rejected'
                        ? 'text-rose-400'
                        : profileStatus === 'Changes Requested'
                          ? 'text-amber-400'
                          : profileStatus === 'Submitted' || profileStatus === 'Under Review'
                            ? 'text-blue-400'
                            : 'text-slate-300'
                  }`}
                >
                  {profileStatus}
                </div>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 font-mono text-xs tabular-nums">
                Completion: <span className={completionPercent === 100 ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>{completionPercent}%</span>
              </div>
            </div>
          </div>

          <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-all duration-300 ${completionPercent === 100 ? 'bg-emerald-500' : 'bg-blue-500'}`}
              style={{ width: `${completionPercent}%` }}
            />
          </div>

          {promoProgram && (
            <div className="p-3.5 rounded-xl bg-emerald-950/25 border border-emerald-800/50 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-emerald-200">
                <Gift className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {promoProgram.claimed
                    ? `First-10 Artists Offer Claimed (Slot #${promoProgram.allocation?.slotNumber} of 10 · Status: ${promoProgram.allocation?.status})`
                    : promoProgram.slotsRemaining > 0
                      ? `First 10 Approved Artists receive 1 Month Complimentary Access (${promoProgram.slotsRemaining}/10 slots remaining). Zero bank/PAN required here.`
                      : 'All 10 complimentary promotional slots have been allocated. Choose a paid plan after profile approval.'}
                </span>
              </div>
              <span className="font-mono text-emerald-300 tabular-nums">
                {promoProgram.slotsUsed}/10 Used
              </span>
            </div>
          )}

          {(profileStatus === 'Submitted' || profileStatus === 'Under Review') && (
            <div className="p-3.5 rounded-xl bg-blue-950/30 border border-blue-800/60 text-xs text-blue-200 flex flex-wrap items-center justify-between gap-3">
              <span>
                Your Artist Profile is currently locked for Super Admin review{resubmissionCount > 0 ? ` (Resubmission #${resubmissionCount})` : ''}. Editing, uploads, plans, and payments remain paused until review is complete.
              </span>
              <button
                type="button"
                onClick={() => navigate('/dashboard/approval-pending')}
                className="px-3 py-1.5 rounded-lg bg-blue-600/30 border border-blue-400/40 text-blue-100 font-semibold whitespace-nowrap"
              >
                View Approval Status
              </button>
            </div>
          )}

          {profileStatus === 'Approved' && reviewedAt && (
            <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-800/60 text-xs text-emerald-200">
              <strong className="text-white">Approved on:</strong>{' '}
              {new Date(reviewedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </div>
          )}

          {(rejectionReason || reviewNotes) && (
            <div
              className={`p-3.5 rounded-xl border text-xs ${
                profileStatus === 'Rejected' || profileStatus === 'Changes Requested'
                  ? 'bg-rose-950/40 border-rose-800 text-rose-200'
                  : 'bg-emerald-950/30 border-emerald-800/60 text-emerald-200'
              }`}
            >
              <strong className="text-white">
                {profileStatus === 'Rejected' || profileStatus === 'Changes Requested' ? 'Rejection Reason / Required Updates:' : 'Super Admin Review Note:'}
              </strong>{' '}
              {rejectionReason || reviewNotes}
            </div>
          )}

          {missingFields.length > 0 && (
            <div className="text-[11px] text-amber-300">
              Remaining required fields: {missingFields.join(' · ')}
            </div>
          )}
        </div>

        {/* Main 11-Field Artist Profile Form */}
        <form onSubmit={handleSubmitProfile} className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white">Required Artist & Label Identity Details</h2>
            <span className="text-[11px] text-slate-400">
              {profileStatus === 'Submitted' || profileStatus === 'Under Review'
                ? 'Read-only while under review'
                : '* Required for verification'}
            </span>
          </div>

          <fieldset disabled={profileStatus === 'Submitted' || profileStatus === 'Under Review'} className="grid grid-cols-1 sm:grid-cols-2 gap-4 disabled:opacity-75">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Full Legal Name *</label>
              <input
                type="text"
                value={legalName}
                onChange={e => setLegalName(e.target.value)}
                placeholder="Full legal name"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Artist Display / Stage Name *</label>
              <input
                type="text"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Public artist or label name"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Account Type *</label>
              <select
                value={artistType}
                onChange={e => setArtistType(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              >
                <option value="">Select Individual Artist or Label</option>
                <option value="Individual Artist">Individual Artist</option>
                <option value="Label">Label</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Primary Genre / Music Category *</label>
              <input
                type="text"
                value={musicGenre}
                onChange={e => setMusicGenre(e.target.value)}
                placeholder="e.g. Pop, Classical Fusion, Hip-Hop, Indie"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Country *</label>
              <input
                type="text"
                value={country}
                onChange={e => setCountry(e.target.value)}
                placeholder="India"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">State / Region *</label>
              <input
                type="text"
                value={stateRegion}
                onChange={e => setStateRegion(e.target.value)}
                placeholder="e.g. Maharashtra, Karnataka"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">City *</label>
              <input
                type="text"
                value={city}
                onChange={e => setCity(e.target.value)}
                placeholder="e.g. Mumbai, Bengaluru"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Contact Email *</label>
              <input
                type="email"
                value={contactEmail}
                onChange={e => setContactEmail(e.target.value)}
                placeholder="artist@domain.com"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Phone Number *</label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={e => setPhoneNumber(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Profile Image / Logo *</label>
              <div className="flex items-center gap-3">
                {profileImageUrl && (
                  <img
                    src={apiUrl(profileImageUrl)}
                    alt="Profile"
                    className="w-10 h-10 rounded-lg object-cover border border-slate-700 shrink-0"
                  />
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={e => {
                    const f = e.target.files?.[0];
                    if (f) handleAvatarUpload(f);
                  }}
                  className="block w-full text-[11px] text-slate-400 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
                />
              </div>
              {uploadingAvatar && <p className="text-[11px] text-amber-400 mt-1">Uploading image...</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">Bio / Artist Description * (min 10 characters)</label>
              <textarea
                rows={3}
                value={biography}
                onChange={e => setBiography(e.target.value)}
                placeholder="Describe your musical background, catalog focus, or label mission..."
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
            </div>
          </fieldset>

          {/* Optional Social & DSP Links */}
          <div className="pt-3 border-t border-slate-800 space-y-3">
            <h3 className="text-xs font-semibold text-slate-300">Optional DSP & Social Links</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="url"
                value={spotifyUrl}
                onChange={e => setSpotifyUrl(e.target.value)}
                placeholder="Spotify Artist URL (optional)"
                className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
              <input
                type="url"
                value={youtubeUrl}
                onChange={e => setYoutubeUrl(e.target.value)}
                placeholder="YouTube Channel URL (optional)"
                className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
              <input
                type="url"
                value={otherDspUrls}
                onChange={e => setOtherDspUrls(e.target.value)}
                placeholder="Apple Music / Website URL (optional)"
                className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
            </div>
          </div>

          {profileFeedback && (
            <div
              className={`p-3 rounded-lg text-xs border ${
                profileFeedback.type === 'ok'
                  ? 'bg-emerald-950/60 border-emerald-800/50 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-800/50 text-rose-200'
              }`}
            >
              {profileFeedback.text}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={savingDraft || loadingProfile || profileStatus === 'Submitted' || profileStatus === 'Under Review'}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold disabled:opacity-50"
            >
              {savingDraft ? 'Saving Draft...' : 'Save Draft'}
            </button>

            <div className="flex items-center gap-3">
              {profileStatus === 'Approved' && (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/releases/new')}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold"
                >
                  Proceed to Release Upload
                </button>
              )}
              <button
                type="submit"
                disabled={submittingProfile || loadingProfile || profileStatus === 'Submitted' || profileStatus === 'Under Review'}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold"
              >
                {submittingProfile
                  ? 'Submitting Profile...'
                  : profileStatus === 'Rejected' || profileStatus === 'Changes Requested'
                    ? 'Resubmit Profile for Review'
                    : profileStatus === 'Submitted' || profileStatus === 'Under Review'
                      ? 'Awaiting Super Admin Review'
                      : 'Submit Profile for Approval'}
              </button>
            </div>
          </div>
        </form>

        {/* Profile Submission History */}
        {history.length > 0 && (
          <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-3">
            <h2 className="text-sm font-bold text-white">Submission & Review History</h2>
            <div className="divide-y divide-slate-800/70 text-xs">
              {history.map((item: any) => (
                <div key={item.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-white">{item.status}</span>
                    {item.reviewNotes && <span className="text-slate-400 ml-2">· {item.reviewNotes}</span>}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {item.reviewedAt
                      ? `Reviewed ${new Date(item.reviewedAt).toLocaleString()}`
                      : item.submittedAt
                        ? `Submitted ${new Date(item.submittedAt).toLocaleString()}`
                        : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Separate Optional Payout KYC Section (NOT required during Artist Onboarding) */}
        <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Optional Payout KYC Verification ({kycStatus})</h2>
              <p className="text-xs text-slate-400">
                Not required for Artist Profile approval or release submission. Required only later for tax-compliant bank withdrawals.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowOptionalKyc(v => !v)}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 rounded-lg"
            >
              {showOptionalKyc ? 'Hide Payout KYC' : 'Manage Payout KYC'}
            </button>
          </div>

          {showOptionalKyc && (
            <form onSubmit={handleSubmitKyc} className="space-y-4 pt-3 border-t border-slate-800">
              {kycReason && (
                <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/50 text-xs text-rose-200">
                  <strong>Note:</strong> {kycReason}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={fullLegalName}
                  onChange={e => setFullLegalName(e.target.value)}
                  placeholder="Full Legal Name *"
                  className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                />
                <input
                  type="date"
                  required
                  value={dateOfBirth}
                  onChange={e => setDateOfBirth(e.target.value)}
                  className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                />
                <input
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={e => setMobileNumber(e.target.value)}
                  placeholder="Mobile Number *"
                  className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                />
                <input
                  type="text"
                  value={panNumber}
                  onChange={e => setPanNumber(e.target.value.toUpperCase())}
                  placeholder="PAN Number (Optional)"
                  maxLength={10}
                  className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white font-mono uppercase"
                />
                <input
                  type="text"
                  required
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="Registered Address *"
                  className="sm:col-span-2 px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                />
                <input
                  type="text"
                  value={aadhaarLast4}
                  onChange={e => setAadhaarLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Aadhaar Last 4 Digits (Optional)"
                  maxLength={4}
                  className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { key: 'aadhaarFront' as const, label: 'ID Front', fileId: aadhaarFrontFileId },
                  { key: 'aadhaarBack' as const, label: 'ID Back', fileId: aadhaarBackFileId },
                  { key: 'panCard' as const, label: 'Tax / PAN Card', fileId: panCardFileId },
                  { key: 'profilePhoto' as const, label: 'Verification Photo', fileId: profilePhotoFileId }
                ].map(doc => (
                  <div key={doc.key} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200">{doc.label}</span>
                      <span className={doc.fileId ? 'text-emerald-400 font-mono text-[11px]' : 'text-slate-500 text-[11px]'}>
                        {doc.fileId ? 'Uploaded' : 'Optional'}
                      </span>
                    </div>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) handleDocUpload(doc.key, f);
                      }}
                      className="block w-full text-[11px] text-slate-400"
                    />
                    {uploadingDoc === doc.key && <p className="text-[11px] text-amber-400">Uploading...</p>}
                  </div>
                ))}
              </div>

              {kycMessage && (
                <div className={`p-3 rounded-lg text-xs ${kycMessage.type === 'ok' ? 'bg-emerald-950/50 text-emerald-200' : 'bg-rose-950/50 text-rose-200'}`}>
                  {kycMessage.text}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={kycSubmitting}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold"
                >
                  {kycSubmitting ? 'Submitting...' : 'Submit Payout KYC'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Email & Promotional Communication Preferences */}
        <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Email & Promotional Communication Preferences</h2>
              <p className="text-xs text-slate-400">
                Choose whether to receive feature announcements, offers, and promotional updates. Transactional OTP codes and release review alerts are always delivered.
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={promoOptOut}
                disabled={savingEmailPref}
                onChange={e => handleTogglePromoOptOut(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
              <span>Opt out of promotional emails</span>
            </label>
          </div>
          {emailPrefNotice && (
            <p className="text-xs text-emerald-300">{emailPrefNotice}</p>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ======================== 3. REPORTS & ROYALTIES ========================
export const ReportsPage: React.FC = () => {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const [statements, setStatements] = useState<MonthlyRoyalty[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters & UI State
  const [fromMonth, setFromMonth] = useState<string>('');
  const [toMonth, setToMonth] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);

  // Export Feedback State
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setLoadError(null);
    fetch(apiUrl('/api/dashboard/data'), { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        const d = await parseJsonSafe(res);
        if (!res.ok) throw new Error(d?.error || 'Failed to load royalty reports.');
        setStatements(d.monthlyRoyalties || []);
      })
      .catch((err: any) => {
        setLoadError(formatNetworkError(err, 'Unable to load royalty reports.'));
      })
      .finally(() => setLoading(false));
  }, [token]);

  const sortedMonths = useMemo(() => {
    return statements
      .slice()
      .sort((a, b) => a.month.localeCompare(b.month));
  }, [statements]);

  const filteredStatements = useMemo(() => {
    return sortedMonths.filter((item) => {
      if (fromMonth && item.month < fromMonth) return false;
      if (toMonth && item.month > toMonth) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      return true;
    });
  }, [sortedMonths, fromMonth, toMonth, statusFilter]);

  const summary = useMemo(() => {
    const totals = filteredStatements.reduce(
      (acc, r) => {
        acc.streams += r.streams || 0;
        acc.gross += r.grossRoyalty || 0;
        acc.net += r.netRoyalty || 0;
        if (r.status === 'Cleared') acc.cleared += r.netRoyalty || 0;
        else acc.pending += r.netRoyalty || 0;
        return acc;
      },
      { streams: 0, gross: 0, net: 0, cleared: 0, pending: 0 }
    );
    const avgRpm = totals.streams > 0 ? (totals.net / totals.streams) * 1000 : 0;
    return { ...totals, avgRpm };
  }, [filteredStatements]);

  const hasActiveFilter = Boolean(fromMonth || toMonth || statusFilter !== 'All');

  const handleResetFilters = () => {
    setFromMonth('');
    setToMonth('');
    setStatusFilter('All');
  };

  // Universal Artist Report Center State (all 8 categories)
  const artistReportCategories = [
    { id: 'royalty-statement', label: 'Royalty Statement' },
    { id: 'revenue', label: 'Revenue Report' },
    { id: 'my-releases', label: 'My Releases Report' },
    { id: 'release-status', label: 'Release Status Report' },
    { id: 'payment-history', label: 'Payment History' },
    { id: 'order-history', label: 'Order History' },
    { id: 'subscription', label: 'Subscription Report' },
    { id: 'distribution', label: 'Distribution Report' }
  ];
  const [selectedReportCategory, setSelectedReportCategory] = useState<string>('royalty-statement');
  const [catFromDate, setCatFromDate] = useState<string>('');
  const [catToDate, setCatToDate] = useState<string>('');
  const [catReport, setCatReport] = useState<any | null>(null);
  const [catLoading, setCatLoading] = useState<boolean>(false);

  const loadArtistCategoryReport = async (catType = selectedReportCategory) => {
    if (!token) return;
    setSelectedReportCategory(catType);
    setCatLoading(true);
    setExportNotice(null);
    try {
      const q = new URLSearchParams();
      q.set('type', catType);
      q.set('mode', 'preview');
      if (catFromDate) q.set('fromDate', catFromDate);
      if (catToDate) q.set('toDate', catToDate);
      const res = await fetch(apiUrl(`/api/dashboard/reports?${q.toString()}`), {
        credentials: 'include',
        headers: buildReportAuthHeaders(token)
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data?.error || 'Failed to generate report.');
      setCatReport(data);
    } catch (err: any) {
      setExportNotice({
        type: 'err',
        text: formatNetworkError(err, 'Unable to generate report preview.')
      });
    } finally {
      setCatLoading(false);
    }
  };

  const handleDownloadArtistCategoryReport = async (format: SpreadsheetFormat) => {
    if (!token) return;
    const key = `cat:${format}:${selectedReportCategory}`;
    setExportingKey(key);
    setExportNotice(null);
    try {
      const q = new URLSearchParams();
      q.set('type', selectedReportCategory);
      q.set('format', format);
      if (catFromDate) q.set('fromDate', catFromDate);
      if (catToDate) q.set('toDate', catToDate);
      const { filename } = await downloadSpreadsheetReport({
        path: `/api/dashboard/reports?${q.toString()}`,
        token,
        fallbackFilename: `Naadferry_${selectedReportCategory}_Report.${format}`
      });
      setExportNotice({
        type: 'ok',
        text: `Downloaded ${filename} (${format.toUpperCase()}).`
      });
    } catch (err: any) {
      setExportNotice({
        type: 'err',
        text: formatNetworkError(err, `Failed to export ${format.toUpperCase()} report.`)
      });
    } finally {
      setExportingKey(null);
    }
  };

  const handleExport = async (format: SpreadsheetFormat, month?: string) => {
    if (!token) return;
    const key = `${format}:${month || 'summary'}`;
    setExportingKey(key);
    setExportNotice(null);

    const params = new URLSearchParams();
    params.set('format', format);
    if (month) {
      params.set('month', month);
    } else {
      if (fromMonth) params.set('fromMonth', fromMonth);
      if (toMonth) params.set('toMonth', toMonth);
      if (statusFilter && statusFilter !== 'All') params.set('status', statusFilter);
    }

    const scopeSlug = month
      ? month
      : fromMonth || toMonth
        ? `${fromMonth || 'Start'}_to_${toMonth || 'Latest'}`
        : 'All_Time';

    try {
      const { filename } = await downloadSpreadsheetReport({
        path: `/api/dashboard/royalties/export?${params.toString()}`,
        token,
        fallbackFilename: `Naadferry_Royalty_Statement_${scopeSlug}.${format}`
      });

      setExportNotice({
        type: 'ok',
        text: `Downloaded ${filename} (${format.toUpperCase()}).`
      });
    } catch (err: any) {
      setExportNotice({
        type: 'err',
        text: formatNetworkError(err, `Failed to export ${format.toUpperCase()} royalty summary.`)
      });
    } finally {
      setExportingKey(null);
    }
  };

  return (
    <DashboardLayout title="Reports">
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white font-display">Royalty Statements &amp; Stream Reports</h1>
            <p className="text-xs text-slate-400">
              Monthly DSP reconciliation statements and artist catalog spreadsheets in Microsoft Excel (.xlsx) and CSV (.csv)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => navigate('/dashboard/financial')}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-blue-400 hover:text-blue-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Visual Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              disabled={loading || filteredStatements.length === 0 || exportingKey !== null}
              onClick={() => handleExport('xlsx')}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-md shadow-emerald-600/20 transition-all"
            >
              {exportingKey === 'xlsx:summary' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              )}
              <span>{exportingKey === 'xlsx:summary' ? 'Generating Excel...' : 'Download Excel (.xlsx)'}</span>
            </button>

            <button
              type="button"
              disabled={loading || filteredStatements.length === 0 || exportingKey !== null}
              onClick={() => handleExport('csv')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-md shadow-blue-600/20 transition-all"
            >
              {exportingKey === 'csv:summary' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{exportingKey === 'csv:summary' ? 'Exporting CSV...' : 'Download CSV (.csv)'}</span>
            </button>
          </div>
        </div>

        {loadError && (
          <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {exportNotice && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              exportNotice.type === 'ok'
                ? 'bg-emerald-950/50 border-emerald-800/70 text-emerald-200'
                : 'bg-rose-950/50 border-rose-800/80 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {exportNotice.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span>{exportNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setExportNotice(null)}
              className="text-slate-400 hover:text-white"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Executive Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-[#090e1a] border border-slate-800">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Net Artist Earnings</div>
            <div className="text-xl font-bold text-emerald-400 font-mono mt-1">
              ₹{summary.net.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Across {filteredStatements.length} selected month(s)
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#090e1a] border border-slate-800">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Gross Royalty Pool</div>
            <div className="text-xl font-bold text-white font-mono mt-1">
              ₹{summary.gross.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Verified DSP Statement Totals</div>
          </div>

          <div className="p-4 rounded-2xl bg-[#090e1a] border border-slate-800">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Verified Streams</div>
            <div className="text-xl font-bold text-blue-400 font-mono mt-1">
              {summary.streams.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Avg RPM: <span className="text-slate-200 font-mono">₹{summary.avgRpm.toFixed(2)}</span> / 1K streams
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#090e1a] border border-slate-800">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Cleared vs Pending</div>
            <div className="text-xl font-bold text-amber-400 font-mono mt-1">
              ₹{summary.cleared.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              In Clearance: <span className="text-slate-200 font-mono">₹{summary.pending.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>

        {/* Filters & Statements Table */}
        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-slate-400 flex items-center gap-1.5 font-semibold">
                <Filter className="w-3.5 h-3.5 text-blue-400" />
                <span>Filter Summary:</span>
              </span>

              <div className="flex items-center gap-1.5">
                <label className="text-slate-400 text-[11px]">From</label>
                <select
                  value={fromMonth}
                  onChange={(e) => setFromMonth(e.target.value)}
                  className="px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="">All Start</option>
                  {sortedMonths.map((m) => (
                    <option key={`from-${m.month}`} value={m.month}>
                      {m.monthLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label className="text-slate-400 text-[11px]">To</label>
                <select
                  value={toMonth}
                  onChange={(e) => setToMonth(e.target.value)}
                  className="px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="">All End</option>
                  {sortedMonths.map((m) => (
                    <option key={`to-${m.month}`} value={m.month}>
                      {m.monthLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label className="text-slate-400 text-[11px]">Status</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="All">All Statuses</option>
                  <option value="Cleared">Cleared</option>
                  <option value="In Clearance">In Clearance</option>
                  <option value="Processing">Processing</option>
                </select>
              </div>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-medium transition-colors"
                >
                  Reset
                </button>
              )}
            </div>

            <span className="text-slate-400 font-mono text-[11px]">
              Showing {filteredStatements.length} of {statements.length} monthly cycle(s)
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs font-mono text-slate-400 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-blue-400" />
              <span>Loading royalty statements...</span>
            </div>
          ) : filteredStatements.length === 0 ? (
            <div className="py-16 text-center bg-slate-950/60 rounded-xl border border-slate-800/80 space-y-3">
              <FileText className="w-10 h-10 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-300">
                {statements.length === 0 ? 'No finalized royalty statements yet' : 'No statements match the selected filters'}
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                {statements.length === 0
                  ? 'Partner platforms report streaming calculations on a 60-to-90 day reconciliation lag. Statements will populate here once verified by our accounting desk.'
                  : 'Adjust or reset the date range and settlement status filters above to view and export monthly royalty summaries.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                    <th className="pb-3">Statement Ref</th>
                    <th className="pb-3">Period</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Verified Plays</th>
                    <th className="pb-3">Gross (₹)</th>
                    <th className="pb-3">Net Artist (₹)</th>
                    <th className="pb-3">DSP Split</th>
                    <th className="pb-3 text-right">Export Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {filteredStatements.map((s) => {
                    const isExpanded = expandedMonth === s.month;
                    const rowTotalDsp =
                      (s.spotify || 0) +
                      (s.appleMusic || 0) +
                      (s.youtubeMusic || 0) +
                      (s.jioSaavn || 0) +
                      (s.amazonMusic || 0) +
                      (s.otherDSPs || 0) ||
                      s.netRoyalty ||
                      1;
                    const dspEntries = [
                      { label: 'Spotify', value: s.spotify || 0, bar: 'bg-emerald-500' },
                      { label: 'Apple Music', value: s.appleMusic || 0, bar: 'bg-rose-500' },
                      { label: 'YouTube Music', value: s.youtubeMusic || 0, bar: 'bg-red-500' },
                      { label: 'JioSaavn', value: s.jioSaavn || 0, bar: 'bg-cyan-500' },
                      { label: 'Amazon Music', value: s.amazonMusic || 0, bar: 'bg-amber-500' },
                      { label: 'Other DSPs', value: s.otherDSPs || 0, bar: 'bg-violet-500' }
                    ];

                    return (
                      <React.Fragment key={s.statementId}>
                        <tr className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 font-mono text-[11px] text-blue-400 font-semibold">{s.statementId}</td>
                          <td className="py-3 font-medium text-white">{s.monthLabel}</td>
                          <td className="py-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                s.status === 'Cleared'
                                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/80'
                                  : 'bg-amber-950 text-amber-400 border border-amber-800/80'
                              }`}
                            >
                              {s.status}
                            </span>
                          </td>
                          <td className="py-3 font-mono text-[11px]">{s.streams.toLocaleString('en-IN')}</td>
                          <td className="py-3 font-mono text-slate-300">
                            ₹{s.grossRoyalty.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 font-mono font-bold text-emerald-400">
                            ₹{s.netRoyalty.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3">
                            <button
                              type="button"
                              onClick={() => setExpandedMonth(isExpanded ? null : s.month)}
                              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 inline-flex items-center gap-1 transition-colors"
                            >
                              <span>{isExpanded ? 'Hide' : 'View'}</span>
                              {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={exportingKey !== null}
                                onClick={() => handleExport('xlsx', s.month)}
                                className="px-2.5 py-1 bg-emerald-950/70 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-800/70 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                                title={`Download ${s.monthLabel} statement as Excel (.xlsx)`}
                              >
                                {exportingKey === `xlsx:${s.month}` ? (
                                  <RefreshCw className="w-3 h-3 animate-spin" />
                                ) : (
                                  <FileSpreadsheet className="w-3 h-3" />
                                )}
                                <span>XLSX</span>
                              </button>
                              <button
                                type="button"
                                disabled={exportingKey !== null}
                                onClick={() => handleExport('csv', s.month)}
                                className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-blue-400 hover:text-blue-300 border border-slate-800 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                                title={`Download ${s.monthLabel} statement as CSV`}
                              >
                                {exportingKey === `csv:${s.month}` ? (
                                  <RefreshCw className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Download className="w-3 h-3" />
                                )}
                                <span>CSV</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-slate-950/70">
                            <td colSpan={8} className="p-4 border-t border-slate-800/80">
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                                  DSP Revenue Breakdown · {s.monthLabel} ({s.statementId})
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  Settlement Date: <strong className="text-slate-200 font-mono">{s.payoutDate || 'In Clearance Pipeline'}</strong>
                                </span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                                {dspEntries.map((dsp) => {
                                  const pct = ((dsp.value / rowTotalDsp) * 100).toFixed(1);
                                  return (
                                    <div
                                      key={dsp.label}
                                      className="p-2.5 rounded-xl bg-[#090e1a] border border-slate-800/90 space-y-1.5"
                                    >
                                      <div className="text-[11px] text-slate-400 truncate">{dsp.label}</div>
                                      <div className="text-xs font-mono font-bold text-white">
                                        ₹{dsp.value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                      </div>
                                      <div className="w-full h-1 rounded-full bg-slate-800 overflow-hidden">
                                        <div className={`h-full ${dsp.bar}`} style={{ width: `${Math.min(100, Number(pct))}%` }} />
                                      </div>
                                      <div className="text-[10px] font-mono text-slate-400">{pct}% share</div>
                                    </div>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Universal Artist & Label Spreadsheet Reports Center */}
        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-white font-display flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>All Artist &amp; Label Spreadsheet Reports</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Export releases, distribution status, royalties, revenue, payments, orders, and subscriptions as Excel (.xlsx) or CSV (.csv)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={catLoading}
                onClick={() => loadArtistCategoryReport(selectedReportCategory)}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${catLoading ? 'animate-spin' : ''}`} />
                <span>{catReport ? 'Regenerate' : 'Generate Report'}</span>
              </button>
              <button
                type="button"
                disabled={exportingKey !== null}
                onClick={() => handleDownloadArtistCategoryReport('xlsx')}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{exportingKey?.startsWith('cat:xlsx') ? 'Preparing Excel...' : 'Download Excel (.xlsx)'}</span>
              </button>
              <button
                type="button"
                disabled={exportingKey !== null}
                onClick={() => handleDownloadArtistCategoryReport('csv')}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exportingKey?.startsWith('cat:csv') ? 'Exporting CSV...' : 'Download CSV (.csv)'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <label className="text-slate-400">From Date</label>
              <input
                type="date"
                value={catFromDate}
                onChange={(e) => setCatFromDate(e.target.value)}
                aria-label="Category report start date"
                className="px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <label className="text-slate-400">To Date</label>
              <input
                type="date"
                value={catToDate}
                onChange={(e) => setCatToDate(e.target.value)}
                aria-label="Category report end date"
                className="px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            {(catFromDate || catToDate) && (
              <button
                type="button"
                onClick={() => {
                  setCatFromDate('');
                  setCatToDate('');
                }}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px]"
              >
                Clear Dates
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {artistReportCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => loadArtistCategoryReport(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  selectedReportCategory === cat.id
                    ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {catReport && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                <span className="font-semibold text-white">{catReport.title}</span>
                <span className="font-mono text-[11px]">
                  Generated {new Date(catReport.generatedAt).toLocaleString()}
                </span>
              </div>

              {catReport.summary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {Object.entries(catReport.summary).map(([k, v]) => (
                    <div key={k} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                      <p className="text-[11px] text-slate-400 capitalize">{k.replace(/([A-Z])/g, ' $1')}</p>
                      <p className="text-base font-bold text-emerald-400 font-mono mt-1">{String(v)}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-slate-800 overflow-x-auto max-h-72">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950 text-slate-400 font-mono text-[11px]">
                      {(catReport.headers || []).map((h: string) => (
                        <th key={h} className="py-2.5 px-3 font-medium whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {(catReport.rows || []).slice(0, 50).map((row: any, rIdx: number) => {
                      const colKeys: string[] = Array.isArray(catReport.columns)
                        ? catReport.columns.map((c: any) => c.key)
                        : Object.keys(row || {});
                      return (
                        <tr key={rIdx} className="hover:bg-slate-800/30">
                          {colKeys.map((colKey: string, cIdx: number) => (
                            <td key={cIdx} className="py-2 px-3 whitespace-nowrap font-mono text-[11px]">
                              {String(row?.[colKey] ?? '—')}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                    {(catReport.rows || []).length === 0 && (
                      <tr>
                        <td colSpan={catReport.headers?.length || 1} className="py-6 text-center text-slate-500">
                          0 records found for this report category and date range.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ======================== 4. FINANCIAL & WALLET ========================
export { FinancialPage } from './FinancialPage';

// ======================== 5. USER MANAGEMENT ========================
export const UserManagementPage: React.FC = () => {
  const { token } = useAuth();
  const [members, setMembers] = useState<any[]>([]);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Viewer');

  useEffect(() => {
    if (!token) return;
    fetch(apiUrl('/api/dashboard/data'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(d => setMembers(d.teamMembers || []));
  }, [token]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName || !inviteEmail) return;

    const res = await fetch(apiUrl('/api/dashboard/users'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: inviteName, email: inviteEmail, role: inviteRole })
    });
    const d = await res.json();
    if (d.success) {
      setMembers(prev => [...prev, d.member]);
      setInviteName('');
      setInviteEmail('');
    }
  };

  return (
    <DashboardLayout title="User Management">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">Workspace Team & Roles</h1>
          <p className="text-xs text-slate-400">Invite label managers, collaborators, or accountants with scoped role permissions</p>
        </div>

        <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800">
          <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Team Member Name"
              className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
            />
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="member@domain.com"
              className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
            >
              <option value="Label Manager">Label Manager</option>
              <option value="Artist">Artist Collaborator</option>
              <option value="Viewer">Viewer / Accountant</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold"
            >
              Invite Member
            </button>
          </form>
        </div>

        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                <th className="pb-3">Name</th>
                <th className="pb-3">Email</th>
                <th className="pb-3">Workspace Role</th>
                <th className="pb-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 font-semibold text-white">{m.name}</td>
                  <td className="py-3 font-mono text-slate-400">{m.email}</td>
                  <td className="py-3">{m.role}</td>
                  <td className="py-3 text-emerald-400 font-mono text-[11px]">{m.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
};

// ======================== 6. SUPPORT TICKETING ========================
export const SupportPage: React.FC = () => {
  const { token } = useAuth();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Metadata Inquiry');
  const [message, setMessage] = useState('');
  const [ticketFeedback, setTicketFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [copiedDeptEmail, setCopiedDeptEmail] = useState<string | null>(null);

  const handleCopyDeptEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedDeptEmail(email);
      window.setTimeout(() => setCopiedDeptEmail((prev) => (prev === email ? null : prev)), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = email;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedDeptEmail(email);
        window.setTimeout(() => setCopiedDeptEmail((prev) => (prev === email ? null : prev)), 1800);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  useEffect(() => {
    if (!token) return;
    fetch(apiUrl('/api/dashboard/data'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(d => setTickets(d.tickets || []));
  }, [token]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !message) return;
    setSubmittingTicket(true);
    setTicketFeedback(null);
    try {
      const res = await fetch(apiUrl('/api/dashboard/support'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ subject, category, message, priority: 'Medium' })
      });
      const d = await res.json();
      if (!res.ok || !d.success) {
        setTicketFeedback({ type: 'err', text: d.error || 'Could not submit support ticket.' });
        return;
      }
      setTickets(prev => [d.ticket, ...prev]);
      setSubject('');
      setMessage('');
      setTicketFeedback({
        type: 'ok',
        text:
          d.aiAutomation === 'AUTO_REPLIED'
            ? `Ticket ${d.ticket.id} created with an instant automated response below.`
            : d.aiAutomation === 'ESCALATED_WITH_DRAFT' || d.aiAutomation === 'ESCALATED'
              ? `Ticket ${d.ticket.id} created and prioritized for Super Admin desk review.`
              : `Ticket ${d.ticket.id} submitted to Naadferry Support Desk.`
      });
    } catch {
      setTicketFeedback({ type: 'err', text: 'Network error submitting support ticket.' });
    } finally {
      setSubmittingTicket(false);
    }
  };

  return (
    <DashboardLayout title="Support Desk">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">Artist Support Desk</h1>
          <p className="text-xs text-slate-400">Open priority tickets with Naadferry Music Distribution operations desk or email the relevant department directly. Response within 24–48 hours.</p>
        </div>

        {/* Departmental Contact Directory for Artists */}
        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white font-display">Direct Departmental Contacts</h2>
              <p className="text-xs text-slate-400 mt-0.5">Choose the right naadferry.online team for your request.</p>
            </div>
            <a
              href="/contact#email-directory"
              className="text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              Full Contact Directory →
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ARTIST_DASHBOARD_CONTACTS.map((item) => {
              const copied = copiedDeptEmail === item.email;
              return (
                <div
                  key={item.email}
                  className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90 flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white">{item.topic}</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{item.note}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
                    <a
                      href={`mailto:${item.email}`}
                      className="inline-flex items-center gap-1.5 text-[11px] font-mono text-blue-400 hover:text-blue-300 truncate"
                    >
                      <Mail className="w-3 h-3 shrink-0" />
                      <span className="truncate">{item.email}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyDeptEmail(item.email)}
                      aria-label={`Copy ${item.email}`}
                      className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
                      title={copied ? 'Copied' : 'Copy email'}
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
          <h2 className="text-sm font-bold text-white font-display">Create Support Ticket</h2>
          <form onSubmit={handleCreateTicket} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ticket Subject..."
                className="px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              >
                <option value="Metadata Inquiry">Metadata Inquiry</option>
                <option value="Audio / Artwork QC">Audio / Artwork QC</option>
                <option value="Payout Assistance">Payout Assistance</option>
                <option value="Takedown Assistance">Takedown Assistance</option>
              </select>
            </div>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              placeholder="Describe your inquiry with relevant release titles..."
              className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
            />
            {ticketFeedback && (
              <p className={`text-xs ${ticketFeedback.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
                {ticketFeedback.text}
              </p>
            )}
            <button
              type="submit"
              disabled={submittingTicket}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold"
            >
              {submittingTicket ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </form>
        </div>

        {/* Existing tickets */}
        <div className="space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-mono text-blue-400 mr-2">{t.id}</span>
                  <span className="font-bold text-white text-sm">{t.subject}</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-950 text-emerald-400">
                  {t.status}
                </span>
              </div>
              <div className="space-y-2 text-xs bg-slate-950/60 p-3 rounded-lg">
                {t.messages.map((m, i) => (
                  <div key={i} className="text-slate-300">
                    <strong className="text-white">{m.sender}:</strong> {m.text}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ======================== 7. SUBSCRIPTION MANAGEMENT ========================
export const SubscriptionPlanPage: React.FC = () => {
  const { navigate } = useRouter();
  const { token, user } = useAuth();
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [eligibility, setEligibility] = useState<UploadEligibilityReport | null>(null);
  const [promoSummary, setPromoSummary] = useState<any>(null);
  const [pricingContext, setPricingContext] = useState<any>(null);
  const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelMessage, setCancelMessage] = useState<string | null>(null);
  const [dataUnavailable, setDataUnavailable] = useState(false);

  const fetchSubscriptionData = () => {
    if (!token) return;
    setDataUnavailable(false);
    Promise.all([
      fetch(apiUrl('/api/dashboard/data'), { headers: { Authorization: `Bearer ${token}` } }).then(async r => ({ ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) })),
      fetch(apiUrl('/api/payments/context'), { headers: { Authorization: `Bearer ${token}` } }).then(async r => ({ ok: r.ok, data: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, data: {} })),
      fetch(apiUrl('/api/dashboard/payments'), { headers: { Authorization: `Bearer ${token}` } }).then(async r => ({ ok: r.ok, data: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, data: {} }))
    ])
      .then(([dashRes, ctxRes, payRes]) => {
        if (dashRes.status === 503 || dashRes.data.dataUnavailable) {
          setDataUnavailable(true);
          return;
        }
        const dashPayload = dashRes.data.dashboard || dashRes.data;
        setActivePlanId(dashPayload.planId || dashRes.data.planId || null);
        setSubscription(dashPayload.subscription || dashRes.data.subscription || null);
        setEligibility(dashRes.data.eligibility || dashRes.data.uploadEligibility || null);
        setPromoSummary(dashRes.data.promotionalProgram || null);
        if (ctxRes.ok && ctxRes.data.pricingContext) {
          setPricingContext({
            ...ctxRes.data.pricingContext,
            plans: ctxRes.data.plans,
            accessState: ctxRes.data.accessState,
            canPay: ctxRes.data.accessState === 'APPROVED',
            lockReason: ctxRes.data.artistAccess?.message
          });
        } else if (ctxRes.ok && ctxRes.data.context) {
          setPricingContext(ctxRes.data.context);
        } else if (dashRes.data.pricingContext) {
          setPricingContext(dashRes.data.pricingContext);
        }
        const payRows = Array.isArray(payRes.data.payments)
          ? payRes.data.payments
          : Array.isArray(payRes.data.orders)
            ? payRes.data.orders
            : [];
        if (payRes.ok && payRows.length > 0) {
          setPaymentHistory(payRows);
        }
      })
      .catch(() => setDataUnavailable(true));
  };

  useEffect(() => {
    fetchSubscriptionData();
  }, [token]);

  const handleCancelAutoRenew = async () => {
    setCancelLoading(true);
    try {
      const res = await fetch(apiUrl('/api/subscriptions/cancel'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCancelMessage(data.message);
        fetchSubscriptionData();
      }
    } finally {
      setCancelLoading(false);
    }
  };

  const derivedRegion = pricingContext?.region || getRegionForCountry(user?.country);
  const isInternational = derivedRegion === 'INTERNATIONAL';
  const catalogPlans = useMemo(() => {
    if (Array.isArray(pricingContext?.plans) && pricingContext.plans.length > 0) {
      return pricingContext.plans;
    }
    return isInternational ? INTERNATIONAL_PRICING_PLANS : PRICING_PLANS;
  }, [pricingContext, isInternational]);

  const currentPlan = activePlanId
    ? ALL_PRICING_PLANS.find(p => p.id === activePlanId) ||
      catalogPlans.find((p: any) => p.id === activePlanId) ||
      null
    : null;
  const isPromo = Boolean(subscription?.isPromotional || subscription?.planId === 'promo-first-10-monthly');
  const subCurrency = (subscription?.currency || (isInternational ? 'USD' : 'INR')) as 'INR' | 'USD';
  const subGateway = subscription?.gateway || (isPromo ? 'PROMO' : isInternational ? 'PAYPAL' : 'RAZORPAY');
  const featuresList =
    subscription?.features && subscription.features.length > 0
      ? subscription.features
      : isPromo
        ? [
            '1-month complimentary access (First 10 Approved Artists)',
            'Up to 5 release submissions during complimentary window',
            'Zero automatic charges or recurring renewal',
            'Verified DSP statement accounting with downloadable reports'
          ]
        : currentPlan?.features || [];

  const isPlanActive = subscription?.status === 'active';
  const isPlanExpired = subscription?.status === 'expired';
  const isPlanRevoked = subscription?.status === 'revoked';
  const isManualRenewal = Boolean(subscription?.manualRenewalRequired || subGateway === 'PAYPAL');
  const releaseAllowanceLabel =
    eligibility?.releaseLimitLabel ||
    (!subscription
      ? 'No Active Plan'
      : subscription.billingFrequency === 'one-time'
        ? subscription.oneTimeUsed
          ? '1/1 Release Used'
          : '1 Release Allowed'
        : isPlanActive
          ? isPromo
            ? `${eligibility?.releasesUsedInCycle ?? 0}/5 Releases Used`
            : 'Unlimited Releases'
          : isPlanExpired
            ? 'Plan Expired'
            : 'Inactive');
  const isOneTimeUsed = Boolean(
    eligibility?.oneTimeUsed ||
      subscription?.oneTimeUsed ||
      releaseAllowanceLabel === '1/1 Release Used'
  );
  const renewalLabel = isPromo
    ? 'No Auto-Renewal'
    : isPlanExpired
      ? 'Expired — Renew Manually'
      : isManualRenewal
        ? 'Manual Renewal Required'
        : subscription?.autoRenew
          ? 'Auto-Renew Enabled'
          : currentPlan?.type === 'one-time'
            ? isOneTimeUsed
              ? 'One-Time Credit Used'
              : 'One-Time Purchase'
            : 'Manual Renewal';

  return (
    <DashboardLayout title="Subscription Plan">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white font-display">My Plan & Subscription</h1>
            <p className="text-xs text-slate-400">
              Verified subscription entitlement, {isInternational ? 'International USD (PayPal)' : 'India INR (Razorpay)'} pricing, and personal payment receipts
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 self-start">
            <Globe className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-slate-300 font-medium">
              {isInternational ? 'International · USD · PayPal' : 'India · INR · Razorpay'}
            </span>
          </div>
        </div>

        {dataUnavailable && (
          <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-800 text-xs text-rose-200">
            Data Unavailable: Unable to load subscription ledger from server.
          </div>
        )}

        {pricingContext?.canPay === false && (
          <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-700/50 text-xs text-amber-200 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-amber-100">Payments locked until profile approval: </span>
              {pricingContext.lockReason || 'Complete your Artist Profile and wait for Super Admin approval before purchasing a distribution plan.'}
            </div>
          </div>
        )}

        {/* PRIMARY CARD: REAL SUBSCRIPTION OR EXPLICIT EMPTY STATE */}
        <div className="p-7 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 pb-6 border-b border-slate-800">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span
                  className={`font-semibold ${
                    isPlanActive && !isOneTimeUsed
                      ? 'text-emerald-400'
                      : isOneTimeUsed
                        ? 'text-amber-300'
                        : isPlanExpired || isPlanRevoked
                          ? 'text-rose-400'
                          : 'text-slate-400'
                  }`}
                >
                  {isOneTimeUsed
                    ? '1/1 Release Used'
                    : isPlanActive
                      ? 'Active Entitlement'
                      : isPlanExpired
                        ? 'Expired'
                        : isPlanRevoked
                          ? 'Revoked by Admin'
                          : subscription
                            ? 'Pending Payment'
                            : 'No Active Subscription'}
                </span>
                <span className="text-slate-600">·</span>
                <span
                  className={`font-mono font-semibold ${
                    isOneTimeUsed
                      ? 'text-amber-300'
                      : releaseAllowanceLabel === 'Unlimited Releases'
                        ? 'text-emerald-400'
                        : 'text-cyan-300'
                  }`}
                >
                  {releaseAllowanceLabel}
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono text-cyan-300">
                  {subscription?.paymentStatus || (subscription ? 'Pending' : 'No Payment Recorded')}
                </span>
                {subscription && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono text-slate-300">{subGateway}</span>
                    <span className="text-slate-600">·</span>
                    <span className={`font-mono ${isPlanExpired ? 'text-rose-300' : 'text-amber-300'}`}>
                      {renewalLabel}
                    </span>
                  </>
                )}
                {isPromo && subscription?.promoSlotNumber && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono text-emerald-300">
                      Slot #{subscription.promoSlotNumber} / 10
                    </span>
                  </>
                )}
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold text-white font-display pt-1">
                {subscription?.planName || currentPlan?.name || 'No Active Plan'}
              </h2>

              <p className="text-xs text-slate-300 max-w-xl">
                {isOneTimeUsed
                  ? 'Your One-Time plan has already been used for 1 single song release (1/1 Release Used). Choose any Monthly or Yearly plan below to unlock Unlimited Music Releases.'
                  : isPromo
                    ? 'Awarded automatically upon Super Admin approval of your Artist Profile. Zero payment charged and zero auto-renewal after 1 month.'
                    : currentPlan?.description ||
                      (promoSummary && promoSummary.slotsRemaining > 0
                        ? `Complete and get your Artist Profile approved to qualify for 1 month free (${promoSummary.slotsRemaining}/10 slots left), or choose any distribution package below.`
                        : 'Select any distribution plan below after your Artist Profile is approved.')}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <button
                onClick={() =>
                  navigate(
                    subscription?.planId && !isPromo && currentPlan?.type !== 'one-time' && !isOneTimeUsed
                      ? `/checkout?planId=${subscription.planId}`
                      : '/pricing'
                  )
                }
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {isOneTimeUsed
                    ? 'Upgrade Plan (Unlock Unlimited)'
                    : subscription
                      ? isPlanExpired
                        ? 'Renew Plan'
                        : 'Upgrade / Renew Plan'
                      : 'Choose a Plan'}
                </span>
              </button>

              {currentPlan?.type !== 'one-time' && subscription?.autoRenew && !isPromo && !isManualRenewal && (
                <button
                  onClick={handleCancelAutoRenew}
                  disabled={cancelLoading}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-rose-400 border border-rose-900/60 rounded-xl text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
                >
                  {cancelLoading ? 'Cancelling...' : 'Cancel Auto-Renewal'}
                </button>
              )}
            </div>
          </div>

          {subscription ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Plan Cost</span>
                  <div className="text-xl font-bold font-mono text-white mt-1 tabular-nums">
                    {isPromo
                      ? formatCurrencyAmount(0, subCurrency)
                      : formatCurrencyAmount(
                          Number(
                            subscription.amount ??
                              (subCurrency === 'USD' ? currentPlan?.priceUSD ?? 0 : currentPlan?.priceINR ?? 0)
                          ),
                          subCurrency
                        )}
                    <span className="text-xs text-slate-400 font-normal ml-1">
                      {isPromo ? 'COMPED' : currentPlan?.billingText || ''}
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Release Allowance</span>
                  <div
                    className={`text-sm font-bold font-mono mt-2 ${
                      isOneTimeUsed
                        ? 'text-amber-300'
                        : releaseAllowanceLabel === 'Unlimited Releases'
                          ? 'text-emerald-400'
                          : 'text-cyan-300'
                    }`}
                  >
                    {releaseAllowanceLabel}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Activated Date</span>
                  <div className="text-sm font-semibold font-mono text-slate-200 mt-2 tabular-nums">
                    {subscription.startedAt ? String(subscription.startedAt).split('T')[0] : '—'}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Expiry Date</span>
                  <div className="text-sm font-semibold font-mono text-slate-200 mt-2 tabular-nums">
                    {subscription.expiresAt ? String(subscription.expiresAt).split('T')[0] : subscription.renewsAt || '—'}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80 col-span-2 md:col-span-1">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Days / Reference</span>
                  <div className="text-xs font-mono text-cyan-300 mt-2 truncate font-semibold">
                    {isPlanExpired || isPlanRevoked ? 0 : subscription.daysRemaining ?? 0}d ·{' '}
                    {isPromo ? `PROMO-${subscription.promoSlotNumber || '10'}` : subscription.paymentId || subscription.orderId || 'Unpaid'}
                  </div>
                </div>
              </div>

              {featuresList.length > 0 && (
                <div className="pt-4 border-t border-slate-800/80">
                  <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400 mb-3">Included Entitlements</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {featuresList.map((feat: string, i: number) => (
                      <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-900/40 border border-slate-800/50">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span className="text-xs text-slate-200">{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs text-slate-300">
              No active or paid subscription record exists on your account yet. Complete your Artist Profile for review or purchase any plan below.
            </div>
          )}

          {cancelMessage && (
            <div className="p-3 bg-blue-950/40 border border-blue-800/60 rounded-xl text-xs text-blue-300">
              {cancelMessage}
            </div>
          )}
        </div>

        {/* Region-Aware Paid Plan Catalog Grid */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-white font-display">
                {isInternational ? 'International Distribution Plans (USD)' : 'India Distribution Plans (INR)'}
              </h2>
              <p className="text-xs text-slate-400">
                {isInternational
                  ? 'Billed securely in USD via PayPal. Subscriptions require manual renewal upon expiry.'
                  : 'Billed securely in INR via Razorpay.'}
              </p>
            </div>
            <button
              onClick={() => navigate('/pricing')}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1"
            >
              <span>Full Matrix</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {catalogPlans.map((p: any) => {
              const isCurrent = isPlanActive && p.id === activePlanId;
              const pCurrency = (p.currency || (isInternational ? 'USD' : 'INR')) as 'INR' | 'USD';
              const pAmount = pCurrency === 'USD' ? Number(p.priceUSD ?? p.priceINR ?? 0) : Number(p.priceINR ?? 0);
              const priceText = formatCurrencyAmount(pAmount, pCurrency);
              return (
                <div
                  key={p.id}
                  className={`p-5 rounded-2xl bg-[#090e1a] border flex flex-col justify-between transition-all ${
                    isCurrent ? 'border-emerald-500/80' : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-center">
                      <span className="text-[11px] font-mono uppercase text-slate-400">{p.type}</span>
                      {isCurrent && <span className="text-[11px] font-bold text-emerald-400">Active</span>}
                    </div>
                    <h3 className="font-bold text-white mt-1">{p.name}</h3>
                    <div className="text-xl font-bold font-mono text-white mt-2 tabular-nums">
                      {priceText} <span className="text-xs text-slate-400 font-normal">{p.billingText}</span>
                    </div>
                    <div className="text-xs text-blue-300 mt-1 font-medium">{p.allowance}</div>
                    {p.renewalNote && <div className="text-[11px] text-slate-400 mt-1.5">{p.renewalNote}</div>}
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-800">
                    {isCurrent && isOneTimeUsed ? (
                      <div className="py-2 text-center text-xs font-semibold text-amber-300 bg-amber-950/40 border border-amber-800/40 rounded-lg">
                        1/1 Release Used — Upgrade Plan Below
                      </div>
                    ) : isCurrent ? (
                      <div className="py-2 text-center text-xs font-semibold text-emerald-400 bg-emerald-950/40 border border-emerald-800/40 rounded-lg">
                        Currently Active · {p.type === 'one-time' ? '1 Release Allowed' : 'Unlimited Releases'}
                      </div>
                    ) : (
                      <button
                        onClick={() => navigate(`/checkout?planId=${p.id}`)}
                        className="w-full py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
                      >
                        {p.type === 'one-time' ? `Purchase for ${priceText}` : `Upgrade to ${p.name}`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Personal Payment History & Receipts */}
        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white font-display">Payment History & Receipts</h2>
              <p className="text-xs text-slate-400">
                Your personal verified payment orders, gateway status, refunds, and subscription windows
              </p>
            </div>
            <span className="text-xs font-mono text-slate-400">{paymentHistory.length} record(s)</span>
          </div>

          {paymentHistory.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
              No payment orders recorded on your account yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                    <th className="pb-3 pr-3">Order / Txn ID</th>
                    <th className="pb-3 pr-3">Plan</th>
                    <th className="pb-3 pr-3">Date</th>
                    <th className="pb-3 pr-3">Amount</th>
                    <th className="pb-3 pr-3">Gateway</th>
                    <th className="pb-3 pr-3">Status</th>
                    <th className="pb-3 pr-3">Window</th>
                    <th className="pb-3 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {paymentHistory.map((ord: any) => {
                    const ordCur = (ord.currency || 'INR') as 'INR' | 'USD';
                    const ordStatusColor =
                      ord.status === 'paid'
                        ? 'text-emerald-400'
                        : ord.status === 'refunded'
                          ? 'text-sky-400'
                          : ord.status === 'disputed'
                            ? 'text-rose-400'
                            : ord.status === 'pending' || ord.status === 'approved'
                              ? 'text-amber-300'
                              : 'text-rose-300';
                    return (
                      <tr key={ord.orderId} className="hover:bg-white/[0.02]">
                        <td className="py-3 pr-3 font-mono text-[11px]">
                          <div className="text-white font-semibold">{ord.orderId}</div>
                          <div className="text-slate-400">{ord.paymentId || ord.gatewayOrderId || '—'}</div>
                        </td>
                        <td className="py-3 pr-3 font-medium text-white">{ord.planName}</td>
                        <td className="py-3 pr-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                          {new Date(ord.paidAt || ord.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 pr-3 font-mono font-bold text-white tabular-nums whitespace-nowrap">
                          {formatCurrencyAmount(Number(ord.amount || 0), ordCur)}{' '}
                          <span className="text-[10px] text-slate-400 font-normal">{ordCur}</span>
                        </td>
                        <td className="py-3 pr-3 font-mono text-[11px] text-cyan-300">{ord.gateway || 'RAZORPAY'}</td>
                        <td className="py-3 pr-3">
                          <span className={`font-semibold capitalize ${ordStatusColor}`}>{ord.status}</span>
                          {ord.disputeStatus && (
                            <div className="text-[10px] text-rose-300">Dispute: {ord.disputeStatus}</div>
                          )}
                        </td>
                        <td className="py-3 pr-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                          {(ord.subscriptionStart || ord.subscriptionStartDate)
                            ? `${String(ord.subscriptionStart || ord.subscriptionStartDate).slice(0, 10)} → ${String(ord.subscriptionExpiry || ord.subscriptionEndDate || '').slice(0, 10)}`
                            : '—'}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => setSelectedReceipt(ord)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] inline-flex items-center gap-1"
                          >
                            <Receipt className="w-3 h-3" /> Receipt
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Receipt Modal */}
        {selectedReceipt && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="max-w-md w-full rounded-2xl bg-[#090e1a] border border-slate-700 p-6 space-y-4 text-xs shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">Payment Receipt</h3>
                  <p className="text-[11px] text-slate-400">Naadferry Music Distribution</p>
                </div>
                <button
                  onClick={() => setSelectedReceipt(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
                  aria-label="Close receipt"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2 text-slate-300 tabular-nums">
                <div className="flex justify-between gap-3"><span className="text-slate-500">Order ID</span><span className="font-mono text-white text-right break-all">{selectedReceipt.orderId}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Transaction ID</span><span className="font-mono text-right break-all">{selectedReceipt.paymentId || 'Pending'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Plan</span><span className="text-white text-right">{selectedReceipt.planName}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Amount</span><span className="font-mono font-bold text-emerald-300">{formatCurrencyAmount(Number(selectedReceipt.amount || 0), (selectedReceipt.currency || 'INR') as 'INR' | 'USD')} {selectedReceipt.currency || 'INR'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Gateway</span><span className="font-mono">{selectedReceipt.gateway || 'RAZORPAY'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Status</span><span className="capitalize font-semibold">{selectedReceipt.status}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Date</span><span className="font-mono">{new Date(selectedReceipt.paidAt || selectedReceipt.createdAt).toLocaleString()}</span></div>
                {(selectedReceipt.subscriptionExpiry || selectedReceipt.subscriptionEndDate) && (
                  <div className="flex justify-between gap-3"><span className="text-slate-500">Valid Until</span><span className="font-mono">{String(selectedReceipt.subscriptionExpiry || selectedReceipt.subscriptionEndDate).slice(0, 10)}</span></div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                >
                  Print Receipt
                </button>
                <button
                  onClick={() => setSelectedReceipt(null)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

// ======================== 8. WALLET TRANSACTIONS ========================
export const WalletTransactionsPage: React.FC = () => {
  const { token } = useAuth();
  type WalletLedgerRow = Omit<TransactionItem, 'status'> & { status: string; currency?: 'INR' | 'USD'; gateway?: string };
  const [transactions, setTransactions] = useState<WalletLedgerRow[]>([]);
  const [dataUnavailable, setDataUnavailable] = useState(false);

  useEffect(() => {
    if (!token) return;
    setDataUnavailable(false);
    Promise.all([
      fetch(apiUrl('/api/dashboard/data'), { headers: { Authorization: `Bearer ${token}` } }).then(async r => ({ status: r.status, data: await r.json().catch(() => ({})) })),
      fetch(apiUrl('/api/dashboard/payments'), { headers: { Authorization: `Bearer ${token}` } }).then(async r => ({ ok: r.ok, data: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, data: {} }))
    ])
      .then(([dashRes, payRes]) => {
        if (dashRes.status === 503 || dashRes.data.dataUnavailable) {
          setDataUnavailable(true);
          return;
        }
        const walletTx: WalletLedgerRow[] = (dashRes.data.transactions || []).map((t: TransactionItem) => ({
          ...t,
          currency: 'INR'
        }));
        const existingRefs = new Set(walletTx.map(t => t.reference));
        const rawPayRows = payRes.ok
          ? (Array.isArray(payRes.data.payments) ? payRes.data.payments : Array.isArray(payRes.data.orders) ? payRes.data.orders : [])
          : [];
        const paymentTx: WalletLedgerRow[] = rawPayRows
          .filter((o: any) => !existingRefs.has(o.orderId) && !existingRefs.has(o.paymentId))
          .map((o: any) => ({
            id: o.orderId,
            reference: o.paymentId || o.orderId,
            type: 'Plan Payment',
            description: `${o.planName} (${o.gateway || 'RAZORPAY'})`,
            amount: Number(o.amount || 0),
            status: String(o.status || 'pending'),
            date: new Date(o.paidAt || o.createdAt).toLocaleDateString(),
            currency: (o.currency || 'INR') as 'INR' | 'USD',
            gateway: o.gateway || 'RAZORPAY'
          }));
        setTransactions([...paymentTx, ...walletTx]);
      })
      .catch(() => setDataUnavailable(true));
  }, [token]);

  return (
    <DashboardLayout title="Wallet Transactions">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">Wallet Transactions & Ledger</h1>
          <p className="text-xs text-slate-400">Auditable accounting records of royalty credits, debits, plan payments, and verified payouts</p>
        </div>

        {dataUnavailable && (
          <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-800 text-xs text-rose-200">
            Data Unavailable: Unable to load financial transaction records from database.
          </div>
        )}

        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800">
          {transactions.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {dataUnavailable ? 'Data Unavailable.' : 'No financial transactions yet.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                    <th className="pb-3">Reference ID</th>
                    <th className="pb-3">Type</th>
                    <th className="pb-3">Description</th>
                    <th className="pb-3">Amount</th>
                    <th className="pb-3">Currency</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {transactions.map((tx) => {
                    const cur = tx.currency || 'INR';
                    return (
                      <tr key={tx.id}>
                        <td className="py-3 font-mono text-[11px] text-blue-400">{tx.reference}</td>
                        <td className="py-3 font-semibold text-white">{tx.type}</td>
                        <td className="py-3">{tx.description}</td>
                        <td className="py-3 font-mono text-white font-bold tabular-nums">
                          {formatCurrencyAmount(Number(tx.amount || 0), cur)}
                        </td>
                        <td className="py-3 font-mono text-[11px] text-slate-400">{cur}</td>
                        <td className={`py-3 font-mono text-[11px] capitalize ${tx.status === 'paid' || tx.status === 'Completed' ? 'text-emerald-400' : tx.status === 'Rejected' ? 'text-rose-400' : tx.status === 'refunded' ? 'text-sky-400' : 'text-amber-300'}`}>
                          {tx.status}
                        </td>
                        <td className="py-3 font-mono text-[11px] text-slate-400">{tx.date}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ======================== 9. OTHERS (TOOLS) ========================
export const OthersPage: React.FC = () => {
  const [upcResult, setUpcResult] = useState('');
  const [isrcResult, setIsrcResult] = useState('');

  const generateUpc = () => {
    setUpcResult('890' + Math.floor(1000000000 + Math.random() * 9000000000));
  };

  const generateIsrc = () => {
    setIsrcResult('IN-RUD-26-' + Math.floor(1000 + Math.random() * 9000));
  };

  return (
    <DashboardLayout title="Others">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">Metadata & Barcode Utilities</h1>
          <p className="text-xs text-slate-400">Generate candidate UPC packages, track-level ISRC identifiers, and metadata presets</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
            <h2 className="text-sm font-bold text-white font-display">UPC Barcode Generator</h2>
            <p className="text-xs text-slate-400">Generate an EAN-13 compatible 890-prefix barcode for release packaging.</p>
            <button
              onClick={generateUpc}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold"
            >
              Generate UPC Code
            </button>
            {upcResult && (
              <div className="p-3 bg-slate-900 rounded-lg text-xs font-mono text-emerald-400 border border-slate-800">
                Generated UPC: {upcResult}
              </div>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
            <h2 className="text-sm font-bold text-white font-display">Track ISRC Code Generator</h2>
            <p className="text-xs text-slate-400">Standardized IN-RUD-26 track identification format.</p>
            <button
              onClick={generateIsrc}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold"
            >
              Generate Track ISRC
            </button>
            {isrcResult && (
              <div className="p-3 bg-slate-900 rounded-lg text-xs font-mono text-emerald-400 border border-slate-800">
                Generated ISRC: {isrcResult}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

// ======================== 10. YOUTUBE INTEGRATIONS ========================
export const YouTubePage: React.FC = () => {
  return (
    <DashboardLayout title="YouTube">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">YouTube Music & Content ID</h1>
          <p className="text-xs text-slate-400">Content ID fingerprinting status, Official Artist Channel (OAC) guidelines, and channel claims</p>
        </div>

        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
            <Youtube className="w-8 h-8 text-rose-500" />
            <div>
              <h2 className="text-sm font-bold text-white font-display">Official Artist Channel (OAC) Integration</h2>
              <span className="text-xs text-slate-400">Consolidate your Topic Channel and Vevo/personal channels into a musical note badge</span>
            </div>
          </div>

          <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
            <p>
              • <strong>Content ID Eligibility:</strong> To claim monetization on user-uploaded videos containing your sound recording, you must own 100% exclusive master and publishing rights. Releases with third-party loops, non-exclusive beats, or public domain samples are not eligible.
            </p>
            <p>
              • <strong>OAC Requirements:</strong> You must have at least 1 commercially delivered release live on YouTube Music and own a personal YouTube channel representing your artist brand.
            </p>
          </div>

          <div className="pt-2">
            <button
              onClick={() => alert('OAC claims desk will verify your channel link within 7 business days.')}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold"
            >
              Submit YouTube Channel for OAC Linking
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

// ======================== 11. MANAGE ARTISTS ========================
export const ManageArtistsPage: React.FC = () => {
  const { token, user } = useAuth();
  const [artists, setArtists] = useState<ArtistProfile[]>([]);
  const [name, setName] = useState('');
  const [primaryGenre, setPrimaryGenre] = useState('Pop');
  const [spotifyId, setSpotifyId] = useState('');

  useEffect(() => {
    if (!token) return;
    fetch(apiUrl('/api/dashboard/data'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(d => setArtists(d.artists || []));
  }, [token]);

  const handleCreateArtist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await fetch(apiUrl('/api/dashboard/artists'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name, primaryGenre, spotifyId })
    });
    const d = await res.json();
    if (d.success) {
      setArtists(prev => [...prev, d.artist]);
      setName('');
      setSpotifyId('');
    }
  };

  return (
    <DashboardLayout title="Manage Artists">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">Artist Roster Profiles</h1>
          <p className="text-xs text-slate-400">Map artist profiles with Spotify & Apple Music identifiers to prevent catalog mixups</p>
        </div>

        <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800">
          <form onSubmit={handleCreateArtist} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Artist Name *"
              className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
            />
            <input
              type="text"
              value={primaryGenre}
              onChange={(e) => setPrimaryGenre(e.target.value)}
              placeholder="Primary Genre"
              className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
            />
            <input
              type="text"
              value={spotifyId}
              onChange={(e) => setSpotifyId(e.target.value)}
              placeholder="Spotify Artist URI (Optional)"
              className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold"
            >
              Add Artist
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {artists.map((art) => (
            <div key={art.id} className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-2">
              <div className="font-bold text-white text-sm font-display">{art.name}</div>
              <div className="text-xs text-blue-400">{art.primaryGenre}</div>
              <div className="text-[11px] text-slate-400 font-mono">
                Spotify ID: {art.spotifyId || 'Auto-mapping on first release'}
              </div>
              <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                Releases Linked: {art.releasesCount}
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ======================== 12. SMART LINKS ========================
export const SmartLinksPage: React.FC = () => {
  const { navigate } = useRouter();
  const { token, user } = useAuth();

  const [links, setLinks] = useState<SmartLink[]>([]);
  const [releases, setReleases] = useState<Release[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showBuilder, setShowBuilder] = useState(true);

  // Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedReleaseId, setSelectedReleaseId] = useState('');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState(user?.fullName || '');
  const [slug, setSlug] = useState('');
  const [genre, setGenre] = useState('Contemporary Fusion');
  const [releaseDate, setReleaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [coverUrl, setCoverUrl] = useState('https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80');
  const [previewAudioUrl, setPreviewAudioUrl] = useState('https://actions.google.com/sounds/v1/ambient/rain_heavy.ogg');
  const [description, setDescription] = useState('Official release distributed by Naadferry Music Distribution. Stream or save on your favorite music platform below.');
  const [stores, setStores] = useState<SmartLinkStores>({
    spotify: 'https://open.spotify.com/album/37i9dQZF1DXcBWIGoYBM5M',
    apple: 'https://music.apple.com/in/album/midnight-ragas/1594839201',
    youtube: 'https://music.youtube.com/playlist?list=OLAK5uy_mN37a',
    amazon: 'https://music.amazon.in/albums/B09X123456',
    jiosaavn: 'https://www.jiosaavn.com/album/midnight-ragas/abc123xyz',
    wynk: 'https://wynk.in/music/album/midnight-ragas/sr_12345',
    gaana: 'https://gaana.com/album/midnight-ragas-session',
    tidal: 'https://tidal.com/browse/album/184920481'
  });

  // Simulated audio preview in live phone
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ type, message });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const fetchDashboardData = () => {
    if (!token) return;
    setLoading(true);
    fetch(apiUrl('/api/dashboard/data'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(d => {
        if (d.smartLinks) setLinks(d.smartLinks);
        if (d.releases) setReleases(d.releases);
      })
      .catch(() => showToast('Failed to load smart links data', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchDashboardData();
  }, [token]);

  // When user selects an existing release from catalogue
  const handleSelectRelease = (relId: string) => {
    setSelectedReleaseId(relId);
    if (!relId) return;

    const rel = releases.find(r => r.id === relId);
    if (rel) {
      setTitle(rel.title);
      setArtist(rel.artist || user?.fullName || 'Naadferry Artist');
      setGenre(rel.genre || rel.primaryGenre || 'Indian Fusion / Master');
      setCoverUrl(rel.coverUrl || rel.artworkUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80');
      const cleanSlug = rel.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      setSlug(cleanSlug);
      setDescription(`Listen to "${rel.title}" by ${rel.artist}. Distributed globally by Naadferry Music Distribution on all major streaming services.`);
      if (rel.releaseDate) setReleaseDate(rel.releaseDate);
      if (rel.tracks && rel.tracks[0]?.audioFileUrl) {
        setPreviewAudioUrl(rel.tracks[0].audioFileUrl);
      }
      showToast(`Auto-filled metadata for "${rel.title}"`, 'info');
    }
  };

  // Preset cover artworks
  const PRESET_COVERS = [
    { label: 'Neon Stage', url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80' },
    { label: 'Acoustic Guitar', url: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80' },
    { label: 'Sound Studio', url: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&auto=format&fit=crop&q=80' },
    { label: 'Classical Violin', url: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=600&auto=format&fit=crop&q=80' }
  ];

  // Store definitions with distinct colors and badges
  const STORE_ITEMS = [
    { key: 'spotify', name: 'Spotify', color: 'emerald', border: 'border-emerald-500/40', badge: 'bg-emerald-500/20 text-emerald-400', placeholder: 'https://open.spotify.com/track/...' },
    { key: 'apple', name: 'Apple Music', color: 'rose', border: 'border-rose-500/40', badge: 'bg-rose-500/20 text-rose-400', placeholder: 'https://music.apple.com/...' },
    { key: 'youtube', name: 'YouTube Music', color: 'red', border: 'border-red-500/40', badge: 'bg-red-500/20 text-red-400', placeholder: 'https://music.youtube.com/watch?v=...' },
    { key: 'amazon', name: 'Amazon Music', color: 'amber', border: 'border-amber-500/40', badge: 'bg-amber-500/20 text-amber-400', placeholder: 'https://music.amazon.in/...' },
    { key: 'jiosaavn', name: 'JioSaavn', color: 'teal', border: 'border-teal-500/40', badge: 'bg-teal-500/20 text-teal-400', placeholder: 'https://www.jiosaavn.com/song/...' },
    { key: 'wynk', name: 'Wynk Music', color: 'blue', border: 'border-blue-500/40', badge: 'bg-blue-500/20 text-blue-400', placeholder: 'https://wynk.in/music/song/...' },
    { key: 'gaana', name: 'Gaana', color: 'orange', border: 'border-orange-500/40', badge: 'bg-orange-500/20 text-orange-400', placeholder: 'https://gaana.com/song/...' },
    { key: 'tidal', name: 'Tidal', color: 'cyan', border: 'border-cyan-500/40', badge: 'bg-cyan-500/20 text-cyan-400', placeholder: 'https://tidal.com/browse/track/...' },
    { key: 'instagram', name: 'Instagram Audio', color: 'fuchsia', border: 'border-fuchsia-500/40', badge: 'bg-fuchsia-500/20 text-fuchsia-400', placeholder: 'https://instagram.com/reels/audio/...' }
  ] as const;

  const countActiveStores = (storeMap: SmartLinkStores) => {
    return Object.values(storeMap).filter(val => typeof val === 'string' && val.trim().length > 0).length;
  };

  const handleCopyLink = (slugToCopy: string, id: string) => {
    const fullUrl = `${window.location.origin}/link/${slugToCopy}`;
    navigator.clipboard.writeText(fullUrl).then(() => {
      setCopiedId(id);
      showToast(`Copied ${fullUrl} to clipboard!`, 'success');
      setTimeout(() => setCopiedId(null), 3000);
    }).catch(() => {
      showToast('Could not copy to clipboard automatically', 'error');
    });
  };

  const handleEdit = (link: SmartLink) => {
    setEditingId(link.id);
    setTitle(link.title);
    setArtist(link.artist);
    setSlug(link.slug);
    setGenre(link.genre || 'Contemporary Master');
    setReleaseDate(link.releaseDate || new Date().toISOString().split('T')[0]);
    setCoverUrl(link.coverUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80');
    setPreviewAudioUrl(link.previewAudioUrl || '');
    setDescription(link.description || '');
    setStores(link.stores || {});
    setShowBuilder(true);
    window.scrollTo({ top: 180, behavior: 'smooth' });
    showToast(`Loaded "${link.title}" into the generator`, 'info');
  };

  const handleResetForm = () => {
    setEditingId(null);
    setSelectedReleaseId('');
    setTitle('');
    setArtist(user?.fullName || '');
    setSlug('');
    setGenre('Contemporary Fusion');
    setCoverUrl('https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80');
    setPreviewAudioUrl('');
    setDescription('Official release distributed by Naadferry Music Distribution. Stream on your favorite platform.');
    setStores({
      spotify: '',
      apple: '',
      youtube: '',
      amazon: '',
      jiosaavn: '',
      wynk: '',
      gaana: '',
      tidal: ''
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Please enter a release title', 'error');
      return;
    }
    if (!slug.trim()) {
      showToast('Please specify a custom link slug', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');
      const payload = {
        id: editingId || undefined,
        title: title.trim(),
        artist: artist.trim() || user?.fullName || 'Naadferry Artist',
        slug: cleanSlug,
        genre: genre.trim(),
        releaseDate,
        coverUrl: coverUrl.trim(),
        previewAudioUrl: previewAudioUrl.trim(),
        description: description.trim(),
        stores
      };

      const endpoint = apiUrl(editingId ? `/api/dashboard/smart-links/${editingId}` : '/api/dashboard/smart-links');
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok && data.success) {
        showToast(editingId ? 'Smart link updated successfully!' : 'Smart link created successfully!', 'success');
        fetchDashboardData();
        handleResetForm();
      } else {
        showToast(data.error || 'Failed to save smart link', 'error');
      }
    } catch {
      showToast('Network error while saving smart link', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, linkTitle: string) => {
    if (!confirm(`Are you sure you want to delete the smart link for "${linkTitle}"?`)) return;

    try {
      const res = await fetch(apiUrl(`/api/dashboard/smart-links/${id}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Smart link for "${linkTitle}" deleted`, 'info');
        setLinks(prev => prev.filter(l => l.id !== id));
        if (editingId === id) handleResetForm();
      } else {
        showToast(data.error || 'Could not delete link', 'error');
      }
    } catch {
      showToast('Failed to delete smart link', 'error');
    }
  };

  // Filter links for display
  const filteredLinks = links.filter(l => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return l.title.toLowerCase().includes(q) || l.artist.toLowerCase().includes(q) || l.slug.toLowerCase().includes(q);
  });

  const totalClicks = links.reduce((sum, l) => sum + (l.clicks || 0), 0);
  const activeStoresInForm = countActiveStores(stores);

  return (
    <DashboardLayout title="Smart Links">
      <div className="space-y-8 max-w-7xl mx-auto pb-16">
        {/* TOAST NOTIFICATION BANNER */}
        {toast && (
          <div
            className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-5 py-3 rounded-2xl shadow-2xl border text-sm backdrop-blur-xl animate-in fade-in slide-in-from-top-3 ${
              toast.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-300'
                : toast.type === 'error'
                ? 'bg-rose-950/90 border-rose-500/50 text-rose-300'
                : 'bg-blue-950/90 border-blue-500/50 text-blue-300'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
            {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />}
            {toast.type === 'info' && <Sparkles className="w-5 h-5 text-blue-400 shrink-0" />}
            <span className="font-medium">{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-2 text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* PAGE HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/30">
                Direct-to-Fan Marketing
              </span>
              <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Live Link Engine
              </span>
            </div>
            <h1 className="text-3xl font-extrabold text-white font-display tracking-tight">
              Smart Landing Pages & Link Generator
            </h1>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Create high-converting, single landing pages for your music across Spotify, Apple Music, YouTube Music, Amazon, JioSaavn, Wynk, Gaana, and Tidal.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setShowBuilder(true);
                handleResetForm();
              }}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-blue-600/20 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Smart Link</span>
            </button>
          </div>
        </div>

        {/* METRICS OVERVIEW */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800/80">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Total Smart Links</span>
              <Globe className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-2xl font-bold text-white font-display">{links.length}</div>
            <div className="text-[11px] text-slate-500 mt-1">Unified landing hubs</div>
          </div>

          <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800/80">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Total Clicks Tracked</span>
              <Eye className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-emerald-400 font-display">
              {totalClicks.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Fan conversions & plays</div>
          </div>

          <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800/80">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Supported DSPs</span>
              <Radio className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl font-bold text-white font-display">9 Platforms</div>
            <div className="text-[11px] text-slate-500 mt-1">India & Global streaming</div>
          </div>

          <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800/80">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span>Smart Link Domain</span>
              <Link2 className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-xs font-mono font-bold text-cyan-300 truncate">naadferry.online/link</div>
            <div className="text-[11px] text-emerald-400 mt-1">SSL Encrypted & Ultra Fast</div>
          </div>
        </div>

        {/* GENERATOR / BUILDER WORKSPACE */}
        {showBuilder && (
          <div className="p-6 lg:p-8 rounded-3xl bg-[#090e1a] border border-blue-500/30 shadow-2xl relative overflow-hidden">
            {/* Ambient background glow */}
            <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/5 blur-3xl pointer-events-none rounded-full" />
            <div className="absolute bottom-0 left-0 w-80 h-80 bg-purple-600/5 blur-3xl pointer-events-none rounded-full" />

            <div className="flex items-center justify-between pb-6 mb-6 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white font-display">
                    {editingId ? 'Edit Smart Landing Page' : 'Smart Link Studio & URL Builder'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Input your DSP track URLs and preview your direct-to-fan landing page in real-time.
                  </p>
                </div>
              </div>

              {editingId && (
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1.5"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel Editing</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT COLUMN: BUILDER FORM (7 COLS) */}
              <div className="lg:col-span-7 space-y-6">
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* AUTO-FILL FROM RELEASES */}
                  {releases.length > 0 && !editingId && (
                    <div className="p-4 rounded-2xl bg-blue-950/20 border border-blue-500/20 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-blue-300 flex items-center gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                          <span>Quick Auto-fill from My Catalog:</span>
                        </label>
                        <span className="text-[11px] text-slate-400">Select to load metadata</span>
                      </div>
                      <select
                        value={selectedReleaseId}
                        onChange={(e) => handleSelectRelease(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-blue-500 transition-colors"
                      >
                        <option value="">-- Choose one of your releases --</option>
                        {releases.map(rel => (
                          <option key={rel.id} value={rel.id}>
                            {rel.title} • {rel.artist} ({rel.type})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* SECTION 1: RELEASE ESSENTIALS */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono">
                      1. Release Essentials
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">
                          Release Title <span className="text-rose-400">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={title}
                          onChange={(e) => {
                            setTitle(e.target.value);
                            if (!editingId && !slug) {
                              setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
                            }
                          }}
                          placeholder="e.g. Midnight Ragas"
                          className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-500 transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">
                          Primary Artist <span className="text-rose-400">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={artist}
                          onChange={(e) => setArtist(e.target.value)}
                          placeholder="e.g. Aarav Mehta"
                          className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-500 transition-colors"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
                          <span>Custom URL Slug <span className="text-rose-400">*</span></span>
                          <span className="text-[10px] font-mono text-cyan-400">Unique Link</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            required
                            value={slug}
                            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                            placeholder="midnight-ragas"
                            className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl text-xs text-cyan-300 font-mono placeholder-slate-500 transition-colors"
                          />
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                          <LinkIcon className="w-3 h-3 text-slate-400" />
                          <span>Link: https://naadferry.online/link/{slug || 'your-slug'}</span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">Genre / Style</label>
                        <input
                          type="text"
                          value={genre}
                          onChange={(e) => setGenre(e.target.value)}
                          placeholder="e.g. Contemporary Classical / Indian Fusion"
                          className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-500 transition-colors"
                        />
                      </div>
                    </div>

                    {/* COVER ARTWORK URL & PRESETS */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-300">
                          Cover Artwork Image URL
                        </label>
                        <span className="text-[11px] text-slate-400">High-res 3000x3000px recommended</span>
                      </div>
                      <div className="flex gap-3">
                        <input
                          type="url"
                          value={coverUrl}
                          onChange={(e) => setCoverUrl(e.target.value)}
                          placeholder="https://images.unsplash.com/..."
                          className="flex-1 px-3.5 py-2 bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-500 transition-colors"
                        />
                        {coverUrl && (
                          <div className="w-9 h-9 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                            <img src={coverUrl} alt="Cover preview" className="w-full h-full object-cover" />
                          </div>
                        )}
                      </div>

                      {/* Cover Presets */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-[11px] text-slate-500">Quick Presets:</span>
                        {PRESET_COVERS.map(preset => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setCoverUrl(preset.url);
                              showToast(`Loaded "${preset.label}" cover artwork`, 'info');
                            }}
                            className="px-2.5 py-1 rounded-md text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 30-SEC AUDIO PREVIEW & NOTE */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
                          <span>Audio Snippet Preview (MP3/OGG URL)</span>
                          <span className="text-[10px] text-slate-500">Optional</span>
                        </label>
                        <input
                          type="url"
                          value={previewAudioUrl}
                          onChange={(e) => setPreviewAudioUrl(e.target.value)}
                          placeholder="https://.../preview.mp3"
                          className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-500 transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">Release Date</label>
                        <input
                          type="date"
                          value={releaseDate}
                          onChange={(e) => setReleaseDate(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl text-xs text-white transition-colors"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-300">
                        Description / Liner Note for Fans
                      </label>
                      <textarea
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Stream the brand new master release on your favorite platform..."
                        className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-500 transition-colors resize-none"
                      />
                    </div>
                  </div>

                  {/* SECTION 2: STREAMING DSP STORE URLS */}
                  <div className="space-y-4 pt-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center gap-2">
                          <span>2. Streaming Platforms & Store URLs</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-500/20 text-blue-400 font-sans normal-case">
                            {activeStoresInForm} Connected
                          </span>
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Paste the exact verified store URL where your release is live.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {STORE_ITEMS.map((store) => (
                        <div key={store.key} className="space-y-1.5">
                          <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
                            <span className="flex items-center gap-1.5">
                              <span className={`w-2 h-2 rounded-full ${stores[store.key] ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                              <span>{store.name}</span>
                            </span>
                            {stores[store.key] ? (
                              <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                                <Check className="w-3 h-3" />
                                <span>Active</span>
                              </span>
                            ) : (
                              <span className="text-[10px] font-mono text-slate-500">Not configured</span>
                            )}
                          </label>

                          <div className="relative">
                            <input
                              type="url"
                              value={stores[store.key] || ''}
                              onChange={(e) => setStores(prev => ({ ...prev, [store.key]: e.target.value }))}
                              placeholder={store.placeholder}
                              className={`w-full px-3 py-2 bg-slate-900 border ${
                                stores[store.key] ? store.border : 'border-slate-800'
                              } focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-600 transition-colors`}
                            />
                            {stores[store.key] && (
                              <button
                                type="button"
                                onClick={() => setStores(prev => ({ ...prev, [store.key]: '' }))}
                                className="absolute right-2 top-2.5 text-slate-500 hover:text-slate-300"
                                title="Clear URL"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* FORM ACTIONS */}
                  <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-slate-800">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-blue-600/30 disabled:opacity-50 transition-all"
                    >
                      {submitting ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      <span>
                        {editingId ? 'Save Smart Link Changes' : 'Generate & Publish Smart Link'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResetForm}
                      className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
                    >
                      Reset Form
                    </button>

                    <div className="ml-auto text-xs text-slate-400 font-mono">
                      Stores configured: <strong className="text-blue-400">{activeStoresInForm} / 9</strong>
                    </div>
                  </div>
                </form>
              </div>

              {/* RIGHT COLUMN: REAL-TIME INTERACTIVE PHONE / CARD LIVE PREVIEW (5 COLS) */}
              <div className="lg:col-span-5 lg:sticky lg:top-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-blue-400" />
                      <span>Live Fan Page Preview</span>
                    </span>
                    <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Real-time
                    </span>
                  </div>

                  {/* PHONE FRAME CONTAINER */}
                  <div className="w-full max-w-sm mx-auto rounded-[36px] bg-[#05070e] border-4 border-slate-800 p-4 shadow-2xl relative overflow-hidden">
                    {/* Ambient glow from album cover */}
                    {coverUrl && (
                      <div
                        className="absolute inset-0 opacity-20 blur-2xl scale-125 pointer-events-none"
                        style={{
                          backgroundImage: `url(${coverUrl})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center'
                        }}
                      />
                    )}

                    {/* Top Device Notch */}
                    <div className="w-28 h-4 bg-slate-800 rounded-full mx-auto mb-4 relative z-10 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-slate-900" />
                    </div>

                    {/* Inside Phone Content */}
                    <div className="relative z-10 space-y-4 max-h-[580px] overflow-y-auto pr-1">
                      {/* Naadferry Logo pill */}
                      <div className="flex justify-center">
                        <span className="px-3 py-1 rounded-full text-[10px] font-mono tracking-widest uppercase bg-black/60 border border-slate-700/80 text-blue-400">
                          NAADFERRY MUSIC DISTRIBUTION
                        </span>
                      </div>

                      {/* Artwork */}
                      <div className="relative mx-auto w-48 h-48 rounded-2xl overflow-hidden shadow-2xl border border-slate-700/50 group">
                        <img
                          src={coverUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80'}
                          alt={title || 'Album Cover'}
                          className="w-full h-full object-cover"
                        />
                        {previewAudioUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewPlaying(!previewPlaying)}
                            className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-90 hover:opacity-100 transition-opacity"
                          >
                            <div className="w-12 h-12 rounded-full bg-blue-600/90 text-white flex items-center justify-center shadow-lg transform hover:scale-110 transition-transform">
                              {previewPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                            </div>
                          </button>
                        )}
                      </div>

                      {/* Release Titles */}
                      <div className="text-center px-2">
                        <div className="inline-block px-2.5 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/30 mb-1">
                          {genre || 'Master Track'}
                        </div>
                        <h4 className="text-base font-bold text-white font-display truncate">
                          {title || 'Release Title'}
                        </h4>
                        <p className="text-xs text-slate-400 truncate">
                          {artist || 'Artist Name'}
                        </p>
                      </div>

                      {/* Audio simulation state badge */}
                      {previewPlaying && (
                        <div className="p-2 rounded-xl bg-blue-950/80 border border-blue-500/50 flex items-center justify-between text-[11px] text-blue-300">
                          <span className="flex items-center gap-1.5 font-mono">
                            <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
                            Playing audio snippet
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">0:18 / 0:30</span>
                        </div>
                      )}

                      {/* Platforms List in Preview */}
                      <div className="space-y-2 pt-1">
                        <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider text-center">
                          Choose Music Service
                        </div>

                        {STORE_ITEMS.map(store => {
                          const hasUrl = !!stores[store.key];
                          if (!hasUrl && activeStoresInForm > 0) return null;

                          return (
                            <div
                              key={store.key}
                              className={`p-2.5 rounded-xl border flex items-center justify-between transition-all ${
                                hasUrl
                                  ? 'bg-slate-900/90 border-slate-700/80 text-white hover:border-slate-500'
                                  : 'bg-slate-950/40 border-slate-800/40 text-slate-600'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-xs">{store.name}</span>
                              </div>
                              <span
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                                  hasUrl
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-800 text-slate-500'
                                }`}
                              >
                                {store.key === 'youtube' ? 'Watch' : store.key === 'instagram' ? 'Use Audio' : 'Play'}
                              </span>
                            </div>
                          );
                        })}

                        {activeStoresInForm === 0 && (
                          <div className="p-4 rounded-xl border border-dashed border-slate-800 text-center text-xs text-slate-500">
                            Enter store URLs above to see platform buttons here
                          </div>
                        )}
                      </div>

                      {/* Share & Preview link triggers */}
                      <div className="pt-2 pb-1 flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (slug) {
                              navigate(`/link/${slug}`);
                            } else {
                              showToast('Please specify a slug first', 'error');
                            }
                          }}
                          className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                          <span>Open Public Landing Page</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 3: MANAGE EXISTING SMART LINKS */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white font-display flex items-center gap-2">
                <span>Active Smart Landing Pages</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-blue-500/20 text-blue-400">
                  {links.length}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Share these single links on your Instagram Bio, YouTube descriptions, WhatsApp, and marketing campaigns.
              </p>
            </div>

            {/* Search filter */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, artist, or slug..."
                className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-blue-500 transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-xs font-mono text-slate-500 bg-[#090e1a] rounded-2xl border border-slate-800">
              Loading your smart landing pages...
            </div>
          ) : filteredLinks.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-[#090e1a] border border-slate-800 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-600/10 border border-blue-500/30 flex items-center justify-center text-blue-400 mx-auto">
                <Globe className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-white">No Smart Links Found</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                {searchQuery
                  ? `No links matched your search "${searchQuery}".`
                  : 'You have not created any smart links yet. Use the studio generator above to create your first one!'}
              </p>
              {!showBuilder && (
                <button
                  onClick={() => setShowBuilder(true)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold"
                >
                  Open Smart Link Builder
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredLinks.map((sml) => {
                const storeCount = countActiveStores(sml.stores || {});
                const isCopied = copiedId === sml.id;

                return (
                  <div
                    key={sml.id}
                    className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800/80 hover:border-slate-700 transition-all flex flex-col justify-between group"
                  >
                    <div>
                      {/* Top Header Row */}
                      <div className="flex items-start gap-4">
                        <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-700 shrink-0 bg-slate-900 shadow-lg">
                          <img
                            src={sml.coverUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80'}
                            alt={sml.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-blue-500/10 text-blue-400 border border-blue-500/30">
                              {sml.genre || 'Independent Master'}
                            </span>
                            <div className="flex items-center gap-1.5 text-xs font-mono text-emerald-400 font-bold">
                              <Eye className="w-3.5 h-3.5" />
                              <span>{sml.clicks} Clicks</span>
                            </div>
                          </div>

                          <h3 className="font-bold text-white text-base truncate mt-1">
                            {sml.title}
                          </h3>
                          <p className="text-xs text-slate-400 truncate">
                            {sml.artist}
                          </p>
                        </div>
                      </div>

                      {/* Public URL Box */}
                      <div className="mt-4 p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2 font-mono text-xs">
                        <div className="truncate text-cyan-300">
                          https://naadferry.online/link/<span className="font-bold text-white">{sml.slug}</span>
                        </div>
                        <button
                          onClick={() => handleCopyLink(sml.slug, sml.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-sans font-semibold flex items-center gap-1 shrink-0 transition-colors ${
                            isCopied
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <CheckCheck className="w-3.5 h-3.5 text-white" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-slate-400" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Connected Store Badges */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono text-slate-500 mr-1">
                          {storeCount} Stores:
                        </span>
                        {sml.stores?.spotify && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            Spotify
                          </span>
                        )}
                        {sml.stores?.apple && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-rose-500/10 text-rose-400 border border-rose-500/30">
                            Apple Music
                          </span>
                        )}
                        {sml.stores?.youtube && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-red-500/10 text-red-400 border border-red-500/30">
                            YouTube
                          </span>
                        )}
                        {sml.stores?.jiosaavn && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-teal-500/10 text-teal-400 border border-teal-500/30">
                            JioSaavn
                          </span>
                        )}
                        {sml.stores?.wynk && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/30">
                            Wynk
                          </span>
                        )}
                        {sml.stores?.gaana && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-orange-500/10 text-orange-400 border border-orange-500/30">
                            Gaana
                          </span>
                        )}
                        {sml.stores?.amazon && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/30">
                            Amazon
                          </span>
                        )}
                        {sml.stores?.tidal && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                            Tidal
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="mt-5 pt-3.5 border-t border-slate-800 flex items-center justify-between text-xs">
                      <button
                        onClick={() => navigate(`/link/${sml.slug}`)}
                        className="text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Visit Landing Page</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEdit(sml)}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => handleDelete(sml.id, sml.title)}
                          className="px-2.5 py-1 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/40 flex items-center gap-1 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ======================== 13. OTHER REQUESTS ========================
export const OtherRequestsPage: React.FC = () => {
  const { token } = useAuth();
  const [requests, setRequests] = useState<OtherRequest[]>([]);
  const [type, setType] = useState<'Metadata Correction' | 'Takedown' | 'Artist Name Update' | 'Other'>('Metadata Correction');
  const [details, setDetails] = useState('');

  useEffect(() => {
    if (!token) return;
    fetch(apiUrl('/api/dashboard/data'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(d => setRequests(d.requests || []));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim()) return;
    const res = await fetch(apiUrl('/api/dashboard/other-requests'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type, details })
    });
    const d = await res.json();
    if (d.success) {
      setRequests(prev => [d.request, ...prev]);
      setDetails('');
    }
  };

  return (
    <DashboardLayout title="Other Requests">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-display">Formal Change Requests</h1>
          <p className="text-xs text-slate-400">Submit metadata corrections, platform takedowns, or artist name changes</p>
        </div>

        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
          <h2 className="text-sm font-bold text-white font-display">Submit New Request</h2>
          <form onSubmit={handleSubmit} className="space-y-3 max-w-lg">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Request Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              >
                <option value="Metadata Correction">Metadata Correction</option>
                <option value="Takedown">Release Takedown Request</option>
                <option value="Artist Name Update">Artist Name Spelling Update</option>
                <option value="Other">Other Administrative Request</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Request Specifications & Reason</label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                placeholder="Specify release UPC or track title along with the exact adjustment needed..."
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold"
            >
              Submit Request
            </button>
          </form>
        </div>

        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                <th className="pb-3">Type</th>
                <th className="pb-3">Details</th>
                <th className="pb-3">Status</th>
                <th className="pb-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 font-semibold text-white">{r.type}</td>
                  <td className="py-3 text-slate-300">{r.details}</td>
                  <td className="py-3 font-mono text-emerald-400 text-[11px]">{r.status}</td>
                  <td className="py-3 font-mono text-[11px] text-slate-400">{r.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
};

// ======================== 14. ADMIN PANEL ========================
export const AdminDashboardPage: React.FC = () => {
  const { token, user } = useAuth();
  const { navigate } = useRouter();

  // Tab Navigation State
  const [activeTab, setActiveTab] = useState<'customers' | 'plans' | 'releases' | 'payments' | 'audit'>('customers');

  // Overview Metrics
  const [overview, setOverview] = useState<any>(null);
  const [allReleases, setAllReleases] = useState<any[]>([]);

  // Subscriptions & Customers State
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerFilter, setCustomerFilter] = useState<'all' | 'active' | 'expired' | 'pending' | 'revoked'>('all');
  const [customerSearch, setCustomerSearch] = useState('');

  // Plans Catalog State
  const [adminPlans, setAdminPlans] = useState<any[]>([]);

  // Payments State
  const [payments, setPayments] = useState<any[]>([]);
  const [paymentMetrics, setPaymentMetrics] = useState<any>(null);
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'failed' | 'created'>('all');
  const [paymentSearch, setPaymentSearch] = useState('');

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Grant Subscription Modal State
  const [grantModalOpen, setGrantModalOpen] = useState(false);
  const [selectedCustomerForGrant, setSelectedCustomerForGrant] = useState<any>(null);
  const [grantPlanId, setGrantPlanId] = useState('growth-monthly');
  const [grantValidityDays, setGrantValidityDays] = useState(30);
  const [grantAdminNote, setGrantAdminNote] = useState('');
  const [grantLoading, setGrantLoading] = useState(false);

  // Revoke Subscription Modal State
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [selectedCustomerForRevoke, setSelectedCustomerForRevoke] = useState<any>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revokeLoading, setRevokeLoading] = useState(false);

  // Edit / Create Plan Modal State
  const [editPlanModalOpen, setEditPlanModalOpen] = useState(false);
  const [planForm, setPlanForm] = useState({
    id: '',
    name: '',
    type: 'monthly' as 'one-time' | 'monthly' | 'annual',
    priceINR: 199,
    billingText: '/month',
    allowance: '',
    description: '',
    validityDays: 30,
    features: '',
    enabled: true
  });
  const [planSaveLoading, setPlanSaveLoading] = useState(false);

  // Feedback Messages
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchAllData = () => {
    if (!token) return;
    fetch(apiUrl('/api/admin/overview'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(d => {
        setOverview(d.metrics);
      })
      .catch(() => {});

    fetch(apiUrl('/api/admin/releases'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(d => setAllReleases(d.releases || []))
      .catch(() => {});

    fetch(apiUrl('/api/admin/payments'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(d => {
        setPayments(d.payments || []);
        setPaymentMetrics(d.metrics || null);
      })
      .catch(() => {});

    fetch(apiUrl('/api/admin/customers'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(d => setCustomers(d.customers || []))
      .catch(() => {});

    fetch(apiUrl('/api/admin/plans'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(d => setAdminPlans(d.plans || []))
      .catch(() => {});

    fetch(apiUrl('/api/admin/audit-logs'), { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(d => setAuditLogs(d.logs || []))
      .catch(() => {});
  };

  useEffect(() => {
    fetchAllData();
  }, [token]);

  if (user?.role !== 'admin' && user?.role !== 'SUPER_ADMIN') {
    return (
      <div className="min-h-screen bg-[#070b14] text-white flex items-center justify-center p-4">
        <div className="text-center p-8 bg-slate-900 border border-slate-800 rounded-2xl max-w-md">
          <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto mb-3" />
          <h1 className="text-lg font-bold font-display">Administrator Access Required</h1>
          <p className="text-xs text-slate-400 mt-2">
            You must be signed in with an administrative account to access this operational console.
          </p>
          <button
            onClick={() => navigate('/login')}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold"
          >
            Log In as Admin Desk
          </button>
        </div>
      </div>
    );
  }

  // Handlers
  const handleTogglePlan = async (planId: string) => {
    try {
      const res = await fetch(apiUrl(`/api/admin/plans/${planId}/toggle`), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setActionSuccess(data.message);
        fetchAllData();
        setTimeout(() => setActionSuccess(null), 3000);
      } else {
        setActionError(data.error || 'Failed to toggle plan status.');
      }
    } catch {
      setActionError('Network error toggling plan status.');
    }
  };

  const handleOpenEditPlan = (plan?: any) => {
    if (plan) {
      setPlanForm({
        id: plan.id,
        name: plan.name,
        type: plan.type,
        priceINR: plan.priceINR,
        billingText: plan.billingText,
        allowance: plan.allowance,
        description: plan.description,
        validityDays: plan.validityDays || 30,
        features: Array.isArray(plan.features) ? plan.features.join('\n') : '',
        enabled: plan.enabled !== false
      });
    } else {
      setPlanForm({
        id: `plan-custom-${Date.now().toString().slice(-4)}`,
        name: 'New Custom Tier',
        type: 'monthly',
        priceINR: 199,
        billingText: '/month',
        allowance: '5 Master Releases / month',
        description: 'Custom distribution package configured by administrator.',
        validityDays: 30,
        features: 'All Standard Features\nFree ISRC & Barcodes\nDedicated Support',
        enabled: true
      });
    }
    setEditPlanModalOpen(true);
  };

  const handleSavePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanSaveLoading(true);
    setActionError(null);
    try {
      const feats = planForm.features.split('\n').map(s => s.trim()).filter(Boolean);
      const res = await fetch(apiUrl('/api/admin/plans'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          id: planForm.id.trim(),
          name: planForm.name.trim(),
          type: planForm.type,
          priceINR: Number(planForm.priceINR),
          billingText: planForm.billingText.trim(),
          allowance: planForm.allowance.trim(),
          description: planForm.description.trim(),
          validityDays: Number(planForm.validityDays) || 30,
          features: feats,
          enabled: planForm.enabled
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setActionSuccess(data.message);
        setEditPlanModalOpen(false);
        fetchAllData();
        setTimeout(() => setActionSuccess(null), 3000);
      } else {
        setActionError(data.error || 'Failed to save plan.');
      }
    } catch {
      setActionError('Network communication error while saving plan.');
    } finally {
      setPlanSaveLoading(false);
    }
  };

  const handleGrantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerForGrant) return;
    setGrantLoading(true);
    setActionError(null);
    try {
      const res = await fetch(apiUrl('/api/admin/subscriptions/grant'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          userId: selectedCustomerForGrant.userId,
          planId: grantPlanId,
          customValidityDays: Number(grantValidityDays),
          adminNote: grantAdminNote
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setActionSuccess(data.message);
        setGrantModalOpen(false);
        setSelectedCustomerForGrant(null);
        setGrantAdminNote('');
        fetchAllData();
        setTimeout(() => setActionSuccess(null), 3000);
      } else {
        setActionError(data.error || 'Failed to grant plan.');
      }
    } catch {
      setActionError('Network error while granting plan.');
    } finally {
      setGrantLoading(false);
    }
  };

  const handleRevokeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerForRevoke) return;
    setRevokeLoading(true);
    setActionError(null);
    try {
      const res = await fetch(apiUrl('/api/admin/subscriptions/revoke'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          userId: selectedCustomerForRevoke.userId,
          reason: revokeReason
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setActionSuccess(data.message);
        setRevokeModalOpen(false);
        setSelectedCustomerForRevoke(null);
        setRevokeReason('');
        fetchAllData();
        setTimeout(() => setActionSuccess(null), 3000);
      } else {
        setActionError(data.error || 'Failed to revoke plan.');
      }
    } catch {
      setActionError('Network error while revoking plan.');
    } finally {
      setRevokeLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060912] text-slate-100 font-sans p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex items-center justify-between pb-6 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded border border-emerald-800">
                Staff Administrator Console
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white font-display mt-1">
              Naadferry Music Distribution Technical & Review Desk
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="px-4 py-2 bg-slate-900 border border-slate-800 text-xs text-slate-300 rounded-lg hover:text-white"
            >
              Artist Portal
            </button>
            <button
              onClick={() => navigate('/')}
              className="px-4 py-2 bg-slate-900 border border-slate-800 text-xs text-slate-300 rounded-lg hover:text-white"
            >
              Public Site
            </button>
          </div>
        </div>

        {/* Overview Metrics */}
        {overview && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <span className="text-xs text-slate-400">Total Registered Users</span>
              <div className="text-2xl font-bold font-mono text-white mt-1">{overview.registeredUsers}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <span className="text-xs text-slate-400">Awaiting Technical Review</span>
              <div className="text-2xl font-bold font-mono text-amber-400 mt-1">{overview.releasesAwaitingReview}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <span className="text-xs text-slate-400">Approved Releases</span>
              <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">{overview.approvedReleases}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <span className="text-xs text-slate-400">Verified Payment Total</span>
              <div className="text-2xl font-bold font-mono text-blue-400 mt-1">₹{overview.verifiedPaymentTotals}</div>
            </div>
          </div>
        )}

        {/* Releases Queue & Approval Desk */}
        <AdminReleaseManagement
          releases={allReleases}
          token={token}
          currentUserId={user?.id}
          onReleaseUpdated={updated => {
            setAllReleases(prev => prev.map(r => (r.id === updated.id ? updated : r)));
            fetchAllData();
          }}
          onRefresh={fetchAllData}
        />

        {/* User Management List */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <h2 className="text-base font-bold text-white font-display">Registered User Accounts</h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                <th className="pb-3">Name</th>
                <th className="pb-3">Email</th>
                <th className="pb-3">Country</th>
                <th className="pb-3">Role</th>
                <th className="pb-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {customers.map((u: any) => (
                <tr key={u.id}>
                  <td className="py-3 font-semibold text-white">{u.fullName}</td>
                  <td className="py-3 font-mono text-slate-400">{u.email}</td>
                  <td className="py-3">{u.country}</td>
                  <td className="py-3 font-mono text-blue-400">{u.role}</td>
                  <td className="py-3 text-emerald-400">{u.isActive ? 'Active' : 'Pending OTP'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Razorpay Payments & Subscriptions Ledger */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono uppercase bg-blue-950 text-blue-400 px-2 py-0.5 rounded border border-blue-800">
                  Razorpay Payment Records
                </span>
                <span className="text-xs font-mono text-slate-400">
                  {payments.length} Transactions Recorded
                </span>
              </div>
              <h2 className="text-base font-bold text-white font-display mt-1">
                Payments & Subscriptions Ledger
              </h2>
            </div>

            {paymentMetrics && (
              <div className="flex items-center gap-4 text-xs font-mono">
                <div className="text-right">
                  <div className="text-slate-400 text-[10px]">VERIFIED REVENUE</div>
                  <div className="text-emerald-400 font-bold text-base tabular-nums">
                    ₹{paymentMetrics.totalRevenue}
                  </div>
                </div>
                <div className="text-right border-l border-slate-800 pl-4">
                  <div className="text-slate-400 text-[10px]">PAID / FAILED</div>
                  <div className="text-white">
                    <span className="text-emerald-400 font-bold">{paymentMetrics.paidCount}</span> /{' '}
                    <span className="text-rose-400">{paymentMetrics.failedCount}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Search and Filters */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800 text-xs">
              {(['all', 'paid', 'failed', 'created'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setPaymentFilter(filter)}
                  className={`px-3 py-1.5 rounded-lg capitalize font-medium transition-all ${
                    paymentFilter === filter
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={paymentSearch}
              onChange={(e) => setPaymentSearch(e.target.value)}
              placeholder="Search by Order ID, Payment ID, or Email..."
              className="px-3.5 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 max-w-xs font-mono"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                  <th className="pb-3">Order ID</th>
                  <th className="pb-3">Payment ID</th>
                  <th className="pb-3">Customer</th>
                  <th className="pb-3">Plan / Product</th>
                  <th className="pb-3">Amount</th>
                  <th className="pb-3">Gateway Mode</th>
                  <th className="pb-3">Payment Status</th>
                  <th className="pb-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {payments
                  .filter((p) => {
                    if (paymentFilter !== 'all' && p.status !== paymentFilter) return false;
                    if (paymentSearch) {
                      const q = paymentSearch.toLowerCase();
                      return (
                        p.orderId?.toLowerCase().includes(q) ||
                        p.paymentId?.toLowerCase().includes(q) ||
                        p.userEmail?.toLowerCase().includes(q) ||
                        p.planName?.toLowerCase().includes(q)
                      );
                    }
                    return true;
                  })
                  .map((p) => (
                    <tr key={p.orderId}>
                      <td className="py-3 font-mono text-[11px] text-blue-400">{p.orderId}</td>
                      <td className="py-3 font-mono text-[11px] text-slate-300">
                        {p.paymentId || '—'}
                      </td>
                      <td className="py-3">
                        <div className="font-semibold text-white">{p.userName || 'Artist'}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{p.userEmail}</div>
                      </td>
                      <td className="py-3">
                        <span className="font-semibold text-white">{p.planName}</span>
                        <div className="text-[10px] text-slate-400 uppercase font-mono">
                          {p.planType}
                        </div>
                      </td>
                      <td className="py-3 font-mono text-white font-bold tabular-nums">
                        ₹{p.amount}.00
                      </td>
                      <td className="py-3 font-mono text-[11px]">
                        <span className={`px-2 py-0.5 rounded text-[10px] ${
                          p.isTestMode ? 'bg-amber-950 text-amber-400' : 'bg-emerald-950 text-emerald-400'
                        }`}>
                          {p.isTestMode ? 'Test Sandbox' : 'Live Gateway'}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          p.status === 'paid' ? 'bg-emerald-950 text-emerald-400' :
                          p.status === 'failed' ? 'bg-rose-950 text-rose-400' :
                          p.status === 'cancelled' ? 'bg-slate-800 text-slate-400' :
                          'bg-amber-950 text-amber-400'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 font-mono text-[11px] text-slate-400">
                        {new Date(p.createdAt).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
