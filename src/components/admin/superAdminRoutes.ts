import { ADMIN_NAV_CATEGORIES, type AdminTab } from './adminTypes';

export interface ResolvedSuperAdminRoute {
  tab: AdminTab;
  submenu: string;
  categoryLabel: string;
  submenuLabel: string;
  pageTitle: string;
  canonicalPath: string;
  isOverviewHome: boolean;
  isUnknownSubroute: boolean;
}

export interface SuperAdminRouteEntry {
  path: string;
  tab: AdminTab;
  submenu: string;
  categoryLabel: string;
  submenuLabel: string;
}

const OVERVIEW_SUBMENU_PATHS: Record<string, string> = {
  'dashboard-home': '/super-admin',
  'executive-overview': '/super-admin/executive-overview',
  'user-analytics': '/super-admin/user-analytics',
  'release-analytics': '/super-admin/release-analytics',
  'revenue-analytics': '/super-admin/revenue-analytics',
  'platform-activity': '/super-admin/platform-activity',
  'platform-reports': '/super-admin/platform-reports'
};

const OVERVIEW_PATH_TO_SUBMENU: Record<string, string> = {
  '/super-admin': 'dashboard-home',
  '/super-admin/executive-overview': 'executive-overview',
  '/super-admin/user-analytics': 'user-analytics',
  '/super-admin/release-analytics': 'release-analytics',
  '/super-admin/revenue-analytics': 'revenue-analytics',
  '/super-admin/platform-activity': 'platform-activity',
  '/super-admin/platform-reports': 'platform-reports'
};

export function normalizeSuperAdminPath(pathname: string): string {
  const raw = String(pathname || '/').split('?')[0].split('#')[0].trim() || '/';
  if (raw.length > 1 && raw.endsWith('/')) {
    return raw.slice(0, -1).toLowerCase();
  }
  return raw.toLowerCase();
}

export function getSuperAdminRoute(tab: AdminTab, submenu?: string): string {
  if (tab === 'overview') {
    const key = submenu && OVERVIEW_SUBMENU_PATHS[submenu] ? submenu : 'dashboard-home';
    return OVERVIEW_SUBMENU_PATHS[key];
  }

  const category = ADMIN_NAV_CATEGORIES.find(c => c.id === tab);
  if (!category) return '/super-admin';

  const validSubmenu =
    submenu && category.submenus.some(s => s.id === submenu)
      ? submenu
      : category.submenus[0].id;

  return `/super-admin/${tab}/${validSubmenu}`;
}

export const ALL_SUPER_ADMIN_ROUTES: SuperAdminRouteEntry[] = ADMIN_NAV_CATEGORIES.flatMap(cat =>
  cat.submenus.map(sub => ({
    path: getSuperAdminRoute(cat.id, sub.id),
    tab: cat.id,
    submenu: sub.id,
    categoryLabel: cat.label,
    submenuLabel: sub.label
  }))
);

export function resolveSuperAdminRoute(pathname: string): ResolvedSuperAdminRoute {
  const clean = normalizeSuperAdminPath(pathname);

  // Exact top-level overview & dedicated analytics/activity routes
  const overviewSub = OVERVIEW_PATH_TO_SUBMENU[clean];
  if (overviewSub) {
    const cat = ADMIN_NAV_CATEGORIES.find(c => c.id === 'overview')!;
    const sub = cat.submenus.find(s => s.id === overviewSub)!;
    const isHome = overviewSub === 'dashboard-home';
    return {
      tab: 'overview',
      submenu: sub.id,
      categoryLabel: cat.label,
      submenuLabel: sub.label,
      pageTitle: isHome
        ? 'Overview / Dashboard · Super Admin | Naadferry Music Distribution'
        : `${sub.label} · Super Admin | Naadferry Music Distribution`,
      canonicalPath: OVERVIEW_SUBMENU_PATHS[sub.id],
      isOverviewHome: isHome,
      isUnknownSubroute: false
    };
  }

  // Handle /super-admin/overview or /super-admin/overview/<submenu> aliases cleanly
  if (clean === '/super-admin/overview' || clean.startsWith('/super-admin/overview/')) {
    const maybeSub = clean.replace(/^\/super-admin\/overview\/?/, '');
    const cat = ADMIN_NAV_CATEGORIES.find(c => c.id === 'overview')!;
    const matchedSub = cat.submenus.find(s => s.id === maybeSub) || cat.submenus[0];
    return {
      tab: 'overview',
      submenu: matchedSub.id,
      categoryLabel: cat.label,
      submenuLabel: matchedSub.label,
      pageTitle:
        matchedSub.id === 'dashboard-home'
          ? 'Overview / Dashboard · Super Admin | Naadferry Music Distribution'
          : `${matchedSub.label} · Super Admin | Naadferry Music Distribution`,
      canonicalPath: getSuperAdminRoute('overview', matchedSub.id),
      isOverviewHome: matchedSub.id === 'dashboard-home',
      isUnknownSubroute: Boolean(maybeSub && !cat.submenus.some(s => s.id === maybeSub))
    };
  }

  const parts = clean.replace(/^\/super-admin\/?/, '').split('/').filter(Boolean);
  const tabSlug = parts[0] as AdminTab | undefined;
  const subSlug = parts[1];

  const category = tabSlug ? ADMIN_NAV_CATEGORIES.find(c => c.id === tabSlug) : undefined;
  if (category) {
    const matchedSub =
      (subSlug ? category.submenus.find(s => s.id === subSlug) : undefined) || category.submenus[0];
    const isUnknownSub = Boolean(subSlug && !category.submenus.some(s => s.id === subSlug));
    return {
      tab: category.id,
      submenu: matchedSub.id,
      categoryLabel: category.label,
      submenuLabel: matchedSub.label,
      pageTitle: `${matchedSub.label} · ${category.shortLabel} · Super Admin | Naadferry Music Distribution`,
      canonicalPath: getSuperAdminRoute(category.id, matchedSub.id),
      isOverviewHome: false,
      isUnknownSubroute: isUnknownSub
    };
  }

  // Fallback for unknown /super-admin/* subpath -> Dashboard Home
  const homeCat = ADMIN_NAV_CATEGORIES[0];
  return {
    tab: 'overview',
    submenu: 'dashboard-home',
    categoryLabel: homeCat.label,
    submenuLabel: homeCat.submenus[0].label,
    pageTitle: 'Overview / Dashboard · Super Admin | Naadferry Music Distribution',
    canonicalPath: '/super-admin',
    isOverviewHome: true,
    isUnknownSubroute: clean !== '/super-admin'
  };
}
