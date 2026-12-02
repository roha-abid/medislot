import StatusBadge from './StatusBadge';
import { fmtTime } from '../utils/format';

export default function DoseCard({ dose, user, onTake, busy }) {
  const med = dose.medication || {};
  const canTake = dose.status !== 'taken' && med.status === 'active';
  return (
    <div className="card flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-lg font-bold text-slate-900">{fmtTime(dose.scheduledAt, user)}</p>
        <p className="truncate font-medium text-slate-700">{med.name} <span className="font-normal text-slate-500">{med.dosage}</span></p>
        <p className="text-xs text-slate-500">{med.unitsPerDose} unit(s){med.instructions ? ` · ${med.instructions}` : ''}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <StatusBadge status={dose.status} />
        {canTake && (
          <button className="btn-primary !px-5 !py-3" disabled={busy} onClick={() => onTake(dose)}>
            {busy ? 'Saving...' : dose.status === 'missed' ? 'Take late' : 'Taken'}
          </button>
        )}
      </div>
    </div>
  );
}
