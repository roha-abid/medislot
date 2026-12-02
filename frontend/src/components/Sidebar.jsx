import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const links = {
  patient: [['/patient', 'Today', true], ['/patient/medications', 'My medicines'], ['/patient/history', 'History & adherence'], ['/patient/refills', 'Refills'], ['/patient/caregivers', 'Caregivers']],
  doctor: [['/doctor', 'My patients', true], ['/doctor/prescribe', 'New prescription'], ['/doctor/prescriptions', 'Prescriptions'], ['/doctor/refills', 'Refill requests']],
  caregiver: [['/caregiver', 'Linked patients', true], ['/caregiver/invitations', 'Invitations']],
  admin: [['/admin', 'Overview', true], ['/admin/doctors', 'Verify doctors'], ['/admin/users', 'All users']],
};

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const items = [...(links[user.role] || []), ['/notifications', 'Notifications'], ['/profile', 'Profile']];
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={onClose} />}
      <aside className={`fixed inset-y-0 left-0 z-40 w-60 transform border-r border-slate-200 bg-white pt-16 transition md:static md:z-0 md:translate-x-0 md:pt-4 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <p className="px-4 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{user.role}</p>
        <nav className="flex flex-col gap-1 px-2">
          {items.map(([to, label, end]) => (
            <NavLink key={to} to={to} end={!!end} onClick={onClose}
              className={({ isActive }) => `rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50'}`}>
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
