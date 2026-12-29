export type LabelTeamRole =
  | 'OWNER'
  | 'MANAGER'
  | 'CATALOGUE_MANAGER'
  | 'FINANCE_MANAGER'
  | 'VIEWER';

export type LabelPermissionKey =
  | 'artists:read'
  | 'artists:invite'
  | 'artists:manage'
  | 'catalogue:read'
  | 'catalogue:bulk'
  | 'royalties:read'
  | 'royalties:manage'
  | 'payouts:manage'
  | 'team:read'
  | 'team:manage'
  | 'roles:manage'
  | 'analytics:read'
  | 'rights:read'
  | 'rights:manage'
  | 'agreements:read'
  | 'agreements:manage'
  | 'transfers:read'
  | 'transfers:create'
  | 'audit:read';

export const ALL_LABEL_PERMISSIONS: LabelPermissionKey[] = [
  'artists:read',
  'artists:invite',
  'artists:manage',
  'catalogue:read',
  'catalogue:bulk',
  'royalties:read',
  'royalties:manage',
  'payouts:manage',
  'team:read',
  'team:manage',
  'roles:manage',
  'analytics:read',
  'rights:read',
  'rights:manage',
  'agreements:read',
  'agreements:manage',
  'transfers:read',
  'transfers:create',
  'audit:read'
];

export const CONFIGURABLE_LABEL_ROLES: Array<Exclude<LabelTeamRole, 'OWNER'>> = [
  'MANAGER',
  'CATALOGUE_MANAGER',
  'FINANCE_MANAGER',
  'VIEWER'
];

const allFalse = (): Record<LabelPermissionKey, boolean> =>
  ALL_LABEL_PERMISSIONS.reduce((acc, k) => {
    acc[k] = false;
    return acc;
  }, {} as Record<LabelPermissionKey, boolean>);

const allTrue = (): Record<LabelPermissionKey, boolean> =>
  ALL_LABEL_PERMISSIONS.reduce((acc, k) => {
    acc[k] = true;
    return acc;
  }, {} as Record<LabelPermissionKey, boolean>);

export const DEFAULT_LABEL_ROLE_PERMISSIONS: Record<LabelTeamRole, Record<LabelPermissionKey, boolean>> = {
  OWNER: allTrue(),
  MANAGER: {
    ...allTrue(),
    'roles:manage': false,
    'payouts:manage': false
  },
  CATALOGUE_MANAGER: {
    ...allFalse(),
    'artists:read': true,
    'catalogue:read': true,
    'catalogue:bulk': true,
    'analytics:read': true,
    'rights:read': true,
    'agreements:read': true,
    'transfers:read': true,
    'transfers:create': true,
    'audit:read': true
  },
  FINANCE_MANAGER: {
    ...allFalse(),
    'artists:read': true,
    'catalogue:read': true,
    'royalties:read': true,
    'royalties:manage': true,
    'payouts:manage': true,
    'analytics:read': true,
    'agreements:read': true,
    'audit:read': true
  },
  VIEWER: {
    ...allFalse(),
    'artists:read': true,
    'catalogue:read': true,
    'royalties:read': true,
    'team:read': true,
    'analytics:read': true,
    'rights:read': true,
    'agreements:read': true,
    'transfers:read': true,
    'audit:read': true
  }
};

export function normalizeLabelRole(raw: unknown): Exclude<LabelTeamRole, 'OWNER'> | null {
  const norm = String(raw || '').trim().toUpperCase().replace(/\s+/g, '_');
  if (CONFIGURABLE_LABEL_ROLES.includes(norm as Exclude<LabelTeamRole, 'OWNER'>)) {
    return norm as Exclude<LabelTeamRole, 'OWNER'>;
  }
  return null;
}

export function resolveEffectivePermissions(
  role: LabelTeamRole,
  roleOverrides?: Partial<Record<LabelPermissionKey, boolean>> | null,
  memberOverrides?: Partial<Record<LabelPermissionKey, boolean>> | null
): Record<LabelPermissionKey, boolean> {
  if (role === 'OWNER') return allTrue();
  const base = { ...DEFAULT_LABEL_ROLE_PERMISSIONS[role] };
  if (roleOverrides) {
    for (const key of ALL_LABEL_PERMISSIONS) {
      if (typeof roleOverrides[key] === 'boolean') base[key] = roleOverrides[key] as boolean;
    }
  }
  if (memberOverrides) {
    for (const key of ALL_LABEL_PERMISSIONS) {
      if (typeof memberOverrides[key] === 'boolean') base[key] = memberOverrides[key] as boolean;
    }
  }
  // Security invariant: only OWNER can edit role permission matrix
  base['roles:manage'] = false;
  return base;
}

export function clampSharePct(raw: unknown, fallback = 20): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n * 100) / 100));
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  if (safe.includes(',') || safe.includes('"')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
