import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthView } from './components/auth/AuthView';
import { Sidebar } from './components/layout/Sidebar';
import { TopNav } from './components/layout/TopNav';
import { ToastContainer } from './components/ui/Primitives';
import { DashboardPage } from './components/pages/DashboardPage';
import { AnalyticsPage } from './components/pages/AnalyticsPage';
import { ContentPlannerPage } from './components/pages/ContentPlannerPage';
import { CreatePostPage } from './components/pages/CreatePostPage';
import { ScheduledPostsPage } from './components/pages/ScheduledPostsPage';
import { ContentLibraryPage } from './components/pages/ContentLibraryPage';
import { AIStudioPage } from './components/pages/AIStudioPage';
import { SocialAccountsPage } from './components/pages/SocialAccountsPage';
import { ClientsPage } from './components/pages/ClientsPage';
import { TasksPage } from './components/pages/TasksPage';
import { TeamPage } from './components/pages/TeamPage';
import { ReportsPage } from './components/pages/ReportsPage';
import { SuperAdminPage } from './components/pages/SuperAdminPage';
import { WorkspaceSettingsPage } from './components/pages/SettingsPages';
import { CampaignsPage } from './components/pages/CampaignsPage';
import { ApprovalsPage } from './components/pages/ApprovalsPage';
import { NotificationsPage } from './components/pages/NotificationsPage';
import { BillingPage } from './components/pages/BillingPage';
import { ClientPortalPage } from './components/pages/ClientPortalPage';

const AuthenticatedShell: React.FC = () => {
  const {
    isAuthenticated,
    authLoading,
    isPasswordRecovery,
    activeRoute,
    isClientPortal,
    isDeactivated,
    signOut,
    toasts,
    dismissToast,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F5F0E6] flex items-center justify-center">
        <div className="sf-card px-8 py-6 text-center space-y-2">
          <div className="w-8 h-8 rounded-lg bg-[#49372F] text-[#FFFDF7] flex items-center justify-center font-semibold text-xs mx-auto">
            P
          </div>
          <p className="text-xs text-[#81766B]">Loading PLANNER...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || isPasswordRecovery) {
    return (
      <>
        <AuthView />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (isDeactivated) {
    return (
      <div className="min-h-screen bg-[#F5F0E6] flex items-center justify-center p-4">
        <div className="sf-card max-w-md w-full p-6 text-center space-y-3">
          <h2 className="sf-section-title">Account Deactivated</h2>
          <p className="text-xs text-[#81766B]">
            Your workspace access has been deactivated by a Super Admin. Contact your administrator to reactivate your account.
          </p>
          <button type="button" onClick={() => signOut()} className="sf-btn-primary text-xs">
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    if (
      isClientPortal &&
      !['client-portal', 'planner', 'approvals', 'content-library', 'reports', 'analytics', 'notifications', 'billing', 'settings'].includes(activeRoute)
    ) {
      return <ClientPortalPage />;
    }

    switch (activeRoute) {
      case 'client-portal':
        return <ClientPortalPage />;
      case 'dashboard':
        return isClientPortal ? <ClientPortalPage /> : <DashboardPage />;
      case 'clients':
        return <ClientsPage initialDisplayMode="cards" />;
      case 'company-management':
        return <ClientsPage initialDisplayMode="table" />;
      case 'planner':
        return <ContentPlannerPage />;
      case 'create-post':
        return <CreatePostPage />;
      case 'scheduled-posts':
        return <ScheduledPostsPage />;
      case 'social-accounts':
        return <SocialAccountsPage />;
      case 'content-library':
        return <ContentLibraryPage />;
      case 'campaigns':
        return <CampaignsPage />;
      case 'approvals':
        return <ApprovalsPage />;
      case 'ai-studio':
        return <AIStudioPage />;
      case 'team':
        return <TeamPage />;
      case 'tasks':
        return <TasksPage initialDisplayMode="kanban" />;
      case 'task-calendar':
        return <TasksPage initialDisplayMode="calendar" />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'reports':
        return <ReportsPage />;
      case 'super-admin':
        return <SuperAdminPage initialTab="overview" />;
      case 'user-management':
        return <SuperAdminPage initialTab="team" />;
      case 'notifications':
        return <NotificationsPage />;
      case 'security':
        return <SuperAdminPage initialTab="security" />;
      case 'billing':
        return <BillingPage />;
      case 'settings':
        return <WorkspaceSettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F0E6] text-[#302720] flex">
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopNav onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 sm:p-7 max-w-[1520px] w-full mx-auto">
          <div key={activeRoute} className="sf-page-enter">
            {renderPage()}
          </div>
        </main>
      </div>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <AuthenticatedShell />
    </AppProvider>
  );
}

export default App;
