import React, { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';

import AppLayout from '@/shared/layouts/AppLayout';
import PublicLayout from '@/shared/layouts/PublicLayout';
import AccountSettingsLayout from '@/shared/layouts/AccountSettingsLayout';
import { GuestRoute, ProtectedRoute, RoleGuard, PasswordCallbackPage, AuthCallbackPage } from './guards';
import {
  AccessDeniedPage,
  NotFoundPage,
  ServerErrorPage,
  ServiceUnavailablePage,
  SessionExpiredPage,
} from '@/shared/pages';
import { ErrorBoundaryFallback } from '@/shared/ui/error';

function lazyNamed<K extends string, T extends Record<K, React.ComponentType<any>>>(
  loader: () => Promise<T>,
  exportName: K,
) {
  return lazy(() => loader().then((mod) => ({ default: mod[exportName] })));
}

// Feature Modules (lazy-loaded per route)
const NotificationsPage = lazyNamed(() => import('@/features/notifications/pages/NotificationsPage'), 'NotificationsPage');
const LandingPage = lazyNamed(() => import('@/features/auth'), 'LandingPage');
const RegisterPage = lazyNamed(() => import('@/features/auth'), 'RegisterPage');
const LoginPage = lazyNamed(() => import('@/features/auth'), 'LoginPage');
const PasswordRecoveryPage = lazyNamed(() => import('@/features/auth'), 'PasswordRecoveryPage');
const FaqPage = lazyNamed(() => import('@/features/auth'), 'FaqPage');
const ContactPage = lazyNamed(() => import('@/features/auth'), 'ContactPage');
const ResetPasswordPage = lazyNamed(() => import('@/features/auth'), 'ResetPasswordPage');
const VerifyEmailPage = lazyNamed(() => import('@/features/auth'), 'VerifyEmailPage');
const ProspectInvitationPage = lazyNamed(() => import('@/features/auth'), 'ProspectInvitationPage');
const DocsPage = lazyNamed(() => import('@/features/docs'), 'DocsPage');
const WorkspaceDocsPage = lazyNamed(() => import('@/features/docs'), 'WorkspaceDocsPage');

const ProfileInfoPage = lazyNamed(() => import('@/features/account'), 'ProfileInfoPage');
const CompanyLegalProfilePage = lazyNamed(() => import('@/features/account'), 'CompanyLegalProfilePage');
const CustomerContractsPage = lazyNamed(() => import('@/features/account'), 'CustomerContractsPage');
const PreferencesPage = lazyNamed(() => import('@/features/account'), 'PreferencesPage');
const ChangePasswordPage = lazyNamed(() => import('@/features/account'), 'ChangePasswordPage');
const TwoFactorAuthenticationPage = lazyNamed(() => import('@/features/account'), 'TwoFactorAuthenticationPage');
const ActiveSessionsPage = lazyNamed(() => import('@/features/account'), 'ActiveSessionsPage');

const ModernizationDashboardPage = lazyNamed(() => import('@/features/projects'), 'ModernizationDashboardPage');
const ProjectsListPage = lazyNamed(() => import('@/features/projects'), 'ProjectsListPage');
const ProjectOverviewPage = lazyNamed(() => import('@/features/projects'), 'ProjectOverviewPage');
const CreateProjectPage = lazyNamed(() => import('@/features/projects'), 'CreateProjectPage');
const DeleteProjectPage = lazyNamed(() => import('@/features/projects'), 'DeleteProjectPage');

const UploadSourcePage = lazyNamed(() => import('@/features/screens'), 'UploadSourcePage');
const ScreensListPage = lazyNamed(() => import('@/features/screens'), 'ScreensListPage');
const DataMigrationPage = lazyNamed(() => import('@/features/data-migration/pages/DataMigrationPage'), 'DataMigrationPage');

const ConvertScreenPage = lazyNamed(() => import('@/features/conversion/pages/ConvertScreenPage'), 'ConvertScreenPage');
const BulkConvertPage = lazyNamed(() => import('@/features/conversion/pages/BulkConvertPage'), 'BulkConvertPage');
const ResultInspectionPage = lazyNamed(() => import('@/features/conversion/pages/ResultInspectionPage'), 'ResultInspectionPage');
const VersionHistoryPage = lazyNamed(() => import('@/features/conversion/pages/VersionHistoryPage'), 'VersionHistoryPage');
const PreviewStudioPage = lazyNamed(() => import('@/features/conversion/pages/PreviewStudioPage'), 'PreviewStudioPage');
const FieldMappingPage = lazyNamed(() => import('@/features/conversion/pages/FieldMappingPage'), 'FieldMappingPage');
const MethodMappingPage = lazyNamed(() => import('@/features/conversion/pages/MethodMappingPage'), 'MethodMappingPage');
const ExportCodePage = lazyNamed(() => import('@/features/conversion/pages/ExportCodePage'), 'ExportCodePage');
const ReviewFindingsPage = lazyNamed(() => import('@/features/conversion/pages/ReviewFindingsPage'), 'ReviewFindingsPage');
const InitialQualityReviewPage = lazyNamed(() => import('@/features/conversion/pages/InitialQualityReviewPage'), 'InitialQualityReviewPage');

const MeetingSchedulerPage = lazyNamed(() => import('@/features/meetings/pages/MeetingSchedulerPage'), 'MeetingSchedulerPage');
const FeedbackPage = lazyNamed(() => import('@/features/feedback/pages/FeedbackPage'), 'FeedbackPage');
const DiagnosticsPage = lazyNamed(() => import('@/features/diagnostics'), 'DiagnosticsPage');
const Web1WorkspacePreview = lazyNamed(() => import('@/features/preview/Web1WorkspacePreview'), 'Web1WorkspacePreview');

const RequestEnterprisePage = lazyNamed(() => import('@/features/billing'), 'RequestEnterprisePage');
const TrialActivationPage = lazyNamed(() => import('@/features/billing'), 'TrialActivationPage');
const UsageStatsPage = lazyNamed(() => import('@/features/billing'), 'UsageStatsPage');
const ContractDetailPage = lazyNamed(() => import('@/features/billing'), 'ContractDetailPage');
const ContractPreviewPage = lazyNamed(() => import('@/features/billing'), 'ContractPreviewPage');
const InvoicesPage = lazyNamed(() => import('@/features/billing'), 'InvoicesPage');
const InvoicePaymentCheckoutPage = lazyNamed(() => import('@/features/billing'), 'InvoicePaymentCheckoutPage');

const OrganizationProfilePage = lazyNamed(() => import('@/features/organization'), 'OrganizationProfilePage');
const OrganizationMembersPage = lazyNamed(() => import('@/features/organization'), 'OrganizationMembersPage');
const OrganizationTeamsPage = lazyNamed(() => import('@/features/organization'), 'OrganizationTeamsPage');
const OrganizationProjectsPage = lazyNamed(() => import('@/features/organization'), 'OrganizationProjectsPage');
const OrganizationRolesPage = lazyNamed(() => import('@/features/organization'), 'OrganizationRolesPage');
const OrganizationAnalyticsPage = lazyNamed(() => import('@/features/organization'), 'OrganizationAnalyticsPage');
const OrganizationAuditLogsPage = lazyNamed(() => import('@/features/organization'), 'OrganizationAuditLogsPage');


export const router = createBrowserRouter([
  { path: '/auth/callback', element: <AuthCallbackPage />, errorElement: <ErrorBoundaryFallback fullPage /> },
  { path: '/auth/password-callback', element: <PasswordCallbackPage />, errorElement: <ErrorBoundaryFallback fullPage /> },
  { path: '/prospect-invitation', element: <ProspectInvitationPage />, errorElement: <ErrorBoundaryFallback fullPage /> },
  { path: '/session-expired', element: <SessionExpiredPage />, errorElement: <ErrorBoundaryFallback fullPage /> },
  { path: '/500', element: <ServerErrorPage fullPage />, errorElement: <ErrorBoundaryFallback fullPage /> },
  { path: '/503', element: <ServiceUnavailablePage fullPage />, errorElement: <ErrorBoundaryFallback fullPage /> },
  { path: '/forbidden', element: <AccessDeniedPage fullPage />, errorElement: <ErrorBoundaryFallback fullPage /> },
  // Public Routes (Header & Layout for all visitors)
  {
    element: <PublicLayout />,
    errorElement: <ErrorBoundaryFallback fullPage />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/faq', element: <FaqPage /> },
      { path: '/docs', element: <DocsPage /> },
      { path: '/contact', element: <ContactPage /> },
      { path: '/public/contracts/:contractId/sign', element: <ContractDetailPage /> },
      { path: '/public/contracts/:contractId', element: <ContractDetailPage /> },
      { path: '/public/billing/invoices/:invoiceId/pay', element: <InvoicePaymentCheckoutPage /> },
      { path: '/public/billing/contracts/:contractId/pay', element: <ContractDetailPage /> },
    ],
  },

  // Guest-only Routes (login / register / password recovery / email verification)
  {
    element: <GuestRoute />,
    children: [
      { path: '/register', element: <RegisterPage /> },
      { path: '/verify-email', element: <VerifyEmailPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/forgot-password', element: <PasswordRecoveryPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },

  // Authenticated App Routes (Web 1 PoC Workspace)
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          // PoC Workspace Main Entry Points
          { path: '/dashboard', element: <ModernizationDashboardPage /> },
          { path: '/notifications', element: <NotificationsPage /> },
          { path: '/contracts', element: <CustomerContractsPage /> },
          { path: '/workspace-preview', element: <Web1WorkspacePreview /> },
          { path: '/workspace/docs', element: <WorkspaceDocsPage /> },

          { path: '/workspace/contact', element: <MeetingSchedulerPage /> },
          { path: '/meetings', element: <MeetingSchedulerPage /> },
          { path: '/collaboration/feedback', element: <FeedbackPage /> },
          { path: '/projects', element: <ProjectsListPage /> },
          { path: '/projects/:projectId', element: <ProjectOverviewPage /> },

          // Organization Profile & Enterprise Management Routes
          { path: '/settings/organization', element: <OrganizationProfilePage /> },
          { path: '/organization/profile', element: <OrganizationProfilePage /> },
          { path: '/settings/team', element: <OrganizationMembersPage /> },
          { path: '/settings/teams', element: <OrganizationTeamsPage /> },
          { path: '/settings/members', element: <OrganizationMembersPage /> },
          { path: '/organisation/members', element: <OrganizationMembersPage /> },
          { path: '/organization/members', element: <OrganizationMembersPage /> },
          { path: '/organisation/teams', element: <OrganizationTeamsPage /> },
          { path: '/organization/teams', element: <OrganizationTeamsPage /> },
          { path: '/internal-teams', element: <Navigate to="/organization/teams" replace /> },
          { path: '/organisation/projects', element: <OrganizationProjectsPage /> },
          { path: '/organization/projects', element: <OrganizationProjectsPage /> },
          { path: '/settings/roles', element: <OrganizationRolesPage /> },
          { path: '/organisation/roles', element: <OrganizationRolesPage /> },
          { path: '/organization/roles', element: <OrganizationRolesPage /> },
          { path: '/organisation/analytics', element: <OrganizationAnalyticsPage /> },
          { path: '/organization/analytics', element: <OrganizationAnalyticsPage /> },
          { path: '/organisation/audit-logs', element: <OrganizationAuditLogsPage /> },
          { path: '/organization/audit-logs', element: <OrganizationAuditLogsPage /> },

          // Account Security Nested Subroutes (Profile, Preferences, Passwords, etc.)
          {
            element: <AccountSettingsLayout />,
            children: [
              { path: '/account', element: <Navigate to="/account/profile" replace /> },
              { path: '/account/profile', element: <ProfileInfoPage /> },
              { path: '/account/company', element: <CompanyLegalProfilePage /> },
              { path: '/account/company-profile', element: <CompanyLegalProfilePage /> },
              { path: '/account/preferences', element: <PreferencesPage /> },
              { path: '/account/security', element: <Navigate to="/account/security/password" replace /> },
              { path: '/account/security/password', element: <ChangePasswordPage /> },
              { path: '/account/security/2fa', element: <TwoFactorAuthenticationPage /> },
              { path: '/account/security/sessions', element: <ActiveSessionsPage /> },
            ],
          },

          // Enterprise Contracts Management & Unified Contract Details / Signing / Payment View
          { path: '/account/contracts', element: <Navigate to="/contracts" replace /> },
          { path: '/account/contracts/:contractId', element: <ContractDetailPage /> },
          { path: '/account/contracts/:contractId/preview', element: <ContractPreviewPage /> },
          { path: '/account/contracts/:contractId/sign', element: <ContractDetailPage /> },
          { path: '/contracts', element: <CustomerContractsPage /> },
          { path: '/contracts/:contractId', element: <ContractDetailPage /> },
          { path: '/contracts/:contractId/preview', element: <ContractPreviewPage /> },
          { path: '/contracts/:contractId/sign', element: <ContractDetailPage /> },

          // Project & Conversion Pipeline Routes
          { path: '/projects/new', element: <CreateProjectPage /> },
          { path: '/projects/:projectId/upload', element: <UploadSourcePage /> },
          { path: '/projects/:projectId/screens', element: <ScreensListPage /> },
          { path: '/projects/:projectId/screens/:screenId/convert', element: <ConvertScreenPage /> },
          { path: '/projects/:projectId/screens/bulk-convert', element: <BulkConvertPage /> },
          { path: '/projects/:projectId/screens/:screenId/result', element: <ResultInspectionPage /> },
          // UC-31: Review Initial Conversion Quality — allowed for standard users (USER, MEMBER, ENGINEER, ADMIN, OWNER, etc.)
          {
            element: <RoleGuard allowedRoles={['USER', 'MEMBER', 'ENGINEER', 'ADMIN', 'OWNER', 'ENTERPRISE_CUSTOMER', 'ENTERPRISE_ADMIN']} />,
            children: [
              { path: '/projects/:projectId/screens/:screenId/quality-review', element: <InitialQualityReviewPage /> },
            ],
          },
          { path: '/projects/:projectId/screens/:screenId/history', element: <VersionHistoryPage /> },
          { path: '/projects/:projectId/screens/:screenId/preview', element: <PreviewStudioPage /> },
          { path: '/projects/:projectId/screens/:screenId/mapping', element: <FieldMappingPage /> },
          { path: '/projects/:projectId/screens/:screenId/method-mapping', element: <MethodMappingPage /> },
          { path: '/projects/:projectId/screens/:screenId/review', element: <ReviewFindingsPage /> },
          { path: '/projects/:projectId/data-migration', element: <DataMigrationPage /> },
          { path: '/projects/:projectId/export', element: <ExportCodePage /> },
          { path: '/projects/:projectId/diagnostics', element: <DiagnosticsPage /> },
          { path: '/projects/:projectId/delete', element: <DeleteProjectPage /> },

          // Billing & Enterprise Upgrade Routes (UC-32 & UC-35)
          { path: '/billing/usage', element: <UsageStatsPage /> },
          { path: '/billing/upgrade', element: <RequestEnterprisePage /> },
          { path: '/billing/trial', element: <TrialActivationPage /> },
          { path: '/billing/invoices', element: <InvoicesPage /> },
          { path: '/billing/invoices/:invoiceId', element: <InvoicesPage /> },
          { path: '/billing/invoices/:invoiceId/pay', element: <InvoicePaymentCheckoutPage /> },
          { path: '/billing/contracts/:contractId/pay', element: <ContractDetailPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },

  // Fallback Catch-all
  { path: '*', element: <NotFoundPage fullPage />, errorElement: <ErrorBoundaryFallback fullPage /> },
]);
