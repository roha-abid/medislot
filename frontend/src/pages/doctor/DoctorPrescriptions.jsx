import { useState } from 'react';
import { Link } from 'react-router-dom';
import { prescriptionApi } from '../../services';
import { parseError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import { fmtDate } from '../../utils/format';

export default function DoctorPrescriptions() {
  const { user } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const { data, meta, loading, error, reload } = useFetch(() => prescriptionApi.list({ page, limit: 10, status: status || undefined }), [page, status]);

  const cancel = async (rx) => {
    if (!window.confirm('Cancel this prescription? All its medicines are stopped and future doses removed.')) return;
    try { await prescriptionApi.update(rx._id, { status: 'cancelled' }); toast.success('Prescription cancelled'); reload(); }
    catch (err) { toast.error(parseError(err).message); }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="page-title !mb-0">Prescriptions</h1>
        <select className="input !w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="">All</option><option value="active">Active</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
        </select>
      </div>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && !loading && (data.length === 0 ? <EmptyState title="No prescriptions" /> : (
        <DataTable meta={meta} onPage={setPage} rows={data} columns={[
          { key: 'patient', header: 'Patient', render: (r) => <Link className="font-semibold text-brand-700 hover:underline" to={`/doctor/patients/${r.patient._id}`}>{r.patient.name}</Link> },
          { key: 'dx', header: 'Diagnosis', render: (r) => r.diagnosis || '—' },
          { key: 'meds', header: 'Medicines', render: (r) => r.medicationCount },
          { key: 'date', header: 'Created', render: (r) => fmtDate(r.createdAt, user) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'act', header: '', render: (r) => r.status === 'active' && <button className="btn-secondary !py-1" onClick={() => cancel(r)}>Cancel</button> },
        ]} />
      ))}
    </div>
  );
}
