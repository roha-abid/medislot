import { useState } from 'react';
import { refillApi } from '../../services';
import { parseError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import Modal from '../../components/Modal';
import FormInput from '../../components/FormInput';
import StatusBadge from '../../components/StatusBadge';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import { fmtDate, daysOfSupply } from '../../utils/format';

export default function DoctorRefills() {
  const { user } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('pending');
  const [modal, setModal] = useState(null); // { request, mode: 'approve' | 'reject' }
  const [value, setValue] = useState({ quantity: '', doctorNote: '' });
  const [formError, setFormError] = useState('');
  const { data, meta, loading, error, reload } = useFetch(() => refillApi.list({ page, limit: 10, status: status || undefined }), [page, status]);

  const open = (request, mode) => {
    const m = request.medication;
    setValue({ quantity: mode === 'approve' && m ? String(m.unitsPerDose * m.frequencyPerDay * 30) : '', doctorNote: '' });
    setFormError('');
    setModal({ request, mode });
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    try {
      if (modal.mode === 'approve') {
        const q = Number(value.quantity);
        if (!Number.isInteger(q) || q < 1) return setFormError('Quantity must be a positive whole number');
        await refillApi.approve(modal.request._id, { quantity: q, doctorNote: value.doctorNote || undefined });
        toast.success('Refill approved. Schedule extended.');
      } else {
        if (!value.doctorNote.trim()) return setFormError('Please write a note for the patient');
        await refillApi.reject(modal.request._id, { doctorNote: value.doctorNote });
        toast.success('Refill rejected');
      }
      setModal(null); reload();
    } catch (err) { setFormError(parseError(err).message); }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="page-title !mb-0">Refill requests</h1>
        <select className="input !w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All</option>
        </select>
      </div>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && !loading && (data.length === 0 ? <EmptyState title="No refill requests" /> : (
        <DataTable meta={meta} onPage={setPage} rows={data} columns={[
          { key: 'patient', header: 'Patient', render: (r) => r.patient?.name },
          { key: 'med', header: 'Medicine', render: (r) => `${r.medication?.name} ${r.medication?.dosage}` },
          { key: 'stock', header: 'Stock left', render: (r) => (r.medication ? `${r.medication.remainingQuantity} (${daysOfSupply(r.medication)} d)` : '—') },
          { key: 'type', header: 'Type', render: (r) => <span className="capitalize">{r.type}</span> },
          { key: 'date', header: 'Requested', render: (r) => fmtDate(r.createdAt, user) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'act', header: '', render: (r) => r.status === 'pending' && (
            <div className="flex gap-2"><button className="btn-primary !py-1" onClick={() => open(r, 'approve')}>Approve</button><button className="btn-secondary !py-1" onClick={() => open(r, 'reject')}>Reject</button></div>
          ) },
        ]} />
      ))}

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === 'approve' ? 'Approve refill' : 'Reject refill'}>
        <form onSubmit={submit} className="space-y-3" noValidate>
          <ErrorMessage message={formError} />
          {modal?.mode === 'approve' && <FormInput label="Quantity to add (units)" name="quantity" type="number" min="1" value={value.quantity} onChange={(e) => setValue({ ...value, quantity: e.target.value })} hint="The stock goes up and the dose schedule is extended." />}
          <FormInput label={modal?.mode === 'approve' ? 'Note (optional)' : 'Reason for rejecting'} name="doctorNote" as="textarea" rows={3} value={value.doctorNote} onChange={(e) => setValue({ ...value, doctorNote: e.target.value })} />
          <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setModal(null)}>Cancel</button><button className={modal?.mode === 'approve' ? 'btn-primary' : 'btn-danger'}>{modal?.mode === 'approve' ? 'Approve' : 'Reject'}</button></div>
        </form>
      </Modal>
    </div>
  );
}
