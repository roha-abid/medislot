import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adherenceApi, doseApi, medicationApi } from '../../services';
import { parseError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import useFetch from '../../hooks/useFetch';
import DoseCard from '../../components/DoseCard';
import AdherenceRing from '../../components/AdherenceRing';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import { daysOfSupply } from '../../utils/format';

export default function PatientDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [busyId, setBusyId] = useState(null);
  const doses = useFetch(() => doseApi.today(), []);
  const adh = useFetch(() => adherenceApi.me({ days: 30 }), []);
  const meds = useFetch(() => medicationApi.list({ status: 'active', limit: 50 }), []);

  const take = async (dose) => {
    setBusyId(dose._id);
    try {
      const r = await doseApi.take(dose._id);
      toast.success(r.data.refillRequested ? 'Dose recorded. A refill request was sent to your doctor.' : 'Dose marked as taken');
      doses.reload(); adh.reload(); meds.reload();
    } catch (err) {
      toast.error(parseError(err).message);
      doses.reload();
    } finally {
      setBusyId(null);
    }
  };

  const low = (meds.data || []).filter((m) => daysOfSupply(m) <= m.refillThresholdDays);
  const warnings = adh.data?.warnings || [];
  const taken = (doses.data || []).filter((d) => d.status === 'taken').length;

  return (
    <div>
      <h1 className="page-title">Hello, {user.name.split(' ')[0]} 👋</h1>
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center justify-center"><AdherenceRing value={adh.data?.overall.adherence ?? null} label="30-day adherence" /></div>
        <div className="card text-center"><p className="text-3xl font-extrabold text-brand-700">{taken}/{(doses.data || []).length}</p><p className="text-sm text-slate-500">doses taken today</p></div>
        <div className="card text-center"><p className="text-3xl font-extrabold text-brand-700">{(meds.data || []).length}</p><p className="text-sm text-slate-500">active medicines</p></div>
      </div>

      {warnings.map((w) => (
        <div key={w._id} className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">⚠ You missed {w.consecutiveMissed} doses of <strong>{w.name}</strong> in a row. Please take it as prescribed.</div>
      ))}
      {low.length > 0 && (
        <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          📦 Low stock: {low.map((m) => `${m.name} (${daysOfSupply(m)} day(s) left)`).join(', ')}. <Link to="/patient/refills" className="font-semibold underline">Refills</Link>
        </div>
      )}

      <h2 className="mb-2 text-lg font-bold">Today's doses</h2>
      <ErrorMessage message={doses.error} onRetry={doses.reload} />
      {doses.loading && !doses.data && <Spinner />}
      {doses.data && (doses.data.length === 0
        ? <EmptyState title="No doses scheduled today" text="Your doctor's prescriptions will appear here automatically." />
        : <div className="space-y-3">{doses.data.map((d) => <DoseCard key={d._id} dose={d} user={user} onTake={take} busy={busyId === d._id} />)}</div>)}
    </div>
  );
}
