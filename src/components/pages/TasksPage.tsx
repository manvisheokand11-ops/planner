import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Kanban,
  List,
  MessageSquare,
  Paperclip,
  Plus,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { TaskPriority, TaskStatus, TeamTask } from '../../types';
import { Badge, EmptyState, Modal } from '../ui/Primitives';

type TaskDisplayMode = 'kanban' | 'list' | 'calendar';
type TaskViewFilter = 'all' | 'my' | 'assigned_by_me' | 'overdue' | 'completed' | 'by_company';
type TaskSortBy = 'due_date' | 'priority' | 'created_at';

const COLUMNS: { id: TaskStatus; label: string; dot: string; bg: string; text: string }[] = [
  { id: 'todo', label: 'To Do', dot: '#737373', bg: '#F5F5F5', text: '#404040' },
  { id: 'in_progress', label: 'In Progress', dot: '#6B7280', bg: '#EEF2F6', text: '#374151' },
  { id: 'review', label: 'In Review', dot: '#78716C', bg: '#F4F2ED', text: '#44403C' },
  { id: 'done', label: 'Completed', dot: '#5C6F63', bg: '#EDF3EF', text: '#2F3E34' },
];

const PRIORITY_STYLE: Record<TaskPriority, { label: string; variant: 'neutral' | 'beige' | 'blush' | 'error'; rank: number }> = {
  low: { label: 'Low', variant: 'neutral', rank: 1 },
  medium: { label: 'Medium', variant: 'beige', rank: 2 },
  high: { label: 'High', variant: 'blush', rank: 3 },
  urgent: { label: 'Urgent', variant: 'error', rank: 4 },
};

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const TasksPage: React.FC<{ initialDisplayMode?: TaskDisplayMode }> = ({
  initialDisplayMode = 'kanban',
}) => {
  const {
    tasks,
    clients,
    teamMembers,
    currentTeamMember,
    activeClientId,
    globalSearch,
    taskFilterPrefill,
    clearTaskFilterPrefill,
    addTask,
    updateTask,
    addTaskComment,
    addTaskAttachment,
    uploadMediaFile,
    deleteTask,
    canEditContent,
    pushToast,
  } = useApp();

  const todayStr = new Date().toISOString().slice(0, 10);

  const [displayMode, setDisplayMode] = useState<TaskDisplayMode>(initialDisplayMode);

  useEffect(() => {
    setDisplayMode(initialDisplayMode);
  }, [initialDisplayMode]);
  const [viewFilter, setViewFilter] = useState<TaskViewFilter>('all');
  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [sortBy, setSortBy] = useState<TaskSortBy>('due_date');
  const [localSearch, setLocalSearch] = useState('');

  useEffect(() => {
    if (!taskFilterPrefill) return;
    if (taskFilterPrefill.memberId) {
      setMemberFilter(taskFilterPrefill.memberId);
      setViewFilter('all');
    } else if (taskFilterPrefill.status === 'done') {
      setViewFilter('completed');
      setMemberFilter('all');
    } else if (taskFilterPrefill.status === 'todo' || taskFilterPrefill.status === 'in_progress') {
      setViewFilter('overdue');
      setMemberFilter('all');
      setSortBy('due_date');
    } else if (taskFilterPrefill.status) {
      setViewFilter('all');
      setMemberFilter('all');
    }
    clearTaskFilterPrefill();
  }, [taskFilterPrefill, clearTaskFilterPrefill]);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [calendarCursor, setCalendarCursor] = useState<Date>(() => new Date());

  // Create Task Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    client_id: activeClientId !== 'all' ? activeClientId : clients[0]?.id || '',
    assigned_to: teamMembers[0]?.id || '',
    priority: 'medium' as TaskPriority,
    start_date: todayStr,
    due_date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    status: 'todo' as TaskStatus,
  });

  // Detail Modal
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId]
  );

  const filteredTasks = useMemo(() => {
    const query = (localSearch || globalSearch).trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (viewFilter === 'my' && currentTeamMember && t.assigned_to !== currentTeamMember.id) {
          return false;
        }
        if (
          viewFilter === 'assigned_by_me' &&
          currentTeamMember &&
          t.assigned_by !== currentTeamMember.id
        ) {
          return false;
        }
        if (
          viewFilter === 'overdue' &&
          !(t.status !== 'done' && t.due_date && t.due_date < todayStr)
        ) {
          return false;
        }
        if (viewFilter === 'completed' && t.status !== 'done') return false;
        if (viewFilter === 'by_company' && !t.client_id) return false;
        if (companyFilter !== 'all' && t.client_id !== companyFilter) return false;
        if (memberFilter !== 'all' && t.assigned_to !== memberFilter) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (
          query &&
          !t.title.toLowerCase().includes(query) &&
          !(t.description || '').toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') {
          return PRIORITY_STYLE[b.priority].rank - PRIORITY_STYLE[a.priority].rank;
        }
        if (sortBy === 'created_at') {
          return b.created_at.localeCompare(a.created_at);
        }
        if (viewFilter === 'by_company') {
          return (a.client_id || '').localeCompare(b.client_id || '');
        }
        return (a.due_date || '9999-12-31').localeCompare(b.due_date || '9999-12-31');
      });
  }, [
    tasks,
    viewFilter,
    currentTeamMember,
    todayStr,
    companyFilter,
    memberFilter,
    priorityFilter,
    localSearch,
    globalSearch,
    sortBy,
  ]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.title.trim()) {
      pushToast('Missing task title', 'Enter a task title before creating.', 'error');
      return;
    }
    await addTask({
      title: newTask.title.trim(),
      description: newTask.description.trim(),
      client_id: newTask.client_id || null,
      assigned_to: newTask.assigned_to || null,
      priority: newTask.priority,
      start_date: newTask.start_date,
      due_date: newTask.due_date,
      status: newTask.status,
    });
    setNewTask((prev) => ({ ...prev, title: '', description: '' }));
    setCreateOpen(false);
  };

  const handleDropOnColumn = async (status: TaskStatus) => {
    if (!draggedTaskId) return;
    const id = draggedTaskId;
    setDraggedTaskId(null);
    await updateTask(id, { status });
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeTask) return;
    try {
      const asset = await uploadMediaFile(file, null, activeTask.client_id || null);
      await addTaskAttachment(activeTask.id, {
        name: asset.name,
        url: asset.file_url,
        mime_type: asset.mime_type,
        file_size: asset.file_size,
      });
    } finally {
      e.target.value = '';
    }
  };

  const monthDays = useMemo(() => {
    const y = calendarCursor.getFullYear();
    const m = calendarCursor.getMonth();
    const first = new Date(y, m, 1);
    const start = new Date(y, m, 1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [calendarCursor]);

  const tasksByDueDate = useMemo(() => {
    const map: Record<string, TeamTask[]> = {};
    filteredTasks.forEach((t) => {
      if (!t.due_date) return;
      if (!map[t.due_date]) map[t.due_date] = [];
      map[t.due_date].push(t);
    });
    return map;
  }, [filteredTasks]);

  const renderTaskCard = (task: TeamTask) => {
    const company = clients.find((c) => c.id === task.client_id);
    const assignee = teamMembers.find((m) => m.id === task.assigned_to);
    const isOverdue = task.status !== 'done' && task.due_date && task.due_date < todayStr;
    const pr = PRIORITY_STYLE[task.priority];

    return (
      <div
        key={task.id}
        draggable
        onDragStart={() => setDraggedTaskId(task.id)}
        onClick={() => setSelectedTaskId(task.id)}
        className="p-3.5 rounded-xl bg-[#FFFFFF] border border-[#E5E5E5] hover:border-[#171717] cursor-grab active:cursor-grabbing space-y-2.5 shadow-[0_1px_2px_rgba(52,53,47,0.03)] transition-colors"
      >
        <div className="flex items-center justify-between gap-2">
          <Badge variant={pr.variant}>{pr.label}</Badge>
          {isOverdue && <Badge variant="error">Overdue</Badge>}
        </div>

        <p className="text-xs font-semibold text-[#171717] leading-snug">{task.title}</p>

        {company && (
          <p className="text-[11px] text-[#171717] font-medium truncate">{company.name}</p>
        )}

        <div className="pt-2 border-t border-[#E5E5E5] flex items-center justify-between text-[11px] text-[#525252]">
          <span className="flex items-center gap-1 truncate">
            <User className="w-3 h-3 shrink-0" />
            <span className="truncate">{assignee ? assignee.full_name.split(' ')[0] : 'Unassigned'}</span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {task.comments.length > 0 && (
              <span className="flex items-center gap-0.5">
                <MessageSquare className="w-3 h-3" />
                {task.comments.length}
              </span>
            )}
            {task.attachments.length > 0 && (
              <span className="flex items-center gap-0.5">
                <Paperclip className="w-3 h-3" />
                {task.attachments.length}
              </span>
            )}
            {task.due_date && <span>{task.due_date.slice(5)}</span>}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#171717] tracking-tight">Task Management & Kanban</h2>
          <p className="text-xs text-[#525252] mt-1">
            Assign company deliverables, drag tasks across stages, track deadlines, and collaborate with comments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-[#FAFAFA] p-1 border border-[#E5E5E5]">
            {([
              ['kanban', 'Kanban', Kanban],
              ['list', 'List', List],
              ['calendar', 'Task Calendar', Calendar],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setDisplayMode(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  displayMode === id ? 'bg-[#FFFFFF] text-[#171717] shadow-xs' : 'text-[#525252]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <button
            onClick={() => setCreateOpen(true)}
            className="sf-btn-primary px-4 py-2 text-xs flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Task</span>
          </button>
        </div>
      </div>

      {/* Views & Filters Bar */}
      <div className="sf-card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['all', 'All Tasks'],
            ['my', 'My Tasks'],
            ['assigned_by_me', 'Assigned by Me'],
            ['overdue', 'Overdue Tasks'],
            ['completed', 'Completed Tasks'],
            ['by_company', 'Company-wise Tasks'],
          ] as [TaskViewFilter, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setViewFilter(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                viewFilter === id
                  ? 'bg-[#EEEEEE] border-[#171717] text-[#171717]'
                  : 'bg-[#FFFFFF] border-[#E5E5E5] text-[#525252] hover:bg-[#F5F5F5]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E5E5E5]">
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Filter tasks..."
            className="sf-input px-3 py-1.5 text-xs flex-1 min-w-[180px]"
          />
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
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="sf-input px-3 py-1.5 text-xs"
          >
            <option value="all">All Members</option>
            {teamMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'all')}
            className="sf-input px-3 py-1.5 text-xs"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TaskSortBy)}
            className="sf-input px-3 py-1.5 text-xs"
          >
            <option value="due_date">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
            <option value="created_at">Sort: Newest</option>
          </select>
        </div>
      </div>

      {/* KANBAN BOARD */}
      {displayMode === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOnColumn(col.id)}
                className="rounded-2xl bg-[#FAFAFA]/80 border border-[#E5E5E5] p-3.5 min-h-[420px] flex flex-col"
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: col.dot }}
                    />
                    <h3 className="text-xs font-semibold text-[#171717]">{col.label}</h3>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                    style={{ backgroundColor: col.bg, color: col.text }}
                  >
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1">
                  {colTasks.map(renderTaskCard)}
                  {colTasks.length === 0 && (
                    <div className="h-24 rounded-xl border border-dashed border-[#D4D4D4] flex items-center justify-center text-[11px] text-[#525252]">
                      Drop task here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* LIST VIEW */}
      {displayMode === 'list' && (
        filteredTasks.length === 0 ? (
          <EmptyState
            icon={<List className="w-5 h-5" />}
            title="No tasks match your filters"
            description="Adjust your task filters or create a new deliverable for your team."
            action={
              <button onClick={() => setCreateOpen(true)} className="sf-btn-primary px-4 py-2 text-xs">
                Create Task
              </button>
            }
          />
        ) : (
          <div className="sf-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#F5F5F5] border-b border-[#E5E5E5] text-[11px] uppercase tracking-wider text-[#525252]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Task</th>
                    <th className="py-3 px-4 font-medium">Company</th>
                    <th className="py-3 px-4 font-medium">Assignee</th>
                    <th className="py-3 px-4 font-medium">Priority</th>
                    <th className="py-3 px-4 font-medium">Due Date</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5]">
                  {filteredTasks.map((t) => {
                    const comp = clients.find((c) => c.id === t.client_id);
                    const member = teamMembers.find((m) => m.id === t.assigned_to);
                    const isOverdue = t.status !== 'done' && t.due_date && t.due_date < todayStr;
                    return (
                      <tr
                        key={t.id}
                        onClick={() => setSelectedTaskId(t.id)}
                        className="hover:bg-[#F5F5F5]/60 cursor-pointer"
                      >
                        <td className="py-3.5 px-4 font-medium text-[#171717]">{t.title}</td>
                        <td className="py-3.5 px-4 text-[#525252]">{comp?.name || 'General'}</td>
                        <td className="py-3.5 px-4 text-[#171717]">{member?.full_name || 'Unassigned'}</td>
                        <td className="py-3.5 px-4">
                          <Badge variant={PRIORITY_STYLE[t.priority].variant}>
                            {PRIORITY_STYLE[t.priority].label}
                          </Badge>
                        </td>
                        <td className={`py-3.5 px-4 ${isOverdue ? 'text-[#991B1B] font-semibold' : 'text-[#525252]'}`}>
                          {t.due_date || '—'} {isOverdue ? '(Overdue)' : ''}
                        </td>
                        <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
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
        )
      )}

      {/* TASK CALENDAR VIEW */}
      {displayMode === 'calendar' && (
        <div className="sf-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5E5E5] flex items-center justify-between bg-[#F5F5F5]/60">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const d = new Date(calendarCursor);
                  d.setMonth(d.getMonth() - 1);
                  setCalendarCursor(d);
                }}
                className="sf-btn-secondary p-1.5"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCalendarCursor(new Date())}
                className="sf-btn-secondary px-3 py-1 text-xs"
              >
                Today
              </button>
              <button
                onClick={() => {
                  const d = new Date(calendarCursor);
                  d.setMonth(d.getMonth() + 1);
                  setCalendarCursor(d);
                }}
                className="sf-btn-secondary p-1.5"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <h3 className="text-sm font-semibold text-[#171717] ml-2">
                {calendarCursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </h3>
            </div>
            <span className="text-xs text-[#525252]">Showing task deadlines</span>
          </div>

          <div className="grid grid-cols-7 border-b border-[#E5E5E5] bg-[#F5F5F5]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#525252]">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[#E5E5E5]">
            {monthDays.map((day) => {
              const key = toDateKey(day);
              const inMonth = day.getMonth() === calendarCursor.getMonth();
              const isToday = key === toDateKey(new Date());
              const dayTasks = tasksByDueDate[key] || [];
              return (
                <div
                  key={key}
                  className={`min-h-[118px] p-2 ${inMonth ? 'bg-[#FFFFFF]' : 'bg-[#F5F5F5]/55'}`}
                >
                  <span
                    className={`inline-flex w-6 h-6 rounded-full text-xs items-center justify-center font-medium mb-1.5 ${
                      isToday ? 'bg-[#171717] text-[#FFFFFF]' : inMonth ? 'text-[#171717]' : 'text-[#525252]'
                    }`}
                  >
                    {day.getDate()}
                  </span>

                  <div className="space-y-1.5">
                    {dayTasks.map((t) => {
                      const comp = clients.find((c) => c.id === t.client_id);
                      const assignee = teamMembers.find((m) => m.id === t.assigned_to);
                      const col = COLUMNS.find((c) => c.id === t.status) || COLUMNS[0];
                      return (
                        <button
                          key={t.id}
                          onClick={() => setSelectedTaskId(t.id)}
                          style={{ borderLeft: `3px solid ${col.dot}` }}
                          className="w-full text-left p-1.5 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] hover:border-[#171717] text-[10px] space-y-0.5"
                        >
                          <p className="font-semibold text-[#171717] line-clamp-1">{t.title}</p>
                          <p className="text-[#525252] truncate">
                            {comp?.name || 'General'} • {assignee?.full_name.split(' ')[0] || 'Unassigned'}
                          </p>
                          <div className="flex items-center justify-between pt-0.5">
                            <span className="uppercase font-medium text-[#333333]">{t.priority}</span>
                            <span
                              className="px-1.5 py-0.2 rounded-full"
                              style={{ backgroundColor: col.bg, color: col.text }}
                            >
                              {col.label}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Task Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Team Task"
        subtitle="Assign deliverables to a team member under a specific company workspace."
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">Task Title *</label>
            <input
              type="text"
              value={newTask.title}
              onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
              placeholder="e.g., Create an Instagram reel showing a painting transformation"
              className="sf-input w-full px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">Task Description</label>
            <textarea
              rows={3}
              value={newTask.description}
              onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
              placeholder="Brief, requirements, hooks, or verification notes..."
              className="sf-input w-full p-2.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Company</label>
              <select
                value={newTask.client_id}
                onChange={(e) => setNewTask({ ...newTask, client_id: e.target.value })}
                className="sf-input w-full px-3 py-2 text-xs"
              >
                <option value="">General Agency</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Assign To</label>
              <select
                value={newTask.assigned_to}
                onChange={(e) => setNewTask({ ...newTask, assigned_to: e.target.value })}
                className="sf-input w-full px-3 py-2 text-xs"
              >
                <option value="">Unassigned</option>
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.role.replace('_', ' ')})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Priority</label>
              <select
                value={newTask.priority}
                onChange={(e) => setNewTask({ ...newTask, priority: e.target.value as TaskPriority })}
                className="sf-input w-full px-2.5 py-2 text-xs"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Status</label>
              <select
                value={newTask.status}
                onChange={(e) => setNewTask({ ...newTask, status: e.target.value as TaskStatus })}
                className="sf-input w-full px-2.5 py-2 text-xs"
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="review">In Review</option>
                <option value="done">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Start Date</label>
              <input
                type="date"
                value={newTask.start_date}
                onChange={(e) => setNewTask({ ...newTask, start_date: e.target.value })}
                className="sf-input w-full px-2 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Due Date</label>
              <input
                type="date"
                value={newTask.due_date}
                onChange={(e) => setNewTask({ ...newTask, due_date: e.target.value })}
                className="sf-input w-full px-2 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="sf-btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
              Create Task
            </button>
          </div>
        </form>
      </Modal>

      {/* Task Detail Modal (Comments, Attachments, Status, Activity) */}
      <Modal
        open={Boolean(activeTask)}
        onClose={() => setSelectedTaskId(null)}
        title={activeTask?.title || 'Task Details'}
        subtitle={
          activeTask
            ? `${clients.find((c) => c.id === activeTask.client_id)?.name || 'Agency'} • Due ${activeTask.due_date || 'TBD'}`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {activeTask && (
          <div className="space-y-5">
            {activeTask.description && (
              <p className="text-xs text-[#525252] leading-relaxed bg-[#F5F5F5] p-3.5 rounded-xl border border-[#E5E5E5]">
                {activeTask.description}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#525252] mb-1">Task Title</label>
                <input
                  type="text"
                  disabled={!canEditContent}
                  value={activeTask.title}
                  onChange={(e) => updateTask(activeTask.id, { title: e.target.value })}
                  className="sf-input w-full px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#525252] mb-1">Due Date</label>
                <input
                  type="date"
                  disabled={!canEditContent}
                  value={activeTask.due_date || ''}
                  onChange={(e) => updateTask(activeTask.id, { due_date: e.target.value || null })}
                  className="sf-input w-full px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-[#525252] mb-1">Status</label>
                <select
                  value={activeTask.status}
                  onChange={(e) => updateTask(activeTask.id, { status: e.target.value as TaskStatus })}
                  className="sf-input w-full px-3 py-1.5 text-xs"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="review">In Review</option>
                  <option value="done">Completed</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#525252] mb-1">Assignee</label>
                <select
                  value={activeTask.assigned_to || ''}
                  onChange={(e) => updateTask(activeTask.id, { assigned_to: e.target.value || null })}
                  className="sf-input w-full px-3 py-1.5 text-xs"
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
                <label className="block text-[11px] text-[#525252] mb-1">Priority</label>
                <select
                  value={activeTask.priority}
                  onChange={(e) => updateTask(activeTask.id, { priority: e.target.value as TaskPriority })}
                  className="sf-input w-full px-3 py-1.5 text-xs"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            {/* Attachments */}
            <div className="space-y-2 pt-2 border-t border-[#E5E5E5]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#171717] flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-[#525252]" />
                  Attachments ({activeTask.attachments.length})
                </span>
                <label className="text-xs text-[#171717] hover:text-[#333333] cursor-pointer font-medium">
                  + Attach File
                  <input type="file" onChange={handleAttachFile} className="hidden" />
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="Or paste asset / reference link..."
                  className="sf-input flex-1 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!attachmentUrl.trim()) return;
                    addTaskAttachment(activeTask.id, {
                      name: attachmentUrl.trim(),
                      url: attachmentUrl.trim(),
                    });
                    setAttachmentUrl('');
                  }}
                  className="sf-btn-secondary px-3 py-1.5 text-xs"
                >
                  Add Link
                </button>
              </div>
              {activeTask.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {activeTask.attachments.map((att) => (
                    <a
                      key={att.id}
                      href={att.url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] text-[11px] text-[#171717] hover:border-[#171717]"
                    >
                      {att.name}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Comments */}
            <div className="space-y-3 pt-2 border-t border-[#E5E5E5]">
              <span className="text-xs font-semibold text-[#171717] flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#525252]" />
                Comments ({activeTask.comments.length})
              </span>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {activeTask.comments.map((c) => (
                  <div key={c.id} className="p-2.5 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-[#171717]">{c.author_name}</span>
                      <span className="text-[10px] text-[#525252]">
                        {new Date(c.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[#525252]">{c.body}</p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!commentText.trim()) return;
                  addTaskComment(activeTask.id, commentText);
                  setCommentText('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment or revision note..."
                  className="sf-input flex-1 px-3 py-1.5 text-xs"
                />
                <button type="submit" className="sf-btn-primary px-3 py-1.5 text-xs flex items-center gap-1">
                  <Send className="w-3 h-3" />
                  <span>Post</span>
                </button>
              </form>
            </div>

            {/* Activity & Delete */}
            <div className="pt-3 border-t border-[#E5E5E5] flex items-center justify-between">
              <div className="text-[11px] text-[#525252]">
                {activeTask.activity[0]
                  ? `Latest: ${activeTask.activity[0].actor_name} ${activeTask.activity[0].action}`
                  : `Created ${new Date(activeTask.created_at).toLocaleDateString()}`}
              </div>
              <button
                onClick={async () => {
                  await deleteTask(activeTask.id);
                  setSelectedTaskId(null);
                }}
                className="px-3 py-1.5 rounded-lg text-xs text-[#991B1B] hover:bg-[#F5ECEC] flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Task</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
