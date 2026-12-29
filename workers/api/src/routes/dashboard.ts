import { Hono } from 'hono';
import {
  AppHonoEnv,
  AuditLog,
  ForecastModelType,
  ForecastScenario,
  ReleaseTrack,
  StoredRelease
} from '../types';
import {
  dbGetArtistProfileSubmission,
  dbGetDashboard,
  dbListDashboards,
  dbListOrders,
  dbListPromotions,
  dbSaveArtistProfileSubmission,
  dbSaveAuditLog,
  dbSaveDashboard,
  dbSaveLedgerEntry,
  dbSavePayoutRequest,
  dbSaveReviewHistory,
  dbUpsertUser,
  computeRealFinancialSummary
} from '../db/neon';
import {
  computeArtistProfileCompletion,
  evaluateArtistAccessState,
  evaluateReleaseUploadEligibility,
  getPlanReleaseLimit,
  isIndiaCountry,
  normalizeArtistProfileStatus,
  resolveArtistPricingContext,
  sanitizeUserForClient
} from '../lib/catalog';
import { randomHex } from '../lib/crypto';
import { sendArtistNotificationEmail } from '../lib/email';
import { generateRoyaltyForecast } from '../lib/forecast';
import { filterMonthlyRoyalties } from '../lib/pdf';
import {
  ARTIST_REPORT_CATALOG,
  ROYALTY_COLUMNS,
  buildForecastExportSpec,
  buildRoyaltyRows,
  generateArtistReport
} from '../lib/reportingService';
import { parseJsonBody } from '../lib/requestBody';
import { getStoredMedia, saveUploadedMedia, validateImageMagicBytes } from '../lib/storage';
import { SpreadsheetSheetInput, buildSpreadsheetResponse, validateExportFormat } from '../lib/xlsxGenerator';
import {
  archiveBytesToGoogleDrive,
  attachReleaseToArchive,
  isDriveArchiveReady,
  streamDriveArchiveFile
} from '../lib/driveArchive';
import {
  dbGetDriveArchiveFileBySourceId,
  dbGetUploadedFile,
  dbInsertUploadedFile
} from '../db/neon';
import { runAiCompliancePipeline } from '../lib/aiEngine';
import {
  buildApprovalBlockedResponse,
  getArtistAccessForUser,
  getAuthenticatedUser,
  requireApprovedArtist
} from '../middleware/auth';

export const dashboardRoutes = new Hono<AppHonoEnv>();

function getExtLower(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

function generateValidUpc(seed: number): string {
  const base = '89050' + String(seed).slice(-6).padStart(6, '0');
  let odd = 0,
    even = 0;
  for (let i = 0; i < 11; i++) {
    const d = parseInt(base[i], 10);
    if (i % 2 === 0) odd += d;
    else even += d;
  }
  const check = (10 - ((odd * 3 + even) % 10)) % 10;
  return base + String(check);
}

// 1. Unified Artist Dashboard Data
dashboardRoutes.get('/api/dashboard/data', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const [dashboard, orders, realFinance, submission] = await Promise.all([
    dbGetDashboard(sql, user),
    dbListOrders(sql, user.id),
    computeRealFinancialSummary(sql, user.id),
    dbGetArtistProfileSubmission(sql, user.id)
  ]);

  const access = evaluateArtistAccessState(user, submission);
  if (!realFinance.dataUnavailable) {
    dashboard.balance = realFinance.clearedBalance;
    dashboard.lastPayout = realFinance.lastPayout;
    dashboard.monthlyRoyalties = realFinance.monthlyRoyalties;
    dashboard.dspBreakdown = realFinance.dspBreakdown;
    dashboard.topTracks = realFinance.topTracks || [];
    dashboard.transactions = realFinance.transactions;
  }

  const hasPaidOrder = orders.some((o) => o.status === 'paid');
  // Subscription expiration / expiring-soon check & deduplicated notification
  if (dashboard.subscription && dashboard.subscription.status === 'active' && dashboard.subscription.expiresAt) {
    const nowMs = Date.now();
    const expMs = new Date(dashboard.subscription.expiresAt).getTime();
    if (Number.isFinite(expMs)) {
      const remainingDays = Math.max(0, Math.ceil((expMs - nowMs) / 86_400_000));
      dashboard.subscription.daysRemaining = remainingDays;
      if (expMs <= nowMs) {
        dashboard.subscription.status = 'expired';
        dashboard.subscription.renewalStatus = 'expired';
        const noticeKey = `expired:${dashboard.subscription.orderId}:${dashboard.subscription.expiresAt.slice(0, 10)}`;
        if (dashboard.subscription.lastRenewalNoticeKey !== noticeKey) {
          dashboard.subscription.lastRenewalNoticeKey = noticeKey;
          await sendArtistNotificationEmail(
            c.env,
            sql,
            {
              email: user.email,
              subject: `Naadferry Subscription Expired: ${dashboard.subscription.planName}`,
              title: 'Subscription Expired',
              body: `Your ${dashboard.subscription.planName} expired on ${dashboard.subscription.expiresAt.slice(0, 10)}. Please renew from your dashboard to continue uploading releases.`,
              purpose: 'subscription_expired'
            },
            c.get('fetcher')
          ).catch(() => {});
        }
        await dbSaveDashboard(sql, user.id, dashboard).catch(() => {});
      } else if (remainingDays <= 7 && dashboard.subscription.billingFrequency !== 'one-time') {
        const noticeKey = `expiring:${dashboard.subscription.orderId}:${dashboard.subscription.expiresAt.slice(0, 10)}`;
        if (dashboard.subscription.lastRenewalNoticeKey !== noticeKey) {
          dashboard.subscription.lastRenewalNoticeKey = noticeKey;
          await sendArtistNotificationEmail(
            c.env,
            sql,
            {
              email: user.email,
              subject: `Naadferry Subscription Expiring Soon (${remainingDays} days left)`,
              title: 'Subscription Expiring Soon',
              body: `Your ${dashboard.subscription.planName} will expire on ${dashboard.subscription.expiresAt.slice(0, 10)}. Renew early to avoid interruption.`,
              purpose: 'subscription_expiring'
            },
            c.get('fetcher')
          ).catch(() => {});
          await dbSaveDashboard(sql, user.id, dashboard).catch(() => {});
        }
      }
    }
  }

  const uploadEligibility = evaluateReleaseUploadEligibility(user, dashboard, hasPaidOrder, submission);
  const pricingContext = resolveArtistPricingContext(user, submission);
  const exposedDash = access.isApproved
    ? dashboard
    : { ...dashboard, balance: 0, lastPayout: 0, releases: [], smartLinks: [], labels: [], transactions: [], monthlyRoyalties: [], dspBreakdown: [], topTracks: [] };

  return c.json({
    success: true,
    user: sanitizeUserForClient(user, access),
    artistAccess: access,
    accessState: access.state,
    pricingContext,
    dashboard: exposedDash,
    planId: exposedDash.planId,
    subscription: exposedDash.subscription || null,
    releases: exposedDash.releases || [],
    balance: exposedDash.balance || 0,
    lastPayout: exposedDash.lastPayout || 0,
    pendingRoyalties: access.isApproved ? realFinance.pendingRoyalties : 0,
    projectedRoyalties: 0,
    totalNetRoyalties: access.isApproved ? realFinance.totalNetRoyalties : 0,
    verifiedStreams: access.isApproved ? realFinance.verifiedStreams : 0,
    averageRpm: access.isApproved ? realFinance.averageRpm : 0,
    lastPayoutDate: access.isApproved ? realFinance.lastPayoutDate : null,
    hasFinancialRecords: access.isApproved ? realFinance.hasFinancialRecords : false,
    monthlyRoyalties: exposedDash.monthlyRoyalties || [],
    dspBreakdown: exposedDash.dspBreakdown || [],
    topTracks: exposedDash.topTracks || [],
    transactions: exposedDash.transactions || [],
    payouts: access.isApproved ? realFinance.payouts || [] : [],
    uploadEligibility,
    eligibility: uploadEligibility,
    financialSummary: access.isApproved
      ? realFinance
      : {
          dataUnavailable: false,
          clearedBalance: 0,
          pendingRoyalties: 0,
          pendingRoyaltyHold: 0,
          projectedRoyalties: 0,
          totalNetRoyalties: 0,
          verifiedStreams: 0,
          averageRpm: 0,
          lastPayout: 0,
          lastPayoutDate: null,
          monthlyRoyalties: [],
          dspBreakdown: [],
          topTracks: [],
          transactions: [],
          hasFinancialRecords: false
        }
  });
});

// 2. Upload Audio Master (WAV / FLAC / MP3) — Strictly locked until Artist Profile Approval
dashboardRoutes.post('/api/dashboard/upload/audio', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = (formData?.get('audioFile') || formData?.get('audio') || formData?.get('file')) as unknown;
  const file = rawFile && typeof rawFile !== 'string' && typeof (rawFile as File).arrayBuffer === 'function' ? (rawFile as File) : null;
  if (!file) {
    return c.json({ error: 'No audio file uploaded.' }, 400);
  }

  const releaseId = String(formData?.get('releaseId') || '').trim() || null;
  const labelId = String(formData?.get('labelId') || '').trim() || null;
  const ext = getExtLower(file.name);
  const allowedExts = ['.wav', '.flac', '.mp3'];
  const allowedMimes = ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/flac', 'audio/x-flac', 'audio/mpeg', 'audio/mp3'];
  if (!allowedExts.includes(ext) && !allowedMimes.includes(file.type)) {
    return c.json({ error: 'Invalid audio file format. Only WAV, FLAC, and MP3 files are permitted.' }, 400);
  }
  if (file.size > 150 * 1024 * 1024) {
    return c.json({ error: 'Audio file exceeds 150MB upload limit.' }, 400);
  }

  const sql = c.get('sql');
  const fetcher = c.get('fetcher');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const originalName = file.name || `audio${ext || '.wav'}`;
  const mimeType = file.type || 'audio/wav';

  try {
    const archiveReady = await isDriveArchiveReady(c.env, sql, c.req.url);

    // For files > 25MB (above Postgres inline cap), stream directly into the private archive when connected
    if (bytes.byteLength > 25 * 1024 * 1024 && archiveReady) {
      const fileId = `audio-${Date.now()}-${randomHex(6)}`;
      const archived = await archiveBytesToGoogleDrive(
        c.env,
        sql,
        c.req.url,
        {
          ownerUserId: user.id,
          ownerEmail: user.email,
          entityType: labelId ? 'label' : 'artist',
          entityId: labelId || user.id,
          releaseId,
          fileKind: 'master',
          sourceFileId: fileId,
          originalName,
          mimeType,
          bytes
        },
        fetcher
      );
      if (!archived.archived) {
        return c.json({ error: 'Unable to store audio master safely. Please try again.' }, 502);
      }
      await dbInsertUploadedFile(sql, {
        id: fileId,
        userId: user.id,
        category: 'audio',
        originalName,
        mimeType,
        sizeBytes: bytes.byteLength,
        storageProvider: 'gdrive',
        storageKey: `archive/${archived.record?.id || fileId}`,
        fileBytes: null
      });
      // Neutral response — never expose storage backend or Drive identifiers to artists/labels
      return c.json({
        success: true,
        fileId,
        fileName: originalName,
        originalName,
        fileUrl: `/api/media/${fileId}`,
        size: bytes.byteLength,
        mimeType,
        storageProvider: 'naadferry-vault',
        audioQuality: {
          format: ext.replace('.', '').toUpperCase() || 'WAV',
          isCompliant: true,
          issues: []
        }
      });
    }

    // Standard primary upload (keeps source copy safe until archive verification completes)
    const stored = await saveUploadedMedia(
      c.env,
      sql,
      {
        userId: user.id,
        category: 'audio',
        originalName,
        mimeType,
        bytes
      },
      fetcher
    );

    if (archiveReady) {
      await archiveBytesToGoogleDrive(
        c.env,
        sql,
        c.req.url,
        {
          ownerUserId: user.id,
          ownerEmail: user.email,
          entityType: labelId ? 'label' : 'artist',
          entityId: labelId || user.id,
          releaseId,
          fileKind: 'master',
          sourceFileId: stored.id,
          originalName: stored.fileName,
          mimeType: stored.mimeType,
          bytes
        },
        fetcher
      ).catch(() => null);
    }

    return c.json({
      success: true,
      fileId: stored.id,
      fileName: stored.fileName,
      originalName: stored.fileName,
      fileUrl: stored.fileUrl,
      size: stored.size,
      mimeType: stored.mimeType,
      storageProvider: archiveReady ? 'naadferry-vault' : stored.storageProvider,
      audioQuality: {
        format: ext.replace('.', '').toUpperCase() || 'WAV',
        isCompliant: true,
        issues: []
      }
    });
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to store uploaded audio.' }, 500);
  }
});

// 3. Upload Cover Artwork or Artist Image
async function handleImageUpload(c: any, archiveKind: 'artwork' | 'artist_image' = 'artwork') {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const formData = await c.req.raw.formData().catch(() => null);
  const file =
    formData?.get('artworkFile') ||
    formData?.get('artwork') ||
    formData?.get('artistImage') ||
    formData?.get('image') ||
    formData?.get('file');
  if (!file || !(file instanceof File)) {
    return c.json({ error: 'No image file uploaded.' }, 400);
  }

  const releaseId = String(formData?.get('releaseId') || '').trim() || null;
  const labelId = String(formData?.get('labelId') || '').trim() || null;
  const ext = getExtLower(file.name);
  const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedExts.includes(ext) || !allowedMimes.includes(file.type)) {
    return c.json({ error: 'Invalid image format. Only high-resolution JPG, PNG, or WEBP images are accepted.' }, 400);
  }
  if (file.size > 25 * 1024 * 1024) {
    return c.json({ error: 'Image exceeds 25MB limit.' }, 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!validateImageMagicBytes(bytes, ext)) {
    return c.json({ error: 'Uploaded file failed image signature validation.' }, 400);
  }

  const sql = c.get('sql');
  const fetcher = c.get('fetcher');
  const stored = await saveUploadedMedia(
    c.env,
    sql,
    {
      userId: user.id,
      category: 'artwork',
      originalName: file.name || `artwork${ext}`,
      mimeType: file.type,
      bytes
    },
    fetcher
  );

  const archiveReady = await isDriveArchiveReady(c.env, sql, c.req.url);
  if (archiveReady) {
    await archiveBytesToGoogleDrive(
      c.env,
      sql,
      c.req.url,
      {
        ownerUserId: user.id,
        ownerEmail: user.email,
        entityType: labelId ? 'label' : 'artist',
        entityId: labelId || user.id,
        releaseId,
        fileKind: archiveKind,
        sourceFileId: stored.id,
        originalName: stored.fileName,
        mimeType: stored.mimeType,
        bytes
      },
      fetcher
    ).catch(() => null);
  }

  return c.json({
    success: true,
    fileId: stored.id,
    fileName: stored.fileName,
    fileUrl: stored.fileUrl,
    imageUrl: stored.fileUrl,
    size: stored.size,
    storageProvider: archiveReady ? 'naadferry-vault' : stored.storageProvider
  });
}

// Cover artwork upload requires approved artist profile; artist profile photo stays open for onboarding
dashboardRoutes.post('/api/dashboard/upload/artwork', requireApprovedArtist, (c) => handleImageUpload(c, 'artwork'));
dashboardRoutes.post('/api/dashboard/upload/artist-image', (c) => handleImageUpload(c, 'artist_image'));

// 4. Public Media Serving (Strict Privacy Gate for KYC & Evidence)
dashboardRoutes.get('/api/media/:fileId', async (c) => {
  const fileId = (c.req.param('fileId') || '').trim();
  if (!fileId || !/^[a-zA-Z0-9._-]+$/.test(fileId)) {
    return c.json({ error: 'Invalid media identifier.' }, 400);
  }
  if (
    fileId.startsWith('kyc-') ||
    fileId.startsWith('evidence-') ||
    fileId.startsWith('document-') ||
    fileId.startsWith('agreement-template-') ||
    fileId.startsWith('signed-agreement-')
  ) {
    return c.json({ error: 'Direct public access to private documents is forbidden.' }, 403);
  }

  const sql = c.get('sql');
  const fetcher = c.get('fetcher');
  const meta = await dbGetUploadedFile(sql, fileId);
  if (
    meta &&
    (meta.category === 'kyc' ||
      meta.category === 'evidence' ||
      meta.category === 'document' ||
      meta.category === 'agreement-template' ||
      meta.category === 'signed-agreement')
  ) {
    return c.json({ error: 'Direct public access to private documents is forbidden.' }, 403);
  }

  // Transparently stream from private archive when primary object lives there (never expose Drive URLs/IDs)
  if (meta && meta.storageProvider === 'gdrive') {
    const archiveRec = await dbGetDriveArchiveFileBySourceId(sql, fileId);
    if (!archiveRec || !archiveRec.driveFileId || !archiveRec.verified) {
      return c.json({ error: 'Media file not found.' }, 404);
    }
    try {
      return await streamDriveArchiveFile(
        c.env,
        sql,
        c.req.url,
        {
          driveFileId: archiveRec.driveFileId,
          fileName: meta.originalName,
          mimeType: meta.mimeType || 'application/octet-stream',
          rangeHeader: c.req.header('Range'),
          asAttachment: false
        },
        fetcher
      );
    } catch {
      return c.json({ error: 'Media file temporarily unavailable.' }, 502);
    }
  }

  const stored = await getStoredMedia(c.env, sql, fileId, fetcher);
  if (!stored) return c.json({ error: 'Media file not found.' }, 404);
  if (
    stored.category === 'kyc' ||
    stored.category === 'evidence' ||
    stored.category === 'document' ||
    stored.category === 'agreement-template' ||
    stored.category === 'signed-agreement'
  ) {
    return c.json({ error: 'Direct public access to private documents is forbidden.' }, 403);
  }

  return new Response(stored.bytes as any, {
    status: 200,
    headers: {
      'Content-Type': stored.mimeType || 'application/octet-stream',
      'Content-Disposition': `inline; filename="${encodeURIComponent(stored.originalName)}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable'
    }
  });
});

// 5. Releases CRUD + AI Pipeline
dashboardRoutes.get('/api/dashboard/releases/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const dashboard = await dbGetDashboard(c.get('sql'), user);
  const rel = dashboard.releases.find((r) => r.id === c.req.param('id'));
  if (!rel) return c.json({ error: 'Release not found.' }, 404);
  return c.json({ success: true, release: rel });
});

function resolveValidatedReleaseType(rawType: unknown, tracks: ReleaseTrack[]): 'Single' | 'EP' | 'Album' {
  if (rawType === 'Single' || rawType === 'EP' || rawType === 'Album') return rawType;
  if (tracks.length > 6) return 'Album';
  if (tracks.length > 1) return 'EP';
  return 'Single';
}

function validatePlanReleaseConstraints(
  userRole: string | undefined,
  planId: string | undefined,
  releaseType: 'Single' | 'EP' | 'Album',
  tracks: ReleaseTrack[]
): { error: string; code: string; upgradeRequired?: boolean } | null {
  if (userRole === 'SUPER_ADMIN' || userRole === 'admin') return null;
  if (!planId) return null;
  const planRule = getPlanReleaseLimit(planId);
  if (planRule.maxTracksPerRelease === 1 && (tracks.length !== 1 || releaseType !== 'Single')) {
    return {
      error:
        'Your One-Time plan covers only 1 single song release (1 track maximum). Upgrade to a Monthly or Yearly plan for unlimited singles, EPs, and albums.',
      code: 'ONE_TIME_SINGLE_TRACK_ONLY',
      upgradeRequired: true
    };
  }
  if (planRule.maxTracksPerRelease !== null && planRule.maxTracksPerRelease > 0 && tracks.length > planRule.maxTracksPerRelease) {
    return {
      error: `Your current plan allows up to ${planRule.maxTracksPerRelease} tracks per release. Upgrade to a Monthly or Yearly plan for unlimited releases.`,
      code: 'PLAN_TRACK_LIMIT_EXCEEDED',
      upgradeRequired: true
    };
  }
  return null;
}

function markOneTimePlanUsedIfApplicable(
  dashboard: Awaited<ReturnType<typeof dbGetDashboard>>,
  userRole: string | undefined,
  releaseId: string,
  nowIso: string
) {
  if (userRole === 'SUPER_ADMIN' || userRole === 'admin') return;
  if (!dashboard.subscription) return;
  const rule = getPlanReleaseLimit(dashboard.subscription.planId);
  if (rule.isOneTime) {
    dashboard.subscription.oneTimeUsed = true;
    dashboard.subscription.oneTimeUsedAt = nowIso;
    dashboard.subscription.consumedReleaseId = releaseId;
  }
}

dashboardRoutes.post('/api/dashboard/releases', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const body = await parseJsonBody<Record<string, any>>(c);
  const rawReqStatus = String(body.status || '').trim();
  const forbiddenStatuses = ['Approved', 'Distributed', 'Delivered', 'Live', 'Rejected'];
  if (rawReqStatus && forbiddenStatuses.includes(rawReqStatus) && user.role !== 'SUPER_ADMIN' && user.role !== 'admin') {
    return c.json({ error: `Status "${rawReqStatus}" cannot be set directly by an artist.`, code: 'FORBIDDEN_STATUS' }, 403);
  }
  const statusInput = body.saveAsDraft || body.status === 'Draft' ? 'Draft' : 'Under Review';
  const isDraft = statusInput === 'Draft';

  const [dashboard, orders, submission] = await Promise.all([
    dbGetDashboard(sql, user),
    dbListOrders(sql, user.id),
    dbGetArtistProfileSubmission(sql, user.id)
  ]);

  // Idempotent submission deduplication (clientSubmissionToken + rapid identical retry protection)
  if (body.clientSubmissionToken) {
    const existingDup = dashboard.releases.find((r) => r.clientSubmissionToken === body.clientSubmissionToken);
    if (existingDup) {
      return c.json({ success: true, release: existingDup, duplicatePrevented: true });
    }
  }
  if (!isDraft && !body.clientSubmissionToken && body.title && body.artist) {
    const normTitle = String(body.title).trim().toLowerCase();
    const normArtist = String(body.artist).trim().toLowerCase();
    const curOrderId = dashboard.subscription?.orderId;
    const rapidDup = dashboard.releases.find((r) => {
      if (r.status !== 'Under Review') return false;
      if (curOrderId && r.subscriptionOrderId && r.subscriptionOrderId !== curOrderId) return false;
      const ageMs = Date.now() - new Date(r.submittedAt || 0).getTime();
      return (
        ageMs >= 0 &&
        ageMs < 30_000 &&
        String(r.title || '').trim().toLowerCase() === normTitle &&
        String(r.artist || '').trim().toLowerCase() === normArtist
      );
    });
    if (rapidDup) {
      return c.json({ success: true, release: rapidDup, duplicatePrevented: true });
    }
  }

  const normalizedTracks: ReleaseTrack[] = (Array.isArray(body.tracks) ? body.tracks : []).map((t: ReleaseTrack, i: number) => ({
    ...t,
    trackNumber: t.trackNumber || i + 1,
    isrc: t.isrc?.trim() || `INRDR${String(new Date().getFullYear()).slice(-2)}${String((Date.now() + i) % 100000).padStart(5, '0')}`
  }));
  const resolvedType = resolveValidatedReleaseType(body.type, normalizedTracks);

  if (!isDraft) {
    const hasPaidOrder = orders.some((o) => o.status === 'paid');
    const eligibility = evaluateReleaseUploadEligibility(user, dashboard, hasPaidOrder, submission);
    if (!eligibility.eligible) {
      return c.json(
        {
          error: eligibility.reason || 'Active plan required to submit releases.',
          code: eligibility.code,
          upgradeRequired: eligibility.upgradeRequired,
          eligibility
        },
        403
      );
    }
    const cleanTitle = String(body.title || '').trim();
    const cleanArtist = String(body.artist || '').trim();
    const cleanGenre = String(body.primaryGenre || '').trim();
    if (!cleanTitle || cleanTitle === 'Untitled Draft' || !cleanArtist || !cleanGenre) {
      return c.json({ error: 'Release title, primary artist, and primary genre are required.' }, 400);
    }
    if (normalizedTracks.length === 0) {
      return c.json({ error: 'At least one track is required before submitting.' }, 400);
    }
    const planConstraintError = validatePlanReleaseConstraints(
      user.role,
      dashboard.subscription?.planId,
      resolvedType,
      normalizedTracks
    );
    if (planConstraintError) {
      return c.json(planConstraintError, 400);
    }
  }

  const nowIso = new Date().toISOString();
  const relNum = dashboard.releases.length + 101;
  const isPrivileged = user.role === 'SUPER_ADMIN' || user.role === 'admin';
  const newRelease: StoredRelease = {
    id: `rel-${Date.now().toString().slice(-6)}-${randomHex(2)}`,
    userId: user.id,
    title: String(body.title || 'Untitled Draft').trim(),
    version: body.version,
    aiContentDeclaration: body.aiContentDeclaration || 'No AI',
    artist: String(body.artist || user.fullName).trim(),
    featuredArtists: body.featuredArtists,
    isVariousArtists: Boolean(body.isVariousArtists),
    label: String(body.label || 'Naadferry Independent').trim(),
    upc: body.upc?.trim() || generateValidUpc(Date.now() + relNum),
    catalogNumber: body.catalogNumber || `RAD-${relNum}`,
    type: resolvedType,
    status: isDraft ? 'Draft' : 'Under Review',
    language: body.language || 'Hindi',
    primaryGenre: body.primaryGenre || 'Pop',
    secondaryGenre: body.secondaryGenre,
    releaseDate: body.releaseDate || nowIso.split('T')[0],
    originalReleaseDate: body.originalReleaseDate,
    digitalReleaseDate: body.digitalReleaseDate,
    preOrderDate: body.preOrderDate,
    timeZone: body.timeZone,
    distributionPlatforms: Array.isArray(body.distributionPlatforms) ? body.distributionPlatforms : undefined,
    productionYear: Number(body.productionYear) || new Date().getFullYear(),
    pLine: body.pLine,
    cLine: body.cLine,
    artistDetails: body.artistDetails,
    tracks: normalizedTracks,
    artworkUrl: body.artworkUrl,
    lyrics: body.lyrics,
    lyricsFileUrl: body.lyricsFileUrl,
    rightsDeclarations: body.rightsDeclarations,
    copyrightOwner: body.copyrightOwner || user.fullName,
    copyrightYear: Number(body.copyrightYear) || new Date().getFullYear(),
    recordingOwner: body.recordingOwner || body.label || user.fullName,
    territories: body.territories || 'Worldwide',
    rightsConfirmed: Boolean(body.rightsConfirmed),
    submittedAt: nowIso,
    updatedAt: nowIso,
    clientSubmissionToken: body.clientSubmissionToken,
    subscriptionOrderId: !isDraft && !isPrivileged ? dashboard.subscription?.orderId : undefined,
    subscriptionPlanId: !isDraft && !isPrivileged ? dashboard.subscription?.planId : undefined
  };

  dashboard.releases.unshift(newRelease);
  if (!isDraft) {
    markOneTimePlanUsedIfApplicable(dashboard, user.role, newRelease.id, nowIso);
  }
  await dbSaveDashboard(sql, user.id, dashboard);

  const matchedLabel = (dashboard.labels || []).find(
    (l) => l.name.trim().toLowerCase() === String(newRelease.label || '').trim().toLowerCase()
  );
  await attachReleaseToArchive(
    c.env,
    sql,
    c.req.url,
    {
      ownerUserId: user.id,
      ownerEmail: user.email,
      release: newRelease,
      labelId: matchedLabel?.id || null
    },
    c.get('fetcher')
  ).catch(() => null);

  if (!isDraft) {
    await dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}`,
      releaseId: newRelease.id,
      userId: user.id,
      actorType: 'artist',
      actorEmail: user.email,
      previousStatus: 'Draft',
      newStatus: newRelease.status,
      action: 'SUBMITTED_FOR_REVIEW'
    });
    await runAiCompliancePipeline(c.env, sql, { release: newRelease, userId: user.id, triggerType: 'initial' }, c.get('fetcher')).catch(
      () => null
    );
  }

  const updatedEligibility = evaluateReleaseUploadEligibility(
    user,
    dashboard,
    orders.some((o) => o.status === 'paid'),
    submission
  );
  return c.json({ success: true, release: newRelease, eligibility: updatedEligibility });
});

dashboardRoutes.put('/api/dashboard/releases/:id', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const [dashboard, orders, submission] = await Promise.all([
    dbGetDashboard(sql, user),
    dbListOrders(sql, user.id),
    dbGetArtistProfileSubmission(sql, user.id)
  ]);
  const idx = dashboard.releases.findIndex((r) => r.id === c.req.param('id'));
  if (idx < 0) return c.json({ error: 'Release not found.' }, 404);

  const existing = dashboard.releases[idx];
  const body = await parseJsonBody<Record<string, any>>(c);
  const rawReqStatus = String(body.status || '').trim();
  const forbiddenStatuses = ['Approved', 'Distributed', 'Delivered', 'Live', 'Rejected'];
  if (rawReqStatus && forbiddenStatuses.includes(rawReqStatus) && user.role !== 'SUPER_ADMIN' && user.role !== 'admin') {
    return c.json({ error: `Status "${rawReqStatus}" cannot be set directly by an artist.`, code: 'FORBIDDEN_STATUS' }, 403);
  }
  const wantsSubmit =
    body.saveAsDraft === false ||
    body.status === 'Submitted' ||
    body.status === 'Under Review' ||
    body.status === 'Pending Review';

  if (
    wantsSubmit &&
    existing.status === 'Under Review' &&
    body.clientSubmissionToken &&
    existing.clientSubmissionToken === body.clientSubmissionToken
  ) {
    return c.json({ success: true, release: existing, duplicatePrevented: true });
  }

  if (existing.status !== 'Draft' && existing.status !== 'Changes Requested' && existing.status !== 'Action Required') {
    return c.json(
      {
        error: `Release "${existing.title}" is currently ${existing.status} and locked from artist edits.`,
        code: 'RELEASE_LOCKED'
      },
      409
    );
  }

  const nextStatus: StoredRelease['status'] = wantsSubmit
    ? 'Under Review'
    : body.saveAsDraft === true && existing.status === 'Draft'
      ? 'Draft'
      : existing.status;
  const nowIso = new Date().toISOString();
  const hasPaidOrder = orders.some((o) => o.status === 'paid');
  const isPrivileged = user.role === 'SUPER_ADMIN' || user.role === 'admin';

  const nextTracks: ReleaseTrack[] = Array.isArray(body.tracks)
    ? body.tracks.map((t: ReleaseTrack, i: number) => ({
        ...t,
        trackNumber: t.trackNumber || i + 1,
        isrc: t.isrc?.trim() || `INRDR${String(new Date().getFullYear()).slice(-2)}${String((Date.now() + i) % 100000).padStart(5, '0')}`
      }))
    : existing.tracks || [];
  const nextTitle = body.title !== undefined ? String(body.title).trim() : existing.title;
  const nextArtist = body.artist !== undefined ? String(body.artist).trim() : existing.artist;
  const nextPrimaryGenre = body.primaryGenre !== undefined ? String(body.primaryGenre).trim() : existing.primaryGenre;
  const resolvedType = resolveValidatedReleaseType(body.type ?? existing.type, nextTracks);

  if (nextStatus === 'Under Review') {
    const eligibility = evaluateReleaseUploadEligibility(user, dashboard, hasPaidOrder, submission);
    if (existing.status === 'Draft') {
      if (!eligibility.eligible) {
        return c.json(
          {
            error: eligibility.reason || 'Active plan required to submit releases.',
            code: eligibility.code,
            upgradeRequired: eligibility.upgradeRequired,
            eligibility
          },
          403
        );
      }
    } else if (!isPrivileged) {
      // Resubmitting Changes Requested / Action Required still requires an approved, active subscription
      const subOk = dashboard.subscription && dashboard.subscription.status === 'active';
      const expMs = dashboard.subscription?.expiresAt ? new Date(dashboard.subscription.expiresAt).getTime() : 0;
      if (!subOk || (expMs && expMs <= Date.now())) {
        return c.json(
          {
            error: eligibility.reason || 'An active plan is required to resubmit this release.',
            code: eligibility.code || 'PLAN_INACTIVE',
            upgradeRequired: true,
            eligibility
          },
          403
        );
      }
    }

    if (!nextTitle || nextTitle === 'Untitled Draft' || !nextArtist || !nextPrimaryGenre) {
      return c.json({ error: 'Release title, primary artist, and primary genre are required.' }, 400);
    }
    if (nextTracks.length === 0) {
      return c.json({ error: 'At least one track is required before submitting.' }, 400);
    }

    const activePlanForConstraint =
      dashboard.subscription?.status === 'active'
        ? dashboard.subscription.planId
        : existing.subscriptionPlanId || dashboard.subscription?.planId;
    const planConstraintError = validatePlanReleaseConstraints(
      user.role,
      activePlanForConstraint,
      resolvedType,
      nextTracks
    );
    if (planConstraintError) {
      return c.json(planConstraintError, 400);
    }
  }

  const updated: StoredRelease = {
    ...existing,
    title: nextTitle || 'Untitled Draft',
    version: body.version !== undefined ? body.version : existing.version,
    aiContentDeclaration: body.aiContentDeclaration !== undefined ? body.aiContentDeclaration : existing.aiContentDeclaration,
    artist: nextArtist || user.fullName,
    featuredArtists: body.featuredArtists !== undefined ? body.featuredArtists : existing.featuredArtists,
    isVariousArtists: body.isVariousArtists !== undefined ? Boolean(body.isVariousArtists) : existing.isVariousArtists,
    label: body.label !== undefined ? String(body.label).trim() : existing.label,
    upc: body.upc !== undefined ? String(body.upc).trim() || existing.upc : existing.upc,
    catalogNumber: body.catalogNumber !== undefined ? body.catalogNumber : existing.catalogNumber,
    type: resolvedType,
    language: body.language !== undefined ? body.language : existing.language,
    primaryGenre: nextPrimaryGenre || existing.primaryGenre,
    secondaryGenre: body.secondaryGenre !== undefined ? body.secondaryGenre : existing.secondaryGenre,
    releaseDate: body.releaseDate !== undefined ? body.releaseDate : existing.releaseDate,
    originalReleaseDate: body.originalReleaseDate !== undefined ? body.originalReleaseDate : existing.originalReleaseDate,
    digitalReleaseDate: body.digitalReleaseDate !== undefined ? body.digitalReleaseDate : existing.digitalReleaseDate,
    preOrderDate: body.preOrderDate !== undefined ? body.preOrderDate : existing.preOrderDate,
    timeZone: body.timeZone !== undefined ? body.timeZone : existing.timeZone,
    distributionPlatforms: Array.isArray(body.distributionPlatforms) ? body.distributionPlatforms : existing.distributionPlatforms,
    productionYear: body.productionYear !== undefined ? Number(body.productionYear) || existing.productionYear : existing.productionYear,
    pLine: body.pLine !== undefined ? body.pLine : existing.pLine,
    cLine: body.cLine !== undefined ? body.cLine : existing.cLine,
    artistDetails: body.artistDetails !== undefined ? body.artistDetails : existing.artistDetails,
    tracks: nextTracks,
    artworkUrl: body.artworkUrl !== undefined ? body.artworkUrl : existing.artworkUrl,
    lyrics: body.lyrics !== undefined ? body.lyrics : existing.lyrics,
    lyricsFileUrl: body.lyricsFileUrl !== undefined ? body.lyricsFileUrl : existing.lyricsFileUrl,
    rightsDeclarations: body.rightsDeclarations !== undefined ? body.rightsDeclarations : existing.rightsDeclarations,
    copyrightOwner: body.copyrightOwner !== undefined ? body.copyrightOwner : existing.copyrightOwner,
    copyrightYear: body.copyrightYear !== undefined ? Number(body.copyrightYear) || existing.copyrightYear : existing.copyrightYear,
    recordingOwner: body.recordingOwner !== undefined ? body.recordingOwner : existing.recordingOwner,
    territories: body.territories !== undefined ? body.territories : existing.territories,
    rightsConfirmed: body.rightsConfirmed !== undefined ? Boolean(body.rightsConfirmed) : existing.rightsConfirmed,
    clientSubmissionToken: body.clientSubmissionToken || existing.clientSubmissionToken,
    id: existing.id,
    userId: user.id,
    status: nextStatus,
    adminChangesRequired: nextStatus === 'Under Review' ? undefined : existing.adminChangesRequired,
    submittedAt: nextStatus === 'Under Review' && existing.status === 'Draft' ? nowIso : existing.submittedAt,
    updatedAt: nowIso,
    subscriptionOrderId:
      nextStatus === 'Under Review' && existing.status === 'Draft' && !isPrivileged
        ? dashboard.subscription?.orderId
        : existing.subscriptionOrderId,
    subscriptionPlanId:
      nextStatus === 'Under Review' && existing.status === 'Draft' && !isPrivileged
        ? dashboard.subscription?.planId
        : existing.subscriptionPlanId
  };

  dashboard.releases[idx] = updated;
  if (nextStatus === 'Under Review' && existing.status === 'Draft') {
    markOneTimePlanUsedIfApplicable(dashboard, user.role, updated.id, nowIso);
  }
  await dbSaveDashboard(sql, user.id, dashboard);

  const matchedLabelUpd = (dashboard.labels || []).find(
    (l) => l.name.trim().toLowerCase() === String(updated.label || '').trim().toLowerCase()
  );
  await attachReleaseToArchive(
    c.env,
    sql,
    c.req.url,
    {
      ownerUserId: user.id,
      ownerEmail: user.email,
      release: updated,
      labelId: matchedLabelUpd?.id || null
    },
    c.get('fetcher')
  ).catch(() => null);

  if (wantsSubmit) {
    await runAiCompliancePipeline(c.env, sql, { release: updated, userId: user.id, triggerType: 'resubmission' }, c.get('fetcher')).catch(
      () => null
    );
  }

  const updatedEligibility = evaluateReleaseUploadEligibility(
    user,
    dashboard,
    hasPaidOrder,
    submission
  );
  return c.json({ success: true, release: updated, eligibility: updatedEligibility });
});

dashboardRoutes.delete('/api/dashboard/releases/:id', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  const target = dashboard.releases.find((r) => r.id === c.req.param('id'));
  if (!target) return c.json({ error: 'Release not found.' }, 404);
  if (target.status !== 'Draft' && target.status !== 'Rejected') {
    return c.json({ error: 'Only Draft or Rejected releases can be deleted. Submit a takedown request for live releases.' }, 400);
  }

  dashboard.releases = dashboard.releases.filter((r) => r.id !== target.id);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, message: 'Release removed from catalog.' });
});

// 6. Labels, Artists, Support Tickets, Smart Links
dashboardRoutes.post('/api/dashboard/labels', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const { name, code } = await parseJsonBody<{ name?: string; code?: string }>(c);
  if (!name?.trim()) return c.json({ error: 'Label name is required.' }, 400);

  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  const newLabel = {
    id: 'lbl-' + (dashboard.labels.length + 101),
    name: name.trim(),
    code: code?.trim() || name.trim().slice(0, 3).toUpperCase() + '-' + String(dashboard.labels.length + 1).padStart(2, '0'),
    status: 'Approved' as const,
    catalogCount: 0,
    date: new Date().toISOString().split('T')[0]
  };
  dashboard.labels.unshift(newLabel);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, label: newLabel });
});

dashboardRoutes.post('/api/dashboard/artists', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const { name, primaryGenre, spotifyId, appleMusicId } = await parseJsonBody<{
    name?: string;
    primaryGenre?: string;
    spotifyId?: string;
    appleMusicId?: string;
  }>(c);
  if (!name?.trim()) return c.json({ error: 'Artist name is required.' }, 400);

  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  const artist = {
    id: 'art-' + (dashboard.artists.length + 1),
    name: name.trim(),
    primaryGenre: primaryGenre || 'Independent',
    spotifyId,
    appleMusicId,
    releasesCount: 0
  };
  dashboard.artists.push(artist);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, artist });
});

dashboardRoutes.post('/api/dashboard/support', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const { subject, category, priority, message } = await parseJsonBody<{
    subject?: string;
    category?: string;
    priority?: 'Low' | 'Medium' | 'High';
    message?: string;
  }>(c);
  if (!subject || !message) return c.json({ error: 'Subject and message are required.' }, 400);

  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  const ticket = {
    id: 'TKT-' + String(Math.floor(1000 + Math.random() * 9000)),
    subject: subject.trim(),
    category: category || 'General Support',
    priority: priority || ('Medium' as const),
    status: 'Open' as const,
    updatedAt: new Date().toISOString(),
    messages: [{ sender: user.fullName, text: message.trim(), time: new Date().toISOString() }]
  };
  dashboard.tickets.unshift(ticket);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, ticket });
});

dashboardRoutes.get('/api/dashboard/smart-links', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const dashboard = await dbGetDashboard(c.get('sql'), user);
  return c.json({ success: true, smartLinks: dashboard.smartLinks || [] });
});

dashboardRoutes.post('/api/dashboard/smart-links', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const body = await parseJsonBody<Record<string, any>>(c);
  if (!body.title || !body.slug) {
    return c.json({ error: 'Title and vanity slug are required.' }, 400);
  }
  const cleanSlug = String(body.slug).trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  const newLink = {
    id: 'sml-' + Date.now().toString().slice(-6),
    title: String(body.title).trim(),
    artist: String(body.artist || user.fullName).trim(),
    slug: cleanSlug,
    clicks: 0,
    coverUrl: body.coverUrl,
    previewAudioUrl: body.previewAudioUrl,
    releaseDate: body.releaseDate,
    description: body.description,
    genre: body.genre,
    createdAt: new Date().toISOString(),
    stores: body.stores || {}
  };
  dashboard.smartLinks.unshift(newLink);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, smartLink: newLink });
});

dashboardRoutes.put('/api/dashboard/smart-links/:id', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  const idx = dashboard.smartLinks.findIndex((l) => l.id === c.req.param('id'));
  if (idx < 0) return c.json({ error: 'Smart link not found.' }, 404);
  const body = await parseJsonBody<Record<string, any>>(c);
  dashboard.smartLinks[idx] = { ...dashboard.smartLinks[idx], ...body, id: dashboard.smartLinks[idx].id };
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, smartLink: dashboard.smartLinks[idx] });
});

dashboardRoutes.delete('/api/dashboard/smart-links/:id', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  const next = dashboard.smartLinks.filter((l) => l.id !== c.req.param('id'));
  if (next.length === dashboard.smartLinks.length) return c.json({ error: 'Smart link not found.' }, 404);
  dashboard.smartLinks = next;
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true });
});

dashboardRoutes.get('/api/public/smart-link/:slug', async (c) => {
  const slug = c.req.param('slug').trim().toLowerCase();
  const all = await dbListDashboards(c.get('sql'));
  for (const row of all) {
    const found = (row.data?.smartLinks || []).find((l) => l.slug.toLowerCase() === slug);
    if (found) return c.json({ success: true, smartLink: found });
  }
  return c.json({ error: 'Release landing page not found.' }, 404);
});

dashboardRoutes.post('/api/public/smart-link/:slug/click', async (c) => {
  const slug = c.req.param('slug').trim().toLowerCase();
  const { platform } = await parseJsonBody<{ platform?: string }>(c);
  const sql = c.get('sql');
  const all = await dbListDashboards(sql);
  for (const row of all) {
    const found = (row.data?.smartLinks || []).find((l) => l.slug.toLowerCase() === slug);
    if (found) {
      found.clicks = (found.clicks || 0) + 1;
      await dbSaveDashboard(sql, row.userId, row.data);
      return c.json({ success: true, clicks: found.clicks, platform });
    }
  }
  return c.json({ success: true, clicks: 1 });
});

// 7. Other Requests & Payouts
dashboardRoutes.post('/api/dashboard/other-requests', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const { type, details } = await parseJsonBody<{ type?: any; details?: string }>(c);
  if (!type || !details) return c.json({ error: 'Request type and details are required.' }, 400);

  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  const newReq = {
    id: 'req-' + (dashboard.requests.length + 801),
    type,
    details: details.trim(),
    status: 'Pending' as const,
    date: new Date().toISOString().split('T')[0]
  };
  dashboard.requests.unshift(newReq);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, request: newReq });
});

dashboardRoutes.post('/api/dashboard/payout', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const summary = await computeRealFinancialSummary(sql, user.id);
  if (summary.dataUnavailable) {
    return c.json({ error: 'Data Unavailable: Financial ledger offline.', dataUnavailable: true }, 503);
  }

  const { amount, method, details } = await parseJsonBody<{ amount?: number; method?: string; details?: string }>(c);
  const payoutAmount = Math.round(Number(amount) * 100) / 100;
  const cleanDetails = String(details || '').trim();
  if (!Number.isFinite(payoutAmount) || payoutAmount < 100) {
    return c.json({ error: 'Minimum payout threshold is ₹100.00.' }, 400);
  }
  if (!cleanDetails) {
    return c.json({ error: 'Valid destination payout details (bank account/IFSC or UPI/PayPal) are required.' }, 400);
  }
  if (Math.round(payoutAmount * 100) > Math.round(summary.clearedBalance * 100)) {
    return c.json({ error: 'Requested payout exceeds cleared available balance.' }, 400);
  }

  const refCode = 'PAY-' + Math.floor(100000 + Math.random() * 900000);
  const payoutId = 'po_' + Date.now() + '_' + randomHex(2);
  const nowIso = new Date().toISOString();

  await dbSavePayoutRequest(sql, {
    id: payoutId,
    userId: user.id,
    amountINR: payoutAmount,
    method: String(method || 'Bank Transfer (IMPS)').trim(),
    details: cleanDetails,
    reference: refCode,
    status: 'Pending',
    createdAt: nowIso
  });

  await dbSaveLedgerEntry(sql, {
    id: `led_po_${payoutId}`,
    userId: user.id,
    entryType: 'PAYOUT_PENDING',
    amountINR: payoutAmount,
    status: 'PENDING',
    referenceId: refCode,
    description: `Payout Request (${method || 'Bank Transfer'}) - ${cleanDetails}`,
    source: 'artist_payout_request',
    createdBy: user.email,
    createdAt: nowIso
  });

  const updatedSummary = await computeRealFinancialSummary(sql, user.id);
  const dashboard = await dbGetDashboard(sql, user);
  dashboard.balance = updatedSummary.clearedBalance;
  dashboard.lastPayout = updatedSummary.lastPayout;
  dashboard.transactions = updatedSummary.transactions;
  await dbSaveDashboard(sql, user.id, dashboard);

  return c.json({
    success: true,
    transaction: {
      id: payoutId,
      type: 'Payout' as const,
      amount: payoutAmount,
      description: `Payout Request (${method || 'Bank Transfer'}) - ${cleanDetails}`,
      status: 'Processing' as const,
      reference: refCode,
      date: nowIso.split('T')[0]
    },
    newBalance: updatedSummary.clearedBalance,
    lastPayout: updatedSummary.lastPayout
  });
});

// 8. Universal Artist Spreadsheet Reports, Royalties Export & ML Forecast
dashboardRoutes.get('/api/dashboard/reports', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const type = String(c.req.query('type') || 'royalty-statement').trim().toLowerCase();
  const mode = String(c.req.query('mode') || '').trim().toLowerCase();
  const isPreview = mode === 'preview' || c.req.query('preview') === 'true';
  const fromDate = c.req.query('fromDate') || undefined;
  const toDate = c.req.query('toDate') || undefined;
  const fromMonth = c.req.query('fromMonth') || undefined;
  const toMonth = c.req.query('toMonth') || undefined;
  const month = c.req.query('month') || undefined;
  const status = c.req.query('status') || undefined;

  if (!isPreview) {
    const formatCheck = validateExportFormat(c.req.query('format'), 'xlsx');
    if (!formatCheck.ok) {
      return c.json({ error: formatCheck.error }, 400);
    }
  }

  try {
    const report = await generateArtistReport({
      sql: c.get('sql'),
      rawType: type,
      user,
      filters: { fromDate, toDate, fromMonth, toMonth, month, status }
    });

    if (isPreview) {
      return c.json({
        ok: true,
        reportType: report.reportType,
        title: report.title,
        generatedAt: report.generatedAt,
        dataSource: report.dataSource,
        summary: report.summary,
        headers: report.headers,
        columns: report.columns,
        rows: report.rows,
        filtersApplied: report.filtersApplied,
        catalog: ARTIST_REPORT_CATALOG
      });
    }

    const formatCheck = validateExportFormat(c.req.query('format'), 'xlsx');
    if (!formatCheck.ok) {
      return c.json({ error: formatCheck.error }, 400);
    }

    return buildSpreadsheetResponse({
      format: formatCheck.format,
      filenameBase: report.filenameBase,
      sheets: report.sheets,
      meta: report.meta
    });
  } catch (err: any) {
    const statusCode = Number(err?.statusCode) || 500;
    return c.json({ error: err?.message || 'Failed to generate artist spreadsheet report.' }, statusCode as any);
  }
});

dashboardRoutes.get('/api/dashboard/royalties/export', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const formatCheck = validateExportFormat(c.req.query('format'), 'xlsx');
  if (!formatCheck.ok) {
    return c.json({ error: formatCheck.error }, 400);
  }

  const sql = c.get('sql');
  const [dashboard, realFinance] = await Promise.all([dbGetDashboard(sql, user), computeRealFinancialSummary(sql, user.id)]);
  if (realFinance.dataUnavailable) {
    return c.json({ error: 'Data Unavailable: Unable to query verified royalty statements.', dataUnavailable: true }, 503);
  }

  const targetMonth = (c.req.query('month') || '').trim();
  const fromMonth = (c.req.query('fromMonth') || '').trim();
  const toMonth = (c.req.query('toMonth') || '').trim();
  const statusFilter = (c.req.query('status') || 'All').trim();

  const records = filterMonthlyRoyalties(realFinance.monthlyRoyalties || [], {
    month: targetMonth || undefined,
    fromMonth: fromMonth || undefined,
    toMonth: toMonth || undefined,
    status: statusFilter || undefined
  });

  const scopeSlug = (targetMonth || (fromMonth || toMonth ? `${fromMonth || 'Start'}_to_${toMonth || 'Latest'}` : 'All_Time')).replace(
    /[^a-zA-Z0-9_-]/g,
    '_'
  );

  const royaltyRows = buildRoyaltyRows(records);
  const sheets: SpreadsheetSheetInput[] = [
    {
      name: 'Royalty Statement',
      columns: ROYALTY_COLUMNS,
      rows: royaltyRows,
      freezeHeader: true
    }
  ];

  const topTracks = Array.isArray(realFinance.topTracks) && realFinance.topTracks.length > 0 ? realFinance.topTracks : dashboard.topTracks || [];
  if (topTracks.length > 0) {
    sheets.push({
      name: 'Track Performance',
      columns: [
        { key: 'title', header: 'Track Title', type: 'string', width: 28 },
        { key: 'artist', header: 'Artist', type: 'string', width: 24 },
        { key: 'topPlatform', header: 'Top Platform', type: 'string', width: 16 },
        { key: 'streams', header: 'Streams', type: 'integer', width: 14 },
        { key: 'royalties', header: 'Net Royalty (INR)', type: 'currency_inr', width: 18 }
      ],
      rows: topTracks.map((t) => ({
        title: t.title,
        artist: t.artist || user.fullName,
        topPlatform: t.topPlatform || 'Spotify',
        streams: Math.round(Number(t.streams || 0)),
        royalties: Number(Number(t.royalties || 0).toFixed(2))
      })),
      freezeHeader: true
    });
  }

  return buildSpreadsheetResponse({
    format: formatCheck.format,
    filenameBase: `Naadferry_Royalty_Statement_${scopeSlug}`,
    sheets,
    meta: {
      title: 'Artist Royalty Statement',
      category: 'royalty-statement',
      generatedByRole: String(user.role || 'ARTIST').toUpperCase(),
      generatedByEmail: user.email,
      generatedAt: new Date().toISOString(),
      filtersSummary: `Scope: ${targetMonth || (fromMonth || toMonth ? `${fromMonth || 'Start'} to ${toMonth || 'Latest'}` : 'All Cycles')} | Status: ${statusFilter}`,
      recordCount: records.length
    }
  });
});

dashboardRoutes.get('/api/dashboard/royalties/forecast', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const realFinance = await computeRealFinancialSummary(c.get('sql'), user.id);
  if (realFinance.dataUnavailable) {
    return c.json({ error: 'Data Unavailable: Unable to query verified royalty statements.', dataUnavailable: true }, 503);
  }

  const rawModel = c.req.query('model') || '';
  const modelType: ForecastModelType =
    rawModel === 'holt_winters' || rawModel === 'linear_regression' || rawModel === 'polynomial' ? rawModel : 'ensemble';
  const rawScenario = c.req.query('scenario') || '';
  const scenario: ForecastScenario = rawScenario === 'conservative' || rawScenario === 'optimistic' ? rawScenario : 'baseline';
  const conf = Number(c.req.query('confidenceLevel'));
  const confidenceLevel = conf === 80 ? 80 : conf === 95 ? 95 : 90;
  const plannedReleases = Math.max(0, Math.min(4, Number(c.req.query('plannedReleases')) || 0));
  const playlistTraction = c.req.query('playlistTraction') === 'true' || c.req.query('playlistPlacements') === '1';

  const forecast = generateRoyaltyForecast(realFinance.monthlyRoyalties || [], {
    modelType,
    scenario,
    confidenceLevel,
    plannedReleases,
    playlistTraction
  });
  return c.json({
    success: true,
    available: forecast.available,
    reason: forecast.unavailableReason,
    forecast
  });
});

dashboardRoutes.get('/api/dashboard/royalties/forecast/export', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const formatCheck = validateExportFormat(c.req.query('format'), 'xlsx');
  if (!formatCheck.ok) {
    return c.json({ error: formatCheck.error }, 400);
  }

  const realFinance = await computeRealFinancialSummary(c.get('sql'), user.id);
  if (realFinance.dataUnavailable) {
    return c.json({ error: 'Data Unavailable: Unable to query verified royalty statements.', dataUnavailable: true }, 503);
  }
  const rawModel = c.req.query('model') || '';
  const modelType: ForecastModelType =
    rawModel === 'holt_winters' || rawModel === 'linear_regression' || rawModel === 'polynomial' ? rawModel : 'ensemble';
  const rawScenario = c.req.query('scenario') || '';
  const scenario: ForecastScenario = rawScenario === 'conservative' || rawScenario === 'optimistic' ? rawScenario : 'baseline';
  const conf = Number(c.req.query('confidenceLevel'));
  const confidenceLevel = conf === 80 ? 80 : conf === 90 ? 90 : 95;
  const plannedReleases = Math.max(0, Math.min(4, Number(c.req.query('plannedReleases')) || 0));
  const playlistTraction = c.req.query('playlistTraction') === 'true' || c.req.query('playlistPlacements') === '1';

  const spec = buildForecastExportSpec({
    monthlyRoyalties: realFinance.monthlyRoyalties || [],
    modelType,
    scenario,
    confidenceLevel,
    plannedReleases,
    playlistTraction,
    user
  });
  if (!spec.available) {
    return c.json(
      {
        error: spec.reason || 'Forecast Unavailable – Waiting for Verified Historical Data.',
        available: false
      },
      409
    );
  }

  return buildSpreadsheetResponse({
    format: formatCheck.format,
    filenameBase: `Naadferry_ML_Royalty_Forecast_${modelType}_${scenario}`,
    sheets: spec.sheets,
    meta: spec.meta
  });
});

// 9. Team Members
dashboardRoutes.post('/api/dashboard/users', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const { name, email, role } = await parseJsonBody<{ name?: string; email?: string; role?: string }>(c);
  if (!name || !email) return c.json({ error: 'Name and email are required.' }, 400);

  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  const newMember = {
    id: 'tm-' + (dashboard.teamMembers.length + 1),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: role || 'Viewer',
    status: 'Invited'
  };
  dashboard.teamMembers.push(newMember);
  await dbSaveDashboard(sql, user.id, dashboard);
  return c.json({ success: true, member: newMember });
});

// 10. User Profile & KYC
dashboardRoutes.get('/api/profile', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  return c.json({ success: true, user: sanitizeUserForClient(user), kyc: user.kyc || { status: 'Not Submitted' } });
});

dashboardRoutes.put('/api/profile', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const { fullName, country } = await parseJsonBody<{ fullName?: string; country?: string }>(c);
  if (fullName?.trim()) user.fullName = fullName.trim();
  if (country?.trim()) user.country = country.trim();
  await dbUpsertUser(c.get('sql'), user);
  return c.json({ success: true, user: sanitizeUserForClient(user) });
});

dashboardRoutes.post('/api/profile/kyc', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const body = await parseJsonBody<Record<string, any>>(c);
  user.kyc = {
    ...(user.kyc || {}),
    ...body,
    status: 'Pending',
    submittedAt: new Date().toISOString(),
    servicesUnlocked: Boolean(user.kyc?.servicesUnlocked)
  };
  await dbUpsertUser(c.get('sql'), user);
  return c.json({ success: true, kyc: user.kyc, message: 'KYC verification documents submitted for Super Admin review.' });
});

async function handlePrivateKycUpload(c: any) {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const formData = await c.req.raw.formData().catch(() => null);
  const file = formData?.get('document') || formData?.get('file');
  if (!file || !(file instanceof File)) {
    return c.json({ error: 'No KYC document uploaded.' }, 400);
  }
  const ext = getExtLower(file.name);
  const allowedExts = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
  if (!allowedExts.includes(ext)) {
    return c.json({ error: 'Invalid KYC file format. Upload JPG, PNG, WEBP, or PDF.' }, 400);
  }
  if (file.size > 10 * 1024 * 1024) {
    return c.json({ error: 'KYC document must be under 10MB.' }, 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const stored = await saveUploadedMedia(
    c.env,
    c.get('sql'),
    {
      userId: user.id,
      category: 'kyc',
      originalName: file.name || `kyc${ext}`,
      mimeType: file.type || 'application/octet-stream',
      bytes
    },
    c.get('fetcher')
  );

  return c.json({
    success: true,
    fileId: stored.id,
    fileUrl: stored.fileUrl,
    fileName: stored.fileName,
    size: stored.size
  });
}

dashboardRoutes.post('/api/profile/upload', handlePrivateKycUpload);
dashboardRoutes.post('/api/profile/upload-kyc', handlePrivateKycUpload);
dashboardRoutes.post('/api/profile/kyc/upload', handlePrivateKycUpload);

// 11. Artist Profile Onboarding, Upload Eligibility & Financial Ledger
dashboardRoutes.get('/api/artist-profile', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const [submission, dashboard, orders, promotions] = await Promise.all([
    dbGetArtistProfileSubmission(sql, user.id),
    dbGetDashboard(sql, user),
    dbListOrders(sql, user.id),
    dbListPromotions(sql)
  ]);

  const roleUpper = String(user.role || '').trim().toUpperCase();
  const isPrivileged = roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN';
  const lockedArtistType: 'Individual Artist' | 'Label' =
    roleUpper === 'LABEL' || roleUpper === 'LABEL_MANAGER' ? 'Label' : 'Individual Artist';
  const rawProfileData = submission?.profileData || user.artistProfile || {};
  const profileData = isPrivileged ? rawProfileData : { ...rawProfileData, artistType: lockedArtistType };
  const completion = computeArtistProfileCompletion(profileData);
  const access = evaluateArtistAccessState(user, submission);
  const promo = promotions.find((p) => p.userId === user.id);

  return c.json({
    success: true,
    status: access.rawStatus,
    displayStatus: access.displayStatus,
    accessState: access.state,
    isApproved: access.isApproved,
    artistAccess: access,
    completionPercent: completion.percent,
    missingFields: completion.missingFields,
    completion: {
      completionPercent: completion.percent,
      completedCount: completion.completedCount,
      totalRequired: completion.totalRequired,
      missingFields: completion.missingFields,
      isComplete: completion.isComplete
    },
    profile: profileData,
    artistProfile: profileData,
    reviewNotes: access.reviewNotes,
    rejectionReason: access.rejectionReason,
    submittedAt: submission?.submittedAt,
    reviewedAt: submission?.reviewedAt,
    isResubmission: access.isResubmission,
    resubmissionCount: access.resubmissionCount,
    promoAllocation: promo || null,
    uploadEligibility: evaluateReleaseUploadEligibility(
      user,
      dashboard,
      orders.some((o) => o.status === 'paid'),
      submission
    )
  });
});

dashboardRoutes.post('/api/artist-profile/image', (c) => handleImageUpload(c, 'artist_image'));

async function handleArtistProfileDraft(c: any) {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const existing = await dbGetArtistProfileSubmission(sql, user.id);
  const existingStatus = normalizeArtistProfileStatus(existing?.status || user.artistProfileStatus);

  // Prevent editing while profile is locked for review or agreement execution
  if (
    existingStatus === 'PENDING_REVIEW' ||
    existingStatus === 'UNDER_REVIEW' ||
    existingStatus === 'PROFILE_APPROVED' ||
    existingStatus === 'AGREEMENT_UNDER_REVIEW' ||
    existingStatus === 'AGREEMENT_REJECTED'
  ) {
    const isAgreementStage =
      existingStatus === 'PROFILE_APPROVED' ||
      existingStatus === 'AGREEMENT_UNDER_REVIEW' ||
      existingStatus === 'AGREEMENT_REJECTED';
    const accessState =
      existingStatus === 'PROFILE_APPROVED'
        ? 'AGREEMENT_PENDING'
        : existingStatus === 'AGREEMENT_UNDER_REVIEW'
          ? 'AGREEMENT_UNDER_REVIEW'
          : existingStatus === 'AGREEMENT_REJECTED'
            ? 'AGREEMENT_REJECTED'
            : 'PENDING_APPROVAL';
    return c.json(
      {
        error: isAgreementStage
          ? 'Your profile has already passed Stage 1 review and is locked during the Distribution Agreement stage.'
          : 'Your Artist Profile is currently awaiting Super Admin approval and cannot be modified until review is complete.',
        code: accessState,
        accessState
      },
      409
    );
  }

  const body = await parseJsonBody<Record<string, any>>(c);
  const roleUpper = String(user.role || '').trim().toUpperCase();
  const isPrivileged = roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN';
  const lockedArtistType: 'Individual Artist' | 'Label' =
    roleUpper === 'LABEL' || roleUpper === 'LABEL_MANAGER' ? 'Label' : 'Individual Artist';

  if (!isPrivileged && body.artistType !== undefined && String(body.artistType || '').trim() !== '') {
    const requestedType = String(body.artistType).trim();
    if (requestedType !== lockedArtistType) {
      return c.json(
        {
          error: 'Account type cannot be changed after signup. Super Admin approval is required to change your account type.',
          code: 'ACCOUNT_TYPE_LOCKED'
        },
        403
      );
    }
  }

  const prevProfile = (existing?.profileData || user.artistProfile || {}) as Record<string, any>;
  const prevCountry = String(prevProfile.country || user.country || '').trim();
  const nextCountry = body.country !== undefined ? String(body.country || '').trim() : prevCountry;
  const countryChanged = Boolean(prevCountry && nextCountry && prevCountry.toLowerCase() !== nextCountry.toLowerCase());
  const regionBoundaryChanged =
    countryChanged && isIndiaCountry(prevCountry) !== isIndiaCountry(nextCountry);

  const merged = {
    ...prevProfile,
    ...body,
    ...(!isPrivileged ? { artistType: lockedArtistType } : {}),
    ...(countryChanged ? { country: nextCountry, previousCountry: prevCountry, countryChangedAt: new Date().toISOString() } : {}),
    updatedAt: new Date().toISOString()
  };
  const completion = computeArtistProfileCompletion(merged);

  // Security rule: If an APPROVED artist changes their country, require Super Admin re-approval
  // before granting payment eligibility under the new country's pricing/gateway.
  const requiresCountryReapproval = existingStatus === 'APPROVED' && countryChanged;
  const nextStatus = requiresCountryReapproval
    ? 'PENDING_REVIEW'
    : existingStatus === 'APPROVED'
      ? 'APPROVED'
      : existingStatus === 'REJECTED' || existingStatus === 'CHANGES_REQUIRED'
        ? existingStatus
        : 'DRAFT';

  user.artistProfile = merged;
  user.artistProfileStatus = nextStatus;
  await dbUpsertUser(sql, user);
  await dbSaveArtistProfileSubmission(sql, {
    id: existing?.id || `ap_${user.id}`,
    userId: user.id,
    userEmail: user.email,
    status: nextStatus,
    completionPercent: completion.percent,
    profileData: merged,
    rejectionReason: requiresCountryReapproval ? undefined : existing?.rejectionReason,
    reviewNotes: requiresCountryReapproval
      ? `Country change requested (${prevCountry} -> ${nextCountry}${regionBoundaryChanged ? ', gateway change' : ''}). Re-approval required.`
      : existing?.reviewNotes,
    submittedAt: requiresCountryReapproval ? new Date().toISOString() : existing?.submittedAt,
    reviewedAt: requiresCountryReapproval ? undefined : existing?.reviewedAt
  });

  if (requiresCountryReapproval) {
    await dbSaveAuditLog(sql, {
      id: 'aud_' + Date.now(),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'ARTIST_COUNTRY_CHANGE_REAPPROVAL_REQUIRED',
      entityType: 'ArtistProfile',
      entityId: user.id,
      details: `Artist ${user.email} changed country from "${prevCountry}" to "${nextCountry}". Profile moved to PENDING_REVIEW before new payment eligibility.`,
      timestamp: new Date().toISOString()
    });
  }

  const access = evaluateArtistAccessState(user, {
    status: nextStatus,
    profileData: merged,
    rejectionReason: existing?.rejectionReason,
    reviewNotes: existing?.reviewNotes,
    submittedAt: existing?.submittedAt,
    reviewedAt: existing?.reviewedAt
  });

  return c.json({
    success: true,
    status: nextStatus,
    displayStatus: access.displayStatus,
    accessState: access.state,
    artistAccess: access,
    completionPercent: completion.percent,
    missingFields: completion.missingFields,
    completion: {
      completionPercent: completion.percent,
      completedCount: completion.completedCount,
      totalRequired: completion.totalRequired,
      missingFields: completion.missingFields,
      isComplete: completion.isComplete
    },
    profile: merged
  });
}

dashboardRoutes.post('/api/artist-profile/draft', handleArtistProfileDraft);
dashboardRoutes.put('/api/artist-profile/draft', handleArtistProfileDraft);

dashboardRoutes.post('/api/artist-profile/submit', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const existing = await dbGetArtistProfileSubmission(sql, user.id);
  const existingStatus = normalizeArtistProfileStatus(existing?.status || user.artistProfileStatus);

  if (
    existingStatus === 'PENDING_REVIEW' ||
    existingStatus === 'UNDER_REVIEW' ||
    existingStatus === 'PROFILE_APPROVED' ||
    existingStatus === 'AGREEMENT_UNDER_REVIEW' ||
    existingStatus === 'AGREEMENT_REJECTED'
  ) {
    const isAgreementStage =
      existingStatus === 'PROFILE_APPROVED' ||
      existingStatus === 'AGREEMENT_UNDER_REVIEW' ||
      existingStatus === 'AGREEMENT_REJECTED';
    const accessState =
      existingStatus === 'PROFILE_APPROVED'
        ? 'AGREEMENT_PENDING'
        : existingStatus === 'AGREEMENT_UNDER_REVIEW'
          ? 'AGREEMENT_UNDER_REVIEW'
          : existingStatus === 'AGREEMENT_REJECTED'
            ? 'AGREEMENT_REJECTED'
            : 'PENDING_APPROVAL';
    return c.json(
      {
        error: isAgreementStage
          ? 'Your profile is already approved for Stage 1. Please complete your official Distribution Agreement upload instead.'
          : 'Your Artist Profile is already submitted and awaiting Super Admin approval.',
        code: accessState,
        accessState
      },
      409
    );
  }

  const body = await parseJsonBody<Record<string, any>>(c);
  const roleUpper = String(user.role || '').trim().toUpperCase();
  const isPrivileged = roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN';
  const lockedArtistType: 'Individual Artist' | 'Label' =
    roleUpper === 'LABEL' || roleUpper === 'LABEL_MANAGER' ? 'Label' : 'Individual Artist';

  if (!isPrivileged && body.artistType !== undefined && String(body.artistType || '').trim() !== '') {
    const requestedType = String(body.artistType).trim();
    if (requestedType !== lockedArtistType) {
      return c.json(
        {
          error: 'Account type cannot be changed after signup. Super Admin approval is required to change your account type.',
          code: 'ACCOUNT_TYPE_LOCKED'
        },
        403
      );
    }
  }

  const prevProfile = (existing?.profileData || user.artistProfile || {}) as Record<string, any>;
  const nowIso = new Date().toISOString();
  const isResubmission = existingStatus === 'REJECTED' || existingStatus === 'CHANGES_REQUIRED';
  const prevResubCount = Number(prevProfile.resubmissionCount || 0);

  const merged = {
    ...prevProfile,
    ...body,
    ...(!isPrivileged ? { artistType: lockedArtistType } : {}),
    ...(isResubmission
      ? {
          isResubmission: true,
          resubmissionCount: prevResubCount + 1,
          resubmittedAt: nowIso,
          lastRejectionReason: existing?.rejectionReason || prevProfile.lastRejectionReason
        }
      : {}),
    updatedAt: nowIso
  };
  const completion = computeArtistProfileCompletion(merged);
  if (!completion.isComplete || completion.percent < 100) {
    return c.json(
      {
        error: `Please complete ALL mandatory Artist Profile fields before submitting (${completion.percent}% completed). Missing: ${completion.missingFields.join(', ')}`,
        code: 'PROFILE_INCOMPLETE',
        accessState: 'PROFILE_INCOMPLETE',
        missingFields: completion.missingFields,
        completion: {
          completionPercent: completion.percent,
          completedCount: completion.completedCount,
          totalRequired: completion.totalRequired,
          missingFields: completion.missingFields,
          isComplete: false
        }
      },
      400
    );
  }

  user.artistProfile = merged;
  user.artistProfileStatus = 'PENDING_REVIEW';
  await dbUpsertUser(sql, user);
  await dbSaveArtistProfileSubmission(sql, {
    id: existing?.id || `ap_${user.id}`,
    userId: user.id,
    userEmail: user.email,
    status: 'PENDING_REVIEW',
    completionPercent: 100,
    profileData: merged,
    reviewNotes: undefined,
    rejectionReason: undefined,
    submittedAt: nowIso,
    reviewedAt: undefined
  });

  const audit: AuditLog = {
    id: 'aud_' + Date.now(),
    actorEmail: user.email,
    actorRole: user.role,
    action: isResubmission ? 'ARTIST_PROFILE_RESUBMITTED' : 'ARTIST_PROFILE_SUBMITTED',
    entityType: 'ArtistProfile',
    entityId: user.id,
    details: isResubmission
      ? `Artist ${user.email} resubmitted corrected profile (#${prevResubCount + 1}, 100% complete) for Super Admin verification.`
      : `Artist ${user.email} submitted profile (100% complete) for Super Admin verification.`,
    timestamp: nowIso
  };
  await dbSaveAuditLog(sql, audit);

  await sendArtistNotificationEmail(
    c.env,
    sql,
    {
      email: user.email,
      subject: isResubmission
        ? 'Naadferry Music Distribution: Updated Artist Profile Resubmitted'
        : 'Naadferry Music Distribution: Artist Profile Submitted for Review',
      title: isResubmission ? 'Profile Resubmitted' : 'Profile Submitted',
      body: isResubmission
        ? `Thank you ${user.fullName}. Your updated Artist Profile has been resubmitted for Super Admin review. Paid plans and uploads will unlock once approved.`
        : `Thank you ${user.fullName}. Your Artist Profile has been submitted for Super Admin review. Paid plans and uploads will unlock once approved.`,
      purpose: isResubmission ? 'profile_resubmitted' : 'profile_submitted'
    },
    c.get('fetcher')
  ).catch(() => {});

  const access = evaluateArtistAccessState(user, {
    status: 'PENDING_REVIEW',
    profileData: merged,
    submittedAt: nowIso
  });

  return c.json({
    success: true,
    status: 'PENDING_REVIEW',
    displayStatus: 'Submitted',
    accessState: 'PENDING_APPROVAL',
    artistAccess: access,
    isResubmission,
    resubmissionCount: isResubmission ? prevResubCount + 1 : prevResubCount,
    completionPercent: 100,
    profile: merged,
    message: isResubmission
      ? 'Updated Artist Profile resubmitted for Super Admin approval.'
      : 'Artist profile submitted for Super Admin review.'
  });
});

dashboardRoutes.get('/api/dashboard/upload-eligibility', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const [dashboard, orders, submission] = await Promise.all([
    dbGetDashboard(sql, user),
    dbListOrders(sql, user.id),
    dbGetArtistProfileSubmission(sql, user.id)
  ]);
  const access = evaluateArtistAccessState(user, submission);
  return c.json({
    success: true,
    accessState: access.state,
    artistAccess: access,
    eligibility: evaluateReleaseUploadEligibility(
      user,
      dashboard,
      orders.some((o) => o.status === 'paid'),
      submission
    )
  });
});

dashboardRoutes.get('/api/dashboard/financial', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const access = await getArtistAccessForUser(c, user);
  if (!access.isApproved) {
    return buildApprovalBlockedResponse(c, access, 'financial dashboard reports');
  }

  const summary = await computeRealFinancialSummary(c.get('sql'), user.id);
  if (summary.dataUnavailable) {
    return c.json({ error: 'Data Unavailable: Unable to read financial ledger.', dataUnavailable: true }, 503);
  }
  return c.json({ success: true, ...summary });
});
