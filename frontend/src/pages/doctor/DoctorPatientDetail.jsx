import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adherenceApi, medicationApi } from '../../services';
import { parseError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import useFetch from '../../hooks/useFetch';
import AdherencePanel from '../../components/AdherencePanel';
import MedicationCard from '../../components/MedicationCard';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';

export default function DoctorPatientDetail() {
  const { id } = useParams();
  const toast = useToast();
  const [patient, setPatient] = useState(null);
  const meds = useFetch(() => medicationApi.list({ patientId: id, limit: 50 }), [id]);

  const change = async (m, status) => {
    const labels = { paused: 'pause', stopped: 'stop', completed: 'complete', active: 'resume' };
    if (status !== 'active' && !window.confirm(`Are you sure you want to ${labels[status]} ${m.name}? All future doses will be removed.`)) return;
    try { await medicationApi.update(m._id, { status }); toast.success(`${m.name}: ${status}`); meds.reload(); }
    catch (err) { toast.error(parseError(err).message); }
  };

  return (
    <div className="space-y-4">
      <Link to="/doctor" className="text-sm text-brand-700 hover:underline">← My patients</Link>
      <h1 className="page-title !mb-0">{patient ? patient.name : 'Patient'}{patient && <span className="ml-2 text-sm font-normal text-slate-500">{patient.email}</span>}</h1>
      <AdherencePanel fetcher={(days) => adherenceApi.patient(id, { days })} onLoaded={(d) => setPatient(d.patient)} />
      <h2 className="text-lg font-bold">Medicines you prescribed</h2>
      <ErrorMessage message={meds.error} onRetry={meds.reload} />
      {meds.loading && <Spinner />}
      {meds.data && !meds.loading && (meds.data.length === 0 ? <EmptyState title="No medicines" /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {meds.data.map((m) => (
            <MedicationCard key={m._id} med={m} actions={
              <>
                {m.status === 'active' && <button className="btn-secondary" onClick={() => change(m, 'paused')}>Pause</button>}
                {m.status === 'paused' && <button className="btn-secondary" onClick={() => change(m, 'active')}>Resume</button>}
                {['active', 'paused'].includes(m.status) && <button className="btn-secondary" onClick={() => change(m, 'completed')}>Complete</button>}
                {['active', 'paused'].includes(m.status) && <button className="btn-danger" onClick={() => change(m, 'stopped')}>Stop</button>}
              </>
            } />
          ))}
        </div>
      ))}
    </div>
  );
}
