import { useState } from 'react';
import { refillApi } from '../../services';
import { useAuth } from '../../context/AuthContext';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import { fmtDate } from '../../utils/format';

export default function PatientRefills() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch(() => refillApi.list({ page, limit: 10 }), [page]);
  return (
    <div>
      <h1 className="page-title">Refill requests</h1>
      <p className="mb-3 text-sm text-slate-500">Refills are requested automatically when your supply is low. You can also ask manually from “My medicines”.</p>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && !loading && (data.length === 0 ? <EmptyState title="No refill requests yet" /> : (
        <DataTable meta={meta} onPage={setPage} rows={data} columns={[
          { key: 'med', header: 'Medicine', render: (r) => r.medication?.name },
          { key: 'type', header: 'Type', render: (r) => <span className="capitalize">{r.type}</span> },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'qty', header: 'Quantity', render: (r) => r.quantity ?? '—' },
          { key: 'note', header: 'Doctor note', render: (r) => r.doctorNote || '—' },
          { key: 'date', header: 'Requested', render: (r) => fmtDate(r.createdAt, user) },
        ]} />
      ))}
    </div>
  );
}
