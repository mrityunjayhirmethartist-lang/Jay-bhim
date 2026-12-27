import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Search,
  RotateCcw,
  FileText,
  Sparkles,
  Disc3,
  Eye,
  Pencil,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { apiUrl } from '../utils/api';
import { formatCurrencyAmount } from '../data/pricingData';
import { SuperAdminAiReviewCenter, SuperAdminAiSettings } from '../components/admin/SuperAdminAiCenter';
import { RightAdminSidebar } from '../components/admin/RightAdminSidebar';
import { AdminTopNav } from '../components/admin/AdminTopNav';
import { DataIntegrityBanner } from '../components/admin/DataIntegrityBanner';
import { AiExecutiveAssistant } from '../components/admin/AiExecutiveAssistant';
import {
  DistributionManagementPanel,
  SubscriptionManagementPanel,
  WebsiteManagementPanel,
  SecurityPermissionsPanel,
  SystemHealthPanel
} from '../components/admin/EnterpriseModules';
import {
  OwnerApprovalModal,
  PlatformIntelligencePanel,
  ExecutiveReportsPanel,
  ExecutiveSessionModal
} from '../components/admin/CommandCenterViews';
import {
  ArtistOnboardingPanel,
  FinancialGovernancePanel
} from '../components/admin/OnboardingFinancePanels';
import {
  type AdminTab,
  type DataIntegrityMeta,
  type OwnerApprovalProposalInput,
  type ExecutiveSessionInfo
} from '../components/admin/adminTypes';
import {
  getSuperAdminRoute,
  normalizeSuperAdminPath,
  resolveSuperAdminRoute
} from '../components/admin/superAdminRoutes';
import { computeRevenueAnalytics } from '../components/admin/superAdminAnalytics';
import { OverviewDashboardPage } from './super-admin/OverviewDashboardPage';
import { ExecutiveOverviewPage } from './super-admin/ExecutiveOverviewPage';
import { UserGrowthAnalyticsPage } from './super-admin/UserGrowthAnalyticsPage';
import { ReleaseAnalyticsPage } from './super-admin/ReleaseAnalyticsPage';
import { RevenueAnalyticsPage } from './super-admin/RevenueAnalyticsPage';
import { PlatformActivityPage } from './super-admin/PlatformActivityPage';
import { OtpEmailPreviewModal } from '../components/admin/OtpEmailPreviewModal';
import { AiAutomationDashboard } from '../components/admin/AiAutomationDashboard';
import { SuperAdminSettingsHub } from '../components/admin/SuperAdminSettingsHub';
import { SuperAdminDocumentsManager } from '../components/admin/SuperAdminDocumentsManager';
import { SuperAdminAgreementsManager } from '../components/admin/SuperAdminAgreementsManager';
import { SuperAdminArchiveManager } from '../components/admin/SuperAdminArchiveManager';
import { CompanyContactsDirectory } from '../components/common/CompanyContactsDirectory';

const PAGE_SIZE = 15;

export const SuperAdminDashboardPage: React.FC = () => {
  const { user, token, logout } = useAuth();
  const { path, navigate } = useRouter();

  // Route-driven navigation state (every sidebar category & submenu resolves to a dedicated URL)
  const resolvedRoute = useMemo(() => resolveSuperAdminRoute(path), [path]);
  const activeTab: AdminTab = resolvedRoute.tab;
  const activeSubmenu: string = resolvedRoute.submenu;
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Canonicalize legacy or malformed /super-admin/* paths
  useEffect(() => {
    const clean = normalizeSuperAdminPath(path);
    if (clean.startsWith('/super-admin') && clean !== resolvedRoute.canonicalPath) {
      navigate(resolvedRoute.canonicalPath, { replace: true });
    }
  }, [path, resolvedRoute.canonicalPath, navigate]);

  // Global integrity & toast state
  const [loading, setLoading] = useState(false);
  const [includeTest, setIncludeTest] = useState(false);
  const [integrity, setIntegrity] = useState<DataIntegrityMeta | null>(null);
  const [dataUnavailable, setDataUnavailable] = useState(false);
  const [dataErrorMsg, setDataErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Command Center 2.0: Session, Intelligence, Approvals
  const [sessionInfo, setSessionInfo] = useState<ExecutiveSessionInfo | null>(null);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [intelligence, setIntelligence] = useState<any | null>(null);
  const [intelLoading, setIntelLoading] = useState(false);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [pendingProposal, setPendingProposal] = useState<OwnerApprovalProposalInput | null>(null);
  const [executingApproval, setExecutingApproval] = useState(false);
  const [otpPreviewOpen, setOtpPreviewOpen] = useState(false);

  // Overview & dedicated analytics state
  const [kpis, setKpis] = useState<Record<string, any> | null>(null);
  const [artistProfileCounts, setArtistProfileCounts] = useState<Record<string, any> | null>(null);
  const [distributionData, setDistributionData] = useState<any | null>(null);
  const [financialGovernanceData, setFinancialGovernanceData] = useState<Record<string, any> | null>(null);

  // Users & KYC state
  const [usersList, setUsersList] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [userDateFrom, setUserDateFrom] = useState('');
  const [userDateTo, setUserDateTo] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [inspectedUser, setInspectedUser] = useState<any | null>(null);

  const [kycRecords, setKycRecords] = useState<any[]>([]);
  const [kycStatusFilter, setKycStatusFilter] = useState('all');
  const [inspectedKyc, setInspectedKyc] = useState<any | null>(null);
  const [kycDocPreviews, setKycDocPreviews] = useState<Record<string, string>>({});

  // Releases state
  const [releasesList, setReleasesList] = useState<any[]>([]);
  const [takedownsList, setTakedownsList] = useState<any[]>([]);
  const [releaseSearch, setReleaseSearch] = useState('');
  const [releaseStatusFilter, setReleaseStatusFilter] = useState('all');
  const [releasePage, setReleasePage] = useState(1);
  const [inspectedRelease, setInspectedRelease] = useState<any | null>(null);
  const [editingMetadata, setEditingMetadata] = useState(false);
  const [metadataForm, setMetadataForm] = useState({
    title: '',
    artist: '',
    upc: '',
    primaryGenre: '',
    language: '',
    releaseDate: '',
    territories: '',
    label: ''
  });

  // Finance & Subscriptions state
  const [orders, setOrders] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [paymentSummary, setPaymentSummary] = useState<any | null>(null);
  const [paymentDateFrom, setPaymentDateFrom] = useState('');
  const [paymentDateTo, setPaymentDateTo] = useState('');
  const [paymentRegionFilter, setPaymentRegionFilter] = useState<'ALL' | 'INDIA' | 'INTERNATIONAL'>('ALL');
  const [paymentGatewayFilter, setPaymentGatewayFilter] = useState<'ALL' | 'RAZORPAY' | 'PAYPAL'>('ALL');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'all' | 'paid' | 'pending' | 'failed' | 'refunded' | 'disputed'>('all');
  const [paymentPage, setPaymentPage] = useState(1);
  const [invoiceModal, setInvoiceModal] = useState<any | null>(null);

  // Support state
  const [supportData, setSupportData] = useState<{ tickets: any[]; contacts: any[]; feedbacks: any[] }>({
    tickets: [],
    contacts: [],
    feedbacks: []
  });
  const [replyModal, setReplyModal] = useState<{
    id: string;
    sourceType: 'ticket' | 'contact' | 'feedback';
    title: string;
    userEmail?: string;
    category?: string;
    body?: string;
    priority?: string;
    assignedTo?: string;
  } | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState<'Open' | 'Pending' | 'Resolved'>('Resolved');
  const [replyPriority, setReplyPriority] = useState<'Low' | 'Medium' | 'High' | 'Urgent'>('Medium');
  const [replyAssignedTo, setReplyAssignedTo] = useState('');
  const [draftingAiReply, setDraftingAiReply] = useState(false);

  // Security / Audit logs state
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditSearch, setAuditSearch] = useState('');

  // Settings & Website state
  const [settings, setSettings] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [emailConfig, setEmailConfig] = useState<any>(null);
  const [gatewayConfig, setGatewayConfig] = useState<any>(null);
  const [emailTestResult, setEmailTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingEmail, setTestingEmail] = useState(false);

  // AI Control sub-tab view switcher
  const aiCenterMode = useMemo(() => {
    if (['ai-provider-settings', 'ai-usage-costs', 'ai-permissions'].includes(activeSubmenu)) {
      return 'settings' as const;
    }
    return 'review' as const;
  }, [activeSubmenu]);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const authFetch = useCallback(
    async (endpoint: string, init?: RequestInit) => {
      const res = await fetch(apiUrl(endpoint), {
        ...init,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token && token !== 'cookie-session' ? { Authorization: `Bearer ${token}` } : {}),
          ...(init?.headers || {})
        }
      });
      if (res.status === 401) {
        logout();
        navigate('/login');
        throw new Error('Session expired. Please sign in again.');
      }
      if (res.status === 403) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Access denied.');
      }
      return res;
    },
    [token, logout, navigate]
  );

  // Load Session + Approvals + Intelligence
  const loadCommandCenterMeta = useCallback(async () => {
    if (!token) return;
    setIntelLoading(true);
    try {
      const [sessRes, appRes, intRes] = await Promise.all([
        authFetch('/api/super-admin/session'),
        authFetch('/api/super-admin/approvals'),
        authFetch(`/api/super-admin/intelligence?includeTest=${includeTest}`)
      ]);
      if (sessRes.ok) {
        const s = await sessRes.json();
        setSessionInfo(s.session || null);
      }
      if (appRes.ok) {
        const a = await appRes.json();
        setApprovals(a.approvals || []);
      }
      const iData = await intRes.json().catch(() => ({}));
      if (iData.intelligence) setIntelligence(iData.intelligence);
      if (iData.integrity) setIntegrity(iData.integrity);
      if (!intRes.ok || iData.dataUnavailable) {
        setDataUnavailable(true);
        setDataErrorMsg(iData.error || 'Database unavailable.');
      }
    } catch {
      // Handled per primary view
    } finally {
      setIntelLoading(false);
    }
  }, [token, includeTest, authFetch]);

  const loadTabData = useCallback(
    async (tab: AdminTab, sub = activeSubmenu) => {
      if (!token) return;
      setLoading(true);
      try {
        if (tab === 'overview') {
          if (sub === 'dashboard-home' || sub === 'executive-overview') {
            const [ovRes, payRes] = await Promise.all([
              authFetch(`/api/super-admin/overview?includeTest=${includeTest}&range=30d`),
              authFetch(`/api/super-admin/payments?includeTest=${includeTest}`)
            ]);
            const ovData = await ovRes.json();
            const payData = await payRes.json().catch(() => ({}));
            if (ovData._integrity) setIntegrity(ovData._integrity);
            if (!ovRes.ok || ovData.dataUnavailable) {
              setDataUnavailable(true);
              setDataErrorMsg(ovData.error || 'Database unavailable for overview analytics.');
              setKpis(null);
              return;
            }
            setDataUnavailable(false);
            setDataErrorMsg(null);
            setKpis(ovData.kpis || {});
            if (payRes.ok && !payData.dataUnavailable) {
              setPaymentSummary(payData.summary || {});
              setOrders(payData.orders || []);
              setSubscriptions(payData.subscriptions || []);
            }
          } else if (sub === 'user-analytics') {
            const [ovRes, uRes, apRes] = await Promise.all([
              authFetch(`/api/super-admin/overview?includeTest=${includeTest}&range=30d`),
              authFetch(`/api/super-admin/users?includeTest=${includeTest}`),
              authFetch(`/api/super-admin/artist-profiles?includeTest=${includeTest}`)
            ]);
            const ovData = await ovRes.json().catch(() => ({}));
            const uData = await uRes.json();
            const apData = await apRes.json().catch(() => ({}));
            if (uData._integrity) setIntegrity(uData._integrity);
            if (!uRes.ok || uData.dataUnavailable) {
              setDataUnavailable(true);
              setDataErrorMsg(uData.error || 'Failed to load user analytics.');
              return;
            }
            setDataUnavailable(false);
            setDataErrorMsg(null);
            if (ovRes.ok && ovData.kpis) setKpis(ovData.kpis);
            setUsersList(uData.users || []);
            setArtistProfileCounts(apData.counts || null);
          } else if (sub === 'release-analytics') {
            const [ovRes, relRes, distRes] = await Promise.all([
              authFetch(`/api/super-admin/overview?includeTest=${includeTest}&range=30d`),
              authFetch(`/api/super-admin/releases?includeTest=${includeTest}`),
              authFetch(`/api/super-admin/distribution?includeTest=${includeTest}`)
            ]);
            const ovData = await ovRes.json().catch(() => ({}));
            const relData = await relRes.json();
            const distData = await distRes.json().catch(() => null);
            if (relData._integrity) setIntegrity(relData._integrity);
            if (!relRes.ok || relData.dataUnavailable) {
              setDataUnavailable(true);
              setDataErrorMsg(relData.error || 'Failed to load release analytics.');
              return;
            }
            setDataUnavailable(false);
            setDataErrorMsg(null);
            if (ovRes.ok && ovData.kpis) setKpis(ovData.kpis);
            setReleasesList(relData.releases || []);
            if (distRes.ok && distData) setDistributionData(distData);
          } else if (sub === 'revenue-analytics') {
            const [payRes, fgRes] = await Promise.all([
              authFetch(`/api/super-admin/payments?includeTest=${includeTest}`),
              authFetch('/api/super-admin/financial-governance')
            ]);
            const payData = await payRes.json();
            const fgData = await fgRes.json().catch(() => null);
            if (payData._integrity) setIntegrity(payData._integrity);
            if (!payRes.ok || payData.dataUnavailable) {
              setDataUnavailable(true);
              setDataErrorMsg(payData.error || 'Failed to load revenue analytics.');
              return;
            }
            setDataUnavailable(false);
            setDataErrorMsg(null);
            setOrders(payData.orders || []);
            setSubscriptions(payData.subscriptions || []);
            setPaymentSummary(payData.summary || {});
            if (fgRes.ok && fgData) setFinancialGovernanceData(fgData);
          } else if (sub === 'platform-activity') {
            const [audRes, uRes, relRes, payRes] = await Promise.all([
              authFetch('/api/super-admin/audit-logs'),
              authFetch(`/api/super-admin/users?includeTest=${includeTest}`),
              authFetch(`/api/super-admin/releases?includeTest=${includeTest}`),
              authFetch(`/api/super-admin/payments?includeTest=${includeTest}`)
            ]);
            const audData = await audRes.json();
            const uData = await uRes.json().catch(() => ({}));
            const relData = await relRes.json().catch(() => ({}));
            const payData = await payRes.json().catch(() => ({}));
            if (audData._integrity) setIntegrity(audData._integrity);
            if (!audRes.ok || audData.dataUnavailable) {
              setDataUnavailable(true);
              setDataErrorMsg(audData.error || 'Failed to load platform activity.');
              return;
            }
            setDataUnavailable(false);
            setDataErrorMsg(null);
            setAuditLogs(audData.logs || []);
            if (uRes.ok && !uData.dataUnavailable) setUsersList(uData.users || []);
            if (relRes.ok && !relData.dataUnavailable) setReleasesList(relData.releases || []);
            if (payRes.ok && !payData.dataUnavailable) setOrders(payData.orders || []);
          }
        } else if (tab === 'users') {
          const userParams = new URLSearchParams();
          userParams.set('includeTest', String(includeTest));
          if (userSearch) userParams.set('q', userSearch);
          if (userStatusFilter !== 'all') userParams.set('status', userStatusFilter);
          if (userDateFrom) userParams.set('dateFrom', userDateFrom);
          if (userDateTo) userParams.set('dateTo', userDateTo);

          const kycParams = new URLSearchParams();
          kycParams.set('includeTest', String(includeTest));
          if (kycStatusFilter !== 'all') kycParams.set('status', kycStatusFilter);

          const [uRes, kRes] = await Promise.all([
            authFetch(`/api/super-admin/users?${userParams.toString()}`),
            authFetch(`/api/super-admin/kyc?${kycParams.toString()}`)
          ]);
          const uData = await uRes.json();
          const kData = await kRes.json();
          if (uData._integrity) setIntegrity(uData._integrity);
          if (!uRes.ok || uData.dataUnavailable) {
            setDataUnavailable(true);
            setDataErrorMsg(uData.error || 'Failed to load users.');
            return;
          }
          setDataUnavailable(false);
          setUsersList(uData.users || []);
          setKycRecords(kData.records || []);
          setUserPage(1);
        } else if (tab === 'releases') {
          const params = new URLSearchParams();
          params.set('includeTest', String(includeTest));
          if (releaseSearch) params.set('q', releaseSearch);
          if (releaseStatusFilter !== 'all') params.set('status', releaseStatusFilter);
          const res = await authFetch(`/api/super-admin/releases?${params.toString()}`);
          const data = await res.json();
          if (data._integrity) setIntegrity(data._integrity);
          if (!res.ok || data.dataUnavailable) {
            setDataUnavailable(true);
            setDataErrorMsg(data.error || 'Failed to load releases.');
            return;
          }
          setDataUnavailable(false);
          setReleasesList(data.releases || []);
          setTakedownsList(data.takedownRequests || []);
          setReleasePage(1);
        } else if (tab === 'finance' || tab === 'subscriptions') {
          const [payRes, setRes, fgRes] = await Promise.all([
            authFetch(`/api/super-admin/payments?includeTest=${includeTest}`),
            authFetch('/api/super-admin/settings'),
            tab === 'finance' ? authFetch('/api/super-admin/financial-governance') : Promise.resolve(null)
          ]);
          const payData = await payRes.json();
          if (payData._integrity) setIntegrity(payData._integrity);
          if (!payRes.ok || payData.dataUnavailable) {
            setDataUnavailable(true);
            setDataErrorMsg(payData.error || 'Failed to load payment records.');
            setPaymentSummary(null);
            return;
          }
          setDataUnavailable(false);
          setOrders(payData.orders || []);
          setSubscriptions(payData.subscriptions || []);
          setPaymentSummary(payData.summary || {});
          setPaymentPage(1);
          if (setRes.ok) {
            const sData = await setRes.json();
            setPlans(sData.plans || []);
          }
          if (fgRes && fgRes.ok) {
            const fgData = await fgRes.json().catch(() => null);
            if (fgData) setFinancialGovernanceData(fgData);
          }
        } else if (tab === 'support') {
          const res = await authFetch('/api/super-admin/support');
          const data = await res.json();
          if (res.ok) {
            setSupportData({
              tickets: data.tickets || [],
              contacts: data.contacts || [],
              feedbacks: data.feedbacks || []
            });
          }
        } else if (tab === 'security') {
          const params = new URLSearchParams();
          if (auditSearch) params.set('q', auditSearch);
          const res = await authFetch(`/api/super-admin/audit-logs?${params.toString()}`);
          const data = await res.json();
          if (data._integrity) setIntegrity(data._integrity);
          if (!res.ok || data.dataUnavailable) {
            setDataUnavailable(true);
            setDataErrorMsg(data.error || 'Failed to load audit logs.');
            return;
          }
          setDataUnavailable(false);
          setAuditLogs(data.logs || []);
        } else if (tab === 'website' || tab === 'settings') {
          const res = await authFetch('/api/super-admin/settings');
          const data = await res.json();
          if (res.ok) {
            setSettings(data.settings);
            setPlans(data.plans || []);
            setEmailConfig(data.emailConfig || null);
            setGatewayConfig(data.gatewayConfig || null);
          }
        }
      } catch (err: any) {
        setDataUnavailable(true);
        setDataErrorMsg(err.message || 'Network or backend error.');
        showToast('err', err.message || 'Failed to load data.');
      } finally {
        setLoading(false);
      }
    },
    [
      token,
      activeSubmenu,
      includeTest,
      authFetch,
      userSearch,
      userStatusFilter,
      userDateFrom,
      userDateTo,
      kycStatusFilter,
      releaseSearch,
      releaseStatusFilter,
      auditSearch,
      showToast
    ]
  );

  useEffect(() => {
    loadCommandCenterMeta();
  }, [loadCommandCenterMeta]);

  useEffect(() => {
    loadTabData(activeTab, activeSubmenu);
  }, [activeTab, activeSubmenu, loadTabData]);

  // Synchronize submenu route changes to table filters cleanly
  useEffect(() => {
    if (activeTab === 'users') {
      if (activeSubmenu === 'suspended-accounts') setUserStatusFilter('suspended');
      else if (activeSubmenu === 'terminated-accounts') setUserStatusFilter('terminated');
      else setUserStatusFilter('all');

      if (activeSubmenu === 'kyc-pending') setKycStatusFilter('pending');
      else if (activeSubmenu === 'kyc-approved') setKycStatusFilter('approved');
      else if (activeSubmenu === 'kyc-rejected') setKycStatusFilter('rejected');
      else setKycStatusFilter('all');
      setUserPage(1);
    } else if (activeTab === 'releases') {
      if (activeSubmenu === 'pending-releases') setReleaseStatusFilter('pending');
      else if (activeSubmenu === 'approved-releases') setReleaseStatusFilter('approved');
      else if (activeSubmenu === 'rejected-releases') setReleaseStatusFilter('rejected');
      else if (activeSubmenu === 'published-releases') setReleaseStatusFilter('distributed');
      else setReleaseStatusFilter('all');
      setReleasePage(1);
    } else if (activeTab === 'finance') {
      setPaymentStatusFilter('all');
      setPaymentPage(1);
    }
  }, [activeTab, activeSubmenu]);

  // Route-driven sidebar & quick-link navigation
  const handleSelectNavigation = useCallback(
    (tab: AdminTab, submenuId: string) => {
      navigate(getSuperAdminRoute(tab, submenuId));
      setMobileMenuOpen(false);
    },
    [navigate]
  );

  // ======================== 6-STEP OWNER APPROVAL EXECUTION ========================

  const handleConfirmAndExecuteProposal = async (reasonOverride: string) => {
    if (!pendingProposal) return;
    setExecutingApproval(true);
    try {
      const propRes = await authFetch('/api/super-admin/approvals/propose', {
        method: 'POST',
        body: JSON.stringify({
          actionType: pendingProposal.actionType,
          targetType: pendingProposal.targetType,
          targetId: pendingProposal.targetId,
          title: pendingProposal.title,
          explanation: pendingProposal.explanation,
          consequences: pendingProposal.consequences,
          proposedChanges: pendingProposal.proposedChanges,
          payload: {
            ...pendingProposal.payload,
            ...(reasonOverride ? { reason: reasonOverride } : {})
          }
        })
      });
      const propData = await propRes.json();
      if (!propRes.ok) throw new Error(propData.error || 'Failed to register approval proposal.');

      const execRes = await authFetch(`/api/super-admin/approvals/${propData.approval.id}/execute`, {
        method: 'POST',
        body: JSON.stringify({
          ownerConfirmed: true,
          ...(reasonOverride ? { reasonOverride } : {})
        })
      });
      const execData = await execRes.json();
      if (!execRes.ok) throw new Error(execData.error || 'Approval execution failed.');

      showToast('ok', `Owner-approved action completed & logged: ${pendingProposal.title}`);
      setPendingProposal(null);
      setInspectedKyc(null);
      setInspectedRelease(null);
      setEditingMetadata(false);
      await Promise.all([loadTabData(activeTab), loadCommandCenterMeta()]);
    } catch (err: any) {
      showToast('err', err.message);
    } finally {
      setExecutingApproval(false);
    }
  };

  const executeQueuedProposalById = async (proposalId: string) => {
    try {
      const execRes = await authFetch(`/api/super-admin/approvals/${proposalId}/execute`, {
        method: 'POST',
        body: JSON.stringify({ ownerConfirmed: true })
      });
      const data = await execRes.json();
      if (!execRes.ok) throw new Error(data.error || 'Execution failed.');
      showToast('ok', 'Queued proposal approved & executed.');
      await Promise.all([loadTabData(activeTab), loadCommandCenterMeta()]);
    } catch (err: any) {
      showToast('err', err.message);
    }
  };

  const dismissQueuedProposalById = async (proposalId: string) => {
    try {
      const res = await authFetch(`/api/super-admin/approvals/${proposalId}/dismiss`, {
        method: 'POST'
      });
      if (res.ok) {
        showToast('ok', 'Proposal dismissed.');
        loadCommandCenterMeta();
      }
    } catch (err: any) {
      showToast('err', err.message);
    }
  };

  // KYC Document inspector
  const openKycInspector = async (record: any) => {
    setInspectedKyc(record);
    setKycDocPreviews({});
    const k = record.kyc || {};
    const docFields = [
      { key: 'aadhaarFront', fileId: k.aadhaarFrontFileId },
      { key: 'aadhaarBack', fileId: k.aadhaarBackFileId },
      { key: 'panCard', fileId: k.panCardFileId },
      { key: 'profilePhoto', fileId: k.profilePhotoFileId }
    ];
    for (const d of docFields) {
      if (!d.fileId) continue;
      try {
        const res = await fetch(apiUrl(`/api/super-admin/kyc/document/${d.fileId}`), {
          credentials: 'include',
          headers: token && token !== 'cookie-session' ? { Authorization: `Bearer ${token}` } : undefined
        });
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          setKycDocPreviews(prev => ({ ...prev, [d.key]: url }));
        }
      } catch {
        // Ignore individual load failures
      }
    }
  };

  const inspectUserDetail = async (userId: string) => {
    try {
      const res = await authFetch(`/api/super-admin/users/${userId}`);
      const data = await res.json();
      if (res.ok) setInspectedUser(data);
    } catch (err: any) {
      showToast('err', err.message || 'Unable to load user details.');
    }
  };

  const openReleaseInspector = (rel: any) => {
    setInspectedRelease(rel);
    setEditingMetadata(false);
    setMetadataForm({
      title: rel.title || '',
      artist: rel.artist || '',
      upc: rel.upc || '',
      primaryGenre: rel.primaryGenre || '',
      language: rel.language || '',
      releaseDate: rel.releaseDate || '',
      territories: rel.territories || '',
      label: rel.label || ''
    });
  };

  const inspectReleaseById = async (releaseId: string) => {
    const found = releasesList.find(r => r.id === releaseId);
    if (found) {
      openReleaseInspector(found);
      return;
    }
    try {
      const res = await authFetch(`/api/super-admin/releases?includeTest=${includeTest}`);
      const data = await res.json();
      const target = (data.releases || []).find((r: any) => r.id === releaseId);
      if (target) {
        setReleasesList(data.releases || []);
        openReleaseInspector(target);
      } else {
        showToast('err', 'Release record not found.');
      }
    } catch (err: any) {
      showToast('err', err.message || 'Unable to inspect release.');
    }
  };

  const handleAiDraftSupportReply = async () => {
    if (!replyModal) return;
    setDraftingAiReply(true);
    try {
      const res = await authFetch(`/api/super-admin/support/${replyModal.id}/ai-suggest`, {
        method: 'POST',
        body: JSON.stringify({
          subject: replyModal.title,
          userEmail: replyModal.userEmail,
          category: replyModal.category,
          body: replyModal.body
        })
      });
      const data = await res.json();
      if (data.draft) {
        setReplyText(data.draft);
        showToast(
          'ok',
          data.aiStatus === 'CONNECTED'
            ? 'AI draft generated. Review carefully before sending.'
            : 'Generated template draft (Gemini API not configured).'
        );
      }
    } catch (err: any) {
      showToast('err', err.message);
    } finally {
      setDraftingAiReply(false);
    }
  };

  const handleSupportReplyConfirm = async () => {
    if (!replyModal || !replyText.trim()) return;
    try {
      const res = await authFetch(`/api/super-admin/support/${replyModal.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({
          sourceType: replyModal.sourceType,
          status: replyStatus,
          priority: replyPriority,
          assignedTo: replyAssignedTo.trim() || 'Unassigned',
          response: replyText.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send response.');
      showToast('ok', 'Response recorded, priority/assignment saved, and status updated.');
      setReplyModal(null);
      setReplyText('');
      loadTabData('support');
    } catch (err: any) {
      showToast('err', err.message);
    }
  };

  const handleTestEmailRelay = async () => {
    setTestingEmail(true);
    try {
      const res = await authFetch('/api/super-admin/test-smtp', { method: 'POST' });
      const data = await res.json();
      setEmailTestResult({
        ok: Boolean(data.connected),
        message: data.connected
          ? `Relay reachable (${data.method || 'HTTPS POST'}).`
          : data.error || 'Email relay diagnostic failed.'
      });
    } catch (err: any) {
      setEmailTestResult({ ok: false, message: err.message });
    } finally {
      setTestingEmail(false);
    }
  };

  const pendingApprovalsCount = approvals.filter(a => a.status === 'PENDING_OWNER_APPROVAL').length;

  // Derived submenu views
  const isUserKycView = ['kyc-pending', 'kyc-approved', 'kyc-rejected', 'kyc-history'].includes(activeSubmenu);
  const isUserOnboardingView = [
    'artist-onboarding',
    'incomplete-profiles',
    'pending-profile-reviews',
    'agreement-pending',
    'agreement-under-review',
    'agreement-rejected',
    'approved-artists',
    'rejected-profiles'
  ].includes(activeSubmenu);

  const filteredUsers = useMemo(() => {
    if (activeTab !== 'users') return usersList;
    if (activeSubmenu === 'suspended-accounts') {
      return usersList.filter(u => u.accountStatus === 'suspended');
    }
    if (activeSubmenu === 'terminated-accounts') {
      return usersList.filter(u => u.accountStatus === 'terminated');
    }
    return usersList;
  }, [usersList, activeTab, activeSubmenu]);

  const paginatedUsers = filteredUsers.slice((userPage - 1) * PAGE_SIZE, userPage * PAGE_SIZE);
  const paginatedReleases = releasesList.slice((releasePage - 1) * PAGE_SIZE, releasePage * PAGE_SIZE);

  const releaseAuditEntries = useMemo(() => {
    return releasesList
      .filter(
        r =>
          Boolean(r.lastReviewedAt) ||
          Boolean(r.distributedAt) ||
          (Array.isArray(r.metadataHistory) && r.metadataHistory.length > 0)
      )
      .sort((a, b) => {
        const ta = new Date(a.lastReviewedAt || a.distributedAt || a.submittedAt || 0).getTime();
        const tb = new Date(b.lastReviewedAt || b.distributedAt || b.submittedAt || 0).getTime();
        return tb - ta;
      });
  }, [releasesList]);

  const financeOverviewSummary = useMemo(
    () => computeRevenueAnalytics(orders, subscriptions, paymentSummary, financialGovernanceData),
    [orders, subscriptions, paymentSummary, financialGovernanceData]
  );

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      if (activeSubmenu === 'failed-payments' && o.status !== 'failed' && o.status !== 'cancelled') {
        return false;
      }
      if (activeSubmenu === 'refund-requests' && o.status !== 'refunded' && o.status !== 'paid' && o.status !== 'disputed') {
        return false;
      }
      const oRegion = o.region || (o.currency === 'USD' || o.gateway === 'PAYPAL' ? 'INTERNATIONAL' : 'INDIA');
      if (paymentRegionFilter !== 'ALL' && oRegion !== paymentRegionFilter) return false;
      const oGateway = o.gateway || (o.currency === 'USD' ? 'PAYPAL' : 'RAZORPAY');
      if (paymentGatewayFilter !== 'ALL' && oGateway !== paymentGatewayFilter) return false;
      if (paymentStatusFilter !== 'all') {
        if (paymentStatusFilter === 'pending') {
          if (!['pending', 'created', 'approved'].includes(o.status)) return false;
        } else if (o.status !== paymentStatusFilter) {
          return false;
        }
      }
      const ts = new Date(o.paidAt || o.createdAt || 0).getTime();
      if (paymentDateFrom && ts < new Date(paymentDateFrom).getTime()) return false;
      if (paymentDateTo && ts > new Date(paymentDateTo + 'T23:59:59').getTime()) return false;
      return true;
    });
  }, [orders, activeSubmenu, paymentDateFrom, paymentDateTo, paymentRegionFilter, paymentGatewayFilter, paymentStatusFilter]);
  const paginatedOrders = filteredOrders.slice((paymentPage - 1) * PAGE_SIZE, paymentPage * PAGE_SIZE);

  return (
    <div className="min-h-screen bg-[#090a0e] text-slate-100 flex flex-row overflow-x-hidden">
      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Enterprise Navigation Bar */}
        <AdminTopNav
          token={token}
          includeTest={includeTest}
          loading={loading}
          categoryLabel={resolvedRoute.categoryLabel}
          submenuLabel={resolvedRoute.submenuLabel}
          sessionInfo={sessionInfo}
          userEmail={user?.email}
          onRefreshAll={() => {
            loadTabData(activeTab, activeSubmenu);
            loadCommandCenterMeta();
          }}
          onNavigateTab={handleSelectNavigation}
          onInspectUserById={inspectUserDetail}
          onInspectReleaseById={inspectReleaseById}
          onOpenSessionModal={() => setSessionModalOpen(true)}
          onOpenMobileDrawer={() => setMobileMenuOpen(true)}
          onSignOut={() => {
            logout();
            navigate('/login');
          }}
        />

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto pb-24">
          {/* Data Integrity Banner */}
          <DataIntegrityBanner
            integrity={integrity}
            dataUnavailable={dataUnavailable}
            errorMessage={dataErrorMsg}
            includeTest={includeTest}
            onToggleIncludeTest={() => setIncludeTest(v => !v)}
            pendingApprovalsCount={pendingApprovalsCount}
            onOpenApprovals={() => handleSelectNavigation('security', 'owner-approvals')}
          />

          {toast && (
            <div
              className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
                toast.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
              }`}
            >
              <span>{toast.text}</span>
              <button
                onClick={() => setToast(null)}
                className="text-slate-300 hover:text-white shrink-0 font-medium"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* ==================== 1. DEDICATED OVERVIEW, ANALYTICS & ACTIVITY PAGES ==================== */}
          {activeTab === 'overview' && activeSubmenu === 'dashboard-home' && (
            <OverviewDashboardPage
              kpis={kpis}
              paymentSummary={paymentSummary}
              intelligence={intelligence}
              dataUnavailable={dataUnavailable}
              onNavigateTab={handleSelectNavigation}
            />
          )}

          {activeTab === 'overview' && activeSubmenu === 'executive-overview' && (
            <ExecutiveOverviewPage
              kpis={kpis}
              paymentSummary={paymentSummary}
              intelligence={intelligence}
              intelLoading={intelLoading}
              approvals={approvals}
              dataUnavailable={dataUnavailable}
              onRefreshMeta={loadCommandCenterMeta}
              onNavigateTab={handleSelectNavigation}
              onTriggerApproval={prop => setPendingProposal(prop)}
              onExecuteQueuedApproval={executeQueuedProposalById}
              onDismissQueuedApproval={dismissQueuedProposalById}
            />
          )}

          {activeTab === 'overview' && activeSubmenu === 'user-analytics' && (
            <UserGrowthAnalyticsPage
              token={token}
              includeTest={includeTest}
              users={usersList}
              artistProfileCounts={artistProfileCounts}
              kpis={kpis}
              dataUnavailable={dataUnavailable}
              showToast={showToast}
            />
          )}

          {activeTab === 'overview' && activeSubmenu === 'release-analytics' && (
            <ReleaseAnalyticsPage
              token={token}
              includeTest={includeTest}
              releases={releasesList}
              kpis={kpis}
              distributionData={distributionData}
              dataUnavailable={dataUnavailable}
              showToast={showToast}
            />
          )}

          {activeTab === 'overview' && activeSubmenu === 'revenue-analytics' && (
            <RevenueAnalyticsPage
              token={token}
              includeTest={includeTest}
              orders={orders}
              subscriptions={subscriptions}
              paymentSummary={paymentSummary}
              financialGovernance={financialGovernanceData}
              dataUnavailable={dataUnavailable}
              showToast={showToast}
            />
          )}

          {activeTab === 'overview' && activeSubmenu === 'platform-activity' && (
            <PlatformActivityPage
              token={token}
              includeTest={includeTest}
              showToast={showToast}
              auditLogs={auditLogs}
              users={usersList}
              releases={releasesList}
              orders={orders}
              dataUnavailable={dataUnavailable}
            />
          )}

          {activeTab === 'overview' && activeSubmenu === 'platform-reports' && (
            <ExecutiveReportsPanel
              token={token}
              includeTest={includeTest}
              showToast={showToast}
              title="All Platform Reports (Excel .xlsx & CSV)"
            />
          )}

          {/* ==================== 2. USER MANAGEMENT (USERS, ONBOARDING & KYC) ==================== */}
          {activeTab === 'users' && isUserOnboardingView && (
            <ArtistOnboardingPanel
              token={token}
              includeTest={includeTest}
              activeSubmenu={activeSubmenu}
              showToast={showToast}
              onProposeOwnerApproval={prop => setPendingProposal(prop)}
            />
          )}

          {activeTab === 'users' && isUserKycView && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <select
                  value={kycStatusFilter}
                  onChange={e => setKycStatusFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[#111319] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-xs text-white"
                >
                  <option value="all">All Submitted KYCs</option>
                  <option value="pending">Pending Review</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="reupload required">Reupload Required</option>
                </select>
                <span className="text-xs text-slate-400 tabular-nums">
                  {kycRecords.length} KYC record(s)
                </span>
              </div>

              {/* Mobile KYC Cards */}
              <div className="md:hidden space-y-3">
                {kycRecords.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-[#111319] border border-white/[0.08] text-center text-xs text-slate-500">
                    {dataUnavailable ? 'Data Unavailable.' : 'No KYC submissions found for this filter.'}
                  </div>
                ) : (
                  kycRecords.map(rec => (
                    <div
                      key={rec.userId}
                      className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white">{rec.fullName}</p>
                          <p className="text-slate-400 break-all mt-0.5">{rec.email}</p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-[11px] font-medium shrink-0 ${
                            rec.kyc?.status === 'Approved'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : rec.kyc?.status === 'Pending'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {rec.kyc?.status || 'Pending'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/[0.06] tabular-nums">
                        <div>
                          <span className="text-slate-500 block">Legal Name</span>
                          <span className="text-slate-200 font-medium">{rec.kyc?.fullLegalName || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Submitted</span>
                          <span className="text-slate-300">
                            {rec.kyc?.submittedAt
                              ? new Date(rec.kyc.submittedAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric'
                                })
                              : '—'}
                          </span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-slate-500 block">Mobile / PAN</span>
                          <span className="text-slate-300">
                            {rec.kyc?.mobileNumber || '—'}
                            {rec.kyc?.panNumber ? ` · ${rec.kyc.panNumber}` : ''}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => openKycInspector(rec)}
                        className="w-full h-9 rounded-xl bg-[#d4af37]/15 hover:bg-[#d4af37]/25 border border-[#d4af37]/40 text-[#f0cf65] font-medium"
                      >
                        Verify Documents
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop KYC Table */}
              <div className="hidden md:block rounded-2xl bg-[#111319] border border-white/[0.08] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.08] bg-[#0d0f14] text-slate-400">
                      <th className="py-3.5 px-4 font-medium">Applicant</th>
                      <th className="py-3.5 px-4 font-medium">Legal Name</th>
                      <th className="py-3.5 px-4 font-medium">Mobile / PAN</th>
                      <th className="py-3.5 px-4 font-medium">Submitted</th>
                      <th className="py-3.5 px-4 font-medium">Status</th>
                      <th className="py-3.5 px-4 font-medium text-right">Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {kycRecords.map(rec => (
                      <tr key={rec.userId} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">{rec.fullName}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{rec.email}</div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-200">{rec.kyc?.fullLegalName || '—'}</td>
                        <td className="py-3.5 px-4 tabular-nums text-slate-300">
                          {rec.kyc?.mobileNumber || '—'}
                          {rec.kyc?.panNumber ? ` · ${rec.kyc.panNumber}` : ''}
                        </td>
                        <td className="py-3.5 px-4 text-slate-400 tabular-nums whitespace-nowrap">
                          {rec.kyc?.submittedAt
                            ? new Date(rec.kyc.submittedAt).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric'
                              })
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-lg text-[11px] font-medium ${
                              rec.kyc?.status === 'Approved'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : rec.kyc?.status === 'Pending'
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {rec.kyc?.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => openKycInspector(rec)}
                            className="h-8 px-3 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/40 text-[#f0cf65] hover:bg-[#d4af37]/25 font-medium whitespace-nowrap"
                          >
                            Verify Documents
                          </button>
                        </td>
                      </tr>
                    ))}
                    {kycRecords.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500">
                          {dataUnavailable ? 'Data Unavailable.' : 'No KYC submissions found for this filter.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'users' && !isUserOnboardingView && !isUserKycView && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-col lg:flex-row lg:items-center gap-3">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={e => setUserSearch(e.target.value)}
                    placeholder="Search by name, email, or user ID..."
                    className="w-full h-10 pl-10 pr-3 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-xs text-white"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:items-center gap-2.5">
                  <select
                    value={userStatusFilter}
                    onChange={e => setUserStatusFilter(e.target.value)}
                    className="h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-xs text-white"
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                    <option value="terminated">Terminated</option>
                  </select>
                  <label className="flex items-center gap-2 h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-slate-400">
                    <span className="shrink-0">From</span>
                    <input
                      type="date"
                      value={userDateFrom}
                      onChange={e => setUserDateFrom(e.target.value)}
                      className="w-full bg-transparent text-xs text-white outline-none tabular-nums"
                      aria-label="Registered From"
                    />
                  </label>
                  <label className="flex items-center gap-2 h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-slate-400">
                    <span className="shrink-0">To</span>
                    <input
                      type="date"
                      value={userDateTo}
                      onChange={e => setUserDateTo(e.target.value)}
                      className="w-full bg-transparent text-xs text-white outline-none tabular-nums"
                      aria-label="Registered To"
                    />
                  </label>
                  {(userSearch || userStatusFilter !== 'all' || userDateFrom || userDateTo) && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserSearch('');
                        setUserStatusFilter('all');
                        setUserDateFrom('');
                        setUserDateTo('');
                      }}
                      className="h-10 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-slate-200 whitespace-nowrap"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              </div>

              {/* Mobile User Card List (Zero Horizontal Overflow or Clipped Text) */}
              <div className="md:hidden space-y-3">
                {paginatedUsers.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-[#111319] border border-white/[0.08] text-center text-xs text-slate-500">
                    {dataUnavailable ? 'Data Unavailable — database error.' : '0 users match your current filter.'}
                  </div>
                ) : (
                  paginatedUsers.map(u => (
                    <div
                      key={u.id}
                      className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-white">{u.fullName}</span>
                            {u.isTestRecord && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/25 text-[10px] font-medium text-amber-300">
                                Test
                              </span>
                            )}
                          </div>
                          <p className="text-slate-400 break-all mt-0.5">{u.email}</p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-[11px] font-medium capitalize shrink-0 ${
                            u.accountStatus === 'active'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : u.accountStatus === 'suspended'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {u.accountStatus}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2.5 border-t border-white/[0.06] tabular-nums">
                        <div>
                          <span className="text-slate-500 block text-[11px]">Registered</span>
                          <span className="text-slate-200 font-medium">
                            {u.createdAt
                              ? new Date(u.createdAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric'
                                })
                              : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[11px]">Profile</span>
                          <span className="text-[#f0cf65] font-semibold">{u.profileCompletion}%</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[11px]">KYC Status</span>
                          <span
                            className={`font-medium ${
                              u.kycStatus === 'Approved'
                                ? 'text-emerald-300'
                                : u.kycStatus === 'Pending'
                                  ? 'text-amber-300'
                                  : 'text-slate-300'
                            }`}
                          >
                            {u.kycStatus}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[11px]">Plan & Releases</span>
                          <span className="text-slate-200">
                            {u.planName} · {u.releasesCount} release(s)
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-white/[0.06]">
                        <button
                          onClick={() => inspectUserDetail(u.id)}
                          className="flex-1 h-9 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 font-medium inline-flex items-center justify-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" /> Inspect
                        </button>
                        {u.accountStatus === 'active' ? (
                          <button
                            onClick={() =>
                              setPendingProposal({
                                actionType: 'USER_SUSPEND',
                                targetType: 'user',
                                targetId: u.id,
                                title: `Suspend Account · ${u.email}`,
                                explanation: `Suspends user ${u.email} and revokes all active login tokens immediately.`,
                                consequences: 'Artist loses dashboard access until explicitly reactivated; financial/audit records remain intact.',
                                proposedChanges: { userId: u.id, email: u.email, newStatus: 'suspended' },
                                payload: {},
                                requiresReason: true
                              })
                            }
                            className="h-9 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-medium"
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            onClick={() =>
                              setPendingProposal({
                                actionType: 'USER_REACTIVATE',
                                targetType: 'user',
                                targetId: u.id,
                                title: `Reactivate Account · ${u.email}`,
                                explanation: `Restores login & distribution access for ${u.email}.`,
                                consequences: 'User can authenticate again using verified credentials & 2FA.',
                                proposedChanges: { userId: u.id, email: u.email, newStatus: 'active' },
                                payload: {}
                              })
                            }
                            className="h-9 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-medium"
                          >
                            Reactivate
                          </button>
                        )}
                        {u.accountStatus !== 'terminated' && (
                          <button
                            onClick={() =>
                              setPendingProposal({
                                actionType: 'USER_TERMINATE',
                                targetType: 'user',
                                targetId: u.id,
                                title: `Terminate Account · ${u.email}`,
                                explanation: `Permanently terminates account ${u.email} and invalidates all active sessions.`,
                                consequences: 'Blocks future logins permanently unless explicitly restored by Super Admin. Financial ledger stays preserved.',
                                proposedChanges: { userId: u.id, email: u.email, newStatus: 'terminated' },
                                payload: {},
                                requiresReason: true
                              })
                            }
                            className="h-9 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-medium"
                          >
                            Terminate
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Users Table */}
              <div className="hidden md:block rounded-2xl bg-[#111319] border border-white/[0.08] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.08] bg-[#0d0f14] text-slate-400">
                      <th className="py-3.5 px-4 font-medium">User</th>
                      <th className="py-3.5 px-4 font-medium">Registered</th>
                      <th className="py-3.5 px-4 font-medium">Completion</th>
                      <th className="py-3.5 px-4 font-medium">KYC</th>
                      <th className="py-3.5 px-4 font-medium">Plan</th>
                      <th className="py-3.5 px-4 font-medium">Releases</th>
                      <th className="py-3.5 px-4 font-medium">Status</th>
                      <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {paginatedUsers.map(u => (
                      <tr key={u.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white flex items-center gap-2">
                            <span>{u.fullName}</span>
                            {u.isTestRecord && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/25 text-[10px] font-medium text-amber-300">
                                Test
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">{u.email}</div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-300 tabular-nums whitespace-nowrap">
                          {u.createdAt
                            ? new Date(u.createdAt).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric'
                              })
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums font-medium text-[#f0cf65]">
                          {u.profileCompletion}%
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`font-medium ${
                              u.kycStatus === 'Approved'
                                ? 'text-emerald-300'
                                : u.kycStatus === 'Pending'
                                  ? 'text-amber-300'
                                  : 'text-slate-400'
                            }`}
                          >
                            {u.kycStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-300">{u.planName}</td>
                        <td className="py-3.5 px-4 tabular-nums text-slate-300">{u.releasesCount}</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-lg text-[11px] font-medium capitalize ${
                              u.accountStatus === 'active'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : u.accountStatus === 'suspended'
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {u.accountStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => inspectUserDetail(u.id)}
                            className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> Inspect
                          </button>
                          {u.accountStatus === 'active' && (
                            <button
                              onClick={() =>
                                setPendingProposal({
                                  actionType: 'USER_SUSPEND',
                                  targetType: 'user',
                                  targetId: u.id,
                                  title: `Suspend Account · ${u.email}`,
                                  explanation: `Suspends user ${u.email} and revokes all active login tokens immediately.`,
                                  consequences: 'Artist loses dashboard access until explicitly reactivated; financial/audit records remain intact.',
                                  proposedChanges: { userId: u.id, email: u.email, newStatus: 'suspended' },
                                  payload: {},
                                  requiresReason: true
                                })
                              }
                              className="h-8 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30"
                            >
                              Suspend
                            </button>
                          )}
                          {u.accountStatus !== 'active' && (
                            <button
                              onClick={() =>
                                setPendingProposal({
                                  actionType: 'USER_REACTIVATE',
                                  targetType: 'user',
                                  targetId: u.id,
                                  title: `Reactivate Account · ${u.email}`,
                                  explanation: `Restores login & distribution access for ${u.email}.`,
                                  consequences: 'User can authenticate again using verified credentials & 2FA.',
                                  proposedChanges: { userId: u.id, email: u.email, newStatus: 'active' },
                                  payload: {}
                                })
                              }
                              className="h-8 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30"
                            >
                              Reactivate
                            </button>
                          )}
                          {u.accountStatus !== 'terminated' && (
                            <button
                              onClick={() =>
                                setPendingProposal({
                                  actionType: 'USER_TERMINATE',
                                  targetType: 'user',
                                  targetId: u.id,
                                  title: `Terminate Account · ${u.email}`,
                                  explanation: `Permanently terminates account ${u.email} and invalidates all active sessions.`,
                                  consequences: 'Blocks future logins permanently unless explicitly restored by Super Admin. Financial ledger stays preserved.',
                                  proposedChanges: { userId: u.id, email: u.email, newStatus: 'terminated' },
                                  payload: {},
                                  requiresReason: true
                                })
                              }
                              className="h-8 px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30"
                            >
                              Terminate
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-slate-500">
                          {dataUnavailable ? 'Data Unavailable — database error.' : '0 users match your current filter.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {filteredUsers.length > PAGE_SIZE && (
                <div className="px-4 py-3 rounded-2xl bg-[#111319] border border-white/[0.08] flex items-center justify-between text-xs text-slate-400 tabular-nums">
                  <span>
                    Page {userPage} of {Math.ceil(filteredUsers.length / PAGE_SIZE)} ({filteredUsers.length} users)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={userPage <= 1}
                      onClick={() => setUserPage(p => Math.max(1, p - 1))}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-40 text-white"
                    >
                      Previous
                    </button>
                    <button
                      disabled={userPage >= Math.ceil(filteredUsers.length / PAGE_SIZE)}
                      onClick={() => setUserPage(p => p + 1)}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-40 text-white"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== 3. MUSIC & RELEASE MANAGEMENT ==================== */}
          {activeTab === 'releases' && (
            <div className="space-y-4">
              {activeSubmenu === 'takedown-requests' ? (
                <div className="rounded-2xl bg-[#111319] border border-white/[0.08] p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-white">Takedown Requests ({takedownsList.length})</h3>
                  {takedownsList.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">0 takedown requests found in database.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {takedownsList.map((td: any) => (
                        <div
                          key={td.id}
                          className="p-4 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-white">
                              {td.userName} ({td.userEmail})
                            </p>
                            <p className="text-slate-300 mt-1">{td.details}</p>
                          </div>
                          <span className="text-amber-300 font-medium tabular-nums shrink-0">
                            {td.status} · {td.date}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : activeSubmenu === 'release-history' ? (
                <div className="rounded-2xl bg-[#111319] border border-white/[0.08] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Release Review &amp; Metadata Audit History ({releaseAuditEntries.length})
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Chronological record of release approvals, distribution milestones, and metadata corrections.
                      </p>
                    </div>
                  </div>
                  {releaseAuditEntries.length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      No reviewed releases or metadata edits recorded yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-white/[0.08] bg-[#0d0f14] text-slate-400">
                            <th className="py-3 px-4 font-medium">Release</th>
                            <th className="py-3 px-4 font-medium">Current Status</th>
                            <th className="py-3 px-4 font-medium">Last Reviewed</th>
                            <th className="py-3 px-4 font-medium">Distributed</th>
                            <th className="py-3 px-4 font-medium">Metadata Edits</th>
                            <th className="py-3 px-4 font-medium text-right">Audit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {releaseAuditEntries.map((r: any) => (
                            <tr key={r.id} className="hover:bg-white/[0.02]">
                              <td className="py-3 px-4">
                                <div className="font-semibold text-white">{r.title}</div>
                                <div className="text-slate-400">{r.artist} · {r.ownerEmail}</div>
                              </td>
                              <td className="py-3 px-4 font-medium text-[#f0cf65]">{r.status}</td>
                              <td className="py-3 px-4 text-slate-300 tabular-nums">
                                {r.lastReviewedAt ? new Date(r.lastReviewedAt).toLocaleString('en-IN') : '—'}
                                {r.reviewedByEmail ? <span className="block text-[11px] text-slate-500">{r.reviewedByEmail}</span> : null}
                              </td>
                              <td className="py-3 px-4 text-slate-300 tabular-nums">
                                {r.distributedAt ? new Date(r.distributedAt).toLocaleDateString('en-IN') : '—'}
                              </td>
                              <td className="py-3 px-4 text-slate-300 tabular-nums">
                                {Array.isArray(r.metadataHistory) ? r.metadataHistory.length : 0} edit(s)
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  onClick={() => openReleaseInspector(r)}
                                  className="h-8 px-3 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/40 text-[#f0cf65] hover:bg-[#d4af37]/25 font-medium whitespace-nowrap"
                                >
                                  Inspect Audit
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="relative flex-1 min-w-0">
                      <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={releaseSearch}
                        onChange={e => setReleaseSearch(e.target.value)}
                        placeholder="Search by release title, artist, UPC, or owner email..."
                        className="w-full h-10 pl-10 pr-3 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-xs text-white"
                      />
                    </div>
                    <select
                      value={releaseStatusFilter}
                      onChange={e => setReleaseStatusFilter(e.target.value)}
                      className="h-10 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-xs text-white"
                    >
                      <option value="all">All Releases</option>
                      <option value="pending">Pending / Under Review</option>
                      <option value="changes requested">Changes Requested</option>
                      <option value="approved">Approved</option>
                      <option value="distributed">Distributed / Live</option>
                      <option value="rejected">Rejected</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>

                  {/* Mobile Release Cards */}
                  <div className="md:hidden space-y-3">
                    {paginatedReleases.length === 0 ? (
                      <div className="p-8 rounded-2xl bg-[#111319] border border-white/[0.08] text-center text-xs text-slate-500">
                        {dataUnavailable ? 'Data Unavailable.' : '0 releases match your filter.'}
                      </div>
                    ) : (
                      paginatedReleases.map(r => (
                        <div
                          key={r.id}
                          className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-3 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white">{r.title}</p>
                              <p className="text-slate-400 mt-0.5">
                                {r.artist} · {r.type} · {r.primaryGenre}
                              </p>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-lg text-[11px] font-medium shrink-0 ${
                                r.status === 'Approved' || r.status === 'Distributed' || r.status === 'Live' || r.status === 'Published'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : r.status === 'Rejected'
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : r.status === 'Changes Requested' || r.status === 'Action Required'
                                      ? 'bg-orange-500/15 text-orange-300'
                                      : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-white/[0.06] tabular-nums">
                            <div className="col-span-2">
                              <span className="text-slate-500 block text-[11px]">Owner</span>
                              <span className="text-slate-200">{r.ownerName}</span>{' '}
                              <span className="text-slate-400 break-all">({r.ownerEmail})</span>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[11px]">UPC / Tracks</span>
                              <span className="text-slate-300">
                                {r.upc || 'Pending'} · {r.tracks?.length || 0} trk
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[11px]">Release Date</span>
                              <span className="text-slate-300">{r.releaseDate || '—'}</span>
                            </div>
                          </div>
                          <button
                            onClick={() => openReleaseInspector(r)}
                            className="w-full h-9 rounded-xl bg-[#d4af37]/15 hover:bg-[#d4af37]/25 border border-[#d4af37]/40 text-[#f0cf65] font-medium"
                          >
                            Inspect & Correct
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Desktop Releases Table */}
                  <div className="hidden md:block rounded-2xl bg-[#111319] border border-white/[0.08] overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/[0.08] bg-[#0d0f14] text-slate-400">
                          <th className="py-3.5 px-4 font-medium">Release</th>
                          <th className="py-3.5 px-4 font-medium">Owner</th>
                          <th className="py-3.5 px-4 font-medium">UPC / Tracks</th>
                          <th className="py-3.5 px-4 font-medium">Release Date</th>
                          <th className="py-3.5 px-4 font-medium">Status</th>
                          <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {paginatedReleases.map(r => (
                          <tr key={r.id} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-white">{r.title}</div>
                              <div className="text-xs text-slate-400 mt-0.5">
                                {r.artist} · {r.type} · {r.primaryGenre}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="text-slate-200">{r.ownerName}</div>
                              <div className="text-xs text-slate-400 mt-0.5">{r.ownerEmail}</div>
                            </td>
                            <td className="py-3.5 px-4 tabular-nums text-slate-300">
                              {r.upc || 'Pending'} · {r.tracks?.length || 0} trk
                            </td>
                            <td className="py-3.5 px-4 tabular-nums text-slate-400 whitespace-nowrap">
                              {r.releaseDate || '—'}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-medium ${
                                  r.status === 'Approved' || r.status === 'Live' || r.status === 'Published'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : r.status === 'Rejected'
                                      ? 'bg-rose-500/15 text-rose-300'
                                      : 'bg-amber-500/15 text-amber-300'
                                }`}
                              >
                                {r.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                onClick={() => openReleaseInspector(r)}
                                className="h-8 px-3 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/40 text-[#f0cf65] hover:bg-[#d4af37]/25 font-medium whitespace-nowrap"
                              >
                                Inspect & Correct
                              </button>
                            </td>
                          </tr>
                        ))}
                        {releasesList.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-10 text-center text-slate-500">
                              {dataUnavailable ? 'Data Unavailable.' : '0 releases match your filter.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {releasesList.length > PAGE_SIZE && (
                    <div className="px-4 py-3 rounded-2xl bg-[#111319] border border-white/[0.08] flex items-center justify-between text-xs text-slate-400 tabular-nums">
                      <span>
                        Page {releasePage} of {Math.ceil(releasesList.length / PAGE_SIZE)} ({releasesList.length} releases)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          disabled={releasePage <= 1}
                          onClick={() => setReleasePage(p => Math.max(1, p - 1))}
                          className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-40 text-white"
                        >
                          Previous
                        </button>
                        <button
                          disabled={releasePage >= Math.ceil(releasesList.length / PAGE_SIZE)}
                          onClick={() => setReleasePage(p => p + 1)}
                          className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-40 text-white"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ==================== 4. ROYALTY & FINANCE ==================== */}
          {activeTab === 'finance' && (
            <div className="space-y-6">
              {activeSubmenu === 'financial-overview' ? (
                <div className="space-y-6" data-testid="finance-overview-page">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                    {[
                      { label: 'Total Orders', value: dataUnavailable || !paymentSummary ? 'Data Unavailable' : paymentSummary.totalOrders ?? 0 },
                      { label: 'Verified Paid', value: dataUnavailable || !paymentSummary ? 'Data Unavailable' : paymentSummary.paidOrders ?? 0 },
                      { label: 'Failed / Pending', value: dataUnavailable || !paymentSummary ? 'Data Unavailable' : `${paymentSummary.failedOrders ?? 0} / ${paymentSummary.pendingOrders ?? 0}` },
                      { label: 'Refunded / Disputed', value: dataUnavailable || !paymentSummary ? 'Data Unavailable' : `${paymentSummary.refundedOrders ?? 0} / ${paymentSummary.disputedOrders ?? 0}` },
                      { label: 'India Revenue (INR)', value: dataUnavailable || !paymentSummary ? 'Data Unavailable' : `₹${Number(paymentSummary.totalRevenueINR ?? paymentSummary.totalRevenue ?? 0).toLocaleString('en-IN')}` },
                      { label: 'Intl Revenue (USD)', value: dataUnavailable || !paymentSummary ? 'Data Unavailable' : `$${Number(paymentSummary.totalRevenueUSD ?? 0).toFixed(2)}` }
                    ].map(s => (
                      <div key={s.label} className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
                        <p className="text-xs text-slate-400">{s.label}</p>
                        <p className="text-lg font-semibold tabular-nums text-[#f0cf65] mt-1.5">{s.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Separated Gateway & Royalty Governance Summary */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                    <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-2">
                      <p className="text-sm font-semibold text-white">Razorpay (India · INR)</p>
                      <p className="text-2xl font-bold tabular-nums text-[#f0cf65]">
                        ₹{financeOverviewSummary.razorpayStats.revenueINR.toLocaleString('en-IN')}
                      </p>
                      <p className="text-slate-400 tabular-nums">
                        {financeOverviewSummary.razorpayStats.paidOrders} paid · {financeOverviewSummary.razorpayStats.pendingOrders} pending · {financeOverviewSummary.razorpayStats.failedOrders} failed
                      </p>
                    </div>

                    <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-2">
                      <p className="text-sm font-semibold text-white">PayPal (International · USD)</p>
                      <p className="text-2xl font-bold tabular-nums text-[#f0cf65]">
                        ${financeOverviewSummary.paypalStats.revenueUSD.toFixed(2)}
                      </p>
                      <p className="text-slate-400 tabular-nums">
                        {financeOverviewSummary.paypalStats.paidOrders} paid · {financeOverviewSummary.paypalStats.pendingOrders} pending · {financeOverviewSummary.paypalStats.failedOrders} failed
                      </p>
                    </div>

                    <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-2">
                      <p className="text-sm font-semibold text-white">Royalties &amp; Settlements (INR)</p>
                      <p className="text-2xl font-bold tabular-nums text-white">
                        ₹{financeOverviewSummary.royaltySummary.totalClearedINR.toLocaleString('en-IN')}
                      </p>
                      <p className="text-slate-400 tabular-nums">
                        {financeOverviewSummary.royaltySummary.pendingPayoutsCount} pending payouts · ₹{financeOverviewSummary.royaltySummary.totalPaidOutINR.toLocaleString('en-IN')} settled
                      </p>
                    </div>
                  </div>

                  {/* Quick Navigation Cards to Dedicated Financial Workspaces */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                    {[
                      {
                        title: 'Transactions & Invoices',
                        desc: 'Inspect Razorpay and PayPal order records, GST details, and invoices.',
                        tab: 'finance' as AdminTab,
                        sub: 'transactions'
                      },
                      {
                        title: 'Payouts & Royalty Governance',
                        desc: 'Import DSP royalty statements, verify ledger balances, and process artist payouts.',
                        tab: 'finance' as AdminTab,
                        sub: 'financial-governance'
                      },
                      {
                        title: 'Failed Payments',
                        desc: 'Review failed and cancelled checkout attempts requiring creator follow-up.',
                        tab: 'finance' as AdminTab,
                        sub: 'failed-payments'
                      },
                      {
                        title: 'Refunds & Disputes',
                        desc: 'Audit payment disputes and issue owner-approved refunds.',
                        tab: 'finance' as AdminTab,
                        sub: 'refund-requests'
                      },
                      {
                        title: 'Revenue Reports',
                        desc: 'Export verified financial Excel (.xlsx) and CSV ledger reports.',
                        tab: 'finance' as AdminTab,
                        sub: 'revenue-reports'
                      },
                      {
                        title: 'Revenue Analytics',
                        desc: 'Monthly revenue charts, One-Time vs Monthly vs Yearly breakdown, and gateway trends.',
                        tab: 'overview' as AdminTab,
                        sub: 'revenue-analytics'
                      }
                    ].map(card => (
                      <button
                        key={card.title}
                        type="button"
                        onClick={() => handleSelectNavigation(card.tab, card.sub)}
                        className="text-left p-5 rounded-2xl bg-[#111319] border border-white/[0.08] hover:border-[#d4af37]/45 transition-colors space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-white">{card.title}</h3>
                          <ArrowRight className="w-4 h-4 text-[#d4af37]" />
                        </div>
                        <p className="text-slate-400 leading-relaxed">{card.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : activeSubmenu === 'revenue-reports' ? (
                <ExecutiveReportsPanel
                  token={token}
                  includeTest={includeTest}
                  showToast={showToast}
                  allowedTypes={['revenue', 'royalties', 'payments', 'orders']}
                  defaultType="revenue"
                  title="Financial, Royalty, Payment & Order Reports"
                />
              ) : activeSubmenu === 'financial-governance' ? (
                <FinancialGovernancePanel
                  token={token}
                  includeTest={includeTest}
                  showToast={showToast}
                  onProposeOwnerApproval={prop => setPendingProposal(prop)}
                />
              ) : (
                <>
                  {/* Filter Bar */}
                  <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-col xl:flex-row xl:items-center justify-between gap-3 text-xs">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        {activeSubmenu === 'failed-payments'
                          ? 'Failed & Cancelled Payments'
                          : activeSubmenu === 'refund-requests'
                            ? 'Refunds & Payment Disputes'
                            : 'Global Transactions Ledger (Razorpay & PayPal)'}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        INR (India) and USD (International) revenues are tracked separately and never mixed.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={paymentRegionFilter}
                        onChange={e => { setPaymentRegionFilter(e.target.value as any); setPaymentPage(1); }}
                        className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white outline-none"
                        aria-label="Filter by region"
                      >
                        <option value="ALL">All Regions</option>
                        <option value="INDIA">India (INR)</option>
                        <option value="INTERNATIONAL">International (USD)</option>
                      </select>
                      <select
                        value={paymentGatewayFilter}
                        onChange={e => { setPaymentGatewayFilter(e.target.value as any); setPaymentPage(1); }}
                        className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white outline-none"
                        aria-label="Filter by gateway"
                      >
                        <option value="ALL">All Gateways</option>
                        <option value="RAZORPAY">Razorpay</option>
                        <option value="PAYPAL">PayPal</option>
                      </select>
                      <select
                        value={paymentStatusFilter}
                        onChange={e => { setPaymentStatusFilter(e.target.value as any); setPaymentPage(1); }}
                        className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-white outline-none"
                        aria-label="Filter by payment status"
                      >
                        <option value="all">All Statuses</option>
                        <option value="paid">Paid</option>
                        <option value="pending">Pending / Created</option>
                        <option value="failed">Failed</option>
                        <option value="refunded">Refunded</option>
                        <option value="disputed">Disputed</option>
                      </select>
                      <label className="flex items-center gap-2 h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-slate-400">
                        <span>From</span>
                        <input
                          type="date"
                          value={paymentDateFrom}
                          onChange={e => setPaymentDateFrom(e.target.value)}
                          className="bg-transparent text-xs text-white outline-none tabular-nums"
                          aria-label="From Date"
                        />
                      </label>
                      <label className="flex items-center gap-2 h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] text-xs text-slate-400">
                        <span>To</span>
                        <input
                          type="date"
                          value={paymentDateTo}
                          onChange={e => setPaymentDateTo(e.target.value)}
                          className="bg-transparent text-xs text-white outline-none tabular-nums"
                          aria-label="To Date"
                        />
                      </label>
                      {(paymentDateFrom || paymentDateTo || paymentRegionFilter !== 'ALL' || paymentGatewayFilter !== 'ALL' || paymentStatusFilter !== 'all') && (
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentDateFrom('');
                            setPaymentDateTo('');
                            setPaymentRegionFilter('ALL');
                            setPaymentGatewayFilter('ALL');
                            setPaymentStatusFilter('all');
                            setPaymentPage(1);
                          }}
                          className="h-9 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 font-medium"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mobile Transactions Cards */}
                  <div className="md:hidden space-y-3">
                    {paginatedOrders.length === 0 ? (
                      <div className="p-8 rounded-2xl bg-[#111319] border border-white/[0.08] text-center text-xs text-slate-500">
                        {dataUnavailable ? 'Data Unavailable.' : '0 payment orders match the active filters.'}
                      </div>
                    ) : (
                      paginatedOrders.map(o => {
                        const ordCur = (o.currency || 'INR') as 'INR' | 'USD';
                        const ordAmt = formatCurrencyAmount(Number(o.amount || 0), ordCur);
                        return (
                          <div
                            key={o.orderId}
                            className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-3 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5 font-semibold text-white">
                                  <span className="break-all">{o.orderId}</span>
                                  <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] text-slate-200 text-[10px] font-mono">
                                    {o.gateway || (ordCur === 'USD' ? 'PAYPAL' : 'RAZORPAY')}
                                  </span>
                                  {o.isTestMode && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 text-[10px] font-medium">
                                      Test
                                    </span>
                                  )}
                                </div>
                                <p className="text-slate-400 break-all mt-0.5">
                                  {o.paymentId || o.failureReason || '—'}
                                </p>
                              </div>
                              <span
                                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-medium capitalize shrink-0 ${
                                  o.status === 'paid'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : o.status === 'refunded'
                                      ? 'bg-sky-500/15 text-sky-300'
                                      : o.status === 'disputed'
                                        ? 'bg-rose-500/20 text-rose-300'
                                        : 'bg-amber-500/15 text-amber-300'
                                }`}
                              >
                                {o.status}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-white/[0.06] tabular-nums">
                              <div>
                                <span className="text-slate-500 block text-[11px]">Artist</span>
                                <span className="text-slate-200">{o.userName}</span>
                                <span className="text-slate-400 block break-all">{o.userEmail}</span>
                                <span className="text-slate-500 block text-[10px]">
                                  {o.artistCountry || '—'} · {o.approvalStatus || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500 block text-[11px]">Plan & Amount</span>
                                <span className="text-slate-200 block">{o.planName}</span>
                                <span className="text-[#f0cf65] font-semibold">{ordAmt} {ordCur}</span>
                                {o.subscriptionEndDate && (
                                  <span className="text-slate-500 block text-[10px]">
                                    Exp: {String(o.subscriptionEndDate).slice(0, 10)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2 pt-2 border-t border-white/[0.06]">
                              <button
                                onClick={() => setInvoiceModal(o)}
                                className="flex-1 h-9 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 inline-flex items-center justify-center gap-1.5"
                              >
                                <FileText className="w-3.5 h-3.5" /> Invoice
                              </button>
                              {(o.status === 'paid' || o.status === 'disputed') && (
                                <button
                                  onClick={() =>
                                    setPendingProposal({
                                      actionType: 'PAYMENT_REFUND',
                                      targetType: 'payment',
                                      targetId: o.orderId,
                                      title: `Refund Order · ${o.orderId} (${ordAmt} ${ordCur})`,
                                      explanation: `Marks verified ${o.gateway || 'payment'} order ${o.orderId} for ${o.userEmail} as refunded.`,
                                      consequences: `Deducts ${ordAmt} ${ordCur} from verified ${ordCur} revenue totals and writes an immutable financial audit entry.`,
                                      proposedChanges: { orderId: o.orderId, amount: o.amount, currency: ordCur, gateway: o.gateway, newStatus: 'refunded' },
                                      payload: {},
                                      requiresReason: true
                                    })
                                  }
                                  className="h-9 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 inline-flex items-center gap-1.5"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" /> Refund
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Desktop Transactions Table */}
                  <div className="hidden md:block rounded-2xl bg-[#111319] border border-white/[0.08] overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/[0.08] bg-[#0d0f14] text-slate-400">
                          <th className="py-3.5 px-4 font-medium">Order / Payment ID</th>
                          <th className="py-3.5 px-4 font-medium">Artist / Country</th>
                          <th className="py-3.5 px-4 font-medium">Plan & Window</th>
                          <th className="py-3.5 px-4 font-medium">Gateway</th>
                          <th className="py-3.5 px-4 font-medium">Amount</th>
                          <th className="py-3.5 px-4 font-medium">Status</th>
                          <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {paginatedOrders.map(o => {
                          const ordCur = (o.currency || 'INR') as 'INR' | 'USD';
                          const ordAmt = formatCurrencyAmount(Number(o.amount || 0), ordCur);
                          return (
                            <tr key={o.orderId} className="hover:bg-white/[0.02] transition-colors">
                              <td className="py-3.5 px-4 tabular-nums">
                                <div className="text-white font-medium flex items-center gap-1.5">
                                  <span>{o.orderId}</span>
                                  {o.isTestMode && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 text-[10px] font-medium">
                                      Test
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-400 mt-0.5">
                                  {o.paymentId || o.gatewayOrderId || o.failureReason || '—'}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="text-slate-200 font-medium">{o.userName}</div>
                                <div className="text-xs text-slate-400 mt-0.5">{o.userEmail}</div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {o.artistCountry || '—'} · {o.region || (ordCur === 'USD' ? 'INTERNATIONAL' : 'INDIA')} · {o.approvalStatus || '—'}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-slate-300">
                                <div>{o.planName}</div>
                                {o.subscriptionStartDate && (
                                  <div className="text-[11px] text-slate-500 tabular-nums">
                                    {String(o.subscriptionStartDate).slice(0, 10)} → {String(o.subscriptionEndDate || '').slice(0, 10)}
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[11px] text-cyan-300">
                                {o.gateway || (ordCur === 'USD' ? 'PAYPAL' : 'RAZORPAY')}
                              </td>
                              <td className="py-3.5 px-4 tabular-nums font-semibold text-[#f0cf65] whitespace-nowrap">
                                {ordAmt} <span className="text-[10px] text-slate-400 font-normal">{ordCur}</span>
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`px-2.5 py-0.5 rounded-lg text-[11px] font-medium capitalize ${
                                    o.status === 'paid'
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : o.status === 'refunded'
                                        ? 'bg-sky-500/15 text-sky-300'
                                        : o.status === 'disputed'
                                          ? 'bg-rose-500/20 text-rose-300'
                                          : 'bg-amber-500/15 text-amber-300'
                                  }`}
                                >
                                  {o.status}
                                </span>
                                {o.disputeStatus && (
                                  <div className="text-[10px] text-rose-300 mt-0.5">{o.disputeStatus}</div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                                <button
                                  onClick={() => setInvoiceModal(o)}
                                  className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 inline-flex items-center gap-1"
                                >
                                  <FileText className="w-3.5 h-3.5" /> Invoice
                                </button>
                                {(o.status === 'paid' || o.status === 'disputed') && (
                                  <button
                                    onClick={() =>
                                      setPendingProposal({
                                        actionType: 'PAYMENT_REFUND',
                                        targetType: 'payment',
                                        targetId: o.orderId,
                                        title: `Refund Order · ${o.orderId} (${ordAmt} ${ordCur})`,
                                        explanation: `Marks verified ${o.gateway || 'payment'} order ${o.orderId} for ${o.userEmail} as refunded.`,
                                        consequences: `Deducts ${ordAmt} ${ordCur} from verified ${ordCur} revenue totals and writes an immutable financial audit entry.`,
                                        proposedChanges: { orderId: o.orderId, amount: o.amount, currency: ordCur, gateway: o.gateway, newStatus: 'refunded' },
                                        payload: {},
                                        requiresReason: true
                                      })
                                    }
                                    className="h-8 px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 inline-flex items-center gap-1"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" /> Refund
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                        {filteredOrders.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-slate-500">
                              {dataUnavailable ? 'Data Unavailable.' : '0 payment orders match the active filters.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {filteredOrders.length > PAGE_SIZE && (
                    <div className="px-4 py-3 rounded-2xl bg-[#111319] border border-white/[0.08] flex items-center justify-between text-xs text-slate-400 tabular-nums">
                      <span>
                        Page {paymentPage} of {Math.ceil(filteredOrders.length / PAGE_SIZE)} ({filteredOrders.length} orders)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          disabled={paymentPage <= 1}
                          onClick={() => setPaymentPage(p => Math.max(1, p - 1))}
                          className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-40 text-white"
                        >
                          Previous
                        </button>
                        <button
                          disabled={paymentPage >= Math.ceil(filteredOrders.length / PAGE_SIZE)}
                          onClick={() => setPaymentPage(p => p + 1)}
                          className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-40 text-white"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ==================== 5. SUBSCRIPTION MANAGEMENT ==================== */}
          {activeTab === 'subscriptions' && (
            <SubscriptionManagementPanel
              token={token}
              includeTest={includeTest}
              activeSubmenu={activeSubmenu}
              subscriptions={subscriptions}
              orders={orders}
              plans={plans}
              onUpdatePlansState={setPlans}
              showToast={showToast}
              onProposeOwnerApproval={prop => setPendingProposal(prop)}
            />
          )}

          {/* ==================== 6. AI CONTROL CENTRE ==================== */}
          {activeTab === 'ai-center' && (
            <div className="space-y-6">
              {activeSubmenu === 'ai-system-analysis' ? (
                <PlatformIntelligencePanel
                  intelligence={intelligence}
                  loading={intelLoading}
                  onRefresh={loadCommandCenterMeta}
                  onNavigateTab={handleSelectNavigation}
                  onTriggerApproval={prop => setPendingProposal(prop)}
                />
              ) : aiCenterMode === 'settings' ? (
                <SuperAdminAiSettings
                  token={token}
                  showToast={showToast}
                  activeSubmenu={activeSubmenu}
                  onProposeOwnerApproval={prop => setPendingProposal(prop)}
                />
              ) : (
                <SuperAdminAiReviewCenter
                  token={token}
                  showToast={showToast}
                  activeSubmenu={activeSubmenu}
                  includeTest={includeTest}
                  onProposeOwnerApproval={prop => setPendingProposal(prop)}
                />
              )}
            </div>
          )}

          {/* ==================== 6B. AI AUTOMATION & CAMPAIGNS ==================== */}
          {activeTab === 'ai-automation' && (
            <AiAutomationDashboard
              token={token}
              includeTest={includeTest}
              activeSubmenu={activeSubmenu}
              onSelectSubmenu={handleSelectNavigation}
              showToast={showToast}
            />
          )}

          {/* ==================== 7. DISTRIBUTION MANAGEMENT ==================== */}
          {activeTab === 'distribution' && (
            <DistributionManagementPanel
              token={token}
              includeTest={includeTest}
              activeSubmenu={activeSubmenu}
              showToast={showToast}
              onInspectReleaseById={inspectReleaseById}
            />
          )}

          {/* ==================== 7B. DOCUMENTS & FILES ==================== */}
          {activeTab === 'documents' && (
            <SuperAdminDocumentsManager
              token={token}
              activeSubmenu={activeSubmenu}
              showToast={showToast}
            />
          )}

          {/* ==================== 7C. DISTRIBUTION AGREEMENTS ==================== */}
          {activeTab === 'agreements' && (
            <SuperAdminAgreementsManager
              token={token}
              activeSubmenu={activeSubmenu}
              onSelectSubmenu={handleSelectNavigation}
              showToast={showToast}
            />
          )}

          {/* ==================== 7D. PRIVATE STORAGE ARCHIVE (SUPER ADMIN ONLY) ==================== */}
          {activeTab === 'archive' && (
            <SuperAdminArchiveManager
              token={token}
              activeSubmenu={activeSubmenu}
              onSelectSubmenu={handleSelectNavigation}
              showToast={(msg, type) => showToast(type === 'error' ? 'err' : 'ok', msg)}
            />
          )}

          {/* ==================== 8. SUPPORT & COMPLAINTS ==================== */}
          {activeTab === 'support' && activeSubmenu === 'company-contacts' && (
            <CompanyContactsDirectory variant="admin" id="admin-company-contacts" />
          )}

          {activeTab === 'support' && activeSubmenu !== 'company-contacts' && (
            <div className="space-y-6">
              {[
                { title: 'Artist Support Tickets', items: supportData.tickets, sourceType: 'ticket' as const },
                { title: 'Contact & Complaint Inquiries', items: supportData.contacts, sourceType: 'contact' as const },
                { title: 'User Reviews & Feedback', items: supportData.feedbacks, sourceType: 'feedback' as const }
              ]
                .filter(sec => {
                  if (activeSubmenu === 'user-complaints') return sec.sourceType === 'contact';
                  if (activeSubmenu === 'platform-reviews') return sec.sourceType === 'feedback';
                  if (activeSubmenu === 'open-tickets') return sec.sourceType === 'ticket' || sec.sourceType === 'contact';
                  return true;
                })
                .map(section => {
                  const items =
                    activeSubmenu === 'resolved-tickets'
                      ? section.items.filter((i: any) => i.status === 'Resolved')
                      : section.items;

                  return (
                    <div key={section.title} className="rounded-2xl bg-[#111319] border border-white/[0.08] p-5 space-y-3.5">
                      <h3 className="text-sm font-semibold text-white">
                        {section.title} ({items.length})
                      </h3>
                      {items.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4">No entries in this queue.</p>
                      ) : (
                        <div className="space-y-3">
                          {items.map((item: any) => (
                            <div
                              key={item.id}
                              className="p-4 rounded-xl bg-[#090a0e] border border-white/[0.08] flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                            >
                              <div className="space-y-1.5 min-w-0 max-w-2xl">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-semibold text-white">
                                    {item.subject || item.name || 'Inquiry'}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md bg-[#d4af37]/15 text-[11px] font-medium text-[#f0cf65]">
                                    {item.status || 'Open'}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-[11px] font-medium text-amber-300">
                                    Priority: {item.priority || 'Medium'}
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    Owner: {item.assignedTo || 'Unassigned'}
                                  </span>
                                  {item.rating && (
                                    <span className="text-xs font-medium text-amber-400 tabular-nums">
                                      · Rating: {item.rating}/5
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-400">
                                  {item.userEmail || item.email} · {item.category || item.role || 'General'}
                                </p>
                                <p className="text-xs text-slate-300 leading-relaxed">
                                  {item.message || item.feedback || item.messages?.[0]?.text || ''}
                                </p>
                                {item.adminResponse && (
                                  <p className="text-xs text-emerald-300 mt-1">
                                    Admin Response: {item.adminResponse}
                                  </p>
                                )}
                                {Array.isArray(item.resolutionHistory) && item.resolutionHistory.length > 0 && (
                                  <p className="text-[11px] text-slate-500 tabular-nums">
                                    Last updated by {item.resolutionHistory[0].actor} ·{' '}
                                    {new Date(item.resolutionHistory[0].timestamp).toLocaleString('en-IN')}
                                  </p>
                                )}
                              </div>
                              <button
                                onClick={() => {
                                  setReplyModal({
                                    id: item.id,
                                    sourceType: section.sourceType,
                                    title: item.subject || item.name || item.id,
                                    userEmail: item.userEmail || item.email,
                                    category: item.category || item.role,
                                    body: item.message || item.feedback || item.messages?.[0]?.text || '',
                                    priority: item.priority || 'Medium',
                                    assignedTo: item.assignedTo || ''
                                  });
                                  setReplyStatus((item.status as any) || 'Resolved');
                                  setReplyPriority((item.priority as any) || 'Medium');
                                  setReplyAssignedTo(item.assignedTo || '');
                                  setReplyText(item.adminResponse || '');
                                }}
                                className="h-9 px-3.5 rounded-xl bg-[#d4af37]/15 border border-[#d4af37]/40 text-xs font-medium text-[#f0cf65] hover:bg-[#d4af37]/25 whitespace-nowrap shrink-0 self-start"
                              >
                                Respond / Assign
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}

          {/* ==================== 9. WEBSITE MANAGEMENT ==================== */}
          {activeTab === 'website' && (
            <WebsiteManagementPanel
              activeSubmenu={activeSubmenu}
              settings={settings}
              onChangeSettings={setSettings}
              onProposeOwnerApproval={prop => setPendingProposal(prop)}
            />
          )}

          {/* ==================== 10. SECURITY & PERMISSIONS ==================== */}
          {activeTab === 'security' && (
            <SecurityPermissionsPanel
              token={token}
              activeSubmenu={activeSubmenu}
              auditLogs={auditLogs}
              auditSearch={auditSearch}
              onChangeAuditSearch={setAuditSearch}
              approvals={approvals}
              onExecuteApproval={executeQueuedProposalById}
              onDismissApproval={dismissQueuedProposalById}
              onRefreshApprovals={loadCommandCenterMeta}
            />
          )}

          {/* ==================== 11. SYSTEM HEALTH ==================== */}
          {activeTab === 'health' && (
            <SystemHealthPanel
              token={token}
              activeSubmenu={activeSubmenu}
              showToast={showToast}
              onTestEmailRelay={handleTestEmailRelay}
              onPreviewOtpEmail={() => setOtpPreviewOpen(true)}
              testingEmail={testingEmail}
              emailTestResult={emailTestResult}
            />
          )}

          {/* ==================== 12. SETTINGS (10-MODULE HUB) ==================== */}
          {activeTab === 'settings' && (
            <SuperAdminSettingsHub
              token={token}
              activeSubmenu={activeSubmenu}
              onSelectSubmenu={handleSelectNavigation}
              platformSettings={settings}
              onChangePlatformSettings={setSettings}
              emailConfig={emailConfig}
              gatewayConfig={gatewayConfig}
              integrity={integrity}
              testingEmail={testingEmail}
              emailTestResult={emailTestResult}
              onTestEmailRelay={handleTestEmailRelay}
              onOpenOtpPreview={() => setOtpPreviewOpen(true)}
              onProposeOwnerApproval={prop => setPendingProposal(prop)}
              onOpenSessionModal={() => setSessionModalOpen(true)}
              adminEmail={user?.email}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Right-Side Collapsible Admin Navigation (12 Modules) */}
      <RightAdminSidebar
        activeTab={activeTab}
        activeSubmenu={activeSubmenu}
        onSelect={handleSelectNavigation}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(c => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        sessionInfo={sessionInfo}
        userEmail={user?.email}
        onOpenSessionPanel={() => setSessionModalOpen(true)}
        onSignOut={() => {
          logout();
          navigate('/login');
        }}
      />

      {/* Persistent Floating Bottom-Right Rudra AI Assistant */}
      <AiExecutiveAssistant
        token={token}
        activeTab={activeTab}
        activeSubmenu={activeSubmenu}
        onTriggerApproval={prop => setPendingProposal(prop)}
        onNavigateTab={handleSelectNavigation}
      />

      {/* ==================== MODALS ==================== */}

      {/* 6-Step Owner Approval Safeguard Modal */}
      <OwnerApprovalModal
        proposal={pendingProposal}
        submitting={executingApproval}
        onCancel={() => setPendingProposal(null)}
        onConfirmExecute={handleConfirmAndExecuteProposal}
      />

      {/* Executive Session Panel Modal */}
      <ExecutiveSessionModal
        open={sessionModalOpen}
        sessionInfo={sessionInfo}
        onClose={() => setSessionModalOpen(false)}
        onSignOut={() => {
          logout();
          navigate('/login');
        }}
      />

      {/* User Inspector Modal */}
      {inspectedUser && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-3xl w-full max-h-[88vh] overflow-y-auto rounded-2xl bg-[#111319] border border-[#d4af37]/30 p-5 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-white">{inspectedUser.user.fullName}</h3>
                <p className="text-xs text-slate-400 tabular-nums mt-0.5 break-all">
                  {inspectedUser.user.email} · ID: {inspectedUser.user.id} · Completion {inspectedUser.user.profileCompletion}%
                </p>
              </div>
              <button
                onClick={() => setInspectedUser(null)}
                className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs text-slate-300 hover:text-white shrink-0"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08]">
                <p className="text-slate-400">Account Status</p>
                <p className="font-semibold text-[#f0cf65] capitalize mt-1">{inspectedUser.user.accountStatus}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08]">
                <p className="text-slate-400">KYC Status</p>
                <p className="font-semibold text-white mt-1">{inspectedUser.user.kyc?.status || 'Not Submitted'}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08]">
                <p className="text-slate-400">Subscription</p>
                <p className="font-semibold text-white mt-1">
                  {inspectedUser.subscription?.planName || 'None'} ({inspectedUser.subscription?.status || 'none'})
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#f0cf65]">Releases ({inspectedUser.releases?.length || 0})</h4>
              <div className="max-h-40 overflow-y-auto space-y-2 text-xs">
                {(inspectedUser.releases || []).map((r: any) => (
                  <div key={r.id} className="p-3 rounded-xl bg-[#090a0e] border border-white/[0.08] flex justify-between gap-2">
                    <span className="text-slate-200 font-medium">
                      {r.title} ({r.artist})
                    </span>
                    <span className="text-slate-400 shrink-0">{r.status}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#f0cf65]">Payments ({inspectedUser.payments?.length || 0})</h4>
              <div className="max-h-40 overflow-y-auto space-y-2 text-xs tabular-nums">
                {(inspectedUser.payments || []).map((p: any) => (
                  <div key={p.orderId} className="p-3 rounded-xl bg-[#090a0e] border border-white/[0.08] flex justify-between gap-2">
                    <span className="text-slate-200 break-all">
                      {p.orderId} · {p.planName}
                    </span>
                    <span className="text-[#f0cf65] font-medium shrink-0">
                      ₹{p.amount} ({p.status})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* KYC Verification Modal (Routes Actions to 6-Step Owner Approval) */}
      {inspectedKyc && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-4xl w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-[#111319] border border-[#d4af37]/30 p-5 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-white">KYC Verification · {inspectedKyc.fullName}</h3>
                <p className="text-xs text-slate-400 mt-0.5 break-all">
                  {inspectedKyc.email} · Private Audit-Logged Viewer
                </p>
              </div>
              <button
                onClick={() => setInspectedKyc(null)}
                className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs text-slate-300 hover:text-white shrink-0"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08]">
                <span className="text-slate-400">Full Legal Name:</span>{' '}
                <span className="text-white font-semibold">{inspectedKyc.kyc?.fullLegalName}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08] tabular-nums">
                <span className="text-slate-400">Date of Birth:</span>{' '}
                <span className="text-white font-medium">{inspectedKyc.kyc?.dateOfBirth}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08] tabular-nums">
                <span className="text-slate-400">Mobile Number:</span>{' '}
                <span className="text-white font-medium">{inspectedKyc.kyc?.mobileNumber}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08] tabular-nums">
                <span className="text-slate-400">PAN / Aadhaar Last 4:</span>{' '}
                <span className="text-white font-medium">
                  {inspectedKyc.kyc?.panNumber || '—'} / {inspectedKyc.kyc?.aadhaarNumberLast4 || '—'}
                </span>
              </div>
              <div className="sm:col-span-2 p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08]">
                <span className="text-slate-400">Address:</span>{' '}
                <span className="text-white">{inspectedKyc.kyc?.address}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { key: 'aadhaarFront', label: 'Aadhaar Front' },
                { key: 'aadhaarBack', label: 'Aadhaar Back' },
                { key: 'panCard', label: 'PAN Card' },
                { key: 'profilePhoto', label: 'Profile Photograph' }
              ].map(d => (
                <div key={d.key} className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08] space-y-2">
                  <p className="text-xs font-semibold text-[#f0cf65]">{d.label}</p>
                  {kycDocPreviews[d.key] ? (
                    <img
                      src={kycDocPreviews[d.key]}
                      alt={d.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-contain rounded-lg bg-black"
                    />
                  ) : (
                    <div className="h-24 flex items-center justify-center text-xs text-slate-500 border border-dashed border-white/[0.08] rounded-lg">
                      Not uploaded or preview loading
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-3 border-t border-white/[0.08]">
              <button
                onClick={() =>
                  setPendingProposal({
                    actionType: 'KYC_REQUEST_REUPLOAD',
                    targetType: 'kyc',
                    targetId: inspectedKyc.userId,
                    title: `Request KYC Re-upload · ${inspectedKyc.email}`,
                    explanation: `Requests corrected KYC documents from ${inspectedKyc.fullName} (${inspectedKyc.email}).`,
                    consequences: 'Keeps distribution services locked until user submits updated identity files.',
                    proposedChanges: { userId: inspectedKyc.userId, kycStatus: 'Reupload Required' },
                    payload: {},
                    requiresReason: true
                  })
                }
                className="h-9 px-4 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold"
              >
                Request Re-upload
              </button>
              <button
                onClick={() =>
                  setPendingProposal({
                    actionType: 'KYC_REJECT',
                    targetType: 'kyc',
                    targetId: inspectedKyc.userId,
                    title: `Reject KYC Verification · ${inspectedKyc.email}`,
                    explanation: `Rejects submitted KYC verification for ${inspectedKyc.fullName} (${inspectedKyc.email}).`,
                    consequences: 'Locks distribution services and displays rejection reason on the artist profile.',
                    proposedChanges: { userId: inspectedKyc.userId, kycStatus: 'Rejected' },
                    payload: {},
                    requiresReason: true
                  })
                }
                className="h-9 px-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold"
              >
                Reject KYC
              </button>
              <button
                onClick={() =>
                  setPendingProposal({
                    actionType: 'KYC_APPROVE',
                    targetType: 'kyc',
                    targetId: inspectedKyc.userId,
                    title: `Approve KYC & Unlock Services · ${inspectedKyc.email}`,
                    explanation: `Verifies and approves KYC documents for ${inspectedKyc.fullName} (${inspectedKyc.email}).`,
                    consequences: 'Unlocks full music distribution & payout eligibility for this artist account.',
                    proposedChanges: { userId: inspectedKyc.userId, kycStatus: 'Approved', servicesUnlocked: true },
                    payload: {}
                  })
                }
                className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
              >
                Approve KYC
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Release Inspector & Metadata Correction Modal */}
      {inspectedRelease && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-3xl w-full max-h-[88vh] overflow-y-auto rounded-2xl bg-[#111319] border border-[#d4af37]/30 p-5 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-white">{inspectedRelease.title}</h3>
                <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  {inspectedRelease.artist} · Label: {inspectedRelease.label} · UPC: {inspectedRelease.upc || 'Pending'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setEditingMetadata(v => !v)}
                  className="h-8 px-3 rounded-lg bg-[#090a0e] border border-[#d4af37]/40 text-xs text-[#f0cf65] inline-flex items-center gap-1.5"
                >
                  <Pencil className="w-3.5 h-3.5" /> {editingMetadata ? 'View Details' : 'Correct Metadata'}
                </button>
                <button
                  onClick={() => setInspectedRelease(null)}
                  className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs text-slate-300 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>

            {editingMetadata ? (
              <div className="p-4 rounded-xl bg-[#090a0e] border border-white/[0.08] space-y-3 text-xs">
                <p className="font-semibold text-[#f0cf65]">Metadata Correction (Owner Approval Required)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 mb-1.5">Release Title</label>
                    <input
                      type="text"
                      value={metadataForm.title}
                      onChange={e => setMetadataForm({ ...metadataForm, title: e.target.value })}
                      className="w-full h-9 px-3 rounded-xl bg-[#111319] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1.5">Primary Artist</label>
                    <input
                      type="text"
                      value={metadataForm.artist}
                      onChange={e => setMetadataForm({ ...metadataForm, artist: e.target.value })}
                      className="w-full h-9 px-3 rounded-xl bg-[#111319] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1.5">UPC Code</label>
                    <input
                      type="text"
                      value={metadataForm.upc}
                      onChange={e => setMetadataForm({ ...metadataForm, upc: e.target.value })}
                      className="w-full h-9 px-3 rounded-xl bg-[#111319] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1.5">Record Label</label>
                    <input
                      type="text"
                      value={metadataForm.label}
                      onChange={e => setMetadataForm({ ...metadataForm, label: e.target.value })}
                      className="w-full h-9 px-3 rounded-xl bg-[#111319] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1.5">Primary Genre</label>
                    <input
                      type="text"
                      value={metadataForm.primaryGenre}
                      onChange={e => setMetadataForm({ ...metadataForm, primaryGenre: e.target.value })}
                      className="w-full h-9 px-3 rounded-xl bg-[#111319] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1.5">Language</label>
                    <input
                      type="text"
                      value={metadataForm.language}
                      onChange={e => setMetadataForm({ ...metadataForm, language: e.target.value })}
                      className="w-full h-9 px-3 rounded-xl bg-[#111319] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1.5">Release Date</label>
                    <input
                      type="text"
                      value={metadataForm.releaseDate}
                      onChange={e => setMetadataForm({ ...metadataForm, releaseDate: e.target.value })}
                      className="w-full h-9 px-3 rounded-xl bg-[#111319] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1.5">Territories</label>
                    <input
                      type="text"
                      value={metadataForm.territories}
                      onChange={e => setMetadataForm({ ...metadataForm, territories: e.target.value })}
                      className="w-full h-9 px-3 rounded-xl bg-[#111319] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    onClick={() =>
                      setPendingProposal({
                        actionType: 'RELEASE_METADATA_UPDATE',
                        targetType: 'release',
                        targetId: inspectedRelease.id,
                        title: `Correct Release Metadata · ${inspectedRelease.title}`,
                        explanation: `Updates catalog metadata fields (Title, Artist, UPC, Genre, Language, Territories) for release ${inspectedRelease.id}.`,
                        consequences: 'Writes metadata changes directly to artist dashboard storage and logs correction history.',
                        proposedChanges: metadataForm,
                        payload: { updates: metadataForm }
                      })
                    }
                    className="h-9 px-4 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] font-semibold"
                  >
                    Save Metadata Changes
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {(inspectedRelease.artworkUrl || inspectedRelease.coverUrl) ? (
                    <img
                      src={inspectedRelease.artworkUrl || inspectedRelease.coverUrl}
                      alt={inspectedRelease.title}
                      referrerPolicy="no-referrer"
                      className="w-40 h-40 object-cover rounded-xl border border-white/[0.08]"
                    />
                  ) : (
                    <div className="w-40 h-40 rounded-xl bg-[#090a0e] border border-white/[0.08] flex flex-col items-center justify-center text-slate-500 gap-1.5">
                      <Disc3 className="w-8 h-8 text-[#d4af37]/60" />
                      <span>No Artwork Uploaded</span>
                    </div>
                  )}
                  <div className="space-y-2 text-slate-300">
                    <p>
                      <span className="text-slate-500">Copyright:</span> © {inspectedRelease.copyrightYear} {inspectedRelease.copyrightOwner}
                    </p>
                    <p>
                      <span className="text-slate-500">Recording Owner:</span> ℗ {inspectedRelease.recordingOwner}
                    </p>
                    <p>
                      <span className="text-slate-500">Territories:</span> {inspectedRelease.territories}
                    </p>
                    <p>
                      <span className="text-slate-500">Language / Genre:</span> {inspectedRelease.language} / {inspectedRelease.primaryGenre}
                    </p>
                    <p className="tabular-nums">
                      <span className="text-slate-500">Release Date:</span> {inspectedRelease.releaseDate || '—'}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-[#f0cf65]">Tracks ({inspectedRelease.tracks?.length || 0})</h4>
                  {(inspectedRelease.tracks || []).map((t: any, idx: number) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08] space-y-2 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold text-white">
                          {t.trackNumber}. {t.title} {t.explicit ? '[E]' : ''}
                        </span>
                        <span className="text-slate-400 tabular-nums shrink-0">ISRC: {t.isrc || 'Auto'}</span>
                      </div>
                      {t.audioFileUrl && <audio controls src={apiUrl(t.audioFileUrl)} className="w-full h-8" />}
                    </div>
                  ))}
                </div>

                {Array.isArray(inspectedRelease.metadataHistory) && inspectedRelease.metadataHistory.length > 0 && (
                  <div className="space-y-2 text-xs text-slate-400">
                    <p className="font-semibold text-[#f0cf65]">Metadata Audit History</p>
                    {inspectedRelease.metadataHistory.slice(0, 5).map((mh: any, idx: number) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-[#090a0e] border border-white/[0.08] tabular-nums">
                        {new Date(mh.updatedAt).toLocaleString('en-IN')} by {mh.updatedBy}: {Object.keys(mh.changes || {}).join(', ')}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-white/[0.08]">
              <button
                onClick={() =>
                  setPendingProposal({
                    actionType: 'RELEASE_REQUEST_CORRECTIONS',
                    targetType: 'release',
                    targetId: inspectedRelease.id,
                    title: `Request Corrections · ${inspectedRelease.title}`,
                    explanation: `Marks release "${inspectedRelease.title}" as Changes Requested with correction notes.`,
                    consequences: 'Artist must edit and resubmit metadata/audio before delivery.',
                    proposedChanges: { releaseId: inspectedRelease.id, newStatus: 'Changes Requested' },
                    payload: {},
                    requiresReason: true
                  })
                }
                className="h-9 px-4 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold"
              >
                Request Corrections
              </button>
              <button
                onClick={() =>
                  setPendingProposal({
                    actionType: 'RELEASE_REJECT',
                    targetType: 'release',
                    targetId: inspectedRelease.id,
                    title: `Reject Release · ${inspectedRelease.title}`,
                    explanation: `Marks release "${inspectedRelease.title}" as Rejected and notifies owner ${inspectedRelease.ownerEmail}.`,
                    consequences: 'Release is withheld from distribution; artist can view reason and appeal.',
                    proposedChanges: { releaseId: inspectedRelease.id, newStatus: 'Rejected' },
                    payload: {},
                    requiresReason: true
                  })
                }
                className="h-9 px-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold"
              >
                Reject Release
              </button>
              <button
                onClick={() =>
                  setPendingProposal({
                    actionType: 'RELEASE_APPROVE',
                    targetType: 'release',
                    targetId: inspectedRelease.id,
                    title: `Approve Release · ${inspectedRelease.title}`,
                    explanation: `Approves release "${inspectedRelease.title}" for catalog distribution.`,
                    consequences: 'Updates database status to Approved and dispatches artist approval notification.',
                    proposedChanges: { releaseId: inspectedRelease.id, newStatus: 'Approved' },
                    payload: {}
                  })
                }
                className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
              >
                Approve Release
              </button>
              <button
                onClick={() =>
                  setPendingProposal({
                    actionType: 'RELEASE_PUBLISH',
                    targetType: 'release',
                    targetId: inspectedRelease.id,
                    title: `Mark Distributed · ${inspectedRelease.title}`,
                    explanation: `Marks release "${inspectedRelease.title}" as Distributed across selected DSP platforms.`,
                    consequences: 'Updates database status to Distributed and records distribution timestamp.',
                    proposedChanges: { releaseId: inspectedRelease.id, newStatus: 'Distributed' },
                    payload: {}
                  })
                }
                className="h-9 px-4 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] text-xs font-semibold"
              >
                Mark Distributed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Modal */}
      {invoiceModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-[#111319] border border-[#d4af37]/30 p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex justify-between items-center border-b border-white/[0.08] pb-3.5">
              <h3 className="text-sm font-semibold text-[#f0cf65]">Tax Invoice — Naadferry Music Distribution</h3>
              <button
                onClick={() => setInvoiceModal(null)}
                className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 hover:text-white"
              >
                Close
              </button>
            </div>
            <div className="space-y-2 text-slate-300 tabular-nums">
              <p><span className="text-slate-500">Order ID:</span> {invoiceModal.orderId}</p>
              <p><span className="text-slate-500">Payment ID:</span> {invoiceModal.paymentId || 'N/A'}</p>
              <p>
                <span className="text-slate-500">Customer:</span> {invoiceModal.userName} ({invoiceModal.userEmail})
              </p>
              <p><span className="text-slate-500">Plan:</span> {invoiceModal.planName}</p>
              <p>
                <span className="text-slate-500">Amount:</span>{' '}
                {formatCurrencyAmount(Number(invoiceModal.amount || 0), (invoiceModal.currency || 'INR') as 'INR' | 'USD')}{' '}
                {invoiceModal.currency || 'INR'}
              </p>
              <p><span className="text-slate-500">Gateway:</span> {invoiceModal.gateway || (invoiceModal.currency === 'USD' ? 'PAYPAL' : 'RAZORPAY')}</p>
              <p><span className="text-slate-500">Country / Region:</span> {invoiceModal.artistCountry || '—'} ({invoiceModal.region || (invoiceModal.currency === 'USD' ? 'INTERNATIONAL' : 'INDIA')})</p>
              <p><span className="text-slate-500">Status:</span> <span className="capitalize">{invoiceModal.status}</span></p>
              <p><span className="text-slate-500">Date:</span> {new Date(invoiceModal.paidAt || invoiceModal.createdAt).toLocaleString('en-IN')}</p>
            </div>
          </div>
        </div>
      )}

      {/* Support Reply, Priority & Assignment Modal */}
      {replyModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-[#111319] border border-[#d4af37]/30 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white truncate">Respond · {replyModal.title}</h3>
              <button
                onClick={handleAiDraftSupportReply}
                disabled={draftingAiReply}
                className="h-8 px-3 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/40 text-xs font-medium text-[#f0cf65] inline-flex items-center gap-1.5 shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {draftingAiReply ? 'Drafting...' : 'AI Draft Reply'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Ticket Status</label>
                <select
                  value={replyStatus}
                  onChange={e => setReplyStatus(e.target.value as any)}
                  className="w-full h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-white"
                >
                  <option value="Open">Open</option>
                  <option value="Pending">Pending</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Priority</label>
                <select
                  value={replyPriority}
                  onChange={e => setReplyPriority(e.target.value as any)}
                  className="w-full h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-white"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Assigned Desk / Owner</label>
              <input
                type="text"
                value={replyAssignedTo}
                onChange={e => setReplyAssignedTo(e.target.value)}
                placeholder="e.g., Super Admin Desk, Royalty Desk..."
                className="w-full h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-xs text-white"
              />
            </div>

            <textarea
              rows={5}
              value={replyText}
              onChange={e => setReplyText(e.target.value)}
              placeholder="Write official response (AI never sends replies without your review)..."
              className="w-full p-3 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/60 outline-none text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setReplyModal(null)}
                className="h-9 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleSupportReplyConfirm}
                className="h-9 px-4 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] text-xs font-semibold"
              >
                Send Response
              </button>
            </div>
          </div>
        </div>
      )}
      <OtpEmailPreviewModal
        isOpen={otpPreviewOpen}
        onClose={() => setOtpPreviewOpen(false)}
        token={token}
      />
    </div>
  );
};
