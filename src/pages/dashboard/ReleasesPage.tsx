import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import {
  Release,
  ReleaseArtistEntry,
  ReleaseStatus,
  ReleaseTrack,
  UploadEligibilityReport
} from '../../types';
import { apiUrl } from '../../utils/api';
import { ReleaseAiTracker } from '../../components/dashboard/ReleaseAiTracker';
import {
  inspectAudioFile,
  inspectImageFile,
  formatFileSize,
  AudioInspectionResult,
  ArtworkInspectionResult
} from '../../utils/audioInspector';
import {
  Disc3,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  ArrowRight,
  ArrowLeft,
  Upload,
  FileAudio,
  Image as ImageIcon,
  ShieldCheck,
  Calendar,
  Trash2,
  RefreshCw,
  Check,
  AlertCircle,
  Save,
  Music,
  User as UserIcon,
  Globe,
  ClipboardCheck,
  Send,
  Edit3,
  Sparkles,
  ExternalLink,
  ChevronUp,
  ChevronDown,
  Radio,
  Download
} from 'lucide-react';

const GENRE_SUBGENRES: Record<string, string[]> = {
  Pop: ['Indie Pop', 'Synth-Pop', 'Electro Pop', 'Dance Pop', 'Desi Pop', 'Acoustic Pop'],
  'Hip-Hop / Rap': ['Desi Hip-Hop', 'Trap', 'Boom Bap', 'Melodic Rap', 'Lo-Fi Hip-Hop', 'Conscious Rap'],
  'Electronic / Dance': ['House', 'Deep House', 'Tech House', 'EDM', 'Melodic Techno', 'Drum & Bass', 'Future Bass'],
  'R&B / Soul': ['Contemporary R&B', 'Neo-Soul', 'Alternative R&B', 'Soul', 'Quiet Storm'],
  'Indie / Alternative': ['Indie Rock', 'Indie Folk', 'Dream Pop', 'Bedroom Pop', 'Shoegaze'],
  Rock: ['Alternative Rock', 'Hard Rock', 'Acoustic Rock', 'Soft Rock', 'Progressive Rock'],
  'Bollywood / Indian Film': ['Romantic', 'Sad / Soulful', 'Dance / Party', 'Sufi Fusion', 'Retro'],
  Punjabi: ['Punjabi Pop', 'Punjabi Hip-Hop', 'Bhangra', 'Folk Fusion'],
  'Devotional / Spiritual': ['Bhajan', 'Kirtan', 'Mantra', 'Sufi', 'Gospel', 'Meditation'],
  'Classical / Instrumental': ['Hindustani Classical', 'Carnatic Classical', 'Fusion Instrumental', 'Ambient', 'Piano'],
  'Folk / Regional': ['Rajasthani Folk', 'Bhojpuri', 'Haryanvi', 'Marathi', 'Tamil', 'Telugu', 'Bengali'],
  'Lo-Fi / Chill': ['Chillhop', 'Study Beats', 'Ambient Lo-Fi', 'Slowed & Reverb']
};

const TRACK_VERSIONS = [
  'Original Mix',
  'Radio Edit',
  'Acoustic Version',
  'Instrumental',
  'Remix',
  'Extended Mix',
  'Unplugged',
  'Live Version',
  'Slowed & Reverb',
  'Clean Edit'
];

const LANGUAGES = [
  'Hindi',
  'English',
  'Punjabi',
  'Tamil',
  'Telugu',
  'Marathi',
  'Bengali',
  'Gujarati',
  'Kannada',
  'Malayalam',
  'Bhojpuri',
  'Rajasthani',
  'Urdu',
  'Sanskrit',
  'Instrumental (No Lyrics)',
  'Other'
];

const TIME_ZONES = [
  'Listener Local Time',
  'UTC (Coordinated Universal Time)',
  'Asia/Kolkata (IST, UTC+05:30)',
  'America/New_York (EST/EDT)',
  'America/Los_Angeles (PST/PDT)',
  'Europe/London (GMT/BST)',
  'Asia/Dubai (GST, UTC+04:00)'
];

export const DISTRIBUTION_PLATFORMS = [
  { id: 'Spotify', name: 'Spotify', category: 'Global Streaming', essential: true },
  { id: 'Apple Music', name: 'Apple Music', category: 'Global Streaming', essential: true },
  { id: 'YouTube Music', name: 'YouTube Music', category: 'Video & Streaming', essential: true },
  { id: 'Amazon Music', name: 'Amazon Music', category: 'Global Streaming', essential: true },
  { id: 'Deezer', name: 'Deezer', category: 'Global Streaming', essential: true },
  { id: 'JioSaavn', name: 'JioSaavn', category: 'India & South Asia', essential: false },
  { id: 'Wynk Music', name: 'Wynk Music', category: 'India & South Asia', essential: false },
  { id: 'Gaana', name: 'Gaana', category: 'India & South Asia', essential: false },
  { id: 'Tidal', name: 'Tidal', category: 'Hi-Res Lossless', essential: false },
  { id: 'Instagram / Meta', name: 'Instagram & Facebook Audio', category: 'Social & Short Video', essential: false }
];

const STEPS = [
  { num: 1, title: 'Metadata', subtitle: 'Artwork, credits & genre', icon: Disc3 },
  { num: 2, title: 'Artist Info', subtitle: 'Profiles, bios & links', icon: UserIcon },
  { num: 3, title: 'Audio & Sound', subtitle: 'Masters & tracklist', icon: Music },
  { num: 4, title: 'Release & DSPs', subtitle: 'Dates & platforms', icon: Globe },
  { num: 5, title: 'Final Review', subtitle: 'Checklist & summary', icon: ClipboardCheck },
  { num: 6, title: 'Submit', subtitle: 'Send for review', icon: Send }
];

export function normalizeDisplayStatus(status: string): ReleaseStatus {
  if (status === 'Submitted') return 'Under Review';
  if (status === 'Action Required') return 'Changes Requested';
  if (status === 'Live' || status === 'Delivered') return 'Distributed';
  return (status as ReleaseStatus) || 'Draft';
}

export function getStatusBadgeStyle(status: string): { label: string; className: string } {
  const s = normalizeDisplayStatus(status);
  switch (s) {
    case 'Approved':
      return { label: 'Approved', className: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' };
    case 'Distributed':
      return { label: 'Distributed', className: 'bg-lime-500/15 text-lime-300 border border-lime-500/30' };
    case 'Under Review':
      return { label: 'Under Review', className: 'bg-amber-500/15 text-amber-300 border border-amber-500/30' };
    case 'Changes Requested':
      return { label: 'Changes Requested', className: 'bg-orange-500/15 text-orange-300 border border-orange-500/30' };
    case 'Rejected':
      return { label: 'Rejected', className: 'bg-rose-500/15 text-rose-300 border border-rose-500/30' };
    default:
      return { label: s || 'Draft', className: 'bg-slate-800 text-slate-300 border border-slate-700' };
  }
}

interface TrackFormState extends ReleaseTrack {
  localId: string;
  uploading?: boolean;
  uploadProgress?: number;
  uploadError?: string | null;
  inspection?: AudioInspectionResult | null;
}

const createEmptyTrack = (trackNumber: number, primaryArtist: string, language: string): TrackFormState => ({
  localId: `trk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  trackNumber,
  title: '',
  version: 'Original Mix',
  isrc: '',
  primaryArtist: primaryArtist || '',
  featuredArtists: '',
  composer: '',
  lyricist: '',
  producer: '',
  language: language || 'Hindi',
  duration: '',
  audioFileName: '',
  audioFileUrl: '',
  explicit: false,
  uploading: false,
  uploadProgress: 0,
  uploadError: null,
  inspection: null
});

const createArtistEntry = (role: string, name = ''): ReleaseArtistEntry => ({
  id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  role,
  name,
  spotifyProfile: '',
  appleMusicProfile: '',
  biography: '',
  imageUrl: '',
  socialLinks: {
    instagram: '',
    youtube: '',
    twitter: '',
    website: ''
  }
});

export const ReleasesPage: React.FC = () => {
  const { path, navigate, queryParam } = useRouter();
  const { token, user } = useAuth();

  const editMatch = path.match(/^\/dashboard\/releases\/edit\/([^/]+)$/);
  const detailMatch = path.match(/^\/dashboard\/releases\/([^/]+)$/);
  const isNewRoute = path === '/dashboard/releases/new' || Boolean(editMatch);
  const editReleaseId = editMatch?.[1] || queryParam('draftId') || null;
  const selectedReleaseId = !isNewRoute && detailMatch && detailMatch[1] !== 'new' ? detailMatch[1] : null;

  // Catalog State
  const [releases, setReleases] = useState<Release[]>([]);
  const [loading, setLoading] = useState(true);
  const [eligibility, setEligibility] = useState<UploadEligibilityReport | null>(null);
  const [dataUnavailable, setDataUnavailable] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [deletingDraftId, setDeletingDraftId] = useState<string | null>(null);

  // Wizard Navigation & Submission State
  const [step, setStep] = useState<number>(1);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [loadedDraftId, setLoadedDraftId] = useState<string | null>(null);
  const [clientSubmissionToken, setClientSubmissionToken] = useState<string>(
    () => `subtok_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  );
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftStatusMsg, setDraftStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRelease, setSubmittedRelease] = useState<Release | null>(null);
  const submitLockRef = useRef(false);

  // Step 1 – Metadata State
  const artworkFileInputRef = useRef<HTMLInputElement>(null);
  const [artworkUrl, setArtworkUrl] = useState<string>('');
  const [artworkAnalysis, setArtworkAnalysis] = useState<ArtworkInspectionResult | null>(null);
  const [artworkUploading, setArtworkUploading] = useState(false);
  const [artworkUploadProgress, setArtworkUploadProgress] = useState(0);
  const [artworkError, setArtworkError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [version, setVersion] = useState('');
  const [aiContentDeclaration, setAiContentDeclaration] = useState<'No AI' | 'Partially AI' | 'Entirely AI'>('No AI');
  const [primaryArtistsInput, setPrimaryArtistsInput] = useState(user?.fullName || '');
  const [featuringArtistsInput, setFeaturingArtistsInput] = useState('');
  const [isVariousArtists, setIsVariousArtists] = useState(false);
  const [primaryGenre, setPrimaryGenre] = useState('Pop');
  const [secondaryGenre, setSecondaryGenre] = useState('Indie Pop');
  const [labelName, setLabelName] = useState('Independent / Self-Released');
  const [releaseType, setReleaseType] = useState<'Single' | 'EP' | 'Album'>('Single');
  const [language, setLanguage] = useState('Hindi');
  const defaultFutureDate = useMemo(() => new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0], []);
  const [releaseDate, setReleaseDate] = useState(defaultFutureDate);
  const [productionYear, setProductionYear] = useState<number>(new Date().getFullYear());
  const [pLine, setPLine] = useState(`℗ ${new Date().getFullYear()} ${user?.fullName || 'Artist'}`);
  const [cLine, setCLine] = useState(`© ${new Date().getFullYear()} Independent / Self-Released`);
  const [catalogNumber, setCatalogNumber] = useState('');
  const [upcCode, setUpcCode] = useState('');

  // Step 2 – Artist Information State
  const [artistEntries, setArtistEntries] = useState<ReleaseArtistEntry[]>(() => [
    createArtistEntry('Primary Artist', user?.fullName || '')
  ]);
  const [uploadingArtistIdx, setUploadingArtistIdx] = useState<number | null>(null);
  const [artistUploadError, setArtistUploadError] = useState<string | null>(null);

  // Step 3 – Audio & Sound (Multi-Track)
  const [tracks, setTracks] = useState<TrackFormState[]>(() => [
    createEmptyTrack(1, user?.fullName || '', 'Hindi')
  ]);

  // Step 4 – Release Date & Distribution
  const [originalReleaseDate, setOriginalReleaseDate] = useState(defaultFutureDate);
  const [digitalReleaseDate, setDigitalReleaseDate] = useState(defaultFutureDate);
  const [preOrderDate, setPreOrderDate] = useState('');
  const [timeZone, setTimeZone] = useState('Listener Local Time');
  const [territories, setTerritories] = useState('Worldwide');
  const [distributionPlatforms, setDistributionPlatforms] = useState<string[]>([
    'Spotify',
    'Apple Music',
    'YouTube Music',
    'Amazon Music',
    'Deezer'
  ]);

  // Step 6 – Final Rights Confirmation
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [originalityConfirmed, setOriginalityConfirmed] = useState(false);
  const [usesSamples, setUsesSamples] = useState(false);
  const [sampleLicenseConfirmed, setSampleLicenseConfirmed] = useState(false);
  const [isRemix, setIsRemix] = useState(false);
  const [remixPermissionConfirmed, setRemixPermissionConfirmed] = useState(false);
  const [isCoverSong, setIsCoverSong] = useState(false);
  const [coverLicenseConfirmed, setCoverLicenseConfirmed] = useState(false);

  // Fetch catalog & eligibility
  const fetchReleasesAndEligibility = async () => {
    if (!token) return;
    setLoading(true);
    setDataUnavailable(false);
    try {
      const res = await fetch(apiUrl('/api/dashboard/data'), {
        headers: { Authorization: `Bearer ${token}` }
      });
      const d = await res.json().catch(() => ({}));
      if (res.status === 503 || d.dataUnavailable) {
        setDataUnavailable(true);
        return;
      }
      if (res.ok) {
        const dash = d.dashboard || d;
        setReleases(Array.isArray(dash.releases) ? dash.releases : Array.isArray(d.releases) ? d.releases : []);
        setEligibility(d.eligibility || d.uploadEligibility || null);
      }
    } catch {
      setDataUnavailable(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReleasesAndEligibility();
  }, [token]);

  // Reset form cleanly when starting fresh /dashboard/releases/new without editReleaseId
  const resetWizardState = () => {
    setStep(1);
    setDraftId(null);
    setLoadedDraftId(null);
    setSubmittedRelease(null);
    setSubmitError(null);
    setDraftStatusMsg(null);
    setClientSubmissionToken(`subtok_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
    setArtworkUrl('');
    setArtworkAnalysis(null);
    setArtworkError(null);
    setTitle('');
    setVersion('');
    setAiContentDeclaration('No AI');
    setPrimaryArtistsInput(user?.fullName || '');
    setFeaturingArtistsInput('');
    setIsVariousArtists(false);
    setPrimaryGenre('Pop');
    setSecondaryGenre('Indie Pop');
    setLabelName('Independent / Self-Released');
    setReleaseType('Single');
    setLanguage('Hindi');
    setReleaseDate(defaultFutureDate);
    setProductionYear(new Date().getFullYear());
    setPLine(`℗ ${new Date().getFullYear()} ${user?.fullName || 'Artist'}`);
    setCLine(`© ${new Date().getFullYear()} Independent / Self-Released`);
    setCatalogNumber('');
    setUpcCode('');
    setArtistEntries([createArtistEntry('Primary Artist', user?.fullName || '')]);
    setTracks([createEmptyTrack(1, user?.fullName || '', 'Hindi')]);
    setOriginalReleaseDate(defaultFutureDate);
    setDigitalReleaseDate(defaultFutureDate);
    setPreOrderDate('');
    setTimeZone('Listener Local Time');
    setTerritories('Worldwide');
    setDistributionPlatforms(['Spotify', 'Apple Music', 'YouTube Music', 'Amazon Music', 'Deezer']);
    setRightsConfirmed(false);
    setOriginalityConfirmed(false);
    setUsesSamples(false);
    setSampleLicenseConfirmed(false);
    setIsRemix(false);
    setRemixPermissionConfirmed(false);
    setIsCoverSong(false);
    setCoverLicenseConfirmed(false);
  };

  // Load existing Draft or Changes Requested release into Wizard when editReleaseId is present
  useEffect(() => {
    if (!isNewRoute) return;
    if (!editReleaseId) {
      if (loadedDraftId !== null) {
        resetWizardState();
      }
      return;
    }
    if (loadedDraftId === editReleaseId) return;

    const localMatch = releases.find(r => r.id === editReleaseId);
    const hydrateFromRelease = (rel: Release) => {
      setDraftId(rel.id);
      setLoadedDraftId(rel.id);
      setSubmittedRelease(null);
      setSubmitError(null);
      setArtworkUrl(rel.artworkUrl || rel.coverUrl || '');
      setTitle(rel.title === 'Untitled Draft' ? '' : rel.title || '');
      setVersion(rel.version || '');
      setAiContentDeclaration(rel.aiContentDeclaration || 'No AI');
      setPrimaryArtistsInput(rel.artist || '');
      setFeaturingArtistsInput(rel.featuredArtists || '');
      setIsVariousArtists(Boolean(rel.isVariousArtists));
      setPrimaryGenre(rel.primaryGenre || 'Pop');
      setSecondaryGenre(rel.secondaryGenre || '');
      setLabelName(rel.label || 'Independent / Self-Released');
      setReleaseType(rel.type || 'Single');
      setLanguage(rel.language || 'Hindi');
      const rDate = rel.digitalReleaseDate || rel.releaseDate || defaultFutureDate;
      setReleaseDate(rDate);
      setOriginalReleaseDate(rel.originalReleaseDate || rDate);
      setDigitalReleaseDate(rel.digitalReleaseDate || rDate);
      setPreOrderDate(rel.preOrderDate || '');
      setTimeZone(rel.timeZone || 'Listener Local Time');
      setTerritories(rel.territories || 'Worldwide');
      setDistributionPlatforms(
        Array.isArray(rel.distributionPlatforms) && rel.distributionPlatforms.length > 0
          ? rel.distributionPlatforms
          : ['Spotify', 'Apple Music', 'YouTube Music', 'Amazon Music', 'Deezer']
      );
      const yr = rel.productionYear || rel.copyrightYear || new Date().getFullYear();
      setProductionYear(yr);
      setPLine(rel.pLine || (rel.recordingOwner ? `℗ ${yr} ${rel.recordingOwner}` : ''));
      setCLine(rel.cLine || (rel.copyrightOwner ? `© ${yr} ${rel.copyrightOwner}` : ''));
      setCatalogNumber(rel.catalogNumber || '');
      setUpcCode(rel.upc || '');

      const primaryEntries = rel.artistDetails?.primaryArtists || [];
      const featuredEntries = rel.artistDetails?.featuredArtists || [];
      const combinedEntries = [...primaryEntries, ...featuredEntries];
      setArtistEntries(
        combinedEntries.length > 0
          ? combinedEntries
          : [createArtistEntry('Primary Artist', rel.artist || user?.fullName || '')]
      );

      if (Array.isArray(rel.tracks) && rel.tracks.length > 0) {
        setTracks(
          rel.tracks.map((tr, i) => ({
            ...tr,
            localId: `trk-${rel.id}-${i}`,
            version: tr.version || 'Original Mix',
            language: tr.language || rel.language || 'Hindi',
            uploading: false,
            uploadProgress: tr.audioFileUrl ? 100 : 0,
            uploadError: null,
            inspection: null
          }))
        );
      } else {
        setTracks([createEmptyTrack(1, rel.artist || '', rel.language || 'Hindi')]);
      }
      setRightsConfirmed(Boolean(rel.rightsConfirmed));
      setOriginalityConfirmed(Boolean(rel.rightsConfirmed));
      setUsesSamples(Boolean(rel.rightsDeclarations?.usesSamples));
      setSampleLicenseConfirmed(Boolean(rel.rightsDeclarations?.sampleLicenseConfirmed));
      setIsRemix(Boolean(rel.rightsDeclarations?.isRemix));
      setRemixPermissionConfirmed(Boolean(rel.rightsDeclarations?.remixPermissionConfirmed));
      setIsCoverSong(Boolean(rel.rightsDeclarations?.isCoverSong));
      setCoverLicenseConfirmed(Boolean(rel.rightsDeclarations?.coverLicenseConfirmed));
    };

    if (localMatch) {
      hydrateFromRelease(localMatch);
    } else if (token) {
      fetch(apiUrl(`/api/dashboard/releases/${editReleaseId}`), {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(r => r.json())
        .then(d => {
          if (d.release) hydrateFromRelease(d.release);
        })
        .catch(() => {});
    }
  }, [isNewRoute, editReleaseId, releases, loadedDraftId, token]);

  // Keep primary genre & subgenre consistent
  const availableSubgenres = GENRE_SUBGENRES[primaryGenre] || ['General'];
  useEffect(() => {
    if (availableSubgenres.length > 0 && !availableSubgenres.includes(secondaryGenre)) {
      setSecondaryGenre(availableSubgenres[0]);
    }
  }, [primaryGenre]);

  // Checklist & Completion Calculation (Live across Steps 1–6)
  const checklistItems = useMemo(() => {
    const artworkDone = Boolean(artworkUrl.trim());
    const titleDone = Boolean(title.trim());
    const artistDone =
      Boolean(primaryArtistsInput.trim()) &&
      artistEntries.some(a => Boolean(a.name.trim()));
    const genreDone = Boolean(primaryGenre.trim());
    const audioFilesDone =
      tracks.length > 0 && tracks.every(t => Boolean(t.audioFileUrl && t.audioFileUrl.trim()));
    const trackInfoDone =
      tracks.length > 0 &&
      tracks.every(
        t =>
          Boolean(t.title.trim()) &&
          Boolean(t.primaryArtist.trim() || primaryArtistsInput.trim()) &&
          Boolean(t.composer.trim()) &&
          Boolean(t.lyricist.trim())
      );
    const copyrightDone = Boolean(pLine.trim()) && Boolean(cLine.trim()) && Number(productionYear) >= 1900;
    const releaseDateDone = Boolean((digitalReleaseDate || releaseDate).trim());
    const platformsDone = distributionPlatforms.length > 0;
    const allCompleted =
      artworkDone &&
      titleDone &&
      artistDone &&
      genreDone &&
      audioFilesDone &&
      trackInfoDone &&
      copyrightDone &&
      releaseDateDone &&
      platformsDone;

    return [
      { key: 'artwork', label: 'Cover Artwork Uploaded', ok: artworkDone, fixStep: 1 },
      { key: 'title', label: 'Release Title Completed', ok: titleDone, fixStep: 1 },
      { key: 'artist', label: 'Artist Information Completed', ok: artistDone, fixStep: 2 },
      { key: 'genre', label: 'Genre Selected', ok: genreDone, fixStep: 1 },
      { key: 'audio', label: 'Audio Files Uploaded', ok: audioFilesDone, fixStep: 3 },
      { key: 'tracks', label: 'Track Information Completed', ok: trackInfoDone, fixStep: 3 },
      { key: 'copyright', label: 'Copyright Information Completed', ok: copyrightDone, fixStep: 1 },
      { key: 'date', label: 'Release Date Selected', ok: releaseDateDone, fixStep: 4 },
      { key: 'platforms', label: 'Distribution Platforms Selected', ok: platformsDone, fixStep: 4 },
      { key: 'all', label: 'All Required Fields Completed', ok: allCompleted, fixStep: 5 }
    ];
  }, [
    artworkUrl,
    title,
    primaryArtistsInput,
    artistEntries,
    primaryGenre,
    tracks,
    pLine,
    cLine,
    productionYear,
    digitalReleaseDate,
    releaseDate,
    distributionPlatforms
  ]);

  const completionPercent = useMemo(() => {
    const coreChecks = checklistItems.slice(0, 9);
    const passed = coreChecks.filter(c => c.ok).length;
    return Math.round((passed / coreChecks.length) * 100);
  }, [checklistItems]);

  const allChecklistReady = checklistItems.every(c => c.ok);

  const isProfileApproved = useMemo(() => {
    if (!eligibility) return true;
    const rawProfileStatus = String(eligibility.profileStatus || '');
    return (
      rawProfileStatus === 'Approved' ||
      rawProfileStatus === 'Fully Approved' ||
      rawProfileStatus === 'APPROVED' ||
      eligibility.accessState === 'APPROVED'
    );
  }, [eligibility]);

  const maxTracksAllowed = eligibility?.maxTracksPerRelease ?? null;
  const isSingleSongOnlyPlan = Boolean(
    maxTracksAllowed === 1 ||
      (Array.isArray(eligibility?.allowedReleaseTypes) &&
        eligibility.allowedReleaseTypes.length === 1 &&
        eligibility.allowedReleaseTypes[0] === 'Single')
  );
  const isOneTimeUsed = Boolean(
    eligibility?.oneTimeUsed ||
      eligibility?.code === 'RELEASE_LIMIT_REACHED' ||
      eligibility?.releaseLimitLabel === '1/1 Release Used'
  );
  const needsPlanUpgrade = Boolean(isOneTimeUsed || eligibility?.upgradeRequired);
  const eligibilityMessage = eligibility?.blockingMessage || eligibility?.reason || '';
  const allowanceBadgeLabel =
    eligibility?.releaseLimitLabel ||
    (eligibility?.isUnlimited
      ? 'Unlimited Releases'
      : eligibility?.isOneTimePlan
        ? isOneTimeUsed
          ? '1/1 Release Used'
          : '1 Release Allowed'
        : eligibility?.releasesLimit === null
          ? 'Unlimited Releases'
          : eligibility?.releasesLimit === 1
            ? (eligibility?.releasesUsedInCycle ?? 0) >= 1
              ? '1/1 Release Used'
              : '1 Release Allowed'
            : typeof eligibility?.releasesLimit === 'number'
              ? `${eligibility.releasesUsedInCycle ?? 0}/${eligibility.releasesLimit} Releases Used`
              : eligibility?.planActive
                ? 'Active Plan'
                : 'No Active Plan');

  useEffect(() => {
    if (isSingleSongOnlyPlan && releaseType !== 'Single') {
      setReleaseType('Single');
    }
  }, [isSingleSongOnlyPlan, releaseType]);

  // Sync primary artist convenience helper when moving Step 1 -> Step 2 / Step 3
  const syncArtistToDependentSteps = () => {
    const cleanPrimary = primaryArtistsInput.trim();
    if (cleanPrimary) {
      setArtistEntries(prev => {
        if (prev.length === 0) return [createArtistEntry('Primary Artist', cleanPrimary)];
        if (!prev[0].name.trim()) {
          return [{ ...prev[0], name: cleanPrimary }, ...prev.slice(1)];
        }
        return prev;
      });
      setTracks(prev =>
        prev.map(t => ({
          ...t,
          primaryArtist: t.primaryArtist.trim() ? t.primaryArtist : cleanPrimary
        }))
      );
    }
    if (featuringArtistsInput.trim()) {
      setArtistEntries(prev => {
        const hasFeatured = prev.some(a => a.role === 'Featured Artist' && a.name.trim());
        if (!hasFeatured) {
          return [...prev, createArtistEntry('Featured Artist', featuringArtistsInput.trim())];
        }
        return prev;
      });
    }
  };

  // Artwork Upload Handler
  const handleArtworkSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setArtworkError(null);
    setArtworkUploading(true);
    setArtworkUploadProgress(15);

    try {
      const inspection = await inspectImageFile(file);
      setArtworkAnalysis(inspection);

      if (!inspection.isSquare || inspection.width < 1000) {
        setArtworkError(
          `Image (${inspection.width}×${inspection.height}px) must be a square 1:1 cover (3000×3000px recommended, minimum 1000×1000px).`
        );
        setArtworkUploading(false);
        return;
      }

      const formData = new FormData();
      formData.append('artworkFile', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', apiUrl('/api/dashboard/upload/artwork'), true);
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      xhr.upload.onprogress = evt => {
        if (evt.lengthComputable) {
          setArtworkUploadProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      };

      xhr.onload = () => {
        setArtworkUploading(false);
        try {
          const resData = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300 && resData.fileUrl) {
            setArtworkUrl(resData.fileUrl);
            setArtworkUploadProgress(100);
          } else {
            setArtworkError(resData.error || 'Artwork upload failed.');
          }
        } catch {
          setArtworkError('Invalid server response while uploading artwork.');
        }
      };
      xhr.onerror = () => {
        setArtworkUploading(false);
        setArtworkError('Network failure while uploading cover artwork.');
      };
      xhr.send(formData);
    } catch (err: any) {
      setArtworkError(err?.message || 'Unable to read selected image file.');
      setArtworkUploading(false);
    }
  };

  // Artist Image Upload Handler
  const handleArtistImageUpload = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setArtistUploadError(null);
    setUploadingArtistIdx(idx);

    try {
      const formData = new FormData();
      formData.append('artistImage', file);
      const res = await fetch(apiUrl('/api/dashboard/upload/artist-image'), {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.fileUrl) {
        setArtistEntries(prev =>
          prev.map((entry, i) => (i === idx ? { ...entry, imageUrl: data.fileUrl } : entry))
        );
      } else {
        setArtistUploadError(data.error || 'Failed to upload artist photo.');
      }
    } catch (err: any) {
      setArtistUploadError(err?.message || 'Network failure uploading artist photo.');
    } finally {
      setUploadingArtistIdx(null);
    }
  };

  // Track Audio Upload Handler (WAV / FLAC / MP3)
  const handleTrackAudioUpload = async (trackIndex: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['wav', 'flac', 'mp3'].includes(ext)) {
      setTracks(prev =>
        prev.map((t, i) =>
          i === trackIndex
            ? { ...t, uploadError: 'Only WAV, FLAC, and MP3 master files are supported.' }
            : t
        )
      );
      return;
    }

    setTracks(prev =>
      prev.map((t, i) =>
        i === trackIndex ? { ...t, uploading: true, uploadProgress: 10, uploadError: null } : t
      )
    );

    try {
      const inspection = await inspectAudioFile(file);

      // For large masters (> 20MB), attempt opaque chunked streaming upload first (falls back transparently)
      if (file.size > 20 * 1024 * 1024) {
        try {
          const initRes = await fetch(apiUrl('/api/dashboard/upload/audio/init'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: JSON.stringify({
              fileName: file.name,
              mimeType: file.type || 'audio/wav',
              sizeBytes: file.size,
              releaseId: draftId || undefined
            })
          });
          const initData = await initRes.json().catch(() => ({}));
          if (initRes.ok && initData.success && initData.uploadSessionId && !initData.useStandardUpload) {
            const chunkSize = Number(initData.chunkSize) || 8 * 1024 * 1024;
            let offset = 0;
            while (offset < file.size) {
              const end = Math.min(offset + chunkSize, file.size);
              const chunk = file.slice(offset, end);
              const chunkRes = await fetch(apiUrl(`/api/dashboard/upload/audio/chunk/${initData.uploadSessionId}`), {
                method: 'PUT',
                headers: {
                  'Content-Type': file.type || 'audio/wav',
                  'Content-Range': `bytes ${offset}-${end - 1}/${file.size}`,
                  ...(token ? { Authorization: `Bearer ${token}` } : {})
                },
                body: chunk
              });
              if (!chunkRes.ok) {
                throw new Error('Chunked upload interrupted. Please try again.');
              }
              offset = end;
              const pct = Math.min(95, Math.round((offset / file.size) * 95));
              setTracks(prev => prev.map((t, i) => (i === trackIndex ? { ...t, uploadProgress: pct } : t)));
            }
            const doneRes = await fetch(apiUrl(`/api/dashboard/upload/audio/complete/${initData.uploadSessionId}`), {
              method: 'POST',
              headers: token ? { Authorization: `Bearer ${token}` } : {}
            });
            const doneData = await doneRes.json().catch(() => ({}));
            if (!doneRes.ok || !doneData.fileUrl) {
              throw new Error(doneData.error || 'Upload verification failed.');
            }
            setTracks(prev =>
              prev.map((t, i) =>
                i === trackIndex
                  ? {
                      ...t,
                      uploading: false,
                      uploadProgress: 100,
                      audioFileName: doneData.fileName || file.name,
                      audioFileUrl: doneData.fileUrl,
                      audioFileSize: doneData.size || file.size,
                      duration: inspection.durationFormatted,
                      title: t.title.trim() ? t.title : file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '),
                      inspection,
                      audioQuality: {
                        format: inspection.format,
                        sampleRate: inspection.sampleRate,
                        bitDepth: inspection.bitDepth,
                        channels: inspection.channels,
                        duration: inspection.durationSeconds,
                        bitrate: inspection.bitrateKbps,
                        cbrVbr: inspection.encodingType,
                        isCompliant: inspection.isCompliant,
                        issues: inspection.warnings
                      }
                    }
                  : t
              )
            );
            return;
          }
        } catch {
          // Fall back silently to standard upload handler below
        }
      }

      const formData = new FormData();
      formData.append('audioFile', file);
      if (draftId) formData.append('releaseId', draftId);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', apiUrl('/api/dashboard/upload/audio'), true);
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      xhr.upload.onprogress = evt => {
        if (evt.lengthComputable) {
          const pct = Math.round((evt.loaded / evt.total) * 100);
          setTracks(prev => prev.map((t, i) => (i === trackIndex ? { ...t, uploadProgress: pct } : t)));
        }
      };

      xhr.onload = () => {
        try {
          const resData = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300 && resData.fileUrl) {
            setTracks(prev =>
              prev.map((t, i) =>
                i === trackIndex
                  ? {
                      ...t,
                      uploading: false,
                      uploadProgress: 100,
                      audioFileName: resData.originalName || file.name,
                      audioFileUrl: resData.fileUrl,
                      audioFileSize: resData.size || file.size,
                      duration: inspection.durationFormatted,
                      title: t.title.trim() ? t.title : file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '),
                      inspection,
                      audioQuality: {
                        format: inspection.format,
                        sampleRate: inspection.sampleRate,
                        bitDepth: inspection.bitDepth,
                        channels: inspection.channels,
                        duration: inspection.durationSeconds,
                        bitrate: inspection.bitrateKbps,
                        cbrVbr: inspection.encodingType,
                        isCompliant: inspection.isCompliant,
                        issues: inspection.warnings
                      }
                    }
                  : t
              )
            );
          } else {
            setTracks(prev =>
              prev.map((t, i) =>
                i === trackIndex
                  ? { ...t, uploading: false, uploadError: resData.error || 'Failed to upload audio.' }
                  : t
              )
            );
          }
        } catch {
          setTracks(prev =>
            prev.map((t, i) =>
              i === trackIndex ? { ...t, uploading: false, uploadError: 'Invalid response from server.' } : t
            )
          );
        }
      };

      xhr.onerror = () => {
        setTracks(prev =>
          prev.map((t, i) =>
            i === trackIndex ? { ...t, uploading: false, uploadError: 'Network error during upload.' } : t
          )
        );
      };

      xhr.send(formData);
    } catch (err: any) {
      setTracks(prev =>
        prev.map((t, i) =>
          i === trackIndex
            ? { ...t, uploading: false, uploadError: err?.message || 'Unable to inspect audio file.' }
            : t
        )
      );
    }
  };

  const buildPayload = (targetStatus: 'Draft' | 'Under Review') => {
    const primaryList = artistEntries.filter(a => a.role === 'Primary Artist');
    const featuredList = artistEntries.filter(a => a.role !== 'Primary Artist');
    return {
      draftId,
      clientSubmissionToken,
      status: targetStatus,
      title: title.trim() || 'Untitled Draft',
      version: version.trim(),
      aiContentDeclaration,
      artist: primaryArtistsInput.trim() || primaryList[0]?.name || '',
      featuredArtists: featuringArtistsInput.trim() || featuredList.map(f => f.name).filter(Boolean).join(', '),
      isVariousArtists,
      primaryGenre,
      secondaryGenre,
      label: labelName.trim() || 'Independent / Self-Released',
      type: releaseType,
      language,
      releaseDate: digitalReleaseDate || releaseDate,
      originalReleaseDate,
      digitalReleaseDate,
      preOrderDate,
      timeZone,
      distributionPlatforms,
      productionYear: Number(productionYear) || new Date().getFullYear(),
      pLine: pLine.trim(),
      cLine: cLine.trim(),
      catalogNumber: catalogNumber.trim(),
      upc: upcCode.trim(),
      artworkUrl,
      artistDetails: {
        primaryArtists: primaryList.length > 0 ? primaryList : [createArtistEntry('Primary Artist', primaryArtistsInput.trim())],
        featuredArtists: featuredList
      },
      tracks: tracks.map((t, idx) => ({
        trackNumber: idx + 1,
        title: t.title.trim() || `${title.trim() || 'Track'} ${idx + 1}`,
        version: t.version || 'Original Mix',
        isrc: t.isrc?.trim() || '',
        primaryArtist: t.primaryArtist.trim() || primaryArtistsInput.trim(),
        featuredArtists: t.featuredArtists?.trim() || '',
        composer: t.composer.trim(),
        lyricist: t.lyricist.trim(),
        producer: t.producer?.trim() || '',
        language: t.language || language,
        duration: t.duration || '03:30',
        audioFileName: t.audioFileName || '',
        audioFileUrl: t.audioFileUrl || '',
        audioFileSize: t.audioFileSize,
        audioQuality: t.audioQuality,
        explicit: Boolean(t.explicit)
      })),
      copyrightOwner: cLine.trim() || labelName.trim() || primaryArtistsInput.trim(),
      copyrightYear: Number(productionYear) || new Date().getFullYear(),
      recordingOwner: pLine.trim() || primaryArtistsInput.trim(),
      territories: territories.trim() || 'Worldwide',
      rightsConfirmed: Boolean(rightsConfirmed && originalityConfirmed),
      rightsDeclarations: {
        usesSamples,
        sampleLicenseConfirmed,
        isRemix,
        remixPermissionConfirmed,
        isCoverSong,
        coverLicenseConfirmed
      }
    };
  };

  // Persist Draft (called on Save Draft AND automatically when clicking Continue)
  const persistDraft = async (silentOnIneligible = false): Promise<boolean> => {
    if (!token) return false;
    setSavingDraft(true);
    setDraftStatusMsg(null);
    setSubmitError(null);

    try {
      const payload = buildPayload('Draft');
      const endpoint = draftId
        ? apiUrl(`/api/dashboard/releases/${draftId}`)
        : apiUrl('/api/dashboard/releases');
      const method = draftId ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.release?.id) {
        setDraftId(data.release.id);
        setLoadedDraftId(data.release.id);
        setDraftStatusMsg(`Draft saved (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`);
        fetchReleasesAndEligibility();
        return true;
      }

      if (silentOnIneligible && res.status === 403) {
        // Onboarding / subscription lock — allow user to preview wizard steps cleanly while banner explains requirement
        return true;
      }

      setSubmitError(data.error || 'Could not save draft.');
      return false;
    } catch {
      if (!silentOnIneligible) setSubmitError('Network error while saving draft.');
      return silentOnIneligible;
    } finally {
      setSavingDraft(false);
    }
  };

  const handleContinueStep = async () => {
    setSubmitError(null);
    if (step === 1) {
      syncArtistToDependentSteps();
    }
    await persistDraft(true);
    setStep(prev => Math.min(6, prev + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackStep = () => {
    setSubmitError(null);
    setStep(prev => Math.max(1, prev - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Final Step 6 Submission (duplicate submission guarded)
  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;

    setSubmitError(null);

    if (!allChecklistReady) {
      setSubmitError('Please complete every required item in Step 5 Checklist before submitting.');
      return;
    }
    if (!rightsConfirmed || !originalityConfirmed) {
      setSubmitError('Please confirm both Rights Ownership and Original / Authorized Audio declarations.');
      return;
    }
    if (usesSamples && !sampleLicenseConfirmed) {
      setSubmitError('Please confirm written sample clearance or uncheck Third-Party Samples.');
      return;
    }
    if (isRemix && !remixPermissionConfirmed) {
      setSubmitError('Please confirm remix authorization or uncheck Remix.');
      return;
    }
    if (isCoverSong && !coverLicenseConfirmed) {
      setSubmitError('Please confirm cover mechanical licensing or uncheck Cover Song.');
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);

    try {
      const payload = buildPayload('Under Review');
      const endpoint = draftId
        ? apiUrl(`/api/dashboard/releases/${draftId}`)
        : apiUrl('/api/dashboard/releases');
      const method = draftId ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.release) {
        setSubmittedRelease(data.release);
        fetchReleasesAndEligibility();
      } else {
        setSubmitError(data.error || 'Submission failed. Please verify all required fields.');
        if (data.code === 'RELEASE_LIMIT_REACHED' || data.code === 'ONE_TIME_SINGLE_TRACK_ONLY') {
          fetchReleasesAndEligibility();
        }
      }
    } catch {
      setSubmitError('Network error while submitting release. Please retry.');
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const handleDeleteDraft = async (id: string) => {
    if (!token) return;
    setDeletingDraftId(id);
    try {
      const res = await fetch(apiUrl(`/api/dashboard/releases/${id}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setReleases(prev => prev.filter(r => r.id !== id));
      }
    } finally {
      setDeletingDraftId(null);
    }
  };

  const togglePlatform = (platformId: string) => {
    setDistributionPlatforms(prev =>
      prev.includes(platformId) ? prev.filter(p => p !== platformId) : [...prev, platformId]
    );
  };

  // ==================== VIEW 1: 6-STEP MULTI-STEP DISTRIBUTION WIZARD ====================
  if (isNewRoute) {
    if (submittedRelease) {
      return (
        <DashboardLayout title="Release Submitted">
          <div className="max-w-2xl mx-auto py-8">
            <div className="p-8 rounded-2xl bg-[#090e1a] border border-lime-500/30 text-center space-y-6">
              <div className="w-16 h-16 rounded-2xl bg-lime-500/15 border border-lime-500/30 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9 text-lime-400" />
              </div>
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                  <Clock className="w-3.5 h-3.5" /> Status: {normalizeDisplayStatus(submittedRelease.status)}
                </span>
                <h1 className="text-2xl font-bold text-white font-display">
                  Release Submitted for Distribution Review
                </h1>
                <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                  Your release <strong className="text-white">{submittedRelease.title}</strong> has been saved and queued for quality assurance and metadata verification.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left p-4 rounded-xl bg-[#070b14] border border-slate-800 text-xs">
                <div>
                  <span className="text-slate-500 block">Release ID</span>
                  <span className="font-mono font-semibold text-lime-400 tabular-nums">{submittedRelease.id}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Submission Date</span>
                  <span className="font-medium text-white tabular-nums">
                    {new Date(submittedRelease.submittedAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Selected DSPs</span>
                  <span className="font-medium text-white tabular-nums">
                    {submittedRelease.distributionPlatforms?.length || distributionPlatforms.length} Platforms
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate(`/dashboard/releases/${submittedRelease.id}`)}
                  className="px-5 py-2.5 bg-lime-500 hover:bg-lime-400 text-slate-950 rounded-xl text-xs font-bold transition-colors"
                >
                  View Release Status
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetWizardState();
                    navigate('/dashboard/releases');
                  }}
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-xl text-xs font-semibold transition-colors"
                >
                  Back to Releases Catalog
                </button>
              </div>
            </div>
          </div>
        </DashboardLayout>
      );
    }

    return (
      <DashboardLayout title={draftId ? 'Edit Release Submission' : 'New Release Submission'}>
        <div className="max-w-5xl mx-auto space-y-6 pb-12">
          {/* Top Navigation & Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/dashboard/releases')}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors"
                aria-label="Back to catalog"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white font-display tracking-tight">
                  {title.trim() || (draftId ? 'Resume Draft Release' : 'Distribute New Release')}
                </h1>
                <p className="text-xs text-slate-400">
                  Step {step} of 6 · {STEPS[step - 1]?.title}
                  {draftId && <span className="ml-2 font-mono text-slate-500">({draftId})</span>}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {draftStatusMsg && (
                <span className="text-xs text-lime-400 font-medium">{draftStatusMsg}</span>
              )}
              <button
                type="button"
                onClick={() => persistDraft(false)}
                disabled={savingDraft}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingDraft ? 'Saving...' : 'Save Draft'}</span>
              </button>
            </div>
          </div>

          {/* Eligibility Lock Banner if artist profile/subscription isn't cleared yet */}
          {eligibility && !eligibility.eligible && (
            <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-700/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-amber-200 flex flex-wrap items-center gap-2">
                    <span>{isOneTimeUsed ? 'One-Time Release Limit Reached (1/1 Release Used)' : 'Account Eligibility Notice'}</span>
                    {eligibility.planName && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-200">
                        {eligibility.planName} · {allowanceBadgeLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-amber-200/80 mt-0.5">{eligibilityMessage}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigate(!isProfileApproved ? '/dashboard/profile' : '/dashboard/subscription')
                }
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl shrink-0"
              >
                {!isProfileApproved
                  ? 'Complete Profile'
                  : needsPlanUpgrade
                    ? 'Upgrade Plan'
                    : 'Activate Plan'}
              </button>
            </div>
          )}

          {/* Progress Bar + Completion % + 6 Stepper Tabs */}
          <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">Release Readiness Progress</span>
              <span className="font-mono font-bold text-lime-400 tabular-nums">{completionPercent}% Complete</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-lime-500 transition-all duration-300 rounded-full"
                style={{ width: `${completionPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
              {STEPS.map(s => {
                const Icon = s.icon;
                const active = step === s.num;
                const completed = step > s.num;
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => setStep(s.num)}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                      active
                        ? 'bg-lime-500/10 border-lime-500/60 text-white'
                        : completed
                          ? 'bg-slate-900/80 border-slate-700 text-slate-200 hover:border-slate-600'
                          : 'bg-[#070b14] border-slate-800/80 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold tabular-nums ${
                        active
                          ? 'bg-lime-500 text-slate-950'
                          : completed
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {completed ? <Check className="w-3.5 h-3.5" /> : s.num}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate flex items-center gap-1">
                        <Icon className="w-3 h-3 shrink-0 hidden xl:inline" />
                        <span>{s.title}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{s.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {submitError && (
            <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-700/60 text-rose-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
              {(needsPlanUpgrade ||
                /one-time|limit|upgrade|subscription|plan/i.test(submitError)) && (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/subscription')}
                  className="px-3.5 py-2 bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold rounded-xl shrink-0"
                >
                  Upgrade Plan
                </button>
              )}
            </div>
          )}

          {/* ================= STEP 1 – METADATA ================= */}
          {step === 1 && (
            <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-6">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-lg font-bold text-white font-display">Step 1 — Release Metadata & Cover Artwork</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Enter core release metadata, AI disclosure, copyright lines, and upload square cover artwork (3000×3000 px recommended).
                </p>
              </div>

              {/* Cover Artwork Upload */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-slate-200">
                    Cover Artwork (JPG / PNG) *
                  </label>
                  <div
                    onClick={() => artworkFileInputRef.current?.click()}
                    className="aspect-square w-full max-w-[260px] rounded-2xl bg-[#070b14] border border-dashed border-slate-700 hover:border-lime-500/70 transition-colors cursor-pointer flex flex-col items-center justify-center overflow-hidden relative group"
                  >
                    {artworkUrl ? (
                      <>
                        <img
                          src={apiUrl(artworkUrl)}
                          alt="Cover Artwork"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-xs font-semibold text-white">
                          Replace Artwork
                        </div>
                      </>
                    ) : (
                      <div className="p-5 text-center space-y-2">
                        <ImageIcon className="w-8 h-8 text-slate-500 mx-auto" />
                        <div className="text-xs font-semibold text-slate-200">Upload Cover Art</div>
                        <div className="text-[11px] text-slate-500">3000 × 3000 px JPG or PNG</div>
                      </div>
                    )}
                  </div>
                  <input
                    ref={artworkFileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    onChange={handleArtworkSelect}
                    className="hidden"
                  />
                  {artworkUploading && (
                    <div className="w-full max-w-[260px] space-y-1">
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-lime-500 transition-all" style={{ width: `${artworkUploadProgress}%` }} />
                      </div>
                      <p className="text-[11px] text-slate-400">Uploading artwork ({artworkUploadProgress}%)...</p>
                    </div>
                  )}
                  {artworkAnalysis && (
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {artworkAnalysis.width}×{artworkAnalysis.height} px · {artworkAnalysis.sizeFormatted}
                      {artworkAnalysis.isExact3000 && <span className="text-lime-400 ml-1.5">· DSP Optimal</span>}
                    </div>
                  )}
                  {artworkError && <p className="text-xs text-rose-400">{artworkError}</p>}
                </div>

                {/* Release Details Grid */}
                <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block text-slate-300 font-medium mb-1.5">Release Title *</label>
                    <input
                      type="text"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                      placeholder="e.g. Midnight Horizon"
                      className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">Format *</label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['Single', 'EP', 'Album'] as const).map(fmt => {
                        const fmtBlocked = isSingleSongOnlyPlan && fmt !== 'Single';
                        return (
                          <button
                            key={fmt}
                            type="button"
                            disabled={fmtBlocked}
                            onClick={() => {
                              if (!fmtBlocked) setReleaseType(fmt);
                            }}
                            title={
                              fmtBlocked
                                ? 'Your One-Time Plan allows 1 single song only. Upgrade to unlock EPs & Albums.'
                                : undefined
                            }
                            className={`h-10 rounded-xl border font-semibold transition-colors ${
                              releaseType === fmt
                                ? 'bg-lime-500/15 border-lime-500 text-lime-300'
                                : fmtBlocked
                                  ? 'bg-[#050811] border-slate-800/60 text-slate-600 cursor-not-allowed'
                                  : 'bg-[#070b14] border-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {fmt}
                          </button>
                        );
                      })}
                    </div>
                    {isSingleSongOnlyPlan && (
                      <p className="text-[11px] text-amber-300/90 mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span>One-Time Plan covers 1 single song release only.</span>
                        <button
                          type="button"
                          onClick={() => navigate('/dashboard/subscription')}
                          className="text-lime-400 hover:text-lime-300 font-semibold underline"
                        >
                          Upgrade for Unlimited EPs & Albums
                        </button>
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">Title Version (Optional)</label>
                    <input
                      type="text"
                      value={version}
                      onChange={e => setVersion(e.target.value)}
                      placeholder="e.g. Deluxe Edition / Acoustic"
                      className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-slate-300 font-medium mb-1.5">AI Content Declaration *</label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {(
                        [
                          { val: 'No AI', desc: '100% human-performed & produced' },
                          { val: 'Partially AI', desc: 'AI-assisted stems, mixing, or tools' },
                          { val: 'Entirely AI', desc: 'Generated predominantly via AI' }
                        ] as const
                      ).map(opt => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setAiContentDeclaration(opt.val)}
                          className={`p-3 rounded-xl border text-left transition-all ${
                            aiContentDeclaration === opt.val
                              ? 'bg-lime-500/10 border-lime-500 text-white'
                              : 'bg-[#070b14] border-slate-800 text-slate-400 hover:border-slate-700'
                          }`}
                        >
                          <div className="font-semibold flex items-center gap-1.5">
                            <Sparkles className={`w-3.5 h-3.5 ${aiContentDeclaration === opt.val ? 'text-lime-400' : 'text-slate-500'}`} />
                            <span>{opt.val}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">Primary Artists *</label>
                    <input
                      type="text"
                      value={primaryArtistsInput}
                      onChange={e => setPrimaryArtistsInput(e.target.value)}
                      placeholder="e.g. Aarav Mehta"
                      className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">Featuring Artists</label>
                    <input
                      type="text"
                      value={featuringArtistsInput}
                      onChange={e => setFeaturingArtistsInput(e.target.value)}
                      placeholder="e.g. Neha V."
                      className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                    />
                  </div>

                  <div className="sm:col-span-2 flex items-center justify-between p-3.5 rounded-xl bg-[#070b14] border border-slate-800">
                    <div>
                      <div className="font-semibold text-white">Various Artists / Compilation</div>
                      <div className="text-[11px] text-slate-400">Enable if this release compiles multiple unrelated primary artists.</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsVariousArtists(v => !v)}
                      className={`w-12 h-6 rounded-full transition-colors p-0.5 ${
                        isVariousArtists ? 'bg-lime-500' : 'bg-slate-700'
                      }`}
                      aria-pressed={isVariousArtists}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-slate-950 transition-transform ${
                          isVariousArtists ? 'translate-x-6' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">Genre *</label>
                    <select
                      value={primaryGenre}
                      onChange={e => setPrimaryGenre(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                    >
                      {Object.keys(GENRE_SUBGENRES).map(g => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">Subgenre</label>
                    <select
                      value={secondaryGenre}
                      onChange={e => setSecondaryGenre(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                    >
                      {availableSubgenres.map(sg => (
                        <option key={sg} value={sg}>{sg}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">Record Label *</label>
                    <input
                      type="text"
                      value={labelName}
                      onChange={e => setLabelName(e.target.value)}
                      placeholder="Label or Independent"
                      className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">Release Language</label>
                    <select
                      value={language}
                      onChange={e => setLanguage(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                    >
                      {LANGUAGES.map(l => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">Release Date *</label>
                    <input
                      type="date"
                      value={releaseDate}
                      onChange={e => {
                        setReleaseDate(e.target.value);
                        setDigitalReleaseDate(e.target.value);
                        if (!originalReleaseDate) setOriginalReleaseDate(e.target.value);
                      }}
                      className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">Production Year *</label>
                    <input
                      type="number"
                      min={1950}
                      max={2035}
                      value={productionYear}
                      onChange={e => setProductionYear(Number(e.target.value))}
                      className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">℗ P Line (Sound Recording) *</label>
                    <input
                      type="text"
                      value={pLine}
                      onChange={e => setPLine(e.target.value)}
                      placeholder="e.g. ℗ 2026 Aarav Mehta"
                      className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">© C Line (Composition / Artwork) *</label>
                    <input
                      type="text"
                      value={cLine}
                      onChange={e => setCLine(e.target.value)}
                      placeholder="e.g. © 2026 Rudra Sounds"
                      className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">Catalog Number</label>
                    <input
                      type="text"
                      value={catalogNumber}
                      onChange={e => setCatalogNumber(e.target.value)}
                      placeholder="e.g. RUD-2026-001 (Optional)"
                      className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1.5">UPC / EAN Barcode (Optional)</label>
                    <input
                      type="text"
                      value={upcCode}
                      onChange={e => setUpcCode(e.target.value)}
                      placeholder="Leave blank to auto-assign free UPC"
                      className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= STEP 2 – ARTIST INFORMATION ================= */}
          {step === 2 && (
            <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white font-display">Step 2 — Artist Profiles & Links</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Provide accurate artist details, Spotify & Apple Music profile links, biography, photo, and social media links for DSP profile mapping.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setArtistEntries(prev => [...prev, createArtistEntry('Featured Artist')])}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-lime-400" />
                  <span>Add Artist / Contributor</span>
                </button>
              </div>

              {artistUploadError && (
                <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-800 text-rose-200 text-xs">
                  {artistUploadError}
                </div>
              )}

              <div className="space-y-5">
                {artistEntries.map((entry, idx) => (
                  <div key={entry.id || idx} className="p-5 rounded-2xl bg-[#070b14] border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                      <span className="text-xs font-bold text-lime-400 uppercase tracking-wider">
                        Artist Entry #{idx + 1} · {entry.role}
                      </span>
                      {artistEntries.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setArtistEntries(prev => prev.filter((_, i) => i !== idx))}
                          className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
                      {/* Artist Image Upload */}
                      <div className="space-y-2">
                        <label className="block text-xs font-medium text-slate-300">Artist Photo</label>
                        <label className="block aspect-square w-full max-w-[160px] rounded-2xl bg-[#090e1a] border border-dashed border-slate-700 hover:border-lime-500/70 cursor-pointer overflow-hidden flex flex-col items-center justify-center text-center relative group">
                          {entry.imageUrl ? (
                            <img src={apiUrl(entry.imageUrl)} alt={entry.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="p-3 space-y-1">
                              <Upload className="w-5 h-5 text-slate-500 mx-auto" />
                              <span className="text-[11px] text-slate-400 block">
                                {uploadingArtistIdx === idx ? 'Uploading...' : 'Upload Photo'}
                              </span>
                            </div>
                          )}
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,image/*"
                            onChange={e => handleArtistImageUpload(idx, e)}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {/* Artist Fields */}
                      <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                        <div>
                          <label className="block text-slate-300 font-medium mb-1">Artist Name *</label>
                          <input
                            type="text"
                            value={entry.name}
                            onChange={e =>
                              setArtistEntries(prev =>
                                prev.map((a, i) => (i === idx ? { ...a, name: e.target.value } : a))
                              )
                            }
                            placeholder="Legal / Stage Artist Name"
                            className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-slate-300 font-medium mb-1">Artist Role *</label>
                          <select
                            value={entry.role}
                            onChange={e =>
                              setArtistEntries(prev =>
                                prev.map((a, i) => (i === idx ? { ...a, role: e.target.value } : a))
                              )
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                          >
                            {['Primary Artist', 'Featured Artist', 'Composer', 'Lyricist', 'Producer', 'Remixer'].map(r => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-slate-300 font-medium mb-1">Spotify Profile URL / URI</label>
                          <input
                            type="text"
                            value={entry.spotifyProfile || ''}
                            onChange={e =>
                              setArtistEntries(prev =>
                                prev.map((a, i) => (i === idx ? { ...a, spotifyProfile: e.target.value } : a))
                              )
                            }
                            placeholder="https://open.spotify.com/artist/..."
                            className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-slate-300 font-medium mb-1">Apple Music Profile URL</label>
                          <input
                            type="text"
                            value={entry.appleMusicProfile || ''}
                            onChange={e =>
                              setArtistEntries(prev =>
                                prev.map((a, i) => (i === idx ? { ...a, appleMusicProfile: e.target.value } : a))
                              )
                            }
                            placeholder="https://music.apple.com/artist/..."
                            className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-slate-300 font-medium mb-1">Artist Biography</label>
                          <textarea
                            rows={2}
                            value={entry.biography || ''}
                            onChange={e =>
                              setArtistEntries(prev =>
                                prev.map((a, i) => (i === idx ? { ...a, biography: e.target.value } : a))
                              )
                            }
                            placeholder="Short artistic background, influences, and discography highlights..."
                            className="w-full p-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-slate-300 font-medium mb-1">Instagram Link</label>
                          <input
                            type="text"
                            value={entry.socialLinks?.instagram || ''}
                            onChange={e =>
                              setArtistEntries(prev =>
                                prev.map((a, i) =>
                                  i === idx
                                    ? { ...a, socialLinks: { ...a.socialLinks, instagram: e.target.value } }
                                    : a
                                )
                              )
                            }
                            placeholder="https://instagram.com/..."
                            className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-slate-300 font-medium mb-1">YouTube Channel Link</label>
                          <input
                            type="text"
                            value={entry.socialLinks?.youtube || ''}
                            onChange={e =>
                              setArtistEntries(prev =>
                                prev.map((a, i) =>
                                  i === idx
                                    ? { ...a, socialLinks: { ...a.socialLinks, youtube: e.target.value } }
                                    : a
                                )
                              )
                            }
                            placeholder="https://youtube.com/@..."
                            className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= STEP 3 – AUDIO & SOUND (MULTI-TRACK) ================= */}
          {step === 3 && (
            <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white font-display">Step 3 — Audio Masters & Tracklist</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {isSingleSongOnlyPlan
                      ? 'Your One-Time Plan supports 1 single track (1 song) per release.'
                      : 'Upload lossless WAV / FLAC or 320kbps MP3 audio masters per track and complete per-track credits.'}
                  </p>
                </div>
                {maxTracksAllowed !== null && tracks.length >= maxTracksAllowed ? (
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard/subscription')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-300 shrink-0"
                  >
                    <span>{maxTracksAllowed === 1 ? '1 Track Max · Upgrade for Multi-Track' : `${maxTracksAllowed} Tracks Max · Upgrade`}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setTracks(prev => [...prev, createEmptyTrack(prev.length + 1, primaryArtistsInput, language)])
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-lime-400" />
                    <span>Add Track</span>
                  </button>
                )}
              </div>

              {maxTracksAllowed !== null && tracks.length > maxTracksAllowed && (
                <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-700/60 text-xs text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span>
                    Your current plan allows a maximum of {maxTracksAllowed} track{maxTracksAllowed === 1 ? '' : 's'} per release. Remove extra tracks or upgrade for unlimited tracks.
                  </span>
                  <button
                    type="button"
                    onClick={() => setTracks(prev => prev.slice(0, maxTracksAllowed).map((t, n) => ({ ...t, trackNumber: n + 1 })))}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-white font-semibold shrink-0"
                  >
                    Keep First {maxTracksAllowed === 1 ? 'Track' : `${maxTracksAllowed} Tracks`}
                  </button>
                </div>
              )}

              <div className="space-y-5">
                {tracks.map((track, idx) => (
                  <div key={track.localId} className="p-5 rounded-2xl bg-[#070b14] border border-slate-800 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-lg bg-lime-500/15 border border-lime-500/30 text-lime-300 text-xs font-bold flex items-center justify-center tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="text-sm font-bold text-white">
                          {track.title.trim() || `Track ${idx + 1}`}
                        </span>
                        {track.audioFileUrl && (
                          <span className="text-[11px] text-emerald-400 font-medium inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Master Uploaded
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setTracks(prev => {
                                const copy = [...prev];
                                [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                return copy.map((t, n) => ({ ...t, trackNumber: n + 1 }));
                              })
                            }
                            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                            title="Move Track Up"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {idx < tracks.length - 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setTracks(prev => {
                                const copy = [...prev];
                                [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                                return copy.map((t, n) => ({ ...t, trackNumber: n + 1 }));
                              })
                            }
                            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                            title="Move Track Down"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {tracks.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setTracks(prev =>
                                prev.filter((_, i) => i !== idx).map((t, n) => ({ ...t, trackNumber: n + 1 }))
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-rose-950/50 border border-rose-800/60 text-rose-300 hover:bg-rose-900/60 text-xs inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Audio Upload & Playback Box */}
                    <div className="p-4 rounded-xl bg-[#090e1a] border border-slate-800 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                            <FileAudio className={`w-5 h-5 ${track.audioFileUrl ? 'text-lime-400' : 'text-slate-500'}`} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {track.audioFileName || 'No Audio File Selected (WAV, FLAC, or MP3)'}
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {track.inspection
                                ? `${track.inspection.specsSummary} · ${track.inspection.durationFormatted}`
                                : track.audioQuality?.format
                                  ? `${track.audioQuality.format} · ${track.duration || 'Ready'}`
                                  : 'Max 150 MB · Stereo 44.1kHz+ recommended'}
                              {track.audioFileSize ? ` · ${formatFileSize(track.audioFileSize)}` : ''}
                            </div>
                          </div>
                        </div>

                        <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer shrink-0">
                          <Upload className="w-3.5 h-3.5 text-lime-400" />
                          <span>{track.uploading ? 'Uploading...' : track.audioFileUrl ? 'Replace Audio' : 'Upload WAV / FLAC / MP3'}</span>
                          <input
                            type="file"
                            accept=".wav,.flac,.mp3,audio/wav,audio/flac,audio/mpeg"
                            onChange={e => handleTrackAudioUpload(idx, e)}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {track.uploading && (
                        <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-lime-500 transition-all" style={{ width: `${track.uploadProgress || 0}%` }} />
                        </div>
                      )}

                      {track.uploadError && <p className="text-xs text-rose-400">{track.uploadError}</p>}

                      {track.inspection && track.inspection.warnings.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-800/50 text-[11px] text-amber-300 space-y-1">
                          {track.inspection.warnings.map((w, wi) => (
                            <div key={wi}>• {w}</div>
                          ))}
                        </div>
                      )}

                      {track.audioFileUrl && (
                        <audio controls preload="metadata" src={apiUrl(track.audioFileUrl)} className="w-full h-9" />
                      )}
                    </div>

                    {/* Track Metadata Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                      <div>
                        <label className="block text-slate-300 font-medium mb-1">Track Title *</label>
                        <input
                          type="text"
                          value={track.title}
                          onChange={e =>
                            setTracks(prev => prev.map((t, i) => (i === idx ? { ...t, title: e.target.value } : t)))
                          }
                          placeholder="Track title"
                          className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-300 font-medium mb-1">Track Version</label>
                        <select
                          value={track.version || 'Original Mix'}
                          onChange={e =>
                            setTracks(prev => prev.map((t, i) => (i === idx ? { ...t, version: e.target.value } : t)))
                          }
                          className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                        >
                          {TRACK_VERSIONS.map(v => (
                            <option key={v} value={v}>{v}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-slate-300 font-medium mb-1">Primary Artist *</label>
                        <input
                          type="text"
                          value={track.primaryArtist}
                          onChange={e =>
                            setTracks(prev =>
                              prev.map((t, i) => (i === idx ? { ...t, primaryArtist: e.target.value } : t))
                            )
                          }
                          placeholder="Primary artist"
                          className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-300 font-medium mb-1">Featured Artist</label>
                        <input
                          type="text"
                          value={track.featuredArtists || ''}
                          onChange={e =>
                            setTracks(prev =>
                              prev.map((t, i) => (i === idx ? { ...t, featuredArtists: e.target.value } : t))
                            )
                          }
                          placeholder="Optional featured artist"
                          className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-300 font-medium mb-1">Composer *</label>
                        <input
                          type="text"
                          value={track.composer}
                          onChange={e =>
                            setTracks(prev => prev.map((t, i) => (i === idx ? { ...t, composer: e.target.value } : t)))
                          }
                          placeholder="Full legal composer name"
                          className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-300 font-medium mb-1">Lyricist *</label>
                        <input
                          type="text"
                          value={track.lyricist}
                          onChange={e =>
                            setTracks(prev => prev.map((t, i) => (i === idx ? { ...t, lyricist: e.target.value } : t)))
                          }
                          placeholder="Full legal lyricist name"
                          className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-300 font-medium mb-1">Producer</label>
                        <input
                          type="text"
                          value={track.producer || ''}
                          onChange={e =>
                            setTracks(prev => prev.map((t, i) => (i === idx ? { ...t, producer: e.target.value } : t)))
                          }
                          placeholder="Music producer"
                          className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-300 font-medium mb-1">ISRC Code (Optional)</label>
                        <input
                          type="text"
                          value={track.isrc || ''}
                          onChange={e =>
                            setTracks(prev => prev.map((t, i) => (i === idx ? { ...t, isrc: e.target.value } : t)))
                          }
                          placeholder="Auto-assigned if blank"
                          className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-300 font-medium mb-1">Track Language</label>
                        <select
                          value={track.language || language}
                          onChange={e =>
                            setTracks(prev => prev.map((t, i) => (i === idx ? { ...t, language: e.target.value } : t)))
                          }
                          className="w-full h-10 px-3 rounded-xl bg-[#090e1a] border border-slate-800 focus:border-lime-500 outline-none text-white"
                        >
                          {LANGUAGES.map(l => (
                            <option key={l} value={l}>{l}</option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-between p-3 rounded-xl bg-[#090e1a] border border-slate-800">
                        <div>
                          <div className="font-semibold text-white">Explicit Content Advisory</div>
                          <div className="text-[11px] text-slate-400">Mark Yes if track contains explicit language or adult themes.</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setTracks(prev => prev.map((t, i) => (i === idx ? { ...t, explicit: false } : t)))
                            }
                            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                              !track.explicit
                                ? 'bg-lime-500/15 border-lime-500 text-lime-300'
                                : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                          >
                            No (Clean)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setTracks(prev => prev.map((t, i) => (i === idx ? { ...t, explicit: true } : t)))
                            }
                            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                              track.explicit
                                ? 'bg-rose-500/15 border-rose-500 text-rose-300'
                                : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                          >
                            Yes (Explicit)
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= STEP 4 – RELEASE DATE & DISTRIBUTION ================= */}
          {step === 4 && (
            <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-6">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-lg font-bold text-white font-display">Step 4 — Release Schedule & Distribution Stores</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Configure your original/digital release dates, optional pre-order window, release timezone, and streaming platforms.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">Original Release Date</label>
                  <input
                    type="date"
                    value={originalReleaseDate}
                    onChange={e => setOriginalReleaseDate(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">Digital Release Date *</label>
                  <input
                    type="date"
                    value={digitalReleaseDate}
                    onChange={e => {
                      setDigitalReleaseDate(e.target.value);
                      setReleaseDate(e.target.value);
                    }}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">Pre-order Date (Optional)</label>
                  <input
                    type="date"
                    value={preOrderDate}
                    onChange={e => setPreOrderDate(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-slate-300 font-medium mb-1.5">Time Zone</label>
                  <select
                    value={timeZone}
                    onChange={e => setTimeZone(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                  >
                    {TIME_ZONES.map(tz => (
                      <option key={tz} value={tz}>{tz}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">Territories</label>
                  <select
                    value={territories}
                    onChange={e => setTerritories(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-white"
                  >
                    <option value="Worldwide">Worldwide (All DSP Territories)</option>
                    <option value="India Only">India Only</option>
                    <option value="South Asia">India & South Asia</option>
                    <option value="Worldwide excl. India">Worldwide excluding India</option>
                  </select>
                </div>
              </div>

              {/* Distribution Platforms Selector */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">Distribution Platforms ({distributionPlatforms.length} selected) *</h3>
                    <p className="text-xs text-slate-400">Select every store and streaming service where your release should be delivered.</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setDistributionPlatforms(DISTRIBUTION_PLATFORMS.map(p => p.id))}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-lime-400 font-semibold"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setDistributionPlatforms([])}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-white"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {DISTRIBUTION_PLATFORMS.map(plat => {
                    const selected = distributionPlatforms.includes(plat.id);
                    return (
                      <button
                        key={plat.id}
                        type="button"
                        onClick={() => togglePlatform(plat.id)}
                        className={`p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                          selected
                            ? 'bg-lime-500/10 border-lime-500/70 text-white'
                            : 'bg-[#070b14] border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Radio className={`w-4 h-4 shrink-0 ${selected ? 'text-lime-400' : 'text-slate-600'}`} />
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">{plat.name}</div>
                            <div className="text-[11px] text-slate-500 truncate">{plat.category}</div>
                          </div>
                        </div>
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                            selected ? 'bg-lime-500 border-lime-500 text-slate-950' : 'border-slate-700'
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================= STEP 5 – FINAL REVIEW & CHECKLIST ================= */}
          {step === 5 && (
            <div className="space-y-6">
              {/* Automatic Checklist */}
              <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-white font-display">Step 5 — Automatic Release Checklist</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Every requirement below must show a green checkmark before submitting your release.
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums ${
                      allChecklistReady
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {checklistItems.filter(c => c.ok).length}/{checklistItems.length} Checks Passed
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {checklistItems.map(item => (
                    <div
                      key={item.key}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                        item.ok
                          ? 'bg-emerald-950/20 border-emerald-800/50 text-emerald-200'
                          : 'bg-rose-950/20 border-rose-800/50 text-rose-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.ok ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        )}
                        <span className="font-medium truncate">{item.label}</span>
                      </div>
                      {!item.ok && (
                        <button
                          type="button"
                          onClick={() => setStep(item.fixStep)}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold shrink-0"
                        >
                          Fix (Step {item.fixStep})
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Organized Summary Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                {/* Summary 1: Metadata */}
                <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-bold text-white">Metadata & Artwork</h3>
                    <button type="button" onClick={() => setStep(1)} className="text-lime-400 hover:text-lime-300 font-semibold">
                      Edit Step 1
                    </button>
                  </div>
                  <div className="flex gap-4">
                    <div className="w-24 h-24 rounded-xl bg-[#070b14] border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {artworkUrl ? (
                        <img src={apiUrl(artworkUrl)} alt={title} className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-slate-600" />
                      )}
                    </div>
                    <div className="space-y-1.5 text-slate-300 min-w-0">
                      <div className="text-sm font-bold text-white truncate">{title || 'Missing Title'}</div>
                      <div>Format: <span className="text-white font-medium">{releaseType}</span> · AI: <span className="text-white font-medium">{aiContentDeclaration}</span></div>
                      <div>Genre: <span className="text-white font-medium">{primaryGenre}{secondaryGenre ? ` / ${secondaryGenre}` : ''}</span></div>
                      <div>Label: <span className="text-white font-medium">{labelName}</span></div>
                      <div>{pLine} · {cLine}</div>
                    </div>
                  </div>
                </div>

                {/* Summary 2: Artists */}
                <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-bold text-white">Artist Information ({artistEntries.length})</h3>
                    <button type="button" onClick={() => setStep(2)} className="text-lime-400 hover:text-lime-300 font-semibold">
                      Edit Step 2
                    </button>
                  </div>
                  <div className="space-y-2.5 max-h-40 overflow-y-auto">
                    {artistEntries.map((a, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-[#070b14] border border-slate-800 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-slate-900 overflow-hidden shrink-0 flex items-center justify-center">
                          {a.imageUrl ? (
                            <img src={apiUrl(a.imageUrl)} alt={a.name} className="w-full h-full object-cover" />
                          ) : (
                            <UserIcon className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-white truncate">{a.name || 'Unnamed Artist'}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {a.role} {a.spotifyProfile ? '· Spotify linked' : ''} {a.appleMusicProfile ? '· Apple linked' : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Summary 3: Audio & Tracklist */}
                <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-bold text-white">Audio & Tracklist ({tracks.length})</h3>
                    <button type="button" onClick={() => setStep(3)} className="text-lime-400 hover:text-lime-300 font-semibold">
                      Edit Step 3
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {tracks.map((tr, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-[#070b14] border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white">
                            {idx + 1}. {tr.title || 'Untitled Track'} ({tr.version || 'Original Mix'})
                          </span>
                          <span className={tr.audioFileUrl ? 'text-emerald-400' : 'text-rose-400'}>
                            {tr.audioFileUrl ? tr.duration || 'Audio Ready' : 'Missing Audio'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Composer: {tr.composer || 'Missing'} · Lyricist: {tr.lyricist || 'Missing'} · Explicit: {tr.explicit ? 'Yes' : 'No'}
                        </div>
                        {tr.audioFileUrl && <audio controls src={apiUrl(tr.audioFileUrl)} className="w-full h-8" />}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Summary 4: Distribution Schedule & Platforms */}
                <div className="p-5 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-bold text-white">Release Date & Distribution</h3>
                    <button type="button" onClick={() => setStep(4)} className="text-lime-400 hover:text-lime-300 font-semibold">
                      Edit Step 4
                    </button>
                  </div>
                  <div className="space-y-2 text-slate-300 tabular-nums">
                    <div>Digital Release Date: <span className="text-white font-semibold">{digitalReleaseDate || releaseDate}</span></div>
                    <div>Original Release Date: <span className="text-white font-semibold">{originalReleaseDate || digitalReleaseDate}</span></div>
                    <div>Time Zone: <span className="text-white font-semibold">{timeZone}</span></div>
                    <div>Territories: <span className="text-white font-semibold">{territories}</span></div>
                    <div className="pt-1">
                      <span className="text-slate-400 block mb-1.5">Selected Platforms ({distributionPlatforms.length}):</span>
                      <div className="flex flex-wrap gap-1.5">
                        {distributionPlatforms.map(p => (
                          <span key={p} className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-[11px]">
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= STEP 6 – SUBMIT FOR REVIEW ================= */}
          {step === 6 && (
            <form onSubmit={handleFinalSubmit} className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-6">
              <div className="border-b border-slate-800 pb-4">
                <h2 className="text-lg font-bold text-white font-display">Step 6 — Final Confirmation & Submit for Review</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Confirm copyright ownership and submit your release. Our review team will inspect audio masters, artwork, and metadata before distribution.
                </p>
              </div>

              {!allChecklistReady && (
                <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs text-rose-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>Some required checklist items are still incomplete. Return to Step 5 to review missing items.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(5)}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-white font-semibold shrink-0"
                  >
                    Go to Checklist
                  </button>
                </div>
              )}

              <div className="space-y-3 text-xs">
                <label className="flex items-start gap-3 p-4 rounded-xl bg-[#070b14] border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rightsConfirmed}
                    onChange={e => setRightsConfirmed(e.target.checked)}
                    className="mt-0.5 accent-lime-500"
                  />
                  <span className="text-slate-300 leading-relaxed">
                    I confirm that I own or hold valid worldwide distribution rights to all sound recordings, compositions, lyrics, and artwork in this release ({cLine} / {pLine}).
                  </span>
                </label>

                <label className="flex items-start gap-3 p-4 rounded-xl bg-[#070b14] border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={originalityConfirmed}
                    onChange={e => setOriginalityConfirmed(e.target.checked)}
                    className="mt-0.5 accent-lime-500"
                  />
                  <span className="text-slate-300 leading-relaxed">
                    I authorize Naadferry Music Distribution to deliver this release to the selected DSP stores ({distributionPlatforms.join(', ') || 'None'}) and understand status will enter Under Review.
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="p-3.5 rounded-xl bg-[#070b14] border border-slate-800 space-y-2">
                    <label className="flex items-center gap-2 text-slate-300 font-medium cursor-pointer">
                      <input type="checkbox" checked={usesSamples} onChange={e => setUsesSamples(e.target.checked)} className="accent-lime-500" />
                      <span>Contains Samples</span>
                    </label>
                    {usesSamples && (
                      <label className="flex items-center gap-2 text-[11px] text-lime-300 cursor-pointer">
                        <input type="checkbox" checked={sampleLicenseConfirmed} onChange={e => setSampleLicenseConfirmed(e.target.checked)} className="accent-lime-500" />
                        <span>Sample clearance verified</span>
                      </label>
                    )}
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#070b14] border border-slate-800 space-y-2">
                    <label className="flex items-center gap-2 text-slate-300 font-medium cursor-pointer">
                      <input type="checkbox" checked={isRemix} onChange={e => setIsRemix(e.target.checked)} className="accent-lime-500" />
                      <span>Official Remix</span>
                    </label>
                    {isRemix && (
                      <label className="flex items-center gap-2 text-[11px] text-lime-300 cursor-pointer">
                        <input type="checkbox" checked={remixPermissionConfirmed} onChange={e => setRemixPermissionConfirmed(e.target.checked)} className="accent-lime-500" />
                        <span>Remix permission granted</span>
                      </label>
                    )}
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#070b14] border border-slate-800 space-y-2">
                    <label className="flex items-center gap-2 text-slate-300 font-medium cursor-pointer">
                      <input type="checkbox" checked={isCoverSong} onChange={e => setIsCoverSong(e.target.checked)} className="accent-lime-500" />
                      <span>Cover Version</span>
                    </label>
                    {isCoverSong && (
                      <label className="flex items-center gap-2 text-[11px] text-lime-300 cursor-pointer">
                        <input type="checkbox" checked={coverLicenseConfirmed} onChange={e => setCoverLicenseConfirmed(e.target.checked)} className="accent-lime-500" />
                        <span>Mechanical license acquired</span>
                      </label>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleBackStep}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Checklist</span>
                </button>

                <button
                  type="submit"
                  disabled={submitting || !allChecklistReady || !rightsConfirmed || !originalityConfirmed}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-lime-500 hover:bg-lime-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs sm:text-sm font-bold transition-colors shadow-lg shadow-lime-500/10"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Submitting Release...' : 'Submit Release for Review'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Bottom Step Navigation Bar (Steps 1–5) */}
          {step < 6 && (
            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={step === 1 ? () => navigate('/dashboard/releases') : handleBackStep}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{step === 1 ? 'Cancel' : 'Back'}</span>
              </button>

              <button
                type="button"
                onClick={handleContinueStep}
                disabled={savingDraft}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 text-xs sm:text-sm font-bold transition-colors shadow-lg shadow-lime-500/10 disabled:opacity-60"
              >
                <span>{savingDraft ? 'Saving...' : 'Save & Continue'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </DashboardLayout>
    );
  }

  // ==================== VIEW 2: RELEASE DETAILS VIEW (/dashboard/releases/:id) ====================
  if (selectedReleaseId) {
    const rel = releases.find(r => r.id === selectedReleaseId);
    if (!rel && !loading) {
      return (
        <DashboardLayout title="Release Not Found">
          <div className="max-w-lg mx-auto py-16 text-center space-y-4">
            <Disc3 className="w-12 h-12 text-slate-600 mx-auto" />
            <h1 className="text-xl font-bold text-white">Release Record Not Found</h1>
            <button
              onClick={() => navigate('/dashboard/releases')}
              className="px-5 py-2.5 bg-lime-500 hover:bg-lime-400 text-slate-950 rounded-xl text-xs font-bold"
            >
              Back to Releases
            </button>
          </div>
        </DashboardLayout>
      );
    }

    if (rel) {
      const badge = getStatusBadgeStyle(rel.status);
      const canEdit =
        badge.label === 'Draft' ||
        badge.label === 'Changes Requested';

      return (
        <DashboardLayout title={rel.title}>
          <div className="max-w-5xl mx-auto space-y-6 pb-12">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigate('/dashboard/releases')}
                  className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-xl sm:text-2xl font-bold text-white font-display">{rel.title}</h1>
                    <span className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    ID: {rel.id} · UPC: {rel.upc || 'Pending'} · {rel.type} · {rel.primaryGenre}
                  </p>
                </div>
              </div>

              {canEdit && (
                <button
                  onClick={() => navigate(`/dashboard/releases/edit/${rel.id}`)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-lime-500 hover:bg-lime-400 text-slate-950 rounded-xl text-xs font-bold"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>{badge.label === 'Changes Requested' ? 'Fix & Resubmit Release' : 'Resume Draft'}</span>
                </button>
              )}
            </div>

            {/* Admin Feedback Banner */}
            {(rel.adminChangesRequired || rel.adminRejectReason || rel.adminReviewNotes) && (
              <div
                className={`p-4 rounded-2xl border text-xs space-y-1 ${
                  badge.label === 'Rejected'
                    ? 'bg-rose-950/40 border-rose-800 text-rose-200'
                    : badge.label === 'Changes Requested'
                      ? 'bg-orange-950/40 border-orange-800 text-orange-200'
                      : 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
                }`}
              >
                <div className="font-bold">
                  {badge.label === 'Rejected'
                    ? 'Rejection Reason'
                    : badge.label === 'Changes Requested'
                      ? 'Requested Corrections from Review Team'
                      : 'Reviewer Notes'}
                </div>
                <p>{rel.adminChangesRequired || rel.adminRejectReason || rel.adminReviewNotes}</p>
              </div>
            )}

            {/* Overview Grid */}
            <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-6 text-xs">
              <div className="aspect-square rounded-2xl bg-[#070b14] border border-slate-800 overflow-hidden flex items-center justify-center">
                {rel.artworkUrl || rel.coverUrl ? (
                  <img src={apiUrl(rel.artworkUrl || rel.coverUrl || '')} alt={rel.title} className="w-full h-full object-cover" />
                ) : (
                  <Disc3 className="w-10 h-10 text-slate-600" />
                )}
              </div>
              <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <span className="text-slate-500 block">Primary Artist</span>
                  <span className="text-white font-semibold">{rel.artist}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Record Label</span>
                  <span className="text-white font-semibold">{rel.label}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">AI Declaration</span>
                  <span className="text-white font-semibold">{rel.aiContentDeclaration || 'No AI'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Digital Release Date</span>
                  <span className="text-white font-semibold tabular-nums">{rel.digitalReleaseDate || rel.releaseDate}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">P-Line / C-Line</span>
                  <span className="text-white font-medium">
                    {rel.pLine || `℗ ${rel.copyrightYear} ${rel.recordingOwner}`} · {rel.cLine || `© ${rel.copyrightYear} ${rel.copyrightOwner}`}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Territories & Time Zone</span>
                  <span className="text-white font-medium">{rel.territories} · {rel.timeZone || 'Listener Local Time'}</span>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <span className="text-slate-500 block mb-1.5">Distribution Platforms</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(rel.distributionPlatforms && rel.distributionPlatforms.length > 0
                      ? rel.distributionPlatforms
                      : ['Spotify', 'Apple Music', 'YouTube Music']
                    ).map(plat => (
                      <span key={plat} className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-200">
                        {plat}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Tracklist & Audio Players */}
            <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
              <h2 className="text-base font-bold text-white font-display">Tracklist & Master Audio ({rel.tracks?.length || 0})</h2>
              <div className="space-y-3">
                {(rel.tracks || []).map((t, i) => (
                  <div key={i} className="p-4 rounded-xl bg-[#070b14] border border-slate-800 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-white">
                          {t.trackNumber}. {t.title} {t.version ? `(${t.version})` : ''}
                        </span>
                        {t.explicit && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                            E
                          </span>
                        )}
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Artist: {t.primaryArtist} · Composer: {t.composer} · Lyricist: {t.lyricist}
                        </div>
                      </div>
                      <span className="font-mono text-slate-400 tabular-nums">ISRC: {t.isrc || 'Pending'}</span>
                    </div>
                    {t.audioFileUrl && (
                      <div className="space-y-2">
                        <audio controls preload="metadata" src={apiUrl(t.audioFileUrl)} className="w-full h-9" />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await fetch(
                                  apiUrl(`/api/dashboard/releases/${rel.id}/tracks/${t.trackNumber || i + 1}/download`),
                                  { headers: token ? { Authorization: `Bearer ${token}` } : {} }
                                );
                                if (!res.ok) return;
                                const blob = await res.blob();
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = t.audioFileName || `${t.title || 'master'}.wav`;
                                document.body.appendChild(a);
                                a.click();
                                a.remove();
                                URL.revokeObjectURL(url);
                              } catch {
                                // Silent graceful failure
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-200 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download Master
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <ReleaseAiTracker
              releaseId={rel.id}
              releaseTitle={rel.title}
              releaseArtist={rel.artist}
              token={token}
              onUpdated={fetchReleasesAndEligibility}
            />
          </div>
        </DashboardLayout>
      );
    }
  }

  // ==================== VIEW 3: RELEASES CATALOG (/dashboard/releases) ====================
  const filteredReleases = releases.filter(r => {
    const normalizedStatus = normalizeDisplayStatus(r.status);
    if (statusFilter !== 'All' && normalizedStatus !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        r.artist.toLowerCase().includes(q) ||
        (r.upc || '').toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filterTabs = ['All', 'Draft', 'Under Review', 'Changes Requested', 'Approved', 'Distributed', 'Rejected'];

  return (
    <DashboardLayout title="Releases">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white font-display tracking-tight">Releases & Distribution</h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Submit new music, resume saved drafts, and track DSP delivery status across all platforms.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {needsPlanUpgrade ? (
              <button
                onClick={() => navigate('/dashboard/subscription')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shadow-lg shadow-amber-500/10"
              >
                <Sparkles className="w-4 h-4" />
                <span>Upgrade Plan</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  resetWizardState();
                  navigate('/dashboard/releases/new');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-lime-500 hover:bg-lime-400 text-slate-950 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shadow-lg shadow-lime-500/10"
              >
                <Plus className="w-4 h-4" />
                <span>Submit New Release</span>
              </button>
            )}
          </div>
        </div>

        {/* Plan & Release Allowance Status Bar */}
        {eligibility && (
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
              isOneTimeUsed
                ? 'bg-amber-950/25 border-amber-700/50'
                : eligibility.eligible
                  ? 'bg-[#090e1a] border-slate-800'
                  : 'bg-amber-950/20 border-amber-800/40'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-slate-400">Current Plan:</span>
              <span className="font-bold text-white">{eligibility.planName || 'No Active Plan'}</span>
              <span
                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                  isOneTimeUsed
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    : eligibility.isUnlimited || allowanceBadgeLabel === 'Unlimited Releases'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : eligibility.planActive
                        ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                        : 'bg-slate-800 text-slate-300 border border-slate-700'
                }`}
              >
                {allowanceBadgeLabel}
              </span>
              {isSingleSongOnlyPlan && !isOneTimeUsed && eligibility.planActive && (
                <span className="text-slate-400">· Single song (1 track max)</span>
              )}
              {isOneTimeUsed && (
                <span className="text-amber-200/90">
                  · Your One-Time release has been used. Purchase a monthly or annual plan for unlimited releases.
                </span>
              )}
            </div>
            {(needsPlanUpgrade || !eligibility.planActive) && (
              <button
                type="button"
                onClick={() => navigate('/dashboard/subscription')}
                className="px-3.5 py-1.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold shrink-0"
              >
                {needsPlanUpgrade ? 'Upgrade Plan' : 'View Plans'}
              </button>
            )}
          </div>
        )}

        {/* Search & Status Filters */}
        <div className="p-4 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search releases by title, artist, UPC, or Release ID..."
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#070b14] border border-slate-800 focus:border-lime-500 outline-none text-xs text-white"
              />
            </div>

            <button
              onClick={fetchReleasesAndEligibility}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {filterTabs.map(tab => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === tab
                    ? 'bg-lime-500 text-slate-950 font-bold'
                    : 'bg-[#070b14] border border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {dataUnavailable && (
          <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-800 text-rose-200 text-xs flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400" />
            <span>Catalog service is temporarily unreachable. Please retry.</span>
          </div>
        )}

        {/* Catalog List */}
        {loading ? (
          <div className="p-12 rounded-2xl bg-[#090e1a] border border-slate-800 text-center text-xs text-slate-400">
            Loading catalog releases...
          </div>
        ) : filteredReleases.length === 0 ? (
          <div className="p-12 rounded-2xl bg-[#090e1a] border border-slate-800 text-center space-y-3">
            <Disc3 className="w-10 h-10 text-slate-600 mx-auto" />
            <div className="text-sm font-semibold text-white">No releases found</div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Start a new multi-step distribution release or adjust your status filter.
            </p>
            <button
              onClick={() => {
                resetWizardState();
                navigate('/dashboard/releases/new');
              }}
              className="px-5 py-2.5 bg-lime-500 hover:bg-lime-400 text-slate-950 rounded-xl text-xs font-bold"
            >
              Start Release Submission
            </button>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#090e1a] border border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-3.5 px-4 font-semibold">Release</th>
                  <th className="py-3.5 px-4 font-semibold">Format / Tracks</th>
                  <th className="py-3.5 px-4 font-semibold">UPC / ID</th>
                  <th className="py-3.5 px-4 font-semibold">Release Date</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredReleases.map(r => {
                  const badge = getStatusBadgeStyle(r.status);
                  const editable = badge.label === 'Draft' || badge.label === 'Changes Requested';
                  return (
                    <tr key={r.id} className="hover:bg-slate-800/20 transition-colors">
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
                            <div className="font-semibold text-white truncate max-w-[220px]">{r.title}</div>
                            <div className="text-[11px] text-slate-400 truncate max-w-[220px]">
                              {r.artist || 'Artist TBD'} · {r.primaryGenre || 'Genre TBD'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-300 tabular-nums">
                        {r.type} · {r.tracks?.length || 0} track(s)
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-400 tabular-nums">
                        <div>{r.upc || 'Pending'}</div>
                        <div className="text-[10px] text-slate-500">{r.id}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-300 tabular-nums whitespace-nowrap">
                        {r.digitalReleaseDate || r.releaseDate || 'TBD'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        {editable && (
                          <button
                            onClick={() => navigate(`/dashboard/releases/edit/${r.id}`)}
                            className="px-3 py-1.5 rounded-lg bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold"
                          >
                            {badge.label === 'Changes Requested' ? 'Fix & Resubmit' : 'Continue Draft'}
                          </button>
                        )}
                        <button
                          onClick={() => navigate(`/dashboard/releases/${r.id}`)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold"
                        >
                          Details
                        </button>
                        {badge.label === 'Draft' && (
                          <button
                            onClick={() => handleDeleteDraft(r.id)}
                            disabled={deletingDraftId === r.id}
                            className="p-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/50 border border-rose-800/50 text-rose-300"
                            title="Delete Draft"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};
