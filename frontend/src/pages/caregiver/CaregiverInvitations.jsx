import { caregiverApi } from '../../services';
import { parseError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import useFetch from '../../hooks/useFetch';
import StatusBadge from '../../components/StatusBadge';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';

export default function CaregiverInvitations() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(() => caregiverApi.list(), []);
  const act = async (fn, okMsg) => { try { await fn(); toast.success(okMsg); reload(); } catch (err) { toast.error(parseError(err).message); } };
  return (
    <div>
      <h1 className="page-title">Invitations</h1>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && !loading && (data.length === 0 ? <EmptyState title="No invitations" /> : (
        <ul className="space-y-2">
          {data.map((l) => (
            <li key={l._id} className="card flex flex-wrap items-center justify-between gap-2 !p-3">
              <div><p className="font-semibold">{l.patient?.name}</p><p className="text-xs text-slate-500">{l.patient?.email}</p></div>
              <div className="flex items-center gap-2">
                <StatusBadge status={l.status} />
                {l.status === 'pending' && <button className="btn-primary !py-1" onClick={() => act(() => caregiverApi.accept(l._id), 'Invitation accepted')}>Accept</button>}
                <button className="btn-secondary !py-1" onClick={() => window.confirm(l.status === 'pending' ? 'Decline this invitation?' : 'Stop following this patient?') && act(() => caregiverApi.remove(l._id), 'Done')}>{l.status === 'pending' ? 'Decline' : 'Leave'}</button>
              </div>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
