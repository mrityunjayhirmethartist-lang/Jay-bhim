import { User } from '../types';

export type CanonicalAccessState =
  | 'PROFILE_INCOMPLETE'
  | 'PENDING_APPROVAL'
  | 'AGREEMENT_PENDING'
  | 'AGREEMENT_UNDER_REVIEW'
  | 'AGREEMENT_REJECTED'
  | 'REJECTED'
  | 'APPROVED';

export function isPrivilegedUser(user?: User | null): boolean {
  if (!user) return false;
  const r = String(user.role || '').trim().toUpperCase();
  return r === 'SUPER_ADMIN' || r === 'ADMIN';
}

export function isAgreementStageState(state: CanonicalAccessState): boolean {
  return (
    state === 'AGREEMENT_PENDING' ||
    state === 'AGREEMENT_UNDER_REVIEW' ||
    state === 'AGREEMENT_REJECTED'
  );
}

export function isApprovalPendingRouteState(state: CanonicalAccessState): boolean {
  return state === 'PENDING_APPROVAL' || isAgreementStageState(state);
}

export function normalizeDisplayProfileStatus(
  raw?: string | null
):
  | 'Incomplete'
  | 'Submitted'
  | 'Under Review'
  | 'Profile Approved – Agreement Pending'
  | 'Agreement Under Review'
  | 'Agreement Rejected'
  | 'Approved'
  | 'Changes Requested'
  | 'Rejected' {
  const s = String(raw || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (s === 'APPROVED' || s === 'FULLY_APPROVED') return 'Approved';
  if (s === 'AGREEMENT_UNDER_REVIEW') return 'Agreement Under Review';
  if (s === 'AGREEMENT_REJECTED') return 'Agreement Rejected';
  if (s === 'PROFILE_APPROVED' || s === 'AGREEMENT_PENDING') return 'Profile Approved – Agreement Pending';
  if (s === 'REJECTED' || s === 'PROFILE_REJECTED') return 'Rejected';
  if (s === 'CHANGES_REQUIRED' || s === 'CHANGES_REQUESTED') return 'Changes Requested';
  if (s === 'UNDER_REVIEW') return 'Under Review';
  if (s === 'PENDING_REVIEW' || s === 'SUBMITTED' || s === 'PENDING_APPROVAL' || s === 'PROFILE_UNDER_REVIEW') return 'Submitted';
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
      c === 'AGREEMENT_PENDING' ||
      c === 'AGREEMENT_UNDER_REVIEW' ||
      c === 'AGREEMENT_REJECTED' ||
      c === 'PENDING_APPROVAL' ||
      c === 'REJECTED' ||
      c === 'PROFILE_INCOMPLETE'
    ) {
      return c;
    }
  }

  const norm = normalizeDisplayProfileStatus(user.artistProfileStatus);
  if (norm === 'Approved') return 'APPROVED';
  if (norm === 'Profile Approved – Agreement Pending') return 'AGREEMENT_PENDING';
  if (norm === 'Agreement Under Review') return 'AGREEMENT_UNDER_REVIEW';
  if (norm === 'Agreement Rejected') return 'AGREEMENT_REJECTED';
  if (norm === 'Submitted' || norm === 'Under Review') return 'PENDING_APPROVAL';
  if (norm === 'Rejected' || norm === 'Changes Requested') return 'REJECTED';
  return 'PROFILE_INCOMPLETE';
}

export function isArtistApproved(user?: User | null): boolean {
  if (!user) return false;
  if (isPrivilegedUser(user)) return true;
  const state = deriveArtistAccessState(user);
  if (state === 'APPROVED') return true;
  return user.artistAccess?.isApproved === true && user.artistAccess?.state === 'APPROVED';
}

export function getLockedArtistRedirectPath(user?: User | null): string {
  const state = deriveArtistAccessState(user);
  if (isApprovalPendingRouteState(state)) return '/dashboard/approval-pending';
  return '/dashboard/profile';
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
  if (isApprovalPendingRouteState(state)) {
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
