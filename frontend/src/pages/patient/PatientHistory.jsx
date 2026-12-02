import { useState } from 'react';
import { adherenceApi, doseApi } from '../../services';
import { useAuth } from '../../context/AuthContext';
import useFetch from '../../hooks/useFetch';
import AdherencePanel from '../../components/AdherencePanel';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import { fmtDateTime } from '../../utils/format';

export default function PatientHistory() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const { data, meta, loading, error, reload } = useFetch(() => doseApi.list({ page, limit: 10, status: status || undefined, to: new Date().toISOString() }), [page, status]);

  return (
    <div className="space-y-4">
      <h1 className="page-title !mb-0">History & adherence</h1>
      <AdherencePanel fetcher={(days) => adherenceApi.me({ days })} />
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Dose history</h2>
        <select className="input !w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="">All</option><option value="taken">Taken</option><option value="missed">Missed</option>
        </select>
      </div>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && !loading && (data.length === 0 ? <EmptyState title="No dose history yet" /> : (
        <DataTable meta={meta} onPage={setPage} rows={data} columns={[
          { key: 'when', header: 'Scheduled', render: (d) => fmtDateTime(d.scheduledAt, user) },
          { key: 'med', header: 'Medicine', render: (d) => `${d.medication?.name || ''} ${d.medication?.dosage || ''}` },
          { key: 'status', header: 'Status', render: (d) => <StatusBadge status={d.status} /> },
          { key: 'takenAt', header: 'Taken at', render: (d) => (d.takenAt ? fmtDateTime(d.takenAt, user) : '—') },
        ]} />
      ))}
    </div>
  );
}
