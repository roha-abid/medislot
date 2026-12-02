import { useState } from 'react';
import { adminApi } from '../../services';
import { parseError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import { fmtDate } from '../../utils/format';

/** Used for both "All users" and "Verify doctors" (doctorsOnly = pre-filtered to unverified doctors). */
export default function AdminUsers({ doctorsOnly = false }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [active, setActive] = useState('');
  const params = { page, limit: 10, search: query || undefined, ...(doctorsOnly ? { role: 'doctor', isVerified: false } : { role: role || undefined, isActive: active || undefined }) };
  const { data, meta, loading, error, reload } = useFetch(() => adminApi.users(params), [page, query, role, active, doctorsOnly]);

  const act = async (fn, msg) => { try { await fn(); toast.success(msg); reload(); } catch (err) { toast.error(parseError(err).message); } };

  return (
    <div>
      <h1 className="page-title">{doctorsOnly ? 'Doctors waiting for verification' : 'All users'}</h1>
      <form className="mb-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); }}>
        <input className="input !w-full sm:!w-64" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search users" />
        {!doctorsOnly && (
          <>
            <select className="input !w-auto" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Role"><option value="">All roles</option><option value="patient">Patient</option><option value="doctor">Doctor</option><option value="caregiver">Caregiver</option><option value="admin">Admin</option></select>
            <select className="input !w-auto" value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }} aria-label="Account status"><option value="">Active & inactive</option><option value="true">Active</option><option value="false">Deactivated</option></select>
          </>
        )}
        <button className="btn-secondary">Search</button>
      </form>
      <ErrorMessage message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && !loading && (data.length === 0 ? <EmptyState title={doctorsOnly ? 'No doctors are waiting for verification' : 'No users found'} /> : (
        <DataTable meta={meta} onPage={setPage} rows={data} columns={[
          { key: 'name', header: 'Name', render: (u) => <div><p className="font-semibold">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></div> },
          { key: 'role', header: 'Role', render: (u) => <span className="capitalize">{u.role}</span> },
          { key: 'doc', header: 'Doctor details', render: (u) => (u.role === 'doctor' ? `${u.specialization} · ${u.licenseNumber}` : '—') },
          { key: 'status', header: 'Status', render: (u) => <div className="flex gap-1"><StatusBadge status={u.isActive ? 'active' : 'stopped'} />{u.role === 'doctor' && <StatusBadge status={u.isVerified ? 'accepted' : 'pending'} />}</div> },
          { key: 'date', header: 'Joined', render: (u) => fmtDate(u.createdAt, me) },
          { key: 'act', header: 'Actions', render: (u) => (
            <div className="flex flex-wrap gap-2">
              {u.role === 'doctor' && !u.isVerified && <button className="btn-primary !py-1" onClick={() => act(() => adminApi.verify(u._id), 'Doctor verified')}>Verify</button>}
              {u.role !== 'admin' && (u.isActive
                ? <button className="btn-secondary !py-1" onClick={() => window.confirm(`Deactivate ${u.name}?`) && act(() => adminApi.setStatus(u._id, false), 'User deactivated')}>Deactivate</button>
                : <button className="btn-secondary !py-1" onClick={() => act(() => adminApi.setStatus(u._id, true), 'User activated')}>Activate</button>)}
            </div>
          ) },
        ]} />
      ))}
    </div>
  );
}
