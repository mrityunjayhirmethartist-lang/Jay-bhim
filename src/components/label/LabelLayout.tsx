import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { BrandLogo } from '../common/BrandLogo';
import { AgreementApprovalPopup } from '../dashboard/AgreementApprovalPopup';
import { LabelProvider, useLabelContext } from './LabelContext';
import { LABEL_NAV_GROUPS, LABEL_OVERVIEW_ITEM, findLabelBreadcrumbs, isLabelItemActive } from './labelNavConfig';
import {
  deriveArtistAccessState,
  isApprovalPendingRouteState,
  isArtistApproved,
  isLabelAccount,
  isPrivilegedUser
} from '../../utils/artistAccess';
import { ChevronDown, ChevronLeft, ChevronRight, Home, LayoutDashboard, Lock, LogOut, Menu, Moon, ShieldAlert, Sun, User as UserIcon, X } from 'lucide-react';

interface LabelLayoutProps { children: React.ReactNode; title?: string; }

const LabelLayoutInner: React.FC<LabelLayoutProps> = ({ children, title }) => {
  const { path, navigate } = useRouter();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { labelName, role, loading, accessDenied, error, can } = useLabelContext();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const g of LABEL_NAV_GROUPS) if (g.items.some((item) => isLabelItemActive(path, item))) initial[g.id] = true;
    if (Object.keys(initial).length === 0) initial['artist-management'] = true;
    return initial;
  });

  useEffect(() => {
    for (const g of LABEL_NAV_GROUPS) {
      if (g.items.some((item) => isLabelItemActive(path, item))) {
        setOpenGroups((prev) => (prev[g.id] ? prev : { ...prev, [g.id]: true }));
        break;
      }
    }
  }, [path]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileDrawerOpen(false); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  const privileged = isPrivilegedUser(user);
  const labelUser = isLabelAccount(user);
  const approved = isArtistApproved(user) || privileged || !labelUser;
  const accessState = deriveArtistAccessState(user);
  const unlockedPaths = new Set(['/label/profile', '/label/approval-pending', '/label/support']);

  const handleNav = (href: string) => {
    if (!approved && !unlockedPaths.has(href)) {
      navigate(isApprovalPendingRouteState(accessState) ? '/label/approval-pending' : '/label/profile');
      setMobileDrawerOpen(false);
      return;
    }
    navigate(href);
    setMobileDrawerOpen(false);
  };
  const handleLogout = async () => { await logout(); navigate('/login'); };

  const crumbs = findLabelBreadcrumbs(path, title);
  const OverviewIcon = LABEL_OVERVIEW_ITEM.icon;
  const overviewActive = isLabelItemActive(path, LABEL_OVERVIEW_ITEM);

  const renderNavContent = (isMobile: boolean) => (
    <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
      <button
        onClick={() => handleNav(LABEL_OVERVIEW_ITEM.href)}
        title={!isMobile && collapsed ? LABEL_OVERVIEW_ITEM.label : undefined}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${overviewActive ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30 font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-800/60'} ${!isMobile && collapsed ? 'justify-center' : ''}`}
      >
        <OverviewIcon className="w-4 h-4 shrink-0" />
        {(isMobile || !collapsed) && <span className="truncate">{LABEL_OVERVIEW_ITEM.label}</span>}
      </button>

      {LABEL_NAV_GROUPS.map((group) => {
        const GroupIcon = group.icon;
        const isOpen = Boolean(openGroups[group.id]);
        const groupActive = group.items.some((it) => isLabelItemActive(path, it));
        if (!isMobile && collapsed) {
          return (
            <button
              key={group.id}
              onClick={() => { setCollapsed(false); setOpenGroups((prev) => ({ ...prev, [group.id]: true })); }}
              title={group.label}
              className={`w-full flex items-center justify-center p-2 rounded-lg text-xs transition-colors ${groupActive ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'}`}
            >
              <GroupIcon className="w-4 h-4" />
            </button>
          );
        }
        return (
          <div key={group.id} className="pt-1">
            <button
              type="button"
              onClick={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[11px] font-mono uppercase tracking-wider transition-colors ${groupActive ? 'text-blue-300 bg-slate-900/70' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <GroupIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate text-left">{group.label}</span>
              </span>
              <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
              <div className="mt-1 ml-2.5 pl-2.5 border-l border-slate-800/90 space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isLabelItemActive(path, item);
                  const permitted = approved && can(item.permission);
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => handleNav(item.href)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors text-left ${active ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30 font-semibold' : permitted ? 'text-slate-300 hover:text-white hover:bg-slate-800/60' : 'text-slate-500 hover:bg-slate-900/40'}`}
                    >
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`} />
                      <span className="truncate flex-1">{item.label}</span>
                      {!permitted && <Lock className="w-3 h-3 text-slate-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans dashboard-root transition-colors duration-200">
      <AgreementApprovalPopup />
      <header className="sticky top-0 z-30 h-16 bg-[#090e1a]/95 backdrop-blur-md border-b border-slate-800/90 flex items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={() => setMobileDrawerOpen(true)} className="md:hidden p-2 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800" aria-label="Open label sidebar menu">
            <Menu className="w-5 h-5" />
          </button>
          <button onClick={() => navigate('/label')} className="flex items-center gap-2.5 text-left shrink-0">
            <BrandLogo size="sm" />
          </button>
          <div className="hidden lg:flex items-center gap-2 ml-3 pl-3 border-l border-slate-800 text-xs text-slate-400 min-w-0">
            <button onClick={() => navigate('/label')} className="hover:text-slate-200 shrink-0">Label Portal</button>
            {crumbs.group && (<><span>/</span><span className="truncate">{crumbs.group}</span></>)}
            <span>/</span>
            <span className="text-white font-medium truncate">{crumbs.page}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {role && (
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-950/60 border border-blue-800/70 text-[10px] font-mono font-semibold text-blue-300 uppercase">
              {role.replace(/_/g, ' ')}
            </span>
          )}
          {privileged && (
            <button onClick={() => navigate('/dashboard')} className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-300 hover:text-white bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-lg">
              <LayoutDashboard className="w-3.5 h-3.5 text-emerald-400" />
              <span>Artist Portal</span>
            </button>
          )}
          <button onClick={() => navigate('/')} className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-300 hover:text-white bg-slate-900 border border-slate-800 rounded-lg">
            <Home className="w-3.5 h-3.5 text-blue-400" />
            <span>Site</span>
          </button>
          <button type="button" onClick={toggleTheme} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white bg-slate-900 border border-slate-800 rounded-lg" aria-label="Toggle Theme">
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-blue-400" />}
          </button>
          {String(user?.role || '').toUpperCase() === 'SUPER_ADMIN' && (
            <button onClick={() => navigate('/super-admin')} className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-800/80 rounded-lg">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Super Admin</span>
            </button>
          )}
          <div className="relative" ref={userMenuRef}>
            <button onClick={() => setUserMenuOpen((v) => !v)} className="flex items-center gap-2 p-1.5 pl-2.5 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-slate-700">
              <div className="w-7 h-7 rounded-full bg-blue-600/30 text-blue-300 flex items-center justify-center text-xs font-bold font-mono">{(user?.fullName || 'L').slice(0, 1)}</div>
              <span className="hidden sm:block text-xs font-semibold text-white max-w-[120px] truncate">{labelName || user?.fullName || 'Label'}</span>
            </button>
            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-[#0b1120] border border-slate-800 rounded-xl shadow-2xl p-2 z-50">
                <div className="px-3 py-2 border-b border-slate-800">
                  <div className="text-xs font-semibold text-white truncate">{user?.fullName}</div>
                  <div className="text-[11px] text-slate-400 font-mono truncate">{user?.email}</div>
                </div>
                <div className="py-1">
                  <button onClick={() => { handleNav('/label/profile'); setUserMenuOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg text-left"><UserIcon className="w-4 h-4 text-blue-400" /><span>Profile</span></button>
                  {privileged && (
                    <button onClick={() => { handleNav('/dashboard'); setUserMenuOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg text-left"><LayoutDashboard className="w-4 h-4 text-emerald-400" /><span>Switch to Artist Portal</span></button>
                  )}
                </div>
                <div className="pt-1 border-t border-slate-800">
                  <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-400 hover:bg-rose-950/30 rounded-lg text-left"><LogOut className="w-4 h-4" /><span>Log Out</span></button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {!accessDenied && (
          <aside className={`hidden md:flex flex-col bg-[#080d1a] border-r border-slate-800/90 transition-all duration-200 shrink-0 ${collapsed ? 'w-16' : 'w-68'}`}>
            <div className="px-3 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2">
              {!collapsed && (
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-blue-400">Label Workspace</div>
                  <div className="text-xs font-semibold text-white truncate">{labelName}</div>
                </div>
              )}
              <button onClick={() => setCollapsed((v) => !v)} className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 shrink-0">
                {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            </div>
            {renderNavContent(false)}
            {!collapsed && <div className="p-3 border-t border-slate-800 text-[11px] text-slate-500 font-mono">Naadferry Label Suite</div>}
          </aside>
        )}

        {mobileDrawerOpen && !accessDenied && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileDrawerOpen(false)} />
            <div className="relative w-76 max-w-[86vw] bg-[#080d1a] border-r border-slate-800 h-full flex flex-col z-10 shadow-2xl">
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <div className="min-w-0">
                  <BrandLogo size="xs" />
                  <div className="text-[11px] text-blue-400 font-mono truncate mt-1">{labelName}</div>
                </div>
                <button onClick={() => setMobileDrawerOpen(false)} className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button>
              </div>
              {renderNavContent(true)}
              <div className="p-3 border-t border-slate-800 space-y-1">
                {privileged && (
                  <button onClick={() => handleNav('/dashboard')} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 rounded-lg"><LayoutDashboard className="w-4 h-4 text-emerald-400" /><span>Artist Portal</span></button>
                )}
                <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-400 hover:bg-rose-950/30 rounded-lg"><LogOut className="w-4 h-4" /><span>Log Out</span></button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 flex flex-col justify-between">
          <div className="max-w-7xl mx-auto w-full">
            {loading ? (
              <div className="p-12 text-center text-xs font-mono text-slate-400">Verifying Label workspace access...</div>
            ) : accessDenied ? (
              <div className="p-8 rounded-2xl bg-[#090e1a] border border-amber-800/70 text-center max-w-xl mx-auto my-10">
                <Lock className="w-8 h-8 text-amber-400 mx-auto mb-3" />
                <h2 className="text-lg font-bold text-white">Label Dashboard Access Denied</h2>
                <p className="text-xs text-slate-300 mt-2">{error || 'This workspace is strictly restricted to Music Label accounts and invited Label Team members.'}</p>
                <button onClick={() => navigate('/dashboard')} className="mt-5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">Go to Artist Dashboard</button>
              </div>
            ) : children}
          </div>
          <footer className="mt-16 pt-6 border-t border-slate-800/80 text-xs text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2">
            <div>© 2026 Naadferry Music Distribution. All Rights Reserved.</div>
            <div className="flex items-center gap-3"><span>Tenant-Isolated Label Workspace</span><span>·</span><span>Role-Based Access Control</span></div>
          </footer>
        </main>
      </div>
    </div>
  );
};

export const LabelLayout: React.FC<LabelLayoutProps> = (props) => (
  <LabelProvider><LabelLayoutInner {...props} /></LabelProvider>
);
