import { SqlDriver } from '../types';
import { LabelPermissionKey, LabelTeamRole } from '../lib/labelPermissions';

export interface LabelInvitationRecord {
  id: string;
  labelOwnerId: string;
  labelName: string;
  artistEmail: string;
  artistName: string;
  artistUserId?: string | null;
  proposedLabelSharePct: number;
  proposedArtistSharePct: number;
  message: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';
  responseNote?: string | null;
  invitedById: string;
  invitedByEmail: string;
  invitedAt: string;
  respondedAt?: string | null;
  updatedAt: string;
}

export interface LabelArtistLinkRecord {
  id: string;
  labelOwnerId: string;
  artistUserId?: string | null;
  artistEmail: string;
  artistName: string;
  stageName: string;
  primaryGenre: string;
  country: string;
  phone: string;
  spotifyUrl: string;
  appleMusicUrl: string;
  invitationId?: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'REMOVED';
  rightsGranted: boolean;
  agreementStatus: 'NONE' | 'DRAFT' | 'PENDING_SIGNATURE' | 'ACTIVE' | 'EXPIRED' | 'TERMINATED';
  notes: string;
  linkedAt: string;
  updatedAt: string;
}

export interface LabelReleaseRecord {
  id: string;
  labelOwnerId: string;
  sourceReleaseId?: string | null;
  sourceUserId?: string | null;
  artistLinkId?: string | null;
  artistName: string;
  title: string;
  releaseType: 'Single' | 'EP' | 'Album';
  upc: string;
  isrc: string;
  catalogNumber: string;
  labelName: string;
  primaryGenre: string;
  secondaryGenre: string;
  language: string;
  releaseDate: string;
  pLine: string;
  cLine: string;
  copyrightOwner: string;
  territories: string;
  tracksCount: number;
  status: string;
  batchId?: string | null;
  streams: number;
  grossRoyaltyInr: number;
  metadata: Record<string, any>;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface LabelAgreementRecord {
  id: string;
  labelOwnerId: string;
  artistLinkId: string;
  artistName: string;
  artistEmail: string;
  title: string;
  agreementType: string;
  labelSharePct: number;
  artistSharePct: number;
  territories: string;
  effectiveDate: string;
  expiryDate: string;
  status: 'DRAFT' | 'PENDING_SIGNATURE' | 'ACTIVE' | 'EXPIRED' | 'TERMINATED';
  documentRef: string;
  notes: string;
  createdByEmail: string;
  signedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LabelRightsRecord {
  id: string;
  labelOwnerId: string;
  artistLinkId: string;
  artistName: string;
  releaseId?: string | null;
  releaseTitle: string;
  scopeType: 'ARTIST' | 'RELEASE' | 'CATALOGUE';
  rightsType: string;
  territories: string;
  platforms: string;
  exclusive: boolean;
  agreementId?: string | null;
  authorizationRef: string;
  status: 'PENDING_AUTHORIZATION' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  effectiveFrom: string;
  effectiveTo: string;
  approvedByEmail?: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface LabelRevenueSplitRecord {
  id: string;
  labelOwnerId: string;
  artistLinkId: string;
  artistName: string;
  releaseId?: string | null;
  releaseTitle: string;
  labelSharePct: number;
  artistSharePct: number;
  agreementId?: string | null;
  rightsRecordId?: string | null;
  effectiveFrom: string;
  effectiveTo: string;
  status: 'DRAFT' | 'ACTIVE' | 'SUPERSEDED' | 'TERMINATED';
  notes: string;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface LabelPayoutRecord {
  id: string;
  labelOwnerId: string;
  artistLinkId: string;
  artistName: string;
  artistEmail: string;
  periodLabel: string;
  grossAmountInr: number;
  labelCommissionInr: number;
  artistNetAmountInr: number;
  currency: string;
  paymentMethod: string;
  reference: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  notes: string;
  recordedByEmail: string;
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LabelTeamMemberRecord {
  id: string;
  labelOwnerId: string;
  memberUserId?: string | null;
  fullName: string;
  email: string;
  role: LabelTeamRole;
  status: 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'REMOVED';
  permissionsOverride?: Partial<Record<LabelPermissionKey, boolean>> | null;
  invitedByEmail: string;
  invitedAt: string;
  joinedAt?: string | null;
  updatedAt: string;
}

export interface LabelRolePermissionRecord {
  id: string;
  labelOwnerId: string;
  role: Exclude<LabelTeamRole, 'OWNER'>;
  permissions: Partial<Record<LabelPermissionKey, boolean>>;
  updatedByEmail: string;
  updatedAt: string;
}

export interface LabelTransferRequestRecord {
  id: string;
  labelOwnerId: string;
  labelName: string;
  transferType: 'INCOMING' | 'OUTGOING' | 'LABEL_SWITCH';
  artistLinkId?: string | null;
  artistName: string;
  artistEmail: string;
  releaseIds: string[];
  releaseTitles: string[];
  targetLabelName: string;
  reason: string;
  authorizationConfirmed: boolean;
  status: 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  adminNotes?: string | null;
  reviewedByEmail?: string | null;
  submittedByEmail: string;
  submittedAt: string;
  reviewedAt?: string | null;
  updatedAt: string;
}

export interface LabelActivityLogRecord {
  id: string;
  labelOwnerId: string;
  actorUserId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  module: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata: Record<string, any>;
  createdAt: string;
}

export interface LabelChangeHistoryRecord {
  id: string;
  labelOwnerId: string;
  actorUserId: string;
  actorEmail: string;
  actorRole: string;
  module: string;
  entityType: string;
  entityId: string;
  entityLabel: string;
  changeType: string;
  oldValue?: Record<string, any> | null;
  newValue?: Record<string, any> | null;
  createdAt: string;
}

const iso = (v: any): string => (v ? new Date(v).toISOString() : new Date().toISOString());
const isoOrNull = (v: any): string | null => (v ? new Date(v).toISOString() : null);
const num = (v: any, d = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};
const parseArr = (v: any): string[] => {
  if (Array.isArray(v)) return v.map(String);
  if (typeof v === 'string') {
    try {
      const p = JSON.parse(v);
      return Array.isArray(p) ? p.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
};
const parseObj = (v: any): Record<string, any> => {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  if (typeof v === 'string') {
    try {
      const p = JSON.parse(v);
      return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
    } catch {
      return {};
    }
  }
  return {};
};

const mapInvitation = (r: any): LabelInvitationRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  labelName: String(r.label_name || ''),
  artistEmail: String(r.artist_email || ''),
  artistName: String(r.artist_name || ''),
  artistUserId: r.artist_user_id || null,
  proposedLabelSharePct: num(r.proposed_label_share_pct, 20),
  proposedArtistSharePct: num(r.proposed_artist_share_pct, 80),
  message: String(r.message || ''),
  status: String(r.status || 'PENDING') as LabelInvitationRecord['status'],
  responseNote: r.response_note || null,
  invitedById: String(r.invited_by_id || ''),
  invitedByEmail: String(r.invited_by_email || ''),
  invitedAt: iso(r.invited_at),
  respondedAt: isoOrNull(r.responded_at),
  updatedAt: iso(r.updated_at)
});

const mapArtistLink = (r: any): LabelArtistLinkRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  artistUserId: r.artist_user_id || null,
  artistEmail: String(r.artist_email || ''),
  artistName: String(r.artist_name || ''),
  stageName: String(r.stage_name || ''),
  primaryGenre: String(r.primary_genre || 'Independent'),
  country: String(r.country || 'India'),
  phone: String(r.phone || ''),
  spotifyUrl: String(r.spotify_url || ''),
  appleMusicUrl: String(r.apple_music_url || ''),
  invitationId: r.invitation_id || null,
  status: String(r.status || 'ACTIVE') as LabelArtistLinkRecord['status'],
  rightsGranted: Boolean(r.rights_granted),
  agreementStatus: String(r.agreement_status || 'NONE') as LabelArtistLinkRecord['agreementStatus'],
  notes: String(r.notes || ''),
  linkedAt: iso(r.linked_at),
  updatedAt: iso(r.updated_at)
});

const mapRelease = (r: any): LabelReleaseRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  sourceReleaseId: r.source_release_id || null,
  sourceUserId: r.source_user_id || null,
  artistLinkId: r.artist_link_id || null,
  artistName: String(r.artist_name || ''),
  title: String(r.title || ''),
  releaseType: (['Single', 'EP', 'Album'].includes(r.release_type) ? r.release_type : 'Single') as 'Single' | 'EP' | 'Album',
  upc: String(r.upc || ''),
  isrc: String(r.isrc || ''),
  catalogNumber: String(r.catalog_number || ''),
  labelName: String(r.label_name || ''),
  primaryGenre: String(r.primary_genre || 'Independent'),
  secondaryGenre: String(r.secondary_genre || ''),
  language: String(r.language || 'Hindi'),
  releaseDate: String(r.release_date || ''),
  pLine: String(r.p_line || ''),
  cLine: String(r.c_line || ''),
  copyrightOwner: String(r.copyright_owner || ''),
  territories: String(r.territories || 'Worldwide'),
  tracksCount: num(r.tracks_count, 1),
  status: String(r.status || 'Submitted'),
  batchId: r.batch_id || null,
  streams: num(r.streams, 0),
  grossRoyaltyInr: num(r.gross_royalty_inr, 0),
  metadata: parseObj(r.metadata),
  createdByEmail: String(r.created_by_email || ''),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at)
});

const mapAgreement = (r: any): LabelAgreementRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  artistLinkId: String(r.artist_link_id),
  artistName: String(r.artist_name || ''),
  artistEmail: String(r.artist_email || ''),
  title: String(r.title || ''),
  agreementType: String(r.agreement_type || 'Exclusive Distribution'),
  labelSharePct: num(r.label_share_pct, 20),
  artistSharePct: num(r.artist_share_pct, 80),
  territories: String(r.territories || 'Worldwide'),
  effectiveDate: String(r.effective_date || ''),
  expiryDate: String(r.expiry_date || ''),
  status: String(r.status || 'DRAFT') as LabelAgreementRecord['status'],
  documentRef: String(r.document_ref || ''),
  notes: String(r.notes || ''),
  createdByEmail: String(r.created_by_email || ''),
  signedAt: isoOrNull(r.signed_at),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at)
});

const mapRights = (r: any): LabelRightsRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  artistLinkId: String(r.artist_link_id),
  artistName: String(r.artist_name || ''),
  releaseId: r.release_id || null,
  releaseTitle: String(r.release_title || ''),
  scopeType: String(r.scope_type || 'RELEASE') as LabelRightsRecord['scopeType'],
  rightsType: String(r.rights_type || 'Digital Distribution'),
  territories: String(r.territories || 'Worldwide'),
  platforms: String(r.platforms || 'All DSPs'),
  exclusive: Boolean(r.exclusive),
  agreementId: r.agreement_id || null,
  authorizationRef: String(r.authorization_ref || ''),
  status: String(r.status || 'PENDING_AUTHORIZATION') as LabelRightsRecord['status'],
  effectiveFrom: String(r.effective_from || ''),
  effectiveTo: String(r.effective_to || ''),
  approvedByEmail: r.approved_by_email || null,
  notes: String(r.notes || ''),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at)
});

const mapSplit = (r: any): LabelRevenueSplitRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  artistLinkId: String(r.artist_link_id),
  artistName: String(r.artist_name || ''),
  releaseId: r.release_id || null,
  releaseTitle: String(r.release_title || ''),
  labelSharePct: num(r.label_share_pct, 20),
  artistSharePct: num(r.artist_share_pct, 80),
  agreementId: r.agreement_id || null,
  rightsRecordId: r.rights_record_id || null,
  effectiveFrom: String(r.effective_from || ''),
  effectiveTo: String(r.effective_to || ''),
  status: String(r.status || 'DRAFT') as LabelRevenueSplitRecord['status'],
  notes: String(r.notes || ''),
  createdByEmail: String(r.created_by_email || ''),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at)
});

const mapPayout = (r: any): LabelPayoutRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  artistLinkId: String(r.artist_link_id),
  artistName: String(r.artist_name || ''),
  artistEmail: String(r.artist_email || ''),
  periodLabel: String(r.period_label || ''),
  grossAmountInr: num(r.gross_amount_inr, 0),
  labelCommissionInr: num(r.label_commission_inr, 0),
  artistNetAmountInr: num(r.artist_net_amount_inr, 0),
  currency: String(r.currency || 'INR'),
  paymentMethod: String(r.payment_method || 'Bank Transfer (NEFT/IMPS)'),
  reference: String(r.reference || ''),
  status: String(r.status || 'PENDING') as LabelPayoutRecord['status'],
  notes: String(r.notes || ''),
  recordedByEmail: String(r.recorded_by_email || ''),
  paidAt: isoOrNull(r.paid_at),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at)
});

const mapTeamMember = (r: any): LabelTeamMemberRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  memberUserId: r.member_user_id || null,
  fullName: String(r.full_name || ''),
  email: String(r.email || ''),
  role: String(r.role || 'VIEWER') as LabelTeamRole,
  status: String(r.status || 'INVITED') as LabelTeamMemberRecord['status'],
  permissionsOverride: r.permissions_override ? parseObj(r.permissions_override) : null,
  invitedByEmail: String(r.invited_by_email || ''),
  invitedAt: iso(r.invited_at),
  joinedAt: isoOrNull(r.joined_at),
  updatedAt: iso(r.updated_at)
});

const mapRolePerm = (r: any): LabelRolePermissionRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  role: String(r.role) as Exclude<LabelTeamRole, 'OWNER'>,
  permissions: parseObj(r.permissions),
  updatedByEmail: String(r.updated_by_email || ''),
  updatedAt: iso(r.updated_at)
});

const mapTransfer = (r: any): LabelTransferRequestRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  labelName: String(r.label_name || ''),
  transferType: String(r.transfer_type || 'INCOMING') as LabelTransferRequestRecord['transferType'],
  artistLinkId: r.artist_link_id || null,
  artistName: String(r.artist_name || ''),
  artistEmail: String(r.artist_email || ''),
  releaseIds: parseArr(r.release_ids),
  releaseTitles: parseArr(r.release_titles),
  targetLabelName: String(r.target_label_name || ''),
  reason: String(r.reason || ''),
  authorizationConfirmed: Boolean(r.authorization_confirmed),
  status: String(r.status || 'PENDING') as LabelTransferRequestRecord['status'],
  adminNotes: r.admin_notes || null,
  reviewedByEmail: r.reviewed_by_email || null,
  submittedByEmail: String(r.submitted_by_email || ''),
  submittedAt: iso(r.submitted_at),
  reviewedAt: isoOrNull(r.reviewed_at),
  updatedAt: iso(r.updated_at)
});

const mapActivity = (r: any): LabelActivityLogRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  actorUserId: String(r.actor_user_id || ''),
  actorEmail: String(r.actor_email || ''),
  actorRole: String(r.actor_role || ''),
  action: String(r.action || ''),
  module: String(r.module || ''),
  entityType: String(r.entity_type || ''),
  entityId: String(r.entity_id || ''),
  summary: String(r.summary || ''),
  metadata: parseObj(r.metadata),
  createdAt: iso(r.created_at)
});

const mapChange = (r: any): LabelChangeHistoryRecord => ({
  id: String(r.id),
  labelOwnerId: String(r.label_owner_id),
  actorUserId: String(r.actor_user_id || ''),
  actorEmail: String(r.actor_email || ''),
  actorRole: String(r.actor_role || ''),
  module: String(r.module || ''),
  entityType: String(r.entity_type || ''),
  entityId: String(r.entity_id || ''),
  entityLabel: String(r.entity_label || ''),
  changeType: String(r.change_type || ''),
  oldValue: r.old_value ? parseObj(r.old_value) : null,
  newValue: r.new_value ? parseObj(r.new_value) : null,
  createdAt: iso(r.created_at)
});

export async function dbInsertLabelInvitation(sql: SqlDriver, rec: LabelInvitationRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_artist_invitations (
       id, label_owner_id, label_name, artist_email, artist_name, artist_user_id,
       proposed_label_share_pct, proposed_artist_share_pct, message, status,
       response_note, invited_by_id, invited_by_email, invited_at, responded_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
    [
      rec.id, rec.labelOwnerId, rec.labelName, rec.artistEmail.toLowerCase(), rec.artistName,
      rec.artistUserId || null, rec.proposedLabelSharePct, rec.proposedArtistSharePct,
      rec.message, rec.status, rec.responseNote || null, rec.invitedById, rec.invitedByEmail,
      rec.invitedAt, rec.respondedAt || null, rec.updatedAt
    ]
  );
}

export async function dbListLabelInvitations(sql: SqlDriver, labelOwnerId: string): Promise<LabelInvitationRecord[]> {
  const res = await sql.query(`SELECT * FROM label_artist_invitations WHERE label_owner_id = $1 ORDER BY invited_at DESC`, [labelOwnerId]);
  return res.rows.map(mapInvitation);
}

export async function dbListInvitationsForArtistEmail(sql: SqlDriver, email: string): Promise<LabelInvitationRecord[]> {
  const res = await sql.query(`SELECT * FROM label_artist_invitations WHERE LOWER(artist_email) = LOWER($1) ORDER BY invited_at DESC`, [email]);
  return res.rows.map(mapInvitation);
}

export async function dbGetLabelInvitationById(sql: SqlDriver, id: string): Promise<LabelInvitationRecord | null> {
  const res = await sql.query(`SELECT * FROM label_artist_invitations WHERE id = $1 LIMIT 1`, [id]);
  return res.rows[0] ? mapInvitation(res.rows[0]) : null;
}

export async function dbUpdateLabelInvitationStatus(
  sql: SqlDriver,
  params: { id: string; status: LabelInvitationRecord['status']; responseNote?: string | null; artistUserId?: string | null; respondedAt?: string | null; updatedAt: string }
): Promise<void> {
  await sql.query(
    `UPDATE label_artist_invitations
     SET status = $2, response_note = $3, artist_user_id = COALESCE($4, artist_user_id), responded_at = $5, updated_at = $6
     WHERE id = $1`,
    [params.id, params.status, params.responseNote || null, params.artistUserId || null, params.respondedAt || null, params.updatedAt]
  );
}

export async function dbUpsertLabelArtistLink(sql: SqlDriver, rec: LabelArtistLinkRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_artist_links (
       id, label_owner_id, artist_user_id, artist_email, artist_name, stage_name,
       primary_genre, country, phone, spotify_url, apple_music_url, invitation_id,
       status, rights_granted, agreement_status, notes, linked_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
     ON CONFLICT (id) DO UPDATE SET
       artist_name = EXCLUDED.artist_name,
       stage_name = EXCLUDED.stage_name,
       primary_genre = EXCLUDED.primary_genre,
       country = EXCLUDED.country,
       phone = EXCLUDED.phone,
       spotify_url = EXCLUDED.spotify_url,
       apple_music_url = EXCLUDED.apple_music_url,
       status = EXCLUDED.status,
       rights_granted = EXCLUDED.rights_granted,
       agreement_status = EXCLUDED.agreement_status,
       notes = EXCLUDED.notes,
       updated_at = EXCLUDED.updated_at`,
    [
      rec.id, rec.labelOwnerId, rec.artistUserId || null, rec.artistEmail.toLowerCase(), rec.artistName,
      rec.stageName, rec.primaryGenre, rec.country, rec.phone, rec.spotifyUrl, rec.appleMusicUrl,
      rec.invitationId || null, rec.status, rec.rightsGranted, rec.agreementStatus, rec.notes,
      rec.linkedAt, rec.updatedAt
    ]
  );
}

export async function dbListLabelArtistLinks(sql: SqlDriver, labelOwnerId: string): Promise<LabelArtistLinkRecord[]> {
  const res = await sql.query(`SELECT * FROM label_artist_links WHERE label_owner_id = $1 ORDER BY linked_at DESC`, [labelOwnerId]);
  return res.rows.map(mapArtistLink);
}

export async function dbGetLabelArtistLinkById(sql: SqlDriver, id: string, labelOwnerId: string): Promise<LabelArtistLinkRecord | null> {
  const res = await sql.query(`SELECT * FROM label_artist_links WHERE id = $1 AND label_owner_id = $2 LIMIT 1`, [id, labelOwnerId]);
  return res.rows[0] ? mapArtistLink(res.rows[0]) : null;
}

export async function dbGetLabelArtistLinkByEmail(sql: SqlDriver, labelOwnerId: string, email: string): Promise<LabelArtistLinkRecord | null> {
  const res = await sql.query(`SELECT * FROM label_artist_links WHERE label_owner_id = $1 AND LOWER(artist_email) = LOWER($2) LIMIT 1`, [labelOwnerId, email]);
  return res.rows[0] ? mapArtistLink(res.rows[0]) : null;
}

export async function dbInsertLabelRelease(sql: SqlDriver, rec: LabelReleaseRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_releases (
       id, label_owner_id, source_release_id, source_user_id, artist_link_id, artist_name,
       title, release_type, upc, isrc, catalog_number, label_name, primary_genre,
       secondary_genre, language, release_date, p_line, c_line, copyright_owner,
       territories, tracks_count, status, batch_id, streams, gross_royalty_inr,
       metadata, created_by_email, created_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26::jsonb,$27,$28,$29)`,
    [
      rec.id, rec.labelOwnerId, rec.sourceReleaseId || null, rec.sourceUserId || null, rec.artistLinkId || null,
      rec.artistName, rec.title, rec.releaseType, rec.upc, rec.isrc, rec.catalogNumber, rec.labelName,
      rec.primaryGenre, rec.secondaryGenre, rec.language, rec.releaseDate, rec.pLine, rec.cLine,
      rec.copyrightOwner, rec.territories, rec.tracksCount, rec.status, rec.batchId || null,
      rec.streams, rec.grossRoyaltyInr, JSON.stringify(rec.metadata || {}), rec.createdByEmail,
      rec.createdAt, rec.updatedAt
    ]
  );
}

export async function dbListLabelReleases(sql: SqlDriver, labelOwnerId: string): Promise<LabelReleaseRecord[]> {
  const res = await sql.query(`SELECT * FROM label_releases WHERE label_owner_id = $1 ORDER BY created_at DESC`, [labelOwnerId]);
  return res.rows.map(mapRelease);
}

export async function dbGetLabelReleaseById(sql: SqlDriver, id: string, labelOwnerId: string): Promise<LabelReleaseRecord | null> {
  const res = await sql.query(`SELECT * FROM label_releases WHERE id = $1 AND label_owner_id = $2 LIMIT 1`, [id, labelOwnerId]);
  return res.rows[0] ? mapRelease(res.rows[0]) : null;
}

export async function dbUpdateLabelRelease(sql: SqlDriver, rec: LabelReleaseRecord): Promise<void> {
  await sql.query(
    `UPDATE label_releases
     SET title = $3, artist_name = $4, release_type = $5, upc = $6, isrc = $7,
         catalog_number = $8, label_name = $9, primary_genre = $10, secondary_genre = $11,
         language = $12, release_date = $13, p_line = $14, c_line = $15,
         copyright_owner = $16, territories = $17, status = $18,
         metadata = $19::jsonb, updated_at = $20
     WHERE id = $1 AND label_owner_id = $2`,
    [
      rec.id, rec.labelOwnerId, rec.title, rec.artistName, rec.releaseType, rec.upc, rec.isrc,
      rec.catalogNumber, rec.labelName, rec.primaryGenre, rec.secondaryGenre, rec.language,
      rec.releaseDate, rec.pLine, rec.cLine, rec.copyrightOwner, rec.territories, rec.status,
      JSON.stringify(rec.metadata || {}), rec.updatedAt
    ]
  );
}

export async function dbUpsertLabelAgreement(sql: SqlDriver, rec: LabelAgreementRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_artist_agreements (
       id, label_owner_id, artist_link_id, artist_name, artist_email, title,
       agreement_type, label_share_pct, artist_share_pct, territories, effective_date,
       expiry_date, status, document_ref, notes, created_by_email, signed_at, created_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
     ON CONFLICT (id) DO UPDATE SET
       title = EXCLUDED.title,
       agreement_type = EXCLUDED.agreement_type,
       label_share_pct = EXCLUDED.label_share_pct,
       artist_share_pct = EXCLUDED.artist_share_pct,
       territories = EXCLUDED.territories,
       effective_date = EXCLUDED.effective_date,
       expiry_date = EXCLUDED.expiry_date,
       status = EXCLUDED.status,
       document_ref = EXCLUDED.document_ref,
       notes = EXCLUDED.notes,
       signed_at = EXCLUDED.signed_at,
       updated_at = EXCLUDED.updated_at`,
    [
      rec.id, rec.labelOwnerId, rec.artistLinkId, rec.artistName, rec.artistEmail.toLowerCase(),
      rec.title, rec.agreementType, rec.labelSharePct, rec.artistSharePct, rec.territories,
      rec.effectiveDate, rec.expiryDate, rec.status, rec.documentRef, rec.notes,
      rec.createdByEmail, rec.signedAt || null, rec.createdAt, rec.updatedAt
    ]
  );
}

export async function dbListLabelAgreements(sql: SqlDriver, labelOwnerId: string): Promise<LabelAgreementRecord[]> {
  const res = await sql.query(`SELECT * FROM label_artist_agreements WHERE label_owner_id = $1 ORDER BY created_at DESC`, [labelOwnerId]);
  return res.rows.map(mapAgreement);
}

export async function dbGetLabelAgreementById(sql: SqlDriver, id: string, labelOwnerId: string): Promise<LabelAgreementRecord | null> {
  const res = await sql.query(`SELECT * FROM label_artist_agreements WHERE id = $1 AND label_owner_id = $2 LIMIT 1`, [id, labelOwnerId]);
  return res.rows[0] ? mapAgreement(res.rows[0]) : null;
}

export async function dbUpsertLabelRightsRecord(sql: SqlDriver, rec: LabelRightsRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_rights_records (
       id, label_owner_id, artist_link_id, artist_name, release_id, release_title,
       scope_type, rights_type, territories, platforms, exclusive, agreement_id,
       authorization_ref, status, effective_from, effective_to, approved_by_email,
       notes, created_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
     ON CONFLICT (id) DO UPDATE SET
       scope_type = EXCLUDED.scope_type,
       rights_type = EXCLUDED.rights_type,
       territories = EXCLUDED.territories,
       platforms = EXCLUDED.platforms,
       exclusive = EXCLUDED.exclusive,
       agreement_id = EXCLUDED.agreement_id,
       authorization_ref = EXCLUDED.authorization_ref,
       status = EXCLUDED.status,
       effective_from = EXCLUDED.effective_from,
       effective_to = EXCLUDED.effective_to,
       approved_by_email = EXCLUDED.approved_by_email,
       notes = EXCLUDED.notes,
       updated_at = EXCLUDED.updated_at`,
    [
      rec.id, rec.labelOwnerId, rec.artistLinkId, rec.artistName, rec.releaseId || null,
      rec.releaseTitle, rec.scopeType, rec.rightsType, rec.territories, rec.platforms,
      rec.exclusive, rec.agreementId || null, rec.authorizationRef, rec.status,
      rec.effectiveFrom, rec.effectiveTo, rec.approvedByEmail || null, rec.notes,
      rec.createdAt, rec.updatedAt
    ]
  );
}

export async function dbListLabelRightsRecords(sql: SqlDriver, labelOwnerId: string): Promise<LabelRightsRecord[]> {
  const res = await sql.query(`SELECT * FROM label_rights_records WHERE label_owner_id = $1 ORDER BY created_at DESC`, [labelOwnerId]);
  return res.rows.map(mapRights);
}

export async function dbGetLabelRightsRecordById(sql: SqlDriver, id: string, labelOwnerId: string): Promise<LabelRightsRecord | null> {
  const res = await sql.query(`SELECT * FROM label_rights_records WHERE id = $1 AND label_owner_id = $2 LIMIT 1`, [id, labelOwnerId]);
  return res.rows[0] ? mapRights(res.rows[0]) : null;
}

export async function dbUpsertLabelRevenueSplit(sql: SqlDriver, rec: LabelRevenueSplitRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_revenue_splits (
       id, label_owner_id, artist_link_id, artist_name, release_id, release_title,
       label_share_pct, artist_share_pct, agreement_id, rights_record_id,
       effective_from, effective_to, status, notes, created_by_email, created_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
     ON CONFLICT (id) DO UPDATE SET
       label_share_pct = EXCLUDED.label_share_pct,
       artist_share_pct = EXCLUDED.artist_share_pct,
       agreement_id = EXCLUDED.agreement_id,
       rights_record_id = EXCLUDED.rights_record_id,
       effective_from = EXCLUDED.effective_from,
       effective_to = EXCLUDED.effective_to,
       status = EXCLUDED.status,
       notes = EXCLUDED.notes,
       updated_at = EXCLUDED.updated_at`,
    [
      rec.id, rec.labelOwnerId, rec.artistLinkId, rec.artistName, rec.releaseId || null,
      rec.releaseTitle, rec.labelSharePct, rec.artistSharePct, rec.agreementId || null,
      rec.rightsRecordId || null, rec.effectiveFrom, rec.effectiveTo, rec.status,
      rec.notes, rec.createdByEmail, rec.createdAt, rec.updatedAt
    ]
  );
}

export async function dbListLabelRevenueSplits(sql: SqlDriver, labelOwnerId: string): Promise<LabelRevenueSplitRecord[]> {
  const res = await sql.query(`SELECT * FROM label_revenue_splits WHERE label_owner_id = $1 ORDER BY created_at DESC`, [labelOwnerId]);
  return res.rows.map(mapSplit);
}

export async function dbGetLabelRevenueSplitById(sql: SqlDriver, id: string, labelOwnerId: string): Promise<LabelRevenueSplitRecord | null> {
  const res = await sql.query(`SELECT * FROM label_revenue_splits WHERE id = $1 AND label_owner_id = $2 LIMIT 1`, [id, labelOwnerId]);
  return res.rows[0] ? mapSplit(res.rows[0]) : null;
}

export async function dbUpsertLabelPayout(sql: SqlDriver, rec: LabelPayoutRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_payout_records (
       id, label_owner_id, artist_link_id, artist_name, artist_email, period_label,
       gross_amount_inr, label_commission_inr, artist_net_amount_inr, currency,
       payment_method, reference, status, notes, recorded_by_email, paid_at, created_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       reference = EXCLUDED.reference,
       notes = EXCLUDED.notes,
       paid_at = EXCLUDED.paid_at,
       updated_at = EXCLUDED.updated_at`,
    [
      rec.id, rec.labelOwnerId, rec.artistLinkId, rec.artistName, rec.artistEmail.toLowerCase(),
      rec.periodLabel, rec.grossAmountInr, rec.labelCommissionInr, rec.artistNetAmountInr,
      rec.currency, rec.paymentMethod, rec.reference, rec.status, rec.notes,
      rec.recordedByEmail, rec.paidAt || null, rec.createdAt, rec.updatedAt
    ]
  );
}

export async function dbListLabelPayouts(sql: SqlDriver, labelOwnerId: string): Promise<LabelPayoutRecord[]> {
  const res = await sql.query(`SELECT * FROM label_payout_records WHERE label_owner_id = $1 ORDER BY created_at DESC`, [labelOwnerId]);
  return res.rows.map(mapPayout);
}

export async function dbGetLabelPayoutById(sql: SqlDriver, id: string, labelOwnerId: string): Promise<LabelPayoutRecord | null> {
  const res = await sql.query(`SELECT * FROM label_payout_records WHERE id = $1 AND label_owner_id = $2 LIMIT 1`, [id, labelOwnerId]);
  return res.rows[0] ? mapPayout(res.rows[0]) : null;
}

export async function dbUpsertLabelTeamMember(sql: SqlDriver, rec: LabelTeamMemberRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_team_members (
       id, label_owner_id, member_user_id, full_name, email, role, status,
       permissions_override, invited_by_email, invited_at, joined_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12)
     ON CONFLICT (id) DO UPDATE SET
       full_name = EXCLUDED.full_name,
       role = EXCLUDED.role,
       status = EXCLUDED.status,
       member_user_id = COALESCE(EXCLUDED.member_user_id, label_team_members.member_user_id),
       permissions_override = EXCLUDED.permissions_override,
       joined_at = COALESCE(EXCLUDED.joined_at, label_team_members.joined_at),
       updated_at = EXCLUDED.updated_at`,
    [
      rec.id, rec.labelOwnerId, rec.memberUserId || null, rec.fullName, rec.email.toLowerCase(),
      rec.role, rec.status, rec.permissionsOverride ? JSON.stringify(rec.permissionsOverride) : null,
      rec.invitedByEmail, rec.invitedAt, rec.joinedAt || null, rec.updatedAt
    ]
  );
}

export async function dbListLabelTeamMembers(sql: SqlDriver, labelOwnerId: string): Promise<LabelTeamMemberRecord[]> {
  const res = await sql.query(`SELECT * FROM label_team_members WHERE label_owner_id = $1 ORDER BY invited_at DESC`, [labelOwnerId]);
  return res.rows.map(mapTeamMember);
}

export async function dbGetLabelTeamMemberById(sql: SqlDriver, id: string, labelOwnerId: string): Promise<LabelTeamMemberRecord | null> {
  const res = await sql.query(`SELECT * FROM label_team_members WHERE id = $1 AND label_owner_id = $2 LIMIT 1`, [id, labelOwnerId]);
  return res.rows[0] ? mapTeamMember(res.rows[0]) : null;
}

export async function dbFindActiveTeamMembershipForUser(sql: SqlDriver, userId: string, email: string): Promise<LabelTeamMemberRecord | null> {
  const res = await sql.query(
    `SELECT * FROM label_team_members WHERE (member_user_id = $1 OR LOWER(email) = LOWER($2)) AND status = 'ACTIVE' ORDER BY invited_at ASC LIMIT 1`,
    [userId, email]
  );
  return res.rows[0] ? mapTeamMember(res.rows[0]) : null;
}

export async function dbListLabelRolePermissions(sql: SqlDriver, labelOwnerId: string): Promise<LabelRolePermissionRecord[]> {
  const res = await sql.query(`SELECT * FROM label_role_permissions WHERE label_owner_id = $1`, [labelOwnerId]);
  return res.rows.map(mapRolePerm);
}

export async function dbUpsertLabelRolePermission(sql: SqlDriver, rec: LabelRolePermissionRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_role_permissions (id, label_owner_id, role, permissions, updated_by_email, updated_at)
     VALUES ($1,$2,$3,$4::jsonb,$5,$6)
     ON CONFLICT (id) DO UPDATE SET
       permissions = EXCLUDED.permissions,
       updated_by_email = EXCLUDED.updated_by_email,
       updated_at = EXCLUDED.updated_at`,
    [rec.id, rec.labelOwnerId, rec.role, JSON.stringify(rec.permissions || {}), rec.updatedByEmail, rec.updatedAt]
  );
}

export async function dbUpsertLabelTransferRequest(sql: SqlDriver, rec: LabelTransferRequestRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_transfer_requests (
       id, label_owner_id, label_name, transfer_type, artist_link_id, artist_name,
       artist_email, release_ids, release_titles, target_label_name, reason,
       authorization_confirmed, status, admin_notes, reviewed_by_email,
       submitted_by_email, submitted_at, reviewed_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       admin_notes = EXCLUDED.admin_notes,
       reviewed_by_email = EXCLUDED.reviewed_by_email,
       reviewed_at = EXCLUDED.reviewed_at,
       updated_at = EXCLUDED.updated_at`,
    [
      rec.id, rec.labelOwnerId, rec.labelName, rec.transferType, rec.artistLinkId || null,
      rec.artistName, rec.artistEmail, JSON.stringify(rec.releaseIds || []), JSON.stringify(rec.releaseTitles || []),
      rec.targetLabelName, rec.reason, rec.authorizationConfirmed, rec.status,
      rec.adminNotes || null, rec.reviewedByEmail || null, rec.submittedByEmail,
      rec.submittedAt, rec.reviewedAt || null, rec.updatedAt
    ]
  );
}

export async function dbListLabelTransferRequests(sql: SqlDriver, labelOwnerId?: string): Promise<LabelTransferRequestRecord[]> {
  const res = labelOwnerId
    ? await sql.query(`SELECT * FROM label_transfer_requests WHERE label_owner_id = $1 ORDER BY submitted_at DESC`, [labelOwnerId])
    : await sql.query(`SELECT * FROM label_transfer_requests ORDER BY submitted_at DESC LIMIT 500`);
  return res.rows.map(mapTransfer);
}

export async function dbGetLabelTransferRequestById(sql: SqlDriver, id: string): Promise<LabelTransferRequestRecord | null> {
  const res = await sql.query(`SELECT * FROM label_transfer_requests WHERE id = $1 LIMIT 1`, [id]);
  return res.rows[0] ? mapTransfer(res.rows[0]) : null;
}

export async function dbInsertLabelActivity(sql: SqlDriver, rec: LabelActivityLogRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_activity_logs (
       id, label_owner_id, actor_user_id, actor_email, actor_role, action,
       module, entity_type, entity_id, summary, metadata, created_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12)`,
    [
      rec.id, rec.labelOwnerId, rec.actorUserId, rec.actorEmail, rec.actorRole, rec.action,
      rec.module, rec.entityType, rec.entityId, rec.summary, JSON.stringify(rec.metadata || {}), rec.createdAt
    ]
  );
}

export async function dbListLabelActivities(sql: SqlDriver, labelOwnerId: string, limit = 200): Promise<LabelActivityLogRecord[]> {
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const res = await sql.query(`SELECT * FROM label_activity_logs WHERE label_owner_id = $1 ORDER BY created_at DESC LIMIT $2`, [labelOwnerId, safeLimit]);
  return res.rows.map(mapActivity);
}

export async function dbInsertLabelChange(sql: SqlDriver, rec: LabelChangeHistoryRecord): Promise<void> {
  await sql.query(
    `INSERT INTO label_change_history (
       id, label_owner_id, actor_user_id, actor_email, actor_role, module,
       entity_type, entity_id, entity_label, change_type, old_value, new_value, created_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13)`,
    [
      rec.id, rec.labelOwnerId, rec.actorUserId, rec.actorEmail, rec.actorRole, rec.module,
      rec.entityType, rec.entityId, rec.entityLabel, rec.changeType,
      rec.oldValue ? JSON.stringify(rec.oldValue) : null,
      rec.newValue ? JSON.stringify(rec.newValue) : null,
      rec.createdAt
    ]
  );
}

export async function dbListLabelChanges(sql: SqlDriver, labelOwnerId: string, limit = 200): Promise<LabelChangeHistoryRecord[]> {
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const res = await sql.query(`SELECT * FROM label_change_history WHERE label_owner_id = $1 ORDER BY created_at DESC LIMIT $2`, [labelOwnerId, safeLimit]);
  return res.rows.map(mapChange);
}
