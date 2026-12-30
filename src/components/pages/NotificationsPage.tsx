import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, EmptyState } from '../ui/Primitives';

export const NotificationsPage: React.FC = () => {
  const {
    notifications,
    clients,
    markNotificationRead,
    markAllNotificationsRead,
    navigate,
  } = useApp();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const filtered = useMemo(
    () =>
      notifications.filter((n) => (filter === 'unread' ? !n.read : true)),
    [notifications, filter]
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#302720] tracking-tight">Notifications Center</h2>
          <p className="text-xs sm:text-[13px] text-[#81766B] mt-1">
            Stay updated on task assignments, content approvals, requested changes, published posts, and team changes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#EAE1D2] p-1 border border-[#D8CCBB]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                filter === 'all' ? 'bg-[#FFFDF7] text-[#302720]' : 'text-[#81766B]'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                filter === 'unread' ? 'bg-[#FFFDF7] text-[#302720]' : 'text-[#81766B]'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="sf-btn-secondary px-3 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-3.5 h-3.5 text-[#81766B]" />
            <span>Mark All Read</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-5 h-5" />}
          title="No notifications to review"
          description="You are caught up on all workspace updates and approval events."
        />
      ) : (
        <div className="sf-card divide-y divide-[#D8CCBB] overflow-hidden">
          {filtered.map((n) => {
            const comp = clients.find((c) => c.id === n.client_id);
            const targetRoute = n.route || (n.task_id ? 'tasks' : n.post_id ? 'approvals' : undefined);
            return (
              <div
                key={n.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  !n.read ? 'bg-[#EAE1D2]/30' : ''
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {!n.read && <span className="w-2 h-2 rounded-full bg-[#49372F]" />}
                    <p className="text-xs font-semibold text-[#302720]">{n.title}</p>
                    <Badge
                      variant={
                        n.type === 'success'
                          ? 'sage'
                          : n.type === 'warning'
                            ? 'beige'
                            : 'neutral'
                      }
                    >
                      {n.type}
                    </Badge>
                    {comp && <Badge variant="neutral">{comp.name}</Badge>}
                  </div>
                  <p className="text-xs text-[#81766B]">{n.description}</p>
                  <p className="text-[11px] text-[#81766B]">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="sf-btn-secondary px-3 py-1.5 text-[11px]"
                    >
                      Mark Read
                    </button>
                  )}
                  {targetRoute && (
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        navigate(targetRoute);
                      }}
                      className="sf-btn-primary px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
