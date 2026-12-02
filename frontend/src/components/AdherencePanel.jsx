import { useState } from 'react';
import useFetch from '../hooks/useFetch';
import AdherenceRing from './AdherenceRing';
import Spinner from './Spinner';
import ErrorMessage from './ErrorMessage';
import { pct, adherenceColor } from '../utils/format';

/** Adherence report with 7 / 30 / 90 day buttons. `fetcher(days)` returns the API call. */
export default function AdherencePanel({ fetcher, onLoaded }) {
  const [days, setDays] = useState(30);
  const { data, loading, error, reload } = useFetch(() => fetcher(days).then((r) => { onLoaded?.(r.data); return r; }), [days]);

  return (
    <div className="card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-slate-900">Adherence report</h2>
        <div className="flex gap-1" role="group" aria-label="Report range">
          {[7, 30, 90].map((d) => (
            <button key={d} onClick={() => setDays(d)} className={`rounded-lg px-3 py-1 text-sm font-medium ${days === d ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{d} days</button>
          ))}
        </div>
      </div>
      {loading && <Spinner />}
      <ErrorMessage message={error} onRetry={reload} />
      {data && !loading && (
        <>
          <div className="flex flex-wrap items-center gap-6">
            <AdherenceRing value={data.overall.adherence} size={96} label="Overall" />
            <div className="text-sm text-slate-600">
              <p><span className="font-semibold text-emerald-600">{data.overall.taken}</span> taken · <span className="font-semibold text-red-600">{data.overall.missed}</span> missed</p>
              <p className="mt-1 text-xs text-slate-400">Adherence = taken ÷ (taken + missed). Upcoming doses are not counted.</p>
            </div>
          </div>
          {data.medications.length > 0 && (
            <ul className="mt-4 divide-y divide-slate-100">
              {data.medications.map((m) => (
                <li key={m.medicationId} className="flex items-center justify-between py-2 text-sm">
                  <span>{m.name} <span className="text-slate-400">{m.dosage}</span></span>
                  <span className={`font-semibold ${adherenceColor(m.adherence)}`}>{pct(m.adherence)} <span className="font-normal text-slate-400">({m.taken}/{m.taken + m.missed})</span></span>
                </li>
              ))}
            </ul>
          )}
          {data.daily.length > 0 && (
            <div className="mt-4">
              <p className="mb-1 text-xs font-medium text-slate-500">Daily adherence</p>
              <div className="flex h-20 items-end gap-0.5">
                {data.daily.map((d) => (
                  <div key={d.date} title={`${d.date}: ${pct(d.adherence)}`} className="flex-1 rounded-t bg-slate-100" style={{ height: '100%' }}>
                    <div className={`w-full rounded-t ${d.adherence >= 80 ? 'bg-emerald-500' : d.adherence >= 60 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ height: `${d.adherence}%`, marginTop: `${100 - d.adherence}%` }} />
                  </div>
                ))}
              </div>
            </div>
          )}
          {data.overall.adherence === null && <p className="mt-3 text-sm text-slate-500">No data yet for this period.</p>}
        </>
      )}
    </div>
  );
}
