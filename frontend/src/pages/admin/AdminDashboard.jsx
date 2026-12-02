import { Link } from 'react-router-dom';
import { adminApi } from '../../services';
import useFetch from '../../hooks/useFetch';
import Spinner from '../../components/Spinner';
import ErrorMessage from '../../components/ErrorMessage';

const Stat = ({ label, value, tone = 'text-brand-700' }) => (
  <div className="card text-center"><p className={`text-3xl font-extrabold ${tone}`}>{value}</p><p className="text-sm text-slate-500">{label}</p></div>
);

export default function AdminDashboard() {
  const { data, loading, error, reload } = useFetch(() => adminApi.stats(), []);
  return (
    <div>
      <h1 className="page-title">System overview</h1>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Stat label="Total users" value={data.users.total} />
            <Stat label="Patients" value={data.users.byRole.patient || 0} />
            <Stat label="Doctors" value={data.users.byRole.doctor || 0} />
            <Stat label="Caregivers" value={data.users.byRole.caregiver || 0} />
            <Stat label="Doctors to verify" value={data.users.unverifiedDoctors} tone={data.users.unverifiedDoctors ? 'text-amber-600' : 'text-brand-700'} />
            <Stat label="Inactive users" value={data.users.inactive} />
            <Stat label="Active prescriptions" value={data.activePrescriptions} />
            <Stat label="Pending refills" value={data.pendingRefills} />
          </div>
          <h2 className="mb-2 mt-6 text-lg font-bold">Doses (all patients)</h2>
          <div className="grid grid-cols-3 gap-4">
            <Stat label="Taken" value={data.doses.taken} tone="text-emerald-600" />
            <Stat label="Missed" value={data.doses.missed} tone="text-red-600" />
            <Stat label="Upcoming" value={data.doses.pending} tone="text-slate-600" />
          </div>
          {data.users.unverifiedDoctors > 0 && <p className="mt-4"><Link to="/admin/doctors" className="btn-primary">Verify doctors</Link></p>}
        </>
      )}
    </div>
  );
}
