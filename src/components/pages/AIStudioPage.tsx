import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Building2,
  CalendarPlus,
  Check,
  CheckSquare,
  Copy,
  Lightbulb,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORM_LIST } from '../../lib/platforms';
import { getAuthToken, resolveApiUrl } from '../../lib/apiClient';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import type { AIStudioRequest, SocialPlatform, TaskPriority } from '../../types';
import { Badge, EmptyState, Modal, PlatformPill } from '../ui/Primitives';

interface GeneratedIdea {
  id: string;
  title: string;
  description: string;
  format?: string;
}

export const AIStudioPage: React.FC = () => {
  const {
    clients,
    activeClientId,
    setActiveClientId,
    savedContentIdeas,
    teamMembers,
    saveContentIdea,
    deleteContentIdea,
    addTask,
    navigate,
    pushToast,
  } = useApp();

  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(() =>
    activeClientId !== 'all' ? activeClientId : clients[0]?.id || ''
  );
  const [platform, setPlatform] = useState<SocialPlatform>('instagram');
  const [ideaCount, setIdeaCount] = useState<number>(8);
  const [topic, setTopic] = useState('');

  const [generatedIdeas, setGeneratedIdeas] = useState<GeneratedIdea[]>([]);
  const [loading, setLoading] = useState(false);
  const [configNotice, setConfigNotice] = useState<string | null>(null);
  const [localBackendReady, setLocalBackendReady] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Convert Idea to Task modal
  const [taskTarget, setTaskTarget] = useState<{ title: string; content: string } | null>(null);
  const [taskAssignee, setTaskAssignee] = useState(teamMembers[0]?.id || '');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskDueDate, setTaskDueDate] = useState(
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );

  useEffect(() => {
    let cancelled = false;
    const token = getAuthToken();
    fetch(resolveApiUrl('/api/ai-ideas/status'), {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean } | null) => {
        if (!cancelled && data?.configured) {
          setLocalBackendReady(true);
        }
      })
      .catch(() => {
        // Ignore when running on static hosting without local backend proxy
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (activeClientId !== 'all') {
      setSelectedCompanyId(activeClientId);
    } else if (!selectedCompanyId && clients[0]) {
      setSelectedCompanyId(clients[0].id);
    }
  }, [activeClientId, clients, selectedCompanyId]);

  const activeCompany = useMemo(
    () => clients.find((c) => c.id === selectedCompanyId) || clients[0] || null,
    [clients, selectedCompanyId]
  );

  const companySavedIdeas = useMemo(
    () => savedContentIdeas.filter((i) => !activeCompany || i.company_id === activeCompany.id),
    [savedContentIdeas, activeCompany]
  );

  const isAiBackendReady = localBackendReady || isSupabaseConfigured;

  const handleGenerateIdeas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompany) return;
    setConfigNotice(null);

    if (!topic.trim()) {
      pushToast('Enter a topic or request', 'Describe what kind of post ideas you need.', 'error');
      return;
    }

    const bp = activeCompany.brand_profile;
    const requestBody: AIStudioRequest = {
      topic: topic.trim(),
      platform,
      count: ideaCount,
      companyProfile: {
        name: activeCompany.name,
        industry: activeCompany.industry,
        location: activeCompany.location,
        description: activeCompany.description,
        services: activeCompany.services ?? bp?.services ?? [],
        contentFocus: activeCompany.content_focus ?? bp?.content_focus ?? [],
        targetAudience: activeCompany.target_audience ?? bp?.target_audience ?? '',
        tone: activeCompany.brand_voice ?? bp?.preferred_tone ?? '',
        complianceRules: bp?.compliance_rules ?? [],
      },
    };

    const applyGeneratedIdeas = (
      ideas: { title?: string; description?: string; format?: string }[]
    ) => {
      setGeneratedIdeas(
        ideas.map((item, idx) => ({
          id: `gen-${Date.now()}-${idx}`,
          title: item.title || `Post Idea ${idx + 1}`,
          description: item.description || '',
          format: item.format,
        }))
      );
      pushToast('Ideas generated', `${ideas.length} post ideas ready for ${activeCompany.name}.`, 'success');
    };

    setLoading(true);
    try {
      let handledByLocalBackend = false;

      try {
        const token = getAuthToken();
        const localRes = await fetch(resolveApiUrl('/api/ai-ideas'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(requestBody),
        });
        const contentType = localRes.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const localData = (await localRes.json()) as {
            configured?: boolean;
            error?: string;
            ideas?: { title?: string; description?: string; format?: string }[];
          };
          if (localRes.ok && Array.isArray(localData.ideas)) {
            setLocalBackendReady(true);
            applyGeneratedIdeas(localData.ideas);
            return;
          }
          if (localData.configured === false && !isSupabaseConfigured) {
            setConfigNotice(
              localData.error ||
                'AI API key is missing on the backend. Add GEMINI_API_KEY in .env or Supabase Edge Function secrets.'
            );
            return;
          }
          if (localData.configured && localData.error) {
            handledByLocalBackend = true;
            setConfigNotice(localData.error);
            return;
          }
        }
      } catch {
        // Fall through to Supabase Edge Function when local middleware is not present
      }

      if (handledByLocalBackend) return;

      if (!isSupabaseConfigured || !supabase) {
        setConfigNotice(
          'AI API is not configured. Add GEMINI_API_KEY to .env for the local server backend, or set GEMINI_API_KEY in Supabase Edge Function secrets for `ai-studio`.'
        );
        return;
      }

      const { data, error } = await supabase.functions.invoke('ai-studio', {
        body: requestBody,
      });

      if (error || data?.configured === false) {
        setConfigNotice(
          data?.error ||
            error?.message ||
            'AI API key is missing on the backend. Configure GEMINI_API_KEY or OPENAI_API_KEY in Supabase Edge Function secrets.'
        );
      } else if (Array.isArray(data?.ideas)) {
        applyGeneratedIdeas(data.ideas);
      }
    } catch (err) {
      setConfigNotice(err instanceof Error ? err.message : 'Unable to reach AI backend.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
    pushToast('Idea copied', undefined, 'success');
  };

  const handleConvertToTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTarget || !activeCompany) return;
    await addTask({
      title: taskTarget.title.trim(),
      description: taskTarget.content,
      client_id: activeCompany.id,
      assigned_to: taskAssignee || null,
      due_date: taskDueDate,
      priority: taskPriority,
      status: 'todo',
    });
    setTaskTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl font-semibold text-[#171717] tracking-tight">AI Content Ideas</h2>
            <Badge variant={isAiBackendReady ? 'sage' : 'beige'}>
              {isAiBackendReady ? 'Backend AI Ready' : 'API Secret Required'}
            </Badge>
          </div>
          <p className="text-xs sm:text-[13px] text-[#525252] mt-1">
            Generate 5–10 tailored social media post ideas using your selected company’s business profile.
          </p>
        </div>
      </div>

      {/* Prompt Form Card */}
      <form onSubmit={handleGenerateIdeas} className="sf-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1.5">Company</label>
            <div className="relative flex items-center">
              <Building2 className="w-3.5 h-3.5 text-[#525252] absolute left-3 pointer-events-none" />
              <select
                value={activeCompany?.id || ''}
                onChange={(e) => {
                  setSelectedCompanyId(e.target.value);
                  setActiveClientId(e.target.value);
                  setGeneratedIdeas([]);
                  setConfigNotice(null);
                }}
                className="sf-input w-full pl-8 pr-3 py-2 text-xs font-medium"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1.5">Social Platform</label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as SocialPlatform)}
              className="sf-input w-full px-3 py-2 text-xs"
            >
              {PLATFORM_LIST.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1.5">Number of Ideas</label>
            <select
              value={ideaCount}
              onChange={(e) => setIdeaCount(Number(e.target.value))}
              className="sf-input w-full px-3 py-2 text-xs"
            >
              <option value={5}>5 post ideas</option>
              <option value={8}>8 post ideas</option>
              <option value={10}>10 post ideas</option>
            </select>
          </div>
        </div>

        {activeCompany && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] text-[11px] text-[#525252] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#171717]">{activeCompany.name}</strong> • {activeCompany.industry}
              {activeCompany.location ? ` (${activeCompany.location})` : ''}
            </span>
            <span className="text-[#525252]">
              Audience: {activeCompany.target_audience || 'General audience'}
            </span>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[#171717] mb-1.5">
            Topic or Request
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                activeCompany?.id === 'comp-visa-nation'
                  ? 'e.g., Visa documentation awareness and student visa FAQs'
                  : activeCompany?.id === 'comp-finemark'
                    ? 'e.g., Interior painting transformations and wall prep tips in Melbourne'
                    : 'Enter a topic, service, or campaign goal...'
              }
              className="sf-input flex-1 px-3.5 py-2.5 text-xs"
            />
            <button
              type="submit"
              disabled={loading}
              className="sf-btn-primary px-5 py-2.5 text-xs flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{loading ? 'Generating...' : 'Generate Post Ideas'}</span>
            </button>
          </div>
        </div>

        {configNotice && (
          <div className="p-4 rounded-xl bg-[#EEEEEE]/80 border border-[#D4D4D4] space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
              <AlertTriangle className="w-4 h-4 text-[#525252]" />
              <span>AI API Key Not Configured</span>
            </div>
            <p className="text-xs text-[#333333] leading-relaxed">{configNotice}</p>
            <div className="p-2.5 rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] text-[11px] font-mono text-[#171717] flex items-center gap-2">
              <Terminal className="w-3.5 h-3.5 text-[#525252] shrink-0" />
              <span className="truncate">
                supabase secrets set GEMINI_API_KEY=your_key && supabase functions deploy ai-studio
              </span>
            </div>
          </div>
        )}
      </form>

      {/* Two-Column Results: Generated Ideas + Saved Ideas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Generated Ideas */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#171717]">
              Generated Post Ideas {generatedIdeas.length > 0 ? `(${generatedIdeas.length})` : ''}
            </h3>
            <PlatformPill platform={platform} />
          </div>

          {generatedIdeas.length === 0 ? (
            <EmptyState
              icon={<Lightbulb className="w-5 h-5" />}
              title="No ideas generated yet"
              description="Choose a company, select a platform, enter a topic above, and generate 5–10 tailored social media post ideas."
            />
          ) : (
            <div className="space-y-3">
              {generatedIdeas.map((idea) => {
                const fullText = `${idea.title}\n\n${idea.description}`;
                return (
                  <div key={idea.id} className="sf-card p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="text-sm font-semibold text-[#171717]">{idea.title}</h4>
                      {idea.format && <Badge variant="beige">{idea.format}</Badge>}
                    </div>
                    <p className="text-xs text-[#525252] leading-relaxed">{idea.description}</p>
                    <div className="pt-3 border-t border-[#E5E5E5] flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleCopy(idea.id, fullText)}
                        className="sf-btn-secondary px-2.5 py-1.5 text-[11px] flex items-center gap-1"
                      >
                        {copiedId === idea.id ? (
                          <Check className="w-3 h-3 text-[#5C6F63]" />
                        ) : (
                          <Copy className="w-3 h-3 text-[#525252]" />
                        )}
                        <span>{copiedId === idea.id ? 'Copied' : 'Copy'}</span>
                      </button>

                      <button
                        onClick={() => {
                          if (!activeCompany) return;
                          saveContentIdea({
                            company_id: activeCompany.id,
                            title: idea.title,
                            content: idea.description,
                            category: idea.format || 'Post Idea',
                            platform,
                          });
                        }}
                        className="sf-btn-secondary px-2.5 py-1.5 text-[11px] flex items-center gap-1"
                      >
                        <Bookmark className="w-3 h-3 text-[#525252]" />
                        <span>Save Idea</span>
                      </button>

                      <button
                        onClick={() => setTaskTarget({ title: idea.title, content: idea.description })}
                        className="sf-btn-secondary px-2.5 py-1.5 text-[11px] flex items-center gap-1"
                      >
                        <CheckSquare className="w-3 h-3 text-[#6B7280]" />
                        <span>Convert to Task</span>
                      </button>

                      <button
                        onClick={() =>
                          navigate('create-post', {
                            client_id: activeCompany?.id,
                            caption: fullText,
                            platforms: [platform],
                          })
                        }
                        className="sf-btn-primary px-3 py-1.5 text-[11px] flex items-center gap-1 ml-auto"
                      >
                        <CalendarPlus className="w-3 h-3" />
                        <span>Add to Content Planner</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Saved Ideas for Selected Company */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#171717]">
              Saved Ideas ({companySavedIdeas.length})
            </h3>
            {activeCompany && <span className="text-xs text-[#525252]">{activeCompany.name}</span>}
          </div>

          {companySavedIdeas.length === 0 ? (
            <div className="sf-card p-8 text-center text-xs text-[#525252]">
              No saved ideas for {activeCompany?.name || 'this company'} yet.
            </div>
          ) : (
            <div className="space-y-3">
              {companySavedIdeas.map((idea) => {
                const fullText = `${idea.title}\n\n${idea.content}`;
                return (
                  <div key={idea.id} className="sf-card p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-semibold text-[#171717]">{idea.title}</h4>
                      <button
                        onClick={() => deleteContentIdea(idea.id)}
                        className="p-1 text-[#525252] hover:text-[#991B1B]"
                        title="Delete saved idea"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-[#525252] leading-relaxed">{idea.content}</p>
                    <div className="pt-2 border-t border-[#E5E5E5] flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleCopy(idea.id, fullText)}
                        className="text-[11px] text-[#525252] hover:text-[#171717] flex items-center gap-1"
                      >
                        {copiedId === idea.id ? <Check className="w-3 h-3 text-[#5C6F63]" /> : <Copy className="w-3 h-3" />}
                        <span>Copy</span>
                      </button>
                      <button
                        onClick={() => setTaskTarget({ title: idea.title, content: idea.content })}
                        className="text-[11px] text-[#6B7280] hover:underline font-medium"
                      >
                        Convert to Task
                      </button>
                      <button
                        onClick={() =>
                          navigate('create-post', {
                            client_id: activeCompany?.id,
                            caption: fullText,
                            platforms: [idea.platform || platform],
                          })
                        }
                        className="text-[11px] text-[#171717] hover:text-[#333333] font-medium ml-auto"
                      >
                        Add to Planner →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Convert Idea to Task Modal */}
      <Modal
        open={Boolean(taskTarget)}
        onClose={() => setTaskTarget(null)}
        title="Convert Idea to Team Task"
        subtitle={activeCompany ? `Company: ${activeCompany.name}` : undefined}
      >
        {taskTarget && (
          <form onSubmit={handleConvertToTask} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Task Title</label>
              <input
                type="text"
                value={taskTarget.title}
                onChange={(e) => setTaskTarget({ ...taskTarget, title: e.target.value })}
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Assign To</label>
                <select
                  value={taskAssignee}
                  onChange={(e) => setTaskAssignee(e.target.value)}
                  className="sf-input w-full px-3 py-2 text-xs"
                >
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Priority</label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  className="sf-input w-full px-3 py-2 text-xs"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Due Date</label>
                <input
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className="sf-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTaskTarget(null)}
                className="sf-btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
                Create Task
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
