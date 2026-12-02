import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adherenceApi, medicationApi } from '../../services';
import useFetch from '../../hooks/useFetch';
import AdherencePanel from '../../components/AdherencePanel';
import MedicationCard from '../../components/MedicationCard';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';

// View-only page: no buttons that change anything.
export default function CaregiverPatient() {
  const { id } = useParams();
  const [patient, setPatient] = useState(null);
  const meds = useFetch(() => medicationApi.list({ patientId: id, limit: 50 }), [id]);
  return (
    <div className="space-y-4">
      <Link to="/caregiver" className="text-sm text-brand-700 hover:underline">← Linked patients</Link>
      <h1 className="page-title !mb-0">{patient ? patient.name : 'Patient'} <span className="text-sm font-normal text-slate-500">(view only)</span></h1>
      <AdherencePanel fetcher={(days) => adherenceApi.patient(id, { days })} onLoaded={(d) => setPatient(d.patient)} />
      <h2 className="text-lg font-bold">Medicines</h2>
      <ErrorMessage message={meds.error} onRetry={meds.reload} />
      {meds.loading && <Spinner />}
      {meds.data && !meds.loading && (meds.data.length === 0 ? <EmptyState title="No medicines" /> : <div className="grid gap-4 md:grid-cols-2">{meds.data.map((m) => <MedicationCard key={m._id} med={m} />)}</div>)}
    </div>
  );
}
