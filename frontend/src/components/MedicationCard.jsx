import StatusBadge from './StatusBadge';
import { daysOfSupply } from '../utils/format';

export default function MedicationCard({ med, actions }) {
  const days = daysOfSupply(med);
  const low = med.status === 'active' && days <= med.refillThresholdDays;
  const pctLeft = Math.min(100, Math.round((med.remainingQuantity / med.totalQuantity) * 100));
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-bold text-slate-900">{med.name} <span className="font-normal text-slate-500">{med.dosage}</span></p>
          <p className="text-xs text-slate-500">{med.unitsPerDose} unit(s) · {med.frequencyPerDay}×/day at {med.timesOfDay.join(', ')}{med.instructions ? ` · ${med.instructions}` : ''}</p>
        </div>
        <StatusBadge status={med.status} />
      </div>
      <div className="mt-3">
        <div className="mb-1 flex justify-between text-xs text-slate-600">
          <span>{med.remainingQuantity} of {med.totalQuantity} left</span>
          <span className={low ? 'font-semibold text-red-600' : ''}>{days} day(s) of supply</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full ${low ? 'bg-red-500' : 'bg-brand-500'}`} style={{ width: `${pctLeft}%` }} /></div>
        {low && <p className="mt-1 text-xs font-medium text-red-600">Running low — refill needed soon</p>}
        {med.consecutiveMissed >= 3 && <p className="mt-1 text-xs font-medium text-amber-700">⚠ {med.consecutiveMissed} doses missed in a row</p>}
      </div>
      {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
