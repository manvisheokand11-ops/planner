import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Building2,
  Calendar,
  Check,
  CheckCheck,
  ChevronDown,
  Eye,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { DateRangePreset, NavRoute } from '../../types';

const ROUTE_TITLES: Record<NavRoute, string> = {
  dashboard: 'Dashboard',
  'client-portal': 'Client Portal',
  clients: 'Companies',
  'company-management': 'Company Management',
  planner: 'Content Calendar',
  'create-post': 'Create Post',
  'scheduled-posts': 'Scheduled Posts',
  'social-accounts': 'Social Accounts',
  'content-library': 'Content Library',
  campaigns: 'Campaign Management',
  approvals: 'Approval Management',
  'ai-studio': 'AI Content Ideas',
  team: 'Team Members',
  tasks: 'All Tasks',
  'task-calendar': 'Task Calendar',
  analytics: 'Analytics',
  reports: 'Analytics & Reports',
  'super-admin': 'Super Admin Portal',
  'user-management': 'User Management',
  notifications: 'Notifications',
  security: 'Security & Access Control',
  billing: 'Billing & Invoices',
  settings: 'App Settings',
};

export const TopNav: React.FC<{ onOpenMobileMenu: () => void }> = ({ onOpenMobileMenu }) => {
  const {
    activeRoute,
    navigate,
    globalSearch,
    setGlobalSearch,
    dateRange,
    setDateRange,
    clients,
    activeClientId,
    setActiveClientId,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    isSuperAdmin,
    isClientPortal,
    canManageCompany,
    viewAsClientId,
    exitClientPreview,
    user,
    signOut,
  } = useApp();

  const [companyMenuOpen, setCompanyMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const companyRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      const target = e.target as Node;
      if (companyRef.current && !companyRef.current.contains(target)) {
        setCompanyMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const title = ROUTE_TITLES[activeRoute];
  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const activeCompany = clients.find((c) => c.id === activeClientId) || null;
  const displayName = user.full_name?.trim() || 'Workspace Member';

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {viewAsClientId && activeCompany && (
        <div className="bg-[#EEEEEE] border-b border-[#D4D4D4] px-4 sm:px-7 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#333333] font-medium">
            <Eye className="w-3.5 h-3.5 text-[#171717]" />
            <span>
              Previewing Workspace as Client: <strong className="text-[#171717]">{activeCompany.name}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={exitClientPreview}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFFFFF] border border-[#D4D4D4] text-[#171717] hover:bg-[#FAFAFA] font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#171717]" />
            <span>Return to Super Admin Portal</span>
          </button>
        </div>
      )}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E5E5E5] px-4 sm:px-7 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Mobile Menu + Current Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] text-[#171717]"
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <h1 className="text-base sm:text-lg font-semibold text-[#171717] tracking-tight truncate">
            {title}
          </h1>
        </div>

        {/* Right: Company Selector, Search, Date Filter, Notifications, User Profile */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Company Selector */}
          <div ref={companyRef} className="relative">
            <button
              type="button"
              disabled={Boolean(viewAsClientId) || isClientPortal}
              onClick={() => {
                setCompanyMenuOpen((o) => !o);
                setNotifOpen(false);
                setProfileOpen(false);
              }}
              className="sf-input px-3 py-1.5 text-xs font-medium flex items-center gap-2 hover:bg-[#FAFAFA] disabled:opacity-80 transition-colors max-w-[200px]"
            >
              <Building2 className="w-3.5 h-3.5 text-[#525252] shrink-0" />
              <span className="truncate text-[#171717]">
                {activeCompany ? activeCompany.name : 'All Companies'}
              </span>
              {!viewAsClientId && !isClientPortal && <ChevronDown className="w-3.5 h-3.5 text-[#525252] shrink-0" />}
            </button>

            {companyMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-64 bg-[#FFFFFF] border border-[#E5E5E5] rounded-xl shadow-lg p-1.5 z-40">
                <button
                  type="button"
                  onClick={() => {
                    setActiveClientId('all');
                    setCompanyMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-left text-xs flex items-center justify-between ${
                    activeClientId === 'all' ? 'bg-[#EEEEEE] text-[#171717] font-medium' : 'hover:bg-[#FAFAFA] text-[#171717]'
                  }`}
                >
                  <span>All Companies ({clients.length})</span>
                  {activeClientId === 'all' && <Check className="w-3.5 h-3.5 text-[#171717]" />}
                </button>
                <div className="my-1 border-t border-[#E5E5E5]" />
                {clients.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveClientId(c.id);
                      setCompanyMenuOpen(false);
                    }}
                    className={`w-full px-3 py-2 rounded-lg text-left text-xs flex items-center justify-between ${
                      activeClientId === c.id ? 'bg-[#EEEEEE] text-[#171717] font-medium' : 'hover:bg-[#FAFAFA] text-[#171717]'
                    }`}
                  >
                    <span className="truncate">{c.name}</span>
                    {activeClientId === c.id && <Check className="w-3.5 h-3.5 text-[#171717]" />}
                  </button>
                ))}
                {canManageCompany && (
                  <div className="mt-1 pt-1 border-t border-[#E5E5E5]">
                    <button
                      type="button"
                      onClick={() => {
                        setCompanyMenuOpen(false);
                        navigate('clients');
                      }}
                      className="w-full px-3 py-1.5 rounded-lg text-xs text-[#171717] hover:bg-[#FAFAFA] flex items-center gap-1.5 font-medium"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#525252]" />
                      <span>Manage Companies</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Search */}
          <div className="relative hidden md:block w-48 lg:w-56">
            <Search className="w-3.5 h-3.5 text-[#525252] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search..."
              className="sf-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>

          {/* Date Filter */}
          <div className="relative hidden sm:flex items-center">
            <Calendar className="w-3.5 h-3.5 text-[#525252] absolute left-2.5 pointer-events-none" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangePreset)}
              className="sf-input pl-8 pr-6 py-1.5 text-xs appearance-none cursor-pointer"
              aria-label="Date filter"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="12m">Last 12 months</option>
            </select>
          </div>

          {/* Notifications */}
          <div ref={notifRef} className="relative">
            <button
              onClick={() => {
                setNotifOpen(!notifOpen);
                setProfileOpen(false);
                setCompanyMenuOpen(false);
              }}
              className="relative w-8 h-8 rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] hover:bg-[#FAFAFA] flex items-center justify-center transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 text-[#525252]" strokeWidth={1.6} />
              {unreadNotifs > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#171717] text-white text-[10px] font-semibold flex items-center justify-center">
                  {unreadNotifs}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-[#FFFFFF] border border-[#E5E5E5] rounded-xl shadow-lg overflow-hidden z-40">
                <div className="px-4 py-2.5 border-b border-[#E5E5E5] flex items-center justify-between bg-[#F5F5F5]">
                  <span className="text-xs font-semibold text-[#171717]">Notifications</span>
                  <button
                    onClick={markAllNotificationsRead}
                    className="text-[11px] text-[#171717] hover:text-[#333333] flex items-center gap-1"
                  >
                    <CheckCheck className="w-3 h-3 text-[#525252]" />
                    Mark all read
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[#E5E5E5]">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-xs text-[#525252] text-center">No notifications.</p>
                  ) : (
                    notifications.slice(0, 6).map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifOpen(false);
                          if (n.route) {
                            navigate(n.route);
                          } else if (n.task_id) {
                            navigate('tasks');
                          } else if (n.post_id) {
                            navigate('approvals');
                          }
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-[#FAFAFA] transition-colors ${
                          !n.read ? 'bg-[#EEEEEE]/50' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium text-[#171717]">{n.title}</p>
                          {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-[#171717] mt-1 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[#525252] mt-0.5">{n.description}</p>
                      </button>
                    ))
                  )}
                </div>
                <div className="px-4 py-2 border-t border-[#E5E5E5] bg-[#F5F5F5] text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate('notifications');
                    }}
                    className="text-[11px] font-medium text-[#171717] hover:text-[#333333]"
                  >
                    Open Notifications Center
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* User Profile Menu */}
          <div ref={profileRef} className="relative">
            <button
              onClick={() => {
                setProfileOpen(!profileOpen);
                setNotifOpen(false);
                setCompanyMenuOpen(false);
              }}
              className="w-8 h-8 rounded-full bg-[#EEEEEE] border border-[#D4D4D4] text-[#171717] text-[11px] font-semibold flex items-center justify-center hover:bg-[#E5E5E5] transition-colors"
              aria-label="User profile"
            >
              {initials || 'P'}
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-[#FFFFFF] border border-[#E5E5E5] rounded-xl shadow-lg p-1.5 z-40">
                <div className="px-3 py-2 border-b border-[#E5E5E5] mb-1">
                  <p className="text-xs font-semibold text-[#171717] truncate">{displayName}</p>
                  <p className="text-[11px] text-[#525252] truncate">{user.email}</p>
                </div>
                {isSuperAdmin && !viewAsClientId && (
                  <button
                    onClick={() => {
                      navigate('super-admin');
                      setProfileOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-lg text-xs text-[#171717] hover:bg-[#FAFAFA] flex items-center gap-2"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#525252]" />
                    <span>Super Admin Portal</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    navigate('settings');
                    setProfileOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-lg text-xs text-[#171717] hover:bg-[#FAFAFA] flex items-center gap-2"
                >
                  <User className="w-3.5 h-3.5 text-[#525252]" />
                  <span>Profile & Settings</span>
                </button>
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    signOut();
                  }}
                  className="w-full px-3 py-2 rounded-lg text-xs text-[#991B1B] hover:bg-[#F5ECEC] flex items-center gap-2 mt-0.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
    </>
  );
};
