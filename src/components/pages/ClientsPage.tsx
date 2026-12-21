import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Building2,
  Calendar,
  Edit3,
  ExternalLink,
  FileBarChart,
  Globe,
  Mail,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportReportToPDF } from '../../lib/exportUtils';
import { formatNumber } from '../../lib/platforms';
import type { Client } from '../../types';
import { Badge, ConfirmModal, EmptyState, Modal, PlatformPill } from '../ui/Primitives';
import { PostStatusBadge } from '../ui/PostStatus';

type ClientTab =
  | 'overview'
  | 'planner'
  | 'create-post'
  | 'library'
  | 'accounts'
  | 'ideas'
  | 'tasks'
  | 'reports';

export const ClientsPage: React.FC<{ initialDisplayMode?: 'cards' | 'table' }> = ({
  initialDisplayMode = 'cards',
}) => {
  const {
    allClients,
    selectedClientDetailId,
    setSelectedClientDetailId,
    setActiveClientId,
    addClient,
    updateClient,
    deleteClient,
    companyCommunications,
    addCompanyCommunication,
    toggleOnboardingChecklistItem,
    addOnboardingChecklistItem,
    socialAccounts,
    allWorkspacePosts,
    allWorkspaceTasks,
    teamMembers,
    mediaAssets,
    savedContentIdeas,
    analyticsSeries,
    activeWorkspace,
    canManageCompany,
    canEditContent,
    navigate,
    globalSearch,
    pushToast,
  } = useApp();

  const [displayMode, setDisplayMode] = useState<'cards' | 'table'>(initialDisplayMode);
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [activeTab, setActiveTab] = useState<ClientTab>('overview');
  const [commMessage, setCommMessage] = useState('');
  const [commVisibility, setCommVisibility] = useState<'client' | 'internal'>('client');
  const [checklistInput, setChecklistInput] = useState('');
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const [form, setForm] = useState({
    name: '',
    industry: '',
    location: '',
    description: '',
    servicesText: '',
    contentFocusText: '',
    target_audience: '',
    brandColorsText: '#171717, #F5F5F5, #737373',
    brandFontsText: 'Inter, DM Sans',
    brand_guidelines: '',
    client_notes: '',
    brand_voice: '',
    contact_name: '',
    contact_email: '',
    contact_phone: '',
    website: '',
    logo_url: '',
    manager_id: '',
    is_billable_client: true,
    status: 'active' as Client['status'],
  });
  const [formError, setFormError] = useState<string | null>(null);

  const openCreateModal = () => {
    setEditingClient(null);
    setForm({
      name: '',
      industry: '',
      location: '',
      description: '',
      servicesText: '',
      contentFocusText: '',
      target_audience: '',
      brandColorsText: '#171717, #F5F5F5, #737373',
      brandFontsText: 'Inter, DM Sans',
      brand_guidelines: '',
      client_notes: '',
      brand_voice: '',
      contact_name: '',
      contact_email: '',
      contact_phone: '',
      website: '',
      logo_url: '',
      manager_id: teamMembers.find((m) => m.role === 'company_manager')?.id || '',
      is_billable_client: true,
      status: 'active',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (client: Client) => {
    setEditingClient(client);
    setForm({
      name: client.name,
      industry: client.industry,
      location: client.location || '',
      description: client.description || '',
      servicesText: (client.services ?? []).join(', '),
      contentFocusText: (client.content_focus ?? []).join(', '),
      target_audience: client.target_audience || '',
      brandColorsText: (client.brand_colors ?? ['#171717', '#F5F5F5']).join(', '),
      brandFontsText: (client.brand_fonts ?? ['Inter']).join(', '),
      brand_guidelines: client.brand_guidelines || '',
      client_notes: client.client_notes || '',
      brand_voice: client.brand_voice || '',
      contact_name: client.contact_name,
      contact_email: client.contact_email,
      contact_phone: client.contact_phone || '',
      website: client.website || '',
      logo_url: client.logo_url || '',
      manager_id: client.manager_id || '',
      is_billable_client: client.is_billable_client ?? true,
      status: client.status,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, logo_url: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.industry.trim()) {
      setFormError('Company name and industry are required.');
      return;
    }

    const services = form.servicesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const content_focus = form.contentFocusText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const brand_colors = form.brandColorsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const brand_fonts = form.brandFontsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: form.name.trim(),
      industry: form.industry.trim(),
      location: form.location.trim(),
      description: form.description.trim(),
      services,
      content_focus,
      target_audience: form.target_audience.trim(),
      brand_colors,
      brand_fonts,
      brand_guidelines: form.brand_guidelines.trim(),
      client_notes: form.client_notes.trim(),
      brand_voice: form.brand_voice.trim(),
      contact_name: form.contact_name.trim(),
      contact_email: form.contact_email.trim(),
      contact_phone: form.contact_phone.trim(),
      website: form.website.trim(),
      logo_url: form.logo_url,
      manager_id: form.manager_id || null,
      is_billable_client: form.is_billable_client,
      status: form.status,
    };

    if (editingClient) {
      await updateClient(editingClient.id, payload);
    } else {
      await addClient(payload);
    }
    setModalOpen(false);
  };

  const filteredClients = useMemo(
    () =>
      allClients.filter((c) => {
        if (!showArchived && c.status === 'archived') return false;
        if (
          globalSearch.trim() &&
          !c.name.toLowerCase().includes(globalSearch.toLowerCase()) &&
          !c.industry.toLowerCase().includes(globalSearch.toLowerCase()) &&
          !(c.location || '').toLowerCase().includes(globalSearch.toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [allClients, showArchived, globalSearch]
  );

  const detailClient = allClients.find((c) => c.id === selectedClientDetailId) || null;

  if (detailClient) {
    const cAccounts = socialAccounts.filter((a) => a.client_id === detailClient.id);
    const cPosts = allWorkspacePosts.filter((p) => p.client_id === detailClient.id);
    const cScheduled = cPosts.filter((p) => p.status === 'scheduled');
    const cTasks = allWorkspaceTasks.filter((t) => t.client_id === detailClient.id);
    const cMedia = mediaAssets.filter((m) => m.client_id === detailClient.id);
    const cIdeas = savedContentIdeas.filter((i) => i.company_id === detailClient.id);
    const cFollowers = cAccounts.reduce((s, a) => s + a.followers_count, 0);

    const tabs: { id: ClientTab; label: string }[] = [
      { id: 'overview', label: 'Company Overview' },
      { id: 'planner', label: `Content Planner (${cPosts.length})` },
      { id: 'create-post', label: 'Create Post' },
      { id: 'library', label: `Content Library (${cMedia.length})` },
      { id: 'accounts', label: `Social Accounts (${cAccounts.length})` },
      { id: 'ideas', label: `Content Ideas (${cIdeas.length})` },
      { id: 'tasks', label: `Tasks (${cTasks.length})` },
      { id: 'reports', label: 'Reports' },
    ];

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              onClick={() => setSelectedClientDetailId(null)}
              className="sf-btn-secondary p-2"
              aria-label="Back to companies"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-12 h-12 rounded-xl bg-[#EEEEEE] border border-[#D4D4D4] flex items-center justify-center overflow-hidden text-sm font-semibold text-[#333333] shrink-0">
              {detailClient.logo_url ? (
                <img src={detailClient.logo_url} alt="" className="w-full h-full object-cover" />
              ) : (
                detailClient.name.slice(0, 2).toUpperCase()
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-semibold text-[#171717] tracking-tight">{detailClient.name}</h2>
                <Badge variant={detailClient.status === 'active' ? 'sage' : 'beige'}>
                  {detailClient.status}
                </Badge>
              </div>
              <p className="text-xs text-[#525252]">
                {detailClient.industry}
                {detailClient.location ? ` • ${detailClient.location}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setActiveClientId(detailClient.id);
                navigate('ai-studio');
              }}
              className="sf-btn-secondary px-3 py-2 text-xs flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#525252]" />
              <span>AI Content Ideas</span>
            </button>
            <button
              onClick={() => {
                setActiveClientId(detailClient.id);
                pushToast('Workspace switched', `Active company switched to ${detailClient.name}.`, 'info');
              }}
              className="sf-btn-secondary px-3 py-2 text-xs"
            >
              Switch Workspace Here
            </button>
            <button
              onClick={() => navigate('create-post', { client_id: detailClient.id })}
              className="sf-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Post</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E5E5E5]">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-t-lg text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-[#EEEEEE] text-[#171717] border-b-2 border-[#171717]'
                  : 'text-[#525252] hover:text-[#171717] hover:bg-[#FAFAFA]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="sf-card p-6 space-y-4">
              <h3 className="text-sm font-semibold text-[#171717]">Company Profile</h3>
              {detailClient.description && (
                <p className="text-xs text-[#525252] leading-relaxed">{detailClient.description}</p>
              )}
              <div className="space-y-2 text-xs">
                {detailClient.location && (
                  <div className="flex items-center gap-2 text-[#525252]">
                    <MapPin className="w-3.5 h-3.5 text-[#525252]" />
                    <span>{detailClient.location}</span>
                  </div>
                )}
                {detailClient.contact_name && (
                  <div className="flex items-center gap-2 text-[#171717]">
                    <Building2 className="w-3.5 h-3.5 text-[#525252]" />
                    <span>Contact: {detailClient.contact_name}</span>
                  </div>
                )}
                {detailClient.contact_email && (
                  <div className="flex items-center gap-2 text-[#525252]">
                    <Mail className="w-3.5 h-3.5 text-[#525252]" />
                    <span>{detailClient.contact_email}</span>
                  </div>
                )}
                {detailClient.contact_phone && (
                  <div className="flex items-center gap-2 text-[#525252]">
                    <Phone className="w-3.5 h-3.5 text-[#525252]" />
                    <span>{detailClient.contact_phone}</span>
                  </div>
                )}
                {detailClient.website && (
                  <div className="flex items-center gap-2 text-[#525252]">
                    <Globe className="w-3.5 h-3.5 text-[#525252]" />
                    <span>{detailClient.website}</span>
                  </div>
                )}
              </div>

                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#525252] mb-1">Account Manager</p>
                  <p className="text-xs font-medium text-[#171717]">
                    {teamMembers.find((m) => m.id === detailClient.manager_id)?.full_name || 'Unassigned'}
                  </p>
                </div>
                {(detailClient.brand_fonts ?? []).length > 0 && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#525252] mb-1">Brand Fonts</p>
                    <p className="text-xs text-[#171717]">{(detailClient.brand_fonts ?? []).join(', ')}</p>
                  </div>
                )}
                {detailClient.brand_guidelines && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#525252] mb-1">Brand Guidelines</p>
                    <p className="text-xs text-[#525252] leading-relaxed">{detailClient.brand_guidelines}</p>
                  </div>
                )}
                {detailClient.client_notes && (
                  <div className="p-2.5 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5]">
                    <p className="text-[10px] uppercase tracking-wider text-[#525252] mb-1">Client Notes</p>
                    <p className="text-xs text-[#171717]">{detailClient.client_notes}</p>
                  </div>
                )}

              {(detailClient.brand_colors ?? []).length > 0 && (
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#525252] mb-1.5">Brand Colours</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {detailClient.brand_colors?.map((hex) => (
                      <div key={hex} className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] text-[10px]">
                        <span className="w-3 h-3 rounded-full border border-[#E5E5E5]" style={{ backgroundColor: hex }} />
                        <span>{hex}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {canManageCompany && (
                <button
                  onClick={() => openEditModal(detailClient)}
                  className="sf-btn-secondary w-full py-2 text-xs"
                >
                  Edit Company & Brand Profile
                </button>
              )}
            </div>

            <div className="lg:col-span-2 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="sf-card p-4">
                  <p className="text-xs text-[#525252]">Social Channels</p>
                  <p className="text-2xl font-semibold text-[#171717] mt-2">{cAccounts.length}</p>
                </div>
              <div className="sf-card p-4">
                <p className="text-xs text-[#525252]">Followers</p>
                <p className="text-2xl font-semibold text-[#171717] mt-2">{formatNumber(cFollowers)}</p>
              </div>
              <div className="sf-card p-4">
                <p className="text-xs text-[#525252]">Posts</p>
                <p className="text-2xl font-semibold text-[#171717] mt-2">{cPosts.length}</p>
              </div>
              <div className="sf-card p-4">
                <p className="text-xs text-[#525252]">Open Tasks</p>
                <p className="text-2xl font-semibold text-[#171717] mt-2">
                  {cTasks.filter((t) => t.status !== 'done').length}
                </p>
              </div>

              <div className="sf-card p-5 col-span-2 sm:col-span-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold text-[#171717]">Recent Company Posts</h4>
                  <button
                    onClick={() => setActiveTab('planner')}
                    className="text-xs text-[#171717] hover:text-[#333333]"
                  >
                    View all
                  </button>
                </div>
                <div className="space-y-2.5">
                  {cPosts.slice(0, 4).map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#171717] truncate">{p.caption}</p>
                        <div className="flex gap-1.5 mt-1">
                          {p.platforms.map((pl) => (
                            <PlatformPill key={pl} platform={pl} compact />
                          ))}
                        </div>
                      </div>
                      <PostStatusBadge status={p.status} />
                    </div>
                  ))}
                  {cPosts.length === 0 && (
                    <p className="text-xs text-[#525252]">No posts created for this company yet.</p>
                  )}
                </div>
              </div>
              </div>
              <div className="sf-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#171717]">Onboarding Checklist</h4>
                  <Badge variant="neutral">
                    {(detailClient.onboarding_checklist ?? []).filter((i) => i.completed).length} / {(detailClient.onboarding_checklist ?? []).length}
                  </Badge>
                </div>
                <div className="space-y-1.5">
                  {(detailClient.onboarding_checklist ?? []).map((item) => (
                    <label key={item.id} className="flex items-center gap-2.5 text-xs text-[#171717] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        disabled={!canEditContent}
                        onChange={() => toggleOnboardingChecklistItem(detailClient.id, item.id)}
                      />
                      <span className={item.completed ? 'line-through text-[#737373]' : ''}>{item.label}</span>
                    </label>
                  ))}
                </div>
                {canManageCompany && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!checklistInput.trim()) return;
                      await addOnboardingChecklistItem(detailClient.id, checklistInput.trim());
                      setChecklistInput('');
                    }}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={checklistInput}
                      onChange={(e) => setChecklistInput(e.target.value)}
                      placeholder="Add onboarding step..."
                      className="sf-input text-xs flex-1"
                    />
                    <button type="submit" className="sf-btn-secondary text-xs">Add</button>
                  </form>
                )}
              </div>

              <div className="sf-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#171717]">Client Communication History & Notes</h4>
                  {canEditContent && (
                    <select
                      value={commVisibility}
                      onChange={(e) => setCommVisibility(e.target.value as 'client' | 'internal')}
                      className="sf-input w-auto px-2.5 py-1 text-[11px]"
                    >
                      <option value="client">Client-Visible</option>
                      <option value="internal">Internal Team Note</option>
                    </select>
                  )}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!commMessage.trim()) return;
                    await addCompanyCommunication(detailClient.id, commMessage.trim(), commVisibility);
                    setCommMessage('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={commMessage}
                    onChange={(e) => setCommMessage(e.target.value)}
                    placeholder={`Log update or message for ${detailClient.name}...`}
                    className="sf-input text-xs flex-1"
                  />
                  <button type="submit" className="sf-btn-primary text-xs">Post</button>
                </form>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {companyCommunications
                    .filter((c) => c.company_id === detailClient.id)
                    .map((item) => (
                      <div key={item.id} className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-xs">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#171717]">
                            {item.author_name} ({item.visibility === 'internal' ? 'Internal' : 'Client Thread'})
                          </span>
                          <span className="text-[#737373]">{new Date(item.created_at).toLocaleString()}</span>
                        </div>
                        <p className="text-[#525252] mt-1">{item.message}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'planner' && (
          <div className="sf-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#171717]">Company Content Planner</h3>
                <p className="text-xs text-[#525252]">Scheduled and drafted posts for {detailClient.name}</p>
              </div>
              <button
                onClick={() => {
                  setActiveClientId(detailClient.id);
                  navigate('planner');
                }}
                className="sf-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Open Full Calendar</span>
              </button>
            </div>
            <div className="divide-y divide-[#E5E5E5]">
              {cPosts.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[#171717] truncate">{p.caption}</p>
                    <p className="text-[11px] text-[#525252] mt-0.5">
                      {p.scheduled_at ? new Date(p.scheduled_at).toLocaleString() : 'Unscheduled'}
                    </p>
                  </div>
                  <PostStatusBadge status={p.status} />
                </div>
              ))}
              {cPosts.length === 0 && (
                <p className="text-xs text-[#525252] py-6 text-center">No posts scheduled for {detailClient.name}.</p>
              )}
              <div className="sf-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#171717]">Onboarding Checklist</h4>
                  <Badge variant="neutral">
                    {(detailClient.onboarding_checklist ?? []).filter((i) => i.completed).length} / {(detailClient.onboarding_checklist ?? []).length}
                  </Badge>
                </div>
                <div className="space-y-1.5">
                  {(detailClient.onboarding_checklist ?? []).map((item) => (
                    <label key={item.id} className="flex items-center gap-2.5 text-xs text-[#171717] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        disabled={!canEditContent}
                        onChange={() => toggleOnboardingChecklistItem(detailClient.id, item.id)}
                      />
                      <span className={item.completed ? 'line-through text-[#737373]' : ''}>{item.label}</span>
                    </label>
                  ))}
                </div>
                {canManageCompany && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!checklistInput.trim()) return;
                      await addOnboardingChecklistItem(detailClient.id, checklistInput.trim());
                      setChecklistInput('');
                    }}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={checklistInput}
                      onChange={(e) => setChecklistInput(e.target.value)}
                      placeholder="Add onboarding step..."
                      className="sf-input text-xs flex-1"
                    />
                    <button type="submit" className="sf-btn-secondary text-xs">Add</button>
                  </form>
                )}
              </div>

              <div className="sf-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#171717]">Client Communication History & Notes</h4>
                  {canEditContent && (
                    <select
                      value={commVisibility}
                      onChange={(e) => setCommVisibility(e.target.value as 'client' | 'internal')}
                      className="sf-input w-auto px-2.5 py-1 text-[11px]"
                    >
                      <option value="client">Client-Visible</option>
                      <option value="internal">Internal Team Note</option>
                    </select>
                  )}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!commMessage.trim()) return;
                    await addCompanyCommunication(detailClient.id, commMessage.trim(), commVisibility);
                    setCommMessage('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={commMessage}
                    onChange={(e) => setCommMessage(e.target.value)}
                    placeholder={`Log update or message for ${detailClient.name}...`}
                    className="sf-input text-xs flex-1"
                  />
                  <button type="submit" className="sf-btn-primary text-xs">Post</button>
                </form>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {companyCommunications
                    .filter((c) => c.company_id === detailClient.id)
                    .map((item) => (
                      <div key={item.id} className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-xs">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#171717]">
                            {item.author_name} ({item.visibility === 'internal' ? 'Internal' : 'Client Thread'})
                          </span>
                          <span className="text-[#737373]">{new Date(item.created_at).toLocaleString()}</span>
                        </div>
                        <p className="text-[#525252] mt-1">{item.message}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'create-post' && (
          <div className="sf-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#171717]">Create Post for {detailClient.name}</h3>
              <p className="text-xs text-[#525252] mt-1">
                Compose copy, attach company media, preview channels, and schedule directly to the calendar.
              </p>
            </div>
            <button
              onClick={() => {
                setActiveClientId(detailClient.id);
                navigate('create-post', { client_id: detailClient.id });
              }}
              className="sf-btn-primary px-4 py-2 text-xs"
            >
              Open Post Studio
            </button>
          </div>
        )}

        {activeTab === 'library' && (
          <div className="sf-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#171717]">Company Content Library</h3>
              <button
                onClick={() => {
                  setActiveClientId(detailClient.id);
                  navigate('content-library');
                }}
                className="sf-btn-primary px-3.5 py-2 text-xs"
              >
                Manage Library
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {cMedia.map((asset) => (
                <div key={asset.id} className="rounded-xl border border-[#E5E5E5] overflow-hidden bg-[#F5F5F5]">
                  {asset.media_type === 'video' || asset.media_type === 'reel' ? (
                    <video src={asset.file_url} controls className="w-full h-28 object-cover" />
                  ) : asset.media_type === 'document' ? (
                    <div className="w-full h-28 flex items-center justify-center bg-[#FAFAFA] text-[11px] font-medium text-[#525252] px-2 text-center">
                      Document ({asset.mime_type || 'file'})
                    </div>
                  ) : (
                    <img src={asset.file_url} alt={asset.name} className="w-full h-28 object-cover" />
                  )}
                  <p className="p-2 text-[11px] text-[#171717] truncate">{asset.name}</p>
                </div>
              ))}
              {cMedia.length === 0 && (
                <p className="col-span-full text-xs text-[#525252] py-6 text-center">
                  No media assets uploaded for {detailClient.name} yet.
                </p>
              )}
              <div className="sf-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#171717]">Onboarding Checklist</h4>
                  <Badge variant="neutral">
                    {(detailClient.onboarding_checklist ?? []).filter((i) => i.completed).length} / {(detailClient.onboarding_checklist ?? []).length}
                  </Badge>
                </div>
                <div className="space-y-1.5">
                  {(detailClient.onboarding_checklist ?? []).map((item) => (
                    <label key={item.id} className="flex items-center gap-2.5 text-xs text-[#171717] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        disabled={!canEditContent}
                        onChange={() => toggleOnboardingChecklistItem(detailClient.id, item.id)}
                      />
                      <span className={item.completed ? 'line-through text-[#737373]' : ''}>{item.label}</span>
                    </label>
                  ))}
                </div>
                {canManageCompany && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!checklistInput.trim()) return;
                      await addOnboardingChecklistItem(detailClient.id, checklistInput.trim());
                      setChecklistInput('');
                    }}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={checklistInput}
                      onChange={(e) => setChecklistInput(e.target.value)}
                      placeholder="Add onboarding step..."
                      className="sf-input text-xs flex-1"
                    />
                    <button type="submit" className="sf-btn-secondary text-xs">Add</button>
                  </form>
                )}
              </div>

              <div className="sf-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#171717]">Client Communication History & Notes</h4>
                  {canEditContent && (
                    <select
                      value={commVisibility}
                      onChange={(e) => setCommVisibility(e.target.value as 'client' | 'internal')}
                      className="sf-input w-auto px-2.5 py-1 text-[11px]"
                    >
                      <option value="client">Client-Visible</option>
                      <option value="internal">Internal Team Note</option>
                    </select>
                  )}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!commMessage.trim()) return;
                    await addCompanyCommunication(detailClient.id, commMessage.trim(), commVisibility);
                    setCommMessage('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={commMessage}
                    onChange={(e) => setCommMessage(e.target.value)}
                    placeholder={`Log update or message for ${detailClient.name}...`}
                    className="sf-input text-xs flex-1"
                  />
                  <button type="submit" className="sf-btn-primary text-xs">Post</button>
                </form>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {companyCommunications
                    .filter((c) => c.company_id === detailClient.id)
                    .map((item) => (
                      <div key={item.id} className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-xs">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#171717]">
                            {item.author_name} ({item.visibility === 'internal' ? 'Internal' : 'Client Thread'})
                          </span>
                          <span className="text-[#737373]">{new Date(item.created_at).toLocaleString()}</span>
                        </div>
                        <p className="text-[#525252] mt-1">{item.message}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ideas' && (
          <div className="sf-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#171717]">Saved Content Ideas</h3>
                <p className="text-xs text-[#525252]">
                  Generate new post ideas tailored to {detailClient.name} ({detailClient.industry})
                </p>
              </div>
              <button
                onClick={() => {
                  setActiveClientId(detailClient.id);
                  navigate('ai-studio');
                }}
                className="sf-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate Ideas</span>
              </button>
            </div>
            <div className="space-y-2.5">
              {cIdeas.map((idea) => (
                <div key={idea.id} className="p-3.5 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5]">
                  <p className="text-xs font-semibold text-[#171717]">{idea.title}</p>
                  <p className="text-[11px] text-[#525252] mt-1">{idea.content}</p>
                </div>
              ))}
              {cIdeas.length === 0 && (
                <p className="text-xs text-[#525252] py-6 text-center">No saved content ideas yet.</p>
              )}
              <div className="sf-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#171717]">Onboarding Checklist</h4>
                  <Badge variant="neutral">
                    {(detailClient.onboarding_checklist ?? []).filter((i) => i.completed).length} / {(detailClient.onboarding_checklist ?? []).length}
                  </Badge>
                </div>
                <div className="space-y-1.5">
                  {(detailClient.onboarding_checklist ?? []).map((item) => (
                    <label key={item.id} className="flex items-center gap-2.5 text-xs text-[#171717] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        disabled={!canEditContent}
                        onChange={() => toggleOnboardingChecklistItem(detailClient.id, item.id)}
                      />
                      <span className={item.completed ? 'line-through text-[#737373]' : ''}>{item.label}</span>
                    </label>
                  ))}
                </div>
                {canManageCompany && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!checklistInput.trim()) return;
                      await addOnboardingChecklistItem(detailClient.id, checklistInput.trim());
                      setChecklistInput('');
                    }}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={checklistInput}
                      onChange={(e) => setChecklistInput(e.target.value)}
                      placeholder="Add onboarding step..."
                      className="sf-input text-xs flex-1"
                    />
                    <button type="submit" className="sf-btn-secondary text-xs">Add</button>
                  </form>
                )}
              </div>

              <div className="sf-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#171717]">Client Communication History & Notes</h4>
                  {canEditContent && (
                    <select
                      value={commVisibility}
                      onChange={(e) => setCommVisibility(e.target.value as 'client' | 'internal')}
                      className="sf-input w-auto px-2.5 py-1 text-[11px]"
                    >
                      <option value="client">Client-Visible</option>
                      <option value="internal">Internal Team Note</option>
                    </select>
                  )}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!commMessage.trim()) return;
                    await addCompanyCommunication(detailClient.id, commMessage.trim(), commVisibility);
                    setCommMessage('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={commMessage}
                    onChange={(e) => setCommMessage(e.target.value)}
                    placeholder={`Log update or message for ${detailClient.name}...`}
                    className="sf-input text-xs flex-1"
                  />
                  <button type="submit" className="sf-btn-primary text-xs">Post</button>
                </form>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {companyCommunications
                    .filter((c) => c.company_id === detailClient.id)
                    .map((item) => (
                      <div key={item.id} className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-xs">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#171717]">
                            {item.author_name} ({item.visibility === 'internal' ? 'Internal' : 'Client Thread'})
                          </span>
                          <span className="text-[#737373]">{new Date(item.created_at).toLocaleString()}</span>
                        </div>
                        <p className="text-[#525252] mt-1">{item.message}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'tasks' && (
          <div className="sf-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#171717]">Company Tasks ({cTasks.length})</h3>
              <button
                onClick={() => {
                  setActiveClientId(detailClient.id);
                  navigate('tasks');
                }}
                className="sf-btn-primary px-3.5 py-2 text-xs"
              >
                Open Task Board
              </button>
            </div>
            <div className="divide-y divide-[#E5E5E5]">
              {cTasks.map((t) => (
                <div key={t.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-medium text-[#171717]">{t.title}</p>
                    <p className="text-[11px] text-[#525252]">Due: {t.due_date || '—'} • Priority: {t.priority}</p>
                  </div>
                  <Badge variant={t.status === 'done' ? 'sage' : 'beige'}>{t.status}</Badge>
                </div>
              ))}
              {cTasks.length === 0 && (
                <p className="text-xs text-[#525252] py-6 text-center">No tasks assigned to {detailClient.name}.</p>
              )}
              <div className="sf-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#171717]">Onboarding Checklist</h4>
                  <Badge variant="neutral">
                    {(detailClient.onboarding_checklist ?? []).filter((i) => i.completed).length} / {(detailClient.onboarding_checklist ?? []).length}
                  </Badge>
                </div>
                <div className="space-y-1.5">
                  {(detailClient.onboarding_checklist ?? []).map((item) => (
                    <label key={item.id} className="flex items-center gap-2.5 text-xs text-[#171717] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        disabled={!canEditContent}
                        onChange={() => toggleOnboardingChecklistItem(detailClient.id, item.id)}
                      />
                      <span className={item.completed ? 'line-through text-[#737373]' : ''}>{item.label}</span>
                    </label>
                  ))}
                </div>
                {canManageCompany && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!checklistInput.trim()) return;
                      await addOnboardingChecklistItem(detailClient.id, checklistInput.trim());
                      setChecklistInput('');
                    }}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={checklistInput}
                      onChange={(e) => setChecklistInput(e.target.value)}
                      placeholder="Add onboarding step..."
                      className="sf-input text-xs flex-1"
                    />
                    <button type="submit" className="sf-btn-secondary text-xs">Add</button>
                  </form>
                )}
              </div>

              <div className="sf-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#171717]">Client Communication History & Notes</h4>
                  {canEditContent && (
                    <select
                      value={commVisibility}
                      onChange={(e) => setCommVisibility(e.target.value as 'client' | 'internal')}
                      className="sf-input w-auto px-2.5 py-1 text-[11px]"
                    >
                      <option value="client">Client-Visible</option>
                      <option value="internal">Internal Team Note</option>
                    </select>
                  )}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!commMessage.trim()) return;
                    await addCompanyCommunication(detailClient.id, commMessage.trim(), commVisibility);
                    setCommMessage('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={commMessage}
                    onChange={(e) => setCommMessage(e.target.value)}
                    placeholder={`Log update or message for ${detailClient.name}...`}
                    className="sf-input text-xs flex-1"
                  />
                  <button type="submit" className="sf-btn-primary text-xs">Post</button>
                </form>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {companyCommunications
                    .filter((c) => c.company_id === detailClient.id)
                    .map((item) => (
                      <div key={item.id} className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-xs">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#171717]">
                            {item.author_name} ({item.visibility === 'internal' ? 'Internal' : 'Client Thread'})
                          </span>
                          <span className="text-[#737373]">{new Date(item.created_at).toLocaleString()}</span>
                        </div>
                        <p className="text-[#525252] mt-1">{item.message}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'accounts' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {cAccounts.map((acc) => (
              <div key={acc.id} className="sf-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <PlatformPill platform={acc.platform} />
                  <Badge variant={acc.connection_status === 'connected' ? 'sage' : 'beige'}>
                    {acc.connection_status}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#171717]">{acc.account_name}</p>
                  <p className="text-xs text-[#525252]">{acc.handle}</p>
                </div>
                <p className="text-xs text-[#171717]">{formatNumber(acc.followers_count)} followers</p>
              </div>
            ))}
            {cAccounts.length === 0 && (
              <div className="col-span-full">
                <EmptyState
                  icon={<Building2 className="w-5 h-5" />}
                  title="No social accounts linked"
                  description="Add or connect social profiles for this company in Social Accounts."
                  action={
                    <button onClick={() => navigate('social-accounts')} className="sf-btn-primary px-4 py-2 text-xs">
                      Go to Social Accounts
                    </button>
                  }
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="sf-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#171717]">Company Performance & Reports</h3>
              <p className="text-xs text-[#525252] mt-1">
                {formatNumber(cFollowers)} tracked followers • {cPosts.filter((p) => p.status === 'published').length} published • {cScheduled.length} scheduled
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setActiveClientId(detailClient.id);
                  navigate('analytics');
                }}
                className="sf-btn-secondary px-3.5 py-2 text-xs"
              >
                View Analytics
              </button>
              <button
                onClick={() => {
                  exportReportToPDF({
                    title: 'Company Performance Report',
                    workspaceName: activeWorkspace.name,
                    client: detailClient,
                    dateRangeLabel: 'Last 30 Days',
                    isDemoData: true,
                    kpis: {
                      followers: cFollowers,
                      reach: Math.round(analyticsSeries.reduce((s, d) => s + d.reach, 0) * 0.45),
                      impressions: Math.round(analyticsSeries.reduce((s, d) => s + d.impressions, 0) * 0.45),
                      engagementRate: 4.65,
                      publishedPosts: cPosts.filter((p) => p.status === 'published').length,
                      scheduledPosts: cScheduled.length,
                    },
                    analyticsSeries,
                    accounts: cAccounts,
                    topPosts: cPosts.filter((p) => p.status === 'published'),
                    campaigns: [],
                  });
                  pushToast('Company PDF exported', `${detailClient.name} report downloaded.`, 'success');
                }}
                className="sf-btn-primary px-4 py-2 text-xs flex items-center gap-1.5"
              >
                <FileBarChart className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
              <div className="sf-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#171717]">Onboarding Checklist</h4>
                  <Badge variant="neutral">
                    {(detailClient.onboarding_checklist ?? []).filter((i) => i.completed).length} / {(detailClient.onboarding_checklist ?? []).length}
                  </Badge>
                </div>
                <div className="space-y-1.5">
                  {(detailClient.onboarding_checklist ?? []).map((item) => (
                    <label key={item.id} className="flex items-center gap-2.5 text-xs text-[#171717] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        disabled={!canEditContent}
                        onChange={() => toggleOnboardingChecklistItem(detailClient.id, item.id)}
                      />
                      <span className={item.completed ? 'line-through text-[#737373]' : ''}>{item.label}</span>
                    </label>
                  ))}
                </div>
                {canManageCompany && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!checklistInput.trim()) return;
                      await addOnboardingChecklistItem(detailClient.id, checklistInput.trim());
                      setChecklistInput('');
                    }}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={checklistInput}
                      onChange={(e) => setChecklistInput(e.target.value)}
                      placeholder="Add onboarding step..."
                      className="sf-input text-xs flex-1"
                    />
                    <button type="submit" className="sf-btn-secondary text-xs">Add</button>
                  </form>
                )}
              </div>

              <div className="sf-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#171717]">Client Communication History & Notes</h4>
                  {canEditContent && (
                    <select
                      value={commVisibility}
                      onChange={(e) => setCommVisibility(e.target.value as 'client' | 'internal')}
                      className="sf-input w-auto px-2.5 py-1 text-[11px]"
                    >
                      <option value="client">Client-Visible</option>
                      <option value="internal">Internal Team Note</option>
                    </select>
                  )}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!commMessage.trim()) return;
                    await addCompanyCommunication(detailClient.id, commMessage.trim(), commVisibility);
                    setCommMessage('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={commMessage}
                    onChange={(e) => setCommMessage(e.target.value)}
                    placeholder={`Log update or message for ${detailClient.name}...`}
                    className="sf-input text-xs flex-1"
                  />
                  <button type="submit" className="sf-btn-primary text-xs">Post</button>
                </form>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {companyCommunications
                    .filter((c) => c.company_id === detailClient.id)
                    .map((item) => (
                      <div key={item.id} className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-xs">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#171717]">
                            {item.author_name} ({item.visibility === 'internal' ? 'Internal' : 'Client Thread'})
                          </span>
                          <span className="text-[#737373]">{new Date(item.created_at).toLocaleString()}</span>
                        </div>
                        <p className="text-[#525252] mt-1">{item.message}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#171717] tracking-tight">Company Management</h2>
          <p className="text-xs text-[#525252] mt-1">
            Manage multi-company workspaces, brand profiles, AI strategy knowledge, and isolated schedules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <div className="inline-flex rounded-xl bg-[#FAFAFA] p-1 border border-[#E5E5E5]">
            {(['cards', 'table'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDisplayMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                  displayMode === m ? 'bg-[#FFFFFF] text-[#171717] shadow-xs' : 'text-[#525252]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowArchived((s) => !s)}
            className="sf-btn-secondary px-3 py-2 text-xs"
          >
            {showArchived ? 'Hide Archived' : 'Show Archived'}
          </button>
          {canManageCompany && (
            <button
              onClick={openCreateModal}
              className="sf-btn-primary px-4 py-2 text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Company</span>
            </button>
          )}
        </div>
      </div>

      {filteredClients.length === 0 ? (
        <EmptyState
          icon={<Building2 className="w-5 h-5" />}
          title="No companies found"
          description="Add a new company with its industry, services, audience, and tone to provision an isolated workspace and AI brand profile."
          action={
            <button onClick={openCreateModal} className="sf-btn-primary px-4 py-2 text-xs">
              Add First Company
            </button>
          }
        />
      ) : displayMode === 'table' ? (
        <div className="sf-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#F5F5F5] border-b border-[#E5E5E5] text-[11px] text-[#525252]">
                <tr>
                  <th className="py-3 px-4 font-medium">Company</th>
                  <th className="py-3 px-4 font-medium">Manager</th>
                  <th className="py-3 px-4 font-medium">Accounts</th>
                  <th className="py-3 px-4 font-medium">Assigned Team</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Created</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {filteredClients.map((client) => {
                  const cAccounts = socialAccounts.filter((a) => a.client_id === client.id);
                  const manager = teamMembers.find((m) => m.id === client.manager_id);
                  const assignedTeam = teamMembers.filter(
                    (m) => m.role === 'super_admin' || (m.assigned_company_ids || []).includes(client.id)
                  );
                  return (
                    <tr key={client.id} className="hover:bg-[#F5F5F5]/60">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#171717]">{client.name}</p>
                        <p className="text-[11px] text-[#525252]">{client.industry}</p>
                      </td>
                      <td className="py-3 px-4 text-[#525252]">
                        {manager?.full_name || 'Unassigned'}
                      </td>
                      <td className="py-3 px-4 text-[#171717]">{cAccounts.length} connected</td>
                      <td className="py-3 px-4 text-[#525252]">
                        {assignedTeam.map((m) => m.full_name).join(', ') || 'None'}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={client.status === 'active' ? 'sage' : 'neutral'}>
                          {client.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-[#525252] whitespace-nowrap">
                        {new Date(client.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClientDetailId(client.id);
                            setActiveTab('overview');
                          }}
                          className="sf-btn-primary px-2.5 py-1 text-[11px]"
                        >
                          View Workspace
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('team')}
                          className="sf-btn-secondary px-2.5 py-1 text-[11px]"
                        >
                          Manage Team
                        </button>
                        {canManageCompany && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(client)}
                              className="sf-btn-secondary px-2.5 py-1 text-[11px]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateClient(client.id, {
                                  status: client.status === 'archived' ? 'active' : 'archived',
                                })
                              }
                              className="sf-btn-secondary px-2.5 py-1 text-[11px]"
                            >
                              {client.status === 'archived' ? 'Restore' : 'Archive'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  title: `Delete ${client.name}?`,
                                  description: 'This permanently removes the company profile from this workspace.',
                                  confirmLabel: 'Delete Company',
                                  onConfirm: () => deleteClient(client.id),
                                })
                              }
                              className="sf-btn-secondary px-2.5 py-1 text-[11px] text-[#991B1B]"
                            >
                              Delete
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
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredClients.map((client) => {
            const cAccounts = socialAccounts.filter((a) => a.client_id === client.id);
            const cPosts = allWorkspacePosts.filter((p) => p.client_id === client.id);
            const cTasks = allWorkspaceTasks.filter((t) => t.client_id === client.id && t.status !== 'done');

            return (
              <div key={client.id} className="sf-card sf-card-hover p-6 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-[#EEEEEE] border border-[#D4D4D4] flex items-center justify-center overflow-hidden text-xs font-semibold text-[#333333] shrink-0">
                        {client.logo_url ? (
                          <img src={client.logo_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          client.name.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[#171717] truncate">{client.name}</h3>
                        <p className="text-xs text-[#525252] truncate">{client.industry}</p>
                        {client.location && (
                          <p className="text-[11px] text-[#171717] truncate">{client.location}</p>
                        )}
                      </div>
                    </div>
                    <Badge variant={client.status === 'active' ? 'sage' : client.status === 'archived' ? 'neutral' : 'beige'}>
                      {client.status}
                    </Badge>
                  </div>

                  {client.description && (
                    <p className="mt-3 text-xs text-[#525252] line-clamp-2 leading-relaxed">
                      {client.description}
                    </p>
                  )}
                  <p className="mt-2 text-[11px] text-[#737373]">
                    Account Manager:{' '}
                    <strong className="text-[#171717] font-medium">
                      {teamMembers.find((m) => m.id === client.manager_id)?.full_name || 'Unassigned'}
                    </strong>
                  </p>

                  <div className="grid grid-cols-3 gap-2 mt-4">
                    <div className="p-2.5 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] text-center">
                      <p className="text-xs font-semibold text-[#171717]">{cAccounts.length}</p>
                      <p className="text-[10px] text-[#525252]">Accounts</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] text-center">
                      <p className="text-xs font-semibold text-[#171717]">{cPosts.length}</p>
                      <p className="text-[10px] text-[#525252]">Posts</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] text-center">
                      <p className="text-xs font-semibold text-[#171717]">{cTasks.length}</p>
                      <p className="text-[10px] text-[#525252]">Open Tasks</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E5E5E5]">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setSelectedClientDetailId(client.id);
                        setActiveTab('overview');
                      }}
                      className="sf-btn-primary px-3 py-1.5 text-xs flex items-center gap-1.5"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => {
                        setActiveClientId(client.id);
                        navigate('ai-studio');
                      }}
                      className="sf-btn-secondary px-2.5 py-1.5 text-xs flex items-center gap-1"
                      title="Open AI Marketing Assistant"
                    >
                      <Sparkles className="w-3 h-3 text-[#525252]" />
                      <span>AI</span>
                    </button>
                  </div>
                  {canManageCompany && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(client)}
                        className="p-1.5 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#FAFAFA]"
                        title="Edit company"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          updateClient(client.id, {
                            status: client.status === 'archived' ? 'active' : 'archived',
                          })
                        }
                        className="p-1.5 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#FAFAFA]"
                        title={client.status === 'archived' ? 'Restore company' : 'Archive company'}
                      >
                        {client.status === 'archived' ? (
                          <RotateCcw className="w-3.5 h-3.5" />
                        ) : (
                          <Archive className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        onClick={() =>
                          setConfirmState({
                            title: `Delete ${client.name}?`,
                            description: 'This permanently removes the company profile from this workspace.',
                            confirmLabel: 'Delete Company',
                            onConfirm: () => deleteClient(client.id),
                          })
                        }
                        className="p-1.5 rounded-lg text-[#525252] hover:text-[#991B1B] hover:bg-[#F5ECEC]"
                        title="Delete company"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Company Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingClient ? `Edit ${editingClient.name}` : 'Add New Company'}
        subtitle="Automatically creates an isolated company workspace and AI brand profile."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveClient} className="space-y-4">
          {formError && (
            <div className="px-3 py-2 rounded-lg bg-[#F5ECEC] text-xs text-[#991B1B]">{formError}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Company Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Enter company name..."
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Industry *</label>
              <input
                type="text"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder="e.g., Hospitality, Legal, Construction"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Location</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g., Melbourne, Australia"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Website</label>
              <input
                type="url"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://company.com"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">Business Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="What the company does, key value proposition, and market focus..."
              className="sf-input w-full p-2.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">Target Audience</label>
            <input
              type="text"
              value={form.target_audience}
              onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
              placeholder="Who this company wants to reach..."
              className="sf-input w-full px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">
                Services (comma-separated)
              </label>
              <input
                type="text"
                value={form.servicesText}
                onChange={(e) => setForm({ ...form, servicesText: e.target.value })}
                placeholder="Consultation, Maintenance, Design"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">
                Content Focus Topics (comma-separated)
              </label>
              <input
                type="text"
                value={form.contentFocusText}
                onChange={(e) => setForm({ ...form, contentFocusText: e.target.value })}
                placeholder="Tips, Case studies, FAQs"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">
                Preferred Tone of Voice
              </label>
              <input
                type="text"
                value={form.brand_voice}
                onChange={(e) => setForm({ ...form, brand_voice: e.target.value })}
                placeholder="Warm, trustworthy, Australian English..."
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">
                Brand Colours (comma-separated hex)
              </label>
              <input
                type="text"
                value={form.brandColorsText}
                onChange={(e) => setForm({ ...form, brandColorsText: e.target.value })}
                placeholder="#171717, #F5F5F5, #171717"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Company Manager</label>
              <select
                value={form.manager_id}
                onChange={(e) => setForm({ ...form, manager_id: e.target.value })}
                className="sf-input w-full px-3 py-2 text-xs"
              >
                <option value="">Unassigned</option>
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Contact Name</label>
              <input
                type="text"
                value={form.contact_name}
                onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                placeholder="Primary contact"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Contact Email</label>
              <input
                type="email"
                value={form.contact_email}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                placeholder="contact@company.com"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as Client['status'] })}
                className="sf-input w-full px-3 py-2 text-xs"
              >
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="onboarding">Onboarding</option>
                <option value="inactive">Inactive</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Contact Phone</label>
              <input
                type="text"
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                placeholder="+61 3 9000 0000"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Brand Fonts (comma-separated)</label>
              <input
                type="text"
                value={form.brandFontsText}
                onChange={(e) => setForm({ ...form, brandFontsText: e.target.value })}
                placeholder="Inter, DM Sans"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">Brand Guidelines</label>
            <textarea
              rows={2}
              value={form.brand_guidelines}
              onChange={(e) => setForm({ ...form, brand_guidelines: e.target.value })}
              placeholder="Visual composition, logo spacing, terminology rules..."
              className="sf-input w-full p-2.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Internal Client Notes</label>
              <input
                type="text"
                value={form.client_notes}
                onChange={(e) => setForm({ ...form, client_notes: e.target.value })}
                placeholder="Preferences, cadence notes, VIP reminders..."
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#171717] pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_billable_client}
                onChange={(e) => setForm({ ...form, is_billable_client: e.target.checked })}
              />
              <span>Billable Client (link to Billing & Invoices)</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">Company Logo</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleLogoFile}
              className="text-xs text-[#525252] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#E5E5E5] file:bg-[#F5F5F5] file:text-xs file:text-[#171717]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="sf-btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
              {editingClient ? 'Save Company' : 'Create Company & Brand Profile'}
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
      />
    </div>
  );
};
