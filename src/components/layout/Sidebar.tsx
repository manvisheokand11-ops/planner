import React, { useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { NavRoute } from '../../types';

interface NavGroup {
  label: string;
  items: {
    id: NavRoute;
    label: string;
    shortCode: string;
    badge?: number;
  }[];
}

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  company_manager: 'Company Manager',
  team_member: 'Team Member',
  client: 'Client',
};

export const Sidebar: React.FC<{
  mobileOpen: boolean;
  onCloseMobile: () => void;
}> = ({ mobileOpen, onCloseMobile }) => {
  const {
    activeRoute,
    navigate,
    sidebarCollapsed,
    setSidebarCollapsed,
    clients,
    activeClientId,
    setActiveClientId,
    activeWorkspace,
    isSuperAdmin,
    currentRole,
    isClientPortal,
    viewAsClientId,
    notifications,
    posts,
    user,
    signOut,
  } = useApp();

  const [companyDropdownOpen, setCompanyDropdownOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const activeCompany = clients.find((c) => c.id === activeClientId) || null;
  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const pendingApprovalCount = posts.filter((p) => p.status === 'pending_approval').length;

  const isContentCalendarActive =
    activeRoute === 'planner' ||
    activeRoute === 'create-post' ||
    activeRoute === 'scheduled-posts' ||
    activeRoute === 'social-accounts';

  const isTasksActive = activeRoute === 'tasks' || activeRoute === 'task-calendar';
  const isReportsActive = activeRoute === 'reports' || activeRoute === 'analytics';

  const navGroups: NavGroup[] = isClientPortal
    ? [
        {
          label: 'CLIENT PORTAL',
          items: [
            { id: 'client-portal', label: 'Client Portal', shortCode: 'CP' },
            { id: 'planner', label: 'Content Calendar', shortCode: 'CC' },
            {
              id: 'approvals',
              label: 'Approval Requests',
              shortCode: 'AP',
              badge: pendingApprovalCount || undefined,
            },
            { id: 'content-library', label: 'Brand Assets & Docs', shortCode: 'BA' },
            { id: 'reports', label: 'Reports', shortCode: 'RP' },
            ...(activeWorkspace?.enable_billing
              ? [{ id: 'billing' as NavRoute, label: 'Invoices', shortCode: 'IN' }]
              : []),
          ],
        },
        {
          label: 'ACCOUNT',
          items: [
            {
              id: 'notifications',
              label: 'Notifications',
              shortCode: 'NT',
              badge: unreadNotifCount || undefined,
            },
            { id: 'settings', label: 'Profile & Settings', shortCode: 'ST' },
          ],
        },
      ]
    : [
        {
          label: 'OVERVIEW',
          items: [{ id: 'dashboard', label: 'Dashboard', shortCode: 'DB' }],
        },
        {
          label: 'WORKSPACE MANAGEMENT',
          items: [
            { id: 'clients', label: 'Companies', shortCode: 'CO' },
            { id: 'company-management', label: 'Company Management', shortCode: 'CM' },
          ],
        },
        {
          label: 'CONTENT MANAGEMENT',
          items: [
            { id: 'planner', label: 'Content Calendar', shortCode: 'CC' },
            { id: 'content-library', label: 'Content Library', shortCode: 'CL' },
            { id: 'campaigns', label: 'Campaign Management', shortCode: 'CP' },
            {
              id: 'approvals',
              label: 'Approval Management',
              shortCode: 'AP',
              badge: pendingApprovalCount || undefined,
            },
            { id: 'ai-studio', label: 'AI Content Ideas', shortCode: 'AI' },
          ],
        },
        {
          label: 'TEAM MANAGEMENT',
          items: [
            { id: 'team', label: 'Team Members', shortCode: 'TM' },
            { id: 'tasks', label: 'All Tasks', shortCode: 'TK' },
          ],
        },
        {
          label: 'PERFORMANCE',
          items: [{ id: 'reports', label: 'Analytics & Reports', shortCode: 'AR' }],
        },
        {
          label: 'ADMINISTRATION',
          items: [
            ...(isSuperAdmin && !viewAsClientId
              ? [
                  { id: 'super-admin' as NavRoute, label: 'Super Admin Portal', shortCode: 'SA' },
                  { id: 'user-management' as NavRoute, label: 'User Management', shortCode: 'UM' },
                ]
              : []),
            {
              id: 'notifications',
              label: 'Notifications',
              shortCode: 'NT',
              badge: unreadNotifCount || undefined,
            },
            { id: 'settings', label: 'App Settings', shortCode: 'AS' },
            ...(isSuperAdmin && !viewAsClientId
              ? [{ id: 'security' as NavRoute, label: 'Security & Access Control', shortCode: 'SC' }]
              : []),
            ...(activeWorkspace?.enable_billing
              ? [{ id: 'billing' as NavRoute, label: 'Billing & Invoices', shortCode: 'BL' }]
              : []),
          ],
        },
      ];

  const handleSelectRoute = (id: NavRoute) => {
    navigate(id);
    onCloseMobile();
  };

  const toggleGroup = (label: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const displayName = user.full_name?.trim() || 'Workspace Member';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const roleDisplay = viewAsClientId
    ? 'Client Preview'
    : ROLE_LABELS[currentRole] || 'Team Member';

  const content = (
    <aside
      className={`h-full bg-[#49372F] border-r border-[#5D483E] text-[#FFFDF7] flex flex-col justify-between transition-all duration-200 ${
        sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
      }`}
    >
      <div className="flex-1 flex flex-col min-h-0">
        {/* Brand Header */}
        <div className="px-4 pt-5 pb-4 flex items-center justify-between gap-2">
          <button
            onClick={() => handleSelectRoute('dashboard')}
            className="flex items-center gap-2.5 min-w-0 text-left group"
          >
            <div className="w-7 h-7 rounded-lg bg-[#B99A72] text-[#302720] flex items-center justify-center font-semibold text-[11px] tracking-tight shrink-0 transition-transform duration-150 group-hover:scale-105">
              P
            </div>
            {!sidebarCollapsed && (
              <span className="text-[13px] font-semibold tracking-[0.14em] text-[#FFFDF7] truncate">
                PLANNER
              </span>
            )}
          </button>

          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:flex w-7 h-7 rounded-lg items-center justify-center text-[#D8CCBB] hover:text-[#FFFDF7] hover:bg-[#5A443A] transition-colors shrink-0"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          <button
            onClick={onCloseMobile}
            className="lg:hidden w-7 h-7 rounded-lg flex items-center justify-center text-[#D8CCBB] hover:text-[#FFFDF7] hover:bg-[#5A443A]"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Workspace Selector */}
        {!sidebarCollapsed && (
          <div className="px-3.5 pb-4 mb-3 border-b border-[#5D483E] relative">
            <p className="px-1.5 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#D8CCBB]">
              Active Workspace
            </p>
            <button
              type="button"
              disabled={Boolean(viewAsClientId) || isClientPortal}
              onClick={() => setCompanyDropdownOpen((o) => !o)}
              className="w-full px-3 py-2 rounded-lg bg-[#5A443A] border border-[#6E5549] hover:border-[#B99A72] disabled:opacity-80 flex items-center justify-between gap-2 transition-colors text-left"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Building2 className="w-4 h-4 text-[#B99A72] shrink-0" />
                <span className="text-xs font-medium text-[#FFFDF7] truncate">
                  {activeCompany ? activeCompany.name : 'All Companies'}
                </span>
              </span>
              {!viewAsClientId && !isClientPortal && <ChevronDown className="w-3.5 h-3.5 text-[#D8CCBB] shrink-0" />}
            </button>

            {companyDropdownOpen && !viewAsClientId && (
              <div className="absolute left-3.5 right-3.5 top-full mt-1 z-30 bg-[#FFFDF7] border border-[#D8CCBB] rounded-lg shadow-lg p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveClientId('all');
                    setCompanyDropdownOpen(false);
                  }}
                  className="w-full px-2.5 py-2 rounded-md text-left text-xs flex items-center justify-between hover:bg-[#EAE1D2] text-[#302720] transition-colors"
                >
                  <span>All Companies</span>
                  {activeClientId === 'all' && <Check className="w-3.5 h-3.5 text-[#49372F]" />}
                </button>
                {clients.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveClientId(c.id);
                      setCompanyDropdownOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-md text-left text-xs flex items-center justify-between hover:bg-[#EAE1D2] text-[#302720] transition-colors"
                  >
                    <span className="truncate">{c.name}</span>
                    {activeClientId === c.id && <Check className="w-3.5 h-3.5 text-[#49372F]" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Navigation Groups (Text-First, Iconless Links) */}
        <nav className="flex-1 overflow-y-auto px-3 py-1 space-y-5">
          {navGroups.map((group) => {
            const isGroupCollapsed = !sidebarCollapsed && Boolean(collapsedGroups[group.label]);
            return (
              <div key={group.label}>
                {!sidebarCollapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.label)}
                    className="w-full px-2.5 mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.1em] text-[#C9BA9F] hover:text-[#FFFDF7] transition-colors text-left"
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`w-3 h-3 shrink-0 transition-transform ${
                        isGroupCollapsed ? '-rotate-90' : ''
                      }`}
                    />
                  </button>
                )}

                {!isGroupCollapsed && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const active =
                        activeRoute === item.id ||
                        (item.id === 'planner' && isContentCalendarActive) ||
                        (item.id === 'tasks' && isTasksActive) ||
                        (item.id === 'reports' && isReportsActive);

                      return (
                        <button
                          key={item.id}
                          onClick={() => handleSelectRoute(item.id)}
                          title={sidebarCollapsed ? item.label : undefined}
                          className={`relative w-full flex items-center px-3 py-2 rounded-md text-[13px] transition-all duration-150 ${
                            sidebarCollapsed ? 'justify-center px-1' : 'justify-between text-left'
                          } ${
                            active
                              ? 'bg-[#634C41] text-[#FFFDF7] font-medium border-l-2 border-[#B99A72]'
                              : 'text-[#E4DACB] font-normal hover:bg-[#5A443A] hover:text-[#FFFDF7] border-l-2 border-transparent'
                          }`}
                        >
                          {sidebarCollapsed ? (
                            <span className="text-[11px] font-semibold tracking-wide">
                              {item.shortCode}
                            </span>
                          ) : (
                            <>
                              <span className="truncate flex-1 text-left">{item.label}</span>
                              {item.badge !== undefined && item.badge > 0 && (
                                <span className="ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#B99A72] text-[#302720] shrink-0">
                                  {item.badge}
                                </span>
                              )}
                            </>
                          )}
                          {sidebarCollapsed && item.badge !== undefined && item.badge > 0 && (
                            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#B99A72]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Bottom User Profile & Sign Out */}
      <div className="p-3 border-t border-[#5D483E] space-y-2">
        <button
          onClick={() => handleSelectRoute('settings')}
          title={sidebarCollapsed ? `${displayName} (${roleDisplay})` : undefined}
          className="w-full p-2 rounded-lg bg-[#5A443A] border border-[#6E5549] hover:border-[#B99A72] hover:bg-[#634C41] flex items-center gap-2.5 text-left transition-colors"
        >
          <div className="w-7 h-7 rounded-full bg-[#B99A72] text-[#302720] flex items-center justify-center text-[11px] font-semibold shrink-0">
            {initials || 'P'}
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#FFFDF7] truncate">{displayName}</p>
              <p className="text-[10px] font-medium text-[#D8CCBB] truncate">{roleDisplay}</p>
            </div>
          )}
        </button>

        {!sidebarCollapsed && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSelectRoute('settings')}
              className="flex-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-[#E4DACB] hover:text-[#FFFDF7] hover:bg-[#5A443A] text-center transition-colors"
            >
              Profile
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              className="flex-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-[#F5D0C5] hover:bg-[#634C41] hover:text-[#FFFDF7] flex items-center justify-center gap-1 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-screen sticky top-0 shrink-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="h-full shadow-xl">{content}</div>
          <div className="flex-1 bg-black/35" onClick={onCloseMobile} />
        </div>
      )}
    </>
  );
};
