import React, { useEffect } from 'react';
import { RouterProvider, useRouter } from './context/RouterContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { HomePage } from './pages/HomePage';
import { ServicesPage } from './pages/ServicesPage';
import { PricingPage } from './pages/PricingPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { BlogsPage } from './pages/BlogsPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { LegalPage } from './pages/LegalPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { MusicDistributionAgreementPage } from './pages/MusicDistributionAgreementPage';
import { LoginPage } from './pages/LoginPage';
import { SignUpPage } from './pages/SignUpPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { VerifyOtpPage } from './pages/VerifyOtpPage';
import { DashboardOverviewPage } from './pages/dashboard/DashboardOverviewPage';
import { ReleasesPage } from './pages/dashboard/ReleasesPage';
import {
  MyLabelsPage,
  ProfilePage,
  ReportsPage,
  FinancialPage,
  UserManagementPage,
  SupportPage,
  SubscriptionPlanPage,
  WalletTransactionsPage,
  OthersPage,
  ManageArtistsPage,
  SmartLinksPage,
  OtherRequestsPage,
  AdminDashboardPage
} from './pages/dashboard/DashboardModules';
import { YouTubePage } from './pages/dashboard/YouTubePage';
import { SmartLandingPage } from './pages/SmartLandingPage';
import { DocumentsPage } from './pages/dashboard/DocumentsPage';
import { SuperAdminLoginPage } from './pages/SuperAdminLoginPage';
import { SuperAdminDashboardPage } from './pages/SuperAdminDashboardPage';
import { SeoHead } from './components/common/SeoHead';
import { SeoLandingPage } from './pages/SeoLandingPage';
import { SEO_LANDING_PAGES } from './data/seoLandingPagesData';
import { ApprovalPendingPage } from './pages/dashboard/ApprovalPendingPage';
import { LabelOverviewPage } from './pages/label/LabelOverviewPage';
import {
  LabelArtistRosterPage,
  LabelInviteArtistPage,
  LabelArtistInvitationsPage,
  LabelArtistDetailsPage
} from './pages/label/LabelArtistPages';
import {
  LabelCataloguePage,
  LabelArtistCataloguePage,
  LabelBulkUploadPage,
  LabelBulkMetadataPage
} from './pages/label/LabelCataloguePages';
import {
  LabelArtistRoyaltiesPage,
  LabelRevenueDistributionPage,
  LabelRoyaltyReportsPage,
  LabelPayoutRecordsPage
} from './pages/label/LabelRoyaltyPages';
import {
  LabelTeamMembersPage,
  LabelInviteTeamMemberPage,
  LabelRolesPermissionsPage
} from './pages/label/LabelTeamPages';
import {
  LabelPerformancePage,
  LabelArtistPerformancePage,
  LabelReleasePerformancePage,
  LabelFinancialReportsPage
} from './pages/label/LabelAnalyticsPages';
import {
  LabelRightsManagementPage,
  LabelArtistAgreementsPage,
  LabelRightsAuthorizationPage
} from './pages/label/LabelRightsPages';
import {
  LabelTransferRequestsPage,
  LabelRequestHistoryPage,
  LabelActivityLogPage,
  LabelChangeHistoryPage
} from './pages/label/LabelRequestAuditPages';
import {
  deriveArtistAccessState,
  getLockedArtistRedirectPath,
  getPostLoginRedirectPath,
  isApprovalPendingRouteState,
  isArtistApproved,
  isLabelAccount,
  isPrivilegedUser
} from './utils/artistAccess';

const Redirect: React.FC<{ to: string }> = ({ to }) => {
  const { navigate } = useRouter();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [to, navigate]);
  return (
    <div className="min-h-screen bg-[#070b14] flex items-center justify-center text-xs font-mono text-slate-500">
      Redirecting to login...
    </div>
  );
};

const RouteRenderer: React.FC = () => {
  const { path } = useRouter();
  const { user, token, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070b14] flex items-center justify-center text-xs font-mono text-slate-500">
        Loading Naadferry Music Distribution...
      </div>
    );
  }

  // Protected Label Dashboard Routes (/label & /label/*)
  // Reuses existing Artist Dashboard modules seamlessly inside LabelLayout
  if (path === '/label' || path.startsWith('/label/')) {
    if (!user || !token) {
      return <Redirect to={`/login?redirect=${encodeURIComponent(path)}`} />;
    }

    const cleanPath = path.split('?')[0].replace(/\/+$/, '') || '/label';
    const labelUser = isLabelAccount(user);
    const approved = isArtistApproved(user);
    const accessState = deriveArtistAccessState(user);

    // Always allow profile, approval-pending, and support routes for Label onboarding
    if (cleanPath === '/label/profile') return <ProfilePage />;
    if (cleanPath === '/label/approval-pending') {
      if (approved) return <Redirect to="/label" />;
      if (accessState === 'PROFILE_INCOMPLETE' || accessState === 'REJECTED') {
        return <Redirect to="/label/profile" />;
      }
      return <ApprovalPendingPage />;
    }
    if (cleanPath === '/label/support') return <SupportPage />;

    // Enforce the same Stage 1 Profile + Stage 2 Agreement approval gate for Label accounts
    if (labelUser && !approved) {
      return (
        <Redirect
          to={isApprovalPendingRouteState(accessState) ? '/label/approval-pending' : '/label/profile'}
        />
      );
    }

    // Overview
    if (cleanPath === '/label' || cleanPath === '/label/dashboard') return <LabelOverviewPage />;

    // A. Artist Management
    if (cleanPath === '/label/artists/roster') return <LabelArtistRosterPage />;
    if (cleanPath === '/label/artists/invite') return <LabelInviteArtistPage />;
    if (cleanPath === '/label/artists/invitations') return <LabelArtistInvitationsPage />;
    if (cleanPath === '/label/artists/details') return <LabelArtistDetailsPage />;
    if (cleanPath.startsWith('/label/artists/')) {
      const artistId = decodeURIComponent(cleanPath.replace('/label/artists/', '').split('/')[0] || '');
      return <LabelArtistDetailsPage artistId={artistId || undefined} />;
    }

    // B. Catalogue Management
    if (cleanPath === '/label/catalogue') return <LabelCataloguePage />;
    if (cleanPath === '/label/catalogue/by-artist') return <LabelArtistCataloguePage />;
    if (cleanPath === '/label/catalogue/bulk-upload') return <LabelBulkUploadPage />;
    if (cleanPath === '/label/catalogue/bulk-metadata') return <LabelBulkMetadataPage />;

    // C. Royalty & Revenue
    if (cleanPath === '/label/royalties/by-artist') return <LabelArtistRoyaltiesPage />;
    if (cleanPath === '/label/royalties/distribution') return <LabelRevenueDistributionPage />;
    if (cleanPath === '/label/royalties/reports') return <LabelRoyaltyReportsPage />;
    if (cleanPath === '/label/royalties/payouts') return <LabelPayoutRecordsPage />;

    // D. Team Management
    if (cleanPath === '/label/team/members') return <LabelTeamMembersPage />;
    if (cleanPath === '/label/team/invite') return <LabelInviteTeamMemberPage />;
    if (cleanPath === '/label/team/roles') return <LabelRolesPermissionsPage />;

    // E. Reports & Analytics
    if (cleanPath === '/label/analytics/label') return <LabelPerformancePage />;
    if (cleanPath === '/label/analytics/artists') return <LabelArtistPerformancePage />;
    if (cleanPath === '/label/analytics/releases') return <LabelReleasePerformancePage />;
    if (cleanPath === '/label/analytics/financial') return <LabelFinancialReportsPage />;

    // F. Rights & Agreements
    if (cleanPath === '/label/rights/management') return <LabelRightsManagementPage />;
    if (cleanPath === '/label/rights/agreements') return <LabelArtistAgreementsPage />;
    if (cleanPath === '/label/rights/authorizations') return <LabelRightsAuthorizationPage />;

    // G. Requests & Transfers
    if (cleanPath === '/label/requests/transfer') return <LabelTransferRequestsPage />;
    if (cleanPath === '/label/requests/history') return <LabelRequestHistoryPage />;

    // H. Activity & Audit
    if (cleanPath === '/label/audit/activity') return <LabelActivityLogPage />;
    if (cleanPath === '/label/audit/changes') return <LabelChangeHistoryPage />;

    // Reused Artist Portal Tools rendered inside LabelLayout
    if (cleanPath.startsWith('/label/releases')) return <ReleasesPage />;
    if (cleanPath === '/label/labels') return <MyLabelsPage />;
    if (cleanPath === '/label/profile') return <ProfilePage />;
    if (cleanPath === '/label/reports') return <ReportsPage />;
    if (cleanPath === '/label/financial') return <FinancialPage />;
    if (cleanPath === '/label/subscription') return <SubscriptionPlanPage />;
    if (cleanPath === '/label/wallet-transactions') return <WalletTransactionsPage />;
    if (cleanPath === '/label/youtube') return <YouTubePage />;
    if (cleanPath === '/label/smart-links') return <SmartLinksPage />;
    if (cleanPath === '/label/documents') return <DocumentsPage />;
    if (cleanPath === '/label/support') return <SupportPage />;
    if (cleanPath === '/label/other-requests') return <OtherRequestsPage />;
    if (cleanPath === '/label/others') return <OthersPage />;
    return <LabelOverviewPage />;
  }

  // Protected Dashboard Routes - Strictly redirect unauthenticated users to /login
  // and enforce mandatory Artist Profile completion & Super Admin approval gate
  if (path === '/dashboard' || path.startsWith('/dashboard/')) {
    if (!user || !token) {
      return <Redirect to={`/login?redirect=${encodeURIComponent(path)}`} />;
    }

    // Strictly block Label accounts from entering Artist Dashboard via URL manipulation
    if (isLabelAccount(user)) {
      return <Redirect to={getPostLoginRedirectPath(user)} />;
    }

    const approved = isArtistApproved(user);
    const accessState = deriveArtistAccessState(user);

    // Always allow profile, approval-pending, and support routes
    if (path === '/dashboard/profile') return <ProfilePage />;
    if (path === '/dashboard/approval-pending') {
      if (approved) return <Redirect to="/dashboard" />;
      if (accessState === 'PROFILE_INCOMPLETE' || accessState === 'REJECTED') {
        return <Redirect to="/dashboard/profile" />;
      }
      return <ApprovalPendingPage />;
    }
    if (path === '/dashboard/support') return <SupportPage />;

    // Block ALL other dashboard routes until BOTH Stage 1 profile AND Stage 2 signed agreement approval
    if (!approved && !isPrivilegedUser(user)) {
      return (
        <Redirect
          to={isApprovalPendingRouteState(accessState) ? '/dashboard/approval-pending' : '/dashboard/profile'}
        />
      );
    }

    if (path === '/dashboard/labels') return <MyLabelsPage />;
    if (path.startsWith('/dashboard/releases')) return <ReleasesPage />;
    if (path === '/dashboard/reports') return <ReportsPage />;
    if (path === '/dashboard/financial') return <FinancialPage />;
    if (path === '/dashboard/users') return <UserManagementPage />;
    if (path === '/dashboard/subscription') return <SubscriptionPlanPage />;
    if (path === '/dashboard/wallet-transactions') return <WalletTransactionsPage />;
    if (path === '/dashboard/others') return <OthersPage />;
    if (path === '/dashboard/youtube') return <YouTubePage />;
    if (path === '/dashboard/artists') return <ManageArtistsPage />;
    if (path === '/dashboard/smart-links') return <SmartLinksPage />;
    if (path === '/dashboard/documents') return <DocumentsPage />;
    if (path === '/dashboard/other-requests') return <OtherRequestsPage />;
    return <DashboardOverviewPage />;
  }

  // Dedicated Super Admin Login Portal (strictly separated from Artist /login & /signup)
  if (path === '/super-admin/login' || path === '/admin/login') {
    if (user && token && String(user.role || '').toUpperCase() === 'SUPER_ADMIN') {
      return <Redirect to="/super-admin" />;
    }
    if (user && token && String(user.role || '').toUpperCase() !== 'SUPER_ADMIN') {
      return <Redirect to={getPostLoginRedirectPath(user)} />;
    }
    return <SuperAdminLoginPage />;
  }

  if (path === '/super-admin' || path.startsWith('/super-admin/')) {
    if (!user || !token) {
      return <Redirect to="/super-admin/login" />;
    }
    if (String(user.role || '').toUpperCase() !== 'SUPER_ADMIN') {
      return <Redirect to={getPostLoginRedirectPath(user)} />;
    }
    return <SuperAdminDashboardPage />;
  }

  // Admin Routes
  if (path === '/admin' || path.startsWith('/admin/')) {
    if (!user || !token || (user.role !== 'admin' && String(user.role || '').toUpperCase() !== 'SUPER_ADMIN')) {
      return <Redirect to="/super-admin/login" />;
    }
    return <AdminDashboardPage />;
  }

  // Public Smart Link Landing Pages (/link/:slug)
  if (path.startsWith('/link/')) {
    const slug = path.replace(/^\/link\//, '').split('?')[0].split('/')[0];
    return <SmartLandingPage slug={slug} />;
  }

  // Dedicated SEO Topic & India Distribution Landing Pages
  if (SEO_LANDING_PAGES[path]) {
    return <SeoLandingPage config={SEO_LANDING_PAGES[path]} />;
  }

  // Individual Blog Article Routes (/blogs/:slug)
  if (path.startsWith('/blogs/')) {
    const slug = path.replace(/^\/blogs\//, '').split('?')[0].split('/')[0];
    return <BlogsPage articleSlug={slug} />;
  }

  // Public Routes
  if (path === '/services') return <ServicesPage />;
  if (path === '/pricing') return <PricingPage />;
  if (path === '/checkout' || path === '/checkout/success' || path === '/checkout/failure') {
    if (user && token && !isArtistApproved(user) && !isPrivilegedUser(user)) {
      return <Redirect to={getLockedArtistRedirectPath(user)} />;
    }
    return <CheckoutPage />;
  }
  if (path === '/blogs') return <BlogsPage />;
  if (path === '/about') return <AboutPage />;
  if (path === '/contact') return <ContactPage />;
  if (path === '/login') {
    if (user && token) {
      return <Redirect to={getPostLoginRedirectPath(user)} />;
    }
    return <LoginPage />;
  }
  if (path === '/signup') return <SignUpPage />;
  if (path === '/verify-otp') return <VerifyOtpPage />;
  if (path === '/forgot-password') return <ForgotPasswordPage />;

  // Dedicated Public Music Distribution Agreement Webpage (no login required, no acceptance form)
  if (path === '/music-distribution-agreement' || path === '/music-distribution-agreement/') {
    return <MusicDistributionAgreementPage />;
  }

  // Standalone Privacy Policy Route (zero site chrome)
  if (path === '/privacy-policy' || path === '/privacy') {
    return <PrivacyPolicyPage />;
  }

  // Legal & Policy Routes
  if (
    path === '/terms' ||
    path === '/refund-policy' ||
    path === '/cancellation-policy' ||
    path === '/distribution-agreement'
  ) {
    return <LegalPage />;
  }

  // Default Home
  return <HomePage />;
};

export default function App() {
  return (
    <ThemeProvider>
      <RouterProvider>
        <AuthProvider>
          <SeoHead />
          <RouteRenderer />
        </AuthProvider>
      </RouterProvider>
    </ThemeProvider>
  );
}
