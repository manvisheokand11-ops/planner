import React, { useMemo, useState } from 'react';
import { Edit3, Power, Trash2, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { TeamMember, TeamRole } from '../../types';
import { Badge, ConfirmModal, Modal } from '../ui/Primitives';

const ROLE_LABELS: Record<TeamRole, string> = {
  super_admin: 'Super Admin',
  company_manager: 'Company Manager',
  team_member: 'Team Member',
  client: 'Client',
};

const ROLE_PERMISSIONS: Record<TeamRole, string[]> = {
  super_admin: [
    'Full access to all companies & Super Admin Portal',
    'Grant/revoke administrative access & manage roles',
    'Manage tasks, billing, support centre, backups & audit logs',
  ],
  company_manager: [
    'Manage assigned company, content calendar & social accounts',
    'Review & approve internal content and manage tasks/campaigns',
    'View company reports & manage authorized company members',
  ],
  team_member: [
    'Access assigned companies only',
    'Create/edit content, upload creatives & manage assigned tasks',
    'Submit content for approval & use AI Content Ideas',
  ],
  client: [
    'Access dedicated isolated Client Portal only',
    'Preview calendar posts, approve/reject/request revisions & upload brand assets',
    'View shared monthly reports & communicate with account team',
  ],
};

export const TeamPage: React.FC = () => {
  const {
    teamMembers,
    allWorkspaceTasks,
    clients,
    activityLogs,
    isSuperAdmin,
    inviteTeamMember,
    updateTeamMember,
    updateTeamMemberRole,
    removeTeamMember,
    navigate,
    pushToast,
  } = useApp();

  const addedTeamMembers = useMemo(
    () => teamMembers.filter((m) => Boolean(m.created_by_admin) || m.role !== 'super_admin'),
    [teamMembers]
  );

  const todayStr = new Date().toISOString().slice(0, 10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<TeamRole>('team_member');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [assignedCompanies, setAssignedCompanies] = useState<string[]>([]);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const openInviteModal = () => {
    setEditingMember(null);
    setFullName('');
    setEmail('');
    setRole('team_member');
    setAvatarUrl('');
    setInitialPassword('');
    setAssignedCompanies([]);
    setModalOpen(true);
  };

  const openEditModal = (member: TeamMember) => {
    setEditingMember(member);
    setFullName(member.full_name);
    setEmail(member.email);
    setRole(member.role);
    setAvatarUrl(member.avatar_url || '');
    setInitialPassword('');
    setAssignedCompanies(member.assigned_company_ids || []);
    setModalOpen(true);
  };

  const toggleCompany = (id: string) => {
    setAssignedCompanies((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setAvatarUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      pushToast('Missing fields', 'Enter full name and email address.', 'error');
      return;
    }
    if (initialPassword.trim() && initialPassword.trim().length < 8) {
      pushToast('Invalid password', 'Password must be at least 8 characters.', 'error');
      return;
    }

    const res = editingMember
      ? await updateTeamMember(editingMember.id, {
          full_name: fullName.trim(),
          email: email.trim(),
          role,
          assigned_company_ids: assignedCompanies,
          avatar_url: avatarUrl || null,
          ...(initialPassword.trim() ? { password: initialPassword.trim() } : {}),
        })
      : await inviteTeamMember(
          fullName.trim(),
          email.trim(),
          role,
          assignedCompanies,
          avatarUrl || null,
          initialPassword.trim() || undefined
        );

    if (!res.error) {
      setModalOpen(false);
    }
  };

  const memberPerformance = useMemo(
    () =>
      addedTeamMembers.map((m) => {
        const assigned = allWorkspaceTasks.filter((t) => t.assigned_to === m.id);
        const completed = assigned.filter((t) => t.status === 'done').length;
        const overdue = assigned.filter(
          (t) => t.status !== 'done' && t.due_date && t.due_date < todayStr
        ).length;
        const rate = assigned.length ? Math.round((completed / assigned.length) * 100) : 0;
        return { member: m, total: assigned.length, completed, overdue, rate };
      }),
    [addedTeamMembers, allWorkspaceTasks, todayStr]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#302720] tracking-tight">Team Members</h2>
          <p className="text-xs text-[#81766B] mt-1">
            Role-based access control, company assignments, and factual task delivery metrics.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('tasks')}
            className="sf-btn-secondary px-3 py-2 text-xs"
          >
            Open Tasks
          </button>
          {isSuperAdmin && (
            <button
              onClick={openInviteModal}
              className="sf-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Team Member</span>
            </button>
          )}
        </div>
      </div>

      {/* Team Members Table / Empty State */}
      <div className="sf-card overflow-hidden">
        <div className="px-6 py-3.5 border-b border-[#D8CCBB] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#302720]">
            Team Directory ({addedTeamMembers.length})
          </h3>
        </div>
        {addedTeamMembers.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#302720]">No team members added yet.</p>
            <p className="text-xs text-[#81766B] max-w-md mx-auto">
              Only team members and client users created by Super Admin Manvi appear here.
            </p>
            {isSuperAdmin && (
              <div className="pt-1">
                <button
                  onClick={openInviteModal}
                  className="sf-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Team Member</span>
                </button>
              </div>
            )}
          </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#F5F0E6] border-b border-[#D8CCBB] text-[11px] uppercase tracking-wider text-[#81766B]">
              <tr>
                <th className="py-3 px-5 font-medium">Member</th>
                <th className="py-3 px-5 font-medium">Role</th>
                <th className="py-3 px-5 font-medium">Assigned Companies</th>
                <th className="py-3 px-5 font-medium">Status</th>
                {isSuperAdmin && <th className="py-3 px-5 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8CCBB]">
              {addedTeamMembers.map((member) => {
                const companyNames = (member.assigned_company_ids || [])
                  .map((cid) => clients.find((c) => c.id === cid)?.name)
                  .filter(Boolean);

                return (
                  <tr key={member.id} className="hover:bg-[#F5F0E6]/50">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#EAE1D2] border border-[#D8CCBB] text-[#806451] flex items-center justify-center text-xs font-semibold overflow-hidden shrink-0">
                          {member.avatar_url ? (
                            <img src={member.avatar_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            member.full_name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-[#302720]">{member.full_name}</p>
                          <p className="text-[11px] text-[#81766B]">{member.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <select
                        value={member.role}
                        disabled={!isSuperAdmin || member.role === 'super_admin'}
                        onChange={(e) => updateTeamMemberRole(member.id, e.target.value as TeamRole)}
                        className="sf-input px-2.5 py-1 text-xs disabled:opacity-60"
                      >
                        {member.role === 'super_admin' && <option value="super_admin">Super Admin</option>}
                        <option value="company_manager">Company Manager</option>
                        <option value="team_member">Team Member</option>
                        <option value="client">Client</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-5">
                      {member.role === 'super_admin' ? (
                        <Badge variant="beige">All Companies</Badge>
                      ) : companyNames.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {companyNames.map((n) => (
                            <Badge key={n} variant="neutral">
                              {n}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[#81766B]">None assigned</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5">
                      <Badge
                        variant={
                          member.status === 'active'
                            ? 'sage'
                            : member.status === 'deactivated'
                              ? 'error'
                              : 'beige'
                        }
                      >
                        {member.status}
                      </Badge>
                    </td>
                    {isSuperAdmin && (
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEditModal(member)}
                            className="p-1.5 rounded-lg text-[#81766B] hover:text-[#302720] hover:bg-[#EAE1D2]"
                            title="Edit member"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              setConfirmState({
                                title:
                                  member.status === 'deactivated'
                                    ? `Activate ${member.full_name}?`
                                    : `Deactivate ${member.full_name}?`,
                                description:
                                  member.status === 'deactivated'
                                    ? 'Restore workspace access for this team member.'
                                    : 'Deactivated accounts lose workspace editing access until reactivated.',
                                confirmLabel: member.status === 'deactivated' ? 'Activate' : 'Deactivate',
                                destructive: member.status !== 'deactivated',
                                onConfirm: () =>
                                  updateTeamMember(member.id, {
                                    status:
                                      member.status === 'deactivated' ? 'active' : 'deactivated',
                                  }),
                              })
                            }
                            className="p-1.5 rounded-lg text-[#81766B] hover:text-[#302720] hover:bg-[#EAE1D2]"
                            title="Activate / Deactivate"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              setConfirmState({
                                title: `Remove ${member.full_name}?`,
                                description: 'Permanently remove this member from the team directory.',
                                confirmLabel: 'Remove',
                                destructive: true,
                                onConfirm: () => removeTeamMember(member.id),
                              })
                            }
                            className="p-1.5 rounded-lg text-[#81766B] hover:text-[#9E4738] hover:bg-[#F5E4E1]"
                            title="Remove member"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* Role Permissions Matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {(['super_admin', 'company_manager', 'team_member', 'client'] as TeamRole[]).map((r) => (
          <div key={r} className="sf-card p-5 space-y-2.5">
            <h4 className="text-sm font-semibold text-[#302720]">{ROLE_LABELS[r]}</h4>
            <ul className="space-y-1.5 text-[11px] text-[#81766B]">
              {ROLE_PERMISSIONS[r].map((perm) => (
                <li key={perm} className="flex items-start gap-2">
                  <span className="w-1 h-1 rounded-full bg-[#49372F] mt-1.5 shrink-0" />
                  <span>{perm}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Individual Team Performance & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 sf-card p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#302720]">Team Performance</h3>
          {!memberPerformance.length ? (
            <p className="text-xs text-[#81766B] py-4">No team members added yet.</p>
          ) : (
          <div className="space-y-3">
            {memberPerformance.map(({ member, total, completed, overdue, rate }) => (
              <div
                key={member.id}
                className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#D8CCBB] space-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#302720]">{member.full_name}</p>
                    <p className="text-[11px] text-[#81766B]">{ROLE_LABELS[member.role]}</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#302720]">{completed}/{total} completed</span>
                    {overdue > 0 && <Badge variant="error">{overdue} overdue</Badge>}
                    <Badge variant="sage">{rate}%</Badge>
                  </div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#D8CCBB] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#49372F] transition-all"
                    style={{ width: `${rate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          )}
        </div>

        <div className="lg:col-span-5 sf-card p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#302720]">Recent Team Activity</h3>
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {activityLogs.map((log) => (
              <div key={log.id} className="flex items-start gap-2.5 text-xs">
                <div className="w-1.5 h-1.5 rounded-full bg-[#49372F] mt-1.5 shrink-0" />
                <div>
                  <p className="text-[#302720]">
                    <span className="font-medium">{log.actor_name}</span> {log.action}{' '}
                    <span className="text-[#806451] font-medium">{log.entity_label}</span>
                  </p>
                  <p className="text-[10px] text-[#81766B]">
                    {new Date(log.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Invite / Edit Member Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingMember ? `Edit ${editingMember.full_name}` : 'Add Team Member'}
        subtitle="Assign role permissions and company workspace access."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Full Name *</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Member name"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Email Address *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="member@company.com"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Role</label>
              <select
                value={role}
                disabled={editingMember?.role === 'super_admin'}
                onChange={(e) => setRole(e.target.value as TeamRole)}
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
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Profile Image</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarFile}
                className="text-xs text-[#81766B] file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border file:border-[#D8CCBB] file:bg-[#F5F0E6] file:text-[11px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#302720] mb-1">
              {editingMember
                ? 'Reset Password (optional, min. 8 characters)'
                : 'Initial Password (min. 8 characters — leave blank to invite user to set password)'}
            </label>
            <input
              type="password"
              value={initialPassword}
              onChange={(e) => setInitialPassword(e.target.value)}
              placeholder={
                editingMember
                  ? 'Leave blank to keep existing password'
                  : 'Enter individual password or leave blank to invite'
              }
              className="sf-input w-full px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#302720] mb-2">
              Assigned Companies {role === 'super_admin' && '(Super Admins access all companies)'}
            </label>
            <div className="space-y-1.5 max-h-40 overflow-y-auto p-3 rounded-xl bg-[#F5F0E6] border border-[#D8CCBB]">
              {clients.map((c) => (
                <label key={c.id} className="flex items-center gap-2.5 text-xs text-[#302720] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={role === 'super_admin' || assignedCompanies.includes(c.id)}
                    disabled={role === 'super_admin'}
                    onChange={() => toggleCompany(c.id)}
                    className="accent-[#49372F]"
                  />
                  <span>{c.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="sf-btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
              {editingMember ? 'Save Changes' : 'Add Member'}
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
