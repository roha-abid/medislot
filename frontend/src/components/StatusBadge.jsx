const styles = {
  taken: 'bg-emerald-100 text-emerald-700', approved: 'bg-emerald-100 text-emerald-700', active: 'bg-emerald-100 text-emerald-700', accepted: 'bg-emerald-100 text-emerald-700',
  pending: 'bg-amber-100 text-amber-700', paused: 'bg-amber-100 text-amber-700',
  missed: 'bg-red-100 text-red-700', rejected: 'bg-red-100 text-red-700', stopped: 'bg-red-100 text-red-700', cancelled: 'bg-red-100 text-red-700', revoked: 'bg-red-100 text-red-700',
  completed: 'bg-slate-200 text-slate-700',
};
export default function StatusBadge({ status }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${styles[status] || 'bg-slate-100 text-slate-700'}`}>{status}</span>;
}
