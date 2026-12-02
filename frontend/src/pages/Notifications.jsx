import { useState } from 'react';
import { notificationApi } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useFetch from '../hooks/useFetch';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';
import Pagination from '../components/Pagination';
import { fmtDateTime } from '../utils/format';

const icons = { missed_doses: '⚠️', low_stock: '📦', refill_approved: '✅', refill_rejected: '❌', caregiver_invite: '👪', doctor_verified: '🩺' };

export default function Notifications() {
  const { user } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [unread, setUnread] = useState(false);
  const { data, meta, loading, error, reload } = useFetch(() => notificationApi.list({ page, limit: 10, unread: unread || undefined }), [page, unread]);

  const markOne = async (n) => { if (n.isRead) return; try { await notificationApi.read(n._id); reload(); } catch { toast.error('Could not update notification'); } };
  const markAll = async () => { try { await notificationApi.readAll(); toast.success('All marked as read'); reload(); } catch { toast.error('Could not update notifications'); } };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="page-title !mb-0">Notifications {meta?.unreadCount > 0 && <span className="text-sm font-medium text-red-600">({meta.unreadCount} unread)</span>}</h1>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => { setUnread(!unread); setPage(1); }}>{unread ? 'Show all' : 'Unread only'}</button>
          <button className="btn-secondary" onClick={markAll}>Mark all read</button>
        </div>
      </div>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && !loading && (data.length === 0 ? <EmptyState title="No notifications" text="Alerts about doses, stock and refills will appear here." /> : (
        <ul className="space-y-2">
          {data.map((n) => (
            <li key={n._id} onClick={() => markOne(n)} className={`card flex cursor-pointer gap-3 !p-3 ${n.isRead ? 'opacity-70' : 'border-brand-500'}`}>
              <span className="text-xl">{icons[n.type] || '🔔'}</span>
              <div>
                <p className={`text-sm ${n.isRead ? '' : 'font-semibold'}`}>{n.message}</p>
                <p className="text-xs text-slate-400">{fmtDateTime(n.createdAt, user)}</p>
              </div>
            </li>
          ))}
        </ul>
      ))}
      <Pagination meta={meta} onPage={setPage} />
    </div>
  );
}
