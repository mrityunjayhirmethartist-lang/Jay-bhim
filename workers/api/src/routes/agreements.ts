import { Hono } from 'hono';
import {
  AgreementAccountType,
  AgreementTemplateRecord,
  AppHonoEnv,
  SignedAgreementRecord
} from '../types';
import {
  dbClaimFirst10PromoSlot,
  dbDeactivateAgreementTemplatesByType,
  dbDeleteAgreementTemplate,
  dbGetActiveAgreementTemplate,
  dbGetAgreementTemplateById,
  dbGetArtistProfileSubmission,
  dbGetDashboard,
  dbGetLatestSignedAgreementByUser,
  dbGetNextAgreementTemplateVersion,
  dbGetPlatformSettings,
  dbGetSignedAgreementById,
  dbGetUserById,
  dbInsertAgreementTemplate,
  dbInsertSignedAgreement,
  dbListAgreementTemplates,
  dbListSignedAgreements,
  dbListSignedAgreementsByUser,
  dbSaveArtistProfileSubmission,
  dbSaveAuditLog,
  dbSaveDashboard,
  dbSaveNotification,
  dbUpdateAgreementTemplate,
  dbUpdateSignedAgreementReview,
  dbUpsertUser
} from '../db/neon';
import {
  computeArtistProfileCompletion,
  evaluateArtistAccessState,
  normalizeArtistProfileStatus,
  resolveAgreementAccountType
} from '../lib/catalog';
import { randomHex } from '../lib/crypto';
import { sendArtistNotificationEmail } from '../lib/email';
import { parseJsonBody } from '../lib/requestBody';
import { sanitizeDownloadFilename, validateDocumentFile } from '../lib/spreadsheet';
import { deleteStoredMedia, getStoredMedia, saveUploadedMedia } from '../lib/storage';
import { getArtistAccessForUser, getAuthenticatedUser, requireAuth, requireSuperAdmin } from '../middleware/auth';

export const agreementRoutes = new Hono<AppHonoEnv>();

function normalizeAgreementType(raw: unknown): AgreementAccountType | null {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'artist' || v === 'individual' || v === 'individual artist') return 'artist';
  if (v === 'label' || v === 'label_manager' || v === 'record label') return 'label';
  return null;
}

function serializeTemplateForAdmin(tpl: AgreementTemplateRecord) {
  return {
    id: tpl.id,
    agreementType: tpl.agreementType,
    title: tpl.title,
    description: tpl.description,
    version: tpl.version,
    originalName: tpl.originalName,
    mimeType: tpl.mimeType,
    sizeBytes: tpl.sizeBytes,
    storageProvider: tpl.storageProvider,
    isActive: tpl.isActive,
    uploadedByEmail: tpl.uploadedByEmail,
    createdAt: tpl.createdAt,
    updatedAt: tpl.updatedAt
  };
}

function serializeTemplateForArtist(tpl: AgreementTemplateRecord) {
  return {
    id: tpl.id,
    agreementType: tpl.agreementType,
    title: tpl.title,
    description: tpl.description,
    version: tpl.version,
    originalName: tpl.originalName,
    sizeBytes: tpl.sizeBytes,
    updatedAt: tpl.updatedAt
  };
}

function serializeSignedForResponse(row: SignedAgreementRecord) {
  return {
    id: row.id,
    userId: row.userId,
    userEmail: row.userEmail,
    artistName: row.artistName,
    accountType: row.accountType,
    templateId: row.templateId || null,
    templateVersion: row.templateVersion,
    templateTitle: row.templateTitle,
    originalName: row.originalName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    status: row.status,
    rejectionReason: row.rejectionReason || null,
    reviewNotes: row.reviewNotes || null,
    reviewedBy: row.reviewedBy || null,
    submittedAt: row.submittedAt,
    reviewedAt: row.reviewedAt || null,
    updatedAt: row.updatedAt
  };
}

function buildPrivatePdfResponse(
  bytes: Uint8Array,
  originalName: string,
  disposition: 'inline' | 'attachment'
): Response {
  const safeName = sanitizeDownloadFilename(originalName || 'agreement.pdf');
  const encoded = encodeURIComponent(safeName);
  return new Response(bytes as any, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${safeName}"; filename*=UTF-8''${encoded}`,
      'Content-Length': String(bytes.byteLength),
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Cache-Control': 'private, no-store, no-cache, must-revalidate'
    }
  });
}

// ==================== SUPER ADMIN: AGREEMENT TEMPLATES ====================

agreementRoutes.get('/api/super-admin/agreements/templates', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const typeParam = c.req.query('type');
  const filterType = typeParam && typeParam !== 'all' ? normalizeAgreementType(typeParam) || undefined : undefined;
  const templates = await dbListAgreementTemplates(sql, filterType);
  const allTemplates = filterType ? await dbListAgreementTemplates(sql) : templates;
  const activeArtist = allTemplates.find((t) => t.agreementType === 'artist' && t.isActive) || null;
  const activeLabel = allTemplates.find((t) => t.agreementType === 'label' && t.isActive) || null;

  return c.json({
    success: true,
    templates: templates.map(serializeTemplateForAdmin),
    active: {
      artist: activeArtist ? serializeTemplateForAdmin(activeArtist) : null,
      label: activeLabel ? serializeTemplateForAdmin(activeLabel) : null
    },
    counts: {
      total: allTemplates.length,
      artistVersions: allTemplates.filter((t) => t.agreementType === 'artist').length,
      labelVersions: allTemplates.filter((t) => t.agreementType === 'label').length
    }
  });
});

agreementRoutes.post('/api/super-admin/agreements/templates', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Super Admin authentication required.' }, 401);

  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = (formData?.get('file') || formData?.get('agreement')) as unknown;
  const file =
    rawFile && typeof rawFile !== 'string' && typeof (rawFile as File).arrayBuffer === 'function'
      ? (rawFile as File)
      : null;

  if (!file) {
    return c.json({ error: 'Please select an official Distribution Agreement PDF file to upload.' }, 400);
  }

  const agreementType = normalizeAgreementType(formData?.get('agreementType') || formData?.get('type'));
  if (!agreementType) {
    return c.json({ error: 'Agreement type must be either "artist" or "label".' }, 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const validation = validateDocumentFile({
    fileName: file.name || `${agreementType}-distribution-agreement.pdf`,
    mimeType: file.type || 'application/pdf',
    bytes
  });
  if (!validation.ok) {
    return c.json({ error: validation.error }, 400);
  }
  if (validation.extension !== '.pdf') {
    return c.json({ error: 'Only PDF files are accepted for official Distribution Agreement templates.' }, 400);
  }

  const sql = c.get('sql');
  const setActiveRaw = String(formData?.get('setActive') ?? 'true').trim().toLowerCase();
  const isActive = setActiveRaw !== 'false' && setActiveRaw !== '0' && setActiveRaw !== 'no';
  const defaultTitle =
    agreementType === 'label' ? 'Official Label Distribution Agreement' : 'Official Artist Distribution Agreement';
  const title = String(formData?.get('title') || defaultTitle).trim().slice(0, 140) || defaultTitle;
  const description = String(formData?.get('description') || '').trim().slice(0, 600);

  const stored = await saveUploadedMedia(
    c.env,
    sql,
    {
      userId: admin.id,
      category: 'agreement-template',
      originalName: validation.safeName,
      mimeType: 'application/pdf',
      bytes
    },
    c.get('fetcher')
  );

  const version = await dbGetNextAgreementTemplateVersion(sql, agreementType);
  const nowIso = new Date().toISOString();
  const template: AgreementTemplateRecord = {
    id: `agt_${agreementType}_v${version}_${Date.now()}_${randomHex(3)}`,
    agreementType,
    title,
    description,
    version,
    fileId: stored.id,
    originalName: validation.safeName,
    mimeType: 'application/pdf',
    sizeBytes: stored.size,
    storageProvider: stored.storageProvider,
    isActive,
    uploadedById: admin.id,
    uploadedByEmail: admin.email,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  if (isActive) {
    await dbDeactivateAgreementTemplatesByType(sql, agreementType);
  }
  await dbInsertAgreementTemplate(sql, template);

  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}_${randomHex(3)}`,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'AGREEMENT_TEMPLATE_UPLOADED',
    entityType: 'AgreementTemplate',
    entityId: template.id,
    details: `Uploaded ${agreementType.toUpperCase()} agreement template v${version} ("${template.title}", ${validation.safeName}, active=${isActive}).`,
    timestamp: nowIso
  });

  return c.json(
    {
      success: true,
      template: serializeTemplateForAdmin(template),
      message: `${agreementType === 'label' ? 'Label' : 'Artist'} Distribution Agreement v${version} uploaded${isActive ? ' and set active' : ''}.`
    },
    201
  );
});

agreementRoutes.patch('/api/super-admin/agreements/templates/:id', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Super Admin authentication required.' }, 401);

  const sql = c.get('sql');
  const existing = await dbGetAgreementTemplateById(sql, c.req.param('id'));
  if (!existing) {
    return c.json({ error: 'Agreement template not found.' }, 404);
  }

  const body = await parseJsonBody<{ title?: string; description?: string; isActive?: boolean }>(c);
  const nowIso = new Date().toISOString();
  const nextTitle = body.title !== undefined ? String(body.title).trim().slice(0, 140) || existing.title : existing.title;
  const nextDesc = body.description !== undefined ? String(body.description).trim().slice(0, 600) : existing.description;
  const nextActive = typeof body.isActive === 'boolean' ? body.isActive : existing.isActive;

  if (nextActive && !existing.isActive) {
    await dbDeactivateAgreementTemplatesByType(sql, existing.agreementType, existing.id);
  }

  const updated: AgreementTemplateRecord = {
    ...existing,
    title: nextTitle,
    description: nextDesc,
    isActive: nextActive,
    updatedAt: nowIso
  };
  await dbUpdateAgreementTemplate(sql, updated);

  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}_${randomHex(3)}`,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: nextActive !== existing.isActive
      ? nextActive
        ? 'AGREEMENT_TEMPLATE_ACTIVATED'
        : 'AGREEMENT_TEMPLATE_DEACTIVATED'
      : 'AGREEMENT_TEMPLATE_UPDATED',
    entityType: 'AgreementTemplate',
    entityId: updated.id,
    details: `Updated ${updated.agreementType.toUpperCase()} agreement template v${updated.version} (active=${updated.isActive}).`,
    timestamp: nowIso
  });

  return c.json({ success: true, template: serializeTemplateForAdmin(updated) });
});

agreementRoutes.get('/api/super-admin/agreements/templates/:id/download', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const tpl = await dbGetAgreementTemplateById(sql, c.req.param('id'));
  if (!tpl) return c.json({ error: 'Agreement template not found.' }, 404);

  const stored = await getStoredMedia(c.env, sql, tpl.fileId, c.get('fetcher'));
  if (!stored) return c.json({ error: 'Agreement PDF file missing from storage.' }, 404);

  const disposition = c.req.query('disposition') === 'inline' ? 'inline' : 'attachment';
  return buildPrivatePdfResponse(stored.bytes, tpl.originalName, disposition);
});

agreementRoutes.delete('/api/super-admin/agreements/templates/:id', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Super Admin authentication required.' }, 401);

  const sql = c.get('sql');
  const tpl = await dbGetAgreementTemplateById(sql, c.req.param('id'));
  if (!tpl) return c.json({ error: 'Agreement template not found.' }, 404);

  await deleteStoredMedia(c.env, sql, tpl.fileId, c.get('fetcher'));
  await dbDeleteAgreementTemplate(sql, tpl.id);

  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}_${randomHex(3)}`,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'AGREEMENT_TEMPLATE_DELETED',
    entityType: 'AgreementTemplate',
    entityId: tpl.id,
    details: `Deleted ${tpl.agreementType.toUpperCase()} agreement template v${tpl.version} ("${tpl.originalName}").`,
    timestamp: new Date().toISOString()
  });

  return c.json({ success: true, deletedId: tpl.id });
});

// ==================== SUPER ADMIN: SIGNED AGREEMENTS REVIEW ====================

agreementRoutes.get('/api/super-admin/agreements/signed', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const statusFilter = String(c.req.query('status') || 'all').trim().toUpperCase();
  const typeFilter = String(c.req.query('accountType') || c.req.query('type') || 'all').trim().toLowerCase();
  const q = String(c.req.query('q') || '').trim().toLowerCase();

  const all = await dbListSignedAgreements(sql);
  const filtered = all.filter((item) => {
    if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
    if (typeFilter !== 'all' && item.accountType !== typeFilter) return false;
    if (
      q &&
      !item.artistName.toLowerCase().includes(q) &&
      !item.userEmail.toLowerCase().includes(q) &&
      !item.originalName.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  return c.json({
    success: true,
    items: filtered.map(serializeSignedForResponse),
    counts: {
      total: all.length,
      underReview: all.filter((i) => i.status === 'UNDER_REVIEW').length,
      approved: all.filter((i) => i.status === 'APPROVED').length,
      rejected: all.filter((i) => i.status === 'REJECTED').length
    }
  });
});

agreementRoutes.get('/api/super-admin/agreements/signed/:id/file', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const row = await dbGetSignedAgreementById(sql, c.req.param('id'));
  if (!row) return c.json({ error: 'Signed agreement not found.' }, 404);

  const stored = await getStoredMedia(c.env, sql, row.fileId, c.get('fetcher'));
  if (!stored) return c.json({ error: 'Signed agreement PDF missing from storage.' }, 404);

  const disposition = c.req.query('disposition') === 'inline' ? 'inline' : 'attachment';
  return buildPrivatePdfResponse(stored.bytes, row.originalName, disposition);
});

agreementRoutes.post('/api/super-admin/agreements/signed/:id/review', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Super Admin authentication required.' }, 401);

  const body = await parseJsonBody<{ decision?: string; reason?: string; notes?: string }>(c);
  const decision = String(body.decision || '').trim().toLowerCase();
  if (decision !== 'approve' && decision !== 'reject') {
    return c.json({ error: 'Decision must be "approve" or "reject".' }, 400);
  }
  const cleanReason = String(body.reason || '').trim();
  const cleanNotes = String(body.notes || '').trim();
  if (decision === 'reject' && !cleanReason) {
    return c.json({ error: 'A rejection reason is required when rejecting a signed agreement.' }, 400);
  }

  const sql = c.get('sql');
  const agreement = await dbGetSignedAgreementById(sql, c.req.param('id'));
  if (!agreement) {
    return c.json({ error: 'Signed agreement not found.' }, 404);
  }
  if (agreement.status === 'APPROVED') {
    return c.json({ error: 'This signed agreement has already been approved.' }, 409);
  }

  const user = await dbGetUserById(sql, agreement.userId);
  if (!user) {
    return c.json({ error: 'Associated artist account not found.' }, 404);
  }

  const submission = await dbGetArtistProfileSubmission(sql, user.id);
  const profileData: Record<string, any> = { ...(submission?.profileData || user.artistProfile || {}) };
  const completion = computeArtistProfileCompletion(profileData);
  const nowIso = new Date().toISOString();

  if (decision === 'approve') {
    await dbUpdateSignedAgreementReview(sql, {
      id: agreement.id,
      status: 'APPROVED',
      rejectionReason: null,
      reviewNotes: cleanNotes || 'Signed Distribution Agreement verified and approved.',
      reviewedBy: admin.email,
      reviewedAt: nowIso
    });

    delete profileData.lastAgreementRejectionReason;
    user.artistProfile = profileData as any;
    user.artistProfileStatus = 'APPROVED';
    if (typeof profileData.country === 'string' && profileData.country.trim()) {
      user.country = profileData.country.trim();
    }
    await dbUpsertUser(sql, user);

    await dbSaveArtistProfileSubmission(sql, {
      id: submission?.id || `ap_${user.id}`,
      userId: user.id,
      userEmail: user.email,
      status: 'APPROVED',
      completionPercent: completion.percent,
      profileData,
      reviewNotes: cleanNotes || 'Stage 2 Distribution Agreement approved. Account fully activated.',
      rejectionReason: undefined,
      reviewedBy: admin.email,
      submittedAt: submission?.submittedAt || nowIso,
      reviewedAt: nowIso
    });

    // Promo eligibility (First-10 Free) is granted only upon Stage 2 Final Approval
    let promoClaimed: any = null;
    const settings = await dbGetPlatformSettings(sql);
    if (settings.first10PromoEnabled !== false) {
      const claimRes = await dbClaimFirst10PromoSlot(sql, {
        userId: user.id,
        userEmail: user.email,
        artistName: profileData.displayName || profileData.stageName || user.fullName,
        approvedBy: admin.email,
        durationDays: settings.first10PromoDurationDays || 30,
        maxSlots: settings.first10PromoLimit || 10,
        notes: cleanNotes || 'Granted upon signed Distribution Agreement approval.'
      });
      if (claimRes.claimed && claimRes.allocation) {
        promoClaimed = claimRes.allocation;
        const dash = await dbGetDashboard(sql, user);
        const days = settings.first10PromoDurationDays || 30;
        dash.planId = 'promo-first-10-monthly';
        user.selectedPlanId = 'promo-first-10-monthly';
        dash.subscription = {
          status: 'active',
          planId: 'promo-first-10-monthly',
          planName: 'First 10 Artists Complimentary Plan',
          billingFrequency: 'monthly',
          startedAt: claimRes.allocation.grantedAt,
          expiresAt: claimRes.allocation.expiresAt,
          renewsAt: String(claimRes.allocation.expiresAt).split('T')[0],
          orderId: `PROMO-${claimRes.allocation.slotNumber}-${Date.now().toString().slice(-5)}`,
          amount: 0,
          autoRenew: false,
          paymentStatus: 'Promotional Slot Activated',
          daysRemaining: days,
          isPromotional: true,
          promoSlotNumber: claimRes.allocation.slotNumber
        };
        await dbUpsertUser(sql, user);
        await dbSaveDashboard(sql, user.id, dash);
      }
    }

    await dbSaveNotification(sql, {
      id: `agr_ok_${Date.now()}_${randomHex(3)}`,
      recipient_user_id: user.id,
      release_id: 'artist_agreement',
      notification_type: 'approved',
      title: promoClaimed
        ? `Account Fully Approved & First-10 Free Slot #${promoClaimed.slotNumber} Activated!`
        : 'Account Fully Approved!',
      message: promoClaimed
        ? 'Your signed Distribution Agreement has been verified. Your Naadferry account is now fully activated with complimentary 1-month distribution (up to 5 releases).'
        : 'Your signed Distribution Agreement has been verified. Your full Naadferry dashboard, music uploads, releases, and subscriptions are now unlocked.',
      release_title: 'Distribution Agreement Approval',
      artist_name: profileData.displayName || profileData.stageName || user.fullName,
      created_at: nowIso,
      expires_at: Date.now() + 14 * 86_400_000
    });

    await sendArtistNotificationEmail(
      c.env,
      sql,
      {
        email: user.email,
        subject: promoClaimed
          ? 'Naadferry Music Distribution: Account Activated + 1-Month Free Distribution!'
          : 'Naadferry Music Distribution: Your Account Is Now Fully Approved!',
        title: promoClaimed
          ? `Welcome to Naadferry (First-10 Slot #${promoClaimed.slotNumber})`
          : 'Your Naadferry Account Is Active',
        body: promoClaimed
          ? `Congratulations ${user.fullName}! Your signed Distribution Agreement has been approved and your account is fully active. You have received Slot #${promoClaimed.slotNumber} (1 month free, up to 5 releases).`
          : `Congratulations ${user.fullName}! Your signed Distribution Agreement has been verified and approved. Your full Naadferry dashboard is now unlocked.`,
        purpose: promoClaimed ? 'promo_activated' : 'agreement_approved'
      },
      c.get('fetcher')
    ).catch(() => {});

    await dbSaveAuditLog(sql, {
      id: `aud_${Date.now()}_${randomHex(3)}`,
      actorEmail: admin.email,
      actorRole: 'SUPER_ADMIN',
      action: 'AGREEMENT_APPROVED_ACCOUNT_ACTIVATED',
      entityType: 'SignedAgreement',
      entityId: agreement.id,
      details: `Approved signed ${agreement.accountType.toUpperCase()} agreement for ${user.email} (template v${agreement.templateVersion}). Account -> FULLY_APPROVED${promoClaimed ? ` (Promo Slot #${promoClaimed.slotNumber})` : ''}.`,
      timestamp: nowIso
    });

    const access = evaluateArtistAccessState(user, {
      status: 'APPROVED',
      profileData,
      reviewedAt: nowIso
    });

    return c.json({
      success: true,
      status: 'APPROVED',
      profileStatus: 'APPROVED',
      displayStatus: 'Fully Approved',
      artistAccess: access,
      promoAllocation: promoClaimed,
      message: 'Signed agreement approved. Artist account is now fully active.'
    });
  }

  // REJECT
  await dbUpdateSignedAgreementReview(sql, {
    id: agreement.id,
    status: 'REJECTED',
    rejectionReason: cleanReason,
    reviewNotes: cleanNotes || cleanReason,
    reviewedBy: admin.email,
    reviewedAt: nowIso
  });

  profileData.lastAgreementRejectionReason = cleanReason;
  user.artistProfile = profileData as any;
  user.artistProfileStatus = 'AGREEMENT_REJECTED';
  await dbUpsertUser(sql, user);

  await dbSaveArtistProfileSubmission(sql, {
    id: submission?.id || `ap_${user.id}`,
    userId: user.id,
    userEmail: user.email,
    status: 'AGREEMENT_REJECTED',
    completionPercent: completion.percent,
    profileData,
    reviewNotes: cleanNotes || cleanReason,
    rejectionReason: cleanReason,
    reviewedBy: admin.email,
    submittedAt: submission?.submittedAt || nowIso,
    reviewedAt: nowIso
  });

  await dbSaveNotification(sql, {
    id: `agr_rej_${Date.now()}_${randomHex(3)}`,
    recipient_user_id: user.id,
    release_id: 'artist_agreement',
    notification_type: 'rejected',
    title: 'Signed Agreement Rejected — Re-upload Required',
    message: `Your signed Distribution Agreement could not be approved. Reason: ${cleanReason}`,
    admin_reason: cleanReason,
    release_title: 'Distribution Agreement Verification',
    artist_name: profileData.displayName || profileData.stageName || user.fullName,
    created_at: nowIso,
    expires_at: Date.now() + 14 * 86_400_000
  });

  await sendArtistNotificationEmail(
    c.env,
    sql,
    {
      email: user.email,
      subject: 'Naadferry Music Distribution: Signed Agreement Requires Re-upload',
      title: 'Signed Agreement Not Approved',
      body: `Hello ${user.fullName}, your signed Distribution Agreement requires updates before your account can be activated. Reason: ${cleanReason}. Please sign in, re-download the official agreement, correct the issue, and upload again.`,
      purpose: 'agreement_rejected'
    },
    c.get('fetcher')
  ).catch(() => {});

  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}_${randomHex(3)}`,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'AGREEMENT_REJECTED',
    entityType: 'SignedAgreement',
    entityId: agreement.id,
    details: `Rejected signed ${agreement.accountType.toUpperCase()} agreement for ${user.email}. Reason: ${cleanReason}`,
    timestamp: nowIso
  });

  const access = evaluateArtistAccessState(user, {
    status: 'AGREEMENT_REJECTED',
    profileData,
    rejectionReason: cleanReason,
    reviewedAt: nowIso
  });

  return c.json({
    success: true,
    status: 'REJECTED',
    profileStatus: 'AGREEMENT_REJECTED',
    displayStatus: 'Agreement Rejected',
    artistAccess: access,
    message: 'Signed agreement rejected. Artist has been notified to re-upload.'
  });
});

// ==================== ARTIST / LABEL: AGREEMENT WORKFLOW ====================

agreementRoutes.get('/api/artist/agreement/status', requireAuth, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const [submission, history] = await Promise.all([
    dbGetArtistProfileSubmission(sql, user.id),
    dbListSignedAgreementsByUser(sql, user.id)
  ]);
  const access = evaluateArtistAccessState(user, submission);
  const accountType = resolveAgreementAccountType(user, submission?.profileData || user.artistProfile);
  const activeTemplate = access.isProfileStageApproved
    ? await dbGetActiveAgreementTemplate(sql, accountType)
    : null;
  const latest = history[0] || null;

  return c.json({
    success: true,
    accountType,
    accessState: access.state,
    artistAccess: access,
    canDownloadTemplate: Boolean(access.isProfileStageApproved && activeTemplate),
    canUploadSigned: access.state === 'AGREEMENT_PENDING' || access.state === 'AGREEMENT_REJECTED',
    activeTemplate: activeTemplate ? serializeTemplateForArtist(activeTemplate) : null,
    templateMissing: Boolean(access.isProfileStageApproved && !activeTemplate),
    latestSignedAgreement: latest ? serializeSignedForResponse(latest) : null,
    history: history.map(serializeSignedForResponse)
  });
});

agreementRoutes.get('/api/artist/agreement/template/download', requireAuth, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const access = await getArtistAccessForUser(c, user);
  if (!access.isProfileStageApproved) {
    return c.json(
      {
        error: 'Your profile must pass Stage 1 Super Admin approval before you can download your official Distribution Agreement.',
        code: access.state
      },
      403
    );
  }

  const sql = c.get('sql');
  const submission = await dbGetArtistProfileSubmission(sql, user.id);
  const accountType = resolveAgreementAccountType(user, submission?.profileData || user.artistProfile);
  const tpl = await dbGetActiveAgreementTemplate(sql, accountType);
  if (!tpl) {
    return c.json(
      {
        error: `No active official ${accountType === 'label' ? 'Label' : 'Artist'} Distribution Agreement has been uploaded by Naadferry yet. Please contact support@naadferry.online.`,
        code: 'AGREEMENT_TEMPLATE_NOT_CONFIGURED'
      },
      404
    );
  }

  const stored = await getStoredMedia(c.env, sql, tpl.fileId, c.get('fetcher'));
  if (!stored) return c.json({ error: 'Agreement PDF file missing from storage.' }, 404);

  const disposition = c.req.query('disposition') === 'inline' ? 'inline' : 'attachment';
  return buildPrivatePdfResponse(stored.bytes, tpl.originalName, disposition);
});

agreementRoutes.post('/api/artist/agreement/upload', requireAuth, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const submission = await dbGetArtistProfileSubmission(sql, user.id);
  const currentStatus = normalizeArtistProfileStatus(submission?.status || user.artistProfileStatus);

  if (currentStatus === 'APPROVED') {
    return c.json({ error: 'Your account is already fully approved.', code: 'ALREADY_APPROVED' }, 409);
  }
  if (currentStatus === 'AGREEMENT_UNDER_REVIEW') {
    return c.json(
      {
        error: 'Your signed Distribution Agreement is already uploaded and under Super Admin review.',
        code: 'AGREEMENT_UNDER_REVIEW'
      },
      409
    );
  }
  if (currentStatus !== 'PROFILE_APPROVED' && currentStatus !== 'AGREEMENT_REJECTED') {
    return c.json(
      {
        error: 'Your profile must be approved by Super Admin before uploading a signed Distribution Agreement.',
        code: 'PROFILE_NOT_STAGE1_APPROVED'
      },
      403
    );
  }

  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = (formData?.get('file') || formData?.get('agreement')) as unknown;
  const file =
    rawFile && typeof rawFile !== 'string' && typeof (rawFile as File).arrayBuffer === 'function'
      ? (rawFile as File)
      : null;

  if (!file) {
    return c.json({ error: 'Please select your signed Distribution Agreement PDF file.' }, 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const validation = validateDocumentFile({
    fileName: file.name || 'signed-distribution-agreement.pdf',
    mimeType: file.type || 'application/pdf',
    bytes
  });
  if (!validation.ok) {
    return c.json({ error: validation.error }, 400);
  }
  if (validation.extension !== '.pdf') {
    return c.json({ error: 'Only PDF files are accepted for signed Distribution Agreements.' }, 400);
  }

  const profileData: Record<string, any> = { ...(submission?.profileData || user.artistProfile || {}) };
  const accountType = resolveAgreementAccountType(user, profileData);
  const activeTemplate = await dbGetActiveAgreementTemplate(sql, accountType);
  if (!activeTemplate) {
    return c.json(
      {
        error: `No active official ${accountType === 'label' ? 'Label' : 'Artist'} Distribution Agreement is currently published. Please contact support@naadferry.online.`,
        code: 'AGREEMENT_TEMPLATE_NOT_CONFIGURED'
      },
      404
    );
  }

  const stored = await saveUploadedMedia(
    c.env,
    sql,
    {
      userId: user.id,
      category: 'signed-agreement',
      originalName: validation.safeName,
      mimeType: 'application/pdf',
      bytes
    },
    c.get('fetcher')
  );

  const nowIso = new Date().toISOString();
  const signedRecord: SignedAgreementRecord = {
    id: `sagr_${Date.now()}_${randomHex(4)}`,
    userId: user.id,
    userEmail: user.email,
    artistName: String(profileData.displayName || profileData.stageName || user.fullName || user.email),
    accountType,
    templateId: activeTemplate.id,
    templateVersion: activeTemplate.version,
    templateTitle: activeTemplate.title,
    fileId: stored.id,
    originalName: validation.safeName,
    mimeType: 'application/pdf',
    sizeBytes: stored.size,
    storageProvider: stored.storageProvider,
    status: 'UNDER_REVIEW',
    rejectionReason: null,
    reviewNotes: null,
    reviewedBy: null,
    submittedAt: nowIso,
    reviewedAt: null,
    updatedAt: nowIso
  };

  await dbInsertSignedAgreement(sql, signedRecord);

  const completion = computeArtistProfileCompletion(profileData);
  user.artistProfile = profileData as any;
  user.artistProfileStatus = 'AGREEMENT_UNDER_REVIEW';
  await dbUpsertUser(sql, user);

  await dbSaveArtistProfileSubmission(sql, {
    id: submission?.id || `ap_${user.id}`,
    userId: user.id,
    userEmail: user.email,
    status: 'AGREEMENT_UNDER_REVIEW',
    completionPercent: completion.percent,
    profileData,
    reviewNotes: `Signed ${accountType} agreement uploaded (${validation.safeName}). Awaiting Super Admin verification.`,
    rejectionReason: undefined,
    reviewedBy: submission?.reviewedBy,
    submittedAt: submission?.submittedAt || nowIso,
    reviewedAt: submission?.reviewedAt
  });

  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}_${randomHex(3)}`,
    actorEmail: user.email,
    actorRole: user.role,
    action: currentStatus === 'AGREEMENT_REJECTED' ? 'SIGNED_AGREEMENT_RESUBMITTED' : 'SIGNED_AGREEMENT_UPLOADED',
    entityType: 'SignedAgreement',
    entityId: signedRecord.id,
    details: `${user.email} uploaded signed ${accountType.toUpperCase()} agreement ("${validation.safeName}", template v${activeTemplate.version}). Status -> AGREEMENT_UNDER_REVIEW.`,
    timestamp: nowIso
  });

  await sendArtistNotificationEmail(
    c.env,
    sql,
    {
      email: user.email,
      subject: 'Naadferry Music Distribution: Signed Agreement Received for Review',
      title: 'Signed Agreement Under Review',
      body: `Thank you ${user.fullName}. We received your signed ${accountType === 'label' ? 'Label' : 'Artist'} Distribution Agreement ("${validation.safeName}"). Our team will verify it and activate your account once approved.`,
      purpose: 'agreement_uploaded'
    },
    c.get('fetcher')
  ).catch(() => {});

  const access = evaluateArtistAccessState(user, {
    status: 'AGREEMENT_UNDER_REVIEW',
    profileData,
    submittedAt: submission?.submittedAt || nowIso,
    reviewedAt: submission?.reviewedAt
  });

  return c.json(
    {
      success: true,
      signedAgreement: serializeSignedForResponse(signedRecord),
      status: 'AGREEMENT_UNDER_REVIEW',
      displayStatus: 'Agreement Under Review',
      accessState: 'AGREEMENT_UNDER_REVIEW',
      artistAccess: access,
      message: 'Signed Distribution Agreement submitted successfully and is now under Super Admin review.'
    },
    201
  );
});

agreementRoutes.get('/api/artist/agreement/signed/:id/download', requireAuth, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const row = await dbGetSignedAgreementById(sql, c.req.param('id'));
  if (!row || row.userId !== user.id) {
    return c.json({ error: 'Signed agreement not found.' }, 404);
  }

  const stored = await getStoredMedia(c.env, sql, row.fileId, c.get('fetcher'));
  if (!stored) return c.json({ error: 'Signed agreement PDF missing from storage.' }, 404);

  const disposition = c.req.query('disposition') === 'inline' ? 'inline' : 'attachment';
  return buildPrivatePdfResponse(stored.bytes, row.originalName, disposition);
});
