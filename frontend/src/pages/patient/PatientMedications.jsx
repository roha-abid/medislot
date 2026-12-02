import { useState } from 'react';
import { medicationApi, refillApi } from '../../services';
import { parseError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import useFetch from '../../hooks/useFetch';
import MedicationCard from '../../components/MedicationCard';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import Pagination from '../../components/Pagination';

export default function PatientMedications() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch(() => medicationApi.list({ status: status || undefined, page, limit: 9 }), [status, page]);

  const askRefill = async (m) => {
    try { await refillApi.create(m._id); toast.success('Refill request sent to your doctor'); }
    catch (err) { toast.error(parseError(err).message); }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="page-title !mb-0">My medicines</h1>
        <select className="input !w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="">All</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="stopped">Stopped</option>
        </select>
      </div>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && !loading && (data.length === 0 ? <EmptyState title="No medicines found" /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((m) => <MedicationCard key={m._id} med={m} actions={m.status === 'active' && <button className="btn-secondary" onClick={() => askRefill(m)}>Ask for refill</button>} />)}
        </div>
      ))}
      <Pagination meta={meta} onPage={setPage} />
    </div>
  );
}
