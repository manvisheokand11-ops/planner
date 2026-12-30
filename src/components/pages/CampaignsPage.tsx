import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Edit3,
  Megaphone,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORM_LIST, formatCurrency, formatNumber } from '../../lib/platforms';
import type { Campaign, SocialPlatform } from '../../types';
import {
  Badge,
  ConfirmModal,
  DemoNoticeBanner,
  EmptyState,
  Modal,
  PlatformPill,
} from '../ui/Primitives';

const STATUS_STYLE: Record<Campaign['status'], { label: string; variant: 'sage' | 'beige' | 'neutral' }> = {
  active: { label: 'Active', variant: 'sage' },
  planned: { label: 'Planned', variant: 'beige' },
  paused: { label: 'Paused', variant: 'neutral' },
  completed: { label: 'Completed', variant: 'sage' },
};

export const CampaignsPage: React.FC = () => {
  const {
    campaigns,
    clients,
    posts,
    teamMembers,
    socialAccounts,
    activeClientId,
    canEditContent,
    addCampaign,
    updateCampaign,
    deleteCampaign,
    navigate,
  } = useApp();

  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    name: '',
    client_id: activeClientId !== 'all' ? activeClientId : clients[0]?.id || '',
    objective: 'Brand Awareness & Inquiries',
    description: '',
    target_audience: '',
    start_date: todayStr,
    end_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    platforms: ['instagram', 'linkedin'] as SocialPlatform[],
    assigned_member_ids: [] as string[],
    budget: 25000,
    currency: 'INR',
    status: 'planned' as Campaign['status'],
  });

  const hasLiveAccounts = socialAccounts.some((a) => a.connection_status === 'connected');

  const filteredCampaigns = useMemo(
    () =>
      campaigns.filter((c) => {
        if (companyFilter !== 'all' && c.client_id !== companyFilter) return false;
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        return true;
      }),
    [campaigns, companyFilter, statusFilter]
  );

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      name: '',
      client_id: activeClientId !== 'all' ? activeClientId : clients[0]?.id || '',
      objective: 'Brand Awareness & Inquiries',
      description: '',
      target_audience: '',
      start_date: todayStr,
      end_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      platforms: ['instagram', 'linkedin'],
      assigned_member_ids: [],
      budget: 2500,
      currency: 'AUD',
      status: 'planned',
    });
    setModalOpen(true);
  };

  const openEditModal = (cmp: Campaign) => {
    setEditingId(cmp.id);
    setForm({
      name: cmp.name,
      client_id: cmp.client_id || clients[0]?.id || '',
      objective: cmp.objective,
      description: cmp.description || '',
      target_audience: cmp.target_audience,
      start_date: cmp.start_date,
      end_date: cmp.end_date,
      platforms: cmp.platforms,
      assigned_member_ids: cmp.assigned_member_ids || [],
      budget: cmp.budget,
      currency: cmp.currency,
      status: cmp.status,
    });
    setModalOpen(true);
  };

  const togglePlatform = (pl: SocialPlatform) => {
    setForm((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(pl)
        ? prev.platforms.filter((p) => p !== pl)
        : [...prev.platforms, pl],
    }));
  };

  const toggleMember = (id: string) => {
    setForm((prev) => ({
      ...prev,
      assigned_member_ids: prev.assigned_member_ids.includes(id)
        ? prev.assigned_member_ids.filter((m) => m !== id)
        : [...prev.assigned_member_ids, id],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (editingId) {
      await updateCampaign(editingId, {
        ...form,
        client_id: form.client_id || null,
      });
    } else {
      await addCampaign({
        ...form,
        client_id: form.client_id || null,
        is_demo: !hasLiveAccounts,
        metrics: {
          reach: 0,
          impressions: 0,
          clicks: 0,
          conversions: 0,
          engagement_rate: 0,
        },
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#302720] tracking-tight">Campaign Management</h2>
          <p className="text-xs text-[#81766B] mt-1">
            Organize multi-company campaigns with timelines, objectives, assigned team members, and linked posts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            className="sf-input px-3 py-1.5 text-xs"
          >
            <option value="all">All Companies</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="sf-input px-3 py-1.5 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="planned">Planned</option>
            <option value="paused">Paused</option>
            <option value="completed">Completed</option>
          </select>

          {canEditContent && (
            <button
              type="button"
              onClick={openCreateModal}
              className="sf-btn-primary px-4 py-2 text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Campaign</span>
            </button>
          )}
        </div>
      </div>

      {!hasLiveAccounts && (
        <DemoNoticeBanner description="Campaign reach and engagement numbers marked as Demo reflect sample planning data until social channels are connected." />
      )}

      {filteredCampaigns.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="w-5 h-5" />}
          title="No campaigns matching filters"
          description="Create a structured campaign to coordinate posts, objectives, and team deliverables for a company."
          action={
            canEditContent ? (
              <button onClick={openCreateModal} className="sf-btn-primary px-4 py-2 text-xs">
                Create First Campaign
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredCampaigns.map((cmp) => {
            const comp = clients.find((c) => c.id === cmp.client_id);
            const linkedPosts = posts.filter((p) => p.campaign_id === cmp.id);
            const assignedMembers = teamMembers.filter((m) =>
              (cmp.assigned_member_ids || []).includes(m.id)
            );
            const st = STATUS_STYLE[cmp.status];

            return (
              <div key={cmp.id} className="sf-card p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant={st.variant}>{st.label}</Badge>
                        <span className="text-[11px] font-medium text-[#81766B]">
                          {comp?.name || 'General Workspace'}
                        </span>
                        {cmp.is_demo && <Badge variant="beige">Demo Metrics</Badge>}
                      </div>
                      <h3 className="text-base font-semibold text-[#302720] mt-2">{cmp.name}</h3>
                      <p className="text-xs text-[#302720] font-medium mt-0.5">{cmp.objective}</p>
                    </div>

                    {canEditContent && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(cmp)}
                          className="p-1.5 rounded-lg text-[#81766B] hover:text-[#302720] hover:bg-[#EAE1D2]"
                          title="Edit Campaign"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetId(cmp.id)}
                          className="p-1.5 rounded-lg text-[#81766B] hover:text-[#9E4738] hover:bg-[#F5E4E1]/60"
                          title="Delete Campaign"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {cmp.description && (
                    <p className="text-xs text-[#81766B] leading-relaxed">{cmp.description}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    {cmp.platforms.map((pl) => (
                      <PlatformPill key={pl} platform={pl} compact />
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-3 border-t border-[#D8CCBB]">
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <p className="text-[11px] text-[#81766B]">Timeline</p>
                      <p className="font-medium text-[#302720] mt-0.5 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-[#81766B]" />
                        <span>
                          {cmp.start_date.slice(5)} → {cmp.end_date.slice(5)}
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#81766B]">Budget</p>
                      <p className="font-semibold text-[#302720] mt-0.5">
                        {formatCurrency(cmp.budget || 0, cmp.currency || 'INR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#81766B]">Reach / Posts</p>
                      <p className="font-semibold text-[#302720] mt-0.5">
                        {formatNumber(cmp.metrics?.reach ?? 0)} · {linkedPosts.length} posts
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D8CCBB]">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#81766B]">
                      <Users className="w-3.5 h-3.5 text-[#81766B]" />
                      <span>
                        {assignedMembers.length > 0
                          ? assignedMembers.map((m) => m.full_name).join(', ')
                          : 'No team assigned'}
                      </span>
                    </div>

                    {canEditContent && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate('create-post', {
                            client_id: cmp.client_id,
                            campaign_id: cmp.id,
                            platforms: cmp.platforms,
                          })
                        }
                        className="text-xs font-medium text-[#302720] hover:text-[#806451]"
                      >
                        + Add Campaign Post
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Campaign' : 'Create Campaign'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Campaign Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Spring Heritage Painting Showcase"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Company</label>
              <select
                value={form.client_id}
                onChange={(e) => setForm({ ...form, client_id: e.target.value })}
                className="sf-input w-full px-3 py-2 text-xs"
              >
                <option value="">General Workspace</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Objective</label>
              <input
                type="text"
                value={form.objective}
                onChange={(e) => setForm({ ...form, objective: e.target.value })}
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as Campaign['status'] })}
                className="sf-input w-full px-3 py-2 text-xs"
              >
                <option value="planned">Planned</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Start Date</label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">End Date</label>
              <input
                type="date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Budget</label>
              <input
                type="number"
                min={0}
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })}
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Currency</label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="sf-input w-full px-3 py-2 text-xs"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="AUD">AUD (A$)</option>
                <option value="GBP">GBP (£)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Target Audience</label>
              <input
                type="text"
                value={form.target_audience}
                onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
                placeholder="Homeowners, SMEs, students..."
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#302720] mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Key deliverables, creative direction, and compliance notes..."
              className="sf-input w-full p-2.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#302720] mb-1.5">Platforms</label>
            <div className="flex flex-wrap gap-1.5">
              {PLATFORM_LIST.map((pl) => {
                const selected = form.platforms.includes(pl.id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => togglePlatform(pl.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                      selected
                        ? 'bg-[#EAE1D2] border-[#49372F] text-[#302720] font-medium'
                        : 'bg-[#FFFDF7] border-[#D8CCBB] text-[#81766B]'
                    }`}
                  >
                    {pl.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#302720] mb-1.5">
              Assigned Team Members
            </label>
            <div className="flex flex-wrap gap-1.5">
              {teamMembers.map((m) => {
                const selected = form.assigned_member_ids.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMember(m.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                      selected
                        ? 'bg-[#E7ECE4] border-[#82947B] text-[#302720] font-medium'
                        : 'bg-[#FFFDF7] border-[#D8CCBB] text-[#81766B]'
                    }`}
                  >
                    {m.full_name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#D8CCBB]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="sf-btn-secondary px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary px-5 py-2 text-xs">
              {editingId ? 'Save Changes' : 'Create Campaign'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (deleteTargetId) await deleteCampaign(deleteTargetId);
        }}
        title="Delete campaign"
        description="Are you sure you want to remove this campaign? Linked posts will remain in your planner."
        confirmLabel="Delete Campaign"
      />
    </div>
  );
};
