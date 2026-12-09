import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { EmptyState, SkeletonTable } from '../components/UIStates';
import { useAuth } from '../contexts/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';
import type { NotificationItem } from '../types';
import { formatRelativeTime } from '../utils/format';

export function NotificationsPage() {
  const { user, refreshUnreadNotifications } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const data = await api.notifications.list();
      setItems(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkRead = async (id: string) => {
    await api.notifications.markRead(id);
    setItems((prev) => prev.map((n) => (n.notification_id === id ? { ...n, is_read: true } : n)));
    await refreshUnreadNotifications();
  };

  const handleMarkAllRead = async () => {
    await api.notifications.markAllRead();
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await refreshUnreadNotifications();
  };

  const visible = filter === 'unread' ? items.filter((i) => !i.is_read) : items;
  const unreadCount = items.filter((i) => !i.is_read).length;

  const trackHref = (complaintId: string) => {
    if (user?.role === 'admin') return `/admin/complaints?highlight=${complaintId}`;
    if (user?.role === 'staff') return `/staff?highlight=${complaintId}`;
    return `/student/track/${complaintId}`;
  };

  return (
    <DashboardLayout
      title="Notification Center"
      subtitle="Stay updated on complaint acknowledgements, staff assignments, and repairs"
      actions={
        unreadCount > 0 ? (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#14213D] hover:bg-slate-50"
          >
            <CheckCheck className="h-3.5 w-3.5 text-[#3478F6]" />
            Mark all read
          </button>
        ) : undefined
      }
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === 'all' ? 'bg-[#14213D] text-white' : 'text-slate-600 hover:text-[#14213D]'
            }`}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === 'unread'
                ? 'bg-[#14213D] text-white'
                : 'text-slate-600 hover:text-[#14213D]'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={5} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title={filter === 'unread' ? 'You are all caught up' : 'No notifications yet'}
          description={
            filter === 'unread'
              ? 'All notifications have been marked as read.'
              : 'Updates will appear here when your complaints are acknowledged, assigned, or resolved.'
          }
        />
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <div
              key={item.notification_id}
              className={`rounded-2xl border p-4 sm:p-5 transition ${
                item.is_read
                  ? 'border-slate-200/80 bg-white'
                  : 'border-blue-200 bg-[#EAF2FF]/45 shadow-2xs'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                      item.is_read ? 'bg-slate-300' : 'bg-[#3478F6]'
                    }`}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#14213D]">{item.title}</h3>
                      {item.complaint_id && (
                        <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#14213D] ring-1 ring-slate-200">
                          {item.complaint_id}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{item.message}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      <span className="tabular-nums">{formatRelativeTime(item.created_at)}</span>
                      {item.complaint_id && (
                        <Link
                          to={trackHref(item.complaint_id)}
                          className="inline-flex items-center gap-1 font-semibold text-[#3478F6] hover:underline"
                        >
                          View ticket <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                {!item.is_read && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(item.notification_id)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#14213D] hover:bg-slate-50"
                  >
                    Mark as read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
