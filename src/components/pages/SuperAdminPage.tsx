import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Edit3,
  Eye,
  Lock,
  Plus,
  RotateCcw,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type {
  Client,
  SupportPriority,
  SupportStatus,
  TaskPriority,
  TaskStatus,
  TeamMember,
  TeamRole,
} from '../../types';
import { Badge, ConfirmModal, Modal } from '../ui/Primitives';

type AdminTab =
  | 'overview'
  | 'team'
  | 'companies'
  | 'tasks'
  | 'approvals'
  | 'performance'
  | 'support'
  | 'announcements'
  | 'logs'
  | 'security';

const ROLE_LABELS: Record<TeamRole, string> = {
  super_admin: 'Super Admin',
  company_manager: 'Company Manager',
  team_member: 'Team Member',
  client: 'Client',
};

export const SuperAdminPage: React.FC<{ initialTab?: AdminTab }> = ({
  initialTab = 'overview',
}) => {
  const {
    user,
    isSuperAdmin,
    navigate,
    enterClientPreview,
    allClients,
    allWorkspacePosts,
    allWorkspaceTasks,
    teamMembers,
    activityLogs,
    supportRequests,
    announcements,
    inviteTeamMember,
    updateTeamMember,
    removeTeamMember,
    addClient,
    updateClient,
    addTask,
    updateTask,
    reviewPostApproval,
    updateSupportRequest,
    createAnnouncement,
    deleteAnnouncement,
    exportWorkspaceBackup,
    restoreWorkspaceBackup,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>(initialTab);
  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const todayStr = new Date().toISOString().slice(0, 10);

  // Team modal state
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [memberForm, setMemberForm] = useState({
    full_name: '',
    email: '',
    role: 'team_member' as TeamRole,
    assigned_company_ids: [] as string[],
    password: '',
    status: 'active' as 'active' | 'invited' | 'deactivated',
  });
  const [resetPasswordTarget, setResetPasswordTarget] = useState<TeamMember | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [historyMember, setHistoryMember] = useState<TeamMember | null>(null);

  // Company modal state
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Client | null>(null);
  const [companyForm, setCompanyForm] = useState({
    name: '',
    industry: '',
    location: '',
    description: '',
    brand_voice: '',
    target_audience: '',
    website: '',
    contact_name: '',
    contact_email: '',
    manager_id: '',
    logo_url: '',
  });

  // Task creation modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    client_id: allClients[0]?.id || '',
    assigned_to: teamMembers[0]?.id || '',
    priority: 'medium' as TaskPriority,
    due_date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
  });

  // Support response state
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState<SupportStatus>('in_progress');

  // Announcement form state
  const [annForm, setAnnForm] = useState({
    title: '',
    message: '',
    company_id: '',
    priority: 'medium' as SupportPriority,
  });

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
  } | null>(null);

  // Strict route & role guard
  if (!isSuperAdmin) {
    return (
      <div className="max-w-lg mx-auto mt-12 sf-card p-8 text-center space-y-4">
        <div className="w-11 h-11 rounded-full bg-[#F5E4E1] text-[#9E4738] flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="text-2xl font-semibold text-[#302720] tracking-tight">Access Restricted</h2>
        <p className="text-xs text-[#81766B] leading-relaxed">
          The Super Admin Portal (<code className="bg-[#EAE1D2] px-1 rounded">/super-admin</code>) is
          restricted to users with the <strong>Super Admin</strong> role.
        </p>
        <button onClick={() => navigate('dashboard')} className="sf-btn-primary px-4 py-2 text-xs">
          Return to Dashboard
        </button>
      </div>
    );
  }

  const activeMembersCount = teamMembers.filter((m) => m.status === 'active').length;
  const openTasks = allWorkspaceTasks.filter((t) => t.status !== 'done');
  const overdueTasks = openTasks.filter((t) => t.due_date && t.due_date < todayStr);
  const completedTasks = allWorkspaceTasks.filter((t) => t.status === 'done');

  const workloadRows = useMemo(() => {
    const maxTasks = Math.max(
      1,
      ...teamMembers.map((m) => allWorkspaceTasks.filter((t) => t.assigned_to === m.id).length)
    );
    return teamMembers.map((m) => {
      const assigned = allWorkspaceTasks.filter((t) => t.assigned_to === m.id);
      const completed = assigned.filter((t) => t.status === 'done').length;
      const pending = assigned.filter((t) => t.status !== 'done').length;
      const overdue = assigned.filter(
        (t) => t.status !== 'done' && t.due_date && t.due_date < todayStr
      ).length;
      return {
        member: m,
        assignedCount: assigned.length,
        completed,
        pending,
        overdue,
        workloadPct: Math.round((assigned.length / maxTasks) * 100),
      };
    });
  }, [teamMembers, allWorkspaceTasks, todayStr]);

  const openMemberModal = (member?: TeamMember) => {
    if (member) {
      setEditingMember(member);
      setMemberForm({
        full_name: member.full_name,
        email: member.email,
        role: member.role,
        assigned_company_ids: member.assigned_company_ids || [],
        password: '',
        status: member.status,
      });
    } else {
      setEditingMember(null);
      setMemberForm({
        full_name: '',
        email: '',
        role: 'team_member',
        assigned_company_ids: [],
        password: '',
        status: 'active',
      });
    }
    setMemberModalOpen(true);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberForm.full_name.trim() || !memberForm.email.trim()) {
      pushToast('Missing fields', 'Enter full name and email address.', 'error');
      return;
    }
    if (memberForm.password.trim() && memberForm.password.trim().length < 8) {
      pushToast('Invalid password', 'Password must be at least 8 characters.', 'error');
      return;
    }
    const res = editingMember
      ? await updateTeamMember(editingMember.id, {
          full_name: memberForm.full_name.trim(),
          email: memberForm.email.trim(),
          role: memberForm.role,
          assigned_company_ids: memberForm.assigned_company_ids,
          status: memberForm.status,
          ...(memberForm.password.trim() ? { password: memberForm.password.trim() } : {}),
        })
      : await inviteTeamMember(
          memberForm.full_name.trim(),
          memberForm.email.trim(),
          memberForm.role,
          memberForm.assigned_company_ids,
          null,
          memberForm.password.trim() || undefined
        );
    if (!res.error) {
      setMemberModalOpen(false);
    }
  };

  const handleResetUserPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordTarget) return;
    if (resetPasswordValue.trim().length < 8) {
      pushToast('Invalid password', 'New password must be at least 8 characters.', 'error');
      return;
    }
    const res = await updateTeamMember(resetPasswordTarget.id, {
      password: resetPasswordValue.trim(),
    });
    if (!res.error) {
      setResetPasswordTarget(null);
      setResetPasswordValue('');
    }
  };

  const openCompanyModal = (comp?: Client) => {
    if (comp) {
      setEditingCompany(comp);
      setCompanyForm({
        name: comp.name,
        industry: comp.industry,
        location: comp.location || '',
        description: comp.description || '',
        brand_voice: comp.brand_voice || '',
        target_audience: comp.target_audience || '',
        website: comp.website || '',
        contact_name: comp.contact_name,
        contact_email: comp.contact_email,
        manager_id: comp.manager_id || '',
        logo_url: comp.logo_url || '',
      });
    } else {
      setEditingCompany(null);
      setCompanyForm({
        name: '',
        industry: '',
        location: '',
        description: '',
        brand_voice: '',
        target_audience: '',
        website: '',
        contact_name: '',
        contact_email: '',
        manager_id: '',
        logo_url: '',
      });
    }
    setCompanyModalOpen(true);
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyForm.name.trim() || !companyForm.industry.trim()) {
      pushToast('Missing fields', 'Enter company name and industry.', 'error');
      return;
    }
    const payload = {
      ...companyForm,
      manager_id: companyForm.manager_id || null,
    };
    if (editingCompany) {
      await updateClient(editingCompany.id, payload);
    } else {
      await addClient({ ...payload, status: 'active' });
    }
    setCompanyModalOpen(false);
  };

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'team', label: 'User & Team Management' },
    { id: 'companies', label: 'Companies & Client View' },
    { id: 'tasks', label: 'Task Oversight' },
    { id: 'approvals', label: `Approvals (${allWorkspacePosts.filter((p) => p.status === 'pending_approval').length})` },
    { id: 'performance', label: 'Team Performance' },
    { id: 'support', label: `Support Centre (${supportRequests.filter((s) => s.status !== 'resolved').length})` },
    { id: 'announcements', label: 'Announcements' },
    { id: 'logs', label: 'Activity Logs' },
    { id: 'security', label: 'Security & Access' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#302720] tracking-tight">Super Admin Portal</h2>
          <p className="text-xs sm:text-[13px] text-[#81766B] mt-1">
            Centralized governance for user accounts, company access, task oversight, support, and audit logs.
          </p>
        </div>
        <Badge variant="beige">Super Admin: {user.full_name || 'Manvi'}</Badge>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#D8CCBB]">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-t-lg text-xs font-medium whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'bg-[#EAE1D2] text-[#302720] border-b-2 border-[#49372F]'
                : 'text-[#81766B] hover:text-[#302720] hover:bg-[#EAE1D2]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[
              ['Total Companies', allClients.length],
              ['Total Team Members', teamMembers.length],
              ['Active Members', activeMembersCount],
              ['Open Tasks', openTasks.length],
              ['Overdue Tasks', overdueTasks.length],
              ['Completed Tasks', completedTasks.length],
            ].map(([label, val]) => (
              <div key={String(label)} className="sf-card p-4">
                <p className="text-[11px] text-[#81766B]">{label}</p>
                <p className="text-2xl font-semibold text-[#302720] mt-1.5">{val}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="sf-card p-6 space-y-4">
              <h3 className="text-sm font-semibold text-[#302720]">Company Performance Summary</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#D8CCBB] text-[11px] text-[#81766B]">
                      <th className="pb-2 font-medium">Company</th>
                      <th className="pb-2 font-medium text-right">Posts</th>
                      <th className="pb-2 font-medium text-right">Open Tasks</th>
                      <th className="pb-2 font-medium text-right">Overdue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D8CCBB]">
                    {allClients.map((c) => {
                      const cPosts = allWorkspacePosts.filter((p) => p.client_id === c.id).length;
                      const cOpen = allWorkspaceTasks.filter(
                        (t) => t.client_id === c.id && t.status !== 'done'
                      ).length;
                      const cOverdue = allWorkspaceTasks.filter(
                        (t) =>
                          t.client_id === c.id &&
                          t.status !== 'done' &&
                          t.due_date &&
                          t.due_date < todayStr
                      ).length;
                      return (
                        <tr key={c.id}>
                          <td className="py-2.5 font-medium text-[#302720]">{c.name}</td>
                          <td className="py-2.5 text-right">{cPosts}</td>
                          <td className="py-2.5 text-right">{cOpen}</td>
                          <td className="py-2.5 text-right text-[#9E4738] font-medium">{cOverdue}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="sf-card p-6 space-y-4">
              <h3 className="text-sm font-semibold text-[#302720]">Recent Administrative Activity</h3>
              <div className="space-y-3">
                {activityLogs.slice(0, 6).map((log) => (
                  <div key={log.id} className="flex items-start justify-between gap-3 text-xs">
                    <p className="text-[#302720]">
                      <span className="font-medium">{log.actor_name}</span> {log.action}{' '}
                      <span className="text-[#806451] font-medium">{log.entity_label}</span>
                    </p>
                    <span className="text-[11px] text-[#81766B] shrink-0">
                      {new Date(log.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A. USER & TEAM MANAGEMENT */}
      {tab === 'team' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#81766B]">
              Create individual user accounts, assign roles & company workspaces, reset passwords, or revoke access.
            </p>
            <button
              onClick={() => openMemberModal()}
              className="sf-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Create User Account</span>
            </button>
          </div>

          <div className="sf-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#F5F0E6] border-b border-[#D8CCBB] text-[11px] text-[#81766B]">
                  <tr>
                    <th className="py-3 px-4 font-medium">User</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">Assigned Companies</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Tasks</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D8CCBB]">
                  {teamMembers.map((m) => {
                    const mTasks = allWorkspaceTasks.filter((t) => t.assigned_to === m.id);
                    const isSelfAdmin = m.id === user.id || m.email === user.email;
                    return (
                      <tr key={m.id}>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-[#302720]">{m.full_name}</p>
                            {isSelfAdmin && <Badge variant="beige">You</Badge>}
                          </div>
                          <p className="text-[11px] text-[#81766B]">{m.email}</p>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={m.role}
                            disabled={isSelfAdmin}
                            onChange={(e) => updateTeamMember(m.id, { role: e.target.value as TeamRole })}
                            className="sf-input px-2.5 py-1 text-xs disabled:opacity-60"
                          >
                            <option value="super_admin">Super Admin</option>
                            <option value="company_manager">Company Manager</option>
                            <option value="team_member">Team Member</option>
                            <option value="client">Client</option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          {m.role === 'super_admin'
                            ? 'All Companies'
                            : (m.assigned_company_ids || [])
                                .map((id) => allClients.find((c) => c.id === id)?.name)
                                .filter(Boolean)
                                .join(', ') || 'None'}
                        </td>
                        <td className="py-3 px-4">
                          <Badge
                            variant={
                              m.status === 'active'
                                ? 'sage'
                                : m.status === 'deactivated'
                                  ? 'error'
                                  : 'beige'
                            }
                          >
                            {m.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <button
                            onClick={() => setHistoryMember(m)}
                            className="text-[#302720] hover:underline font-medium"
                          >
                            {mTasks.length} tasks
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => openMemberModal(m)}
                            className="text-xs text-[#302720] hover:text-[#806451] font-medium"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => {
                              setResetPasswordTarget(m);
                              setResetPasswordValue('');
                            }}
                            className="text-xs text-[#806451] hover:text-[#302720] font-medium"
                          >
                            Reset Password
                          </button>
                          {!isSelfAdmin && (
                            <>
                              <button
                                onClick={() =>
                                  setConfirmState({
                                    title:
                                      m.status === 'deactivated'
                                        ? `Activate ${m.full_name}?`
                                        : `Deactivate ${m.full_name}?`,
                                    description:
                                      m.status === 'deactivated'
                                        ? 'This restores the user’s workspace access.'
                                        : 'Deactivated users can no longer sign in or access company workspaces.',
                                    confirmLabel: m.status === 'deactivated' ? 'Activate' : 'Deactivate',
                                    destructive: m.status !== 'deactivated',
                                    onConfirm: () =>
                                      updateTeamMember(m.id, {
                                        status: m.status === 'deactivated' ? 'active' : 'deactivated',
                                      }),
                                  })
                                }
                                className="text-xs text-[#9E4738] hover:underline"
                              >
                                {m.status === 'deactivated' ? 'Activate' : 'Deactivate'}
                              </button>
                              <button
                                onClick={() =>
                                  setConfirmState({
                                    title: `Revoke access for ${m.full_name}?`,
                                    description: 'This permanently removes the user account from PLANNER.',
                                    confirmLabel: 'Revoke & Remove',
                                    destructive: true,
                                    onConfirm: () => removeTeamMember(m.id),
                                  })
                                }
                                className="text-xs text-[#81766B] hover:text-[#9E4738]"
                              >
                                Revoke
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* B. COMPANY MANAGEMENT */}
      {tab === 'companies' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#81766B]">
              Manage all companies, brand profiles, member access, and archive state.
            </p>
            <button
              onClick={() => openCompanyModal()}
              className="sf-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Company</span>
            </button>
          </div>

          <div className="sf-card overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#F5F0E6] border-b border-[#D8CCBB] text-[11px] text-[#81766B]">
                <tr>
                  <th className="py-3 px-4 font-medium">Company</th>
                  <th className="py-3 px-4 font-medium">Industry</th>
                  <th className="py-3 px-4 font-medium">Assigned Members</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8CCBB]">
                {allClients.map((comp) => {
                  const assignedCount = teamMembers.filter(
                    (m) => m.role === 'super_admin' || (m.assigned_company_ids || []).includes(comp.id)
                  ).length;
                  return (
                    <tr key={comp.id}>
                      <td className="py-3 px-4 font-medium text-[#302720]">{comp.name}</td>
                      <td className="py-3 px-4 text-[#81766B]">{comp.industry}</td>
                      <td className="py-3 px-4">{assignedCount} members</td>
                      <td className="py-3 px-4">
                        <Badge variant={comp.status === 'active' ? 'sage' : 'neutral'}>
                          {comp.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => enterClientPreview(comp.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAE1D2] text-[#806451] hover:bg-[#EAE1D2] text-[11px] font-medium"
                          title="Preview workspace as this client"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View as Client</span>
                        </button>
                        <button
                          onClick={() => openCompanyModal(comp)}
                          className="text-[#302720] hover:text-[#302720]"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5 inline" />
                        </button>
                        <button
                          onClick={() =>
                            setConfirmState({
                              title:
                                comp.status === 'archived'
                                  ? `Restore ${comp.name}?`
                                  : `Archive ${comp.name}?`,
                              description:
                                comp.status === 'archived'
                                  ? 'Restoring makes the company active in switchers and dashboards.'
                                  : 'Archived companies remain in the database without appearing in active switchers.',
                              confirmLabel: comp.status === 'archived' ? 'Restore' : 'Archive',
                              destructive: comp.status !== 'archived',
                              onConfirm: () =>
                                updateClient(comp.id, {
                                  status: comp.status === 'archived' ? 'active' : 'archived',
                                }),
                            })
                          }
                          className="text-[#81766B] hover:text-[#302720]"
                          title="Archive / Restore"
                        >
                          {comp.status === 'archived' ? (
                            <RotateCcw className="w-3.5 h-3.5 inline" />
                          ) : (
                            <Archive className="w-3.5 h-3.5 inline" />
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* C. TASK OVERSIGHT */}
      {tab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#81766B]">
              Cross-company task oversight, priority/deadline adjustments, and overdue reassignment.
            </p>
            <button
              onClick={() => setTaskModalOpen(true)}
              className="sf-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Task</span>
            </button>
          </div>

          <div className="sf-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#F5F0E6] border-b border-[#D8CCBB] text-[11px] text-[#81766B]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Task</th>
                    <th className="py-3 px-4 font-medium">Company</th>
                    <th className="py-3 px-4 font-medium">Assigned To</th>
                    <th className="py-3 px-4 font-medium">Priority</th>
                    <th className="py-3 px-4 font-medium">Deadline</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D8CCBB]">
                  {allWorkspaceTasks.map((t) => {
                    const comp = allClients.find((c) => c.id === t.client_id);
                    const isOverdue = t.status !== 'done' && t.due_date && t.due_date < todayStr;
                    return (
                      <tr key={t.id} className={isOverdue ? 'bg-[#F5E4E1]/25' : ''}>
                        <td className="py-3 px-4 font-medium text-[#302720] max-w-xs">
                          {t.title}
                          {isOverdue && (
                            <span className="ml-2 text-[10px] text-[#9E4738] font-semibold">
                              OVERDUE
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-[#81766B]">{comp?.name || 'General'}</td>
                        <td className="py-3 px-4">
                          <select
                            value={t.assigned_to || ''}
                            onChange={(e) => updateTask(t.id, { assigned_to: e.target.value || null })}
                            className="sf-input px-2 py-1 text-[11px]"
                          >
                            <option value="">Unassigned</option>
                            {teamMembers.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.full_name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={t.priority}
                            onChange={(e) => updateTask(t.id, { priority: e.target.value as TaskPriority })}
                            className="sf-input px-2 py-1 text-[11px]"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="date"
                            value={t.due_date || ''}
                            onChange={(e) => updateTask(t.id, { due_date: e.target.value })}
                            className="sf-input px-2 py-1 text-[11px]"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={t.status}
                            onChange={(e) => updateTask(t.id, { status: e.target.value as TaskStatus })}
                            className="sf-input px-2 py-1 text-[11px]"
                          >
                            <option value="todo">To Do</option>
                            <option value="in_progress">In Progress</option>
                            <option value="review">In Review</option>
                            <option value="done">Completed</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* D. TEAM PERFORMANCE */}
      {tab === 'performance' && (
        <div className="sf-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#D8CCBB]">
            <h3 className="text-sm font-semibold text-[#302720]">Factual Team Workload & Delivery</h3>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#F5F0E6] border-b border-[#D8CCBB] text-[11px] text-[#81766B]">
              <tr>
                <th className="py-3 px-5 font-medium">Team Member</th>
                <th className="py-3 px-5 font-medium">Role</th>
                <th className="py-3 px-5 font-medium text-right">Assigned</th>
                <th className="py-3 px-5 font-medium text-right">Completed</th>
                <th className="py-3 px-5 font-medium text-right">Pending</th>
                <th className="py-3 px-5 font-medium text-right">Overdue</th>
                <th className="py-3 px-5 font-medium">Workload Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8CCBB]">
              {workloadRows.map((row) => (
                <tr key={row.member.id}>
                  <td className="py-3 px-5 font-medium text-[#302720]">{row.member.full_name}</td>
                  <td className="py-3 px-5 text-[#81766B]">{ROLE_LABELS[row.member.role]}</td>
                  <td className="py-3 px-5 text-right">{row.assignedCount}</td>
                  <td className="py-3 px-5 text-right text-[#82947B] font-medium">{row.completed}</td>
                  <td className="py-3 px-5 text-right">{row.pending}</td>
                  <td className="py-3 px-5 text-right text-[#9E4738] font-medium">{row.overdue}</td>
                  <td className="py-3 px-5 w-44">
                    <div className="w-full h-2 rounded-full bg-[#EAE1D2] overflow-hidden">
                      <div
                        className="h-full bg-[#49372F] rounded-full"
                        style={{ width: `${row.workloadPct}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* E. SUPPORT CENTRE */}
      {tab === 'support' && (
        <div className="space-y-4">
          {supportRequests.length === 0 ? (
            <div className="sf-card p-8 text-center text-xs text-[#81766B]">
              No internal support requests submitted yet.
            </div>
          ) : (
            <div className="space-y-3">
              {supportRequests.map((req) => {
                const comp = allClients.find((c) => c.id === req.company_id);
                return (
                  <div key={req.id} className="sf-card p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold text-[#302720]">{req.subject}</h4>
                        <p className="text-[11px] text-[#81766B] mt-0.5">
                          Submitted by {req.submitted_by_name}
                          {comp ? ` • ${comp.name}` : ''} • Priority: {req.priority}
                        </p>
                      </div>
                      <Badge
                        variant={
                          req.status === 'resolved'
                            ? 'sage'
                            : req.status === 'in_progress'
                              ? 'beige'
                              : 'error'
                        }
                      >
                        {req.status === 'in_progress' ? 'In Progress' : req.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#81766B]">{req.description}</p>

                    {req.admin_response && (
                      <div className="p-3 rounded-lg bg-[#F5F0E6] border border-[#D8CCBB] text-xs">
                        <span className="font-semibold text-[#302720]">Admin Response: </span>
                        {req.admin_response}
                      </div>
                    )}

                    {replyTargetId === req.id ? (
                      <div className="space-y-2 pt-2 border-t border-[#D8CCBB]">
                        <textarea
                          rows={2}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Write response to team member..."
                          className="sf-input w-full p-2.5 text-xs"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <select
                            value={replyStatus}
                            onChange={(e) => setReplyStatus(e.target.value as SupportStatus)}
                            className="sf-input px-3 py-1.5 text-xs"
                          >
                            <option value="open">Open</option>
                            <option value="in_progress">In Progress</option>
                            <option value="resolved">Resolved</option>
                          </select>
                          <div className="flex gap-2">
                            <button
                              onClick={() => setReplyTargetId(null)}
                              className="sf-btn-secondary px-3 py-1.5 text-xs"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={async () => {
                                await updateSupportRequest(req.id, {
                                  status: replyStatus,
                                  admin_response: replyText.trim() || req.admin_response || undefined,
                                });
                                setReplyTargetId(null);
                                setReplyText('');
                              }}
                              className="sf-btn-primary px-3 py-1.5 text-xs"
                            >
                              Save Update
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          onClick={() => {
                            setReplyTargetId(req.id);
                            setReplyText(req.admin_response || '');
                            setReplyStatus(req.status);
                          }}
                          className="sf-btn-secondary px-3 py-1.5 text-xs"
                        >
                          Respond / Update Status
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* F. ANNOUNCEMENTS */}
      {tab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!annForm.title.trim() || !annForm.message.trim()) return;
              await createAnnouncement({
                title: annForm.title,
                message: annForm.message,
                company_id: annForm.company_id || null,
                priority: annForm.priority,
              });
              setAnnForm({ title: '', message: '', company_id: '', priority: 'medium' });
            }}
            className="lg:col-span-5 sf-card p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-[#302720]">Publish Announcement</h3>
            <input
              type="text"
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              placeholder="Announcement title"
              className="sf-input w-full px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              value={annForm.message}
              onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
              placeholder="Message to team members..."
              className="sf-input w-full p-2.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={annForm.company_id}
                onChange={(e) => setAnnForm({ ...annForm, company_id: e.target.value })}
                className="sf-input px-3 py-2 text-xs"
              >
                <option value="">All Team Members</option>
                {allClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    Target: {c.name}
                  </option>
                ))}
              </select>
              <select
                value={annForm.priority}
                onChange={(e) => setAnnForm({ ...annForm, priority: e.target.value as SupportPriority })}
                className="sf-input px-3 py-2 text-xs"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <button type="submit" className="sf-btn-primary w-full py-2 text-xs">
              Send Announcement
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {announcements.map((ann) => {
              const comp = allClients.find((c) => c.id === ann.company_id);
              return (
                <div key={ann.id} className="sf-card p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-[#302720]">{ann.title}</h4>
                      <p className="text-[11px] text-[#81766B]">
                        {comp ? `Company: ${comp.name}` : 'All Team Members'} •{' '}
                        {new Date(ann.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={ann.priority === 'urgent' || ann.priority === 'high' ? 'error' : 'beige'}>
                        {ann.priority}
                      </Badge>
                      <button
                        onClick={() =>
                          setConfirmState({
                            title: 'Delete Announcement?',
                            description: 'Remove this announcement from history.',
                            confirmLabel: 'Delete',
                            onConfirm: () => deleteAnnouncement(ann.id),
                          })
                        }
                        className="text-xs text-[#81766B] hover:text-[#9E4738]"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#81766B]">{ann.message}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* G. ACTIVITY LOGS */}
      {tab === 'logs' && (
        <div className="sf-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#D8CCBB]">
            <h3 className="text-sm font-semibold text-[#302720]">Workspace Audit & Activity Logs</h3>
          </div>
          <div className="divide-y divide-[#D8CCBB]">
            {activityLogs.map((log) => (
              <div key={log.id} className="px-6 py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="font-medium text-[#302720]">{log.actor_name}</span>{' '}
                  <span className="text-[#81766B]">{log.action}</span>{' '}
                  <span className="font-medium text-[#806451]">{log.entity_label}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Badge variant="neutral">{log.entity_type}</Badge>
                  <span className="text-[11px] text-[#81766B]">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* H. APPROVAL OVERSIGHT */}
      {tab === 'approvals' && (
        <div className="sf-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#D8CCBB] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#302720]">Content Approval Oversight</h3>
              <p className="text-[11px] text-[#81766B] mt-0.5">
                Cross-company content awaiting approval or marked for changes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('approvals')}
              className="sf-btn-secondary px-3 py-1.5 text-xs"
            >
              Open Full Approval Queue
            </button>
          </div>
          <div className="divide-y divide-[#D8CCBB]">
            {allWorkspacePosts
              .filter((p) => p.status === 'pending_approval' || p.status === 'changes_requested')
              .map((post) => {
                const comp = allClients.find((c) => c.id === post.client_id);
                return (
                  <div
                    key={post.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#302720]">
                          {post.title || post.caption.slice(0, 50)}
                        </span>
                        <Badge variant={post.status === 'pending_approval' ? 'beige' : 'neutral'}>
                          {post.status.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-[#81766B] mt-1">
                        {comp?.name || 'Workspace'} · Submitted by {post.submitted_by_name || 'Creator'}
                      </p>
                    </div>
                    {post.status === 'pending_approval' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            reviewPostApproval(post.id, 'changes_requested', 'Changes requested by Super Admin.')
                          }
                          className="sf-btn-secondary px-3 py-1.5 text-[11px]"
                        >
                          Request Changes
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            reviewPostApproval(post.id, 'approved', 'Approved by Super Admin.')
                          }
                          className="sf-btn-primary px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            {allWorkspacePosts.filter(
              (p) => p.status === 'pending_approval' || p.status === 'changes_requested'
            ).length === 0 && (
              <p className="p-8 text-center text-xs text-[#81766B]">
                No posts awaiting Super Admin approval oversight.
              </p>
            )}
          </div>
        </div>
      )}

      {/* I. SECURITY & ACCESS CONTROL */}
      {tab === 'security' && (
        <div className="space-y-5">
          <div className="sf-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#302720]">
                  Role-Based Access Control (RBAC) & Protected Routes
                </h3>
                <p className="text-xs text-[#81766B] mt-0.5">
                  Both UI navigation and Supabase Row Level Security enforce company-scoped isolation and Super Admin route guards.
                </p>
              </div>
              <Badge variant="sage">Protected Routes Active</Badge>
            </div>

            <div className="overflow-x-auto border border-[#D8CCBB] rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#F5F0E6] border-b border-[#D8CCBB] text-[11px] text-[#81766B]">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Role</th>
                    <th className="py-2.5 px-4 font-medium">Super Admin & Security</th>
                    <th className="py-2.5 px-4 font-medium">Company & Team Setup</th>
                    <th className="py-2.5 px-4 font-medium">Content & Approvals</th>
                    <th className="py-2.5 px-4 font-medium">Client Preview</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D8CCBB]">
                  <tr>
                    <td className="py-3 px-4 font-medium text-[#302720]">Super Admin</td>
                    <td className="py-3 px-4 text-[#82947B]">Full Access</td>
                    <td className="py-3 px-4 text-[#82947B]">All Companies</td>
                    <td className="py-3 px-4 text-[#82947B]">Create, Submit & Approve</td>
                    <td className="py-3 px-4 text-[#82947B]">Allowed</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-medium text-[#302720]">Company Manager</td>
                    <td className="py-3 px-4 text-[#9E4738]">Blocked</td>
                    <td className="py-3 px-4 text-[#302720]">Assigned Companies</td>
                    <td className="py-3 px-4 text-[#82947B]">Create, Submit & Approve</td>
                    <td className="py-3 px-4 text-[#9E4738]">Blocked</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-medium text-[#302720]">Team Member</td>
                    <td className="py-3 px-4 text-[#9E4738]">Blocked</td>
                    <td className="py-3 px-4 text-[#81766B]">Assigned Companies</td>
                    <td className="py-3 px-4 text-[#302720]">Create & Submit for Review</td>
                    <td className="py-3 px-4 text-[#9E4738]">Blocked</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-medium text-[#302720]">Client</td>
                    <td className="py-3 px-4 text-[#9E4738]">Blocked</td>
                    <td className="py-3 px-4 text-[#81766B]">Own Client Portal Only</td>
                    <td className="py-3 px-4 text-[#82947B]">Preview, Approve, Reject & Comment</td>
                    <td className="py-3 px-4 text-[#82947B]">Isolated Portal</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="sf-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#302720]">Workspace Data Backup & Snapshot Recovery</h3>
              <p className="text-xs text-[#81766B] mt-0.5">
                Export an offline JSON backup of companies, posts, tasks, campaigns, reports, and invoices, or restore from a saved snapshot.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const json = exportWorkspaceBackup();
                  const blob = new Blob([json], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `planner-backup-${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  pushToast('Backup exported', 'JSON snapshot downloaded.', 'success');
                }}
                className="sf-btn-primary text-xs"
              >
                Export Backup JSON
              </button>
              <label className="sf-btn-secondary text-xs cursor-pointer">
                <span>Restore Snapshot</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const text = await file.text();
                    const res = restoreWorkspaceBackup(text);
                    if (!res.ok) pushToast('Restore failed', res.error, 'error');
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit User Account Modal */}
      <Modal
        open={memberModalOpen}
        onClose={() => setMemberModalOpen(false)}
        title={editingMember ? `Edit ${editingMember.full_name}` : 'Create User Account'}
        subtitle="Each user receives unique login credentials and company-scoped permissions."
      >
        <form onSubmit={handleSaveMember} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Full Name *</label>
              <input
                type="text"
                value={memberForm.full_name}
                onChange={(e) => setMemberForm({ ...memberForm, full_name: e.target.value })}
                placeholder="Actual full name"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Email Address *</label>
              <input
                type="email"
                value={memberForm.email}
                onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
                placeholder="user@company.com"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Role</label>
              <select
                value={memberForm.role}
                disabled={Boolean(editingMember && (editingMember.id === user.id || editingMember.email === user.email || editingMember.role === 'super_admin'))}
                onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value as TeamRole })}
                className="sf-input w-full px-3 py-2 text-xs disabled:opacity-60"
              >
                {editingMember?.role === 'super_admin' && (
                  <option value="super_admin">Super Admin</option>
                )}
                <option value="company_manager">Company Manager</option>
                <option value="team_member">Team Member</option>
                <option value="client">Client</option>
              </select>
            </div>
            {editingMember && (
              <div>
                <label className="block text-xs font-medium text-[#302720] mb-1">Account Status</label>
                <select
                  value={memberForm.status}
                  disabled={editingMember.id === user.id || editingMember.email === user.email}
                  onChange={(e) =>
                    setMemberForm({
                      ...memberForm,
                      status: e.target.value as 'active' | 'invited' | 'deactivated',
                    })
                  }
                  className="sf-input w-full px-3 py-2 text-xs disabled:opacity-60"
                >
                  <option value="active">Active</option>
                  <option value="invited">Invited</option>
                  <option value="deactivated">Deactivated</option>
                </select>
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-[#302720] mb-1">
              {editingMember
                ? 'New Password (optional, min. 8 characters)'
                : 'Initial Password (min. 8 characters — leave blank to invite user to set password)'}
            </label>
            <input
              type="password"
              value={memberForm.password}
              onChange={(e) => setMemberForm({ ...memberForm, password: e.target.value })}
              placeholder={
                editingMember
                  ? 'Leave blank to keep existing password'
                  : 'Enter individual password or leave blank to invite'
              }
              className="sf-input w-full px-3 py-2 text-xs"
            />
          </div>
          <div className="space-y-1.5 p-3 rounded-xl bg-[#F5F0E6] border border-[#D8CCBB]">
            <p className="text-[11px] font-medium text-[#302720]">
              Assign Companies {memberForm.role === 'super_admin' && '(Super Admin accesses all companies)'}
            </p>
            {allClients.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={
                    memberForm.role === 'super_admin' ||
                    memberForm.assigned_company_ids.includes(c.id)
                  }
                  disabled={memberForm.role === 'super_admin'}
                  onChange={() =>
                    setMemberForm((prev) => ({
                      ...prev,
                      assigned_company_ids: prev.assigned_company_ids.includes(c.id)
                        ? prev.assigned_company_ids.filter((id) => id !== c.id)
                        : [...prev.assigned_company_ids, c.id],
                    }))
                  }
                  className="accent-[#49372F]"
                />
                <span>{c.name}</span>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMemberModalOpen(false)} className="sf-btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
              {editingMember ? 'Save User' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset User Password Modal */}
      <Modal
        open={Boolean(resetPasswordTarget)}
        onClose={() => {
          setResetPasswordTarget(null);
          setResetPasswordValue('');
        }}
        title={resetPasswordTarget ? `Reset Password: ${resetPasswordTarget.full_name}` : 'Reset Password'}
        subtitle="Set a new individual password (minimum 8 characters, stored hashed with bcrypt)."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleResetUserPassword} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#302720] mb-1">
              New Individual Password *
            </label>
            <input
              type="password"
              value={resetPasswordValue}
              onChange={(e) => setResetPasswordValue(e.target.value)}
              placeholder="Minimum 8 characters"
              className="sf-input w-full px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setResetPasswordTarget(null);
                setResetPasswordValue('');
              }}
              className="sf-btn-secondary px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
              Update Password
            </button>
          </div>
        </form>
      </Modal>

      {/* Member Task History Modal */}
      <Modal
        open={Boolean(historyMember)}
        onClose={() => setHistoryMember(null)}
        title={historyMember ? `Task History: ${historyMember.full_name}` : ''}
      >
        {historyMember && (
          <div className="space-y-2.5">
            {allWorkspaceTasks
              .filter((t) => t.assigned_to === historyMember.id)
              .map((t) => (
                <div key={t.id} className="p-3 rounded-xl bg-[#F5F0E6] border border-[#D8CCBB] flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-medium text-[#302720]">{t.title}</p>
                    <p className="text-[11px] text-[#81766B]">Due: {t.due_date || '—'}</p>
                  </div>
                  <Badge variant={t.status === 'done' ? 'sage' : 'beige'}>{t.status}</Badge>
                </div>
              ))}
            {allWorkspaceTasks.filter((t) => t.assigned_to === historyMember.id).length === 0 && (
              <p className="text-xs text-[#81766B] text-center py-6">
                No tasks currently assigned to {historyMember.full_name}.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Company Modal */}
      <Modal
        open={companyModalOpen}
        onClose={() => setCompanyModalOpen(false)}
        title={editingCompany ? `Edit ${editingCompany.name}` : 'Add Company'}
      >
        <form onSubmit={handleSaveCompany} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={companyForm.name}
              onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
              placeholder="Company name *"
              className="sf-input px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={companyForm.industry}
              onChange={(e) => setCompanyForm({ ...companyForm, industry: e.target.value })}
              placeholder="Industry *"
              className="sf-input px-3 py-2 text-xs"
            />
          </div>
          <input
            type="text"
            value={companyForm.location}
            onChange={(e) => setCompanyForm({ ...companyForm, location: e.target.value })}
            placeholder="Location"
            className="sf-input w-full px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={companyForm.description}
            onChange={(e) => setCompanyForm({ ...companyForm, description: e.target.value })}
            placeholder="Business description"
            className="sf-input w-full p-2.5 text-xs"
          />
          <input
            type="text"
            value={companyForm.target_audience}
            onChange={(e) => setCompanyForm({ ...companyForm, target_audience: e.target.value })}
            placeholder="Target audience"
            className="sf-input w-full px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={companyForm.brand_voice}
            onChange={(e) => setCompanyForm({ ...companyForm, brand_voice: e.target.value })}
            placeholder="Preferred tone of voice"
            className="sf-input w-full px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="url"
              value={companyForm.website}
              onChange={(e) => setCompanyForm({ ...companyForm, website: e.target.value })}
              placeholder="Website (https://...)"
              className="sf-input px-3 py-2 text-xs"
            />
            <select
              value={companyForm.manager_id}
              onChange={(e) => setCompanyForm({ ...companyForm, manager_id: e.target.value })}
              className="sf-input px-3 py-2 text-xs"
            >
              <option value="">Account Manager (Unassigned)</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={companyForm.contact_name}
              onChange={(e) => setCompanyForm({ ...companyForm, contact_name: e.target.value })}
              placeholder="Primary contact name"
              className="sf-input px-3 py-2 text-xs"
            />
            <input
              type="email"
              value={companyForm.contact_email}
              onChange={(e) => setCompanyForm({ ...companyForm, contact_email: e.target.value })}
              placeholder="Primary contact email"
              className="sf-input px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCompanyModalOpen(false)} className="sf-btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
              Save Company
            </button>
          </div>
        </form>
      </Modal>

      {/* Task Oversight Creation Modal */}
      <Modal open={taskModalOpen} onClose={() => setTaskModalOpen(false)} title="Create & Assign Task">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!taskForm.title.trim()) {
              pushToast('Missing task title', 'Enter a task title before saving.', 'error');
              return;
            }
            await addTask({
              title: taskForm.title,
              description: taskForm.description,
              client_id: taskForm.client_id || null,
              assigned_to: taskForm.assigned_to || null,
              priority: taskForm.priority,
              due_date: taskForm.due_date,
              status: 'todo',
            });
            setTaskForm((p) => ({ ...p, title: '', description: '' }));
            setTaskModalOpen(false);
          }}
          className="space-y-3"
        >
          <input
            type="text"
            value={taskForm.title}
            onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
            placeholder="Task title *"
            className="sf-input w-full px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={taskForm.description}
            onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
            placeholder="Description"
            className="sf-input w-full p-2.5 text-xs"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={taskForm.client_id}
              onChange={(e) => setTaskForm({ ...taskForm, client_id: e.target.value })}
              className="sf-input px-3 py-2 text-xs"
            >
              {allClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={taskForm.assigned_to}
              onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })}
              className="sf-input px-3 py-2 text-xs"
            >
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={taskForm.priority}
              onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as TaskPriority })}
              className="sf-input px-3 py-2 text-xs"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <input
              type="date"
              value={taskForm.due_date}
              onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
              className="sf-input px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTaskModalOpen(false)} className="sf-btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
              Create Task
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={() => confirmState?.onConfirm()}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive ?? true}
      />
    </div>
  );
};
