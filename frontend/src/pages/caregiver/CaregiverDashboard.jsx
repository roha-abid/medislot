import { Link } from 'react-router-dom';
import { adherenceApi, caregiverApi } from '../../services';
import useFetch from '../../hooks/useFetch';
import AdherenceRing from '../../components/AdherenceRing';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import { useEffect, useState } from 'react';

function PatientCard({ link }) {
  const [info, setInfo] = useState(null);
  useEffect(() => { adherenceApi.patient(link.patient._id, { days: 30 }).then((r) => setInfo(r.data)).catch(() => setInfo(false)); }, [link.patient._id]);
  return (
    <div className="card">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/caregiver/patients/${link.patient._id}`} className="block truncate text-lg font-bold text-brand-700 hover:underline">{link.patient.name}</Link>
          <p className="truncate text-xs text-slate-500">{link.patient.email}</p>
        </div>
        <AdherenceRing value={info ? info.overall.adherence : null} size={70} label="30 days" />
      </div>
      {info === false && <p className="mt-2 text-xs text-red-600">Could not load adherence.</p>}
      {info?.warnings?.map((w) => (
        <p key={w._id} className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">⚠ {w.consecutiveMissed} missed doses in a row: <strong>{w.name}</strong></p>
      ))}
    </div>
  );
}

export default function CaregiverDashboard() {
  const { data, loading, error, reload } = useFetch(() => caregiverApi.list(), []);
  const accepted = (data || []).filter((l) => l.status === 'accepted');
  const pending = (data || []).filter((l) => l.status === 'pending').length;
  return (
    <div>
      <h1 className="page-title">Linked patients</h1>
      {pending > 0 && <div className="mb-3 rounded-lg border border-brand-500 bg-brand-50 px-4 py-3 text-sm text-brand-700">You have {pending} pending invitation(s). <Link to="/caregiver/invitations" className="font-semibold underline">View</Link></div>}
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && !loading && (accepted.length === 0 ? <EmptyState title="No linked patients yet" text="A patient must invite you by email, then you accept the invitation." /> : (
        <div className="grid gap-4 md:grid-cols-2">{accepted.map((l) => <PatientCard key={l._id} link={l} />)}</div>
      ))}
    </div>
  );
}
