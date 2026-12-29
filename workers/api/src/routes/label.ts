import { Context, Hono } from 'hono';
import { AppHonoEnv, StoredUser } from '../types';
import {
  dbGetDashboard,
  dbGetUserByEmail,
  dbGetUserById,
  dbSaveAuditLog,
  dbSaveNotification
} from '../db/neon';
import {
  LabelArtistLinkRecord,
  LabelAgreementRecord,
  LabelInvitationRecord,
  LabelPayoutRecord,
  LabelReleaseRecord,
  LabelRevenueSplitRecord,
  LabelRightsRecord,
  LabelTeamMemberRecord,
  LabelTransferRequestRecord,
  dbFindActiveTeamMembershipForUser,
  dbGetLabelAgreementById,
  dbGetLabelArtistLinkByEmail,
  dbGetLabelArtistLinkById,
  dbGetLabelInvitationById,
  dbGetLabelPayoutById,
  dbGetLabelReleaseById,
  dbGetLabelRevenueSplitById,
  dbGetLabelRightsRecordById,
  dbGetLabelTeamMemberById,
  dbGetLabelTransferRequestById,
  dbInsertLabelActivity,
  dbInsertLabelChange,
  dbInsertLabelInvitation,
  dbInsertLabelRelease,
  dbListInvitationsForArtistEmail,
  dbListLabelActivities,
  dbListLabelAgreements,
  dbListLabelArtistLinks,
  dbListLabelChanges,
  dbListLabelInvitations,
  dbListLabelPayouts,
  dbListLabelReleases,
  dbListLabelRevenueSplits,
  dbListLabelRightsRecords,
  dbListLabelRolePermissions,
  dbListLabelTeamMembers,
  dbListLabelTransferRequests,
  dbUpdateLabelInvitationStatus,
  dbUpdateLabelRelease,
  dbUpsertLabelAgreement,
  dbUpsertLabelArtistLink,
  dbUpsertLabelPayout,
  dbUpsertLabelRevenueSplit,
  dbUpsertLabelRightsRecord,
  dbUpsertLabelRolePermission,
  dbUpsertLabelTeamMember,
  dbUpsertLabelTransferRequest
} from '../db/labelDb';
import {
  ALL_LABEL_PERMISSIONS,
  CONFIGURABLE_LABEL_ROLES,
  DEFAULT_LABEL_ROLE_PERMISSIONS,
  LabelPermissionKey,
  LabelTeamRole,
  clampSharePct,
  normalizeLabelRole,
  resolveEffectivePermissions,
  sanitizeCsvCell
} from '../lib/labelPermissions';
import { randomHex } from '../lib/crypto';
import { parseJsonBody } from '../lib/requestBody';
import { buildApprovalBlockedResponse, getArtistAccessForUser, getAuthenticatedUser, requireAuth, requireSuperAdmin } from '../middleware/auth';

export const labelRoutes = new Hono<AppHonoEnv>();

interface LabelContext {
  user: StoredUser;
  labelOwnerId: string;
  labelName: string;
  role: LabelTeamRole;
  permissions: Record<LabelPermissionKey, boolean>;
  isOwner: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isLabelAccountUser(user: StoredUser): boolean {
  const roleUpper = String(user.role || '').trim().toUpperCase();
  return roleUpper === 'LABEL' || roleUpper === 'LABEL_MANAGER' || roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN';
}

async function resolveLabelContext(
  c: Context<AppHonoEnv>,
  requiredPermission?: LabelPermissionKey,
  options?: { allowUnapprovedOwner?: boolean }
): Promise<{ ctx?: LabelContext; errorResponse?: Response }> {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return { errorResponse: c.json({ error: 'Authentication required. Please log in.' }, 401) };
  }

  const sql = c.get('sql');
  let labelOwnerId = '';
  let labelName = '';
  let role: LabelTeamRole = 'VIEWER';
  let memberOverrides: Partial<Record<LabelPermissionKey, boolean>> | null = null;

  if (isLabelAccountUser(user)) {
    const roleUpper = String(user.role || '').trim().toUpperCase();
    const isPrivileged = roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN';
    if (!options?.allowUnapprovedOwner && !isPrivileged) {
      const access = await getArtistAccessForUser(c, user);
      if (!access.isApproved) {
        return { errorResponse: await buildApprovalBlockedResponse(c, access, 'Label Dashboard features') };
      }
    }
    labelOwnerId = user.id;
    labelName = String(user.artistProfile?.displayName || user.fullName || 'Label Account').trim();
    role = 'OWNER';
  } else {
    const membership = await dbFindActiveTeamMembershipForUser(sql, user.id, user.email);
    if (!membership) {
      return {
        errorResponse: c.json(
          {
            error: 'Label Dashboard access requires a Label account or an active Label Team membership.',
            code: 'LABEL_ACCESS_REQUIRED'
          },
          403
        )
      };
    }
    labelOwnerId = membership.labelOwnerId;
    role = membership.role;
    memberOverrides = membership.permissionsOverride || null;
    const ownerUser = await dbGetUserById(sql, labelOwnerId);
    labelName = String(ownerUser?.artistProfile?.displayName || ownerUser?.fullName || 'Partner Label').trim();
  }

  let storedRoleOverrides: Partial<Record<LabelPermissionKey, boolean>> | null = null;
  if (role !== 'OWNER') {
    const roleRows = await dbListLabelRolePermissions(sql, labelOwnerId);
    const match = roleRows.find((r) => r.role === role);
    storedRoleOverrides = match?.permissions || null;
  }

  const permissions = resolveEffectivePermissions(role, storedRoleOverrides, memberOverrides);

  if (requiredPermission && !permissions[requiredPermission]) {
    return {
      errorResponse: c.json(
        {
          error: `Permission denied: Your role (${role}) does not have "${requiredPermission}" access.`,
          code: 'LABEL_PERMISSION_DENIED',
          requiredPermission,
          role
        },
        403
      )
    };
  }

  return {
    ctx: {
      user,
      labelOwnerId,
      labelName,
      role,
      permissions,
      isOwner: role === 'OWNER'
    }
  };
}

async function logActivity(
  c: Context<AppHonoEnv>,
  ctx: LabelContext,
  params: { action: string; module: string; entityType: string; entityId: string; summary: string; metadata?: Record<string, any> }
) {
  await dbInsertLabelActivity(c.get('sql'), {
    id: `lakt_${Date.now()}_${randomHex(3)}`,
    labelOwnerId: ctx.labelOwnerId,
    actorUserId: ctx.user.id,
    actorEmail: ctx.user.email,
    actorRole: ctx.role,
    action: params.action,
    module: params.module,
    entityType: params.entityType,
    entityId: params.entityId,
    summary: params.summary,
    metadata: params.metadata || {},
    createdAt: new Date().toISOString()
  }).catch(() => {});
}

async function logChange(
  c: Context<AppHonoEnv>,
  ctx: LabelContext,
  params: { module: string; entityType: string; entityId: string; entityLabel: string; changeType: string; oldValue?: Record<string, any> | null; newValue?: Record<string, any> | null }
) {
  await dbInsertLabelChange(c.get('sql'), {
    id: `lchg_${Date.now()}_${randomHex(3)}`,
    labelOwnerId: ctx.labelOwnerId,
    actorUserId: ctx.user.id,
    actorEmail: ctx.user.email,
    actorRole: ctx.role,
    module: params.module,
    entityType: params.entityType,
    entityId: params.entityId,
    entityLabel: params.entityLabel,
    changeType: params.changeType,
    oldValue: params.oldValue || null,
    newValue: params.newValue || null,
    createdAt: new Date().toISOString()
  }).catch(() => {});
}

async function loadCombinedLabelReleases(
  sql: AppHonoEnv['Variables']['sql'],
  ownerId: string,
  ownerLabelName: string
): Promise<LabelReleaseRecord[]> {
  const [labelReleases, ownerUser] = await Promise.all([
    dbListLabelReleases(sql, ownerId),
    dbGetUserById(sql, ownerId)
  ]);

  const knownSourceIds = new Set(labelReleases.map((r) => r.sourceReleaseId).filter((id): id is string => Boolean(id)));
  const synthetic: LabelReleaseRecord[] = [];
  if (ownerUser) {
    const dash = await dbGetDashboard(sql, ownerUser).catch(() => null);
    for (const rel of dash?.releases || []) {
      if (knownSourceIds.has(rel.id)) continue;
      synthetic.push({
        id: rel.id,
        labelOwnerId: ownerId,
        sourceReleaseId: rel.id,
        sourceUserId: ownerId,
        artistLinkId: null,
        artistName: rel.artist || ownerUser.fullName || 'Label Release',
        title: rel.title || 'Untitled Release',
        releaseType: rel.type === 'EP' || rel.type === 'Album' ? rel.type : 'Single',
        upc: rel.upc || '',
        isrc: rel.tracks?.[0]?.isrc || '',
        catalogNumber: rel.catalogNumber || '',
        labelName: rel.label || ownerLabelName,
        primaryGenre: rel.primaryGenre || rel.genre || 'Independent',
        secondaryGenre: rel.secondaryGenre || '',
        language: rel.language || 'Hindi',
        releaseDate: rel.releaseDate || '',
        pLine: rel.pLine || '',
        cLine: rel.cLine || '',
        copyrightOwner: rel.copyrightOwner || ownerLabelName,
        territories: rel.territories || 'Worldwide',
        tracksCount: rel.tracks?.length || 1,
        status: rel.status || 'Submitted',
        batchId: null,
        streams: 0,
        grossRoyaltyInr: 0,
        metadata: { source: 'owner_dashboard' },
        createdByEmail: ownerUser.email,
        createdAt: rel.submittedAt || new Date().toISOString(),
        updatedAt: rel.updatedAt || rel.submittedAt || new Date().toISOString()
      });
    }
  }
  return [...labelReleases, ...synthetic].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function buildArtistRoyaltySummary(
  artists: LabelArtistLinkRecord[],
  releases: LabelReleaseRecord[],
  splits: LabelRevenueSplitRecord[],
  payouts: LabelPayoutRecord[]
) {
  return artists.map((artist) => {
    const artistReleases = releases.filter(
      (r) =>
        r.artistLinkId === artist.id ||
        r.artistName.trim().toLowerCase() === artist.artistName.trim().toLowerCase() ||
        (artist.stageName && r.artistName.trim().toLowerCase() === artist.stageName.trim().toLowerCase())
    );
    const totalStreams = artistReleases.reduce((s, r) => s + Number(r.streams || 0), 0);
    const grossRoyaltyInr = artistReleases.reduce((s, r) => s + Number(r.grossRoyaltyInr || 0), 0);
    const activeSplit = splits.find((sp) => sp.artistLinkId === artist.id && !sp.releaseId && sp.status === 'ACTIVE');
    const labelSharePct = activeSplit ? activeSplit.labelSharePct : 0;
    const artistSharePct = activeSplit ? activeSplit.artistSharePct : 100;
    const labelShareInr = Math.round(((grossRoyaltyInr * labelSharePct) / 100) * 100) / 100;
    const artistNetInr = Math.round((grossRoyaltyInr - labelShareInr) * 100) / 100;
    const totalPaidInr = payouts
      .filter((p) => p.artistLinkId === artist.id && p.status === 'COMPLETED')
      .reduce((s, p) => s + Number(p.artistNetAmountInr || 0), 0);
    const pendingBalanceInr = Math.max(0, Math.round((artistNetInr - totalPaidInr) * 100) / 100);
    return {
      artistLinkId: artist.id,
      artistName: artist.artistName,
      artistEmail: artist.artistEmail,
      stageName: artist.stageName,
      status: artist.status,
      rightsGranted: artist.rightsGranted,
      agreementStatus: artist.agreementStatus,
      releaseCount: artistReleases.length,
      totalStreams,
      grossRoyaltyInr: Math.round(grossRoyaltyInr * 100) / 100,
      hasActiveSplit: Boolean(activeSplit),
      labelSharePct,
      artistSharePct,
      labelShareInr,
      artistNetInr,
      totalPaidInr: Math.round(totalPaidInr * 100) / 100,
      pendingBalanceInr
    };
  });
}

// ==================== CONTEXT & OVERVIEW ====================
labelRoutes.get('/api/label/context', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, undefined, { allowUnapprovedOwner: true });
  if (errorResponse || !ctx) return errorResponse!;
  const access = ctx.isOwner ? await getArtistAccessForUser(c, ctx.user) : null;
  return c.json({
    success: true,
    labelOwnerId: ctx.labelOwnerId,
    labelName: ctx.labelName,
    role: ctx.role,
    isOwner: ctx.isOwner,
    permissions: ctx.permissions,
    isApproved: access ? access.isApproved : true,
    accessState: access?.state || 'APPROVED',
    user: { id: ctx.user.id, fullName: ctx.user.fullName, email: ctx.user.email }
  });
});

labelRoutes.get('/api/label/overview', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c);
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const [artists, invitations, releases, splits, payouts, agreements, rights, transfers, team, activities] =
    await Promise.all([
      dbListLabelArtistLinks(sql, ctx.labelOwnerId),
      dbListLabelInvitations(sql, ctx.labelOwnerId),
      loadCombinedLabelReleases(sql, ctx.labelOwnerId, ctx.labelName),
      dbListLabelRevenueSplits(sql, ctx.labelOwnerId),
      dbListLabelPayouts(sql, ctx.labelOwnerId),
      dbListLabelAgreements(sql, ctx.labelOwnerId),
      dbListLabelRightsRecords(sql, ctx.labelOwnerId),
      dbListLabelTransferRequests(sql, ctx.labelOwnerId),
      dbListLabelTeamMembers(sql, ctx.labelOwnerId),
      dbListLabelActivities(sql, ctx.labelOwnerId, 10)
    ]);

  return c.json({
    success: true,
    labelName: ctx.labelName,
    role: ctx.role,
    permissions: ctx.permissions,
    summary: {
      activeArtistsCount: artists.filter((a) => a.status === 'ACTIVE').length,
      totalArtistsCount: artists.length,
      pendingInvitationsCount: invitations.filter((i) => i.status === 'PENDING').length,
      totalReleasesCount: releases.length,
      liveReleasesCount: releases.filter((r) => ['Live', 'Distributed', 'Delivered', 'Approved'].includes(r.status)).length,
      totalStreams: releases.reduce((s, r) => s + Number(r.streams || 0), 0),
      totalGrossRoyaltyInr: Math.round(releases.reduce((s, r) => s + Number(r.grossRoyaltyInr || 0), 0) * 100) / 100,
      totalPaidOutInr: Math.round(payouts.filter((p) => p.status === 'COMPLETED').reduce((s, p) => s + Number(p.artistNetAmountInr || 0), 0) * 100) / 100,
      activeSplitsCount: splits.filter((s) => s.status === 'ACTIVE').length,
      activeAgreementsCount: agreements.filter((a) => a.status === 'ACTIVE').length,
      activeRightsCount: rights.filter((r) => r.status === 'ACTIVE').length,
      pendingTransfersCount: transfers.filter((t) => t.status === 'PENDING' || t.status === 'UNDER_REVIEW').length,
      teamMembersCount: team.filter((m) => m.status !== 'REMOVED').length + 1
    },
    recentActivity: activities,
    topReleases: releases.slice(0, 6)
  });
});

// ==================== A. ARTIST MANAGEMENT ====================
labelRoutes.get('/api/label/artists', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'artists:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const statusFilter = String(c.req.query('status') || '').trim().toUpperCase();
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const [artists, releases, agreements, rights] = await Promise.all([
    dbListLabelArtistLinks(sql, ctx.labelOwnerId),
    loadCombinedLabelReleases(sql, ctx.labelOwnerId, ctx.labelName),
    dbListLabelAgreements(sql, ctx.labelOwnerId),
    dbListLabelRightsRecords(sql, ctx.labelOwnerId)
  ]);

  const enriched = artists
    .map((a) => ({
      ...a,
      releaseCount: releases.filter((r) => r.artistLinkId === a.id || r.artistName.toLowerCase() === a.artistName.toLowerCase()).length,
      activeAgreementId: agreements.find((ag) => ag.artistLinkId === a.id && ag.status === 'ACTIVE')?.id || null,
      activeRightsCount: rights.filter((rg) => rg.artistLinkId === a.id && rg.status === 'ACTIVE').length
    }))
    .filter((a) => {
      if (statusFilter && statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (q && !a.artistName.toLowerCase().includes(q) && !a.artistEmail.toLowerCase().includes(q) && !a.stageName.toLowerCase().includes(q) && !a.primaryGenre.toLowerCase().includes(q)) return false;
      return true;
    });

  return c.json({
    success: true,
    artists: enriched,
    counts: {
      total: artists.length,
      active: artists.filter((a) => a.status === 'ACTIVE').length,
      suspended: artists.filter((a) => a.status === 'SUSPENDED').length,
      withRights: artists.filter((a) => a.rightsGranted).length
    }
  });
});

labelRoutes.get('/api/label/artists/:id', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'artists:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const artist = await dbGetLabelArtistLinkById(sql, c.req.param('id'), ctx.labelOwnerId);
  if (!artist) return c.json({ error: 'Artist record not found in your label roster.' }, 404);
  const [releases, agreements, rights, splits, payouts] = await Promise.all([
    loadCombinedLabelReleases(sql, ctx.labelOwnerId, ctx.labelName),
    dbListLabelAgreements(sql, ctx.labelOwnerId),
    dbListLabelRightsRecords(sql, ctx.labelOwnerId),
    dbListLabelRevenueSplits(sql, ctx.labelOwnerId),
    dbListLabelPayouts(sql, ctx.labelOwnerId)
  ]);
  const artistReleases = releases.filter((r) => r.artistLinkId === artist.id || r.artistName.trim().toLowerCase() === artist.artistName.trim().toLowerCase());
  return c.json({
    success: true,
    artist,
    releases: artistReleases,
    agreements: agreements.filter((a) => a.artistLinkId === artist.id),
    rights: rights.filter((r) => r.artistLinkId === artist.id),
    revenueSplits: splits.filter((s) => s.artistLinkId === artist.id),
    payouts: payouts.filter((p) => p.artistLinkId === artist.id),
    metrics: {
      releaseCount: artistReleases.length,
      totalStreams: artistReleases.reduce((s, r) => s + Number(r.streams || 0), 0),
      grossRoyaltyInr: Math.round(artistReleases.reduce((s, r) => s + Number(r.grossRoyaltyInr || 0), 0) * 100) / 100
    }
  });
});

labelRoutes.patch('/api/label/artists/:id', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'artists:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const existing = await dbGetLabelArtistLinkById(sql, c.req.param('id'), ctx.labelOwnerId);
  if (!existing) return c.json({ error: 'Artist not found.' }, 404);
  const body = await parseJsonBody<Record<string, any>>(c);
  const nextStatus = body.status && ['ACTIVE', 'SUSPENDED', 'REMOVED'].includes(String(body.status).toUpperCase())
    ? (String(body.status).toUpperCase() as LabelArtistLinkRecord['status'])
    : existing.status;

  // SECURITY: rightsGranted cannot be modified via artist profile patch; managed strictly via Rights & Agreements
  const updated: LabelArtistLinkRecord = {
    ...existing,
    stageName: body.stageName !== undefined ? String(body.stageName).trim().slice(0, 120) : existing.stageName,
    primaryGenre: body.primaryGenre !== undefined ? String(body.primaryGenre).trim().slice(0, 80) : existing.primaryGenre,
    notes: body.notes !== undefined ? String(body.notes).trim().slice(0, 800) : existing.notes,
    status: nextStatus,
    updatedAt: new Date().toISOString()
  };
  await dbUpsertLabelArtistLink(sql, updated);
  await logActivity(c, ctx, { action: 'ARTIST_PROFILE_UPDATED', module: 'Artist Management', entityType: 'LabelArtist', entityId: updated.id, summary: `Updated management profile for ${updated.artistName} (${updated.status}).` });
  await logChange(c, ctx, { module: 'Artist Management', entityType: 'LabelArtist', entityId: updated.id, entityLabel: updated.artistName, changeType: 'UPDATED', oldValue: { status: existing.status, stageName: existing.stageName, primaryGenre: existing.primaryGenre }, newValue: { status: updated.status, stageName: updated.stageName, primaryGenre: updated.primaryGenre } });
  return c.json({ success: true, artist: updated });
});

labelRoutes.get('/api/label/invitations', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'artists:read');
  if (errorResponse || !ctx) return errorResponse!;
  const statusFilter = String(c.req.query('status') || '').trim().toUpperCase();
  const all = await dbListLabelInvitations(c.get('sql'), ctx.labelOwnerId);
  return c.json({
    success: true,
    invitations: statusFilter && statusFilter !== 'ALL' ? all.filter((i) => i.status === statusFilter) : all,
    counts: {
      total: all.length,
      pending: all.filter((i) => i.status === 'PENDING').length,
      accepted: all.filter((i) => i.status === 'ACCEPTED').length,
      rejected: all.filter((i) => i.status === 'REJECTED').length,
      cancelled: all.filter((i) => i.status === 'CANCELLED').length
    }
  });
});

labelRoutes.post('/api/label/invitations', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'artists:invite');
  if (errorResponse || !ctx) return errorResponse!;
  const body = await parseJsonBody<Record<string, any>>(c);
  const artistEmail = String(body.artistEmail || body.email || '').trim().toLowerCase();
  const artistName = String(body.artistName || body.name || '').trim().slice(0, 120);
  if (!artistEmail || !EMAIL_RE.test(artistEmail)) return c.json({ error: 'Please provide a valid artist email address.' }, 400);
  if (!artistName) return c.json({ error: 'Artist name is required.' }, 400);

  const sql = c.get('sql');
  const existingLink = await dbGetLabelArtistLinkByEmail(sql, ctx.labelOwnerId, artistEmail);
  if (existingLink && existingLink.status === 'ACTIVE') return c.json({ error: 'This artist is already on your Label Roster.' }, 409);
  const allInv = await dbListLabelInvitations(sql, ctx.labelOwnerId);
  if (allInv.some((i) => i.artistEmail.toLowerCase() === artistEmail && i.status === 'PENDING')) {
    return c.json({ error: 'A pending invitation already exists for this email address.' }, 409);
  }

  const labelShare = clampSharePct(body.proposedLabelSharePct, 20);
  const artistShare = Math.round((100 - labelShare) * 100) / 100;
  const matchedUser = await dbGetUserByEmail(sql, artistEmail).catch(() => null);
  const nowIso = new Date().toISOString();
  const invitation: LabelInvitationRecord = {
    id: `linv_${Date.now()}_${randomHex(4)}`,
    labelOwnerId: ctx.labelOwnerId,
    labelName: ctx.labelName,
    artistEmail,
    artistName,
    artistUserId: matchedUser?.id || null,
    proposedLabelSharePct: labelShare,
    proposedArtistSharePct: artistShare,
    message: String(body.message || '').trim().slice(0, 800),
    status: 'PENDING',
    responseNote: null,
    invitedById: ctx.user.id,
    invitedByEmail: ctx.user.email,
    invitedAt: nowIso,
    respondedAt: null,
    updatedAt: nowIso
  };
  await dbInsertLabelInvitation(sql, invitation);
  if (matchedUser) {
    await dbSaveNotification(sql, {
      id: `lnot_${Date.now()}_${randomHex(3)}`,
      recipient_user_id: matchedUser.id,
      release_id: invitation.id,
      notification_type: 'approved',
      title: `Label Invitation from ${ctx.labelName}`,
      message: `${ctx.labelName} invited you to join their Artist Roster. Accepting does not automatically transfer music rights.`,
      release_title: 'Label Roster Invitation',
      artist_name: ctx.labelName,
      created_at: nowIso,
      expires_at: Date.now() + 30 * 86_400_000
    }).catch(() => {});
  }
  await logActivity(c, ctx, { action: 'ARTIST_INVITATION_SENT', module: 'Artist Management', entityType: 'LabelInvitation', entityId: invitation.id, summary: `Sent roster invitation to ${artistName} (${artistEmail}).` });
  return c.json({ success: true, invitation }, 201);
});

labelRoutes.post('/api/label/invitations/:id/cancel', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'artists:invite');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const inv = await dbGetLabelInvitationById(sql, c.req.param('id'));
  if (!inv || inv.labelOwnerId !== ctx.labelOwnerId) return c.json({ error: 'Invitation not found.' }, 404);
  if (inv.status !== 'PENDING') return c.json({ error: 'Only pending invitations can be cancelled.' }, 409);
  await dbUpdateLabelInvitationStatus(sql, { id: inv.id, status: 'CANCELLED', responseNote: 'Cancelled by label.', updatedAt: new Date().toISOString() });
  await logActivity(c, ctx, { action: 'ARTIST_INVITATION_CANCELLED', module: 'Artist Management', entityType: 'LabelInvitation', entityId: inv.id, summary: `Cancelled invitation for ${inv.artistName}.` });
  return c.json({ success: true, id: inv.id, status: 'CANCELLED' });
});

// ==================== ARTIST-SIDE INVITATION RESPONSE ====================
labelRoutes.get('/api/artist/label-invitations', requireAuth, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);
  const invitations = await dbListInvitationsForArtistEmail(c.get('sql'), user.email);
  return c.json({ success: true, invitations });
});

labelRoutes.post('/api/artist/label-invitations/:id/respond', requireAuth, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);
  const sql = c.get('sql');
  const inv = await dbGetLabelInvitationById(sql, c.req.param('id'));
  if (!inv) return c.json({ error: 'Invitation not found.' }, 404);
  if (inv.artistEmail.toLowerCase() !== user.email.toLowerCase()) {
    return c.json({ error: 'Forbidden: This invitation belongs to a different artist email.' }, 403);
  }
  if (inv.status !== 'PENDING') return c.json({ error: `This invitation has already been ${inv.status.toLowerCase()}.` }, 409);
  const body = await parseJsonBody<{ decision?: string; note?: string }>(c);
  const decision = String(body.decision || '').trim().toLowerCase();
  if (decision !== 'accept' && decision !== 'reject') return c.json({ error: 'Decision must be "accept" or "reject".' }, 400);

  const nowIso = new Date().toISOString();
  const nextStatus = decision === 'accept' ? 'ACCEPTED' : 'REJECTED';
  await dbUpdateLabelInvitationStatus(sql, { id: inv.id, status: nextStatus, responseNote: String(body.note || '').trim().slice(0, 500) || null, artistUserId: user.id, respondedAt: nowIso, updatedAt: nowIso });

  let artistLink: LabelArtistLinkRecord | null = null;
  if (decision === 'accept') {
    const existing = await dbGetLabelArtistLinkByEmail(sql, inv.labelOwnerId, user.email);
    artistLink = {
      id: existing?.id || `lart_${Date.now()}_${randomHex(4)}`,
      labelOwnerId: inv.labelOwnerId,
      artistUserId: user.id,
      artistEmail: user.email.toLowerCase(),
      artistName: user.fullName || inv.artistName,
      stageName: String(user.artistProfile?.displayName || user.artistProfile?.stageName || inv.artistName),
      primaryGenre: String(user.artistProfile?.primaryGenre || 'Independent'),
      country: String(user.country || 'India'),
      phone: String(user.artistProfile?.phoneNumber || ''),
      spotifyUrl: String(user.artistProfile?.spotifyUrl || ''),
      appleMusicUrl: String(user.artistProfile?.appleMusicUrl || ''),
      invitationId: inv.id,
      status: 'ACTIVE',
      // CRITICAL: Linking NEVER automatically grants music rights
      rightsGranted: existing?.rightsGranted ?? false,
      agreementStatus: existing?.agreementStatus ?? 'NONE',
      notes: existing?.notes || '',
      linkedAt: existing?.linkedAt || nowIso,
      updatedAt: nowIso
    };
    await dbUpsertLabelArtistLink(sql, artistLink);
  }
  await dbInsertLabelActivity(sql, {
    id: `lakt_${Date.now()}_${randomHex(3)}`,
    labelOwnerId: inv.labelOwnerId,
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: 'ARTIST',
    action: decision === 'accept' ? 'ARTIST_INVITATION_ACCEPTED' : 'ARTIST_INVITATION_REJECTED',
    module: 'Artist Management',
    entityType: 'LabelInvitation',
    entityId: inv.id,
    summary: `${user.fullName || user.email} ${decision === 'accept' ? 'accepted' : 'rejected'} the roster invitation.`,
    metadata: { artistLinkId: artistLink?.id || null, rightsGranted: false },
    createdAt: nowIso
  }).catch(() => {});

  return c.json({
    success: true,
    status: nextStatus,
    artistLink,
    rightsAutoGranted: false,
    message:
      decision === 'accept'
        ? `You joined ${inv.labelName}'s roster. Music rights remain strictly with you until a separate authorization agreement is executed.`
        : `You declined the invitation from ${inv.labelName}.`
  });
});

// ==================== B. CATALOGUE MANAGEMENT ====================
labelRoutes.get('/api/label/catalogue', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'catalogue:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const statusFilter = String(c.req.query('status') || '').trim().toLowerCase();
  const typeFilter = String(c.req.query('type') || '').trim().toLowerCase();

  const [releases, artists] = await Promise.all([
    loadCombinedLabelReleases(sql, ctx.labelOwnerId, ctx.labelName),
    dbListLabelArtistLinks(sql, ctx.labelOwnerId)
  ]);

  const filtered = releases.filter((r) => {
    if (statusFilter && statusFilter !== 'all' && r.status.toLowerCase() !== statusFilter) return false;
    if (typeFilter && typeFilter !== 'all' && r.releaseType.toLowerCase() !== typeFilter) return false;
    if (q && !r.title.toLowerCase().includes(q) && !r.artistName.toLowerCase().includes(q) && !r.upc.toLowerCase().includes(q) && !r.catalogNumber.toLowerCase().includes(q)) return false;
    return true;
  });

  const byArtistMap = new Map<string, { artistName: string; artistLinkId: string | null; count: number; streams: number; grossRoyaltyInr: number; releases: LabelReleaseRecord[] }>();
  for (const rel of releases) {
    const key = rel.artistLinkId || rel.artistName.toLowerCase();
    const cur = byArtistMap.get(key) || { artistName: rel.artistName, artistLinkId: rel.artistLinkId || null, count: 0, streams: 0, grossRoyaltyInr: 0, releases: [] };
    cur.count += 1;
    cur.streams += Number(rel.streams || 0);
    cur.grossRoyaltyInr = Math.round((cur.grossRoyaltyInr + Number(rel.grossRoyaltyInr || 0)) * 100) / 100;
    cur.releases.push(rel);
    byArtistMap.set(key, cur);
  }

  return c.json({
    success: true,
    releases: filtered,
    artists,
    byArtist: [...byArtistMap.values()].sort((a, b) => b.count - a.count),
    counts: {
      total: releases.length,
      singles: releases.filter((r) => r.releaseType === 'Single').length,
      eps: releases.filter((r) => r.releaseType === 'EP').length,
      albums: releases.filter((r) => r.releaseType === 'Album').length,
      live: releases.filter((r) => ['Live', 'Distributed', 'Delivered', 'Approved'].includes(r.status)).length
    }
  });
});

labelRoutes.post('/api/label/catalogue/bulk', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'catalogue:bulk');
  if (errorResponse || !ctx) return errorResponse!;
  const body = await parseJsonBody<{ items?: Array<Record<string, any>> }>(c);
  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length) return c.json({ error: 'Please add at least one release to submit.' }, 400);
  if (items.length > 50) return c.json({ error: 'Maximum 50 releases allowed per batch.' }, 400);

  const sql = c.get('sql');
  const artists = await dbListLabelArtistLinks(sql, ctx.labelOwnerId);
  const batchId = `batch_${Date.now()}_${randomHex(3)}`;
  const nowIso = new Date().toISOString();
  const created: LabelReleaseRecord[] = [];
  const errors: Array<{ row: number; error: string }> = [];

  for (let i = 0; i < items.length; i++) {
    const raw = items[i] || {};
    const title = String(raw.title || '').trim().slice(0, 180);
    const artistName = String(raw.artistName || '').trim().slice(0, 120);
    if (!title || !artistName) { errors.push({ row: i + 1, error: 'Title and Artist Name are required.' }); continue; }
    const releaseType: 'Single' | 'EP' | 'Album' = raw.releaseType === 'EP' || raw.releaseType === 'Album' ? raw.releaseType : 'Single';
    const matchedArtist = artists.find((a) => a.artistName.toLowerCase() === artistName.toLowerCase()) || null;
    const rec: LabelReleaseRecord = {
      id: `lrel_${Date.now()}_${i}_${randomHex(3)}`,
      labelOwnerId: ctx.labelOwnerId,
      sourceReleaseId: null,
      sourceUserId: ctx.user.id,
      artistLinkId: matchedArtist?.id || null,
      artistName: matchedArtist?.artistName || artistName,
      title,
      releaseType,
      upc: String(raw.upc || '').trim().slice(0, 24),
      isrc: String(raw.isrc || '').trim().slice(0, 24),
      catalogNumber: String(raw.catalogNumber || `NF-${Date.now().toString().slice(-4)}-${i + 1}`).trim().slice(0, 40),
      labelName: String(raw.labelName || ctx.labelName).trim().slice(0, 120),
      primaryGenre: String(raw.primaryGenre || 'Independent').trim().slice(0, 60),
      secondaryGenre: String(raw.secondaryGenre || '').trim().slice(0, 60),
      language: String(raw.language || 'Hindi').trim().slice(0, 40),
      releaseDate: String(raw.releaseDate || nowIso.slice(0, 10)).trim().slice(0, 20),
      pLine: String(raw.pLine || `℗ ${new Date().getFullYear()} ${ctx.labelName}`).trim().slice(0, 140),
      cLine: String(raw.cLine || `© ${new Date().getFullYear()} ${ctx.labelName}`).trim().slice(0, 140),
      copyrightOwner: String(raw.copyrightOwner || ctx.labelName).trim().slice(0, 140),
      territories: String(raw.territories || 'Worldwide').trim().slice(0, 120),
      tracksCount: Math.max(1, Math.min(99, Number(raw.tracksCount) || 1)),
      status: 'Submitted',
      batchId,
      streams: 0,
      grossRoyaltyInr: 0,
      metadata: { batchSubmitted: true },
      createdByEmail: ctx.user.email,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    await dbInsertLabelRelease(sql, rec);
    created.push(rec);
  }
  if (!created.length) return c.json({ error: 'No valid releases found in batch.', details: errors }, 400);
  await logActivity(c, ctx, { action: 'BULK_RELEASE_UPLOAD', module: 'Catalogue Management', entityType: 'LabelReleaseBatch', entityId: batchId, summary: `Submitted bulk batch ${batchId}: ${created.length} created.` });
  return c.json({ success: true, batchId, created, errors }, 201);
});

labelRoutes.patch('/api/label/catalogue/bulk-metadata', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'catalogue:bulk');
  if (errorResponse || !ctx) return errorResponse!;
  const body = await parseJsonBody<{ releaseIds?: string[]; updates?: Record<string, any> }>(c);
  const releaseIds = Array.isArray(body.releaseIds) ? body.releaseIds.map(String).filter(Boolean) : [];
  const updates = body.updates && typeof body.updates === 'object' ? body.updates : {};
  if (!releaseIds.length) return c.json({ error: 'Select at least one release to update.' }, 400);
  const allowedFields = ['labelName', 'primaryGenre', 'secondaryGenre', 'language', 'releaseDate', 'pLine', 'cLine', 'copyrightOwner', 'territories'] as const;
  const cleanUpdates: Partial<Record<(typeof allowedFields)[number], string>> = {};
  for (const field of allowedFields) {
    if (updates[field] !== undefined && String(updates[field]).trim() !== '') cleanUpdates[field] = String(updates[field]).trim().slice(0, 140);
  }
  if (!Object.keys(cleanUpdates).length) return c.json({ error: 'Provide at least one metadata field to update.' }, 400);

  const sql = c.get('sql');
  const nowIso = new Date().toISOString();
  const updatedReleases: LabelReleaseRecord[] = [];
  const skippedIds: string[] = [];

  for (const id of releaseIds) {
    const existing = await dbGetLabelReleaseById(sql, id, ctx.labelOwnerId);
    if (!existing) { skippedIds.push(id); continue; }
    const oldValue: Record<string, any> = {};
    const newValue: Record<string, any> = {};
    const next: LabelReleaseRecord = { ...existing, updatedAt: nowIso };
    for (const key of Object.keys(cleanUpdates) as Array<(typeof allowedFields)[number]>) {
      oldValue[key] = existing[key];
      newValue[key] = cleanUpdates[key];
      (next as any)[key] = cleanUpdates[key];
    }
    await dbUpdateLabelRelease(sql, next);
    updatedReleases.push(next);
    await logChange(c, ctx, { module: 'Catalogue Management', entityType: 'LabelRelease', entityId: next.id, entityLabel: next.title, changeType: 'BULK_METADATA_UPDATED', oldValue, newValue });
  }
  await logActivity(c, ctx, { action: 'BULK_METADATA_UPDATED', module: 'Catalogue Management', entityType: 'LabelRelease', entityId: `${updatedReleases.length}_releases`, summary: `Updated metadata on ${updatedReleases.length} release(s).` });
  return c.json({ success: true, updatedCount: updatedReleases.length, skippedIds, updatedReleases });
});

// ==================== C. ROYALTY & REVENUE ====================
labelRoutes.get('/api/label/royalties/by-artist', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'royalties:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const [artists, releases, splits, payouts] = await Promise.all([
    dbListLabelArtistLinks(sql, ctx.labelOwnerId),
    loadCombinedLabelReleases(sql, ctx.labelOwnerId, ctx.labelName),
    dbListLabelRevenueSplits(sql, ctx.labelOwnerId),
    dbListLabelPayouts(sql, ctx.labelOwnerId)
  ]);
  const rows = buildArtistRoyaltySummary(artists, releases, splits, payouts);
  return c.json({
    success: true,
    rows,
    totals: {
      grossRoyaltyInr: Math.round(rows.reduce((s, r) => s + r.grossRoyaltyInr, 0) * 100) / 100,
      labelShareInr: Math.round(rows.reduce((s, r) => s + r.labelShareInr, 0) * 100) / 100,
      artistNetInr: Math.round(rows.reduce((s, r) => s + r.artistNetInr, 0) * 100) / 100,
      totalPaidInr: Math.round(rows.reduce((s, r) => s + r.totalPaidInr, 0) * 100) / 100,
      pendingBalanceInr: Math.round(rows.reduce((s, r) => s + r.pendingBalanceInr, 0) * 100) / 100
    }
  });
});

labelRoutes.get('/api/label/royalties/splits', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'royalties:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const [splits, artists, agreements, rights] = await Promise.all([
    dbListLabelRevenueSplits(sql, ctx.labelOwnerId),
    dbListLabelArtistLinks(sql, ctx.labelOwnerId),
    dbListLabelAgreements(sql, ctx.labelOwnerId),
    dbListLabelRightsRecords(sql, ctx.labelOwnerId)
  ]);
  return c.json({ success: true, splits, artists, agreements, rights });
});

labelRoutes.post('/api/label/royalties/splits', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'royalties:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const body = await parseJsonBody<Record<string, any>>(c);
  const artistLinkId = String(body.artistLinkId || '').trim();
  if (!artistLinkId) return c.json({ error: 'Please select an artist.' }, 400);
  const sql = c.get('sql');
  const artist = await dbGetLabelArtistLinkById(sql, artistLinkId, ctx.labelOwnerId);
  if (!artist) return c.json({ error: 'Artist not found in your label roster.' }, 404);

  const labelSharePct = clampSharePct(body.labelSharePct, 20);
  const artistSharePct = Math.round((100 - labelSharePct) * 100) / 100;
  const reqStatus = String(body.status || 'DRAFT').toUpperCase();
  const status: LabelRevenueSplitRecord['status'] = ['DRAFT', 'ACTIVE', 'SUPERSEDED', 'TERMINATED'].includes(reqStatus) ? (reqStatus as LabelRevenueSplitRecord['status']) : 'DRAFT';

  if (status === 'ACTIVE') {
    const [agreements, rights] = await Promise.all([dbListLabelAgreements(sql, ctx.labelOwnerId), dbListLabelRightsRecords(sql, ctx.labelOwnerId)]);
    const hasAuth = agreements.some((a) => a.artistLinkId === artist.id && a.status === 'ACTIVE') || rights.some((r) => r.artistLinkId === artist.id && r.status === 'ACTIVE');
    if (!hasAuth) {
      return c.json({ error: 'Revenue share cannot be activated without an Active Artist Agreement or Active Rights Authorization.', code: 'AUTHORIZATION_REQUIRED_FOR_SPLIT' }, 400);
    }
  }
  const nowIso = new Date().toISOString();
  const rec: LabelRevenueSplitRecord = {
    id: `lspl_${Date.now()}_${randomHex(4)}`,
    labelOwnerId: ctx.labelOwnerId,
    artistLinkId: artist.id,
    artistName: artist.artistName,
    releaseId: body.releaseId ? String(body.releaseId).trim() : null,
    releaseTitle: String(body.releaseTitle || '').trim().slice(0, 140),
    labelSharePct,
    artistSharePct,
    agreementId: body.agreementId ? String(body.agreementId).trim() : null,
    rightsRecordId: body.rightsRecordId ? String(body.rightsRecordId).trim() : null,
    effectiveFrom: String(body.effectiveFrom || nowIso.slice(0, 10)).trim(),
    effectiveTo: String(body.effectiveTo || '').trim(),
    status,
    notes: String(body.notes || '').trim().slice(0, 600),
    createdByEmail: ctx.user.email,
    createdAt: nowIso,
    updatedAt: nowIso
  };
  await dbUpsertLabelRevenueSplit(sql, rec);
  await logActivity(c, ctx, { action: 'REVENUE_SPLIT_CREATED', module: 'Royalty & Revenue', entityType: 'LabelRevenueSplit', entityId: rec.id, summary: `Configured split for ${artist.artistName}: ${labelSharePct}% / ${artistSharePct}% (${status}).` });
  return c.json({ success: true, split: rec }, 201);
});

labelRoutes.patch('/api/label/royalties/splits/:id', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'royalties:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const existing = await dbGetLabelRevenueSplitById(sql, c.req.param('id'), ctx.labelOwnerId);
  if (!existing) return c.json({ error: 'Revenue split record not found.' }, 404);
  const body = await parseJsonBody<Record<string, any>>(c);
  const labelSharePct = body.labelSharePct !== undefined ? clampSharePct(body.labelSharePct, existing.labelSharePct) : existing.labelSharePct;
  const artistSharePct = Math.round((100 - labelSharePct) * 100) / 100;
  const status = body.status && ['DRAFT', 'ACTIVE', 'SUPERSEDED', 'TERMINATED'].includes(String(body.status).toUpperCase())
    ? (String(body.status).toUpperCase() as LabelRevenueSplitRecord['status'])
    : existing.status;

  if (status === 'ACTIVE' && existing.status !== 'ACTIVE') {
    const [agreements, rights] = await Promise.all([dbListLabelAgreements(sql, ctx.labelOwnerId), dbListLabelRightsRecords(sql, ctx.labelOwnerId)]);
    const hasAuth = agreements.some((a) => a.artistLinkId === existing.artistLinkId && a.status === 'ACTIVE') || rights.some((r) => r.artistLinkId === existing.artistLinkId && r.status === 'ACTIVE');
    if (!hasAuth) {
      return c.json({ error: 'Cannot activate revenue split without an Active Artist Agreement or Active Rights Authorization.', code: 'AUTHORIZATION_REQUIRED_FOR_SPLIT' }, 400);
    }
  }
  const updated: LabelRevenueSplitRecord = { ...existing, labelSharePct, artistSharePct, status, notes: body.notes !== undefined ? String(body.notes).trim().slice(0, 600) : existing.notes, updatedAt: new Date().toISOString() };
  await dbUpsertLabelRevenueSplit(sql, updated);
  await logChange(c, ctx, { module: 'Royalty & Revenue', entityType: 'LabelRevenueSplit', entityId: updated.id, entityLabel: updated.artistName, changeType: 'UPDATED', oldValue: { labelSharePct: existing.labelSharePct, status: existing.status }, newValue: { labelSharePct: updated.labelSharePct, status: updated.status } });
  return c.json({ success: true, split: updated });
});

labelRoutes.get('/api/label/royalties/reports', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'royalties:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const scope = String(c.req.query('scope') || 'label').toLowerCase();
  const format = String(c.req.query('format') || 'json').toLowerCase();
  const [artists, releases, splits, payouts] = await Promise.all([
    dbListLabelArtistLinks(sql, ctx.labelOwnerId),
    loadCombinedLabelReleases(sql, ctx.labelOwnerId, ctx.labelName),
    dbListLabelRevenueSplits(sql, ctx.labelOwnerId),
    dbListLabelPayouts(sql, ctx.labelOwnerId)
  ]);
  const artistSummary = buildArtistRoyaltySummary(artists, releases, splits, payouts);
  const releaseSummary = releases.map((r) => ({ releaseId: r.id, title: r.title, artistName: r.artistName, releaseType: r.releaseType, status: r.status, streams: r.streams, grossRoyaltyInr: r.grossRoyaltyInr, releaseDate: r.releaseDate }));

  if (format === 'csv') {
    const csvLines = scope === 'artist'
      ? [
          ['Artist', 'Email', 'Releases', 'Streams', 'Gross INR', 'Label Share %', 'Label Share INR', 'Artist Net INR', 'Paid INR', 'Pending INR'].map(sanitizeCsvCell).join(','),
          ...artistSummary.map((r) => [r.artistName, r.artistEmail, r.releaseCount, r.totalStreams, r.grossRoyaltyInr, r.labelSharePct, r.labelShareInr, r.artistNetInr, r.totalPaidInr, r.pendingBalanceInr].map(sanitizeCsvCell).join(','))
        ]
      : [
          ['Title', 'Artist', 'Type', 'Status', 'Streams', 'Gross INR', 'Release Date'].map(sanitizeCsvCell).join(','),
          ...releaseSummary.map((r) => [r.title, r.artistName, r.releaseType, r.status, r.streams, r.grossRoyaltyInr, r.releaseDate].map(sanitizeCsvCell).join(','))
        ];
    return new Response(csvLines.join('\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="naadferry-label-${scope}-royalty-report.csv"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store'
      }
    });
  }

  return c.json({
    success: true,
    scope,
    labelTotals: {
      totalArtists: artists.length,
      totalReleases: releases.length,
      totalStreams: releases.reduce((s, r) => s + Number(r.streams || 0), 0),
      grossRoyaltyInr: Math.round(releases.reduce((s, r) => s + Number(r.grossRoyaltyInr || 0), 0) * 100) / 100,
      totalPaidInr: Math.round(payouts.filter((p) => p.status === 'COMPLETED').reduce((s, p) => s + p.artistNetAmountInr, 0) * 100) / 100
    },
    artistSummary,
    releaseSummary
  });
});

labelRoutes.get('/api/label/payouts', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'royalties:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const [payouts, artists] = await Promise.all([dbListLabelPayouts(sql, ctx.labelOwnerId), dbListLabelArtistLinks(sql, ctx.labelOwnerId)]);
  return c.json({
    success: true,
    payouts,
    artists,
    totals: {
      totalPaidInr: Math.round(payouts.filter((p) => p.status === 'COMPLETED').reduce((s, p) => s + p.artistNetAmountInr, 0) * 100) / 100,
      totalPendingInr: Math.round(payouts.filter((p) => p.status === 'PENDING' || p.status === 'PROCESSING').reduce((s, p) => s + p.artistNetAmountInr, 0) * 100) / 100,
      totalCommissionInr: Math.round(payouts.reduce((s, p) => s + p.labelCommissionInr, 0) * 100) / 100
    }
  });
});

labelRoutes.post('/api/label/payouts', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'payouts:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const body = await parseJsonBody<Record<string, any>>(c);
  const artistLinkId = String(body.artistLinkId || '').trim();
  const grossAmountInr = Number(body.grossAmountInr);
  const periodLabel = String(body.periodLabel || '').trim().slice(0, 60);
  if (!artistLinkId || !periodLabel || !Number.isFinite(grossAmountInr) || grossAmountInr <= 0) {
    return c.json({ error: 'Artist, reporting period, and positive gross amount are required.' }, 400);
  }
  const sql = c.get('sql');
  const artist = await dbGetLabelArtistLinkById(sql, artistLinkId, ctx.labelOwnerId);
  if (!artist) return c.json({ error: 'Artist not found.' }, 404);
  const splits = await dbListLabelRevenueSplits(sql, ctx.labelOwnerId);
  const activeSplit = splits.find((sp) => sp.artistLinkId === artist.id && sp.status === 'ACTIVE');
  const labelCommissionInr = Math.round(((grossAmountInr * (activeSplit ? activeSplit.labelSharePct : 0)) / 100) * 100) / 100;
  const artistNetAmountInr = Math.round((grossAmountInr - labelCommissionInr) * 100) / 100;
  const statusRaw = String(body.status || 'PENDING').toUpperCase();
  const status: LabelPayoutRecord['status'] = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'].includes(statusRaw) ? (statusRaw as LabelPayoutRecord['status']) : 'PENDING';
  const nowIso = new Date().toISOString();
  const rec: LabelPayoutRecord = {
    id: `lpay_${Date.now()}_${randomHex(4)}`,
    labelOwnerId: ctx.labelOwnerId,
    artistLinkId: artist.id,
    artistName: artist.artistName,
    artistEmail: artist.artistEmail,
    periodLabel,
    grossAmountInr: Math.round(grossAmountInr * 100) / 100,
    labelCommissionInr,
    artistNetAmountInr,
    currency: String(body.currency || 'INR').toUpperCase(),
    paymentMethod: String(body.paymentMethod || 'Bank Transfer (NEFT/IMPS)').trim().slice(0, 80),
    reference: String(body.reference || `LPO-${Date.now().toString().slice(-6)}`).trim().slice(0, 80),
    status,
    notes: String(body.notes || '').trim().slice(0, 600),
    recordedByEmail: ctx.user.email,
    paidAt: status === 'COMPLETED' ? nowIso : null,
    createdAt: nowIso,
    updatedAt: nowIso
  };
  await dbUpsertLabelPayout(sql, rec);
  await logActivity(c, ctx, { action: 'PAYOUT_RECORDED', module: 'Royalty & Revenue', entityType: 'LabelPayout', entityId: rec.id, summary: `Recorded ${status} payout for ${artist.artistName} (${periodLabel}).` });
  return c.json({ success: true, payout: rec }, 201);
});

labelRoutes.patch('/api/label/payouts/:id', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'payouts:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const existing = await dbGetLabelPayoutById(sql, c.req.param('id'), ctx.labelOwnerId);
  if (!existing) return c.json({ error: 'Payout record not found.' }, 404);
  const body = await parseJsonBody<Record<string, any>>(c);
  const statusRaw = String(body.status || existing.status).toUpperCase();
  const status: LabelPayoutRecord['status'] = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'].includes(statusRaw) ? (statusRaw as LabelPayoutRecord['status']) : existing.status;
  const nowIso = new Date().toISOString();
  const updated: LabelPayoutRecord = { ...existing, status, paidAt: status === 'COMPLETED' ? existing.paidAt || nowIso : existing.paidAt, updatedAt: nowIso };
  await dbUpsertLabelPayout(sql, updated);
  return c.json({ success: true, payout: updated });
});

// ==================== D. TEAM & ROLES ====================
labelRoutes.get('/api/label/team', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'team:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const [members, ownerUser] = await Promise.all([dbListLabelTeamMembers(sql, ctx.labelOwnerId), dbGetUserById(sql, ctx.labelOwnerId)]);
  const ownerEntry: LabelTeamMemberRecord | null = ownerUser
    ? { id: `owner_${ownerUser.id}`, labelOwnerId: ctx.labelOwnerId, memberUserId: ownerUser.id, fullName: ownerUser.fullName, email: ownerUser.email, role: 'OWNER', status: 'ACTIVE', permissionsOverride: null, invitedByEmail: ownerUser.email, invitedAt: ownerUser.createdAt, joinedAt: ownerUser.createdAt, updatedAt: ownerUser.createdAt }
    : null;
  return c.json({ success: true, members: ownerEntry ? [ownerEntry, ...members] : members });
});

labelRoutes.post('/api/label/team/invite', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'team:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const body = await parseJsonBody<Record<string, any>>(c);
  const fullName = String(body.fullName || body.name || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().toLowerCase();
  const role = normalizeLabelRole(body.role);
  if (!fullName || !email || !EMAIL_RE.test(email)) return c.json({ error: 'Valid full name and email address are required.' }, 400);
  if (!role) return c.json({ error: 'Role must be MANAGER, CATALOGUE_MANAGER, FINANCE_MANAGER, or VIEWER.' }, 400);
  const sql = c.get('sql');
  const existing = await dbListLabelTeamMembers(sql, ctx.labelOwnerId);
  if (existing.some((m) => m.email.toLowerCase() === email && m.status !== 'REMOVED')) return c.json({ error: 'Team member already added.' }, 409);
  const matchedUser = await dbGetUserByEmail(sql, email).catch(() => null);
  const nowIso = new Date().toISOString();
  const member: LabelTeamMemberRecord = {
    id: `ltm_${Date.now()}_${randomHex(4)}`,
    labelOwnerId: ctx.labelOwnerId,
    memberUserId: matchedUser?.id || null,
    fullName,
    email,
    role,
    status: 'ACTIVE',
    permissionsOverride: null,
    invitedByEmail: ctx.user.email,
    invitedAt: nowIso,
    joinedAt: matchedUser ? nowIso : null,
    updatedAt: nowIso
  };
  await dbUpsertLabelTeamMember(sql, member);
  await logActivity(c, ctx, { action: 'TEAM_MEMBER_INVITED', module: 'Team Management', entityType: 'LabelTeamMember', entityId: member.id, summary: `Added team member ${fullName} (${role}).` });
  return c.json({ success: true, member }, 201);
});

labelRoutes.patch('/api/label/team/:id', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'team:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const existing = await dbGetLabelTeamMemberById(sql, c.req.param('id'), ctx.labelOwnerId);
  if (!existing) return c.json({ error: 'Team member not found.' }, 404);
  if (existing.role === 'OWNER') return c.json({ error: 'Label Owner cannot be modified.' }, 403);
  const body = await parseJsonBody<Record<string, any>>(c);
  const nextRole = body.role !== undefined ? normalizeLabelRole(body.role) || existing.role : existing.role;
  const statusRaw = String(body.status || existing.status).toUpperCase();
  const nextStatus: LabelTeamMemberRecord['status'] = ['INVITED', 'ACTIVE', 'SUSPENDED', 'REMOVED'].includes(statusRaw) ? (statusRaw as LabelTeamMemberRecord['status']) : existing.status;
  const updated: LabelTeamMemberRecord = { ...existing, role: nextRole, status: nextStatus, updatedAt: new Date().toISOString() };
  await dbUpsertLabelTeamMember(sql, updated);
  return c.json({ success: true, member: updated });
});

labelRoutes.get('/api/label/roles', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'team:read');
  if (errorResponse || !ctx) return errorResponse!;
  const stored = await dbListLabelRolePermissions(c.get('sql'), ctx.labelOwnerId);
  return c.json({
    success: true,
    allPermissions: ALL_LABEL_PERMISSIONS,
    roles: CONFIGURABLE_LABEL_ROLES.map((role) => {
      const match = stored.find((r) => r.role === role);
      return { role, permissions: resolveEffectivePermissions(role, match?.permissions || null), updatedByEmail: match?.updatedByEmail || null, updatedAt: match?.updatedAt || null };
    }),
    canEditRoles: ctx.permissions['roles:manage']
  });
});

labelRoutes.put('/api/label/roles/:role', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'roles:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const role = normalizeLabelRole(c.req.param('role'));
  if (!role) return c.json({ error: 'Invalid configurable role.' }, 400);
  const body = await parseJsonBody<{ permissions?: Record<string, boolean> }>(c);
  if (!body.permissions || typeof body.permissions !== 'object') return c.json({ error: 'Permissions object is required.' }, 400);
  const sql = c.get('sql');
  const existingRows = await dbListLabelRolePermissions(sql, ctx.labelOwnerId);
  const existing = existingRows.find((r) => r.role === role);
  const cleanPerms: Partial<Record<LabelPermissionKey, boolean>> = {};
  for (const key of ALL_LABEL_PERMISSIONS) {
    cleanPerms[key] = key === 'roles:manage' ? false : typeof body.permissions[key] === 'boolean' ? body.permissions[key] : DEFAULT_LABEL_ROLE_PERMISSIONS[role][key];
  }
  await dbUpsertLabelRolePermission(sql, { id: existing?.id || `lrp_${ctx.labelOwnerId}_${role}`, labelOwnerId: ctx.labelOwnerId, role, permissions: cleanPerms, updatedByEmail: ctx.user.email, updatedAt: new Date().toISOString() });
  return c.json({ success: true, role, permissions: cleanPerms });
});

// ==================== E. REPORTS & ANALYTICS ====================
labelRoutes.get('/api/label/analytics', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'analytics:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const [artists, releases, splits, payouts] = await Promise.all([
    dbListLabelArtistLinks(sql, ctx.labelOwnerId),
    loadCombinedLabelReleases(sql, ctx.labelOwnerId, ctx.labelName),
    dbListLabelRevenueSplits(sql, ctx.labelOwnerId),
    dbListLabelPayouts(sql, ctx.labelOwnerId)
  ]);
  const monthlyMap = new Map<string, { period: string; grossInr: number; labelShareInr: number; artistNetInr: number; streams: number }>();
  const yearlyMap = new Map<string, { period: string; grossInr: number; labelShareInr: number; artistNetInr: number; streams: number }>();
  for (const r of releases) {
    const mKey = (r.releaseDate || r.createdAt || '').slice(0, 7) || 'Unknown';
    const yKey = mKey.slice(0, 4);
    const m = monthlyMap.get(mKey) || { period: mKey, grossInr: 0, labelShareInr: 0, artistNetInr: 0, streams: 0 };
    m.grossInr = Math.round((m.grossInr + r.grossRoyaltyInr) * 100) / 100; m.streams += r.streams; monthlyMap.set(mKey, m);
    const y = yearlyMap.get(yKey) || { period: yKey, grossInr: 0, labelShareInr: 0, artistNetInr: 0, streams: 0 };
    y.grossInr = Math.round((y.grossInr + r.grossRoyaltyInr) * 100) / 100; y.streams += r.streams; yearlyMap.set(yKey, y);
  }
  for (const p of payouts) {
    const mKey = (p.paidAt || p.createdAt || '').slice(0, 7) || 'Unknown';
    const yKey = mKey.slice(0, 4);
    const m = monthlyMap.get(mKey) || { period: mKey, grossInr: 0, labelShareInr: 0, artistNetInr: 0, streams: 0 };
    m.labelShareInr = Math.round((m.labelShareInr + p.labelCommissionInr) * 100) / 100; m.artistNetInr = Math.round((m.artistNetInr + p.artistNetAmountInr) * 100) / 100; monthlyMap.set(mKey, m);
    const y = yearlyMap.get(yKey) || { period: yKey, grossInr: 0, labelShareInr: 0, artistNetInr: 0, streams: 0 };
    y.labelShareInr = Math.round((y.labelShareInr + p.labelCommissionInr) * 100) / 100; y.artistNetInr = Math.round((y.artistNetInr + p.artistNetAmountInr) * 100) / 100; yearlyMap.set(yKey, y);
  }
  return c.json({
    success: true,
    labelSummary: {
      totalArtists: artists.length,
      activeArtists: artists.filter((a) => a.status === 'ACTIVE').length,
      totalReleases: releases.length,
      liveReleases: releases.filter((r) => ['Live', 'Distributed', 'Delivered', 'Approved'].includes(r.status)).length,
      totalStreams: releases.reduce((s, r) => s + r.streams, 0),
      totalGrossRoyaltyInr: Math.round(releases.reduce((s, r) => s + r.grossRoyaltyInr, 0) * 100) / 100,
      totalPaidOutInr: Math.round(payouts.filter((p) => p.status === 'COMPLETED').reduce((s, p) => s + p.artistNetAmountInr, 0) * 100) / 100
    },
    artistPerformance: buildArtistRoyaltySummary(artists, releases, splits, payouts).sort((a, b) => b.totalStreams - a.totalStreams),
    releasePerformance: [...releases].sort((a, b) => b.streams - a.streams).map((r) => ({ id: r.id, title: r.title, artistName: r.artistName, releaseType: r.releaseType, status: r.status, primaryGenre: r.primaryGenre, streams: r.streams, grossRoyaltyInr: r.grossRoyaltyInr, releaseDate: r.releaseDate })),
    financialReports: { monthly: [...monthlyMap.values()].sort((a, b) => a.period.localeCompare(b.period)), yearly: [...yearlyMap.values()].sort((a, b) => a.period.localeCompare(b.period)) }
  });
});

// ==================== F. RIGHTS & AGREEMENTS ====================
labelRoutes.get('/api/label/rights', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'rights:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const [rights, artists, releases, agreements] = await Promise.all([dbListLabelRightsRecords(sql, ctx.labelOwnerId), dbListLabelArtistLinks(sql, ctx.labelOwnerId), loadCombinedLabelReleases(sql, ctx.labelOwnerId, ctx.labelName), dbListLabelAgreements(sql, ctx.labelOwnerId)]);
  return c.json({ success: true, rights, artists, releases, agreements });
});

labelRoutes.post('/api/label/rights', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'rights:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const body = await parseJsonBody<Record<string, any>>(c);
  const artistLinkId = String(body.artistLinkId || '').trim();
  if (!artistLinkId) return c.json({ error: 'Please select an artist.' }, 400);
  const sql = c.get('sql');
  const artist = await dbGetLabelArtistLinkById(sql, artistLinkId, ctx.labelOwnerId);
  if (!artist) return c.json({ error: 'Artist not found.' }, 404);
  const statusRaw = String(body.status || 'PENDING_AUTHORIZATION').toUpperCase();
  const status: LabelRightsRecord['status'] = ['PENDING_AUTHORIZATION', 'ACTIVE', 'EXPIRED', 'REVOKED'].includes(statusRaw) ? (statusRaw as LabelRightsRecord['status']) : 'PENDING_AUTHORIZATION';
  const nowIso = new Date().toISOString();
  const rec: LabelRightsRecord = {
    id: `lrgt_${Date.now()}_${randomHex(4)}`,
    labelOwnerId: ctx.labelOwnerId,
    artistLinkId: artist.id,
    artistName: artist.artistName,
    releaseId: body.releaseId ? String(body.releaseId).trim() : null,
    releaseTitle: String(body.releaseTitle || '').trim().slice(0, 140),
    scopeType: (['ARTIST', 'RELEASE', 'CATALOGUE'].includes(String(body.scopeType || '').toUpperCase()) ? String(body.scopeType).toUpperCase() : 'RELEASE') as LabelRightsRecord['scopeType'],
    rightsType: String(body.rightsType || 'Digital Distribution').trim().slice(0, 100),
    territories: String(body.territories || 'Worldwide').trim().slice(0, 120),
    platforms: String(body.platforms || 'All DSPs').trim().slice(0, 160),
    exclusive: Boolean(body.exclusive),
    agreementId: body.agreementId ? String(body.agreementId).trim() : null,
    authorizationRef: String(body.authorizationRef || '').trim().slice(0, 120),
    status,
    effectiveFrom: String(body.effectiveFrom || nowIso.slice(0, 10)).trim(),
    effectiveTo: String(body.effectiveTo || '').trim(),
    approvedByEmail: status === 'ACTIVE' ? ctx.user.email : null,
    notes: String(body.notes || '').trim().slice(0, 600),
    createdAt: nowIso,
    updatedAt: nowIso
  };
  await dbUpsertLabelRightsRecord(sql, rec);
  if (status === 'ACTIVE') await dbUpsertLabelArtistLink(sql, { ...artist, rightsGranted: true, updatedAt: nowIso });
  return c.json({ success: true, rights: rec }, 201);
});

labelRoutes.patch('/api/label/rights/:id', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'rights:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const existing = await dbGetLabelRightsRecordById(sql, c.req.param('id'), ctx.labelOwnerId);
  if (!existing) return c.json({ error: 'Rights record not found.' }, 404);
  const body = await parseJsonBody<Record<string, any>>(c);
  const statusRaw = String(body.status || existing.status).toUpperCase();
  const status: LabelRightsRecord['status'] = ['PENDING_AUTHORIZATION', 'ACTIVE', 'EXPIRED', 'REVOKED'].includes(statusRaw) ? (statusRaw as LabelRightsRecord['status']) : existing.status;
  const nowIso = new Date().toISOString();
  const updated: LabelRightsRecord = { ...existing, status, approvedByEmail: status === 'ACTIVE' ? existing.approvedByEmail || ctx.user.email : existing.approvedByEmail, updatedAt: nowIso };
  await dbUpsertLabelRightsRecord(sql, updated);
  const allRights = await dbListLabelRightsRecords(sql, ctx.labelOwnerId);
  const hasAnyActive = allRights.some((r) => r.artistLinkId === existing.artistLinkId && r.status === 'ACTIVE');
  const artist = await dbGetLabelArtistLinkById(sql, existing.artistLinkId, ctx.labelOwnerId);
  if (artist && artist.rightsGranted !== hasAnyActive) await dbUpsertLabelArtistLink(sql, { ...artist, rightsGranted: hasAnyActive, updatedAt: nowIso });
  return c.json({ success: true, rights: updated });
});

labelRoutes.get('/api/label/agreements', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'agreements:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const [agreements, artists] = await Promise.all([dbListLabelAgreements(sql, ctx.labelOwnerId), dbListLabelArtistLinks(sql, ctx.labelOwnerId)]);
  return c.json({ success: true, agreements, artists });
});

labelRoutes.post('/api/label/agreements', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'agreements:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const body = await parseJsonBody<Record<string, any>>(c);
  const artistLinkId = String(body.artistLinkId || '').trim();
  const title = String(body.title || '').trim().slice(0, 160);
  if (!artistLinkId || !title) return c.json({ error: 'Artist and agreement title are required.' }, 400);
  const sql = c.get('sql');
  const artist = await dbGetLabelArtistLinkById(sql, artistLinkId, ctx.labelOwnerId);
  if (!artist) return c.json({ error: 'Artist not found.' }, 404);
  const labelSharePct = clampSharePct(body.labelSharePct, 20);
  const statusRaw = String(body.status || 'DRAFT').toUpperCase();
  const status: LabelAgreementRecord['status'] = ['DRAFT', 'PENDING_SIGNATURE', 'ACTIVE', 'EXPIRED', 'TERMINATED'].includes(statusRaw) ? (statusRaw as LabelAgreementRecord['status']) : 'DRAFT';
  const nowIso = new Date().toISOString();
  const rec: LabelAgreementRecord = {
    id: `lagr_${Date.now()}_${randomHex(4)}`,
    labelOwnerId: ctx.labelOwnerId,
    artistLinkId: artist.id,
    artistName: artist.artistName,
    artistEmail: artist.artistEmail,
    title,
    agreementType: String(body.agreementType || 'Exclusive Distribution').trim(),
    labelSharePct,
    artistSharePct: Math.round((100 - labelSharePct) * 100) / 100,
    territories: String(body.territories || 'Worldwide').trim().slice(0, 120),
    effectiveDate: String(body.effectiveDate || nowIso.slice(0, 10)).trim(),
    expiryDate: String(body.expiryDate || '').trim(),
    status,
    documentRef: String(body.documentRef || '').trim().slice(0, 160),
    notes: String(body.notes || '').trim().slice(0, 800),
    createdByEmail: ctx.user.email,
    signedAt: status === 'ACTIVE' ? nowIso : null,
    createdAt: nowIso,
    updatedAt: nowIso
  };
  await dbUpsertLabelAgreement(sql, rec);
  await dbUpsertLabelArtistLink(sql, { ...artist, agreementStatus: status, updatedAt: nowIso });
  return c.json({ success: true, agreement: rec }, 201);
});

labelRoutes.patch('/api/label/agreements/:id', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'agreements:manage');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const existing = await dbGetLabelAgreementById(sql, c.req.param('id'), ctx.labelOwnerId);
  if (!existing) return c.json({ error: 'Agreement not found.' }, 404);
  const body = await parseJsonBody<Record<string, any>>(c);
  const statusRaw = String(body.status || existing.status).toUpperCase();
  const status: LabelAgreementRecord['status'] = ['DRAFT', 'PENDING_SIGNATURE', 'ACTIVE', 'EXPIRED', 'TERMINATED'].includes(statusRaw) ? (statusRaw as LabelAgreementRecord['status']) : existing.status;
  const nowIso = new Date().toISOString();
  const updated: LabelAgreementRecord = { ...existing, status, signedAt: status === 'ACTIVE' ? existing.signedAt || nowIso : existing.signedAt, updatedAt: nowIso };
  await dbUpsertLabelAgreement(sql, updated);
  const artist = await dbGetLabelArtistLinkById(sql, existing.artistLinkId, ctx.labelOwnerId);
  if (artist) await dbUpsertLabelArtistLink(sql, { ...artist, agreementStatus: status, updatedAt: nowIso });
  return c.json({ success: true, agreement: updated });
});

// ==================== G. REQUESTS & TRANSFERS ====================
labelRoutes.get('/api/label/transfers', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'transfers:read');
  if (errorResponse || !ctx) return errorResponse!;
  const sql = c.get('sql');
  const [transfers, artists, releases] = await Promise.all([dbListLabelTransferRequests(sql, ctx.labelOwnerId), dbListLabelArtistLinks(sql, ctx.labelOwnerId), loadCombinedLabelReleases(sql, ctx.labelOwnerId, ctx.labelName)]);
  return c.json({ success: true, transfers, artists, releases });
});

labelRoutes.post('/api/label/transfers', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'transfers:create');
  if (errorResponse || !ctx) return errorResponse!;
  const body = await parseJsonBody<Record<string, any>>(c);
  const reason = String(body.reason || '').trim().slice(0, 1000);
  if (!reason) return c.json({ error: 'Please explain the reason for the transfer request.' }, 400);
  if (!body.authorizationConfirmed) return c.json({ error: 'You must confirm valid rights authorization before submitting a transfer request.' }, 400);
  const sql = c.get('sql');
  const releaseIds = Array.isArray(body.releaseIds) ? body.releaseIds.map(String).filter(Boolean) : [];
  const allReleases = await loadCombinedLabelReleases(sql, ctx.labelOwnerId, ctx.labelName);
  const nowIso = new Date().toISOString();
  const rec: LabelTransferRequestRecord = {
    id: `ltr_${Date.now()}_${randomHex(4)}`,
    labelOwnerId: ctx.labelOwnerId,
    labelName: ctx.labelName,
    transferType: (['INCOMING', 'OUTGOING', 'LABEL_SWITCH'].includes(String(body.transferType || '').toUpperCase()) ? String(body.transferType).toUpperCase() : 'INCOMING') as LabelTransferRequestRecord['transferType'],
    artistLinkId: body.artistLinkId ? String(body.artistLinkId).trim() : null,
    artistName: String(body.artistName || '').trim().slice(0, 120),
    artistEmail: String(body.artistEmail || '').trim().toLowerCase(),
    releaseIds,
    releaseTitles: allReleases.filter((r) => releaseIds.includes(r.id)).map((r) => r.title),
    targetLabelName: String(body.targetLabelName || '').trim().slice(0, 120),
    reason,
    authorizationConfirmed: true,
    status: 'PENDING',
    adminNotes: null,
    reviewedByEmail: null,
    submittedByEmail: ctx.user.email,
    submittedAt: nowIso,
    reviewedAt: null,
    updatedAt: nowIso
  };
  await dbUpsertLabelTransferRequest(sql, rec);
  await dbSaveAuditLog(sql, { id: `aud_${Date.now()}_${randomHex(3)}`, actorEmail: ctx.user.email, actorRole: ctx.role, action: 'LABEL_TRANSFER_REQUEST_SUBMITTED', entityType: 'LabelTransferRequest', entityId: rec.id, details: `${ctx.labelName} submitted ${rec.transferType} transfer request.`, timestamp: nowIso }).catch(() => {});
  return c.json({ success: true, transfer: rec }, 201);
});

labelRoutes.get('/api/super-admin/label-transfers', requireSuperAdmin, async (c) => {
  const transfers = await dbListLabelTransferRequests(c.get('sql'));
  return c.json({ success: true, transfers });
});

labelRoutes.post('/api/super-admin/label-transfers/:id/review', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Super Admin authentication required.' }, 401);
  const sql = c.get('sql');
  const existing = await dbGetLabelTransferRequestById(sql, c.req.param('id'));
  if (!existing) return c.json({ error: 'Transfer request not found.' }, 404);
  const body = await parseJsonBody<{ decision?: string; notes?: string }>(c);
  const decision = String(body.decision || '').trim().toLowerCase();
  if (!['approve', 'reject', 'under_review'].includes(decision)) return c.json({ error: 'Decision must be "approve", "reject", or "under_review".' }, 400);
  const status: LabelTransferRequestRecord['status'] = decision === 'approve' ? 'APPROVED' : decision === 'reject' ? 'REJECTED' : 'UNDER_REVIEW';
  const nowIso = new Date().toISOString();
  const updated: LabelTransferRequestRecord = { ...existing, status, adminNotes: String(body.notes || '').trim().slice(0, 800) || existing.adminNotes, reviewedByEmail: admin.email, reviewedAt: nowIso, updatedAt: nowIso };
  await dbUpsertLabelTransferRequest(sql, updated);
  return c.json({ success: true, transfer: updated });
});

// ==================== H. ACTIVITY & AUDIT ====================
labelRoutes.get('/api/label/audit/activity', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'audit:read');
  if (errorResponse || !ctx) return errorResponse!;
  const logs = await dbListLabelActivities(c.get('sql'), ctx.labelOwnerId, Number(c.req.query('limit') || 200));
  return c.json({ success: true, logs });
});

labelRoutes.get('/api/label/audit/changes', requireAuth, async (c) => {
  const { ctx, errorResponse } = await resolveLabelContext(c, 'audit:read');
  if (errorResponse || !ctx) return errorResponse!;
  const changes = await dbListLabelChanges(c.get('sql'), ctx.labelOwnerId, Number(c.req.query('limit') || 200));
  return c.json({ success: true, changes });
});
