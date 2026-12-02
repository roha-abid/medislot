const tz = (user) => user?.timezone || 'Asia/Karachi';

export const fmtTime = (d, user) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: tz(user) });
export const fmtDate = (d, user) => new Date(d).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric', timeZone: tz(user) });
export const fmtDateTime = (d, user) => `${fmtDate(d, user)}, ${fmtTime(d, user)}`;
export const pct = (v) => (v === null || v === undefined ? 'No data' : `${v}%`);
export const todayISO = () => new Date().toISOString().slice(0, 10);

export const daysOfSupply = (m) => {
  const perDay = m.unitsPerDose * m.frequencyPerDay;
  return perDay > 0 ? Math.floor((m.remainingQuantity / perDay) * 10) / 10 : 0;
};

export const adherenceColor = (v) => (v === null || v === undefined ? 'text-slate-400' : v >= 80 ? 'text-emerald-600' : v >= 60 ? 'text-amber-600' : 'text-red-600');

/** Shows server validation errors next to form fields: errorFor(errors, 'email') */
export const errorFor = (errors = [], field) => errors.find((e) => e.field === field)?.message;
