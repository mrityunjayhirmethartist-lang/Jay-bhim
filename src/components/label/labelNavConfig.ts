import type { ComponentType } from 'react';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Mail,
  IdCard,
  Disc3,
  FolderKanban,
  UploadCloud,
  SlidersHorizontal,
  Wallet,
  PieChart,
  FileSpreadsheet,
  Receipt,
  ShieldCheck,
  UserCheck,
  KeyRound,
  BarChart3,
  TrendingUp,
  LineChart,
  Landmark,
  Scale,
  FileSignature,
  BadgeCheck,
  ArrowLeftRight,
  History,
  Activity,
  GitCompare,
  Tag,
  User,
  FileBarChart,
  CreditCard,
  Youtube,
  Share2,
  FileText,
  LifeBuoy,
  FileEdit,
  MoreHorizontal
} from 'lucide-react';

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

export interface LabelNavItem {
  label: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  permission?: LabelPermissionKey;
  matchPrefix?: boolean;
}

export interface LabelNavGroup {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  items: LabelNavItem[];
}

export const LABEL_OVERVIEW_ITEM: LabelNavItem = {
  label: 'Label Overview',
  href: '/label',
  icon: LayoutDashboard
};

export const LABEL_NAV_GROUPS: LabelNavGroup[] = [
  {
    id: 'artist-management',
    label: 'Artist Management',
    icon: Users,
    items: [
      { label: 'Artist Roster', href: '/label/artists/roster', icon: Users, permission: 'artists:read' },
      { label: 'Add / Invite Artist', href: '/label/artists/invite', icon: UserPlus, permission: 'artists:invite' },
      { label: 'Artist Invitations', href: '/label/artists/invitations', icon: Mail, permission: 'artists:read' },
      { label: 'Artist Details', href: '/label/artists/details', icon: IdCard, permission: 'artists:read', matchPrefix: true }
    ]
  },
  {
    id: 'catalogue-management',
    label: 'Catalogue Management',
    icon: Disc3,
    items: [
      { label: 'Label Catalogue', href: '/label/catalogue', icon: Disc3, permission: 'catalogue:read' },
      { label: 'Artist-wise Catalogue', href: '/label/catalogue/by-artist', icon: FolderKanban, permission: 'catalogue:read' },
      { label: 'Bulk Release Upload', href: '/label/catalogue/bulk-upload', icon: UploadCloud, permission: 'catalogue:bulk' },
      { label: 'Bulk Metadata Management', href: '/label/catalogue/bulk-metadata', icon: SlidersHorizontal, permission: 'catalogue:bulk' }
    ]
  },
  {
    id: 'royalty-revenue',
    label: 'Royalty & Revenue',
    icon: Wallet,
    items: [
      { label: 'Artist-wise Royalties', href: '/label/royalties/by-artist', icon: Wallet, permission: 'royalties:read' },
      { label: 'Revenue Distribution', href: '/label/royalties/distribution', icon: PieChart, permission: 'royalties:read' },
      { label: 'Royalty Reports', href: '/label/royalties/reports', icon: FileSpreadsheet, permission: 'royalties:read' },
      { label: 'Payout Records', href: '/label/royalties/payouts', icon: Receipt, permission: 'royalties:read' }
    ]
  },
  {
    id: 'team-management',
    label: 'Team Management',
    icon: ShieldCheck,
    items: [
      { label: 'Team Members', href: '/label/team/members', icon: UserCheck, permission: 'team:read' },
      { label: 'Invite Team Member', href: '/label/team/invite', icon: UserPlus, permission: 'team:manage' },
      { label: 'Roles & Permissions', href: '/label/team/roles', icon: KeyRound, permission: 'team:read' }
    ]
  },
  {
    id: 'reports-analytics',
    label: 'Reports & Analytics',
    icon: BarChart3,
    items: [
      { label: 'Label Performance', href: '/label/analytics/label', icon: BarChart3, permission: 'analytics:read' },
      { label: 'Artist Performance', href: '/label/analytics/artists', icon: TrendingUp, permission: 'analytics:read' },
      { label: 'Release Performance', href: '/label/analytics/releases', icon: LineChart, permission: 'analytics:read' },
      { label: 'Financial Reports', href: '/label/analytics/financial', icon: Landmark, permission: 'analytics:read' }
    ]
  },
  {
    id: 'rights-agreements',
    label: 'Rights & Agreements',
    icon: Scale,
    items: [
      { label: 'Rights Management', href: '/label/rights/management', icon: Scale, permission: 'rights:read' },
      { label: 'Artist Agreements', href: '/label/rights/agreements', icon: FileSignature, permission: 'agreements:read' },
      { label: 'Rights Authorization', href: '/label/rights/authorizations', icon: BadgeCheck, permission: 'rights:read' }
    ]
  },
  {
    id: 'requests-transfers',
    label: 'Requests & Transfers',
    icon: ArrowLeftRight,
    items: [
      { label: 'Catalogue Transfer Requests', href: '/label/requests/transfer', icon: ArrowLeftRight, permission: 'transfers:read' },
      { label: 'Request History', href: '/label/requests/history', icon: History, permission: 'transfers:read' }
    ]
  },
  {
    id: 'activity-audit',
    label: 'Activity & Audit',
    icon: Activity,
    items: [
      { label: 'Activity Log', href: '/label/audit/activity', icon: Activity, permission: 'audit:read' },
      { label: 'Change History', href: '/label/audit/changes', icon: GitCompare, permission: 'audit:read' }
    ]
  },
  {
    id: 'core-portal',
    label: 'Artist Portal Tools',
    icon: Tag,
    items: [
      { label: 'Releases', href: '/label/releases', icon: Disc3, matchPrefix: true },
      { label: 'My Labels', href: '/label/labels', icon: Tag },
      { label: 'Profile', href: '/label/profile', icon: User },
      { label: 'Reports', href: '/label/reports', icon: FileBarChart },
      { label: 'Financial', href: '/label/financial', icon: Wallet },
      { label: 'Subscription Plan', href: '/label/subscription', icon: CreditCard },
      { label: 'Wallet Transactions', href: '/label/wallet-transactions', icon: Receipt },
      { label: 'YouTube', href: '/label/youtube', icon: Youtube },
      { label: 'Smart Links', href: '/label/smart-links', icon: Share2 },
      { label: 'Documents & Resources', href: '/label/documents', icon: FileText },
      { label: 'Support', href: '/label/support', icon: LifeBuoy },
      { label: 'Other Requests', href: '/label/other-requests', icon: FileEdit },
      { label: 'Others', href: '/label/others', icon: MoreHorizontal }
    ]
  }
];

export function isLabelItemActive(currentPath: string, item: LabelNavItem): boolean {
  const clean = currentPath.split('?')[0].replace(/\/+$/, '') || '/label';
  const target = item.href.replace(/\/+$/, '');
  if (target === '/label') return clean === '/label' || clean === '/label/dashboard';
  if (clean === target) return true;
  if (item.matchPrefix && clean.startsWith(`${target}/`)) return true;
  if (target === '/label/artists/details' && clean.startsWith('/label/artists/')) {
    const seg = clean.replace('/label/artists/', '').split('/')[0];
    if (seg && seg !== 'roster' && seg !== 'invite' && seg !== 'invitations') return true;
  }
  return false;
}

export function findLabelBreadcrumbs(currentPath: string, fallbackTitle?: string): { group?: string; page: string } {
  const clean = currentPath.split('?')[0].replace(/\/+$/, '') || '/label';
  if (clean === '/label' || clean === '/label/dashboard') return { page: fallbackTitle || 'Label Overview' };
  for (const group of LABEL_NAV_GROUPS) {
    for (const item of group.items) {
      if (isLabelItemActive(clean, item)) return { group: group.label, page: fallbackTitle || item.label };
    }
  }
  return { page: fallbackTitle || 'Label Dashboard' };
}
