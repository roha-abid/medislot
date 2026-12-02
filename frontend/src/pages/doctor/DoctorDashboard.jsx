import { Link } from 'react-router-dom';
import { adherenceApi } from '../../services';
import { useAuth } from '../../context/AuthContext';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import { adherenceColor, pct } from '../../utils/format';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => adherenceApi.patients(), [], { enabled: user.isVerified });

  if (!user.isVerified) {
    return (
      <div className="card border-amber-300 bg-amber-50">
        <h1 className="text-xl font-bold text-amber-800">Waiting for verification</h1>
        <p className="mt-1 text-sm text-amber-800">An admin must verify your doctor account before you can write prescriptions or see patients. Please check back soon.</p>
      </div>
    );
  }
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="page-title !mb-0">My patients</h1>
        <Link to="/doctor/prescribe" className="btn-primary">+ New prescription</Link>
      </div>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && !loading && (data.length === 0 ? <EmptyState title="No patients yet" text="Patients appear here after you write their first prescription." action={<Link to="/doctor/prescribe" className="btn-primary">Write a prescription</Link>} /> : (
        <DataTable rows={data} rowKey={(r) => r.patient._id} columns={[
          { key: 'name', header: 'Patient', render: (r) => <Link className="font-semibold text-brand-700 hover:underline" to={`/doctor/patients/${r.patient._id}`}>{r.patient.name}</Link> },
          { key: 'email', header: 'Email', render: (r) => r.patient.email },
          { key: 'taken', header: 'Taken (30d)', render: (r) => r.taken },
          { key: 'missed', header: 'Missed (30d)', render: (r) => r.missed },
          { key: 'adh', header: 'Adherence', render: (r) => <span className={`font-bold ${adherenceColor(r.adherence)}`}>{pct(r.adherence)}</span> },
        ]} />
      ))}
    </div>
  );
}
