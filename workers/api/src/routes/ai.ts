import { Hono } from 'hono';
import { AppHonoEnv, StoredNotification, StoredUser } from '../types';
import {
  dbGetAiSettings,
  dbGetDashboard,
  dbGetLatestAiResult,
  dbGetLatestComplianceReport,
  dbGetPlatformSetting,
  dbListAiAuditLogs,
  dbListAiJobs,
  dbListAiResults,
  dbListAppeals,
  dbListDashboards,
  dbListReviewHistory,
  dbListUsers,
  dbSaveAiAuditLog,
  dbSaveAiSettings,
  dbSaveAppeal,
  dbSaveAuditLog,
  dbSaveDashboard,
  dbSaveNotification,
  dbSavePlatformSetting,
  dbSaveReviewHistory,
  dbUpsertUser
} from '../db/neon';
import { callGeminiJson, findReleaseOwnerAcrossDashboards, runAiCompliancePipeline } from '../lib/aiEngine';
import {
  appendAutomationLog,
  ensureUserUnsubscribeToken,
  isAiMasterActive,
  isTestOrDemoUser,
  loadAiAutomationSettings,
  mergeAiServiceSettings,
  mergeDeep,
  verifyUnsubscribeToken
} from '../lib/automationHelpers';
import { randomHex } from '../lib/crypto';
import {
  buildPromotionalEmailTemplate,
  getSafeEmailDiagnostics,
  sendPromotionalEmail
} from '../lib/email';
import { parseJsonBody } from '../lib/requestBody';
import { getStorageProviderName, getStoredMedia, saveUploadedMedia } from '../lib/storage';
import { getAuthenticatedUser, requireSuperAdmin } from '../middleware/auth';

export const aiRoutes = new Hono<AppHonoEnv>();

function getExtLower(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

function mapDecisionToRiskLevel(decision?: string, riskScore = 0): 'LOW' | 'MEDIUM' | 'HIGH' | 'PENDING' {
  if (!decision) return 'PENDING';
  if (riskScore >= 65 || decision === 'rejected') return 'HIGH';
  if (riskScore >= 25 || decision === 'flagged_for_review' || decision === 'manual_review_required') return 'MEDIUM';
  return 'LOW';
}

// ==================== USER AI STATUS, DOCUMENTS, RESUBMIT & APPEALS ====================

aiRoutes.get('/api/ai/releases/:releaseId/status', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const releaseId = c.req.param('releaseId');
  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found) return c.json({ error: 'Release not found.' }, 404);
  if (found.userId !== user.id && user.role !== 'SUPER_ADMIN' && user.role !== 'admin') {
    return c.json({ error: 'Access forbidden.' }, 403);
  }

  const [jobs, aiResult, appeals] = await Promise.all([
    dbListAiJobs(sql, 200),
    dbGetLatestAiResult(sql, releaseId),
    dbListAppeals(sql, { releaseId })
  ]);
  const latestJob = jobs.find((j) => j.releaseId === releaseId) || null;
  const relAppeals = appeals.filter((a) => a.releaseId === releaseId);

  let stage = latestJob?.status === 'completed' ? 'Admin Review' : latestJob?.status === 'processing' ? 'AI Audio & Metadata Analysis' : 'Release Submitted';
  let progress = latestJob?.status === 'completed' ? 85 : latestJob?.status === 'processing' ? 50 : 20;
  if (found.release.status === 'Approved' || found.release.status === 'Live' || found.release.status === 'Distributed') {
    stage = 'Approved';
    progress = 100;
  } else if (found.release.status === 'Rejected') {
    stage = 'Rejected';
    progress = 100;
  }

  let userMessage = 'Your release has been submitted successfully.';
  if (latestJob?.status === 'processing') {
    userMessage = 'Our AI system is analyzing your audio and release information.';
  } else if (stage === 'Admin Review') {
    userMessage =
      aiResult && aiResult.riskScore < 25
        ? 'Your release has passed preliminary AI checks and is awaiting final verification.'
        : 'Your release is awaiting manual verification by our distribution desk.';
  } else if (found.release.status === 'Action Required' || found.release.status === 'Changes Requested') {
    userMessage = 'Your release requires additional documentation or metadata corrections.';
  } else if (found.release.status === 'Approved' || found.release.status === 'Live' || found.release.status === 'Distributed') {
    userMessage = 'Your release has been approved for distribution.';
  } else if (found.release.status === 'Rejected') {
    userMessage = 'Your release was not approved. Review the explanation below to fix or submit an appeal.';
  }

  return c.json({
    releaseId,
    releaseStatus: found.release.status,
    stage,
    progress,
    jobStatus: latestJob?.status || 'none',
    userMessage,
    rejectionReason: found.release.adminRejectReason || null,
    changesRequired: found.release.adminChangesRequired || null,
    audioTechnicalWarnings: (aiResult?.findings || []).filter((f) => f.category === 'audio').map((f) => f.description),
    missingInformationReport: (aiResult?.findings || []).filter((f) => f.category === 'metadata').map((f) => f.description),
    aiResult,
    appealsCount: relAppeals.length,
    latestAppeal: relAppeals[0] || null
  });
});

aiRoutes.post('/api/ai/upload/lyrics', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = (formData?.get('file') || formData?.get('lyrics')) as unknown;
  const file = rawFile && typeof rawFile !== 'string' && typeof (rawFile as File).arrayBuffer === 'function' ? (rawFile as File) : null;
  if (!file) return c.json({ error: 'No lyrics file uploaded.' }, 400);

  const ext = getExtLower(file.name);
  const allowedMimes = ['text/plain', 'application/pdf', 'application/octet-stream'];
  if (!allowedMimes.includes(file.type) && !['.txt', '.lrc', '.pdf'].includes(ext)) {
    return c.json({ error: 'Only .txt, .lrc, or .pdf lyrics documents are supported.' }, 400);
  }
  if (file.size > 5 * 1024 * 1024) {
    return c.json({ error: 'Lyrics document must be under 5MB.' }, 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const stored = await saveUploadedMedia(
    c.env,
    c.get('sql'),
    {
      userId: user.id,
      category: 'lyrics',
      originalName: file.name || `lyrics${ext || '.txt'}`,
      mimeType: file.type || 'text/plain',
      bytes
    },
    c.get('fetcher')
  );

  const extractedText = ext === '.txt' || ext === '.lrc' ? new TextDecoder().decode(bytes).slice(0, 10000) : undefined;
  return c.json({ success: true, fileId: stored.id, fileUrl: stored.fileUrl, fileName: stored.fileName, extractedText });
});

aiRoutes.post('/api/ai/upload/evidence', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = (formData?.get('file') || formData?.get('evidence')) as unknown;
  const file = rawFile && typeof rawFile !== 'string' && typeof (rawFile as File).arrayBuffer === 'function' ? (rawFile as File) : null;
  if (!file) return c.json({ error: 'No document file uploaded.' }, 400);

  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (!allowed.includes(file.type)) {
    return c.json({ error: 'Only JPG, PNG, WebP, or PDF licensing documents are accepted (max 5MB).' }, 400);
  }
  if (file.size > 5 * 1024 * 1024) {
    return c.json({ error: 'Evidence file must be under 5MB.' }, 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const stored = await saveUploadedMedia(
    c.env,
    c.get('sql'),
    {
      userId: user.id,
      category: 'evidence',
      originalName: file.name || 'evidence.pdf',
      mimeType: file.type,
      bytes
    },
    c.get('fetcher')
  );

  return c.json({ success: true, fileId: stored.id, fileUrl: stored.fileUrl, fileName: stored.fileName });
});

aiRoutes.get('/api/ai/evidence/:fileId', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const fileId = c.req.param('fileId');
  const appeals = await dbListAppeals(sql, { userId: user.id });
  const ownsEvidence = appeals.some(
    (a) => a.userId === user.id && Array.isArray(a.evidenceUrls) && a.evidenceUrls.some((f: any) => (typeof f === 'string' ? f.includes(fileId) : f?.fileId === fileId))
  );

  if (user.role !== 'SUPER_ADMIN' && !ownsEvidence) {
    return c.json({ error: 'Access forbidden to licensing evidence document.' }, 403);
  }

  const stored = await getStoredMedia(c.env, sql, fileId, c.get('fetcher'));
  if (!stored) return c.json({ error: 'Evidence file not found.' }, 404);

  return new Response(stored.bytes as any, {
    status: 200,
    headers: {
      'Content-Type': stored.mimeType || 'application/octet-stream',
      'Content-Disposition': `inline; filename="${encodeURIComponent(stored.originalName)}"`,
      'Cache-Control': 'no-store'
    }
  });
});

aiRoutes.post('/api/ai/releases/:releaseId/appeal', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const releaseId = c.req.param('releaseId');
  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found || found.userId !== user.id) {
    return c.json({ error: 'Release not found.' }, 404);
  }

  const { explanation, reason, correctedMetadata, evidenceFiles } = await parseJsonBody<Record<string, any>>(c);
  if (!explanation || !String(explanation).trim()) {
    return c.json({ error: 'Ownership explanation is required to submit an appeal.' }, 400);
  }

  const appeal = {
    id: `apl_${Date.now()}_${randomHex(3)}`,
    releaseId,
    userId: user.id,
    reason: String(reason || 'Ownership Verification Appeal').trim(),
    explanation: String(explanation).trim(),
    correctedMetadata: correctedMetadata || null,
    evidenceUrls: Array.isArray(evidenceFiles) ? evidenceFiles : [],
    status: 'Pending',
    createdAt: new Date().toISOString()
  };

  await dbSaveAppeal(sql, appeal);
  const prevStatus = found.release.status;
  found.release.status = 'Under Review';
  await dbSaveDashboard(sql, user.id, found.dashboard);

  await Promise.all([
    dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}_${randomHex(2)}`,
      releaseId,
      userId: user.id,
      actorType: user.role,
      actorEmail: user.email,
      previousStatus: prevStatus,
      newStatus: 'Under Review',
      action: 'APPEAL_SUBMITTED',
      reason: appeal.explanation.slice(0, 300)
    }),
    dbSaveAiAuditLog(sql, {
      id: `aia_${Date.now()}_${randomHex(2)}`,
      releaseId,
      actor: user.email,
      eventType: 'APPEAL_SUBMITTED',
      message: `User submitted appeal ${appeal.id}`
    })
  ]);

  return c.json({ success: true, appeal });
});

aiRoutes.post('/api/ai/releases/:releaseId/resubmit', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const releaseId = c.req.param('releaseId');
  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found || found.userId !== user.id) {
    return c.json({ error: 'Release not found.' }, 404);
  }

  const { title, artist, lyrics, rightsConfirmed, rightsDeclarations } = await parseJsonBody<Record<string, any>>(c);
  const prevStatus = found.release.status;
  if (title) found.release.title = String(title).trim();
  if (artist) found.release.artist = String(artist).trim();
  if (typeof lyrics === 'string') found.release.lyrics = lyrics;
  if (typeof rightsConfirmed === 'boolean') found.release.rightsConfirmed = rightsConfirmed;
  if (rightsDeclarations) found.release.rightsDeclarations = rightsDeclarations;

  found.release.status = 'Submitted';
  found.release.adminRejectReason = undefined;
  found.release.adminChangesRequired = undefined;
  found.release.updatedAt = new Date().toISOString();

  await dbSaveDashboard(sql, user.id, found.dashboard);
  await dbSaveReviewHistory(sql, {
    id: `revh_${Date.now()}_${randomHex(2)}`,
    releaseId,
    userId: user.id,
    actorType: user.role,
    actorEmail: user.email,
    previousStatus: prevStatus,
    newStatus: 'Submitted',
    action: 'CORRECTED_RESUBMISSION',
    reason: 'User submitted corrected release details for re-evaluation.'
  });

  const pipeline = await runAiCompliancePipeline(
    c.env,
    sql,
    { release: found.release, userId: user.id, triggerType: 'resubmit' },
    c.get('fetcher')
  );

  return c.json({ success: true, release: found.release, job: pipeline.job, aiResult: pipeline.result });
});

aiRoutes.get('/api/ai/releases/:releaseId/report', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const releaseId = c.req.param('releaseId');
  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found) return c.json({ error: 'Release not found.' }, 404);
  if (found.userId !== user.id && user.role !== 'SUPER_ADMIN' && user.role !== 'admin') {
    return c.json({ error: 'Access forbidden.' }, 403);
  }

  const [report, history] = await Promise.all([
    dbGetLatestComplianceReport(sql, releaseId),
    dbListReviewHistory(sql, releaseId)
  ]);
  if (!report) {
    return c.json({ error: 'Compliance report is not ready yet.' }, 404);
  }

  const fullReport: Record<string, any> = {
    ...report,
    reviewHistory: history
  };

  if (user.role !== 'SUPER_ADMIN' && user.role !== 'admin') {
    fullReport.duplicateAudit = {
      status: report.duplicateAudit?.duplicateMatches?.length ? 'DUPLICATE_CHECKED' : 'CLEAR',
      matchesCount: report.duplicateAudit?.duplicateMatches?.length || 0,
      note: 'Detailed internal reference records are restricted to compliance administrators.'
    };
  }

  return new Response(JSON.stringify(fullReport, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="RUDRAATMAA_Compliance_Report_${releaseId}.json"`
    }
  });
});

// ==================== SUPER ADMIN AI REVIEW CENTER ====================

aiRoutes.get('/api/super-admin/ai/overview', requireSuperAdmin, async (c) => {
  const includeTest = c.req.query('includeTest') === 'true';
  const sql = c.get('sql');
  const [users, jobs, results] = await Promise.all([
    dbListUsers(sql),
    dbListAiJobs(sql, 300),
    dbListAiResults(sql, 300)
  ]);

  const testUserIds = new Set(users.filter((u) => isTestOrDemoUser(u)).map((u) => u.id));
  const filteredResults = results.filter((r) => includeTest || !testUserIds.has(r.userId));
  const filteredJobs = jobs.filter((j) => includeTest || !testUserIds.has(j.userId));

  let completedDurations = 0;
  let completedCount = 0;
  for (const j of filteredJobs) {
    if (j.status === 'completed' && j.startedAt && j.completedAt) {
      completedDurations += new Date(j.completedAt).getTime() - new Date(j.startedAt).getTime();
      completedCount++;
    }
  }

  return c.json({
    stats: {
      totalAiScans: filteredJobs.length,
      pendingAiReviews: filteredResults.filter((r) => r.decision === 'flagged_for_review' || r.decision === 'manual_review_required').length,
      lowRiskReleases: filteredResults.filter((r) => r.riskScore < 25).length,
      mediumRiskReleases: filteredResults.filter((r) => r.riskScore >= 25 && r.riskScore < 65).length,
      highRiskReleases: filteredResults.filter((r) => r.riskScore >= 65).length,
      approvedReleases: filteredResults.filter((r) => r.decision === 'auto_approved').length,
      rejectedReleases: filteredResults.filter((r) => r.decision === 'rejected').length,
      failedScans: filteredJobs.filter((j) => j.status === 'failed').length,
      avgReviewTimeSec: completedCount > 0 ? Math.round(completedDurations / completedCount / 1000) : 0,
      potentialCopyrightMatches: filteredResults.filter((r) => r.copyrightStatus !== 'clear').length
    }
  });
});

aiRoutes.get('/api/super-admin/ai/reviews', requireSuperAdmin, async (c) => {
  const riskFilter = String(c.req.query('risk') || 'all').toUpperCase();
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const includeTest = c.req.query('includeTest') === 'true';

  const sql = c.get('sql');
  const [users, dashboards, jobs, results, appeals] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbListAiJobs(sql, 300),
    dbListAiResults(sql, 300),
    dbListAppeals(sql)
  ]);

  const dashMap = new Map(dashboards.map((d) => [d.userId, d.data]));
  const items: any[] = [];

  for (const u of users) {
    if (u.role === 'SUPER_ADMIN') continue;
    if (!includeTest && isTestOrDemoUser(u)) continue;
    const dash = dashMap.get(u.id);
    for (const rel of dash?.releases || []) {
      const aiRes = results.find((r) => r.releaseId === rel.id);
      const latestJob = jobs.find((j) => j.releaseId === rel.id);
      const relAppeals = appeals.filter((a) => a.releaseId === rel.id);
      const riskLevel = mapDecisionToRiskLevel(aiRes?.decision, aiRes?.riskScore || 0);

      const row = {
        releaseId: rel.id,
        title: rel.title,
        artist: rel.artist,
        userId: u.id,
        userEmail: u.email,
        submittedAt: rel.submittedAt,
        releaseStatus: rel.status,
        durationSec: 0,
        riskLevel,
        riskScore: aiRes?.riskScore ?? null,
        acoustIdStatus: aiRes?.copyrightStatus === 'possible_match' || aiRes?.copyrightStatus === 'high_risk' ? 'MATCH_FOUND' : aiRes ? 'CLEAR' : 'NOT_SCANNED',
        acoustIdMatchesCount: 0,
        duplicateCount: (aiRes?.findings || []).filter((f) => f.category === 'duplicate').length,
        metadataStatus: aiRes ? (aiRes.metadataScore >= 80 ? 'PASS' : 'NEEDS_CORRECTION') : 'PENDING',
        audioQualityValid: aiRes ? aiRes.audioComplianceScore >= 70 : null,
        recommendedDecision: aiRes?.recommendedAction || 'ADMIN REVIEW REQUIRED',
        finalDecision: rel.status === 'Approved' ? 'APPROVED' : rel.status === 'Rejected' ? 'REJECTED' : 'PENDING',
        jobStatus: latestJob?.status || 'none',
        jobStage: latestJob?.status === 'completed' ? 'Completed' : 'Pending',
        pendingAppeals: relAppeals.filter((a) => String(a.status).toLowerCase() === 'pending').length
      };

      if (riskFilter !== 'ALL' && row.riskLevel !== riskFilter) continue;
      if (
        q &&
        !row.title.toLowerCase().includes(q) &&
        !row.artist.toLowerCase().includes(q) &&
        !row.userEmail.toLowerCase().includes(q) &&
        !row.releaseId.toLowerCase().includes(q)
      ) {
        continue;
      }
      items.push(row);
    }
  }

  items.sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime());
  return c.json({ reviews: items });
});

aiRoutes.get('/api/super-admin/ai/reviews/:releaseId', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const releaseId = c.req.param('releaseId');
  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found) return c.json({ error: 'Release not found.' }, 404);

  const [users, aiResult, report, history, appeals] = await Promise.all([
    dbListUsers(sql),
    dbGetLatestAiResult(sql, releaseId),
    dbGetLatestComplianceReport(sql, releaseId),
    dbListReviewHistory(sql, releaseId),
    dbListAppeals(sql, { releaseId })
  ]);
  const owner = users.find((u) => u.id === found.userId);

  return c.json({
    release: found.release,
    owner: owner ? { id: owner.id, fullName: owner.fullName, email: owner.email } : null,
    aiResult,
    report,
    history,
    appeals: appeals.filter((a) => a.releaseId === releaseId)
  });
});

aiRoutes.post('/api/super-admin/ai/reviews/:releaseId/action', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const releaseId = c.req.param('releaseId');
  const { action, reason, notes, appealId, appealDecision } = await parseJsonBody<Record<string, any>>(c);

  const found = await findReleaseOwnerAcrossDashboards(sql, releaseId);
  if (!found) return c.json({ error: 'Release not found.' }, 404);

  if (found.userId === admin.id && ['approve', 'override_approve', 'reject', 'override_reject', 'review_appeal'].includes(action)) {
    return c.json({ error: 'Administrators cannot review or override their own releases.' }, 403);
  }

  const prevStatus = found.release.status;

  if (action === 'rerun_scan') {
    const pipeline = await runAiCompliancePipeline(
      c.env,
      sql,
      { release: found.release, userId: found.userId, triggerType: 'manual_rerun' },
      c.get('fetcher')
    );
    await dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}_${randomHex(2)}`,
      releaseId,
      userId: found.userId,
      actorType: 'SUPER_ADMIN',
      actorEmail: admin.email,
      previousStatus: prevStatus,
      newStatus: found.release.status,
      action: 'RERUN_AI_SCAN',
      reason: 'Super Admin triggered a fresh AI compliance scan.'
    });
    return c.json({ success: true, job: pipeline.job, aiResult: pipeline.result });
  }

  if (action === 'add_note') {
    found.release.adminReviewNotes = String(notes || '').trim();
    await dbSaveDashboard(sql, found.userId, found.dashboard);
    await dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}_${randomHex(2)}`,
      releaseId,
      userId: found.userId,
      actorType: 'SUPER_ADMIN',
      actorEmail: admin.email,
      previousStatus: prevStatus,
      newStatus: found.release.status,
      action: 'INTERNAL_NOTE_ADDED',
      reason: String(notes || '').trim()
    });
    return c.json({ success: true });
  }

  if (action === 'review_appeal' && appealId) {
    const appeals = await dbListAppeals(sql, { releaseId });
    const appeal = appeals.find((a) => a.id === appealId);
    if (!appeal) return c.json({ error: 'Appeal not found.' }, 404);

    appeal.status = appealDecision === 'approve' ? 'Approved' : 'Rejected';
    appeal.adminResponse = String(reason || notes || '').trim();
    appeal.reviewedBy = admin.email;
    appeal.reviewedAt = new Date().toISOString();
    await dbSaveAppeal(sql, appeal);

    found.release.status = appealDecision === 'approve' ? 'Approved' : 'Rejected';
    if (appealDecision === 'approve') found.release.adminRejectReason = undefined;
    else found.release.adminRejectReason = appeal.adminResponse || 'Appeal rejected by compliance review.';

    await dbSaveDashboard(sql, found.userId, found.dashboard);
    await dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}_${randomHex(2)}`,
      releaseId,
      userId: found.userId,
      actorType: 'SUPER_ADMIN',
      actorEmail: admin.email,
      previousStatus: prevStatus,
      newStatus: found.release.status,
      action: `APPEAL_${appeal.status.toUpperCase()}`,
      reason: appeal.adminResponse
    });
    return c.json({ success: true, appeal, releaseStatus: found.release.status });
  }

  if (action === 'approve' || action === 'override_approve') {
    found.release.status = 'Approved';
    found.release.lastReviewedAt = new Date().toISOString();
    found.release.reviewedByEmail = admin.email;
    found.release.adminReviewNotes = String(notes || reason || 'Approved by Super Admin');
    found.release.adminRejectReason = undefined;
    found.release.adminChangesRequired = undefined;
  } else if (action === 'reject' || action === 'override_reject') {
    if (!reason || !String(reason).trim()) {
      return c.json({ error: 'A rejection reason is required.' }, 400);
    }
    found.release.status = 'Rejected';
    found.release.lastReviewedAt = new Date().toISOString();
    found.release.reviewedByEmail = admin.email;
    found.release.adminRejectReason = String(reason).trim();
  } else if (action === 'request_corrections' || action === 'request_rights_docs') {
    if (!reason || !String(reason).trim()) {
      return c.json({ error: 'Please specify the required corrections or rights documents.' }, 400);
    }
    found.release.status = 'Action Required';
    found.release.lastReviewedAt = new Date().toISOString();
    found.release.reviewedByEmail = admin.email;
    found.release.adminChangesRequired = String(reason).trim();
  } else {
    return c.json({ error: 'Invalid AI review action.' }, 400);
  }

  await dbSaveDashboard(sql, found.userId, found.dashboard);
  const notif: StoredNotification = {
    id: `ainotif_${Date.now()}_${randomHex(3)}`,
    recipient_user_id: found.userId,
    release_id: releaseId,
    notification_type: found.release.status === 'Approved' ? 'approved' : found.release.status === 'Rejected' ? 'rejected' : 'changes_requested',
    title: `Release ${found.release.status}`,
    message: reason ? `${found.release.title}: ${reason}` : `Your release "${found.release.title}" status is now ${found.release.status}.`,
    admin_reason: String(reason || notes || ''),
    release_title: found.release.title,
    artist_name: found.release.artist,
    created_at: new Date().toISOString(),
    expires_at: Date.now() + 72 * 3600 * 1000
  };
  await Promise.all([
    dbSaveNotification(sql, notif),
    dbSaveReviewHistory(sql, {
      id: `revh_${Date.now()}_${randomHex(2)}`,
      releaseId,
      userId: found.userId,
      actorType: 'SUPER_ADMIN',
      actorEmail: admin.email,
      previousStatus: prevStatus,
      newStatus: found.release.status,
      action: String(action).toUpperCase(),
      reason: String(reason || notes || '')
    }),
    dbSaveAiAuditLog(sql, {
      id: `aia_${Date.now()}_${randomHex(2)}`,
      releaseId,
      actor: admin.email,
      eventType: String(action).toUpperCase(),
      message: `${found.release.title}: ${prevStatus} -> ${found.release.status}`
    })
  ]);

  return c.json({ success: true, release: found.release });
});

aiRoutes.get('/api/super-admin/ai/settings', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const raw = await dbGetAiSettings(sql);
  const settings = mergeAiServiceSettings(raw as any);
  let dbConnected = false;
  try {
    await sql.query('SELECT 1');
    dbConnected = true;
  } catch {
    dbConnected = false;
  }

  return c.json({
    settings,
    integrations: {
      gemini: c.env.GEMINI_API_KEY?.trim() ? 'Connected' : 'Not Configured',
      acoustid: c.env.ACOUSTID_API_KEY?.trim() ? 'Connected' : 'Not Configured',
      chromaprint: 'Not Installed (Workers Isolate)',
      ffmpeg: 'Not Installed (Workers Isolate)',
      database: dbConnected ? 'Connected' : 'Error',
      storage: getStorageProviderName(c.env).toUpperCase()
    }
  });
});

aiRoutes.put('/api/super-admin/ai/settings', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const body = await parseJsonBody<Record<string, any>>(c);
  const existing = mergeAiServiceSettings((await dbGetAiSettings(sql)) as any);
  const next = mergeAiServiceSettings({ ...existing, ...body });

  if (typeof body.aiReviewEnabled === 'boolean') next.aiAutoReviewEnabled = body.aiReviewEnabled;
  if (typeof body.activeModel === 'string') next.geminiModel = body.activeModel;

  await dbSaveAiSettings(sql, next);
  await dbSaveAiAuditLog(sql, {
    id: `aia_${Date.now()}_${randomHex(2)}`,
    actor: admin.email,
    eventType: 'AI_SETTINGS_UPDATED',
    message: `Updated AI settings (autoReview=${next.aiAutoReviewEnabled}, model=${next.geminiModel})`
  });

  return c.json({ success: true, settings: next });
});

aiRoutes.post('/api/super-admin/ai/test-connection', requireSuperAdmin, async (c) => {
  const { service } = await parseJsonBody<{ service?: string }>(c);
  const svc = String(service || '').toLowerCase();
  const fetcher = c.get('fetcher');

  if (svc === 'gemini') {
    if (!c.env.GEMINI_API_KEY?.trim()) {
      return c.json({ service: 'gemini', ok: false, status: 'Not Configured', message: 'GEMINI_API_KEY secret is not configured.' });
    }
    try {
      const r = await callGeminiJson(
        c.env,
        c.get('sql'),
        { prompt: 'Reply with strict JSON {"ok": true}', feature: 'connection_test' },
        fetcher
      );
      return c.json({ service: 'gemini', ok: true, status: 'Connected', message: `Gemini API responded (${r.model}).` });
    } catch (err: any) {
      return c.json({ service: 'gemini', ok: false, status: 'Error', message: err?.message || 'Gemini test failed.' });
    }
  }

  if (svc === 'acoustid') {
    const key = c.env.ACOUSTID_API_KEY?.trim();
    if (!key) {
      return c.json({ service: 'acoustid', ok: false, status: 'Not Configured', message: 'ACOUSTID_API_KEY is not set.' });
    }
    try {
      const r = await fetcher(`https://api.acoustid.org/v2/lookup?client=${encodeURIComponent(key)}&duration=10&fingerprint=test`);
      const data = (await r.json()) as any;
      if (data?.error?.code === 4) {
        return c.json({ service: 'acoustid', ok: false, status: 'Error', message: 'Invalid AcoustID client key.' });
      }
      return c.json({ service: 'acoustid', ok: true, status: 'Connected', message: 'AcoustID API reachable and key accepted.' });
    } catch (err: any) {
      return c.json({ service: 'acoustid', ok: false, status: 'Error', message: err?.message || 'AcoustID lookup error.' });
    }
  }

  if (svc === 'chromaprint' || svc === 'ffmpeg') {
    return c.json({
      service: svc,
      ok: false,
      status: 'Not Supported In Workers Isolate',
      message: `${svc} native binary cannot run inside Cloudflare Workers V8 isolates; use SHA-256 internal duplicate checks or an external microservice.`
    });
  }

  if (svc === 'database') {
    try {
      await c.get('sql').query('SELECT 1');
      return c.json({ service: 'database', ok: true, status: 'Connected', message: 'Neon PostgreSQL connection healthy.' });
    } catch (err: any) {
      return c.json({ service: 'database', ok: false, status: 'Error', message: err?.message || 'Database error.' });
    }
  }

  if (svc === 'storage') {
    const provider = getStorageProviderName(c.env);
    return c.json({ service: 'storage', ok: true, status: 'Connected', message: `Active storage provider: ${provider.toUpperCase()}` });
  }

  return c.json({ error: 'Unknown service name.' }, 400);
});

aiRoutes.get('/api/super-admin/ai/jobs', requireSuperAdmin, async (c) => {
  return c.json({ jobs: await dbListAiJobs(c.get('sql'), 100) });
});

aiRoutes.get('/api/super-admin/ai/logs', requireSuperAdmin, async (c) => {
  return c.json({ logs: await dbListAiAuditLogs(c.get('sql'), 150) });
});

// ==================== AI AUTOMATION & PROMOTIONAL EMAIL CAMPAIGNS ====================

async function getEligiblePromoRecipientsFromSql(
  sql: ReturnType<AppHonoEnv['Variables']['sql']['query']> extends never ? never : any,
  segment: string,
  specificEmails?: string[],
  includeTestUsers = true
) {
  const [users, dashboards] = await Promise.all([dbListUsers(sql), dbListDashboards(sql)]);
  const dashMap = new Map(dashboards.map((d) => [d.userId, d.data]));
  const specificSet = new Set((specificEmails || []).map((e) => String(e || '').trim().toLowerCase()).filter(Boolean));
  const eligible: StoredUser[] = [];
  let skippedOptOutCount = 0;
  let skippedInactiveCount = 0;

  for (const u of users) {
    if (u.role === 'SUPER_ADMIN') continue;
    if (!includeTestUsers && isTestOrDemoUser(u)) continue;
    if (!u.isActive || u.accountStatus === 'suspended' || u.accountStatus === 'terminated') {
      skippedInactiveCount++;
      continue;
    }

    const dash = dashMap.get(u.id);
    const hasActiveSub = dash?.subscription?.status === 'active' || Boolean(u.selectedPlanId && u.selectedPlanId !== 'free');
    const isApprovedArtist = String(u.artistProfileStatus || '').toUpperCase() === 'APPROVED';

    let inSegment = false;
    if (segment === 'all_eligible') inSegment = true;
    else if (segment === 'active_subscribers') inSegment = hasActiveSub;
    else if (segment === 'free_users') inSegment = !hasActiveSub;
    else if (segment === 'approved_artists') inSegment = isApprovedArtist;
    else if (segment === 'specific_emails') inSegment = specificSet.has(u.email.trim().toLowerCase());

    if (!inSegment) continue;
    if (u.promoOptOut) {
      skippedOptOutCount++;
      continue;
    }
    eligible.push(u);
  }

  return { eligible, skippedOptOutCount, skippedInactiveCount };
}

aiRoutes.get('/api/super-admin/ai-automation/settings', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const settings = await loadAiAutomationSettings(sql);
  const emailDiag = getSafeEmailDiagnostics(c.env);
  let dbConnected = false;
  try {
    await sql.query('SELECT 1');
    dbConnected = true;
  } catch {
    dbConnected = false;
  }

  return c.json({
    settings,
    integrations: {
      geminiConfigured: Boolean(c.env.GEMINI_API_KEY?.trim()),
      appsScriptConfigured: Boolean(emailDiag.configured),
      databaseConnected: dbConnected,
      razorpayConfigured: Boolean(c.env.RAZORPAY_KEY_ID?.trim() && c.env.RAZORPAY_KEY_SECRET?.trim())
    }
  });
});

aiRoutes.put('/api/super-admin/ai-automation/settings', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const body = await parseJsonBody<Record<string, any>>(c);
  const current = await loadAiAutomationSettings(sql);
  const next = mergeDeep(current, body);

  next.aiBehaviour.confidenceThreshold = Math.max(40, Math.min(100, Number(next.aiBehaviour.confidenceThreshold || 78)));
  next.aiBehaviour.temperature = Math.max(0, Math.min(1, Number(next.aiBehaviour.temperature ?? 0.3)));
  next.emailNotifications.dailyPromoSendCap = Math.max(1, Math.min(50000, Number(next.emailNotifications.dailyPromoSendCap || 1000)));
  next.updatedAt = new Date().toISOString();
  next.updatedBy = admin.email;

  await dbSavePlatformSetting(sql, 'ai_automation_settings', next);
  await appendAutomationLog(sql, {
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    permissionKey: 'settings.global',
    action: 'AI_AUTOMATION_SETTINGS_UPDATED',
    targetType: 'settings',
    targetId: 'ai_automation_settings',
    status: 'SUCCESS',
    details: `Updated AI automation settings by ${admin.email}`
  });

  return c.json({ success: true, settings: next });
});

aiRoutes.post('/api/super-admin/ai-automation/pause', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const body = await parseJsonBody<{ reason?: string; revokeAllSubPermissions?: boolean }>(c);
  const reason = String(body.reason || 'Immediate Super Admin pause triggered').trim();

  const settings = await loadAiAutomationSettings(sql);
  settings.aiBehaviour.aiMasterPaused = true;
  settings.accountManagement.pauseNote = reason;
  settings.accountManagement.lastPausedAt = new Date().toISOString();
  settings.accountManagement.lastPausedBy = admin.email;
  if (body.revokeAllSubPermissions) {
    settings.emailNotifications.allowAiPromotionalEmailAutomation = false;
    settings.emailNotifications.allowAutomaticEmailSending = false;
    settings.supportManagement.allowAiAutoReplyTickets = false;
    settings.supportManagement.allowAiSendTicketNotifications = false;
  }

  await dbSavePlatformSetting(sql, 'ai_automation_settings', settings);
  await appendAutomationLog(sql, {
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    permissionKey: 'aiBehaviour.aiMasterPaused',
    action: 'AI_AUTOMATION_PAUSED',
    targetType: 'automation_control',
    targetId: 'master_switch',
    status: 'SUCCESS',
    details: reason
  });

  return c.json({ success: true, settings });
});

aiRoutes.post('/api/super-admin/ai-automation/resume', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const settings = await loadAiAutomationSettings(sql);
  settings.aiBehaviour.aiMasterPaused = false;
  settings.aiBehaviour.aiEnabled = true;
  settings.accountManagement.pauseNote = '';

  await dbSavePlatformSetting(sql, 'ai_automation_settings', settings);
  await appendAutomationLog(sql, {
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    permissionKey: 'aiBehaviour.aiMasterPaused',
    action: 'AI_AUTOMATION_RESUMED',
    targetType: 'automation_control',
    targetId: 'master_switch',
    status: 'SUCCESS',
    details: 'Super Admin resumed master AI Automation engine.'
  });

  return c.json({ success: true, settings });
});

aiRoutes.get('/api/super-admin/ai-automation/overview', requireSuperAdmin, async (c) => {
  const includeTest = c.req.query('includeTest') === 'true';
  const sql = c.get('sql');
  const [users, dashboards, settings, campaigns, logs] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    loadAiAutomationSettings(sql),
    dbGetPlatformSetting<any[]>(sql, 'promo_email_campaigns'),
    dbGetPlatformSetting<any[]>(sql, 'ai_automation_logs')
  ]);
  const dashMap = new Map(dashboards.map((d) => [d.userId, d.data]));
  const campList = Array.isArray(campaigns) ? campaigns : [];
  const logList = Array.isArray(logs) ? logs : [];

  let totalRegisteredUsers = 0,
    promoOptOutUsers = 0,
    totalTickets = 0,
    pendingTickets = 0,
    resolvedTickets = 0,
    escalatedTickets = 0,
    aiGeneratedReplies = 0,
    aiPendingDraftApprovals = 0;

  for (const u of users) {
    if (u.role === 'SUPER_ADMIN') continue;
    if (!includeTest && isTestOrDemoUser(u)) continue;
    totalRegisteredUsers++;
    if (u.promoOptOut) promoOptOutUsers++;
    const dash = dashMap.get(u.id);
    for (const t of (dash?.tickets || []) as any[]) {
      totalTickets++;
      if (t.status === 'Resolved') resolvedTickets++;
      else pendingTickets++;
      if (t.escalatedToSuperAdmin) escalatedTickets++;
      if (t.aiDraftStatus === 'AUTO_SENT' || t.aiDraftStatus === 'APPROVED_AND_SENT') aiGeneratedReplies++;
      if (t.aiDraftStatus === 'PENDING_APPROVAL') aiPendingDraftApprovals++;
    }
  }

  let promoEmailsSent = 0,
    promoEmailsFailed = 0,
    promoEmailsPending = 0;
  for (const camp of campList) {
    promoEmailsSent += Number(camp.stats?.deliveredCount || 0);
    promoEmailsFailed += Number(camp.stats?.failedCount || 0);
    if (['SCHEDULED', 'PENDING_APPROVAL', 'APPROVED'].includes(camp.status)) {
      promoEmailsPending += Number(camp.stats?.pendingCount || 0);
    }
  }

  return c.json({
    metrics: {
      totalRegisteredUsers,
      promoEligibleUsers: Math.max(0, totalRegisteredUsers - promoOptOutUsers),
      promoOptOutUsers,
      totalTickets,
      pendingTickets,
      resolvedTickets,
      escalatedTickets,
      aiGeneratedReplies,
      aiPendingDraftApprovals,
      totalCampaigns: campList.length,
      promoEmailsSent,
      promoEmailsFailed,
      promoEmailsPending
    },
    statusSummary: {
      aiMasterPaused: settings.aiBehaviour.aiMasterPaused,
      aiEnabled: settings.aiBehaviour.aiEnabled,
      promoAutomationEnabled: settings.emailNotifications.allowAiPromotionalEmailAutomation,
      autoEmailSendingEnabled: settings.emailNotifications.allowAutomaticEmailSending,
      ticketAutoReplyEnabled: settings.supportManagement.allowAiAutoReplyTickets,
      ticketEscalationEnabled: settings.supportManagement.allowAiEscalateTickets
    },
    recentActions: logList.slice(0, 20)
  });
});

aiRoutes.get('/api/super-admin/ai-automation/campaigns', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const [campaignsRaw, settings] = await Promise.all([
    dbGetPlatformSetting<any[]>(sql, 'promo_email_campaigns'),
    loadAiAutomationSettings(sql)
  ]);
  const campaigns = Array.isArray(campaignsRaw) ? campaignsRaw : [];
  const cutoff = Date.now() - 24 * 3600 * 1000;
  let dailySentLast24h = 0;
  for (const camp of campaigns) {
    for (const r of camp.recipientResults || []) {
      if (r.status === 'delivered' && r.sentAt && new Date(r.sentAt).getTime() >= cutoff) dailySentLast24h++;
    }
  }
  return c.json({
    campaigns,
    dailySentLast24h,
    dailyCap: settings.emailNotifications.dailyPromoSendCap
  });
});

aiRoutes.post('/api/super-admin/ai-automation/campaigns/preview', requireSuperAdmin, async (c) => {
  const body = await parseJsonBody<Record<string, any>>(c);
  const websiteUrl = (c.env.FRONTEND_URL || c.env.APP_URL || 'https://rudraatmamusicdistribution.online').trim().replace(/\/+$/, '');
  const rendered = buildPromotionalEmailTemplate({
    subject: String(body.subject || 'RUDRAATMAA Music Distribution Announcement'),
    headline: String(body.headline || body.subject || 'Exciting Platform Update'),
    preheader: body.preheader ? String(body.preheader) : undefined,
    categoryLabel: String(body.categoryLabel || 'ANNOUNCEMENT & OFFERS'),
    bodyText: String(body.bodyText || 'Stay tuned for new releases, distribution tools, and artist updates.'),
    ctaLabel: body.ctaLabel ? String(body.ctaLabel) : undefined,
    ctaUrl: body.ctaUrl ? String(body.ctaUrl) : undefined,
    recipientName: String(body.recipientName || 'Independent Artist'),
    unsubscribeUrl: `${websiteUrl}/api/unsubscribe?token=preview-token`,
    websiteUrl
  });

  const audience = body.segment
    ? await getEligiblePromoRecipientsFromSql(c.get('sql'), body.segment, body.specificEmails, true)
    : { eligible: [], skippedOptOutCount: 0, skippedInactiveCount: 0 };

  return c.json({
    ...rendered,
    audiencePreview: {
      eligibleCount: audience.eligible.length,
      skippedOptOutCount: audience.skippedOptOutCount,
      skippedInactiveCount: audience.skippedInactiveCount
    }
  });
});

aiRoutes.post('/api/super-admin/ai-automation/campaigns/ai-draft', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const settings = await loadAiAutomationSettings(sql);
  const master = isAiMasterActive(settings);
  if (!master.allowed) return c.json({ error: master.reason }, 403);
  if (!settings.emailNotifications.allowAiPromotionalEmailAutomation) {
    return c.json({ error: 'Blocked: Allow AI Promotional Email Automation is OFF.' }, 403);
  }

  const body = await parseJsonBody<{ topic?: string; audienceSegment?: string }>(c);
  const cleanTopic = String(body.topic || 'New Music Distribution Features & Royalty Tools').trim();
  const websiteUrl = (c.env.FRONTEND_URL || c.env.APP_URL || 'https://rudraatmamusicdistribution.online').trim().replace(/\/+$/, '');

  let draft = {
    subject: `${cleanTopic} — RUDRAATMAA Music Distribution`,
    headline: cleanTopic,
    preheader: 'Important update and opportunities for RUDRAATMAA Music Distribution artists.',
    categoryLabel: 'PLATFORM ANNOUNCEMENT',
    bodyText: `We are excited to share our latest update: ${cleanTopic}.\n\nLog in to your RUDRAATMAA Music Distribution artist dashboard to explore distribution workflows and analytics.`,
    ctaLabel: 'Open Artist Dashboard',
    ctaUrl: `${websiteUrl}/dashboard`
  };

  if (c.env.GEMINI_API_KEY?.trim() && settings.privacySecurity.allowExternalAiContext) {
    try {
      const ai = await callGeminiJson(
        c.env,
        sql,
        {
          model: settings.aiBehaviour.activeModel || 'gemini-2.5-flash',
          prompt: `Create a high-trust promotional email draft for RUDRAATMAA Music Distribution (segment: ${body.audienceSegment || 'all_eligible'}). Topic: ${cleanTopic}. Return ONLY valid JSON: { "subject": string, "headline": string, "preheader": string, "categoryLabel": string, "bodyText": string, "ctaLabel": string }.`,
          feature: 'promo_campaign_draft',
          actorEmail: admin.email
        },
        c.get('fetcher')
      );
      if (ai.parsedJson) draft = { ...draft, ...ai.parsedJson };
    } catch {
      // keep clean deterministic template
    }
  }

  return c.json({ success: true, draft });
});

aiRoutes.post('/api/super-admin/ai-automation/campaigns', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const body = await parseJsonBody<Record<string, any>>(c);
  if (!body.subject || !body.bodyText) return c.json({ error: 'Subject and email body are required.' }, 400);

  const segment = ['all_eligible', 'active_subscribers', 'free_users', 'approved_artists', 'specific_emails'].includes(body.segment)
    ? body.segment
    : 'all_eligible';
  const [audience, settings, existingRaw] = await Promise.all([
    getEligiblePromoRecipientsFromSql(sql, segment, body.specificEmails, true),
    loadAiAutomationSettings(sql),
    dbGetPlatformSetting<any[]>(sql, 'promo_email_campaigns')
  ]);
  const campaigns = Array.isArray(existingRaw) ? existingRaw : [];
  const nowIso = new Date().toISOString();
  const needsApproval = settings.emailNotifications.promoRequireSuperAdminApproval;

  const campaign = {
    id: `camp_${Date.now()}_${randomHex(3)}`,
    name: String(body.name || body.subject).trim(),
    subject: String(body.subject).trim(),
    headline: String(body.headline || body.subject).trim(),
    preheader: body.preheader ? String(body.preheader).trim() : '',
    categoryLabel: String(body.categoryLabel || 'ANNOUNCEMENT & OFFERS').trim(),
    bodyText: String(body.bodyText).trim(),
    ctaLabel: body.ctaLabel ? String(body.ctaLabel).trim() : '',
    ctaUrl: body.ctaUrl ? String(body.ctaUrl).trim() : '',
    segment,
    specificEmails: Array.isArray(body.specificEmails) ? body.specificEmails : [],
    status: body.scheduledFor ? (needsApproval ? 'PENDING_APPROVAL' : 'SCHEDULED') : needsApproval ? 'PENDING_APPROVAL' : 'DRAFT',
    scheduledFor: body.scheduledFor ? new Date(body.scheduledFor).toISOString() : null,
    createdBy: admin.email,
    createdAt: nowIso,
    updatedAt: nowIso,
    approvedBy: null,
    approvedAt: null,
    stats: {
      totalRecipients: audience.eligible.length,
      deliveredCount: 0,
      failedCount: 0,
      pendingCount: audience.eligible.length,
      skippedOptOutCount: audience.skippedOptOutCount
    },
    recipientResults: []
  };

  campaigns.unshift(campaign);
  await dbSavePlatformSetting(sql, 'promo_email_campaigns', campaigns);
  return c.json({ success: true, campaign });
});

aiRoutes.put('/api/super-admin/ai-automation/campaigns/:id', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const id = c.req.param('id');
  const body = await parseJsonBody<Record<string, any>>(c);
  const campaigns = (await dbGetPlatformSetting<any[]>(sql, 'promo_email_campaigns')) || [];
  const camp = campaigns.find((x) => x.id === id);
  if (!camp) return c.json({ error: 'Campaign not found.' }, 404);
  if (camp.status === 'COMPLETED' || camp.status === 'SENDING') {
    return c.json({ error: 'Completed or active campaigns cannot be edited.' }, 400);
  }

  for (const k of ['name', 'subject', 'headline', 'preheader', 'categoryLabel', 'bodyText', 'ctaLabel', 'ctaUrl', 'segment']) {
    if (body[k] !== undefined) camp[k] = String(body[k]).trim();
  }
  if (Array.isArray(body.specificEmails)) camp.specificEmails = body.specificEmails;
  if (body.scheduledFor !== undefined) camp.scheduledFor = body.scheduledFor ? new Date(body.scheduledFor).toISOString() : null;

  const audience = await getEligiblePromoRecipientsFromSql(sql, camp.segment, camp.specificEmails, true);
  camp.stats.totalRecipients = audience.eligible.length;
  camp.stats.pendingCount = audience.eligible.length;
  camp.stats.skippedOptOutCount = audience.skippedOptOutCount;
  camp.updatedAt = new Date().toISOString();

  await dbSavePlatformSetting(sql, 'promo_email_campaigns', campaigns);
  return c.json({ success: true, campaign: camp });
});

aiRoutes.delete('/api/super-admin/ai-automation/campaigns/:id', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const campaigns = (await dbGetPlatformSetting<any[]>(sql, 'promo_email_campaigns')) || [];
  const idx = campaigns.findIndex((x) => x.id === c.req.param('id'));
  if (idx === -1) return c.json({ error: 'Campaign not found.' }, 404);
  campaigns.splice(idx, 1);
  await dbSavePlatformSetting(sql, 'promo_email_campaigns', campaigns);
  return c.json({ success: true });
});

aiRoutes.post('/api/super-admin/ai-automation/campaigns/:id/approve', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const campaigns = (await dbGetPlatformSetting<any[]>(sql, 'promo_email_campaigns')) || [];
  const camp = campaigns.find((x) => x.id === c.req.param('id'));
  if (!camp) return c.json({ error: 'Campaign not found.' }, 404);

  camp.approvedBy = admin.email;
  camp.approvedAt = new Date().toISOString();
  camp.status = camp.scheduledFor ? 'SCHEDULED' : 'APPROVED';
  camp.updatedAt = camp.approvedAt;
  await dbSavePlatformSetting(sql, 'promo_email_campaigns', campaigns);
  return c.json({ success: true, campaign: camp });
});

aiRoutes.post('/api/super-admin/ai-automation/campaigns/:id/send', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const body = await parseJsonBody<{ confirmSend?: boolean }>(c);
  const [campaignsRaw, settings] = await Promise.all([
    dbGetPlatformSetting<any[]>(sql, 'promo_email_campaigns'),
    loadAiAutomationSettings(sql)
  ]);
  const campaigns = Array.isArray(campaignsRaw) ? campaignsRaw : [];
  const camp = campaigns.find((x) => x.id === c.req.param('id'));
  if (!camp) return c.json({ error: 'Campaign not found.' }, 404);

  const master = isAiMasterActive(settings);
  if (!master.allowed) return c.json({ error: master.reason, campaign: camp }, 403);
  if (!settings.emailNotifications.allowAiPromotionalEmailAutomation || !settings.emailNotifications.allowAutomaticEmailSending) {
    return c.json({ error: 'Blocked: Promotional or automatic email sending permission is OFF.', campaign: camp }, 403);
  }
  if (body.confirmSend && !camp.approvedBy) {
    camp.approvedBy = admin.email;
    camp.approvedAt = new Date().toISOString();
  }
  if (settings.emailNotifications.promoRequireSuperAdminApproval && !camp.approvedBy) {
    camp.status = 'PENDING_APPROVAL';
    await dbSavePlatformSetting(sql, 'promo_email_campaigns', campaigns);
    return c.json({ error: 'Super Admin approval required before sending campaign.', campaign: camp }, 403);
  }

  const audience = await getEligiblePromoRecipientsFromSql(sql, camp.segment, camp.specificEmails, true);
  const websiteUrl = (c.env.FRONTEND_URL || c.env.APP_URL || 'https://rudraatmamusicdistribution.online').trim().replace(/\/+$/, '');
  const results: any[] = [];
  let deliveredCount = 0;
  let failedCount = 0;

  for (const u of audience.eligible) {
    const token = await ensureUserUnsubscribeToken(c.env, u);
    const res = await sendPromotionalEmail(
      c.env,
      sql,
      {
        email: u.email,
        recipientName: u.fullName,
        subject: camp.subject,
        headline: camp.headline,
        preheader: camp.preheader,
        categoryLabel: camp.categoryLabel,
        bodyText: camp.bodyText,
        ctaLabel: camp.ctaLabel,
        ctaUrl: camp.ctaUrl,
        unsubscribeUrl: `${websiteUrl}/api/unsubscribe?token=${encodeURIComponent(token)}`,
        campaignId: camp.id
      },
      c.get('fetcher')
    );
    if (res.delivered) {
      deliveredCount++;
      results.push({ userId: u.id, email: u.email, name: u.fullName, status: 'delivered', sentAt: new Date().toISOString() });
    } else {
      failedCount++;
      results.push({ userId: u.id, email: u.email, name: u.fullName, status: 'failed', error: res.error, sentAt: new Date().toISOString() });
    }
  }

  camp.recipientResults = results;
  camp.stats = {
    totalRecipients: audience.eligible.length,
    deliveredCount,
    failedCount,
    pendingCount: 0,
    skippedOptOutCount: audience.skippedOptOutCount
  };
  camp.dispatchedAt = new Date().toISOString();
  camp.completedAt = camp.dispatchedAt;
  camp.updatedAt = camp.dispatchedAt;
  camp.status = failedCount > 0 ? 'COMPLETED_WITH_FAILURES' : 'COMPLETED';

  await dbSavePlatformSetting(sql, 'promo_email_campaigns', campaigns);
  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}`,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'PROMO_CAMPAIGN_DISPATCHED',
    entityType: 'promo_campaign',
    entityId: camp.id,
    details: `Dispatched "${camp.subject}" (${deliveredCount} delivered, ${failedCount} failed)`,
    timestamp: camp.completedAt
  });

  return c.json({ success: true, campaign: camp });
});

aiRoutes.post('/api/super-admin/ai-automation/campaigns/:id/cancel', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const campaigns = (await dbGetPlatformSetting<any[]>(sql, 'promo_email_campaigns')) || [];
  const camp = campaigns.find((x) => x.id === c.req.param('id'));
  if (!camp) return c.json({ error: 'Campaign not found.' }, 404);
  camp.status = 'CANCELLED';
  camp.updatedAt = new Date().toISOString();
  await dbSavePlatformSetting(sql, 'promo_email_campaigns', campaigns);
  return c.json({ success: true, campaign: camp });
});

aiRoutes.post('/api/super-admin/ai-automation/tickets/:ticketId/analyze', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const ticketId = c.req.param('ticketId');
  const settings = await loadAiAutomationSettings(sql);
  const master = isAiMasterActive(settings);
  if (!master.allowed) return c.json({ error: master.reason }, 403);
  if (!settings.supportManagement.allowAiReadSupportTickets) {
    return c.json({ error: 'Blocked: Allow AI to Read Support Tickets is disabled.' }, 403);
  }

  const dashboards = await dbListDashboards(sql);
  for (const row of dashboards) {
    const ticket: any = (row.data?.tickets || []).find((t) => t.id === ticketId);
    if (ticket) {
      const rawText = String(ticket.messages?.[0]?.text || ticket.subject || '');
      const draft = `Namaste,\n\nThank you for contacting RUDRAATMAA Music Distribution regarding "${ticket.subject}". Our desk is reviewing your inquiry (${rawText.slice(0, 80)}) and will update you promptly.\n\nBest Regards,\nRUDRAATMAA Music Distribution Support Desk`;
      ticket.aiAnalyzedAt = new Date().toISOString();
      ticket.aiDraftReply = draft;
      ticket.aiDraftStatus = 'PENDING_APPROVAL';
      await dbSaveDashboard(sql, row.userId, row.data);
      await appendAutomationLog(sql, {
        actorEmail: admin.email,
        actorRole: 'SUPER_ADMIN',
        permissionKey: 'supportManagement.allowAiGenerateSupportReplies',
        action: 'AI_SUPPORT_DRAFT_PREPARED',
        targetType: 'support_ticket',
        targetId: ticketId,
        status: 'SUCCESS',
        details: `Prepared AI draft reply for ticket ${ticketId}`
      });
      return c.json({ success: true, actionTaken: 'DRAFT_QUEUED_FOR_APPROVAL', ticket });
    }
  }
  return c.json({ error: 'Support ticket not found.' }, 404);
});

aiRoutes.post('/api/super-admin/ai-automation/tickets/:ticketId/approve-draft', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const ticketId = c.req.param('ticketId');
  const body = await parseJsonBody<{ customReply?: string; status?: string }>(c);

  const dashboards = await dbListDashboards(sql);
  for (const row of dashboards) {
    const ticket: any = (row.data?.tickets || []).find((t) => t.id === ticketId);
    if (ticket) {
      const textToSend = String(body.customReply || ticket.aiDraftReply || '').trim();
      if (!textToSend) return c.json({ error: 'No draft reply content available to send.' }, 400);
      ticket.messages = ticket.messages || [];
      ticket.messages.push({
        sender: 'RUDRAATMAA Music Distribution Support (AI Draft Approved by Super Admin)',
        text: textToSend,
        time: new Date().toISOString().replace('T', ' ').slice(0, 16)
      });
      ticket.aiDraftReply = textToSend;
      ticket.aiDraftStatus = 'APPROVED_AND_SENT';
      ticket.status = body.status || 'Resolved';
      ticket.updatedAt = new Date().toISOString().split('T')[0];

      await dbSaveDashboard(sql, row.userId, row.data);
      await dbSaveNotification(sql, {
        id: `tckappr_${Date.now()}`,
        recipient_user_id: row.userId,
        release_id: ticket.id,
        notification_type: 'approved',
        title: `Support Response · ${ticket.id}`,
        message: `Our support team responded to "${ticket.subject}".`,
        release_title: ticket.subject,
        artist_name: 'RUDRAATMAA Music Distribution Support',
        created_at: new Date().toISOString(),
        expires_at: Date.now() + 72 * 3600 * 1000
      });
      await appendAutomationLog(sql, {
        actorEmail: admin.email,
        actorRole: 'SUPER_ADMIN',
        permissionKey: 'supportManagement.allowAiGenerateSupportReplies',
        action: 'AI_SUPPORT_DRAFT_APPROVED',
        targetType: 'support_ticket',
        targetId: ticketId,
        status: 'SUCCESS',
        details: `Super Admin approved & sent AI reply for ticket ${ticketId}`
      });
      return c.json({ success: true, ticket });
    }
  }
  return c.json({ error: 'Support ticket not found.' }, 404);
});

aiRoutes.post('/api/super-admin/ai-automation/tickets/:ticketId/reject-draft', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const ticketId = c.req.param('ticketId');
  const dashboards = await dbListDashboards(sql);
  for (const row of dashboards) {
    const ticket: any = (row.data?.tickets || []).find((t) => t.id === ticketId);
    if (ticket) {
      ticket.aiDraftStatus = 'REJECTED';
      await dbSaveDashboard(sql, row.userId, row.data);
      return c.json({ success: true, ticket });
    }
  }
  return c.json({ error: 'Support ticket not found.' }, 404);
});

aiRoutes.get('/api/super-admin/ai-automation/logs', requireSuperAdmin, async (c) => {
  const statusFilter = String(c.req.query('status') || 'ALL').toUpperCase();
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const logs = (await dbGetPlatformSetting<any[]>(c.get('sql'), 'ai_automation_logs')) || [];
  const filtered = logs.filter((l) => {
    if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
    if (q && !String(l.actorEmail || '').toLowerCase().includes(q) && !String(l.action || '').toLowerCase().includes(q) && !String(l.details || '').toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
  return c.json({ logs: filtered.slice(0, 300), total: filtered.length });
});

aiRoutes.get('/api/super-admin/ai-automation/chat-history', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const settings = await loadAiAutomationSettings(sql);
  if (!settings.chatHistory.allowChatHistoryAccess) {
    return c.json({ error: 'Chat History access is disabled in Settings -> Chat History Management.' }, 403);
  }
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const turns = (await dbGetPlatformSetting<any[]>(sql, 'ai_chat_sessions')) || [];
  const filtered = turns.filter(
    (t) => !q || String(t.content || '').toLowerCase().includes(q) || String(t.actorEmail || '').toLowerCase().includes(q)
  );
  return c.json({ turns: filtered.slice(0, 200), total: filtered.length });
});

aiRoutes.delete('/api/super-admin/ai-automation/chat-history', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const existing = (await dbGetPlatformSetting<any[]>(sql, 'ai_chat_sessions')) || [];
  await dbSavePlatformSetting(sql, 'ai_chat_sessions', []);
  return c.json({ success: true, cleared: existing.length });
});

aiRoutes.delete('/api/super-admin/ai-automation/chat-history/:id', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const existing = (await dbGetPlatformSetting<any[]>(sql, 'ai_chat_sessions')) || [];
  const idx = existing.findIndex((t) => t.id === c.req.param('id'));
  if (idx === -1) return c.json({ error: 'Chat entry not found.' }, 404);
  existing.splice(idx, 1);
  await dbSavePlatformSetting(sql, 'ai_chat_sessions', existing);
  return c.json({ success: true });
});

// ==================== EMAIL PREFERENCES & UNSUBSCRIBE ====================

aiRoutes.get('/api/dashboard/preferences/email', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  return c.json({ promoOptOut: Boolean(user.promoOptOut), promoOptOutAt: user.promoOptOutAt || null });
});

aiRoutes.put('/api/dashboard/preferences/email', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const settings = await loadAiAutomationSettings(sql);
  if (!settings.userPermissions.allowUserPromoOptOut) {
    return c.json({ error: 'Email preference self-service is temporarily restricted.' }, 403);
  }
  const { promoOptOut } = await parseJsonBody<{ promoOptOut?: boolean }>(c);
  const optOut = Boolean(promoOptOut);
  user.promoOptOut = optOut;
  user.promoOptOutAt = optOut ? new Date().toISOString() : undefined;
  user.promoOptOutToken = await ensureUserUnsubscribeToken(c.env, user);
  await dbUpsertUser(sql, user);

  return c.json({ success: true, promoOptOut: Boolean(user.promoOptOut), promoOptOutAt: user.promoOptOutAt || null });
});

aiRoutes.get('/api/unsubscribe', async (c) => {
  const token = String(c.req.query('token') || '').trim();
  const sql = c.get('sql');
  const user = token ? await verifyUnsubscribeToken(c.env, sql, token) : null;
  if (!user) {
    return c.html(
      '<!doctype html><html><body style="background:#07070a;color:#f8fafc;font-family:sans-serif;padding:40px;text-align:center;"><h2>Invalid or expired unsubscribe link</h2><p>You can update email preferences inside your RUDRAATMAA Music Distribution dashboard.</p></body></html>',
      400
    );
  }
  user.promoOptOut = true;
  user.promoOptOutAt = new Date().toISOString();
  await dbUpsertUser(sql, user);
  return c.html(
    `<!doctype html><html><body style="background:#07070a;color:#f8fafc;font-family:sans-serif;padding:40px;text-align:center;"><div style="max-width:500px;margin:auto;background:#0d0d12;border:1px solid #d4af37;border-radius:14px;padding:30px;"><h2 style="color:#facc15;margin-top:0;">Unsubscribed Successfully</h2><p>${user.email} has been opted out of RUDRAATMAA Music Distribution promotional emails.</p></div></body></html>`,
    200
  );
});

aiRoutes.post('/api/unsubscribe', async (c) => {
  const body = await parseJsonBody<{ token?: string }>(c);
  const token = String(body.token || c.req.query('token') || '').trim();
  const sql = c.get('sql');
  const user = token ? await verifyUnsubscribeToken(c.env, sql, token) : null;
  if (!user) return c.json({ error: 'Invalid unsubscribe token.' }, 400);
  user.promoOptOut = true;
  user.promoOptOutAt = new Date().toISOString();
  await dbUpsertUser(sql, user);
  return c.json({ success: true, email: user.email, promoOptOut: true });
});
