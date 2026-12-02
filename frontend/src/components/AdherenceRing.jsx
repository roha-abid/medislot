import { adherenceColor } from '../utils/format';

export default function AdherenceRing({ value, size = 84, label = 'Adherence' }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const has = value !== null && value !== undefined;
  const stroke = !has ? '#cbd5e1' : value >= 80 ? '#059669' : value >= 60 ? '#d97706' : '#dc2626';
  return (
    <div className="flex flex-col items-center" aria-label={`${label}: ${has ? value + '%' : 'no data'}`}>
      <svg width={size} height={size} viewBox="0 0 80 80">
        <circle cx="40" cy="40" r={r} fill="none" stroke="#e2e8f0" strokeWidth="8" />
        <circle cx="40" cy="40" r={r} fill="none" stroke={stroke} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * (has ? value : 0)) / 100} transform="rotate(-90 40 40)" />
        <text x="40" y="45" textAnchor="middle" className={`text-[15px] font-bold ${adherenceColor(value)}`} fill="currentColor">{has ? `${Math.round(value)}%` : '—'}</text>
      </svg>
      <span className="mt-1 text-xs text-slate-500">{label}</span>
    </div>
  );
}
