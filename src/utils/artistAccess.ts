import { User } from '../types';

export type CanonicalAccessState =
  | 'PROFILE_INCOMPLETE'
  | 'PENDING_APPROVAL'
  | 'REJECTED'
  | 'APPROVED';

export function isPrivilegedUser(user?: User | null): boolean {
  if (!user) return false;
  const r = String(user.role || '').trim().toUpperCase();
  return r === 'SUPER_ADMIN' || r === 'ADMIN';
}

export function normalizeDisplayProfileStatus(
  raw?: string | null
): 'Incomplete' | 'Submitted' | 'Under Review' | 'Approved' | 'Changes Requested' | 'Rejected' {
  const s = String(raw || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (s === 'APPROVED') return 'Approved';
  if (s === 'REJECTED') return 'Rejected';
  if (s === 'CHANGES_REQUIRED' || s === 'CHANGES_REQUESTED') return 'Changes Requested';
  if (s === 'UNDER_REVIEW') return 'Under Review';
  if (s === 'PENDING_REVIEW' || s === 'SUBMITTED' || s === 'PENDING_APPROVAL') return 'Submitted';
  return 'Incomplete';
}

export function deriveArtistAccessState(
  user?: User | null,
  explicitAccessState?: string | null
): CanonicalAccessState {
  if (!user) return 'PROFILE_INCOMPLETE';
  if (isPrivilegedUser(user)) return 'APPROVED';

  const candidates = [
    explicitAccessState,
    user.artistAccess?.state,
    user.accessState
  ];
  for (const c of candidates) {
    if (
      c === 'APPROVED' ||
      c === 'PENDING_APPROVAL' ||
      c === 'REJECTED' ||
      c === 'PROFILE_INCOMPLETE'
    ) {
      return c;
    }
  }

  const norm = normalizeDisplayProfileStatus(user.artistProfileStatus);
  if (norm === 'Approved') return 'APPROVED';
  if (norm === 'Submitted' || norm === 'Under Review') return 'PENDING_APPROVAL';
  if (norm === 'Rejected' || norm === 'Changes Requested') return 'REJECTED';
  return 'PROFILE_INCOMPLETE';
}

export function isArtistApproved(user?: User | null): boolean {
  if (!user) return false;
  if (isPrivilegedUser(user)) return true;
  if (user.isProfileApproved === true) return true;
  if (user.artistAccess?.isApproved === true) return true;
  return deriveArtistAccessState(user) === 'APPROVED';
}

export function getPostLoginRedirectPath(
  user?: User | null,
  requestedRedirect?: string | null,
  explicitAccessState?: string | null
): string {
  if (!user) return '/login';
  const roleUpper = String(user.role || '').trim().toUpperCase();
  if (roleUpper === 'SUPER_ADMIN') return '/super-admin';

  const state = deriveArtistAccessState(user, explicitAccessState);
  if (state === 'PROFILE_INCOMPLETE' || state === 'REJECTED') {
    return '/dashboard/profile';
  }
  if (state === 'PENDING_APPROVAL') {
    return '/dashboard/approval-pending';
  }

  if (
    requestedRedirect &&
    requestedRedirect.startsWith('/') &&
    !requestedRedirect.startsWith('/super-admin')
  ) {
    return requestedRedirect;
  }
  return '/dashboard';
}
