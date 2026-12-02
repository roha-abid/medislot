import { useState } from 'react';
import { caregiverApi } from '../../services';
import { parseError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import useFetch from '../../hooks/useFetch';
import FormInput from '../../components/FormInput';
import StatusBadge from '../../components/StatusBadge';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';

export default function PatientCaregivers() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const { data, loading, error: loadError, reload } = useFetch(() => caregiverApi.list(), []);

  const invite = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid caregiver email');
    try { await caregiverApi.invite(email); toast.success('Invitation sent'); setEmail(''); reload(); }
    catch (err) { setError(parseError(err).message); }
  };
  const remove = async (link) => {
    if (!window.confirm('Remove this caregiver? They will no longer see your data.')) return;
    try { await caregiverApi.remove(link._id); toast.success('Caregiver removed'); reload(); }
    catch (err) { toast.error(parseError(err).message); }
  };

  return (
    <div className="space-y-4">
      <h1 className="page-title !mb-0">My caregivers</h1>
      <form onSubmit={invite} className="card space-y-3" noValidate>
        <p className="text-sm text-slate-600">Invite a family member or helper. They must already have a MediSlot <strong>caregiver</strong> account. They see your data only after they accept, and you can remove them any time.</p>
        <ErrorMessage message={error} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex-1"><FormInput name="email" type="email" placeholder="caregiver@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Caregiver email" /></div>
          <button className="btn-primary">Send invitation</button>
        </div>
      </form>
      <ErrorMessage message={loadError} onRetry={reload} />
      {loading && <Spinner />}
      {data && !loading && (data.length === 0 ? <EmptyState title="No caregivers yet" /> : (
        <ul className="space-y-2">
          {data.map((l) => (
            <li key={l._id} className="card flex items-center justify-between !p-3">
              <div><p className="font-semibold">{l.caregiver?.name}</p><p className="text-xs text-slate-500">{l.caregiver?.email}</p></div>
              <div className="flex items-center gap-3"><StatusBadge status={l.status} /><button className="btn-secondary !py-1" onClick={() => remove(l)}>Remove</button></div>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
